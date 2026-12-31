import mqtt, { type MqttClient } from 'mqtt';
import {
  RoomManager,
  type GameEngineEvent,
  type QuickReaction,
  type RoomSnapshot,
} from '@al7bayb/shared';

type Listener = (...args: any[]) => void;
type AckFn = (res: any) => void;

interface ClientToHostMsg {
  type: 'emit' | 'disconnect';
  fromClientId: string;
  reqId?: string;
  event?: string;
  payload?: any;
}

interface HostToClientMsg {
  type: 'ack' | 'event';
  reqId?: string;
  res?: any;
  event?: string;
  payload?: any;
}

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const TOPIC_PREFIX = 'al7bayb/v1';
const HOST_ROOM_STORAGE_KEY = 'al7bayb_p2p_host_room_v1';

function saveHostRoomToStorage(serialized: string | null): void {
  try {
    if (!serialized) {
      sessionStorage.removeItem(HOST_ROOM_STORAGE_KEY);
    } else {
      sessionStorage.setItem(HOST_ROOM_STORAGE_KEY, serialized);
    }
  } catch {
    // ignore storage errors
  }
}

function loadHostRoomFromStorage(): string | null {
  try {
    return sessionStorage.getItem(HOST_ROOM_STORAGE_KEY);
  } catch {
    return null;
  }
}

function makeClientId(): string {
  return `c_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

async function connectMqttWithFallback(willTopic?: string, willPayload?: string): Promise<MqttClient> {
  let lastError: unknown;
  for (const url of BROKERS) {
    try {
      const client = await new Promise<MqttClient>((resolve, reject) => {
        let settled = false;
        const c = mqtt.connect(url, {
          connectTimeout: 6000,
          reconnectPeriod: 1500,
          keepalive: 25,
          clean: true,
          ...(willTopic && willPayload
            ? {
                will: {
                  topic: willTopic,
                  payload: willPayload,
                  qos: 0,
                  retain: false,
                },
              }
            : {}),
        });

        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            c.end(true);
            reject(new Error(`Timeout connecting to ${url}`));
          }
        }, 6500);

        c.once('connect', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(c);
          }
        });

        c.once('error', (err) => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            c.end(true);
            reject(err);
          }
        });
      });
      return client;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('All MQTT brokers failed');
}

export class P2PSocket {
  private listeners = new Map<string, Set<Listener>>();
  private clientId = makeClientId();

  // Host state
  private hostClient: MqttClient | null = null;
  private hostRoomManager: RoomManager | null = null;
  private hostRoomCode: string | null = null;
  private hostPlayerId: string | null = null;
  private guestPlayerByClientId = new Map<string, string>();

  // Guest state
  private guestClient: MqttClient | null = null;
  private guestRoomCode: string | null = null;
  private guestJoinPayload: { code: string; playerId: string; name: string; avatar: string } | null = null;
  private pendingAcks = new Map<string, AckFn>();
  private reqSeq = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          if (this.hostClient && !this.hostClient.connected) {
            this.hostClient.reconnect();
          }
          if (this.guestClient) {
            if (!this.guestClient.connected) {
              this.guestClient.reconnect();
            } else {
              this.resyncGuestState();
            }
          }
        }
      });
    }
  }

  private resyncGuestState(): void {
    if (!this.guestClient?.connected || !this.guestRoomCode || !this.guestJoinPayload) return;
    this.guestClient.publish(
      `${TOPIC_PREFIX}/${this.guestRoomCode}/to-host`,
      JSON.stringify({
        type: 'emit',
        fromClientId: this.clientId,
        event: 'room:join',
        payload: this.guestJoinPayload,
      } satisfies ClientToHostMsg),
      { qos: 1 }
    );
  }

  public on(event: string, listener: Listener): this {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener);
    return this;
  }

  public off(event: string, listener: Listener): this {
    this.listeners.get(event)?.delete(listener);
    return this;
  }

  private dispatchLocal(event: string, ...args: any[]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(...args);
      } catch (err) {
        console.error(`[Online] listener error for ${event}:`, err);
      }
    }
  }

  public emit(event: string, ...args: any[]): this {
    let payload: any = undefined;
    let ack: AckFn | undefined = undefined;

    if (args.length > 0 && typeof args[args.length - 1] === 'function') {
      ack = args[args.length - 1] as AckFn;
      payload = args.length > 1 ? args[0] : undefined;
    } else if (args.length > 0) {
      payload = args[0];
    }

    if (event === 'room:create') {
      void this.handleHostCreate(payload, ack);
      return this;
    }

    if (event === 'room:restore') {
      void this.handleHostRestore(payload, ack);
      return this;
    }

    if (event === 'room:join') {
      void this.handleJoin(payload, ack);
      return this;
    }

    if (event === 'room:leave') {
      this.handleLeave();
      return this;
    }

    // Host local execution
    if (this.hostRoomManager && this.hostRoomCode && this.hostPlayerId) {
      const res = this.executeRoomAction(
        this.hostRoomManager,
        this.hostRoomCode,
        this.hostPlayerId,
        event,
        payload
      );
      if (ack && res !== undefined) ack(res);
      return this;
    }

    // Guest execution over MQTT
    if (this.guestClient && this.guestRoomCode) {
      if (!this.guestClient.connected) {
        this.guestClient.reconnect();
      }
      const reqId = ack ? `req_${++this.reqSeq}` : undefined;
      if (reqId && ack) {
        let settled = false;
        const timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          this.pendingAcks.delete(reqId);
          ack({
            ok: false,
            error: {
              ar: 'انتهت مهلة الاتصال بالمضيف. جاري إعادة المزامنة...',
              en: 'Host response timed out. Resyncing...',
            },
          });
          this.resyncGuestState();
        }, 8000);
        this.pendingAcks.set(reqId, (res) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          ack(res);
        });
      }
      const msg: ClientToHostMsg = {
        type: 'emit',
        fromClientId: this.clientId,
        reqId,
        event,
        payload,
      };
      this.guestClient.publish(
        `${TOPIC_PREFIX}/${this.guestRoomCode}/to-host`,
        JSON.stringify(msg),
        { qos: 1 }
      );
    } else if (ack) {
      ack({
        ok: false,
        error: {
          ar: 'انقطع الاتصال بالغرفة.',
          en: 'Disconnected from room.',
        },
      });
    }

    return this;
  }

  private createHostManager(): RoomManager {
    const manager = new RoomManager({
      onRoomUpdated: (roomCode) => {
        const serialized = manager.serializeRoom(roomCode);
        if (serialized) saveHostRoomToStorage(serialized);

        const sockets = manager.getRoomSocketIds(roomCode);
        for (const { socketId, playerId } of sockets) {
          const snapshot: RoomSnapshot | null = manager.getSnapshotForPlayer(roomCode, playerId);
          if (!snapshot) continue;
          if (socketId === 'host') {
            this.dispatchLocal('room:state', snapshot);
          } else if (this.hostClient?.connected) {
            const out: HostToClientMsg = {
              type: 'event',
              event: 'room:state',
              payload: snapshot,
            };
            this.hostClient.publish(
              `${TOPIC_PREFIX}/${roomCode}/to-client/${socketId}`,
              JSON.stringify(out),
              { qos: 1 }
            );
          }
        }
      },
      onGameEvents: (roomCode, events: GameEngineEvent[]) => {
        this.dispatchLocal('game:events', events);
        if (this.hostClient?.connected) {
          const out: HostToClientMsg = {
            type: 'event',
            event: 'game:events',
            payload: events,
          };
          this.hostClient.publish(
            `${TOPIC_PREFIX}/${roomCode}/broadcast`,
            JSON.stringify(out),
            { qos: 0 }
          );
        }
      },
      onReaction: (roomCode, reaction: QuickReaction) => {
        this.dispatchLocal('room:reaction', reaction);
        if (this.hostClient?.connected) {
          const out: HostToClientMsg = {
            type: 'event',
            event: 'room:reaction',
            payload: reaction,
          };
          this.hostClient.publish(
            `${TOPIC_PREFIX}/${roomCode}/broadcast`,
            JSON.stringify(out),
            { qos: 0 }
          );
        }
      },
    });
    return manager;
  }

  private async connectHostMqtt(manager: RoomManager, code: string): Promise<void> {
    const client = await connectMqttWithFallback();
    if (this.hostRoomCode !== code) {
      client.end(true);
      return;
    }
    this.hostClient = client;

    const toHostTopic = `${TOPIC_PREFIX}/${code}/to-host`;
    const subscribeHost = () =>
      new Promise<void>((resolve, reject) => {
        client.subscribe(toHostTopic, { qos: 1 }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

    await subscribeHost();

    // Resubscribe and notify guests to resync whenever MQTT reconnects
    client.on('connect', () => {
      if (this.hostRoomCode !== code) return;
      client.subscribe(toHostTopic, { qos: 1 }, () => {
        client.publish(
          `${TOPIC_PREFIX}/${code}/broadcast`,
          JSON.stringify({
            type: 'event',
            event: 'room:host_reconnected',
            payload: { code },
          } satisfies HostToClientMsg),
          { qos: 1 }
        );
      });
    });

    client.on('message', (_topic, raw) => {
      let msg: ClientToHostMsg;
      try {
        msg = JSON.parse(raw.toString()) as ClientToHostMsg;
      } catch {
        return;
      }
      if (!msg || !msg.fromClientId) return;

      if (msg.type === 'disconnect') {
        manager.handleDisconnect(msg.fromClientId);
        return;
      }

      if (msg.type !== 'emit' || !msg.event) return;

      if (msg.event === 'room:join') {
        const joinPayload = msg.payload as {
          code: string;
          playerId: string;
          name: string;
          avatar: string;
        };
        const res = manager.joinRoom({
          code: joinPayload.code.trim().toUpperCase(),
          socketId: msg.fromClientId,
          playerId: joinPayload.playerId,
          name: joinPayload.name,
          avatar: joinPayload.avatar,
        });
        if (res.ok) {
          this.guestPlayerByClientId.set(msg.fromClientId, joinPayload.playerId);
          const snap = manager.getSnapshotForPlayer(code, joinPayload.playerId);
          if (snap) {
            client.publish(
              `${TOPIC_PREFIX}/${code}/to-client/${msg.fromClientId}`,
              JSON.stringify({
                type: 'event',
                event: 'room:state',
                payload: snap,
              } satisfies HostToClientMsg),
              { qos: 1 }
            );
          }
        }
        if (msg.reqId) {
          client.publish(
            `${TOPIC_PREFIX}/${code}/to-client/${msg.fromClientId}`,
            JSON.stringify({
              type: 'ack',
              reqId: msg.reqId,
              res,
            } satisfies HostToClientMsg),
            { qos: 1 }
          );
        }
        return;
      }

      const boundPlayerId = this.guestPlayerByClientId.get(msg.fromClientId);
      if (!boundPlayerId) return;

      if (msg.event === 'room:leave') {
        manager.leaveRoom(code, boundPlayerId, msg.fromClientId);
        this.guestPlayerByClientId.delete(msg.fromClientId);
        return;
      }

      const res = this.executeRoomAction(manager, code, boundPlayerId, msg.event, msg.payload);
      if (msg.reqId) {
        client.publish(
          `${TOPIC_PREFIX}/${code}/to-client/${msg.fromClientId}`,
          JSON.stringify({
            type: 'ack',
            reqId: msg.reqId,
            res,
          } satisfies HostToClientMsg),
          { qos: 1 }
        );
      }
    });

    // Notify any previously connected guests (e.g. after host page refresh)
    client.publish(
      `${TOPIC_PREFIX}/${code}/broadcast`,
      JSON.stringify({
        type: 'event',
        event: 'room:host_reconnected',
        payload: { code },
      } satisfies HostToClientMsg),
      { qos: 1 }
    );
  }

  private async handleHostCreate(
    payload: {
      playerId: string;
      name: string;
      avatar: string;
      gameId?: string;
      modeId?: string;
      rules?: Record<string, unknown>;
    },
    ack?: AckFn
  ): Promise<void> {
    this.cleanupAll(true);

    const manager = this.createHostManager();
    const created = manager.createRoom({
      socketId: 'host',
      playerId: payload.playerId,
      name: payload.name,
      avatar: payload.avatar,
      gameId: payload.gameId,
      modeId: payload.modeId,
      rules: payload.rules,
    });

    if (created.error || !created.code) {
      ack?.({ ok: false, error: created.error });
      return;
    }

    const code = created.code;
    this.hostRoomManager = manager;
    this.hostRoomCode = code;
    this.hostPlayerId = payload.playerId;

    try {
      await this.connectHostMqtt(manager, code);
      const snap = manager.getSnapshotForPlayer(code, payload.playerId);
      if (snap) this.dispatchLocal('room:state', snap);
      ack?.({ ok: true, code });
    } catch (err) {
      console.error('[Online Host Error]', err);
      this.cleanupAll(true);
      ack?.({
        ok: false,
        error: {
          ar: 'تعذّر الاتصال بخادم الغرف. تأكد من اتصال الإنترنت وحاول مرة أخرى.',
          en: 'Could not connect to room relay. Check your internet and try again.',
        },
      });
    }
  }

  private async handleHostRestore(
    payload: { code?: string; playerId: string },
    ack?: AckFn
  ): Promise<void> {
    const serialized = loadHostRoomFromStorage();
    if (!serialized) {
      ack?.({ ok: false });
      return;
    }

    this.cleanupAll(false);
    const manager = this.createHostManager();
    const restoredCode = manager.restoreRoom(serialized, 'host');
    if (!restoredCode || (payload.code && restoredCode !== payload.code.trim().toUpperCase())) {
      this.cleanupAll(true);
      ack?.({ ok: false });
      return;
    }

    this.hostRoomManager = manager;
    this.hostRoomCode = restoredCode;
    this.hostPlayerId = payload.playerId;

    try {
      await this.connectHostMqtt(manager, restoredCode);
      const snap = manager.getSnapshotForPlayer(restoredCode, payload.playerId);
      if (snap) this.dispatchLocal('room:state', snap);
      ack?.({ ok: true, code: restoredCode });
    } catch (err) {
      console.error('[Online Host Restore Error]', err);
      // Keep local room state even if MQTT temporarily fails; reconnect will recover
      const snap = manager.getSnapshotForPlayer(restoredCode, payload.playerId);
      if (snap) this.dispatchLocal('room:state', snap);
      ack?.({ ok: true, code: restoredCode });
    }
  }

  private async handleJoin(
    payload: { code: string; playerId: string; name: string; avatar: string },
    ack?: AckFn
  ): Promise<void> {
    const code = payload.code.trim().toUpperCase();
    if (!code) {
      ack?.({
        ok: false,
        error: { ar: 'أدخل رمز الغرفة.', en: 'Enter a room code.' },
      });
      return;
    }

    // If we are already the host of this room, rejoin locally
    if (this.hostRoomManager && this.hostRoomCode === code) {
      const res = this.hostRoomManager.joinRoom({
        code,
        socketId: 'host',
        playerId: payload.playerId,
        name: payload.name,
        avatar: payload.avatar,
      });
      if (res.ok) {
        const snap = this.hostRoomManager.getSnapshotForPlayer(code, payload.playerId);
        if (snap) this.dispatchLocal('room:state', snap);
      }
      ack?.(res);
      return;
    }

    this.cleanupAll(true);
    this.guestRoomCode = code;
    this.guestJoinPayload = { ...payload, code };

    try {
      const toHostTopic = `${TOPIC_PREFIX}/${code}/to-host`;
      const willPayload = JSON.stringify({
        type: 'disconnect',
        fromClientId: this.clientId,
      } satisfies ClientToHostMsg);

      const client = await connectMqttWithFallback(toHostTopic, willPayload);
      if (this.guestRoomCode !== code) {
        client.end(true);
        return;
      }
      this.guestClient = client;

      const myTopic = `${TOPIC_PREFIX}/${code}/to-client/${this.clientId}`;
      const broadcastTopic = `${TOPIC_PREFIX}/${code}/broadcast`;

      await new Promise<void>((resolve, reject) => {
        client.subscribe([myTopic, broadcastTopic], { qos: 1 }, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });

      // Resubscribe and resync whenever MQTT reconnects after a drop
      client.on('connect', () => {
        if (this.guestRoomCode !== code) return;
        client.subscribe([myTopic, broadcastTopic], { qos: 1 }, () => {
          this.resyncGuestState();
        });
      });

      client.on('message', (_topic, raw) => {
        let msg: HostToClientMsg;
        try {
          msg = JSON.parse(raw.toString()) as HostToClientMsg;
        } catch {
          return;
        }
        if (!msg) return;

        if (msg.type === 'ack' && msg.reqId) {
          const cb = this.pendingAcks.get(msg.reqId);
          if (cb) {
            this.pendingAcks.delete(msg.reqId);
            cb(msg.res);
          }
          return;
        }

        if (msg.type === 'event' && msg.event) {
          if (msg.event === 'room:host_reconnected') {
            this.resyncGuestState();
            return;
          }
          this.dispatchLocal(msg.event, msg.payload);
        }
      });

      // Send room:join with timeout
      const reqId = `req_${++this.reqSeq}`;
      let settled = false;
      const timeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.pendingAcks.delete(reqId);
          this.cleanupAll(true);
          ack?.({
            ok: false,
            error: {
              ar: 'الغرفة غير موجودة أو أن المضيف غير متصل حالياً.',
              en: 'Room not found or the host is currently offline.',
            },
          });
        }
      }, 9000);

      this.pendingAcks.set(reqId, (res) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        if (!res?.ok) {
          this.cleanupAll(true);
        }
        ack?.(res);
      });

      client.publish(
        toHostTopic,
        JSON.stringify({
          type: 'emit',
          fromClientId: this.clientId,
          reqId,
          event: 'room:join',
          payload: { ...payload, code },
        } satisfies ClientToHostMsg),
        { qos: 1 }
      );
    } catch (err) {
      console.error('[Online Guest Error]', err);
      this.cleanupAll(true);
      ack?.({
        ok: false,
        error: {
          ar: 'تعذّر الاتصال بخادم الغرف. تأكد من اتصال الإنترنت.',
          en: 'Could not connect to room relay. Check your internet connection.',
        },
      });
    }
  }

  private handleLeave(): void {
    if (this.guestClient && this.guestRoomCode) {
      try {
        this.guestClient.publish(
          `${TOPIC_PREFIX}/${this.guestRoomCode}/to-host`,
          JSON.stringify({
            type: 'emit',
            fromClientId: this.clientId,
            event: 'room:leave',
          } satisfies ClientToHostMsg)
        );
      } catch {
        // ignore
      }
    }
    this.cleanupAll(true);
  }

  private cleanupAll(clearHostStorage = false): void {
    if (clearHostStorage) {
      saveHostRoomToStorage(null);
    }
    this.guestPlayerByClientId.clear();
    if (this.hostClient) {
      try {
        this.hostClient.end(true);
      } catch {
        // ignore
      }
      this.hostClient = null;
    }
    this.hostRoomManager = null;
    this.hostRoomCode = null;
    this.hostPlayerId = null;

    if (this.guestClient) {
      try {
        this.guestClient.end(true);
      } catch {
        // ignore
      }
      this.guestClient = null;
    }
    this.guestRoomCode = null;
    this.guestJoinPayload = null;
    this.pendingAcks.clear();
  }

  private executeRoomAction(
    manager: RoomManager,
    code: string,
    playerId: string,
    event: string,
    payload: any
  ): any {
    switch (event) {
      case 'room:seat':
        return manager.selectSeat(code, playerId, payload?.seatIndex ?? null);
      case 'room:color':
        return manager.selectColor(code, playerId, payload?.color, payload?.targetPlayerId);
      case 'room:config':
        return manager.updateConfig(code, playerId, payload ?? {});
      case 'room:start':
        return manager.startGame(code, playerId);
      case 'game:action':
        return manager.applyGameAction(code, playerId, payload);
      case 'room:undo_request':
        return manager.requestUndo(code, playerId);
      case 'room:undo_respond':
        manager.respondUndo(code, playerId, Boolean(payload?.approve));
        return undefined;
      case 'room:return_lobby':
        return manager.returnToLobby(code, playerId);
      case 'room:chat':
        manager.sendChat(code, playerId, String(payload?.text ?? ''));
        return undefined;
      case 'room:reaction':
        manager.sendReaction(code, playerId, String(payload?.reactionId ?? ''));
        return undefined;
      default:
        return undefined;
    }
  }
}

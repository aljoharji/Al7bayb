import Peer, { type DataConnection } from 'peerjs';
import {
  RoomManager,
  type GameEngineEvent,
  type QuickReaction,
  type RoomSnapshot,
} from '@al7bayb/shared';

type Listener = (...args: any[]) => void;
type AckFn = (res: any) => void;

interface WireEmitMessage {
  type: 'emit';
  reqId?: string;
  event: string;
  payload?: any;
}

interface WireAckMessage {
  type: 'ack';
  reqId: string;
  res: any;
}

interface WireEventMessage {
  type: 'event';
  event: string;
  payload: any;
}

type WireMessage = WireEmitMessage | WireAckMessage | WireEventMessage;

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

const PEER_PREFIX = 'al7bayb-';

export class P2PSocket {
  private listeners = new Map<string, Set<Listener>>();

  // Host state
  private hostPeer: Peer | null = null;
  private hostRoomManager: RoomManager | null = null;
  private hostRoomCode: string | null = null;
  private hostPlayerId: string | null = null;
  private guestConns = new Map<string, DataConnection>();
  private connSeq = 0;

  // Guest state
  private guestPeer: Peer | null = null;
  private guestConn: DataConnection | null = null;
  private pendingAcks = new Map<string, AckFn>();
  private reqSeq = 0;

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
        console.error(`[P2P] listener error for ${event}:`, err);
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
      this.handleHostCreate(payload, ack);
      return this;
    }

    if (event === 'room:join') {
      this.handleJoin(payload, ack);
      return this;
    }

    if (event === 'room:leave') {
      this.handleLeave();
      return this;
    }

    // If we are the host, execute locally on RoomManager
    if (this.hostRoomManager && this.hostRoomCode && this.hostPlayerId) {
      const res = this.executeRoomAction(
        this.hostRoomManager,
        this.hostRoomCode,
        this.hostPlayerId,
        'host',
        event,
        payload
      );
      if (ack && res !== undefined) ack(res);
      return this;
    }

    // Otherwise we are a guest: forward over DataConnection
    if (this.guestConn && this.guestConn.open) {
      const reqId = ack ? `req_${++this.reqSeq}` : undefined;
      if (reqId && ack) {
        this.pendingAcks.set(reqId, ack);
      }
      const msg: WireEmitMessage = { type: 'emit', reqId, event, payload };
      this.guestConn.send(msg);
    } else if (ack) {
      ack({
        ok: false,
        error: {
          ar: 'انقطع الاتصال بالمضيف.',
          en: 'Disconnected from room host.',
        },
      });
    }

    return this;
  }

  private handleHostCreate(
    payload: {
      playerId: string;
      name: string;
      avatar: string;
      gameId?: string;
      modeId?: string;
      rules?: Record<string, unknown>;
    },
    ack?: AckFn
  ): void {
    this.cleanupAll();

    const manager = new RoomManager({
      onRoomUpdated: (roomCode) => {
        const sockets = manager.getRoomSocketIds(roomCode);
        for (const { socketId, playerId } of sockets) {
          const snapshot: RoomSnapshot | null = manager.getSnapshotForPlayer(roomCode, playerId);
          if (!snapshot) continue;
          if (socketId === 'host') {
            this.dispatchLocal('room:state', snapshot);
          } else {
            const conn = this.guestConns.get(socketId);
            if (conn && conn.open) {
              const msg: WireEventMessage = { type: 'event', event: 'room:state', payload: snapshot };
              conn.send(msg);
            }
          }
        }
      },
      onGameEvents: (_roomCode, events: GameEngineEvent[]) => {
        this.dispatchLocal('game:events', events);
        const msg: WireEventMessage = { type: 'event', event: 'game:events', payload: events };
        for (const conn of this.guestConns.values()) {
          if (conn.open) conn.send(msg);
        }
      },
      onReaction: (_roomCode, reaction: QuickReaction) => {
        this.dispatchLocal('room:reaction', reaction);
        const msg: WireEventMessage = { type: 'event', event: 'room:reaction', payload: reaction };
        for (const conn of this.guestConns.values()) {
          if (conn.open) conn.send(msg);
        }
      },
    });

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

    let settled = false;
    const peer = new Peer(`${PEER_PREFIX}${code}`, {
      config: { iceServers: ICE_SERVERS },
    });
    this.hostPeer = peer;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        this.cleanupAll();
        ack?.({
          ok: false,
          error: {
            ar: 'انتهت مهلة إنشاء الغرفة. تأكد من اتصال الإنترنت.',
            en: 'Timed out creating room. Check your internet connection.',
          },
        });
      }
    }, 12000);

    peer.on('open', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      const snap = manager.getSnapshotForPlayer(code, payload.playerId);
      if (snap) this.dispatchLocal('room:state', snap);
      ack?.({ ok: true, code });
    });

    peer.on('connection', (conn) => {
      const connId = `p2p_${++this.connSeq}`;
      let boundPlayerId: string | null = null;
      this.guestConns.set(connId, conn);

      conn.on('data', (raw) => {
        const msg = raw as WireMessage;
        if (!msg || msg.type !== 'emit') return;

        if (msg.event === 'room:join') {
          const joinPayload = msg.payload as {
            code: string;
            playerId: string;
            name: string;
            avatar: string;
          };
          const res = manager.joinRoom({
            code: joinPayload.code.trim().toUpperCase(),
            socketId: connId,
            playerId: joinPayload.playerId,
            name: joinPayload.name,
            avatar: joinPayload.avatar,
          });
          if (res.ok) {
            boundPlayerId = joinPayload.playerId;
            const snap = manager.getSnapshotForPlayer(code, joinPayload.playerId);
            if (snap && conn.open) {
              conn.send({ type: 'event', event: 'room:state', payload: snap } satisfies WireEventMessage);
            }
          }
          if (msg.reqId && conn.open) {
            conn.send({ type: 'ack', reqId: msg.reqId, res } satisfies WireAckMessage);
          }
          return;
        }

        if (!boundPlayerId) return;

        if (msg.event === 'room:leave') {
          manager.leaveRoom(code, boundPlayerId, connId);
          this.guestConns.delete(connId);
          conn.close();
          return;
        }

        const res = this.executeRoomAction(manager, code, boundPlayerId, connId, msg.event, msg.payload);
        if (msg.reqId && conn.open) {
          conn.send({ type: 'ack', reqId: msg.reqId, res } satisfies WireAckMessage);
        }
      });

      conn.on('close', () => {
        this.guestConns.delete(connId);
        manager.handleDisconnect(connId);
      });

      conn.on('error', () => {
        this.guestConns.delete(connId);
        manager.handleDisconnect(connId);
      });
    });

    peer.on('error', (err) => {
      console.error('[P2P Host Error]', err);
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        this.cleanupAll();
        ack?.({
          ok: false,
          error: {
            ar: 'تعذّر فتح الغرفة أونلاين. حاول مرة أخرى.',
            en: 'Could not open online room. Please try again.',
          },
        });
      }
    });
  }

  private handleJoin(
    payload: { code: string; playerId: string; name: string; avatar: string },
    ack?: AckFn
  ): void {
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

    this.cleanupAll();

    let settled = false;
    const peer = new Peer({
      config: { iceServers: ICE_SERVERS },
    });
    this.guestPeer = peer;

    const fail = (ar: string, en: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      this.cleanupAll();
      ack?.({ ok: false, error: { ar, en } });
    };

    const timeout = setTimeout(() => {
      fail(
        'تعذّر الوصول للمضيف. تأكد من الرمز وأن المضيف ما زال في الغرفة.',
        'Could not reach room host. Check the code and make sure the host is still in the room.'
      );
    }, 12000);

    peer.on('open', () => {
      const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      this.guestConn = conn;

      conn.on('open', () => {
        const reqId = `req_${++this.reqSeq}`;
        this.pendingAcks.set(reqId, (res) => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
          }
          if (!res?.ok) {
            this.cleanupAll();
          }
          ack?.(res);
        });
        conn.send({
          type: 'emit',
          reqId,
          event: 'room:join',
          payload: { ...payload, code },
        } satisfies WireEmitMessage);
      });

      conn.on('data', (raw) => {
        const msg = raw as WireMessage;
        if (!msg) return;
        if (msg.type === 'ack') {
          const cb = this.pendingAcks.get(msg.reqId);
          if (cb) {
            this.pendingAcks.delete(msg.reqId);
            cb(msg.res);
          }
          return;
        }
        if (msg.type === 'event') {
          this.dispatchLocal(msg.event, msg.payload);
        }
      });

      conn.on('close', () => {
        for (const cb of this.pendingAcks.values()) {
          cb({
            ok: false,
            error: { ar: 'انقطع الاتصال بالمضيف.', en: 'Disconnected from host.' },
          });
        }
        this.pendingAcks.clear();
      });

      conn.on('error', () => {
        fail('تعذّر الاتصال بغرفة المضيف.', 'Failed to connect to host room.');
      });
    });

    peer.on('error', (err: any) => {
      console.error('[P2P Guest Error]', err);
      if (err?.type === 'peer-unavailable') {
        fail(
          'الغرفة غير موجودة أو أن المضيف أغلقها.',
          'Room not found or the host closed it.'
        );
      } else {
        fail('تعذّر الاتصال بشبكة الغرف.', 'Could not connect to P2P network.');
      }
    });
  }

  private handleLeave(): void {
    if (this.guestConn && this.guestConn.open) {
      try {
        this.guestConn.send({ type: 'emit', event: 'room:leave' } satisfies WireEmitMessage);
      } catch {
        // ignore
      }
    }
    this.cleanupAll();
  }

  private cleanupAll(): void {
    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    if (this.hostPeer) {
      try {
        this.hostPeer.destroy();
      } catch {
        // ignore
      }
      this.hostPeer = null;
    }
    this.hostRoomManager = null;
    this.hostRoomCode = null;
    this.hostPlayerId = null;

    if (this.guestConn) {
      try {
        this.guestConn.close();
      } catch {
        // ignore
      }
      this.guestConn = null;
    }
    if (this.guestPeer) {
      try {
        this.guestPeer.destroy();
      } catch {
        // ignore
      }
      this.guestPeer = null;
    }
    this.pendingAcks.clear();
  }

  private executeRoomAction(
    manager: RoomManager,
    code: string,
    playerId: string,
    _socketId: string,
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

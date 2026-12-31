import { getGamePlugin } from './games/registry.js';
import type { GameEngineEvent } from './types/game-plugin.js';
import {
  PLAYER_COLOR_PALETTE,
  QUICK_REACTIONS,
  type ChatMessage,
  type ControlMode,
  type LocalizedText,
  type PlayerSessionStats,
  type QuickReaction,
  type RoomPlayer,
  type RoomSnapshot,
  type RoomStatus,
  type UndoRequest,
} from './types/platform.js';

interface InternalRoom {
  code: string;
  hostId: string;
  gameId: string;
  modeId: string;
  rules: Record<string, unknown>;
  controlMode: ControlMode;
  gameControlOverrides: Record<string, ControlMode>;
  status: RoomStatus;
  players: Map<string, RoomPlayer>;
  socketToPlayer: Map<string, string>; // socketId -> playerId
  sessionStats: Map<string, PlayerSessionStats>;
  chat: ChatMessage[];
  undoRequest: UndoRequest | null;
  undoStack: unknown[];
  gameState: unknown | null;
  turnDeadline: number | null;
  turnTimerHandle: ReturnType<typeof setTimeout> | null;
  createdAt: number;
  lastActivityAt: number;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CHAT_HISTORY = 80;
const MAX_UNDO_DEPTH = 15;

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

export interface RoomBroadcastCallbacks {
  onRoomUpdated: (roomCode: string) => void;
  onGameEvents: (roomCode: string, events: GameEngineEvent[]) => void;
  onReaction: (roomCode: string, reaction: QuickReaction) => void;
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private callbacks: RoomBroadcastCallbacks;

  constructor(callbacks: RoomBroadcastCallbacks) {
    this.callbacks = callbacks;
  }

  public getRoomSummary(code: string): {
    code: string;
    gameId: string;
    modeId: string;
    status: RoomStatus;
    playerCount: number;
    maxPlayers: number;
  } | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    const plugin = getGamePlugin(room.gameId);
    const mode = plugin?.modes.find((m) => m.id === room.modeId) ?? plugin?.modes[0];
    return {
      code: room.code,
      gameId: room.gameId,
      modeId: room.modeId,
      status: room.status,
      playerCount: room.players.size,
      maxPlayers: mode?.playerCount ?? 4,
    };
  }

  public getRoomSocketIds(code: string): Array<{ socketId: string; playerId: string }> {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return [];
    const list: Array<{ socketId: string; playerId: string }> = [];
    for (const [socketId, playerId] of room.socketToPlayer.entries()) {
      list.push({ socketId, playerId });
    }
    return list;
  }

  public getSnapshotForPlayer(code: string, viewerPlayerId: string | null): RoomSnapshot | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    const plugin = getGamePlugin(room.gameId);
    const sanitizedState =
      room.gameState && plugin ? plugin.sanitizeStateForPlayer(room.gameState, viewerPlayerId) : null;

    return {
      code: room.code,
      hostId: room.hostId,
      gameId: room.gameId,
      modeId: room.modeId,
      rules: { ...room.rules },
      controlMode: room.controlMode,
      gameControlOverrides: { ...room.gameControlOverrides },
      status: room.status,
      players: Array.from(room.players.values()).sort((a, b) => {
        if (a.seatIndex !== null && b.seatIndex !== null) return a.seatIndex - b.seatIndex;
        if (a.seatIndex !== null) return -1;
        if (b.seatIndex !== null) return 1;
        return a.name.localeCompare(b.name);
      }),
      sessionStats: Array.from(room.sessionStats.values()).sort((a, b) => b.wins - a.wins || b.kills - a.kills),
      chat: [...room.chat],
      undoRequest: room.undoRequest ? { ...room.undoRequest, approvals: [...room.undoRequest.approvals] } : null,
      turnDeadline: room.turnDeadline,
      gameState: sanitizedState,
      createdAt: room.createdAt,
    };
  }

  private ensureSessionStat(room: InternalRoom, player: { id: string; name: string; avatar: string }): void {
    const existing = room.sessionStats.get(player.id);
    if (existing) {
      existing.name = player.name;
      existing.avatar = player.avatar;
      return;
    }
    room.sessionStats.set(player.id, {
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      gamesPlayed: 0,
      wins: 0,
      kills: 0,
      burns: 0,
      streak: 0,
    });
  }

  private assignFreeSeat(room: InternalRoom, player: RoomPlayer): void {
    const plugin = getGamePlugin(room.gameId);
    const mode = plugin?.modes.find((m) => m.id === room.modeId) ?? plugin?.modes[0];
    if (!mode) return;
    const taken = new Set(
      Array.from(room.players.values())
        .map((p) => p.seatIndex)
        .filter((s): s is number => s !== null)
    );
    for (let s = 0; s < mode.playerCount; s++) {
      if (!taken.has(s)) {
        player.seatIndex = s;
        player.teamIndex = mode.seatTeams[s] ?? s;
        return;
      }
    }
    player.seatIndex = null;
    player.teamIndex = null;
  }

  private recomputeSeatsForMode(room: InternalRoom): void {
    const plugin = getGamePlugin(room.gameId);
    const mode = plugin?.modes.find((m) => m.id === room.modeId) ?? plugin?.modes[0];
    if (!mode) return;

    const players = Array.from(room.players.values());
    // Clear seats out of range
    for (const p of players) {
      if (p.seatIndex !== null && p.seatIndex >= mode.playerCount) {
        p.seatIndex = null;
        p.teamIndex = null;
      }
    }
    // Reassign teamIndex for seated players & auto-seat unseated players if slots exist
    for (const p of players) {
      if (p.seatIndex !== null) {
        p.teamIndex = mode.seatTeams[p.seatIndex] ?? p.seatIndex;
      } else {
        this.assignFreeSeat(room, p);
      }
    }
  }

  private assignFreeColor(room: InternalRoom, player: RoomPlayer): void {
    const taken = new Set(
      Array.from(room.players.values())
        .filter((p) => p.id !== player.id && p.color)
        .map((p) => p.color!)
    );
    const free = PLAYER_COLOR_PALETTE.find((c) => !taken.has(c.hex));
    player.color = free ? free.hex : PLAYER_COLOR_PALETTE[0].hex;
  }

  public createRoom(params: {
    socketId: string;
    playerId: string;
    name: string;
    avatar: string;
    gameId?: string;
    modeId?: string;
    rules?: Record<string, unknown>;
  }): { code: string; error?: LocalizedText } {
    const gameId = params.gameId ?? 'jackaroo';
    const plugin = getGamePlugin(gameId);
    if (!plugin) {
      return {
        code: '',
        error: { ar: 'اللعبة المطلوبة غير متاحة حالياً', en: 'Selected game is not available yet' },
      };
    }

    const code = generateRoomCode(new Set(this.rooms.keys()));
    const modeId =
      params.modeId && plugin.modes.some((m) => m.id === params.modeId)
        ? params.modeId
        : plugin.defaultModeId;
    const mode = plugin.modes.find((m) => m.id === modeId)!;
    const rules = plugin.normalizeRules(params.rules ?? plugin.getDefaultRules());

    const hostPlayer: RoomPlayer = {
      id: params.playerId,
      name: params.name.trim() || 'لاعب',
      avatar: params.avatar || '☕',
      color: PLAYER_COLOR_PALETTE[0].hex,
      connected: true,
      isHost: true,
      seatIndex: 0,
      teamIndex: mode.seatTeams[0] ?? 0,
      ready: true,
    };

    const room: InternalRoom = {
      code,
      hostId: params.playerId,
      gameId,
      modeId,
      rules,
      controlMode: 'host',
      gameControlOverrides: {},
      status: 'lobby',
      players: new Map([[params.playerId, hostPlayer]]),
      socketToPlayer: new Map([[params.socketId, params.playerId]]),
      sessionStats: new Map(),
      chat: [],
      undoRequest: null,
      undoStack: [],
      gameState: null,
      turnDeadline: null,
      turnTimerHandle: null,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
    };

    this.ensureSessionStat(room, hostPlayer);
    this.rooms.set(code, room);
    this.callbacks.onRoomUpdated(code);
    return { code };
  }

  public joinRoom(params: {
    code: string;
    socketId: string;
    playerId: string;
    name: string;
    avatar: string;
  }): { ok: boolean; error?: LocalizedText } {
    const code = params.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return {
        ok: false,
        error: { ar: 'الغرفة غير موجودة — تأكد من الكود', en: 'Room not found — check the code' },
      };
    }

    room.lastActivityAt = Date.now();
    const existing = room.players.get(params.playerId);

    if (existing) {
      // Seamless reconnect!
      existing.connected = true;
      if (params.name.trim()) existing.name = params.name.trim();
      if (params.avatar) existing.avatar = params.avatar;
      // Remove stale socket mappings for this player
      for (const [sid, pid] of room.socketToPlayer.entries()) {
        if (pid === params.playerId) room.socketToPlayer.delete(sid);
      }
      room.socketToPlayer.set(params.socketId, params.playerId);
      this.ensureSessionStat(room, existing);
      this.callbacks.onRoomUpdated(code);
      return { ok: true };
    }

    const newPlayer: RoomPlayer = {
      id: params.playerId,
      name: params.name.trim() || 'لاعب',
      avatar: params.avatar || '🌙',
      connected: true,
      isHost: false,
      seatIndex: null,
      teamIndex: null,
      ready: true,
    };

    if (room.status === 'lobby') {
      this.assignFreeSeat(room, newPlayer);
    }
    this.assignFreeColor(room, newPlayer);

    room.players.set(params.playerId, newPlayer);
    room.socketToPlayer.set(params.socketId, params.playerId);
    this.ensureSessionStat(room, newPlayer);
    this.callbacks.onRoomUpdated(code);
    return { ok: true };
  }

  public handleDisconnect(socketId: string): void {
    for (const room of this.rooms.values()) {
      const playerId = room.socketToPlayer.get(socketId);
      if (!playerId) continue;
      room.socketToPlayer.delete(socketId);

      // Check if player still has another socket
      const stillConnected = Array.from(room.socketToPlayer.values()).includes(playerId);
      const player = room.players.get(playerId);
      if (player && !stillConnected) {
        player.connected = false;
        room.lastActivityAt = Date.now();
        this.callbacks.onRoomUpdated(room.code);
      }
      break;
    }
  }

  public leaveRoom(code: string, playerId: string, socketId?: string): void {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return;

    if (socketId) {
      room.socketToPlayer.delete(socketId);
    } else {
      for (const [sid, pid] of room.socketToPlayer.entries()) {
        if (pid === playerId) room.socketToPlayer.delete(sid);
      }
    }

    if (room.status === 'lobby') {
      room.players.delete(playerId);
      if (room.players.size === 0) {
        this.clearTurnTimer(room);
        this.rooms.delete(room.code);
        return;
      }
      if (room.hostId === playerId) {
        const nextHost = Array.from(room.players.values()).find((p) => p.connected) ?? Array.from(room.players.values())[0];
        if (nextHost) {
          room.hostId = nextHost.id;
          nextHost.isHost = true;
        }
      }
    } else {
      // Mid-game: keep seat reserved so they can reconnect
      const p = room.players.get(playerId);
      if (p) p.connected = false;
    }

    this.callbacks.onRoomUpdated(room.code);
  }

  public selectSeat(code: string, playerId: string, seatIndex: number | null): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || room.status !== 'lobby') {
      return { ok: false, error: { ar: 'لا يمكن تغيير المقعد أثناء اللعب', en: 'Cannot change seat during a game' } };
    }
    const player = room.players.get(playerId);
    if (!player) return { ok: false };

    const plugin = getGamePlugin(room.gameId);
    const mode = plugin?.modes.find((m) => m.id === room.modeId);
    if (!mode) return { ok: false };

    if (seatIndex === null) {
      player.seatIndex = null;
      player.teamIndex = null;
      this.callbacks.onRoomUpdated(room.code);
      return { ok: true };
    }

    if (seatIndex < 0 || seatIndex >= mode.playerCount) {
      return { ok: false, error: { ar: 'المقعد غير متاح', en: 'Invalid seat' } };
    }

    const occupant = Array.from(room.players.values()).find((p) => p.seatIndex === seatIndex && p.id !== playerId);
    if (occupant) {
      // If host is moving someone, swap seats; otherwise disallow stealing occupied seat
      if (room.hostId === playerId) {
        const oldSeat = player.seatIndex;
        occupant.seatIndex = oldSeat;
        occupant.teamIndex = oldSeat !== null ? (mode.seatTeams[oldSeat] ?? oldSeat) : null;
      } else {
        return { ok: false, error: { ar: 'المقعد محجوز للاعب آخر', en: 'Seat is already taken' } };
      }
    }

    player.seatIndex = seatIndex;
    player.teamIndex = mode.seatTeams[seatIndex] ?? seatIndex;
    if (!player.color) {
      const usedColors = new Set(
        Array.from(room.players.values())
          .filter((p) => p.id !== playerId && p.color)
          .map((p) => p.color!)
      );
      const preferred = PLAYER_COLOR_PALETTE[seatIndex % PLAYER_COLOR_PALETTE.length].id;
      player.color = !usedColors.has(preferred)
        ? preferred
        : PLAYER_COLOR_PALETTE.find((c) => !usedColors.has(c.id))?.id ?? preferred;
    }
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public selectColor(
    code: string,
    requesterId: string,
    color: string,
    targetPlayerId?: string
  ): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || room.status !== 'lobby') {
      return { ok: false, error: { ar: 'لا يمكن تغيير اللون أثناء اللعب', en: 'Cannot change color during a game' } };
    }
    const targetId = targetPlayerId ?? requesterId;
    if (targetId !== requesterId && room.hostId !== requesterId) {
      return { ok: false, error: { ar: 'فقط اللاعب نفسه أو المضيف يقدر يغيّر اللون', en: 'Only the player or host can change this color' } };
    }
    const player = room.players.get(targetId);
    if (!player) return { ok: false };

    if (!PLAYER_COLOR_PALETTE.some((c) => c.id === color)) {
      return { ok: false, error: { ar: 'اللون غير متاح', en: 'Invalid color' } };
    }

    const takenBy = Array.from(room.players.values()).find(
      (p) => p.id !== targetId && p.seatIndex !== null && p.color === color
    );
    if (takenBy) {
      // Swap colors if the requester already has a color, otherwise block duplicate
      if (player.color) {
        takenBy.color = player.color;
      } else {
        return { ok: false, error: { ar: 'هذا اللون مختار من لاعب آخر', en: 'Color already taken by another player' } };
      }
    }

    player.color = color;
    room.lastActivityAt = Date.now();
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public updateConfig(
    code: string,
    playerId: string,
    patch: {
      gameId?: string;
      modeId?: string;
      rules?: Record<string, unknown>;
      controlMode?: ControlMode;
      gameControlOverrides?: Record<string, ControlMode>;
    }
  ): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { ok: false };
    if (room.hostId !== playerId) {
      return { ok: false, error: { ar: 'فقط منشئ الغرفة يعدّل الإعدادات', en: 'Only the host can change settings' } };
    }
    if (room.status !== 'lobby') {
      return { ok: false, error: { ar: 'ارجع للغرفة أولاً لتعديل القوانين', en: 'Return to lobby first to change rules' } };
    }

    if (patch.gameId && patch.gameId !== room.gameId) {
      const nextPlugin = getGamePlugin(patch.gameId);
      if (!nextPlugin) {
        return { ok: false, error: { ar: 'اللعبة غير متاحة بعد', en: 'Game is coming soon' } };
      }
      room.gameId = patch.gameId;
      room.modeId = nextPlugin.defaultModeId;
      room.rules = nextPlugin.getDefaultRules();
      this.recomputeSeatsForMode(room);
    }

    const plugin = getGamePlugin(room.gameId)!;
    if (patch.modeId && plugin.modes.some((m) => m.id === patch.modeId)) {
      room.modeId = patch.modeId;
      this.recomputeSeatsForMode(room);
    }

    if (patch.rules) {
      room.rules = plugin.normalizeRules({ ...room.rules, ...patch.rules });
    }

    if (patch.controlMode === 'host' || patch.controlMode === 'all') {
      room.controlMode = patch.controlMode;
    }

    if (patch.gameControlOverrides) {
      const nextOverrides: Record<string, ControlMode> = {};
      for (const [gid, mode] of Object.entries(patch.gameControlOverrides)) {
        if (mode === 'host' || mode === 'all') {
          nextOverrides[gid] = mode;
        }
      }
      room.gameControlOverrides = nextOverrides;
    }

    room.lastActivityAt = Date.now();
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public startGame(code: string, playerId: string, seed?: number): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { ok: false };
    if (room.hostId !== playerId) {
      return { ok: false, error: { ar: 'فقط منشئ الغرفة يقدر يبدأ الجيم', en: 'Only the host can start the game' } };
    }
    const plugin = getGamePlugin(room.gameId);
    const mode = plugin?.modes.find((m) => m.id === room.modeId);
    if (!plugin || !mode) return { ok: false };

    const seated = Array.from(room.players.values())
      .filter((p) => p.seatIndex !== null)
      .sort((a, b) => a.seatIndex! - b.seatIndex!);

    if (seated.length !== mode.playerCount) {
      return {
        ok: false,
        error: {
          ar: `هذا الوضع يحتاج ${mode.playerCount} لاعبين جالسين على المقاعد (الحالي: ${seated.length})`,
          en: `This mode requires ${mode.playerCount} seated players (currently ${seated.length})`,
        },
      };
    }

    const effectiveControlMode: ControlMode = room.gameControlOverrides[room.gameId] ?? room.controlMode;
    const effectiveRules: Record<string, unknown> = {
      ...room.rules,
      controlMode: effectiveControlMode,
      hostId: room.hostId,
    };

    room.gameState = plugin.createInitialState({
      modeId: room.modeId,
      rules: effectiveRules,
      players: seated.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        seatIndex: p.seatIndex!,
        teamIndex: mode.seatTeams[p.seatIndex!] ?? p.seatIndex!,
        color: p.color ?? PLAYER_COLOR_PALETTE[p.seatIndex! % PLAYER_COLOR_PALETTE.length].id,
      })),
      seed,
    });
    room.status = 'playing';
    room.undoStack = [];
    room.undoRequest = null;
    room.lastActivityAt = Date.now();

    this.scheduleTurnTimer(room);
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public applyGameAction(
    code: string,
    playerId: string,
    action: unknown
  ): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || room.status !== 'playing' || !room.gameState) {
      return { ok: false, error: { ar: 'لا توجد لعبة جارية حالياً', en: 'No active game' } };
    }
    const plugin = getGamePlugin(room.gameId);
    if (!plugin) return { ok: false };

    const prevState = room.gameState;
    const res = plugin.applyAction(prevState, playerId, action);
    if (res.error) {
      return { ok: false, error: res.error };
    }

    // Save undo snapshot (only for non-exchange or completed moves)
    room.undoStack.push(prevState);
    if (room.undoStack.length > MAX_UNDO_DEPTH) {
      room.undoStack.shift();
    }
    room.undoRequest = null;
    room.gameState = res.state;
    room.lastActivityAt = Date.now();

    this.handlePostAction(room, res.events);
    return { ok: true };
  }

  private handlePostAction(room: InternalRoom, events: GameEngineEvent[]): void {
    const plugin = getGamePlugin(room.gameId)!;
    const summary = plugin.getMatchSummary(room.gameState);

    if (summary) {
      room.status = 'finished';
      this.clearTurnTimer(room);
      // Record tonight's session stats!
      for (const p of room.players.values()) {
        if (p.seatIndex === null) continue;
        this.ensureSessionStat(room, p);
        const st = room.sessionStats.get(p.id)!;
        st.gamesPlayed += 1;
        st.kills += summary.playerKills[p.id] ?? 0;
        st.burns += summary.playerBurns[p.id] ?? 0;
        if (summary.winnerPlayerIds.includes(p.id)) {
          st.wins += 1;
          st.streak += 1;
        } else {
          st.streak = 0;
        }
      }
    } else {
      this.scheduleTurnTimer(room);
    }

    if (events.length > 0) {
      this.callbacks.onGameEvents(room.code, events);
    }
    this.callbacks.onRoomUpdated(room.code);
  }

  private clearTurnTimer(room: InternalRoom): void {
    if (room.turnTimerHandle) {
      clearTimeout(room.turnTimerHandle);
      room.turnTimerHandle = null;
    }
    room.turnDeadline = null;
  }

  private scheduleTurnTimer(room: InternalRoom): void {
    this.clearTurnTimer(room);
    if (room.status !== 'playing' || !room.gameState) return;
    const plugin = getGamePlugin(room.gameId);
    if (!plugin || !plugin.onTurnTimeout) return;

    const seconds = plugin.getTurnTimerSeconds(room.rules, room.gameState);
    if (!seconds || seconds <= 0) return;

    room.turnDeadline = Date.now() + seconds * 1000;
    room.turnTimerHandle = setTimeout(() => {
      if (room.status !== 'playing' || !room.gameState) return;
      const out = plugin.onTurnTimeout!(room.gameState);
      room.gameState = out.state;
      room.undoRequest = null;
      this.handlePostAction(room, out.events);
    }, seconds * 1000);
  }

  public requestUndo(code: string, playerId: string): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || room.status !== 'playing') return { ok: false };
    if (room.gameId === 'uno' || room.gameId === 'coup' || room.gameId === 'speed-cups' || room.rules.allowUndo === false) {
      return { ok: false, error: { ar: 'التراجع غير مفعّل في هذه اللعبة', en: 'Undo is disabled for this game' } };
    }
    if (room.undoStack.length === 0) {
      return { ok: false, error: { ar: 'لا توجد حركة سابقة للتراجع عنها', en: 'No previous move to undo' } };
    }
    const requester = room.players.get(playerId);
    if (!requester) return { ok: false };

    const seatedCount = Array.from(room.players.values()).filter((p) => p.seatIndex !== null).length;
    // Majority approval among seated players (requester auto-approves)
    const requiredApprovals = Math.max(2, Math.ceil(seatedCount / 2) + (seatedCount === 2 ? 1 : 0));

    room.undoRequest = {
      id: `undo_${Date.now()}`,
      requesterId: playerId,
      requesterName: requester.name,
      approvals: [playerId],
      requiredApprovals: Math.min(seatedCount, requiredApprovals),
      createdAt: Date.now(),
    };
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public respondUndo(code: string, playerId: string, approve: boolean): { ok: boolean } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || !room.undoRequest) return { ok: false };

    if (!approve) {
      room.undoRequest = null;
      this.callbacks.onRoomUpdated(room.code);
      return { ok: true };
    }

    if (!room.undoRequest.approvals.includes(playerId)) {
      room.undoRequest.approvals.push(playerId);
    }

    if (room.undoRequest.approvals.length >= room.undoRequest.requiredApprovals) {
      const prev = room.undoStack.pop();
      room.undoRequest = null;
      if (prev) {
        room.gameState = prev;
        this.scheduleTurnTimer(room);
        this.callbacks.onGameEvents(room.code, [
          {
            type: 'undo',
            actorId: playerId,
            message: {
              ar: 'تم التراجع عن آخر حركة بموافقة الجلسة',
              en: 'Last move was undone by room agreement',
            },
          },
        ]);
      }
    }

    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public returnToLobby(code: string, playerId: string): { ok: boolean; error?: LocalizedText } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { ok: false };
    if (room.hostId !== playerId) {
      return { ok: false, error: { ar: 'فقط منشئ الغرفة يرجّع الجميع للغرفة', en: 'Only the host can return to lobby' } };
    }
    this.clearTurnTimer(room);
    room.status = 'lobby';
    room.gameState = null;
    room.undoStack = [];
    room.undoRequest = null;
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public sendChat(code: string, playerId: string, text: string): { ok: boolean } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { ok: false };
    const player = room.players.get(playerId);
    const cleaned = text.trim().slice(0, 240);
    if (!player || !cleaned) return { ok: false };

    const msg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      playerName: player.name,
      avatar: player.avatar,
      text: cleaned,
      timestamp: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.shift();
    }
    this.callbacks.onRoomUpdated(room.code);
    return { ok: true };
  }

  public sendReaction(code: string, playerId: string, reactionId: string): { ok: boolean } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { ok: false };
    const player = room.players.get(playerId);
    const preset = QUICK_REACTIONS.find((r) => r.id === reactionId);
    if (!player || !preset) return { ok: false };

    const reaction: QuickReaction = {
      id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      playerName: player.name,
      reactionId: preset.id,
      label: preset.label,
      emoji: preset.emoji,
      timestamp: Date.now(),
    };
    this.callbacks.onReaction(room.code, reaction);
    return { ok: true };
  }

  /** Serialize a room for P2P host session persistence */
  public serializeRoom(code: string): string | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    return JSON.stringify({
      code: room.code,
      hostId: room.hostId,
      gameId: room.gameId,
      modeId: room.modeId,
      rules: room.rules,
      controlMode: room.controlMode,
      gameControlOverrides: room.gameControlOverrides,
      status: room.status,
      players: Array.from(room.players.entries()),
      sessionStats: Array.from(room.sessionStats.entries()),
      chat: room.chat,
      undoRequest: room.undoRequest,
      undoStack: room.undoStack.slice(-5),
      gameState: room.gameState,
      turnDeadline: room.turnDeadline,
      createdAt: room.createdAt,
      lastActivityAt: room.lastActivityAt,
    });
  }

  /** Restore a serialized room on P2P host page reload */
  public restoreRoom(serialized: string, hostSocketId: string): string | null {
    try {
      const data = JSON.parse(serialized) as {
        code: string;
        hostId: string;
        gameId: string;
        modeId: string;
        rules: Record<string, unknown>;
        controlMode?: ControlMode;
        gameControlOverrides?: Record<string, ControlMode>;
        status: RoomStatus;
        players: Array<[string, RoomPlayer]>;
        sessionStats: Array<[string, PlayerSessionStats]>;
        chat: ChatMessage[];
        undoRequest: UndoRequest | null;
        undoStack: unknown[];
        gameState: unknown | null;
        turnDeadline: number | null;
        createdAt: number;
        lastActivityAt: number;
      };
      if (!data?.code || !data?.hostId || !data?.gameId) return null;

      const players = new Map<string, RoomPlayer>(data.players ?? []);
      for (const p of players.values()) {
        p.connected = p.id === data.hostId;
      }

      const room: InternalRoom = {
        code: data.code.toUpperCase(),
        hostId: data.hostId,
        gameId: data.gameId,
        modeId: data.modeId,
        rules: data.rules ?? {},
        controlMode: data.controlMode ?? 'host',
        gameControlOverrides: data.gameControlOverrides ?? {},
        status: data.status ?? 'lobby',
        players,
        socketToPlayer: new Map([[hostSocketId, data.hostId]]),
        sessionStats: new Map<string, PlayerSessionStats>(data.sessionStats ?? []),
        chat: Array.isArray(data.chat) ? data.chat : [],
        undoRequest: data.undoRequest ?? null,
        undoStack: Array.isArray(data.undoStack) ? data.undoStack : [],
        gameState: data.gameState ?? null,
        turnDeadline: data.turnDeadline ?? null,
        turnTimerHandle: null,
        createdAt: data.createdAt ?? Date.now(),
        lastActivityAt: Date.now(),
      };

      this.rooms.set(room.code, room);
      if (room.status === 'playing') {
        this.scheduleTurnTimer(room);
      }
      this.callbacks.onRoomUpdated(room.code);
      return room.code;
    } catch {
      return null;
    }
  }

  /** Cleanup idle rooms older than 6 hours with zero connected players */
  public pruneIdleRooms(): void {
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const [code, room] of this.rooms.entries()) {
      if (room.socketToPlayer.size === 0 && room.lastActivityAt < cutoff) {
        this.clearTurnTimer(room);
        this.rooms.delete(code);
      }
    }
  }
}

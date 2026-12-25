import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager({
  onRoomUpdated: (roomCode) => {
    const sockets = roomManager.getRoomSocketIds(roomCode);
    for (const { socketId, playerId } of sockets) {
      const snapshot = roomManager.getSnapshotForPlayer(roomCode, playerId);
      if (snapshot) {
        io.to(socketId).emit('room:state', snapshot);
      }
    }
  },
  onGameEvents: (roomCode, events) => {
    io.to(`room:${roomCode}`).emit('game:events', events);
  },
  onReaction: (roomCode, reaction) => {
    io.to(`room:${roomCode}`).emit('room:reaction', reaction);
  },
});

setInterval(() => roomManager.pruneIdleRooms(), 15 * 60 * 1000);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'al7bayb-server', timestamp: Date.now() });
});

app.get('/api/rooms/:code', (req, res) => {
  const summary = roomManager.getRoomSummary(req.params.code);
  if (!summary) {
    res.status(404).json({ exists: false });
    return;
  }
  res.json({ exists: true, ...summary });
});

// Serve built client static files when available (single-container production deployment)
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

io.on('connection', (socket) => {
  let boundRoomCode: string | null = null;
  let boundPlayerId: string | null = null;

  socket.on(
    'room:create',
    (
      payload: {
        playerId: string;
        name: string;
        avatar: string;
        gameId?: string;
        modeId?: string;
        rules?: Record<string, unknown>;
      },
      ack?: (res: { ok: boolean; code?: string; error?: { ar: string; en: string } }) => void
    ) => {
      const result = roomManager.createRoom({
        socketId: socket.id,
        playerId: payload.playerId,
        name: payload.name,
        avatar: payload.avatar,
        gameId: payload.gameId,
        modeId: payload.modeId,
        rules: payload.rules,
      });

      if (result.error) {
        ack?.({ ok: false, error: result.error });
        return;
      }

      boundRoomCode = result.code;
      boundPlayerId = payload.playerId;
      socket.join(`room:${result.code}`);
      const snap = roomManager.getSnapshotForPlayer(result.code, payload.playerId);
      if (snap) socket.emit('room:state', snap);
      ack?.({ ok: true, code: result.code });
    }
  );

  socket.on(
    'room:join',
    (
      payload: { code: string; playerId: string; name: string; avatar: string },
      ack?: (res: { ok: boolean; code?: string; error?: { ar: string; en: string } }) => void
    ) => {
      const code = payload.code.trim().toUpperCase();
      const result = roomManager.joinRoom({
        code,
        socketId: socket.id,
        playerId: payload.playerId,
        name: payload.name,
        avatar: payload.avatar,
      });
      if (!result.ok) {
        ack?.({ ok: false, error: result.error });
        return;
      }

      boundRoomCode = code;
      boundPlayerId = payload.playerId;
      socket.join(`room:${code}`);
      const snap = roomManager.getSnapshotForPlayer(code, payload.playerId);
      if (snap) socket.emit('room:state', snap);
      ack?.({ ok: true, code });
    }
  );

  socket.on('room:leave', () => {
    if (boundRoomCode && boundPlayerId) {
      socket.leave(`room:${boundRoomCode}`);
      roomManager.leaveRoom(boundRoomCode, boundPlayerId, socket.id);
      boundRoomCode = null;
    }
  });

  socket.on(
    'room:seat',
    (
      payload: { seatIndex: number | null },
      ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void
    ) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.selectSeat(boundRoomCode, boundPlayerId, payload.seatIndex);
      ack?.(res);
    }
  );

  socket.on(
    'room:color',
    (
      payload: { color: string; targetPlayerId?: string },
      ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void
    ) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.selectColor(
        boundRoomCode,
        boundPlayerId,
        payload.color,
        payload.targetPlayerId
      );
      ack?.(res);
    }
  );

  socket.on(
    'room:config',
    (
      payload: { gameId?: string; modeId?: string; rules?: Record<string, unknown> },
      ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void
    ) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.updateConfig(boundRoomCode, boundPlayerId, payload);
      ack?.(res);
    }
  );

  socket.on(
    'room:start',
    (ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.startGame(boundRoomCode, boundPlayerId);
      ack?.(res);
    }
  );

  socket.on(
    'game:action',
    (
      action: unknown,
      ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void
    ) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.applyGameAction(boundRoomCode, boundPlayerId, action);
      ack?.(res);
    }
  );

  socket.on(
    'room:undo_request',
    (ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.requestUndo(boundRoomCode, boundPlayerId);
      ack?.(res);
    }
  );

  socket.on('room:undo_respond', (payload: { approve: boolean }) => {
    if (!boundRoomCode || !boundPlayerId) return;
    roomManager.respondUndo(boundRoomCode, boundPlayerId, payload.approve);
  });

  socket.on(
    'room:return_lobby',
    (ack?: (res: { ok: boolean; error?: { ar: string; en: string } }) => void) => {
      if (!boundRoomCode || !boundPlayerId) return;
      const res = roomManager.returnToLobby(boundRoomCode, boundPlayerId);
      ack?.(res);
    }
  );

  socket.on('room:chat', (payload: { text: string }) => {
    if (!boundRoomCode || !boundPlayerId) return;
    roomManager.sendChat(boundRoomCode, boundPlayerId, payload.text);
  });

  socket.on('room:reaction', (payload: { reactionId: string }) => {
    if (!boundRoomCode || !boundPlayerId) return;
    roomManager.sendReaction(boundRoomCode, boundPlayerId, payload.reactionId);
  });

  socket.on('disconnect', () => {
    roomManager.handleDisconnect(socket.id);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Al7bayb server listening on http://0.0.0.0:${PORT}`);
});

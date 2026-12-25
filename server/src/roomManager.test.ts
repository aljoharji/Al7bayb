import { describe, expect, it } from 'vitest';
import type { SanitizedJackarooState } from '@al7bayb/shared';
import { RoomManager } from './roomManager.js';

describe('RoomManager multiplayer lifecycle', () => {
  it('supports room creation, joining, mode switching, gameplay, undo approval, and returning to lobby', () => {
    const updates: string[] = [];
    const manager = new RoomManager({
      onRoomUpdated: (code) => updates.push(code),
      onGameEvents: () => {},
      onReaction: () => {},
    });

    const created = manager.createRoom({
      socketId: 's1',
      playerId: 'u1',
      name: 'أحمد',
      avatar: '☕',
      gameId: 'jackaroo',
      modeId: '2p_1v1',
      rules: { partnerCardExchange: false, allowUndo: true },
    });
    expect(created.error).toBeUndefined();
    const code = created.code;
    expect(code).toHaveLength(6);

    const joined = manager.joinRoom({
      code,
      socketId: 's2',
      playerId: 'u2',
      name: 'فهد',
      avatar: '🌙',
    });
    expect(joined.ok).toBe(true);

    // Start 2p_1v1 game
    const started = manager.startGame(code, 'u1', 123);
    expect(started.ok).toBe(true);

    const snapU1 = manager.getSnapshotForPlayer(code, 'u1')!;
    const snapU2 = manager.getSnapshotForPlayer(code, 'u2')!;
    const g1 = snapU1.gameState as SanitizedJackarooState;
    const g2 = snapU2.gameState as SanitizedJackarooState;

    // Hands are properly isolated
    expect(g1.players[0].hand).toHaveLength(4);
    expect(g1.players[1].hand).toBeNull();
    expect(g2.players[1].hand).toHaveLength(4);
    expect(g2.players[0].hand).toBeNull();

    // Active turn player makes a legal move
    const activeSeat = g1.currentTurnSeat;
    const activePlayerId = g1.players[activeSeat].id;
    const activeSnap = manager.getSnapshotForPlayer(code, activePlayerId)!;
    const activeState = activeSnap.gameState as SanitizedJackarooState;
    expect(activeState.viewerLegalActions.length).toBeGreaterThan(0);

    const moveRes = manager.applyGameAction(code, activePlayerId, activeState.viewerLegalActions[0]);
    expect(moveRes.ok).toBe(true);

    // Request undo & approve by other player
    const reqUndo = manager.requestUndo(code, activePlayerId);
    expect(reqUndo.ok).toBe(true);
    const otherPlayerId = activePlayerId === 'u1' ? 'u2' : 'u1';
    manager.respondUndo(code, otherPlayerId, true);

    const afterUndo = manager.getSnapshotForPlayer(code, activePlayerId)!.gameState as SanitizedJackarooState;
    expect(afterUndo.currentTurnSeat).toBe(activeSeat);
    expect(afterUndo.players[activeSeat].handCount).toBe(4);

    // Reconnect test
    manager.handleDisconnect('s2');
    const afterDisc = manager.getSnapshotForPlayer(code, 'u1')!;
    expect(afterDisc.players.find((p) => p.id === 'u2')?.connected).toBe(false);
    manager.joinRoom({ code, socketId: 's2_new', playerId: 'u2', name: 'فهد', avatar: '🌙' });
    const afterReconn = manager.getSnapshotForPlayer(code, 'u1')!;
    expect(afterReconn.players.find((p) => p.id === 'u2')?.connected).toBe(true);

    // Return to lobby & switch mode without losing players
    expect(manager.returnToLobby(code, 'u1').ok).toBe(true);
    expect(manager.updateConfig(code, 'u1', { modeId: '4p_2v2' }).ok).toBe(true);
    const lobbySnap = manager.getSnapshotForPlayer(code, 'u1')!;
    expect(lobbySnap.status).toBe('lobby');
    expect(lobbySnap.modeId).toBe('4p_2v2');
    expect(lobbySnap.players).toHaveLength(2);
  });
});

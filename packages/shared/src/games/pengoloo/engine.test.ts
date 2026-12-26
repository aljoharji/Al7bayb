import { describe, expect, it } from 'vitest';
import {
  EGG_COLORS,
  PengolooPlugin,
  applyPengolooAction,
  canPlayerPickPenguin,
  createPengolooInitialState,
  getDefaultPengolooRules,
  handlePengolooTimeout,
  type EggColor,
  type PengolooState,
} from './index.js';

function makePlayers(count: number, teamCount = 0) {
  return Array.from({ length: count }, (_, i) => ({
    id: `pl${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: '🐧',
    seatIndex: i,
    teamIndex: teamCount > 0 ? i % teamCount : i,
  }));
}

function forceDiceRng(c1: EggColor, c2: EggColor): () => number {
  const idx1 = EGG_COLORS.indexOf(c1);
  const idx2 = EGG_COLORS.indexOf(c2);
  let call = 0;
  return () => {
    const idx = call === 0 ? idx1 : idx2;
    call++;
    return (idx + 0.1) / EGG_COLORS.length;
  };
}

describe('Pengoloo engine', () => {
  it('creates 12 penguins with 2 eggs of each of the 6 colors', () => {
    const state = createPengolooInitialState({
      modeId: '4p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(4),
      seed: 42,
    });

    expect(state.penguins).toHaveLength(12);
    expect(state.phase).toBe('rolling');
    expect(state.players).toHaveLength(4);

    const counts = new Map<EggColor, number>();
    for (const p of state.penguins) {
      expect(p.location).toBe('center');
      expect(p.eggColor).not.toBeNull();
      counts.set(p.eggColor!, (counts.get(p.eggColor!) ?? 0) + 1);
    }
    for (const c of EGG_COLORS) {
      expect(counts.get(c)).toBe(2);
    }
  });

  it('sanitizes hidden egg colors until picked or finished', () => {
    let state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(2),
      seed: 10,
    });

    const beforePick = PengolooPlugin.sanitizeStateForPlayer(state, 'pl1') as PengolooState;
    expect(beforePick.penguins.every((p) => p.eggColor === null)).toBe(true);

    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'blue')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: 'p0' }).state;

    const afterPick = PengolooPlugin.sanitizeStateForPlayer(state, 'pl2') as PengolooState;
    expect(afterPick.penguins.find((p) => p.id === 'p0')?.eggColor).not.toBeNull();
    expect(afterPick.penguins.find((p) => p.id === 'p1')?.eggColor).toBeNull();
  });

  it('supports flexible matching (1 match = keep 1 & pass turn, 2 matches = keep 2 & extra turn)', () => {
    let state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(2),
      seed: 7,
    });

    const redPenguins = state.penguins.filter((p) => p.eggColor === 'red').map((p) => p.id);
    const bluePenguins = state.penguins.filter((p) => p.eggColor === 'blue').map((p) => p.id);
    const greenPenguins = state.penguins.filter((p) => p.eggColor === 'green').map((p) => p.id);

    // Roll Red + Blue, pick Red + Blue -> 2 matches -> extra turn!
    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'blue')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: redPenguins[0] }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: bluePenguins[0] }).state;
    expect(state.phase).toBe('resolving');
    expect(state.resolutionPreview?.matchedIds).toEqual([redPenguins[0], bluePenguins[0]]);
    expect(state.resolutionPreview?.extraTurn).toBe(true);

    state = applyPengolooAction(state, 'pl1', { type: 'resolve_turn' }).state;
    expect(state.players[0].score).toBe(2);
    expect(state.currentTurnSeat).toBe(0); // extra turn!

    // Roll Red + Blue again, pick Red + Green -> 1 match -> keep 1 & pass turn
    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'blue')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: redPenguins[1] }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: greenPenguins[0] }).state;
    expect(state.resolutionPreview?.matchedIds).toEqual([redPenguins[1]]);
    expect(state.resolutionPreview?.extraTurn).toBe(false);

    state = applyPengolooAction(state, 'pl1', { type: 'resolve_turn' }).state;
    expect(state.players[0].score).toBe(3);
    expect(state.currentTurnSeat).toBe(1); // passed to pl2
  });

  it('handles duplicate dice colors accurately', () => {
    let state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(2),
      seed: 12,
    });
    const redPenguins = state.penguins.filter((p) => p.eggColor === 'red').map((p) => p.id);
    const yellowPenguins = state.penguins.filter((p) => p.eggColor === 'yellow').map((p) => p.id);

    // Roll Red + Red, pick 1 Red + 1 Yellow -> 1 match
    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'red')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: redPenguins[0] }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: yellowPenguins[0] }).state;
    expect(state.resolutionPreview?.matchedIds).toEqual([redPenguins[0]]);

    // Even if we had picked both reds, both match!
    state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(2),
      seed: 12,
    });
    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'red')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: redPenguins[0] }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: redPenguins[1] }).state;
    expect(state.resolutionPreview?.matchedIds).toEqual([redPenguins[0], redPenguins[1]]);
    expect(state.resolutionPreview?.extraTurn).toBe(true);
  });

  it('enforces strict matching when matchRule is strict', () => {
    const rules = { ...getDefaultPengolooRules(), matchRule: 'strict' as const };
    let state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules,
      players: makePlayers(2),
      seed: 9,
    });
    const red = state.penguins.find((p) => p.eggColor === 'red')!.id;
    const green = state.penguins.find((p) => p.eggColor === 'green')!.id;

    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'blue')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: red }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: green }).state;
    expect(state.resolutionPreview?.matchedIds).toEqual([]);
    state = applyPengolooAction(state, 'pl1', { type: 'resolve_turn' }).state;
    expect(state.players[0].score).toBe(0);
    expect(state.currentTurnSeat).toBe(1);
  });

  it('allows stealing from opponents and respects team/late rules', () => {
    let state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(2),
      seed: 5,
    });
    const red = state.penguins.find((p) => p.eggColor === 'red')!.id;
    const blue = state.penguins.find((p) => p.eggColor === 'blue')!.id;

    // pl1 wins red, misses blue -> pl2's turn
    state = applyPengolooAction(state, 'pl1', { type: 'roll_dice' }, forceDiceRng('red', 'yellow')).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: red }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: blue }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'resolve_turn' }).state;
    expect(state.players[0].score).toBe(1);
    expect(state.currentTurnSeat).toBe(1);

    // pl2 rolls red + green and steals red from pl1!
    const green = state.penguins.find((p) => p.eggColor === 'green')!.id;
    expect(canPlayerPickPenguin(state, 'pl2', red)).toBe(true);
    state = applyPengolooAction(state, 'pl2', { type: 'roll_dice' }, forceDiceRng('red', 'green')).state;
    state = applyPengolooAction(state, 'pl2', { type: 'pick_penguin', penguinId: red }).state;
    state = applyPengolooAction(state, 'pl2', { type: 'pick_penguin', penguinId: green }).state;
    expect(state.resolutionPreview?.stolenIds).toEqual([red]);
    state = applyPengolooAction(state, 'pl2', { type: 'resolve_turn' }).state;
    expect(state.players[0].score).toBe(0);
    expect(state.players[1].score).toBe(2);
    expect(state.players[1].stealsCount).toBe(1);
  });

  it('prevents stealing from teammate in 2v2 mode', () => {
    let state = createPengolooInitialState({
      modeId: '2v2',
      rules: getDefaultPengolooRules(),
      players: makePlayers(4, 2), // pl1 & pl3 team 0, pl2 & pl4 team 1
      seed: 5,
    });
    const red = state.penguins.find((p) => p.eggColor === 'red')!.id;
    // Give red to pl1
    state = {
      ...state,
      penguins: state.penguins.map((p) => (p.id === red ? { ...p, location: 'pl1' } : p)),
    };
    expect(canPlayerPickPenguin(state, 'pl3', red)).toBe(false);
    expect(canPlayerPickPenguin(state, 'pl2', red)).toBe(true);
  });

  it('ends game when winTarget is reached and handles timeout', () => {
    const rules = { ...getDefaultPengolooRules(), winTarget: 4 as const };
    let state = createPengolooInitialState({
      modeId: '2p_ffa',
      rules,
      players: makePlayers(2),
      seed: 1,
    });

    // Give pl1 3 penguins already
    const first3 = state.penguins.slice(0, 3).map((p) => p.id);
    const fourth = state.penguins[3];
    const fifth = state.penguins[4];
    state = {
      ...state,
      penguins: state.penguins.map((p) =>
        first3.includes(p.id) ? { ...p, location: 'pl1' } : p
      ),
      players: state.players.map((pl, idx) => (idx === 0 ? { ...pl, score: 3 } : pl)),
    };

    state = applyPengolooAction(
      state,
      'pl1',
      { type: 'roll_dice' },
      forceDiceRng(fourth.eggColor!, fifth.eggColor!)
    ).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: fourth.id }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'pick_penguin', penguinId: fifth.id }).state;
    state = applyPengolooAction(state, 'pl1', { type: 'resolve_turn' }).state;

    expect(state.phase).toBe('finished');
    expect(state.winnerIds).toEqual(['pl1']);

    // Timeout on fresh game advances turn cleanly
    const fresh = createPengolooInitialState({
      modeId: '2p_ffa',
      rules: getDefaultPengolooRules(),
      players: makePlayers(2),
      seed: 2,
    });
    const afterTimeout = handlePengolooTimeout(fresh).state;
    expect(afterTimeout.turnNumber).toBe(2);
  });
});

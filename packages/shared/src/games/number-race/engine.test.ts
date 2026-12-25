import { describe, expect, it } from 'vitest';
import {
  NUMBER_RACE_TOTAL_CELLS,
  applyNumberRaceAction,
  createNumberRaceInitialState,
  getDefaultNumberRaceRules,
} from './engine.js';

const PLAYERS = [
  { id: 'p1', name: 'أحمد', avatar: '🔴', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🔵', seatIndex: 1, teamIndex: 1 },
];

describe('NumberRace engine', () => {
  it('randomly assigns seeker/filler and creates scattered 1..25 board', () => {
    const state = createNumberRaceInitialState({
      modeId: '1v1',
      rules: getDefaultNumberRaceRules(),
      players: PLAYERS,
      seed: 42,
    });

    expect(state.phase).toBe('picking');
    expect(state.maxNumber).toBe(25);
    expect(state.numberBoard).toHaveLength(25);
    expect(state.seekerSeat + state.fillerSeat).toBe(1);
    expect(state.seekerSeat).not.toBe(state.fillerSeat);
    expect(state.currentTarget).toBeNull();
  });

  it('supports custom max number and 1-100 preset', () => {
    const state100 = createNumberRaceInitialState({
      modeId: '1v1',
      rules: { ...getDefaultNumberRaceRules(), maxNumberPreset: '100' },
      players: PLAYERS,
      seed: 10,
    });
    expect(state100.maxNumber).toBe(100);
    expect(state100.numberBoard).toHaveLength(100);

    const stateCustom = createNumberRaceInitialState({
      modeId: '1v1',
      rules: { ...getDefaultNumberRaceRules(), maxNumberPreset: 'custom', customMaxNumber: 40 },
      players: PLAYERS,
      seed: 11,
    });
    expect(stateCustom.maxNumber).toBe(40);
    expect(stateCustom.numberBoard).toHaveLength(40);
  });

  it('runs full turn cycle: filler picks target, 3-2-1 countdown, seeker finds target and roles swap', () => {
    let state = createNumberRaceInitialState({
      modeId: '1v1',
      rules: getDefaultNumberRaceRules(),
      players: PLAYERS,
      seed: 100,
    });

    const initialSeeker = state.players[state.seekerSeat];
    const initialFiller = state.players[state.fillerSeat];

    // Seeker cannot pick target
    const badPick = applyNumberRaceAction(state, initialSeeker.id, {
      type: 'pick_target',
      number: 12,
      now: 1000,
    });
    expect(badPick.error).toBeDefined();

    // Filler picks target 12 -> enters countdown
    const picked = applyNumberRaceAction(state, initialFiller.id, {
      type: 'pick_target',
      number: 12,
      now: 1000,
    });
    expect(picked.error).toBeUndefined();
    state = picked.state;
    expect(state.phase).toBe('countdown');
    expect(state.currentTarget).toBe(12);

    // Begin race
    state = applyNumberRaceAction(state, initialFiller.id, {
      type: 'begin_race',
      now: 4000,
    }).state;
    expect(state.phase).toBe('racing');

    // Filler marks X cells sequentially: 0
    state = applyNumberRaceAction(state, initialFiller.id, {
      type: 'mark_x',
      cellIndex: 0,
      now: 4100,
    }).state;
    // Out of order mark_x (cell 5 when xCount is 1) is ignored
    state = applyNumberRaceAction(state, initialFiller.id, {
      type: 'mark_x',
      cellIndex: 5,
      now: 4150,
    }).state;
    expect(state.players[initialFiller.seatIndex].xCount).toBe(1);

    // Wrong tap freezes seeker for 0.8s
    const wrongTap = applyNumberRaceAction(state, initialSeeker.id, {
      type: 'tap_number',
      number: 7,
      now: 4200,
    });
    state = wrongTap.state;
    expect(state.players[initialSeeker.seatIndex].wrongTaps).toBe(1);
    expect(state.players[initialSeeker.seatIndex].frozenUntil).toBe(5000);

    // Tapping while frozen is ignored
    const frozenTap = applyNumberRaceAction(state, initialSeeker.id, {
      type: 'tap_number',
      number: 12,
      now: 4500,
    });
    state = frozenTap.state;
    expect(state.phase).toBe('racing');

    // After freeze expires, seeker finds 12 -> roles swap & 12 is crossed out
    const found = applyNumberRaceAction(state, initialSeeker.id, {
      type: 'tap_number',
      number: 12,
      now: 5100,
    });
    state = found.state;
    expect(state.phase).toBe('picking');
    expect(state.crossedNumbers[12]).toBe(initialSeeker.seatIndex);
    expect(state.seekerSeat).toBe(initialFiller.seatIndex);
    expect(state.fillerSeat).toBe(initialSeeker.seatIndex);
    expect(state.currentTarget).toBeNull();
    expect(state.players[initialSeeker.seatIndex].numbersFound).toBe(1);
  });

  it('allows quick role swap via yield_turn', () => {
    let state = createNumberRaceInitialState({
      modeId: '1v1',
      rules: getDefaultNumberRaceRules(),
      players: PLAYERS,
      seed: 55,
    });
    const firstSeeker = state.seekerSeat;
    const firstFiller = state.fillerSeat;

    state = applyNumberRaceAction(state, state.players[firstFiller].id, {
      type: 'pick_target',
      number: 3,
      now: 1000,
    }).state;
    state = applyNumberRaceAction(state, state.players[firstFiller].id, {
      type: 'begin_race',
      now: 4000,
    }).state;

    state = applyNumberRaceAction(state, state.players[firstSeeker].id, {
      type: 'yield_turn',
    }).state;
    expect(state.phase).toBe('picking');
    expect(state.seekerSeat).toBe(firstFiller);
    expect(state.fillerSeat).toBe(firstSeeker);
  });

  it('filler wins when reaching 60 X marks', () => {
    let state = createNumberRaceInitialState({
      modeId: '1v1',
      rules: getDefaultNumberRaceRules(),
      players: PLAYERS,
      seed: 7,
    });
    const filler = state.players[state.fillerSeat];

    state = applyNumberRaceAction(state, filler.id, {
      type: 'pick_target',
      number: 5,
      now: 1000,
    }).state;
    state = applyNumberRaceAction(state, filler.id, {
      type: 'begin_race',
      now: 4000,
    }).state;

    for (let i = 0; i < NUMBER_RACE_TOTAL_CELLS; i++) {
      state = applyNumberRaceAction(state, filler.id, {
        type: 'mark_x',
        cellIndex: i,
        now: 4000 + i * 50,
      }).state;
    }

    expect(state.phase).toBe('finished');
    expect(state.winnerSeats).toEqual([filler.seatIndex]);
    expect(state.players[filler.seatIndex].xCount).toBe(60);
  });
});

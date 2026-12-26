import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import {
  EGG_COLORS,
  type EggColor,
  type MatchRule,
  type PengolooAction,
  type PengolooPlayer,
  type PengolooResolutionPreview,
  type PengolooRules,
  type PengolooState,
  type PenguinPiece,
  type StealRule,
} from './types.js';

export const PENGOLOO_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبان (1 ضد 1)', en: '2 Players (1v1)' },
    description: { ar: 'مواجهة ثنائية في الذاكرة', en: 'Head-to-head memory duel' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (فردي)', en: '3 Players (FFA)' },
    description: { ar: 'منافسة ثلاثية على البطاريق', en: 'Three-way penguin hunt' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (فردي)', en: '4 Players (FFA)' },
    description: { ar: 'الوضع الكلاسيكي لـ 4 لاعبين', en: 'Classic 4-player free-for-all' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '2v2',
    label: { ar: '4 لاعبين (2 ضد 2)', en: '4 Players (2v2 Teams)' },
    description: { ar: 'فريقان يتشاركان في جمع البطاريق', en: 'Two teams competing for penguins' },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين (فردي)', en: '5 Players (FFA)' },
    description: { ar: 'تحدي الذاكرة لـ 5 لاعبين', en: '5-player memory challenge' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (فردي)', en: '6 Players (FFA)' },
    description: { ar: 'جلسة جماعية حماسية لـ 6 لاعبين', en: 'Lively 6-player party session' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
];

export function getDefaultPengolooRules(): PengolooRules {
  return {
    winTarget: 6,
    stealRule: 'always',
    matchRule: 'flexible',
    extraTurnOnDouble: true,
    revealDurationMs: 1500,
    turnTimerSeconds: 30,
    allowUndo: true,
  };
}

export function normalizePengolooRules(raw: Record<string, unknown>): PengolooRules {
  const def = getDefaultPengolooRules();
  const winTargetRaw = Number(raw.winTarget);
  const winTarget: PengolooRules['winTarget'] =
    winTargetRaw === 0 || winTargetRaw === 4 || winTargetRaw === 5 || winTargetRaw === 6
      ? winTargetRaw
      : def.winTarget;

  const stealRule: StealRule =
    raw.stealRule === 'always' || raw.stealRule === 'late' || raw.stealRule === 'off'
      ? raw.stealRule
      : def.stealRule;

  const matchRule: MatchRule =
    raw.matchRule === 'flexible' || raw.matchRule === 'strict'
      ? raw.matchRule
      : def.matchRule;

  const revealRaw = Number(raw.revealDurationMs);
  const revealDurationMs: PengolooRules['revealDurationMs'] =
    revealRaw === 1000 || revealRaw === 1500 || revealRaw === 2200
      ? revealRaw
      : def.revealDurationMs;

  const timerRaw = Number(raw.turnTimerSeconds);
  const turnTimerSeconds: PengolooRules['turnTimerSeconds'] =
    timerRaw === 0 || timerRaw === 20 || timerRaw === 30 || timerRaw === 45 || timerRaw === 60
      ? timerRaw
      : def.turnTimerSeconds;

  return {
    winTarget,
    stealRule,
    matchRule,
    extraTurnOnDouble:
      typeof raw.extraTurnOnDouble === 'boolean' ? raw.extraTurnOnDouble : def.extraTurnOnDouble,
    revealDurationMs,
    turnTimerSeconds,
    allowUndo: typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo,
  };
}

function createRng(seed?: number): () => number {
  let s = (seed ?? (Date.now() ^ Math.floor(Math.random() * 0xffffffff))) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createPengolooInitialState(params: {
  modeId: string;
  rules: PengolooRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
  seed?: number;
}): PengolooState {
  const mode = PENGOLOO_MODES.find((m) => m.id === params.modeId) ?? PENGOLOO_MODES[2];
  const rules = normalizePengolooRules(params.rules as unknown as Record<string, unknown>);
  const rng = createRng(params.seed);

  // 12 eggs: 2 of each of the 6 colors
  const eggPool: EggColor[] = [];
  for (const color of EGG_COLORS) {
    eggPool.push(color, color);
  }
  const shuffledEggs = shuffleWithRng(eggPool, rng);

  const penguins: PenguinPiece[] = shuffledEggs.map((eggColor, idx) => ({
    id: `p${idx}`,
    eggColor,
    location: 'center',
    slotIndex: idx,
  }));

  const players: PengolooPlayer[] = params.players
    .slice()
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: p.color,
      score: 0,
      stealsCount: 0,
      extraTurnsCount: 0,
    }));

  return {
    gameId: 'pengoloo',
    modeId: mode.id,
    teamCount: mode.teamCount,
    rules,
    players,
    penguins,
    currentTurnSeat: 0,
    phase: 'rolling',
    dice: null,
    picks: [],
    resolutionPreview: null,
    turnNumber: 1,
    winnerIds: [],
    winnerTeamIndex: null,
    lastActionSummary: {
      ar: 'بدأت الجولة! ارمِ النردين وابحث عن البيض المطابق.',
      en: 'Round started! Roll the dice and hunt for matching eggs.',
    },
  };
}

export function isStealingAllowed(state: PengolooState): boolean {
  if (state.rules.stealRule === 'always') return true;
  if (state.rules.stealRule === 'off') return false;
  const centerCount = state.penguins.filter((p) => p.location === 'center').length;
  return centerCount <= 4;
}

export function canPlayerPickPenguin(
  state: PengolooState,
  playerId: string,
  penguinId: string
): boolean {
  if (state.picks.includes(penguinId)) return false;
  const penguin = state.penguins.find((p) => p.id === penguinId);
  if (!penguin) return false;
  if (penguin.location === 'center') return true;

  if (!isStealingAllowed(state)) return false;
  if (penguin.location === playerId) return false;

  if (state.teamCount > 0) {
    const picker = state.players.find((p) => p.id === playerId);
    const owner = state.players.find((p) => p.id === penguin.location);
    if (picker && owner && picker.teamIndex === owner.teamIndex) {
      return false;
    }
  }
  return true;
}

export function getPickablePenguinIds(state: PengolooState, playerId: string): string[] {
  return state.penguins
    .filter((p) => canPlayerPickPenguin(state, playerId, p.id))
    .map((p) => p.id);
}

function computeResolutionPreview(
  state: PengolooState,
  picks: string[],
  dice: [EggColor, EggColor]
): PengolooResolutionPreview {
  const availableDice: Array<EggColor | null> = [dice[0], dice[1]];
  const rawMatched: string[] = [];
  const rawMismatched: string[] = [];
  const stolenIds: string[] = [];

  for (const pid of picks) {
    const piece = state.penguins.find((p) => p.id === pid);
    if (!piece || !piece.eggColor) {
      rawMismatched.push(pid);
      continue;
    }
    const dieIdx = availableDice.findIndex((d) => d === piece.eggColor);
    if (dieIdx !== -1) {
      availableDice[dieIdx] = null;
      rawMatched.push(pid);
      if (piece.location !== 'center') {
        stolenIds.push(pid);
      }
    } else {
      rawMismatched.push(pid);
    }
  }

  // Strict mode: must match all 2 picks to keep any
  if (state.rules.matchRule === 'strict' && rawMatched.length < 2) {
    return {
      matchedIds: [],
      mismatchedIds: [...picks],
      stolenIds: [],
      extraTurn: false,
    };
  }

  const extraTurn = state.rules.extraTurnOnDouble && rawMatched.length === 2;
  return {
    matchedIds: rawMatched,
    mismatchedIds: rawMismatched,
    stolenIds,
    extraTurn,
  };
}

function recomputeScores(players: PengolooPlayer[], penguins: PenguinPiece[]): PengolooPlayer[] {
  return players.map((pl) => ({
    ...pl,
    score: penguins.filter((pg) => pg.location === pl.id).length,
  }));
}

function evaluateWinner(
  players: PengolooPlayer[],
  penguins: PenguinPiece[],
  rules: PengolooRules,
  teamCount: number
): { winnerIds: string[]; winnerTeamIndex: number | null } {
  const centerRemaining = penguins.filter((p) => p.location === 'center').length;

  if (teamCount > 0) {
    const teamScores = new Map<number, number>();
    for (const p of players) {
      teamScores.set(p.teamIndex, (teamScores.get(p.teamIndex) ?? 0) + p.score);
    }

    if (rules.winTarget > 0) {
      for (const [teamIdx, total] of teamScores.entries()) {
        if (total >= rules.winTarget) {
          return {
            winnerIds: players.filter((p) => p.teamIndex === teamIdx).map((p) => p.id),
            winnerTeamIndex: teamIdx,
          };
        }
      }
    }

    if (centerRemaining === 0) {
      const maxScore = Math.max(...Array.from(teamScores.values()));
      const winningTeams = Array.from(teamScores.entries())
        .filter(([, s]) => s === maxScore)
        .map(([idx]) => idx);
      return {
        winnerIds: players.filter((p) => winningTeams.includes(p.teamIndex)).map((p) => p.id),
        winnerTeamIndex: winningTeams.length === 1 ? winningTeams[0] : null,
      };
    }

    return { winnerIds: [], winnerTeamIndex: null };
  }

  // Free-for-all
  if (rules.winTarget > 0) {
    const winner = players.find((p) => p.score >= rules.winTarget);
    if (winner) {
      return { winnerIds: [winner.id], winnerTeamIndex: null };
    }
  }

  if (centerRemaining === 0) {
    const maxScore = Math.max(...players.map((p) => p.score));
    return {
      winnerIds: players.filter((p) => p.score === maxScore).map((p) => p.id),
      winnerTeamIndex: null,
    };
  }

  return { winnerIds: [], winnerTeamIndex: null };
}

export function applyPengolooAction(
  state: PengolooState,
  playerId: string,
  action: PengolooAction,
  rngOverride?: () => number
): { state: PengolooState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت اللعبة بالفعل', en: 'Game has already finished' },
    };
  }

  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer) {
    return { state, events: [], error: { ar: 'لاعب غير صالح', en: 'Invalid player' } };
  }

  if (action.type === 'roll_dice') {
    if (activePlayer.id !== playerId) {
      return { state, events: [], error: { ar: 'ليس دورك الآن', en: 'Not your turn' } };
    }
    if (state.phase !== 'rolling') {
      return { state, events: [], error: { ar: 'تم رمي النرد بالفعل', en: 'Dice already rolled' } };
    }

    const rng = rngOverride ?? Math.random;
    const d1 = EGG_COLORS[Math.floor(rng() * EGG_COLORS.length)];
    const d2 = EGG_COLORS[Math.floor(rng() * EGG_COLORS.length)];
    const nextState: PengolooState = {
      ...state,
      dice: [d1, d2],
      picks: [],
      resolutionPreview: null,
      phase: 'picking_first',
      lastActionSummary: {
        ar: `${activePlayer.name} رمى النردين! اختر البطريق الأول.`,
        en: `${activePlayer.name} rolled the dice! Pick the 1st penguin.`,
      },
    };
    return {
      state: nextState,
      events: [
        {
          type: 'deal',
          actorId: playerId,
          message: {
            ar: `${activePlayer.name} رمى نردي الألوان`,
            en: `${activePlayer.name} rolled the color dice`,
          },
        },
      ],
    };
  }

  if (action.type === 'pick_penguin') {
    if (activePlayer.id !== playerId) {
      return { state, events: [], error: { ar: 'ليس دورك الآن', en: 'Not your turn' } };
    }
    if (state.phase !== 'picking_first' && state.phase !== 'picking_second') {
      return {
        state,
        events: [],
        error: { ar: 'لا يمكنك اختيار بطريق في هذه المرحلة', en: 'Cannot pick a penguin right now' },
      };
    }
    if (!canPlayerPickPenguin(state, playerId, action.penguinId)) {
      return {
        state,
        events: [],
        error: { ar: 'هذا البطريق غير متاح للاختيار', en: 'This penguin cannot be picked' },
      };
    }

    const nextPicks = [...state.picks, action.penguinId];
    const pickedPiece = state.penguins.find((p) => p.id === action.penguinId);
    const isStealAttempt = pickedPiece && pickedPiece.location !== 'center';

    if (state.phase === 'picking_first') {
      const tempState: PengolooState = { ...state, picks: nextPicks };
      const remainingPickable = getPickablePenguinIds(tempState, playerId);

      if (remainingPickable.length === 0 && state.dice) {
        // Edge case: only 1 pickable penguin existed in total
        const preview = computeResolutionPreview(state, nextPicks, state.dice);
        return {
          state: {
            ...state,
            picks: nextPicks,
            phase: 'resolving',
            resolutionPreview: preview,
          },
          events: [
            {
              type: 'move',
              actorId: playerId,
              message: {
                ar: `${activePlayer.name} كشف بطريقاً`,
                en: `${activePlayer.name} peeked under a penguin`,
              },
            },
          ],
        };
      }

      return {
        state: {
          ...state,
          picks: nextPicks,
          phase: 'picking_second',
          lastActionSummary: {
            ar: isStealAttempt
              ? `${activePlayer.name} يحاول السرقة! اختر البطريق الثاني.`
              : `${activePlayer.name} كشف البطريق الأول. اختر البطريق الثاني.`,
            en: isStealAttempt
              ? `${activePlayer.name} attempts a steal! Pick the 2nd penguin.`
              : `${activePlayer.name} peeked at 1st penguin. Pick the 2nd.`,
          },
        },
        events: [
          {
            type: 'move',
            actorId: playerId,
            message: {
              ar: `${activePlayer.name} كشف البطريق الأول`,
              en: `${activePlayer.name} peeked at the 1st penguin`,
            },
          },
        ],
      };
    }

    // picking_second -> resolving
    const dice = state.dice!;
    const preview = computeResolutionPreview(state, nextPicks, dice);
    const summary =
      preview.matchedIds.length === 2
        ? {
            ar: preview.extraTurn
              ? `رائع! ${activePlayer.name} طابق اللونين وحصل على دور إضافي!`
              : `رائع! ${activePlayer.name} طابق اللونين بنجاح!`,
            en: preview.extraTurn
              ? `Awesome! ${activePlayer.name} matched both and earned an extra turn!`
              : `Awesome! ${activePlayer.name} matched both eggs!`,
          }
        : preview.matchedIds.length === 1
          ? {
              ar: `${activePlayer.name} طابق لوناً واحداً وأخذ البطريق.`,
              en: `${activePlayer.name} matched 1 egg and claimed the penguin.`,
            }
          : {
              ar: `حظ أوفر! لم يطابق ${activePlayer.name} أي لون.`,
              en: `No match for ${activePlayer.name} this time.`,
            };

    return {
      state: {
        ...state,
        picks: nextPicks,
        phase: 'resolving',
        resolutionPreview: preview,
        lastActionSummary: summary,
      },
      events: [
        {
          type: preview.matchedIds.length > 0 ? 'safe' : 'move',
          actorId: playerId,
          message: summary,
        },
      ],
    };
  }

  if (action.type === 'resolve_turn') {
    if (state.phase !== 'resolving' || !state.resolutionPreview) {
      return {
        state,
        events: [],
        error: { ar: 'لا توجد نتيجة لتأكيدها', en: 'Nothing to resolve right now' },
      };
    }

    const preview = state.resolutionPreview;
    const events: GameEngineEvent[] = [];

    // Move matched penguins onto current player's ice board
    let nextSlotCounter = state.penguins.filter((p) => p.location === activePlayer.id).length;
    const nextPenguins = state.penguins.map((p) => {
      if (preview.matchedIds.includes(p.id)) {
        const wasSteal = p.location !== 'center';
        if (wasSteal) {
          events.push({
            type: 'eat',
            actorId: activePlayer.id,
            targetId: p.location,
            message: {
              ar: `${activePlayer.name} سرق بطريقاً!`,
              en: `${activePlayer.name} stole a penguin!`,
            },
          });
        }
        const updated: PenguinPiece = {
          ...p,
          location: activePlayer.id,
          slotIndex: nextSlotCounter++,
        };
        return updated;
      }
      return p;
    });

    let nextPlayers = recomputeScores(state.players, nextPenguins);
    nextPlayers = nextPlayers.map((pl) => {
      if (pl.id !== activePlayer.id) return pl;
      return {
        ...pl,
        stealsCount: pl.stealsCount + preview.stolenIds.length,
        extraTurnsCount: pl.extraTurnsCount + (preview.extraTurn ? 1 : 0),
      };
    });

    const { winnerIds, winnerTeamIndex } = evaluateWinner(
      nextPlayers,
      nextPenguins,
      state.rules,
      state.teamCount
    );

    if (winnerIds.length > 0) {
      const winnerNames = nextPlayers
        .filter((p) => winnerIds.includes(p.id))
        .map((p) => p.name)
        .join(' & ');
      events.push({
        type: 'win',
        actorId: winnerIds[0],
        message: {
          ar: `فاز ${winnerNames} بلعبة الذاكرة!`,
          en: `${winnerNames} won Pengoloo!`,
        },
      });
      return {
        state: {
          ...state,
          players: nextPlayers,
          penguins: nextPenguins,
          phase: 'finished',
          picks: [],
          resolutionPreview: null,
          winnerIds,
          winnerTeamIndex,
          lastActionSummary: {
            ar: `انتهت اللعبة! الفائز: ${winnerNames}`,
            en: `Game Over! Winner: ${winnerNames}`,
          },
        },
        events,
      };
    }

    const nextSeat = preview.extraTurn
      ? state.currentTurnSeat
      : (state.currentTurnSeat + 1) % nextPlayers.length;
    const nextTurnPlayer = nextPlayers[nextSeat];

    return {
      state: {
        ...state,
        players: nextPlayers,
        penguins: nextPenguins,
        currentTurnSeat: nextSeat,
        phase: 'rolling',
        dice: null,
        picks: [],
        resolutionPreview: null,
        turnNumber: state.turnNumber + 1,
        lastActionSummary: preview.extraTurn
          ? {
              ar: `دور إضافي لـ ${nextTurnPlayer.name}! ارمِ النردين.`,
              en: `Extra turn for ${nextTurnPlayer.name}! Roll the dice.`,
            }
          : {
              ar: `انتقل الدور إلى ${nextTurnPlayer.name}.`,
              en: `It's ${nextTurnPlayer.name}'s turn.`,
            },
      },
      events,
    };
  }

  return { state, events: [], error: { ar: 'إجراء غير معروف', en: 'Unknown action' } };
}

export function handlePengolooTimeout(state: PengolooState): {
  state: PengolooState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'finished') return { state, events: [] };
  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer) return { state, events: [] };

  if (state.phase === 'resolving') {
    const res = applyPengolooAction(state, activePlayer.id, { type: 'resolve_turn' });
    return { state: res.state, events: res.events };
  }

  let cur = state;
  const allEvents: GameEngineEvent[] = [];

  if (cur.phase === 'rolling') {
    const r1 = applyPengolooAction(cur, activePlayer.id, { type: 'roll_dice' });
    cur = r1.state;
    allEvents.push(...r1.events);
  }

  while (cur.phase === 'picking_first' || cur.phase === 'picking_second') {
    const pickable = getPickablePenguinIds(cur, activePlayer.id);
    if (pickable.length === 0) break;
    const choice = pickable[Math.floor(Math.random() * pickable.length)];
    const r2 = applyPengolooAction(cur, activePlayer.id, {
      type: 'pick_penguin',
      penguinId: choice,
    });
    cur = r2.state;
    allEvents.push(...r2.events);
  }

  if (cur.phase === 'resolving') {
    const r3 = applyPengolooAction(cur, activePlayer.id, { type: 'resolve_turn' });
    cur = r3.state;
    allEvents.push(...r3.events);
  }

  return { state: cur, events: allEvents };
}

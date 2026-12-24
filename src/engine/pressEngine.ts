import type {
  GameState,
  MatchPkContext,
  PressConference,
  PressConferenceQuestionItem,
  PressPkLength,
  PressPkPhase,
  PressTriggerTag,
} from '../types';
import { PRESS_QUESTIONS_POOL, type PressQuestionTemplate } from '../data/pressQuestions';
import { applyClubFanDelta } from './financeAndSponsors';

export const PRESS_QUESTION_COOLDOWN_LIMIT = 28;

export function recordAskedPressQuestions(state: GameState, questionIds: string[]): string[] {
  const incoming = questionIds.filter((id) => Boolean(id));
  if (incoming.length === 0) return (state.recentPressQuestionIds ?? []).slice(0, PRESS_QUESTION_COOLDOWN_LIMIT);
  const existing = state.recentPressQuestionIds ?? [];
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const id of [...incoming, ...existing]) {
    if (seen.has(id)) continue;
    seen.add(id);
    merged.push(id);
    if (merged.length >= PRESS_QUESTION_COOLDOWN_LIMIT) break;
  }
  return merged;
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(seed: { v: number }): number {
  seed.v = (seed.v * 1664525 + 1013904223) >>> 0;
  return seed.v / 4294967296;
}

function fillTemplate(
  raw: string,
  vars: { club: string; opponent: string; score: string; league: string; player: string }
): string {
  return raw
    .replaceAll('{club}', vars.club)
    .replaceAll('{opponent}', vars.opponent)
    .replaceAll('{score}', vars.score)
    .replaceAll('{league}', vars.league)
    .replaceAll('{player}', vars.player);
}

function pickLength(seed: { v: number }): { label: PressPkLength; count: number } {
  const r = nextRand(seed);
  if (r < 0.42) {
    return { label: 'KURZ', count: 2 + Math.floor(nextRand(seed) * 2) }; // 2..3
  }
  if (r < 0.80) {
    return { label: 'MITTEL', count: 3 + Math.floor(nextRand(seed) * 3) }; // 3..5
  }
  return { label: 'LANG', count: 7 + Math.floor(nextRand(seed) * 2) }; // 7..8
}

function detectTriggers(state: GameState, phase: 'PRE_MATCH' | 'POST_MATCH', context?: MatchPkContext): PressTriggerTag[] {
  const triggers: PressTriggerTag[] = [];
  if (phase === 'POST_MATCH' && context) {
    const totalGoals = context.myGoals + context.oppGoals;
    if (totalGoals >= 10) triggers.push('GOALS_10_PLUS');
    else if (context.myGoals >= 3 || totalGoals >= 5) triggers.push('GOALS_3_PLUS');
    if (context.hadStoppageComeback) triggers.push('STOPPAGE_TIME_COMEBACK');
    if (context.hadOwnGoal) triggers.push('OWN_GOAL');
    if (context.hadRedCard) triggers.push('RED_CARD');
    if (context.brokeTransferRecord) triggers.push('TRANSFER_RECORD');
  }

  const userClubId = state.manager.currentClubId;
  const league = userClubId && state.clubs[userClubId] ? state.leagues[state.clubs[userClubId].leagueId] : null;
  const row = league?.table.find((r) => r.clubId === userClubId);
  const recent = row?.form.slice(-3) ?? [];
  if (recent.length >= 3 && recent.every((x) => x === 'W')) {
    triggers.push('WIN_STREAK');
  }
  if (state.board.consecutiveWinless >= 4 || Boolean(state.board.activeUltimatum)) {
    triggers.push('CRISIS');
  }

  return triggers;
}

export function createDynamicPressConference(
  state: GameState,
  phase: PressPkPhase,
  context?: MatchPkContext
): PressConference {
  const club = state.manager.currentClubId ? state.clubs[state.manager.currentClubId] : null;
  const league = club ? state.leagues[club.leagueId] : null;
  const nextFix = league?.fixtures.find(
    (f) => f.matchday === state.currentMatchday && !f.played && (f.homeClubId === club?.id || f.awayClubId === club?.id)
  );
  const nextOppId = nextFix && club ? (nextFix.homeClubId === club.id ? nextFix.awayClubId : nextFix.homeClubId) : null;
  const nextOppName = (nextOppId && state.clubs[nextOppId]?.name) || 'dem kommenden Gegner';

  const vars = {
    club: club?.name ?? 'Ihr Verein',
    opponent: phase === 'POST_MATCH' ? (context?.opponentName ?? nextOppName) : nextOppName,
    score: context?.score ?? '0:0',
    league: league?.name ?? 'der Liga',
    player: club?.rosterIds[0] ? `${state.players[club.rosterIds[0]]?.lastName ?? 'der Spieler'}` : 'Ihr Spieler',
  };

  const seed = { v: hashStr(`pk-${phase}-${state.currentMatchday}-${state.currentDate}-${state.logbook.length}`) };
  const targetPhase: 'PRE_MATCH' | 'POST_MATCH' = phase === 'INTRO' ? 'PRE_MATCH' : phase;
  const { label: lengthLabel, count } = pickLength(seed);
  const triggered = detectTriggers(state, targetPhase, context);

  const chosenTemplates: PressQuestionTemplate[] = [];
  const usedIds = new Set<string>();
  const recentOrder = state.recentPressQuestionIds ?? [];
  const cooldownSet = new Set<string>(recentOrder);
  if (state.activePressConference?.questionsQueue) {
    for (const q of state.activePressConference.questionsQueue) {
      cooldownSet.add(q.id);
    }
  }
  const sortOldestFirst = (items: PressQuestionTemplate[]) =>
    [...items].sort((a, b) => {
      const ia = recentOrder.indexOf(a.id);
      const ib = recentOrder.indexOf(b.id);
      const ra = ia === -1 ? -1 : recentOrder.length - ia;
      const rb = ib === -1 ? -1 : recentOrder.length - ib;
      return ra - rb;
    });

  // Prioritize special trigger questions first (preferring non-cooldown templates)
  for (const trig of triggered) {
    const allMatching = PRESS_QUESTIONS_POOL.filter(
      (item) => item.triggerTag === trig && !usedIds.has(item.id)
    );
    if (allMatching.length === 0) continue;
    const freshMatching = allMatching.filter((item) => !cooldownSet.has(item.id));
    const picked =
      freshMatching.length > 0
        ? freshMatching[Math.floor(nextRand(seed) * freshMatching.length)]
        : sortOldestFirst(allMatching)[0];
    chosenTemplates.push(picked);
    usedIds.add(picked.id);
  }

  // Fill remaining slots from phase general pool (fresh first, then oldest-asked fallback)
  const freshGeneralPool = PRESS_QUESTIONS_POOL.filter(
    (item) =>
      item.phase === targetPhase &&
      item.triggerTag === 'GENERAL' &&
      !usedIds.has(item.id) &&
      !cooldownSet.has(item.id)
  );
  while (chosenTemplates.length < count && freshGeneralPool.length > 0) {
    const idx = Math.floor(nextRand(seed) * freshGeneralPool.length);
    const picked = freshGeneralPool.splice(idx, 1)[0];
    if (!usedIds.has(picked.id)) {
      chosenTemplates.push(picked);
      usedIds.add(picked.id);
    }
  }
  if (chosenTemplates.length < count) {
    const fallbackGeneralPool = sortOldestFirst(
      PRESS_QUESTIONS_POOL.filter(
        (item) => item.phase === targetPhase && item.triggerTag === 'GENERAL' && !usedIds.has(item.id)
      )
    );
    for (const picked of fallbackGeneralPool) {
      if (chosenTemplates.length >= count) break;
      if (!usedIds.has(picked.id)) {
        chosenTemplates.push(picked);
        usedIds.add(picked.id);
      }
    }
  }

  const questionsQueue: PressConferenceQuestionItem[] = chosenTemplates.slice(0, Math.max(2, count)).map((tpl) => ({
    id: tpl.id,
    triggerTag: tpl.triggerTag,
    question: fillTemplate(tpl.templateQuestion, vars),
    options: tpl.options.map((o) => ({
      ...o,
      quote: fillTemplate(o.quote, vars),
    })),
  }));

  const first = questionsQueue[0];
  const occasion =
    phase === 'PRE_MATCH'
      ? `Vor Spieltag ${state.currentMatchday} (vs. ${vars.opponent})`
      : phase === 'POST_MATCH'
        ? `Nach Spieltag ${state.currentMatchday - (context ? 1 : 0)} (${vars.score} vs. ${vars.opponent})`
        : 'Amtsantritt';

  return {
    id: `pk-${phase.toLowerCase()}-${state.currentMatchday}-${Date.now()}`,
    occasion,
    phase,
    optInPending: phase !== 'INTRO',
    declined: false,
    lengthLabel,
    questionsQueue,
    currentQuestionIndex: 0,
    totalDeltas: { morale: 0, fans: 0, board: 0 },
    question: first.question,
    options: first.options,
    answered: false,
  };
}

export function respondPressOptIn(state: GameState, join: boolean): GameState {
  const pk = state.activePressConference;
  if (!pk || !pk.optInPending) return state;

  if (join) {
    const queuedIds = pk.questionsQueue?.map((q) => q.id) ?? [];
    return {
      ...state,
      recentPressQuestionIds: recordAskedPressQuestions(state, queuedIds),
      activePressConference: {
        ...pk,
        optInPending: false,
        declined: false,
      },
    };
  }

  const clubId = state.manager.currentClubId;
  const season = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  const baseState: GameState = {
    ...state,
    board: {
      ...state.board,
      confidence: Math.max(0, state.board.confidence - 1),
    },
    activePressConference: {
      ...pk,
      optInPending: false,
      declined: true,
      answered: true,
    },
    logbook: [
      {
        id: `log-pk-skip-${Date.now()}`,
        date: state.currentDate,
        season,
        category: 'KARRIERE',
        title: 'Pressekonferenz abgelehnt',
        description: `${state.manager.name} hat das Gespräch mit der Presse (${pk.occasion}) abgesagt. Das Umfeld reagiert verstimmt.`,
        clubId: clubId ?? undefined,
      },
      ...state.logbook,
    ],
  };
  return clubId ? applyClubFanDelta(baseState, clubId, -2) : baseState;
}

export function answerDynamicPressConference(state: GameState, optionId: string): GameState {
  const pk = state.activePressConference;
  if (!pk || pk.answered || pk.optInPending) return state;
  const opt = pk.options.find((o) => o.id === optionId);
  if (!opt) return state;

  const clubId = state.manager.currentClubId;
  const clubs = { ...state.clubs };
  const players = { ...state.players };

  if (clubId && clubs[clubId]) {
    const club = clubs[clubId];
    for (const pid of club.rosterIds) {
      const p = players[pid];
      if (!p) continue;
      players[pid] = {
        ...p,
        morale: Math.max(20, Math.min(100, p.morale + opt.moraleDelta)),
      };
    }
  }

  const prevTotals = pk.totalDeltas ?? { morale: 0, fans: 0, board: 0 };
  const nextTotals = {
    morale: prevTotals.morale + opt.moraleDelta,
    fans: prevTotals.fans + opt.fanDelta,
    board: prevTotals.board + opt.boardDelta,
  };

  const queue = pk.questionsQueue;
  const currentIdx = pk.currentQuestionIndex ?? 0;
  const answeredQuestionId = queue?.[currentIdx]?.id;
  const nextIdx = currentIdx + 1;
  const hasMore = Boolean(queue && nextIdx < queue.length);

  const nextState: GameState = {
    ...state,
    clubs,
    players,
    recentPressQuestionIds: answeredQuestionId
      ? recordAskedPressQuestions(state, [answeredQuestionId])
      : state.recentPressQuestionIds ?? [],
    board: {
      ...state.board,
      confidence: Math.max(0, Math.min(100, state.board.confidence + opt.boardDelta)),
    },
    activePressConference: hasMore && queue
      ? {
          ...pk,
          currentQuestionIndex: nextIdx,
          question: queue[nextIdx].question,
          options: queue[nextIdx].options,
          totalDeltas: nextTotals,
          answered: false,
        }
      : {
          ...pk,
          totalDeltas: nextTotals,
          answered: true,
        },
    updatedAt: new Date().toISOString(),
  };

  return clubId && opt.fanDelta !== 0 ? applyClubFanDelta(nextState, clubId, opt.fanDelta) : nextState;
}

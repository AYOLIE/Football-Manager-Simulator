import type {
  EngineErrorLogEntry,
  GameState,
  JobOffer,
  LiveMatchSession,
  PressConference,
} from '../types';
import { advanceScoutingProgress } from './scouting';
import { applyWeeklyTraining } from './training';
import { recalculateLeagueTable, resolveSeasonPromotionAndRelegation } from './competition';
import { applyMatchStatsToPlayers, simulateFixtureInstant, stepLiveMatchMinute } from './matchEngine';
import {
  advanceScheduledTournamentsForMatchday,
  buildAllSeasonTournaments,
  completeAllOpenTournamentsForSeasonEnd,
} from './tournaments';
import { advanceAiTransferMarket, advanceContractUltimatums, generateIncomingAiOffers } from './transfers';
import { autoPickLineup } from './tactics';
import { advanceWeeklyYouthAndReserve } from './youthAndReserve';
import { evaluateWeeklyFinancesAndDebt } from './financeAndSponsors';
import {
  applySquadPlayingTimeMorale,
  computeDressingRoom,
  maybeGenerateDisciplineCase,
  maybeGenerateMediaEvent,
} from './dressingRoomAndMedia';
import {
  generateProactiveCareerOffers,
  recordMatchForRivalryAndRecords,
  updateAllTimeTableFromFixtures,
} from './historyCoefficientsAwards';
import { applyClubFanDelta, evaluateHomeMatchAttendance } from './financeAndSponsors';
import { answerDynamicPressConference, createDynamicPressConference } from './pressEngine';
import { generateWeeklyInboxMessages } from './inboxEngine';
import type { MatchPkContext } from '../types';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Erstellt die deutsche Jobbörse nach einer Entlassung.
 * VERBINDLICHE REGEL: Ausschließlich deutsche Vereine (countryCode === 'DE'),
 * unter Berücksichtigung möglicher Sperrfristen bei Ex-Vereinen.
 */
export function generateGermanJobOffers(state: GameState, excludedClubId?: string | null): JobOffer[] {
  const rep = state.manager.reputation;
  const maxTierAllowed = rep >= 70 ? 2 : rep >= 45 ? 3 : 4;

  const eligible = Object.values(state.clubs).filter((club) => {
    if (club.countryCode !== 'DE') return false;
    if (club.tier < maxTierAllowed) return false;
    if (excludedClubId && club.id === excludedClubId) return false;
    const cooldownUntil = state.manager.exClubCooldownUntilSeason[club.id];
    if (cooldownUntil && state.seasonStartYear < cooldownUntil) return false;
    return true;
  });

  const sorted = [...eligible].sort((a, b) => Math.abs(a.reputation - (rep + 24)) - Math.abs(b.reputation - (rep + 24)));
  return sorted.slice(0, 6).map((club, idx) => ({
    id: `offer-${Date.now()}-${idx}`,
    clubId: club.id,
    leagueId: club.leagueId,
    offeredTransferBudget: club.transferBudget,
    offeredSalaryBudget: club.salaryBudgetYearly,
    expectation: club.reputation >= 55 ? 'Oberes Drittel' : 'Klassenerhalt',
    message: `Der Vorstand von ${club.name} (${state.leagues[club.leagueId]?.name}) schätzt Ihre Arbeit in Deutschland und bietet Ihnen den Manager-Posten an.`,
  }));
}

/**
 * Bewertet Board-Vertrauen nach einem Spieltag / harten Budgetverstößen.
 * Kein Sofort-Rauswurf nach einer schlechten Woche!
 * Unter 25% -> Ultimatum mit Ziel/Frist. Entlassung -> Deutsche Jobbörse (kein Game Over).
 */
export function evaluateBoardAndChecks(
  state: GameState,
  userResult?: { points: number; goalDiff: number }
): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  if (!club) return state;

  let confidence = state.board.confidence;
  let consecutiveWinless = state.board.consecutiveWinless;
  let activeUltimatum = state.board.activeUltimatum ? { ...state.board.activeUltimatum } : null;
  let budgetWarningIssued = state.board.budgetWarningIssued;
  let reputation = state.manager.reputation;
  const logbook = [...state.logbook];
  const season = formatSeasonLabel(state.seasonStartYear);

  if (userResult) {
    if (userResult.points === 3) {
      confidence = Math.min(100, confidence + (userResult.goalDiff >= 3 ? 6 : 4));
      consecutiveWinless = 0;
      reputation = Math.min(100, reputation + 1);
    } else if (userResult.points === 1) {
      confidence = Math.max(0, confidence - 1);
      consecutiveWinless++;
    } else {
      confidence = Math.max(0, confidence - (userResult.goalDiff <= -3 ? 6 : 4));
      consecutiveWinless++;
    }

    if (activeUltimatum) {
      activeUltimatum.pointsCollected += userResult.points;
      activeUltimatum.matchesRemaining -= 1;
      if (activeUltimatum.pointsCollected >= activeUltimatum.requiredPoints) {
        confidence = Math.max(confidence, 42);
        logbook.unshift({
          id: `log-ult-pass-${Date.now()}`,
          date: state.currentDate,
          season,
          category: 'BOARD',
          title: 'Ultimatum erfüllt!',
          description: `Der Vorstand von ${club.name} zieht das Ultimatum zurück (${activeUltimatum.pointsCollected}/${activeUltimatum.requiredPoints} Punkte geholt).`,
          clubId,
        });
        activeUltimatum = null;
      }
    }
  }

  // Budget overrun check
  const yearlyWageBill = club.rosterIds.reduce((sum, pid) => sum + (state.players[pid]?.salary ?? 0), 0);
  const massiveOverrun = club.transferBudget < -200000 || yearlyWageBill > club.salaryBudgetYearly * 1.2;
  if (massiveOverrun && !budgetWarningIssued) {
    confidence = Math.max(0, confidence - 14);
    budgetWarningIssued = true;
    logbook.unshift({
      id: `log-budget-${Date.now()}`,
      date: state.currentDate,
      season,
      category: 'BOARD',
      title: 'Finanz-Verwarnung durch den Vorstand',
      description: `Das Transfer- oder Gehaltsbudget bei ${club.name} wurde deutlich überzogen. Der Vorstand fordert sofortige Konsolidierung.`,
      clubId,
    });
  }

  // Threshold < floor (investor condition or 25) -> Ultimatum
  const ultimatumFloor = state.finances?.activeInvestor?.boardUltimatumFloor ?? 25;
  if (confidence < ultimatumFloor && !activeUltimatum) {
    activeUltimatum = {
      issuedDate: state.currentDate,
      reason: massiveOverrun
        ? 'Anhaltende Finanz- und Ergebnisprobleme'
        : `Sportliche Krise (${consecutiveWinless} Spiele ohne Sieg)`,
      requiredPoints: 6,
      matchesRemaining: 4,
      pointsCollected: 0,
    };
    logbook.unshift({
      id: `log-ult-${Date.now()}`,
      date: state.currentDate,
      season,
      category: 'BOARD',
      title: 'Ultimatum ausgesprochen!',
      description: `Vorstandsvertrauen unter 25% bei ${club.name}. Ziel: Mindestens 6 Punkte aus den nächsten 4 Ligaspielen.`,
      clubId,
    });
  }

  // Dismissal check (ONLY on failed ultimatum or extreme collapse <= 8)
  const failedUltimatum = activeUltimatum !== null && activeUltimatum.matchesRemaining <= 0 && activeUltimatum.pointsCollected < activeUltimatum.requiredPoints;
  if (failedUltimatum || confidence <= 8) {
    const cooldowns = {
      ...state.manager.exClubCooldownUntilSeason,
      [clubId]: state.seasonStartYear + 2,
    };
    logbook.unshift({
      id: `log-sack-${Date.now()}`,
      date: state.currentDate,
      season,
      category: 'BOARD',
      title: `Entlassung bei ${club.name}`,
      description: `Nach fehlgeschlagener Wende trennt sich ${club.name} von ${state.manager.name}. Sperrfrist beim Ex-Verein: 2 Saisons. Die deutsche Jobbörse steht offen!`,
      clubId,
    });

    const nextBase: GameState = {
      ...state,
      manager: {
        ...state.manager,
        currentClubId: null,
        exClubCooldownUntilSeason: cooldowns,
        reputation: Math.max(15, reputation - 5),
      },
      board: {
        ...state.board,
        confidence: 0,
        activeUltimatum: null,
      },
      logbook,
      updatedAt: new Date().toISOString(),
    };
    return {
      ...nextBase,
      germanJobOffers: generateGermanJobOffers(nextBase, clubId),
    };
  }

  return {
    ...state,
    manager: { ...state.manager, reputation },
    board: {
      ...state.board,
      confidence,
      consecutiveWinless,
      activeUltimatum,
      budgetWarningIssued,
    },
    logbook,
  };
}

/**
 * Erzwingt eine sofortige Demo-Prüfung/Krise (nützlich für Tests und Sandbox).
 */
export function triggerManualDismissal(state: GameState, reason = 'Vertragsauflösung durch den Vorstand'): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  const cooldowns = {
    ...state.manager.exClubCooldownUntilSeason,
    [clubId]: state.seasonStartYear + 2,
  };
  const nextBase: GameState = {
    ...state,
    manager: {
      ...state.manager,
      currentClubId: null,
      exClubCooldownUntilSeason: cooldowns,
    },
    board: {
      ...state.board,
      confidence: 0,
      activeUltimatum: null,
    },
    logbook: [
      {
        id: `log-sack-m-${Date.now()}`,
        date: state.currentDate,
        season: formatSeasonLabel(state.seasonStartYear),
        category: 'BOARD',
        title: `Entlassung bei ${club.name}`,
        description: `${reason}. Sperrfrist: 2 Saisons.`,
        clubId,
      },
      ...state.logbook,
    ],
  };
  return {
    ...nextBase,
    germanJobOffers: generateGermanJobOffers(nextBase, clubId),
  };
}

export function acceptGermanJobOffer(state: GameState, offerId: string): GameState {
  const offer = state.germanJobOffers.find((o) => o.id === offerId);
  if (!offer) return state;
  const club = state.clubs[offer.clubId];
  if (!club || club.countryCode !== 'DE') return state;

  return {
    ...state,
    manager: {
      ...state.manager,
      currentClubId: club.id,
    },
    board: {
      confidence: 68,
      seasonObjective: offer.expectation,
      activeUltimatum: null,
      budgetWarningIssued: false,
      consecutiveWinless: 0,
    },
    germanJobOffers: [],
    logbook: [
      {
        id: `log-job-${Date.now()}`,
        date: state.currentDate,
        season: formatSeasonLabel(state.seasonStartYear),
        category: 'KARRIERE',
        title: `Neuer Verein: ${club.name}`,
        description: `${state.manager.name} startet bei ${club.name} (${state.leagues[club.leagueId]?.name}). Ziel: ${offer.expectation}.`,
        clubId: club.id,
      },
      ...state.logbook,
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function generatePressConference(state: GameState): PressConference {
  return createDynamicPressConference(state, 'POST_MATCH', state.lastMatchContextForPk ?? undefined);
}

export function answerPressConference(state: GameState, optionId: string): GameState {
  return answerDynamicPressConference(state, optionId);
}

export function nominateNationalSquad(
  state: GameState,
  countryCode: string,
  playerIds: string[],
  isTemporary = false
): GameState {
  if (state.manager.reputation < 75) return state;
  const country = state.countries[countryCode];
  if (!country) return state;

  const validIds = playerIds.filter((id) => state.players[id]?.nationalityCode === countryCode);
  return {
    ...state,
    manager: {
      ...state.manager,
      nationalTeamCode: countryCode,
      isNationalTeamTemporary: isTemporary,
      nationalSquadPlayerIds: validIds,
    },
    logbook: [
      {
        id: `log-nat-${Date.now()}`,
        date: state.currentDate,
        season: formatSeasonLabel(state.seasonStartYear),
        category: 'POKALE_TURNIERE',
        title: `Nationalmannschaft übernommen: ${country.name}`,
        description: `${state.manager.name} nominiert ${validIds.length} Spieler für ${country.name}${isTemporary ? ' (temporäres Turnier-Mandat)' : ' (parallel zur Vereinsarbeit)'}.`,
      },
      ...state.logbook,
    ],
  };
}

export interface MatchdayGuardReport {
  ok: boolean;
  canAdvance: boolean;
  seasonCompletedForUserLeague: boolean;
  blockReason?: string;
  issues: string[];
  autoRepaired: string[];
  repairedSession?: LiveMatchSession;
  state: GameState;
}

export function recordEngineError(
  state: GameState,
  module: string,
  err: unknown
): GameState {
  try {
    const message = err instanceof Error ? err.message : String(err);
    const entry: EngineErrorLogEntry = {
      id: `eng-err-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      timestamp: new Date().toISOString(),
      matchday: state.currentMatchday,
      module,
      message,
      recovered: true,
    };
    const nextErrorLog = [entry, ...(state.engineErrorLog ?? [])].slice(0, 50);
    return {
      ...state,
      engineErrorLog: nextErrorLog,
      logbook: [
        {
          id: `log-fallback-${Date.now()}-${module}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `Technischer Fallback (${module})`,
          description: message,
          clubId: state.manager.currentClubId ?? undefined,
        },
        ...state.logbook,
      ],
    };
  } catch {
    return state;
  }
}

export function validateAndRepairMatchdayState(
  inputState: GameState,
  session?: LiveMatchSession
): MatchdayGuardReport {
  const issues: string[] = [];
  const autoRepaired: string[] = [];
  let state: GameState = {
    ...inputState,
    leagues: { ...inputState.leagues },
    clubs: { ...inputState.clubs },
  };

  // 1) Matchday & Date guards
  if (!Number.isFinite(state.currentMatchday) || state.currentMatchday < 1) {
    issues.push('Ungültiger Spieltag');
    state.currentMatchday = 1;
    autoRepaired.push('Spieltag auf 1 korrigiert');
  }

  const dateValid = typeof state.currentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(state.currentDate);
  if (!dateValid) {
    issues.push('Ungültiges Datum');
    const userClub = state.manager.currentClubId ? state.clubs[state.manager.currentClubId] : null;
    const fxDate = userClub
      ? state.leagues[userClub.leagueId]?.fixtures.find((f) => f.matchday === state.currentMatchday)?.date
      : undefined;
    state.currentDate = fxDate ?? `${state.seasonStartYear}-08-22`;
    autoRepaired.push(`Datum auf ${state.currentDate} korrigiert`);
  }

  // 2) League table consistency
  for (const leagueId of Object.keys(state.leagues)) {
    const lg = state.leagues[leagueId];
    if (lg.table.length !== lg.clubIds.length) {
      issues.push(`Tabelle unvollständig in ${lg.name}`);
      state.leagues[leagueId] = {
        ...lg,
        table: recalculateLeagueTable(lg.clubIds, lg.fixtures, lg.pointsDeductions),
      };
      autoRepaired.push(`Tabelle ${lg.name} neu berechnet`);
    }
  }

  // 3) User club starting XI integrity (11 distinct valid, fit, unsuspended players)
  const userClubId = state.manager.currentClubId;
  if (userClubId && state.clubs[userClubId]) {
    const userClub = state.clubs[userClubId];
    const reserveIds = new Set(state.reserveTeam?.playerIds ?? []);
    const lineupValues = Object.values(userClub.tactics.lineup);
    const seen = new Set<string>();
    let lineupInvalid = lineupValues.length !== 11;
    for (const pid of lineupValues) {
      if (!pid || seen.has(pid)) {
        lineupInvalid = true;
        break;
      }
      seen.add(pid);
      const p = state.players[pid];
      if (!p || !userClub.rosterIds.includes(pid) || reserveIds.has(pid)) {
        lineupInvalid = true;
        break;
      }
      if (p.injuryDaysRemaining > 0 || p.suspensionMatches > 0) {
        lineupInvalid = true;
        break;
      }
    }
    if (lineupInvalid) {
      issues.push('Startelf unvollständig oder enthält gesperrte/verletzte Spieler');
      const eligibleClub = {
        ...userClub,
        rosterIds: userClub.rosterIds.filter((id) => !reserveIds.has(id)),
      };
      state.clubs[userClubId] = {
        ...userClub,
        tactics: autoPickLineup(eligibleClub, state.players, userClub.tactics.formation),
      };
      autoRepaired.push('Startelf automatisch repariert');
    }
  }

  // 4) Validate & finish live match session if provided
  let repairedSession: LiveMatchSession | undefined;
  if (session) {
    const homeExists = Boolean(state.clubs[session.homeClubId]);
    const awayExists = Boolean(state.clubs[session.awayClubId]);
    if (!homeExists || !awayExists) {
      issues.push('Match-Session verweist auf fehlenden Verein');
      autoRepaired.push('Fehlerhafte Match-Session verworfen');
    } else {
      let cur: LiveMatchSession = {
        ...session,
        homeScore: Number.isFinite(session.homeScore) && session.homeScore >= 0 ? Math.floor(session.homeScore) : 0,
        awayScore: Number.isFinite(session.awayScore) && session.awayScore >= 0 ? Math.floor(session.awayScore) : 0,
        introConfirmed: true,
      };
      if (cur.homeScore !== session.homeScore || cur.awayScore !== session.awayScore) {
        issues.push('Ungültiger Spielstand in Live-Session');
        autoRepaired.push('Spielstand auf gültige Werte korrigiert');
      }
      if (!cur.isFinished) {
        let guard = 0;
        while (!cur.isFinished && guard < 140) {
          cur = stepLiveMatchMinute(state, cur);
          guard++;
        }
        cur = { ...cur, isFinished: true };
        autoRepaired.push('Unfertiges Live-Spiel deterministisch zu Ende simuliert');
      }
      repairedSession = cur;
    }
  }

  // 5) Season completion guard (prevent advancing into empty matchdays 35/36/...)
  const userLeague =
    userClubId && state.clubs[userClubId] ? state.leagues[state.clubs[userClubId].leagueId] : null;
  const hasOpenFixturesThisMd = Object.values(state.leagues).some((lg) =>
    lg.fixtures.some((f) => f.matchday === state.currentMatchday && !f.played)
  );
  const seasonCompletedForUserLeague = Boolean(
    userLeague &&
      userLeague.fixtures.length > 0 &&
      userLeague.fixtures.every((f) => f.played) &&
      !repairedSession &&
      !hasOpenFixturesThisMd
  );

  if (seasonCompletedForUserLeague) {
    return {
      ok: false,
      canAdvance: false,
      seasonCompletedForUserLeague: true,
      blockReason:
        'Alle Ligaspiele dieser Saison sind bereits abgeschlossen. Bitte im Kalender den Saisonwechsel durchführen.',
      issues,
      autoRepaired,
      repairedSession: undefined,
      state,
    };
  }

  return {
    ok: issues.length === 0,
    canAdvance: true,
    seasonCompletedForUserLeague: false,
    issues,
    autoRepaired,
    repairedSession,
    state,
  };
}

/**
 * Simuliert den kompletten Spieltag über ALLE deutschen Ligen & Hintergrund-Auslandsligen,
 * verarbeitet optional die abgeschlossene Live-Ticker-Partie des Nutzers,
 * führt Wochen-Training, Scouting-Fortschritt und Board-Prüfung aus.
 */
export function advanceMatchdayOrchestrator(
  inputState: GameState,
  completedUserSession?: LiveMatchSession
): GameState {
  const guard = validateAndRepairMatchdayState(inputState, completedUserSession);
  if (!guard.canAdvance) {
    return {
      ...guard.state,
      activeLiveMatch: null,
      updatedAt: new Date().toISOString(),
    };
  }

  let state: GameState = {
    ...guard.state,
    leagues: { ...guard.state.leagues },
    clubs: { ...guard.state.clubs },
  };
  const safeUserSession = guard.repairedSession;
  const matchday = state.currentMatchday;
  const userClubId = state.manager.currentClubId;

  // Merke Spieler, die VOR diesem Spieltag bereits gesperrt waren, damit neue Sperren nicht sofort abgebaut werden
  const preSuspendedIds = new Set<string>();
  const clubsPlayingThisMd = new Set<string>();
  for (const league of Object.values(state.leagues)) {
    for (const f of league.fixtures) {
      if (f.matchday !== matchday || f.played) continue;
      clubsPlayingThisMd.add(f.homeClubId);
      clubsPlayingThisMd.add(f.awayClubId);
    }
  }
  for (const cid of clubsPlayingThisMd) {
    const club = state.clubs[cid];
    if (!club) continue;
    for (const pid of club.rosterIds) {
      if ((state.players[pid]?.suspensionMatches ?? 0) > 0) {
        preSuspendedIds.add(pid);
      }
    }
  }

  let userResult: { points: number; goalDiff: number } | undefined;
  let userOpponentId: string | undefined;
  let userMyGoals = 0;
  let userOppGoals = 0;
  let userWasHome = false;
  let userSessionForPk: LiveMatchSession | undefined;
  const playedThisMdFixtures: typeof state.leagues[string]['fixtures'] = [];

  for (const leagueId of Object.keys(state.leagues)) {
    const league = state.leagues[leagueId];
    const fixtures = [...league.fixtures];
    let updatedAny = false;

    for (let i = 0; i < fixtures.length; i++) {
      const f = fixtures[i];
      if (f.matchday !== matchday || f.played) continue;

      if (safeUserSession && safeUserSession.fixtureId === f.id) {
        fixtures[i] = {
          ...f,
          played: true,
          homeScore: safeUserSession.homeScore,
          awayScore: safeUserSession.awayScore,
        };
        playedThisMdFixtures.push(fixtures[i]);
        state = applyMatchStatsToPlayers(state, safeUserSession);
        if (userClubId && (f.homeClubId === userClubId || f.awayClubId === userClubId)) {
          const isHome = f.homeClubId === userClubId;
          userWasHome = isHome;
          userSessionForPk = safeUserSession;
          const myGoals = isHome ? safeUserSession.homeScore : safeUserSession.awayScore;
          const oppGoals = isHome ? safeUserSession.awayScore : safeUserSession.homeScore;
          userResult = {
            points: myGoals > oppGoals ? 3 : myGoals === oppGoals ? 1 : 0,
            goalDiff: myGoals - oppGoals,
          };
          userOpponentId = isHome ? f.awayClubId : f.homeClubId;
          userMyGoals = myGoals;
          userOppGoals = oppGoals;
        }
        updatedAny = true;
      } else {
        const sim = simulateFixtureInstant(state, f, league.name);
        fixtures[i] = {
          ...f,
          played: true,
          homeScore: sim.homeScore,
          awayScore: sim.awayScore,
        };
        playedThisMdFixtures.push(fixtures[i]);
        if (userClubId && (f.homeClubId === userClubId || f.awayClubId === userClubId)) {
          const isHome = f.homeClubId === userClubId;
          userWasHome = isHome;
          userSessionForPk = sim;
          const myGoals = isHome ? sim.homeScore : sim.awayScore;
          const oppGoals = isHome ? sim.awayScore : sim.homeScore;
          userResult = {
            points: myGoals > oppGoals ? 3 : myGoals === oppGoals ? 1 : 0,
            goalDiff: myGoals - oppGoals,
          };
          userOpponentId = isHome ? f.awayClubId : f.homeClubId;
          userMyGoals = myGoals;
          userOppGoals = oppGoals;
        }
        state = applyMatchStatsToPlayers(state, sim);
        updatedAny = true;
      }
    }

    if (updatedAny) {
      state.leagues[leagueId] = {
        ...league,
        fixtures,
        table: recalculateLeagueTable(league.clubIds, fixtures, league.pointsDeductions),
      };
    }
  }

  // Bereits vor dem Spieltag gesperrte Spieler sitzen genau 1 Spiel ihrer Sperre ab
  if (preSuspendedIds.size > 0) {
    const nextPlayers = { ...state.players };
    for (const pid of preSuspendedIds) {
      const p = nextPlayers[pid];
      if (!p || p.suspensionMatches <= 0) continue;
      nextPlayers[pid] = {
        ...p,
        suspensionMatches: Math.max(0, p.suspensionMatches - 1),
      };
    }
    state.players = nextPlayers;
  }

  // Rivalry, attendance & Ewige Tabelle update
  if (state.allTimeTable) {
    state.allTimeTable = updateAllTimeTableFromFixtures(state.allTimeTable, playedThisMdFixtures, state.clubs);
  }
  if (userClubId && userOpponentId) {
    state = recordMatchForRivalryAndRecords(state, userOpponentId, userMyGoals, userOppGoals, false);
    if (userWasHome) {
      state = evaluateHomeMatchAttendance(state, userOpponentId);
    }
    if (userResult) {
      const fanSwing =
        userResult.points === 3
          ? userResult.goalDiff >= 3 ? 4 : 2
          : userResult.points === 1
            ? 0
            : userResult.goalDiff <= -3 ? -3 : -2;
      if (fanSwing !== 0) {
        state = applyClubFanDelta(state, userClubId, fanSwing);
      }
    }
  }

  // Build dynamic post-match PK context
  const hadOwnGoal = Boolean(userSessionForPk?.events.some((e) => e.type === 'OWN_GOAL'));
  const hadRedCard = Boolean(
    userSessionForPk?.events.some((e) => e.type === 'RED_CARD' || e.type === 'YELLOW_RED_CARD')
  );
  const hadStoppageComeback = Boolean(
    userSessionForPk?.events.some(
      (e) => e.minute >= 88 && (e.type === 'GOAL' || e.type === 'OWN_GOAL') && userMyGoals >= userOppGoals
    )
  );
  const pkContext: MatchPkContext | undefined = userOpponentId
    ? {
        myGoals: userMyGoals,
        oppGoals: userOppGoals,
        opponentName: state.clubs[userOpponentId]?.name ?? 'Gegner',
        score: `${userMyGoals}:${userOppGoals}`,
        hadOwnGoal,
        hadRedCard,
        hadStoppageComeback,
        brokeTransferRecord: Boolean(state.lastMatchContextForPk?.brokeTransferRecord),
      }
    : undefined;

  // Safe execution helper so a non-critical sub-module never blocks matchday progression
  const runSafe = (label: string, fn: (s: GameState) => GameState) => {
    try {
      state = fn(state);
    } catch (err) {
      state = recordEngineError(state, label, err);
    }
  };

  // Training, Youth/U23, Finance & Sponsors, Scouting progression
  if (userClubId) {
    runSafe('Training', (s) => applyWeeklyTraining(s, userClubId));
    runSafe('Nachwuchs', (s) => advanceWeeklyYouthAndReserve(s));
    runSafe('Finanzen', (s) => evaluateWeeklyFinancesAndDebt(s));
    const userClub = state.clubs[userClubId];
    if (userClub) {
      if (userSessionForPk) {
        const playedIds =
          userSessionForPk.homeClubId === userClubId
            ? userSessionForPk.activeHomeLineup
            : userSessionForPk.activeAwayLineup;
        runSafe('Spielzeit-Moral', (s) => applySquadPlayingTimeMorale(s, userClubId, playedIds));
      }
      const needsFix = Object.values(userClub.tactics.lineup).some(
        (pid) => !pid || (state.players[pid]?.injuryDaysRemaining ?? 0) > 0 || (state.players[pid]?.suspensionMatches ?? 0) > 0
      );
      if (needsFix) {
        const eligibleClub = {
          ...userClub,
          rosterIds: userClub.rosterIds.filter((id) => !state.reserveTeam?.playerIds.includes(id)),
        };
        state.clubs[userClubId] = {
          ...userClub,
          tactics: autoPickLineup(eligibleClub, state.players, userClub.tactics.formation),
        };
      }
      runSafe('Kabine', (s) => ({
        ...s,
        dressingRoom: computeDressingRoom(s.clubs[userClubId], s, s.dressingRoom?.cohesion),
      }));
    }
  }
  runSafe('Scouting', (s) => advanceScoutingProgress(s));

  // Advance scheduled cup / European / international tournaments automatically
  runSafe('Turniere', (s) => advanceScheduledTournamentsForMatchday(s, matchday));

  // Dynamic AI transfer market, rumors, contract ultimatums & Deadline Day
  runSafe('Transfermarkt', (s) => advanceAiTransferMarket(s));
  runSafe('Vertrags-Ultimaten', (s) => advanceContractUltimatums(s));
  if (userClubId && matchday % 3 === 1) {
    runSafe('KI-Angebote', (s) => generateIncomingAiOffers(s));
  }

  // 34- vs 38-matchday fix: if user's own league is now completely finished, auto-sim remaining background rounds
  const userLeagueNow = userClubId && state.clubs[userClubId] ? state.leagues[state.clubs[userClubId].leagueId] : null;
  if (userLeagueNow && userLeagueNow.fixtures.length > 0 && userLeagueNow.fixtures.every((f) => f.played)) {
    for (const lid of Object.keys(state.leagues)) {
      const lg = state.leagues[lid];
      if (!lg.fixtures.some((f) => !f.played)) continue;
      const updFixtures = [...lg.fixtures];
      for (let i = 0; i < updFixtures.length; i++) {
        const f = updFixtures[i];
        if (f.played) continue;
        const sim = simulateFixtureInstant(state, f, lg.name);
        updFixtures[i] = { ...f, played: true, homeScore: sim.homeScore, awayScore: sim.awayScore };
        state = applyMatchStatsToPlayers(state, sim);
      }
      state.leagues[lid] = {
        ...lg,
        fixtures: updFixtures,
        table: recalculateLeagueTable(lg.clubIds, updFixtures, lg.pointsDeductions),
      };
    }
    runSafe('Turnier-Saisonabschluss', (s) => completeAllOpenTournamentsForSeasonEnd(s));
  }

  // Advance calendar (align with actual next matchday date to cross Winterpause naturally)
  const nextMatchday = matchday + 1;
  state.currentMatchday = nextMatchday;
  const userLeagueDate =
    userClubId && state.clubs[userClubId]
      ? state.leagues[state.clubs[userClubId].leagueId]?.fixtures.find((f) => f.matchday === nextMatchday)?.date
      : undefined;
  state.currentDate = userLeagueDate ?? addDays(state.currentDate, 7);
  state.activeLiveMatch = null;
  state.lastMatchContextForPk = pkContext ?? null;
  runSafe('Pressekonferenz', (s) => ({
    ...s,
    activePressConference: createDynamicPressConference(s, 'POST_MATCH', pkContext),
  }));
  runSafe('Medien', (s) => ({ ...s, activeMediaEvent: maybeGenerateMediaEvent(s) }));
  runSafe('Disziplin', (s) => ({ ...s, activeDisciplineCase: maybeGenerateDisciplineCase(s) }));
  runSafe('Postfach', (s) => ({ ...s, inbox: generateWeeklyInboxMessages(s) }));
  runSafe('Karriereangebote', (s) => ({ ...s, careerOffers: generateProactiveCareerOffers(s) }));
  state.updatedAt = new Date().toISOString();

  // Board confidence & ultimatum checks
  runSafe('Vorstand', (s) => evaluateBoardAndChecks(s, userResult));

  return state;
}

/**
 * Vollständiger Saisonwechsel:
 * 1) Schließt noch offene Pokal-/Turnierrunden sauber ab
 * 2) Erzeugt Saison-Archiv-Snapshot & führt Auf-/Abstieg durch
 * 3) Baut frische Turniere für die neue Saison auf & leert den Pokal-Ticker
 */
export function executeFullSeasonTransition(state: GameState): {
  nextState: GameState;
  summaryLines: string[];
} {
  const withFinishedCups = completeAllOpenTournamentsForSeasonEnd(state);
  const { nextState: promotedState, summaryLines } = resolveSeasonPromotionAndRelegation(withFinishedCups);

  let seed = (promotedState.seasonStartYear * 2654435761) >>> 0;
  const rng = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const uefa = Object.values(promotedState.countries)
    .filter((c) => c.confederation === 'UEFA')
    .sort((a, b) => b.fifaStrength - a.fifaStrength)
    .map((c) => c.code);
  const conmebol = Object.values(promotedState.countries)
    .filter((c) => c.confederation === 'CONMEBOL')
    .sort((a, b) => b.fifaStrength - a.fifaStrength)
    .map((c) => c.code);
  const caf = Object.values(promotedState.countries)
    .filter((c) => c.confederation === 'CAF')
    .sort((a, b) => b.fifaStrength - a.fifaStrength)
    .map((c) => c.code);
  const afc = Object.values(promotedState.countries)
    .filter((c) => c.confederation === 'AFC')
    .sort((a, b) => b.fifaStrength - a.fifaStrength)
    .map((c) => c.code);

  const nextTournaments = buildAllSeasonTournaments(
    promotedState.leagues,
    promotedState.clubs,
    promotedState.seasonStartYear,
    rng,
    promotedState.manager.currentClubId ?? undefined,
    { uefa, conmebol, caf, afc }
  );

  return {
    nextState: {
      ...promotedState,
      tournaments: nextTournaments,
      recentCupResults: [],
    },
    summaryLines,
  };
}

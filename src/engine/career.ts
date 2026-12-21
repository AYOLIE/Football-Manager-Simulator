import type {
  GameState,
  JobOffer,
  LiveMatchSession,
  PressConference,
} from '../types';
import { advanceScoutingProgress } from './scouting';
import { applyWeeklyTraining } from './training';
import { recalculateLeagueTable } from './competition';
import { applyMatchStatsToPlayers, simulateFixtureInstant } from './matchEngine';
import { advanceScheduledTournamentsForMatchday } from './tournaments';
import { advanceAiTransferMarket, generateIncomingAiOffers } from './transfers';
import { autoPickLineup } from './tactics';
import { advanceWeeklyYouthAndReserve } from './youthAndReserve';
import { evaluateWeeklyFinancesAndDebt } from './financeAndSponsors';
import { computeDressingRoom, maybeGenerateMediaEvent } from './dressingRoomAndMedia';
import { generateProactiveCareerOffers, recordMatchForRivalryAndRecords } from './historyCoefficientsAwards';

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
  const club = state.manager.currentClubId ? state.clubs[state.manager.currentClubId] : null;
  const questions = [
    {
      occasion: `Nach Spieltag ${state.currentMatchday}`,
      question: `Die Fans von ${club?.name ?? 'Ihrem Team'} diskutieren über die aktuelle Ausrichtung. Wie bewerten Sie die Leistung?`,
      options: [
        { id: 'p1', label: 'Team loben', quote: 'Die Mannschaft hat Charakter gezeigt – genau diese Mentalität brauchen wir!', moraleDelta: 6, fanDelta: 5, boardDelta: 2 },
        { id: 'p2', label: 'Kritisch mahnen', quote: 'In den entscheidenden Zweikämpfen müssen wir klar zulegen.', moraleDelta: -2, fanDelta: 1, boardDelta: 4 },
        { id: 'p3', label: 'Fans pushen', quote: 'Ohne unsere Kurve geht es nicht – gemeinsam drehen wir jedes Spiel!', moraleDelta: 3, fanDelta: 8, boardDelta: 1 },
        { id: 'p4', label: 'Ruhig bleiben', quote: 'Wir arbeiten intern weiter akribisch am System und bleiben gelassen.', moraleDelta: 1, fanDelta: 0, boardDelta: 5 },
      ],
    },
    {
      occasion: 'Transfermarkt & Kader',
      question: 'Werden wir in dieser Phase noch Verstärkungen oder Scouting-Überraschungen sehen?',
      options: [
        { id: 't1', label: 'Vertrauen in Kader', quote: 'Wir haben großes Vertrauen in unsere aktuellen Jungs!', moraleDelta: 7, fanDelta: 3, boardDelta: 3 },
        { id: 't2', label: 'Markt sondieren', quote: 'Unsere Scouts halten die Augen offen – wir schlagen nur bei Sinn zu.', moraleDelta: 0, fanDelta: 4, boardDelta: 4 },
        { id: 't3', label: 'Talente fordern', quote: 'Junge hungrige Spieler sollen sich im Training aufdrängen.', moraleDelta: 3, fanDelta: 4, boardDelta: 2 },
        { id: 't4', label: 'Druck auf Vorstand', quote: 'Wenn wir oben mitspielen wollen, brauchen wir gezielte Mittel.', moraleDelta: -1, fanDelta: 6, boardDelta: -4 },
      ],
    },
  ];
  const chosen = questions[state.currentMatchday % questions.length];
  return {
    id: `pk-md-${state.currentMatchday}-${Date.now()}`,
    occasion: chosen.occasion,
    question: chosen.question,
    options: chosen.options,
    answered: false,
  };
}

export function answerPressConference(state: GameState, optionId: string): GameState {
  const pk = state.activePressConference;
  if (!pk || pk.answered) return state;
  const opt = pk.options.find((o) => o.id === optionId);
  if (!opt) return state;

  const clubId = state.manager.currentClubId;
  const clubs = { ...state.clubs };
  const players = { ...state.players };

  if (clubId && clubs[clubId]) {
    const club = clubs[clubId];
    clubs[clubId] = {
      ...club,
      fanApproval: Math.max(5, Math.min(100, club.fanApproval + opt.fanDelta)),
    };
    for (const pid of club.rosterIds) {
      const p = players[pid];
      if (!p) continue;
      players[pid] = {
        ...p,
        morale: Math.max(20, Math.min(100, p.morale + opt.moraleDelta)),
      };
    }
  }

  return {
    ...state,
    clubs,
    players,
    board: {
      ...state.board,
      confidence: Math.max(0, Math.min(100, state.board.confidence + opt.boardDelta)),
    },
    activePressConference: { ...pk, answered: true },
    updatedAt: new Date().toISOString(),
  };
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

/**
 * Simuliert den kompletten Spieltag über ALLE deutschen Ligen & Hintergrund-Auslandsligen,
 * verarbeitet optional die abgeschlossene Live-Ticker-Partie des Nutzers,
 * führt Wochen-Training, Scouting-Fortschritt und Board-Prüfung aus.
 */
export function advanceMatchdayOrchestrator(
  inputState: GameState,
  completedUserSession?: LiveMatchSession
): GameState {
  let state: GameState = {
    ...inputState,
    leagues: { ...inputState.leagues },
    clubs: { ...inputState.clubs },
  };
  const matchday = state.currentMatchday;
  const userClubId = state.manager.currentClubId;
  let userResult: { points: number; goalDiff: number } | undefined;
  let userOpponentId: string | undefined;
  let userMyGoals = 0;
  let userOppGoals = 0;

  for (const leagueId of Object.keys(state.leagues)) {
    const league = state.leagues[leagueId];
    const fixtures = [...league.fixtures];
    let updatedAny = false;

    for (let i = 0; i < fixtures.length; i++) {
      const f = fixtures[i];
      if (f.matchday !== matchday || f.played) continue;

      if (completedUserSession && completedUserSession.fixtureId === f.id) {
        fixtures[i] = {
          ...f,
          played: true,
          homeScore: completedUserSession.homeScore,
          awayScore: completedUserSession.awayScore,
        };
        state = applyMatchStatsToPlayers(state, completedUserSession);
        if (userClubId && (f.homeClubId === userClubId || f.awayClubId === userClubId)) {
          const isHome = f.homeClubId === userClubId;
          const myGoals = isHome ? completedUserSession.homeScore : completedUserSession.awayScore;
          const oppGoals = isHome ? completedUserSession.awayScore : completedUserSession.homeScore;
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
        if (userClubId && (f.homeClubId === userClubId || f.awayClubId === userClubId)) {
          const isHome = f.homeClubId === userClubId;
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

  // Rivalry & club history records update
  if (userClubId && userOpponentId) {
    state = recordMatchForRivalryAndRecords(state, userOpponentId, userMyGoals, userOppGoals, false);
  }

  // Training, Youth/U23, Finance & Sponsors, Scouting progression
  if (userClubId) {
    state = applyWeeklyTraining(state, userClubId);
    state = advanceWeeklyYouthAndReserve(state);
    state = evaluateWeeklyFinancesAndDebt(state);
    const userClub = state.clubs[userClubId];
    if (userClub) {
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
      state.dressingRoom = computeDressingRoom(state.clubs[userClubId], state, state.dressingRoom?.cohesion);
    }
  }
  state = advanceScoutingProgress(state);

  // Advance scheduled cup / European / international tournaments automatically
  state = advanceScheduledTournamentsForMatchday(state, matchday);

  // Dynamic AI transfer market, rumors & Deadline Day
  state = advanceAiTransferMarket(state);
  if (userClubId && matchday % 3 === 1) {
    state = generateIncomingAiOffers(state);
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
  state.activePressConference = generatePressConference(state);
  state.activeMediaEvent = maybeGenerateMediaEvent(state);
  state.careerOffers = generateProactiveCareerOffers(state);
  state.updatedAt = new Date().toISOString();

  // Board confidence & ultimatum checks
  state = evaluateBoardAndChecks(state, userResult);

  return state;
}

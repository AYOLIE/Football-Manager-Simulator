import type {
  Club,
  CupRoundResultItem,
  CupRoundSummary,
  Fixture,
  GameState,
  League,
  LeagueStandingRow,
  Tournament,
  TournamentGroup,
  TournamentRound,
} from '../types';
import { createDfbPokalFixture, createTrophyEntry, recalculateLeagueTable, selectDfbPokalParticipants } from './competition';
import {
  applyMatchStatsToPlayers,
  simulateFixtureInstant,
  simulateKnockoutResolutionIfDraw,
} from './matchEngine';
import { addUefaCoefficientPoints, recordMatchForRivalryAndRecords } from './historyCoefficientsAwards';
import { applyClubFanDelta } from './financeAndSponsors';
import { updateDynamicMarketValues } from './phase6DepthAndHistory';

function createEmptyTable(ids: string[]): LeagueStandingRow[] {
  return ids.map((clubId) => ({
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
    form: [],
  }));
}

function pairFixtures(
  compId: string,
  roundPrefix: string,
  date: string,
  ids: string[],
  clubs: Record<string, Club>,
  lowerTierHasHomeRight: boolean,
  isFinalRound: boolean
): Fixture[] {
  const fixtures: Fixture[] = [];
  for (let i = 0; i + 1 < ids.length; i += 2) {
    const a = ids[i];
    const b = ids[i + 1];
    if (lowerTierHasHomeRight && !isFinalRound && clubs[a] && clubs[b]) {
      fixtures.push(createDfbPokalFixture(clubs[a], clubs[b], `${roundPrefix}-${i / 2 + 1}`, date));
    } else {
      fixtures.push({
        id: `${roundPrefix}-${i / 2 + 1}`,
        competitionId: compId,
        matchday: 1,
        date,
        homeClubId: a,
        awayClubId: b,
        played: false,
        homeScore: null,
        awayScore: null,
      });
    }
  }
  return fixtures;
}

function getRoundNameByFixtureCount(count: number, tournamentType: Tournament['type']): string {
  if (count === 1) return 'Finale';
  if (count === 2) return 'Halbfinale';
  if (count === 4) return 'Viertelfinale';
  if (count === 8) return tournamentType === 'WM_QUALI' ? 'Playoff-Runde 1' : 'Achtelfinale';
  if (count === 16) return '2. Hauptrunde';
  if (count === 32) return '1. Hauptrunde';
  return `K.O.-Runde (${count * 2} Teams)`;
}

function buildGroupsAndRounds(
  compId: string,
  teamIds: string[],
  groupCount: number,
  dates: [string, string, string]
): { groups: TournamentGroup[]; rounds: TournamentRound[] } {
  const groups: TournamentGroup[] = [];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const perGroup = Math.floor(teamIds.length / groupCount);

  for (let g = 0; g < groupCount; g++) {
    const slice = teamIds.slice(g * perGroup, (g + 1) * perGroup);
    groups.push({
      id: `${compId}-g-${letters[g]}`,
      name: `Gruppe ${letters[g]}`,
      teamIds: slice,
      table: createEmptyTable(slice),
    });
  }

  // Round-robin pairings for 4-team groups:
  // MD1: (0 vs 1), (2 vs 3) | MD2: (0 vs 2), (1 vs 3) | MD3: (0 vs 3), (1 vs 2)
  const schedule: [number, number][][] = [
    [[0, 1], [2, 3]],
    [[0, 2], [1, 3]],
    [[0, 3], [1, 2]],
  ];

  const rounds: TournamentRound[] = schedule.map((pairs, rIdx) => {
    const fixtures: Fixture[] = [];
    for (const grp of groups) {
      if (grp.teamIds.length < 4) continue;
      for (const [ia, ib] of pairs) {
        fixtures.push({
          id: `${compId}-grp-md${rIdx + 1}-${grp.id}-${ia}${ib}`,
          competitionId: compId,
          matchday: rIdx + 1,
          date: dates[rIdx],
          homeClubId: grp.teamIds[ia],
          awayClubId: grp.teamIds[ib],
          played: false,
          homeScore: null,
          awayScore: null,
          groupId: grp.id,
        });
      }
    }
    return {
      id: `${compId}-grp-r${rIdx + 1}`,
      name: `Gruppenphase Spieltag ${rIdx + 1}`,
      date: dates[rIdx],
      fixtures,
      completed: false,
    };
  });

  return { groups, rounds };
}

function buildLeaguePhaseRounds(compId: string, teamIds: string[], dates: [string, string, string]): TournamentRound[] {
  const n = teamIds.length;
  return [1, 2, 3].map((md) => {
    const fixtures: Fixture[] = [];
    const shift = md === 1 ? 1 : md === 2 ? 3 : 5;
    const used = new Set<string>();
    for (let i = 0; i < n; i++) {
      const a = teamIds[i];
      if (used.has(a)) continue;
      let j = (i + shift) % n;
      while (used.has(teamIds[j]) || j === i) {
        j = (j + 1) % n;
      }
      const b = teamIds[j];
      used.add(a);
      used.add(b);
      fixtures.push({
        id: `${compId}-lp${md}-${fixtures.length + 1}`,
        competitionId: compId,
        matchday: md,
        date: dates[md - 1],
        homeClubId: md % 2 === 1 ? a : b,
        awayClubId: md % 2 === 1 ? b : a,
        played: false,
        homeScore: null,
        awayScore: null,
      });
    }
    return {
      id: `${compId}-lp-r${md}`,
      name: `Ligaphase Spieltag ${md}`,
      date: dates[md - 1],
      fixtures,
      completed: false,
    };
  });
}

function rankLeagueIds(league: League | undefined, clubs: Record<string, Club>): string[] {
  if (!league) return [];
  if (league.table.some((r) => r.played > 0)) {
    return league.table.map((r) => r.clubId).filter((id) => Boolean(clubs[id]));
  }
  return [...league.clubIds]
    .filter((id) => Boolean(clubs[id]))
    .sort((a, b) => (clubs[b]?.reputation ?? 0) - (clubs[a]?.reputation ?? 0));
}

function deterministicShuffle<T>(arr: T[], seedFn: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(seedFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Erzeugt sämtliche Vereins- und Nationalmannschafts-Turniere sauber und disjunkt:
 * - DFB-Pokal (64 Clubs über Engine-Regel, 2-Topf-Auslosung, Heimrecht für unterklassige Teams)
 * - CL (16), EL (16), ECL (16) -> 48 komplett disjunkte Clubs gemäß league.euroSlots
 * - DFL-Supercup, UEFA Super Cup, Klub-WM (8)
 * - WM (16, 4 Gruppen -> VF -> HF -> Finale)
 * - EM (16, 4 Gruppen -> VF -> HF -> Finale)
 * - Copa América, Afrika-Cup, Asien-Cup (je 8, 2 Gruppen -> HF -> Finale)
 * - WM-Qualifikation (16, Playoff-Runden)
 */
export interface TournamentQualificationSnapshot {
  leagueRankings: Record<string, string[]>;
  dfbPokalWinnerId?: string | null;
  uclWinnerId?: string | null;
  uelWinnerId?: string | null;
}

export function buildAllSeasonTournaments(
  leagues: Record<string, League>,
  clubs: Record<string, Club>,
  seasonStartYear: number,
  rng: () => number,
  guaranteedDfbClubId?: string,
  nationalPools?: {
    uefa: string[];
    conmebol: string[];
    caf: string[];
    afc: string[];
  },
  qualificationSnapshot?: TournamentQualificationSnapshot
): Record<string, Tournament> {
  const tournaments: Record<string, Tournament> = {};

  // 1. DFB-Pokal (64 unique clubs via Engine rule)
  const { participants: dfbParticipants, amateurPot, proPot } = selectDfbPokalParticipants(
    leagues,
    clubs,
    undefined,
    guaranteedDfbClubId,
    qualificationSnapshot?.leagueRankings
  );
  const shuffledAm = deterministicShuffle(amateurPot, rng);
  const shuffledPro = deterministicShuffle(proPot, rng);
  const dfbR1Fixtures: Fixture[] = [];
  for (let i = 0; i < Math.min(shuffledAm.length, shuffledPro.length); i++) {
    dfbR1Fixtures.push(
      createDfbPokalFixture(
        clubs[shuffledAm[i]],
        clubs[shuffledPro[i]],
        `dfb-r1-${i + 1}`,
        `${seasonStartYear}-08-15`
      )
    );
  }
  tournaments['dfb-pokal'] = {
    id: 'dfb-pokal',
    name: 'DFB-Pokal',
    type: 'DFB_POKAL',
    isNationalTeam: false,
    lowerTierHasHomeRight: true,
    participantIds: dfbParticipants,
    stage: 'KNOCKOUT',
    currentRoundIndex: 0,
    rounds: [
      { id: 'dfb-r1', name: '1. Hauptrunde', date: `${seasonStartYear}-08-15`, fixtures: dfbR1Fixtures, completed: false },
    ],
    winnerId: null,
  };

  // 2. Disjoint European Pools (CL=16, EL=16, ECL=16 -> 48 unique clubs)
  const euroLeagueIds = ['de-bl1', 'en-pl', 'es-pd', 'it-sa', 'fr-l1', 'nl-ed', 'pt-pl'];
  const clTeams: string[] = [];
  const elTeams: string[] = [];
  const eclTeams: string[] = [];

  for (const lid of euroLeagueIds) {
    const lg = leagues[lid];
    if (!lg) continue;
    const override = qualificationSnapshot?.leagueRankings?.[lid];
    const ranked =
      override && override.length > 0
        ? override.filter((id) => Boolean(clubs[id]))
        : rankLeagueIds(lg, clubs);
    const { cl, el, ecl } = lg.euroSlots;
    clTeams.push(...ranked.slice(0, cl));
    elTeams.push(...ranked.slice(cl, cl + el));
    eclTeams.push(...ranked.slice(cl + el, cl + el + ecl));
  }

  tournaments['ucl'] = {
    id: 'ucl',
    name: 'Champions League',
    type: 'CHAMPIONS_LEAGUE',
    isNationalTeam: false,
    lowerTierHasHomeRight: false,
    participantIds: clTeams,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    leaguePhaseTable: createEmptyTable(clTeams),
    rounds: buildLeaguePhaseRounds('ucl', clTeams, [
      `${seasonStartYear}-09-16`,
      `${seasonStartYear}-10-21`,
      `${seasonStartYear}-11-25`,
    ]),
    winnerId: null,
  };

  tournaments['uel'] = {
    id: 'uel',
    name: 'Europa League',
    type: 'EUROPA_LEAGUE',
    isNationalTeam: false,
    lowerTierHasHomeRight: false,
    participantIds: elTeams,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    leaguePhaseTable: createEmptyTable(elTeams),
    rounds: buildLeaguePhaseRounds('uel', elTeams, [
      `${seasonStartYear}-09-18`,
      `${seasonStartYear}-10-23`,
      `${seasonStartYear}-11-27`,
    ]),
    winnerId: null,
  };

  tournaments['uecl'] = {
    id: 'uecl',
    name: 'Conference League',
    type: 'CONFERENCE_LEAGUE',
    isNationalTeam: false,
    lowerTierHasHomeRight: false,
    participantIds: eclTeams,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    leaguePhaseTable: createEmptyTable(eclTeams),
    rounds: buildLeaguePhaseRounds('uecl', eclTeams, [
      `${seasonStartYear}-09-18`,
      `${seasonStartYear}-10-23`,
      `${seasonStartYear}-11-27`,
    ]),
    winnerId: null,
  };

  // 3. Supercups & Klub-WM
  const bl1Override = qualificationSnapshot?.leagueRankings?.['de-bl1'];
  const bl1Ranked =
    bl1Override && bl1Override.length > 0
      ? bl1Override.filter((id) => Boolean(clubs[id]))
      : rankLeagueIds(leagues['de-bl1'], clubs);
  const dflHome = bl1Ranked[0];
  const dfbWinner = qualificationSnapshot?.dfbPokalWinnerId;
  const dflAway =
    dfbWinner && clubs[dfbWinner] && dfbWinner !== dflHome ? dfbWinner : bl1Ranked[1];
  tournaments['dfl-supercup'] = {
    id: 'dfl-supercup',
    name: 'DFL-Supercup',
    type: 'DFL_SUPERCUP',
    isNationalTeam: false,
    lowerTierHasHomeRight: false,
    participantIds: [dflHome, dflAway],
    stage: 'KNOCKOUT',
    currentRoundIndex: 0,
    rounds: [
      {
        id: 'dfl-sc-r1',
        name: 'Finale',
        date: `${seasonStartYear}-08-12`,
        fixtures: [
          {
            id: 'dfl-sc-final',
            competitionId: 'dfl-supercup',
            matchday: 1,
            date: `${seasonStartYear}-08-12`,
            homeClubId: dflHome,
            awayClubId: dflAway,
            played: false,
            homeScore: null,
            awayScore: null,
          },
        ],
        completed: false,
      },
    ],
    winnerId: null,
  };

  const uclW = qualificationSnapshot?.uclWinnerId;
  const uelW = qualificationSnapshot?.uelWinnerId;
  const uefaScHome = uclW && clubs[uclW] ? uclW : clTeams[0];
  const uefaScAway = uelW && clubs[uelW] && uelW !== uefaScHome ? uelW : elTeams[0];
  tournaments['uefa-supercup'] = {
    id: 'uefa-supercup',
    name: 'UEFA Super Cup',
    type: 'UEFA_SUPERCUP',
    isNationalTeam: false,
    lowerTierHasHomeRight: false,
    participantIds: [uefaScHome, uefaScAway],
    stage: 'KNOCKOUT',
    currentRoundIndex: 0,
    rounds: [
      {
        id: 'uefa-sc-r1',
        name: 'Finale',
        date: `${seasonStartYear}-08-14`,
        fixtures: [
          {
            id: 'uefa-sc-final',
            competitionId: 'uefa-supercup',
            matchday: 1,
            date: `${seasonStartYear}-08-14`,
            homeClubId: uefaScHome,
            awayClubId: uefaScAway,
            played: false,
            homeScore: null,
            awayScore: null,
          },
        ],
        completed: false,
      },
    ],
    winnerId: null,
  };

  const cwcTeams = [...clTeams]
    .sort((a, b) => (clubs[b]?.reputation ?? 0) - (clubs[a]?.reputation ?? 0))
    .slice(0, 8);
  tournaments['club-wc'] = {
    id: 'club-wc',
    name: 'Klub-WM',
    type: 'CLUB_WORLD_CUP',
    isNationalTeam: false,
    lowerTierHasHomeRight: false,
    participantIds: cwcTeams,
    stage: 'KNOCKOUT',
    currentRoundIndex: 0,
    rounds: [
      {
        id: 'cwc-qf',
        name: 'Viertelfinale',
        date: `${seasonStartYear + 1}-06-15`,
        fixtures: pairFixtures('club-wc', 'cwc-qf', `${seasonStartYear + 1}-06-15`, cwcTeams, clubs, false, false),
        completed: false,
      },
    ],
    winnerId: null,
  };

  // 4. National Team Tournaments (Group Stage -> KO!)
  const uefa16 = (nationalPools?.uefa ?? ['DE', 'FR', 'ES', 'EN', 'IT', 'PT', 'NL', 'BE', 'HR', 'DK', 'CH', 'AT', 'SE', 'NO', 'PL', 'TR']).slice(0, 16);
  const conmebol8 = (nationalPools?.conmebol ?? ['AR', 'BR', 'UY', 'CO', 'EC', 'CL', 'PY', 'PE']).slice(0, 8);
  const caf8 = (nationalPools?.caf ?? ['MA', 'SN', 'CI', 'NG', 'EG', 'CM', 'DZ', 'GH']).slice(0, 8);
  const afc8 = (nationalPools?.afc ?? ['JP', 'KR', 'IR', 'AU', 'SA', 'UZ', 'TH', 'ID']).slice(0, 8);

  const wm16 = ['DE', 'FR', 'ES', 'EN', 'IT', 'PT', 'AR', 'BR', 'UY', 'MA', 'SN', 'CI', 'JP', 'KR', 'TH', 'US'];
  const wmBuilt = buildGroupsAndRounds('wm', wm16, 4, [
    `${seasonStartYear + 1}-06-11`,
    `${seasonStartYear + 1}-06-15`,
    `${seasonStartYear + 1}-06-19`,
  ]);
  tournaments['wm'] = {
    id: 'wm',
    name: 'Weltmeisterschaft (WM)',
    type: 'WM',
    isNationalTeam: true,
    lowerTierHasHomeRight: false,
    participantIds: wm16,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    groups: wmBuilt.groups,
    rounds: wmBuilt.rounds,
    winnerId: null,
  };

  const emBuilt = buildGroupsAndRounds('em', uefa16, 4, [
    `${seasonStartYear + 1}-06-12`,
    `${seasonStartYear + 1}-06-16`,
    `${seasonStartYear + 1}-06-20`,
  ]);
  tournaments['em'] = {
    id: 'em',
    name: 'Europameisterschaft (EM)',
    type: 'EM',
    isNationalTeam: true,
    lowerTierHasHomeRight: false,
    participantIds: uefa16,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    groups: emBuilt.groups,
    rounds: emBuilt.rounds,
    winnerId: null,
  };

  const copaBuilt = buildGroupsAndRounds('copa-america', conmebol8, 2, [
    `${seasonStartYear + 1}-06-14`,
    `${seasonStartYear + 1}-06-18`,
    `${seasonStartYear + 1}-06-22`,
  ]);
  tournaments['copa-america'] = {
    id: 'copa-america',
    name: 'Copa América',
    type: 'COPA_AMERICA',
    isNationalTeam: true,
    lowerTierHasHomeRight: false,
    participantIds: conmebol8,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    groups: copaBuilt.groups,
    rounds: copaBuilt.rounds,
    winnerId: null,
  };

  const afconBuilt = buildGroupsAndRounds('afrika-cup', caf8, 2, [
    `${seasonStartYear + 1}-01-12`,
    `${seasonStartYear + 1}-01-16`,
    `${seasonStartYear + 1}-01-20`,
  ]);
  tournaments['afrika-cup'] = {
    id: 'afrika-cup',
    name: 'Afrika-Cup',
    type: 'AFRIKA_CUP',
    isNationalTeam: true,
    lowerTierHasHomeRight: false,
    participantIds: caf8,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    groups: afconBuilt.groups,
    rounds: afconBuilt.rounds,
    winnerId: null,
  };

  const asianBuilt = buildGroupsAndRounds('asien-cup', afc8, 2, [
    `${seasonStartYear + 1}-01-14`,
    `${seasonStartYear + 1}-01-18`,
    `${seasonStartYear + 1}-01-22`,
  ]);
  tournaments['asien-cup'] = {
    id: 'asien-cup',
    name: 'Asien-Cup',
    type: 'ASIEN_CUP',
    isNationalTeam: true,
    lowerTierHasHomeRight: false,
    participantIds: afc8,
    stage: 'GROUP_OR_LEAGUE',
    currentRoundIndex: 0,
    groups: asianBuilt.groups,
    rounds: asianBuilt.rounds,
    winnerId: null,
  };

  tournaments['wm-quali'] = {
    id: 'wm-quali',
    name: 'WM-Qualifikation',
    type: 'WM_QUALI',
    isNationalTeam: true,
    lowerTierHasHomeRight: false,
    participantIds: uefa16,
    stage: 'KNOCKOUT',
    currentRoundIndex: 0,
    rounds: [
      {
        id: 'wm-quali-r1',
        name: 'Playoff-Runde 1',
        date: `${seasonStartYear}-10-10`,
        fixtures: pairFixtures('wm-quali', 'wmq-r1', `${seasonStartYear}-10-10`, uefa16, clubs, false, false),
        completed: false,
      },
    ],
    winnerId: null,
  };

  return tournaments;
}

function getFixtureWinnerId(f: Fixture): string {
  if (f.decidedBy === 'PENALTIES' && f.penaltyHome !== undefined && f.penaltyAway !== undefined) {
    return f.penaltyHome >= f.penaltyAway ? f.homeClubId : f.awayClubId;
  }
  return (f.homeScore ?? 0) >= (f.awayScore ?? 0) ? f.homeClubId : f.awayClubId;
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Simuliert die nächste offene Runde eines Turniers und erzeugt automatisch
 * die darauffolgende Gruppen-/K.O.-Runde (inkl. DFB-Pokal-Heimrecht,
 * Verlängerung/Elfmeterschießen bei Remis, Siegerkür und Logbuch-Eintrag).
 */
export function advanceTournamentNextRound(inputState: GameState, tournamentId: string): GameState {
  const baseTournament = inputState.tournaments[tournamentId];
  if (!baseTournament || baseTournament.winnerId || baseTournament.stage === 'COMPLETED') {
    return inputState;
  }

  let state: GameState = {
    ...inputState,
    tournaments: { ...inputState.tournaments },
    clubs: { ...inputState.clubs },
    logbook: [...inputState.logbook],
  };

  const t: Tournament = {
    ...baseTournament,
    rounds: baseTournament.rounds.map((r) => ({ ...r, fixtures: [...r.fixtures] })),
    groups: baseTournament.groups ? baseTournament.groups.map((g) => ({ ...g })) : undefined,
    leaguePhaseTable: baseTournament.leaguePhaseTable ? [...baseTournament.leaguePhaseTable] : undefined,
  };

  const roundIndex = t.rounds.findIndex((r) => !r.completed);
  if (roundIndex === -1) return state;

  const round = t.rounds[roundIndex];
  const isKnockoutRound =
    t.stage === 'KNOCKOUT' ||
    (!t.groups && !t.leaguePhaseTable);
  const isNeutral =
    t.isNationalTeam ||
    t.type === 'UEFA_SUPERCUP' ||
    t.type === 'CLUB_WORLD_CUP' ||
    (isKnockoutRound && round.fixtures.length === 1 && t.type === 'DFB_POKAL');

  const updatedFixtures: Fixture[] = [];
  for (const f of round.fixtures) {
    if (f.played) {
      updatedFixtures.push(f);
      continue;
    }

    let session = simulateFixtureInstant(state, f, `${t.name} – ${round.name}`, { isNeutralVenue: isNeutral });
    let decidedBy: Fixture['decidedBy'] = 'REGULAR';
    let penaltyHome: number | undefined;
    let penaltyAway: number | undefined;

    if (isKnockoutRound) {
      const resolved = simulateKnockoutResolutionIfDraw(state, session, f);
      session = resolved.session;
      decidedBy = resolved.decidedBy;
      penaltyHome = resolved.penaltyHome;
      penaltyAway = resolved.penaltyAway;
    }

    if (!t.isNationalTeam) {
      state = applyMatchStatsToPlayers(state, session);
      // Award UEFA 5-year coefficient points for European club competitions
      if (t.type === 'CHAMPIONS_LEAGUE' || t.type === 'EUROPA_LEAGUE' || t.type === 'CONFERENCE_LEAGUE') {
        const hCountry = state.clubs[f.homeClubId]?.countryCode;
        const aCountry = state.clubs[f.awayClubId]?.countryCode;
        if (hCountry && aCountry && state.uefaCoefficients) {
          if (session.homeScore > session.awayScore) {
            state.uefaCoefficients = addUefaCoefficientPoints(state.uefaCoefficients, hCountry, 0.4);
          } else if (session.awayScore > session.homeScore) {
            state.uefaCoefficients = addUefaCoefficientPoints(state.uefaCoefficients, aCountry, 0.4);
          } else {
            state.uefaCoefficients = addUefaCoefficientPoints(state.uefaCoefficients, hCountry, 0.2);
            state.uefaCoefficients = addUefaCoefficientPoints(state.uefaCoefficients, aCountry, 0.2);
          }
        }
      }
      // Update rivalry intensity on knockout cup matches involving user club
      if (isKnockoutRound && state.manager.currentClubId && (f.homeClubId === state.manager.currentClubId || f.awayClubId === state.manager.currentClubId)) {
        const isHome = f.homeClubId === state.manager.currentClubId;
        state = recordMatchForRivalryAndRecords(
          state,
          isHome ? f.awayClubId : f.homeClubId,
          isHome ? session.homeScore : session.awayScore,
          isHome ? session.awayScore : session.homeScore,
          true
        );
      }
    }

    updatedFixtures.push({
      ...f,
      played: true,
      homeScore: session.homeScore,
      awayScore: session.awayScore,
      decidedBy,
      penaltyHome,
      penaltyAway,
    });
  }

  t.rounds[roundIndex] = { ...round, fixtures: updatedFixtures, completed: true };

  // Update Group or League Phase tables
  if (t.groups && t.stage === 'GROUP_OR_LEAGUE') {
    const allGroupFixtures = t.rounds.flatMap((r) => r.fixtures);
    t.groups = t.groups.map((grp) => ({
      ...grp,
      table: recalculateLeagueTable(
        grp.teamIds,
        allGroupFixtures.filter((fx) => fx.groupId === grp.id)
      ),
    }));
  } else if (t.leaguePhaseTable && t.stage === 'GROUP_OR_LEAGUE') {
    const allLpFixtures = t.rounds.flatMap((r) => r.fixtures);
    t.leaguePhaseTable = recalculateLeagueTable(t.participantIds, allLpFixtures);
  }

  const nextDate = addDays(round.date, 14);
  const allCurrentRoundsCompleted = t.rounds.every((r) => r.completed);

  if (allCurrentRoundsCompleted) {
    if (t.stage === 'GROUP_OR_LEAGUE' && t.groups) {
      // Transition Group Stage -> Knockout Stage (cross-group seeding: A1 vs B2, B1 vs A2, ...)
      const qualifiers: string[] = [];
      for (let g = 0; g < t.groups.length; g += 2) {
        const gA = t.groups[g];
        const gB = t.groups[g + 1];
        if (gA && gB && gA.table.length >= 2 && gB.table.length >= 2) {
          qualifiers.push(gA.table[0].clubId, gB.table[1].clubId);
          qualifiers.push(gB.table[0].clubId, gA.table[1].clubId);
        }
      }
      const fixtures = pairFixtures(
        t.id,
        `${t.id}-ko-${t.rounds.length + 1}`,
        nextDate,
        qualifiers,
        state.clubs,
        false,
        qualifiers.length === 2
      );
      t.stage = 'KNOCKOUT';
      t.rounds.push({
        id: `${t.id}-ko-r${t.rounds.length + 1}`,
        name: getRoundNameByFixtureCount(fixtures.length, t.type),
        date: nextDate,
        fixtures,
        completed: false,
      });
    } else if (t.stage === 'GROUP_OR_LEAGUE' && t.leaguePhaseTable) {
      // Transition European League Phase -> Quarter-Finals (1v8, 2v7, 3v6, 4v5)
      const top8 = t.leaguePhaseTable.slice(0, 8).map((r) => r.clubId);
      const seededPairs = [
        top8[0], top8[7],
        top8[1], top8[6],
        top8[2], top8[5],
        top8[3], top8[4],
      ].filter(Boolean);
      const fixtures = pairFixtures(
        t.id,
        `${t.id}-qf`,
        nextDate,
        seededPairs,
        state.clubs,
        false,
        false
      );
      t.stage = 'KNOCKOUT';
      t.rounds.push({
        id: `${t.id}-qf`,
        name: getRoundNameByFixtureCount(fixtures.length, t.type),
        date: nextDate,
        fixtures,
        completed: false,
      });
    } else {
      // Knockout round finished -> collect winners
      const winners = updatedFixtures.map(getFixtureWinnerId);
      if (winners.length === 1) {
        const winnerId = winners[0];
        t.winnerId = winnerId;
        t.stage = 'COMPLETED';

        const winnerName = t.isNationalTeam
          ? state.countries[winnerId]?.name ?? winnerId
          : state.clubs[winnerId]?.name ?? winnerId;
        const seasonLabel = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;

        // Prize bonus for winning club
        if (!t.isNationalTeam && state.clubs[winnerId]) {
          const prize =
            t.type === 'CHAMPIONS_LEAGUE'
              ? 20000000
              : t.type === 'CLUB_WORLD_CUP'
                ? 15000000
                : t.type === 'EUROPA_LEAGUE'
                  ? 8000000
                  : t.type === 'DFB_POKAL'
                    ? 4500000
                    : t.type === 'CONFERENCE_LEAGUE'
                      ? 4000000
                      : 1500000;
          state.clubs[winnerId] = {
            ...state.clubs[winnerId],
            transferBudget: state.clubs[winnerId].transferBudget + prize,
          };
        }

        const isUserWin =
          (!t.isNationalTeam && state.manager.currentClubId === winnerId) ||
          (t.isNationalTeam && state.manager.nationalTeamCode === winnerId);

        if (isUserWin) {
          const icon = t.isNationalTeam || t.type === 'CLUB_WORLD_CUP'
            ? 'WELT'
            : t.type === 'CHAMPIONS_LEAGUE' || t.type === 'EUROPA_LEAGUE' || t.type === 'CONFERENCE_LEAGUE' || t.type === 'UEFA_SUPERCUP'
              ? 'EUROPA'
              : 'POKAL';
          const winClub = !t.isNationalTeam ? state.clubs[winnerId] : undefined;
          const topScorer = winClub
            ? winClub.rosterIds
                .map((id) => state.players[id])
                .filter(Boolean)
                .sort((a, b) => b.seasonStats.goals - a.seasonStats.goals)[0]
            : undefined;
          const plaqueNote =
            topScorer && topScorer.seasonStats.goals > 0
              ? `Final-Saison Topscorer: ${topScorer.firstName} ${topScorer.lastName} (${topScorer.seasonStats.goals})`
              : `Finale: ${round.name}`;
          const trophy = createTrophyEntry({
            competitionId: t.id,
            competitionName: t.name,
            season: seasonLabel,
            year: state.seasonStartYear + 1,
            wonDate: state.currentDate,
            clubId: !t.isNationalTeam ? winnerId : null,
            clubName: winnerName,
            icon,
            plaqueNote,
          });
          state.trophies = [trophy, ...(state.trophies ?? [])];
          state.manager = {
            ...state.manager,
            reputation: Math.min(100, state.manager.reputation + 12),
            careerTitles: [...state.manager.careerTitles, `${t.name} ${seasonLabel}`],
          };
          if (!t.isNationalTeam && state.manager.currentClubId === winnerId) {
            state = applyClubFanDelta(state, winnerId, 10, 5000);
          }
        }

        state.logbook.unshift({
          id: `log-t-win-${t.id}-${state.seasonStartYear}`,
          date: state.currentDate,
          season: seasonLabel,
          category: isUserWin ? 'TITEL' : 'POKALE_TURNIERE',
          title: `${t.name}-Sieger: ${winnerName}`,
          description: `${winnerName} gewinnt das Finale (${round.name}) im Wettbewerb ${t.name}!`,
          clubId: !t.isNationalTeam ? winnerId : undefined,
        });
      } else if (winners.length >= 2) {
        const nextFixtureCount = Math.floor(winners.length / 2);
        const isFinal = nextFixtureCount === 1;
        const fixtures = pairFixtures(
          t.id,
          `${t.id}-r${t.rounds.length + 1}`,
          nextDate,
          winners,
          state.clubs,
          t.lowerTierHasHomeRight,
          isFinal
        );
        t.rounds.push({
          id: `${t.id}-r${t.rounds.length + 1}`,
          name: getRoundNameByFixtureCount(nextFixtureCount, t.type),
          date: nextDate,
          fixtures,
          completed: false,
        });
      }
    }
  }

  t.currentRoundIndex = Math.max(0, t.rounds.findIndex((r) => !r.completed));
  state.tournaments[tournamentId] = t;

  // Compact summary for Dashboard / Cup Results background ticker (non-blocking)
  const userClubId = state.manager.currentClubId;
  const userFx = userClubId && !t.isNationalTeam
    ? updatedFixtures.find((fx) => fx.homeClubId === userClubId || fx.awayClubId === userClubId)
    : undefined;
  const nameOf = (id: string) =>
    t.isNationalTeam ? state.countries[id]?.code ?? id : state.clubs[id]?.shortName ?? id;
  const fmtScore = (fx: Fixture) =>
    `${fx.homeScore}:${fx.awayScore}${fx.decidedBy === 'PENALTIES' ? ` (${fx.penaltyHome}:${fx.penaltyAway} i.E.)` : fx.decidedBy === 'EXTRA_TIME' ? ' n.V.' : ''}`;
  const fmtFx = (fx: Fixture) =>
    `${nameOf(fx.homeClubId)} ${fx.homeScore}:${fx.awayScore} ${nameOf(fx.awayClubId)}${fx.decidedBy === 'PENALTIES' ? ' i.E.' : fx.decidedBy === 'EXTRA_TIME' ? ' n.V.' : ''}`;

  const toResultItem = (fx: Fixture): CupRoundResultItem => {
    const involvesUser = Boolean(
      userClubId && !t.isNationalTeam && (fx.homeClubId === userClubId || fx.awayClubId === userClubId)
    );
    const fxWinner = fx.played ? getFixtureWinnerId(fx) : undefined;
    const homeTier = !t.isNationalTeam ? state.clubs[fx.homeClubId]?.tier ?? 1 : 1;
    const awayTier = !t.isNationalTeam ? state.clubs[fx.awayClubId]?.tier ?? 1 : 1;
    const isUpset = Boolean(
      !t.isNationalTeam &&
        fxWinner &&
        ((fxWinner === fx.homeClubId && homeTier > awayTier) ||
          (fxWinner === fx.awayClubId && awayTier > homeTier))
    );
    return {
      id: fx.id,
      homeName: nameOf(fx.homeClubId),
      awayName: nameOf(fx.awayClubId),
      scoreLabel: fmtScore(fx),
      involvesUser,
      userAdvanced: involvesUser && fxWinner ? fxWinner === userClubId : undefined,
      isUpset,
    };
  };

  const resultCandidates = updatedFixtures.map(toResultItem);
  const prioritizedResults: CupRoundResultItem[] = [];
  const userItem = resultCandidates.find((r) => r.involvesUser);
  if (userItem) prioritizedResults.push(userItem);
  for (const item of resultCandidates) {
    if (prioritizedResults.length >= 6) break;
    if (item.involvesUser) continue;
    if (item.isUpset) prioritizedResults.push(item);
  }
  for (const item of resultCandidates) {
    if (prioritizedResults.length >= 6) break;
    if (prioritizedResults.some((p) => p.id === item.id)) continue;
    prioritizedResults.push(item);
  }

  const resolvedWinnerName = t.winnerId
    ? t.isNationalTeam
      ? state.countries[t.winnerId]?.name ?? t.winnerId
      : state.clubs[t.winnerId]?.name ?? t.winnerId
    : undefined;

  const summary: CupRoundSummary = {
    id: `cs-${t.id}-${round.id}-${Date.now()}`,
    tournamentId: t.id,
    tournamentName: t.name,
    roundName: round.name,
    date: round.date,
    matchday: state.currentMatchday,
    isNationalTeam: t.isNationalTeam,
    winnerName: resolvedWinnerName,
    headlines: updatedFixtures.slice(0, 3).map(fmtFx),
    userMatchLine: userFx ? fmtFx(userFx) : undefined,
    results: prioritizedResults,
    dismissed: false,
  };
  state.recentCupResults = [summary, ...(state.recentCupResults ?? [])].slice(0, 12);

  return state;
}

export function dismissCupTickerSummary(state: GameState, summaryId?: string): GameState {
  const list = state.recentCupResults ?? [];
  if (list.length === 0) return state;
  const nextList = list.map((item) =>
    !summaryId || item.id === summaryId ? { ...item, dismissed: true } : item
  );
  return { ...state, recentCupResults: nextList };
}

export function completeAllOpenTournamentsForSeasonEnd(state: GameState): GameState {
  let next = state;
  for (const tid of Object.keys(next.tournaments)) {
    let guard = 0;
    while (next.tournaments[tid] && !next.tournaments[tid].winnerId && guard < 12) {
      const before = next.tournaments[tid];
      const nextIdx = before.rounds.findIndex((r) => !r.completed);
      if (nextIdx < 0 && before.stage === 'COMPLETED') break;
      const updated = advanceTournamentNextRound(next, tid);
      if (updated === next) break;
      next = updated;
      guard++;
    }
  }
  return next;
}

const MATCHDAY_TOURNAMENT_SCHEDULE: Record<number, string[]> = {
  1: ['dfl-supercup', 'uefa-supercup'],
  2: ['dfb-pokal'],
  4: ['ucl', 'uel', 'uecl'],
  6: ['wm-quali'],
  8: ['dfb-pokal'],
  10: ['ucl', 'uel', 'uecl'],
  12: ['wm-quali'],
  14: ['dfb-pokal'],
  15: ['afrika-cup', 'asien-cup'],
  16: ['ucl', 'uel', 'uecl'],
  17: ['afrika-cup', 'asien-cup'],
  19: ['afrika-cup', 'asien-cup'],
  20: ['wm', 'em', 'copa-america'],
  21: ['dfb-pokal'],
  22: ['afrika-cup', 'asien-cup'],
  23: ['ucl', 'uel', 'uecl'],
  24: ['wm', 'em', 'copa-america'],
  25: ['afrika-cup', 'asien-cup'],
  26: ['wm', 'em', 'copa-america'],
  28: ['dfb-pokal'],
  29: ['ucl', 'uel', 'uecl'],
  30: ['wm', 'em', 'copa-america'],
  31: ['club-wc'],
  32: ['wm', 'em', 'copa-america'],
  33: ['dfb-pokal', 'club-wc'],
  34: ['ucl', 'uel', 'uecl', 'wm', 'em', 'copa-america', 'club-wc'],
};

export function advanceScheduledTournamentsForMatchday(state: GameState, matchday: number): GameState {
  const scheduled = MATCHDAY_TOURNAMENT_SCHEDULE[matchday];
  if (!scheduled) return state;
  let next = state;
  const userClubId = state.manager.currentClubId;
  for (const tid of scheduled) {
    if (next.tournaments[tid] && !next.tournaments[tid].winnerId) {
      next = advanceTournamentNextRound(next, tid);
    }
  }
  if (userClubId) {
    const userStillActive = scheduled.some((tid) => {
      const tr = next.tournaments[tid];
      if (!tr) return false;
      return tr.rounds.some((r) =>
        r.fixtures.some((f) => f.homeClubId === userClubId || f.awayClubId === userClubId)
      );
    });
    if (userStillActive) {
      next = updateDynamicMarketValues(next, 'TOURNAMENT_ROUND', [userClubId]);
    }
  }
  return next;
}

import type {
  Club,
  DfbPokalQualificationRule,
  Fixture,
  GameState,
  League,
  LeagueStandingRow,
  Player,
  RegionalligaGroup,
  TrophyEntry,
  TrophyIconType,
} from '../types';
import { buildSeasonAwards, reallocateEuroSlotsFromCoefficients } from './historyCoefficientsAwards';
import { generateYouthProspectsForSeason } from './youthAndReserve';
import { buildSeasonArchiveSnapshot } from './seasonArchive';
import { simulateFixtureInstant, simulateKnockoutResolutionIfDraw } from './matchEngine';
import { autoPickLineup } from './tactics';
import {
  buildTieredSeasonObjectives,
  createInitialTaxLedger,
  evaluateLicensingAudit,
  evaluateTieredObjectivesProgress,
  generateInvestorOffers,
  generateSponsorOffers,
  triggerSponsorExitClauses,
} from './financeAndSponsors';

/**
 * Berechnet ein sauberes Spieltagsdatum anhand der tatsächlichen Hinrunden-Länge
 * (inkl. konsistenter Winterpause zwischen Mitte Dezember und Anfang/Mitte Januar).
 */
export function computeMatchdayDate(
  seasonStartYear: number,
  matchday: number,
  roundsPerHalf: number
): string {
  const safeRounds = Math.max(1, roundsPerHalf);
  const extraHinrundeRounds = Math.max(0, safeRounds - 17);
  const hinrundeStartMs =
    Date.UTC(seasonStartYear, 7, 22) - extraHinrundeRounds * 7 * 86400000;

  if (matchday <= safeRounds) {
    const ms = hinrundeStartMs + (matchday - 1) * 7 * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }

  const lastHinrundeMs = hinrundeStartMs + (safeRounds - 1) * 7 * 86400000;
  const winterBreakWeeks = safeRounds <= 17 ? 5 : 4;
  const rueckrundeStartMs = lastHinrundeMs + winterBreakWeeks * 7 * 86400000;
  const rueckrundeIndex = matchday - safeRounds - 1;
  return new Date(rueckrundeStartMs + rueckrundeIndex * 7 * 86400000)
    .toISOString()
    .slice(0, 10);
}

export interface StandardTrophyTemplate {
  competitionId: string;
  title: string;
  subtitle: string;
  icon: TrophyIconType;
}

export const STANDARD_TROPHIES_CATALOG: readonly StandardTrophyTemplate[] = [
  { competitionId: 'de-bl1', title: 'Deutsche Meisterschaft', subtitle: '1. Bundesliga – Meister-Schale', icon: 'SCHALE' },
  { competitionId: 'de-bl2', title: '2. Bundesliga', subtitle: 'Zweitliga-Meisterschale', icon: 'SCHALE' },
  { competitionId: 'de-l3', title: '3. Liga', subtitle: 'Drittliga-Meisterschale', icon: 'SCHALE' },
  { competitionId: 'dfb-pokal', title: 'DFB-Pokal', subtitle: 'Deutscher Pokalsieger', icon: 'POKAL' },
  { competitionId: 'dfl-supercup', title: 'DFL-Supercup', subtitle: 'Meister vs. Pokalsieger', icon: 'POKAL' },
  { competitionId: 'ucl', title: 'Champions League', subtitle: 'Europapokal der Landesmeister', icon: 'EUROPA' },
  { competitionId: 'uel', title: 'Europa League', subtitle: 'Europäischer Pokalwettbewerb', icon: 'EUROPA' },
  { competitionId: 'uecl', title: 'Conference League', subtitle: 'UEFA Conference Trophäe', icon: 'EUROPA' },
  { competitionId: 'uefa-supercup', title: 'UEFA Super Cup', subtitle: 'CL-Sieger vs. EL-Sieger', icon: 'EUROPA' },
  { competitionId: 'club-wc', title: 'Klub-WM', subtitle: 'FIFA Klub-Weltmeister', icon: 'WELT' },
  { competitionId: 'wm', title: 'Weltmeisterschaft (WM)', subtitle: 'Nationalmannschafts-Weltpokal', icon: 'WELT' },
  { competitionId: 'em', title: 'Europameisterschaft (EM)', subtitle: 'UEFA-Europameister', icon: 'EUROPA' },
  { competitionId: 'copa-america', title: 'Copa América', subtitle: 'Südamerika-Meister', icon: 'WELT' },
  { competitionId: 'afrika-cup', title: 'Afrika-Cup', subtitle: 'CAF-Afrikameister', icon: 'WELT' },
  { competitionId: 'asien-cup', title: 'Asien-Cup', subtitle: 'AFC-Asienmeister', icon: 'WELT' },
] as const;

export function createTrophyEntry(params: {
  competitionId: string;
  competitionName: string;
  season: string;
  year: number;
  wonDate: string;
  clubId: string | null;
  clubName: string;
  icon: TrophyIconType;
  customName?: string;
  plaqueNote?: string;
}): TrophyEntry {
  const defaultName =
    params.competitionId === 'de-bl1'
      ? `Meister-Schale ${params.season}`
      : params.icon === 'SCHALE'
        ? `${params.competitionName}-Meisterschale ${params.season}`
        : params.icon === 'EUROPA'
          ? `${params.competitionName}-Trophäe ${params.season}`
          : params.icon === 'WELT'
            ? `${params.competitionName}-Pokal ${params.season}`
            : `${params.competitionName} ${params.season}`;

  return {
    id: `trophy-${params.competitionId}-${params.year}-${Date.now()}`,
    competitionId: params.competitionId,
    competitionName: params.competitionName,
    season: params.season,
    year: params.year,
    wonDate: params.wonDate,
    clubId: params.clubId,
    clubName: params.clubName,
    icon: params.icon,
    customName: params.customName?.trim() || defaultName,
    plaqueNote: params.plaqueNote?.trim() || undefined,
  };
}

export function renameTrophy(
  state: GameState,
  trophyId: string,
  customName: string
): GameState {
  return updateTrophyDetails(state, trophyId, { customName });
}

export function updateTrophyDetails(
  state: GameState,
  trophyId: string,
  patch: { customName?: string; plaqueNote?: string }
): GameState {
  const trophies = (state.trophies ?? []).map((t) => {
    if (t.id !== trophyId) return t;
    const nextCustomName = patch.customName !== undefined ? patch.customName.trim() : t.customName;
    const nextPlaque = patch.plaqueNote !== undefined ? patch.plaqueNote.trim() : t.plaqueNote;
    return {
      ...t,
      customName: nextCustomName || t.customName,
      plaqueNote: nextPlaque || undefined,
    };
  });
  return {
    ...state,
    trophies,
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_DFB_POKAL_RULE: DfbPokalQualificationRule = {
  includeAllTier1: true,
  includeAllTier2: true,
  liga3DirectSlots: 4,
  regionalligaDirectSlotsPerGroup: {
    Nord: 4,
    Nordost: 4,
    West: 4,
    Südwest: 4,
    Bayern: 4,
  },
  verbandspokalExtraSlots: 4, // 18 + 18 + 4 + 20 + 4 = 64
  disallowReserveTeams: true,
};

function isReserveClubName(name: string): boolean {
  return /\bU23\b|\bU21\b/i.test(name) || /\sII\b/.test(name);
}

function rankLeagueClubs(league: League | undefined, clubs: Record<string, Club>): string[] {
  if (!league) return [];
  const hasPlayed = league.table.some((r) => r.played > 0);
  if (hasPlayed) {
    return league.table.map((r) => r.clubId).filter((id) => Boolean(clubs[id]));
  }
  return [...league.clubIds]
    .filter((id) => Boolean(clubs[id]))
    .sort((a, b) => (clubs[b]?.reputation ?? 0) - (clubs[a]?.reputation ?? 0));
}

/**
 * Saubere Engine-Regel für alle 64 DFB-Pokal-Startplätze:
 * - Alle 18 Clubs der 1. Bundesliga
 * - Alle 18 Clubs der 2. Bundesliga
 * - Top 4 der 3. Liga
 * - Je 4 Vertreter aus allen 5 Regionalligen (20)
 * - 4 weitere Verbandspokal-Startplätze aus den besten noch nicht qualifizierten Dritt-/Regionalligisten
 * Keine U23/II-Teams!
 */
export function selectDfbPokalParticipants(
  leagues: Record<string, League>,
  clubs: Record<string, Club>,
  rule: DfbPokalQualificationRule = DEFAULT_DFB_POKAL_RULE,
  guaranteedClubId?: string,
  leagueRankingsOverride?: Record<string, string[]>
): { participants: string[]; amateurPot: string[]; proPot: string[] } {
  const chosen = new Set<string>();
  const addSafe = (id: string) => {
    const club = clubs[id];
    if (!club) return;
    if (rule.disallowReserveTeams && isReserveClubName(club.name)) return;
    chosen.add(id);
  };

  const getRanked = (lid: string): string[] => {
    const over = leagueRankingsOverride?.[lid];
    if (over && over.length > 0) {
      return over.filter((id) => Boolean(clubs[id]));
    }
    return rankLeagueClubs(leagues[lid], clubs);
  };

  const bl1Ranked = getRanked('de-bl1');
  const bl2Ranked = getRanked('de-bl2');
  const l3Ranked = getRanked('de-l3');

  if (rule.includeAllTier1) bl1Ranked.forEach(addSafe);
  if (rule.includeAllTier2) bl2Ranked.forEach(addSafe);

  const l3Direct = l3Ranked.slice(0, rule.liga3DirectSlots);
  l3Direct.forEach(addSafe);

  const rlGroups: { id: string; group: RegionalligaGroup }[] = [
    { id: 'de-rl-nord', group: 'Nord' },
    { id: 'de-rl-nordost', group: 'Nordost' },
    { id: 'de-rl-west', group: 'West' },
    { id: 'de-rl-suedwest', group: 'Südwest' },
    { id: 'de-rl-bayern', group: 'Bayern' },
  ];

  const rlSelected: string[] = [];
  for (const { id: leagueId, group } of rlGroups) {
    const slots = rule.regionalligaDirectSlotsPerGroup[group] ?? 0;
    const ranked = getRanked(leagueId).filter(
      (cid) => !chosen.has(cid) && (!rule.disallowReserveTeams || !isReserveClubName(clubs[cid].name))
    );
    const slice = ranked.slice(0, slots);
    if (
      guaranteedClubId &&
      clubs[guaranteedClubId]?.leagueId === leagueId &&
      !slice.includes(guaranteedClubId) &&
      slice.length > 0
    ) {
      slice[slice.length - 1] = guaranteedClubId;
    }
    slice.forEach((cid) => {
      addSafe(cid);
      rlSelected.push(cid);
    });
  }

  // Verbandspokal-Restplätze (4): beste noch nicht qualifizierte 3. Liga / Regionalliga-Clubs
  const remainingPool = [
    ...l3Ranked.slice(rule.liga3DirectSlots),
    ...rlGroups.flatMap(({ id }) => getRanked(id)),
  ]
    .filter((cid) => !chosen.has(cid) && (!rule.disallowReserveTeams || !isReserveClubName(clubs[cid].name)))
    .sort((a, b) => (clubs[b]?.reputation ?? 0) - (clubs[a]?.reputation ?? 0));

  const extraSelected: string[] = [];
  for (const cid of remainingPool) {
    if (extraSelected.length >= rule.verbandspokalExtraSlots) break;
    if (chosen.has(cid)) continue;
    addSafe(cid);
    extraSelected.push(cid);
  }

  if (guaranteedClubId && !chosen.has(guaranteedClubId) && clubs[guaranteedClubId]) {
    // Safety fallback if guaranteedClubId was in tier 3
    if (extraSelected.length > 0) {
      chosen.delete(extraSelected.pop()!);
    }
    addSafe(guaranteedClubId);
    extraSelected.push(guaranteedClubId);
  }

  // Authentic 2-pot DFB-Pokal draw: 32 lower-tier / amateur pot vs 32 pro pot
  const amateurPot = [...rlSelected, ...extraSelected, ...l3Direct, ...bl2Ranked.slice(14, 18)].slice(0, 32);
  const proPot = [...bl1Ranked, ...bl2Ranked.slice(0, 14)].slice(0, 32);

  return {
    participants: [...proPot, ...amateurPot],
    amateurPot,
    proPot,
  };
}

/**
 * Erstellt eine DFB-Pokal-Partie.
 * VERBINDLICHE REGEL: Tritt ein Verein gegen einen unterklassigen Club (oder Regionalliga) an,
 * erhält der unterklassige Verein automatisch das Heimrecht!
 */
export function createDfbPokalFixture(
  clubA: Club,
  clubB: Club,
  fixtureId: string,
  date: string
): Fixture {
  let homeClub = clubA;
  let awayClub = clubB;
  let lowerTierApplied = false;

  if (clubA.tier !== clubB.tier) {
    // Higher tier number = lower division (4 = Regionalliga, 3 = 3. Liga, 2 = 2. BL, 1 = 1. BL)
    if (clubA.tier > clubB.tier) {
      homeClub = clubA;
      awayClub = clubB;
      lowerTierApplied = true;
    } else {
      homeClub = clubB;
      awayClub = clubA;
      lowerTierApplied = true;
    }
  }

  return {
    id: fixtureId,
    competitionId: 'dfb-pokal',
    matchday: 1,
    date,
    homeClubId: homeClub.id,
    awayClubId: awayClub.id,
    played: false,
    homeScore: null,
    awayScore: null,
    isLowerTierHomeRightApplied: lowerTierApplied,
  };
}

export function recalculateLeagueTable(
  clubIds: string[],
  fixtures: Fixture[],
  pointsDeductions?: Record<string, number>
): LeagueStandingRow[] {
  const rows: Record<string, LeagueStandingRow> = {};
  for (const id of clubIds) {
    rows[id] = {
      clubId: id,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
    };
  }

  const playedFixtures = fixtures
    .filter((f) => f.played && f.homeScore !== null && f.awayScore !== null)
    .sort((a, b) => a.matchday - b.matchday);

  for (const f of playedFixtures) {
    const home = rows[f.homeClubId];
    const away = rows[f.awayClubId];
    if (!home || !away) continue;
    const hs = f.homeScore!;
    const as = f.awayScore!;

    home.played++;
    away.played++;
    home.goalsFor += hs;
    home.goalsAgainst += as;
    away.goalsFor += as;
    away.goalsAgainst += hs;

    if (hs > as) {
      home.won++;
      home.points += 3;
      home.form = [...home.form, 'W' as const].slice(-5);
      away.lost++;
      away.form = [...away.form, 'L' as const].slice(-5);
    } else if (hs < as) {
      away.won++;
      away.points += 3;
      away.form = [...away.form, 'W' as const].slice(-5);
      home.lost++;
      home.form = [...home.form, 'L' as const].slice(-5);
    } else {
      home.drawn++;
      away.drawn++;
      home.points += 1;
      away.points += 1;
      home.form = [...home.form, 'D' as const].slice(-5);
      away.form = [...away.form, 'D' as const].slice(-5);
    }
  }

  return Object.values(rows)
    .map((r) => ({
      ...r,
      points: Math.max(0, r.points - (pointsDeductions?.[r.clubId] ?? 0)),
      goalDifference: r.goalsFor - r.goalsAgainst,
    }))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
      if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
      return a.clubId.localeCompare(b.clubId);
    });
}

export interface LeagueLeaderboards {
  scorers: Player[];
  assists: Player[];
  cleanSheets: Player[];
  cards: Player[];
}

export function getLeaguePlayerLeaderboards(
  league: League,
  clubsMap: Record<string, Club>,
  playersMap: Record<string, Player>
): LeagueLeaderboards {
  const players: Player[] = [];
  for (const cid of league.clubIds) {
    const club = clubsMap[cid];
    if (!club) continue;
    for (const pid of club.rosterIds) {
      const p = playersMap[pid];
      if (p) players.push(p);
    }
  }

  const scorers = [...players]
    .sort((a, b) => b.seasonStats.goals - a.seasonStats.goals || b.seasonStats.assists - a.seasonStats.assists)
    .slice(0, 20);

  const assists = [...players]
    .sort((a, b) => b.seasonStats.assists - a.seasonStats.assists || b.seasonStats.goals - a.seasonStats.goals)
    .slice(0, 20);

  const cleanSheets = [...players]
    .filter((p) => p.primaryPosition === 'TW' || p.primaryPosition === 'IV' || p.primaryPosition === 'LV' || p.primaryPosition === 'RV')
    .sort((a, b) => b.seasonStats.cleanSheets - a.seasonStats.cleanSheets || (a.primaryPosition === 'TW' ? -1 : 1))
    .slice(0, 20);

  const cardScore = (p: Player) =>
    p.seasonStats.yellowCards + p.seasonStats.yellowRedCards * 3 + p.seasonStats.redCards * 5;

  const cards = [...players]
    .sort((a, b) => cardScore(b) - cardScore(a) || b.seasonStats.redCards - a.seasonStats.redCards)
    .slice(0, 20);

  return { scorers, assists, cleanSheets, cards };
}

/**
 * Konfigurierbare Saisonwechsel-Logik für Auf- und Abstieg in Deutschland:
 * - 1. BL: 17-18 Abstieg, 16 Relegation vs. 2. BL 3. (Hin- & Rückspiel)
 * - 2. BL: 1-2 Aufstieg, 3 Relegation; 16 Relegation vs. 3. Liga 3., 17-18 Abstieg
 * - 3. Liga: 1-2 Aufstieg, 3 Relegation; 16-20 Abstieg (5 Teams -> 1 je Regionalliga)
 * - Alle 5 Regionalligen: Platz 1 steigt DIREKT in die 3. Liga auf!
 * Keine U23-Reserve-Teams erlaubt!
 */
export function resolveSeasonPromotionAndRelegation(state: GameState): {
  nextState: GameState;
  summaryLines: string[];
  previousStandingsByLeague: Record<string, string[]>;
  userPreviousLeagueId?: string;
  userFinalRank?: number | null;
  userPromoted?: boolean;
  userRelegated?: boolean;
} {
  // Tabellen frisch aus allen gespielten Ligapartien berechnen, damit Platz 1 garantiert stimmt
  const freshLeagues: Record<string, League> = { ...state.leagues };
  const previousStandingsByLeague: Record<string, string[]> = {};
  for (const lid of Object.keys(freshLeagues)) {
    const lg = freshLeagues[lid];
    const table = recalculateLeagueTable(lg.clubIds, lg.fixtures, lg.pointsDeductions);
    freshLeagues[lid] = { ...lg, table };
    previousStandingsByLeague[lid] = table.map((r) => r.clubId);
  }
  const stateWithFreshTables: GameState = { ...state, leagues: freshLeagues };

  const prevSeasonLabel = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  // Snapshot MUSS vor dem Tabellen-, Kader- und Statistik-Reset erstellt werden!
  const archiveSnapshot = buildSeasonArchiveSnapshot(stateWithFreshTables, prevSeasonLabel);

  const summaryLines: string[] = [];
  const leagues: Record<string, League> = { ...freshLeagues };
  const clubs: Record<string, Club> = { ...state.clubs };
  const userClubId = state.manager.currentClubId;
  const userPrevLeagueId = userClubId ? clubs[userClubId]?.leagueId : undefined;
  const userPrevTier = userClubId ? clubs[userClubId]?.tier : undefined;
  const userFinalRank =
    userClubId && userPrevLeagueId
      ? (() => {
          const idx = leagues[userPrevLeagueId]?.table.findIndex((r) => r.clubId === userClubId) ?? -1;
          return idx >= 0 ? idx + 1 : null;
        })()
      : null;

  const bl1Table = leagues['de-bl1'].table;
  const bl2Table = leagues['de-bl2'].table;
  const l3Table = leagues['de-l3'].table;

  const bl1Down = bl1Table.slice(16, 18).map((r) => r.clubId);
  const bl1Playoff = bl1Table[15]?.clubId;
  const bl2Up = bl2Table.slice(0, 2).map((r) => r.clubId);
  const bl2Playoff = bl2Table[2]?.clubId;
  const bl2Down = bl2Table.slice(16, 18).map((r) => r.clubId);
  const bl2RelPlayoff = bl2Table[15]?.clubId;
  const l3Up = l3Table.slice(0, 2).map((r) => r.clubId);
  const l3Playoff = l3Table[2]?.clubId;
  const l3Down = l3Table.slice(15, 20).map((r) => r.clubId); // 5 Absteiger (Plätze 16-20)

  // Sportlich ausgespielte Hin- & Rückspiel-Relegation
  const playTwoLegPlayoff = (upperClubId: string, lowerClubId: string, tag: string) => {
    const leg1: Fixture = {
      id: `rel-${tag}-l1-${state.seasonStartYear}`,
      competitionId: 'relegation',
      matchday: 1,
      date: `${state.seasonStartYear + 1}-05-28`,
      homeClubId: upperClubId,
      awayClubId: lowerClubId,
      played: false,
      homeScore: null,
      awayScore: null,
    };
    const leg2: Fixture = {
      id: `rel-${tag}-l2-${state.seasonStartYear}`,
      competitionId: 'relegation',
      matchday: 2,
      date: `${state.seasonStartYear + 1}-06-01`,
      homeClubId: lowerClubId,
      awayClubId: upperClubId,
      played: false,
      homeScore: null,
      awayScore: null,
    };
    const sim1 = simulateFixtureInstant(stateWithFreshTables, leg1, 'Relegation');
    const sim2 = simulateFixtureInstant(stateWithFreshTables, leg2, 'Relegation');
    const upperGoals = sim1.homeScore + sim2.awayScore;
    const lowerGoals = sim1.awayScore + sim2.homeScore;
    let winner = upperClubId;
    let loser = lowerClubId;
    let extraNote = '';
    if (lowerGoals > upperGoals) {
      winner = lowerClubId;
      loser = upperClubId;
    } else if (lowerGoals === upperGoals) {
      const dec = simulateKnockoutResolutionIfDraw(
        stateWithFreshTables,
        { ...sim2, homeScore: lowerGoals, awayScore: upperGoals },
        leg2
      );
      winner = dec.winnerId;
      loser = winner === upperClubId ? lowerClubId : upperClubId;
      extraNote = dec.decidedBy === 'PENALTIES' ? ` i.E.` : ` n.V.`;
    }
    return {
      winner,
      loser,
      scoreLabel: `${sim1.homeScore}:${sim1.awayScore} / ${sim2.homeScore}:${sim2.awayScore}${extraNote}`,
    };
  };

  const p12 = playTwoLegPlayoff(bl1Playoff, bl2Playoff, '12');
  const p23 = playTwoLegPlayoff(bl2RelPlayoff, l3Playoff, '23');

  // Alle 5 Regionalliga-Meister (Platz 1) steigen DIREKT in die 3. Liga auf!
  const rlLeagueIds = ['de-rl-nord', 'de-rl-nordost', 'de-rl-west', 'de-rl-suedwest', 'de-rl-bayern'] as const;
  const rlGroupByLeagueId: Record<string, RegionalligaGroup> = {
    'de-rl-nord': 'Nord',
    'de-rl-nordost': 'Nordost',
    'de-rl-west': 'West',
    'de-rl-suedwest': 'Südwest',
    'de-rl-bayern': 'Bayern',
  };
  const rlChamps: Array<{ leagueId: string; clubId: string }> = rlLeagueIds.map((lid) => ({
    leagueId: lid,
    clubId: leagues[lid].table[0].clubId,
  }));
  const rlPromoted = rlChamps.map((c) => c.clubId);

  summaryLines.push(`Meister 1. Bundesliga: ${clubs[bl1Table[0].clubId]?.name}`);
  summaryLines.push(
    `Aufsteiger in 1. Bundesliga: ${bl2Up.map((id) => clubs[id]?.name).join(', ')}${p12.winner === bl2Playoff ? `, ${clubs[bl2Playoff]?.name} (Relegation ${p12.scoreLabel})` : ''}`
  );
  summaryLines.push(
    `Absteiger aus 1. Bundesliga: ${bl1Down.map((id) => clubs[id]?.name).join(', ')}${p12.loser === bl1Playoff ? `, ${clubs[bl1Playoff]?.name} (Relegation ${p12.scoreLabel})` : ''}`
  );
  summaryLines.push(
    `Aufsteiger in 2. Bundesliga: ${l3Up.map((id) => clubs[id]?.name).join(', ')}${p23.winner === l3Playoff ? `, ${clubs[l3Playoff]?.name} (Relegation ${p23.scoreLabel})` : ''}`
  );
  summaryLines.push(
    `Absteiger aus 2. Bundesliga: ${bl2Down.map((id) => clubs[id]?.name).join(', ')}${p23.loser === bl2RelPlayoff ? `, ${clubs[bl2RelPlayoff]?.name} (Relegation ${p23.scoreLabel})` : ''}`
  );
  summaryLines.push(
    `Direkte Aufsteiger in 3. Liga (alle 5 Meister): ${rlPromoted.map((id) => clubs[id]?.name).join(', ')}`
  );
  summaryLines.push(`Absteiger aus 3. Liga: ${l3Down.map((id) => clubs[id]?.name).join(', ')}`);

  // Swap club IDs in leagues (strictly preserving 18 / 18 / 20 / 18×5)
  const swapSet = (list: string[], removeIds: string[], addIds: string[]) => [
    ...list.filter((id) => !removeIds.includes(id)),
    ...addIds,
  ];

  const newBl1Ids = swapSet(
    leagues['de-bl1'].clubIds,
    [...bl1Down, p12.loser === bl1Playoff ? bl1Playoff : ''].filter(Boolean),
    [...bl2Up, p12.winner === bl2Playoff ? bl2Playoff : ''].filter(Boolean)
  );
  const newBl2Ids = swapSet(
    leagues['de-bl2'].clubIds,
    [...bl2Up, ...bl2Down, p12.winner === bl2Playoff ? bl2Playoff : '', p23.loser === bl2RelPlayoff ? bl2RelPlayoff : ''].filter(Boolean),
    [...bl1Down, ...l3Up, p12.loser === bl1Playoff ? bl1Playoff : '', p23.winner === l3Playoff ? l3Playoff : ''].filter(Boolean)
  );
  const newL3Ids = swapSet(
    leagues['de-l3'].clubIds,
    [...l3Up, ...l3Down, p23.winner === l3Playoff ? l3Playoff : ''].filter(Boolean),
    [...bl2Down, ...rlPromoted, p23.loser === bl2RelPlayoff ? bl2RelPlayoff : ''].filter(Boolean)
  );

  // Assign 5 relegated 3. Liga clubs 1:1 to the 5 Regionalligen (matching origin ID prefix if available)
  const unassignedRlSlots = new Set<string>(rlLeagueIds);
  const assignedRelegated: Record<string, string> = {};
  const remainingRelegated: string[] = [];
  for (const relId of l3Down) {
    const matchLid = rlLeagueIds.find((lid) => {
      if (!unassignedRlSlots.has(lid)) return false;
      const prefix = lid.replace('de-', '');
      return relId.startsWith(prefix);
    });
    if (matchLid) {
      unassignedRlSlots.delete(matchLid);
      assignedRelegated[matchLid] = relId;
    } else {
      remainingRelegated.push(relId);
    }
  }
  const openSlots = Array.from(unassignedRlSlots);
  remainingRelegated.forEach((relId, idx) => {
    const slotLid = openSlots[idx];
    if (slotLid) assignedRelegated[slotLid] = relId;
  });

  rlChamps.forEach(({ leagueId: rlId, clubId: promoted }) => {
    const relegated = assignedRelegated[rlId];
    if (promoted && relegated) {
      leagues[rlId] = {
        ...leagues[rlId],
        clubIds: swapSet(leagues[rlId].clubIds, [promoted], [relegated]),
      };
      clubs[relegated] = {
        ...clubs[relegated],
        leagueId: rlId,
        tier: 4,
        isSelectableStart: true,
      };
    }
  });

  const applyLeagueIds = (leagueId: string, ids: string[], tier: number) => {
    leagues[leagueId] = { ...leagues[leagueId], clubIds: ids };
    for (const cid of ids) {
      if (clubs[cid]) {
        clubs[cid] = { ...clubs[cid], leagueId, tier, isSelectableStart: tier === 4 };
      }
    }
  };

  applyLeagueIds('de-bl1', newBl1Ids, 1);
  applyLeagueIds('de-bl2', newBl2Ids, 2);
  applyLeagueIds('de-l3', newL3Ids, 3);

  const promotedClubIds = new Set<string>([
    ...bl2Up,
    ...(p12.winner === bl2Playoff ? [bl2Playoff] : []),
    ...l3Up,
    ...(p23.winner === l3Playoff ? [l3Playoff] : []),
    ...rlPromoted,
  ]);
  const relegatedClubIds = new Set<string>([
    ...bl1Down,
    ...bl2Down,
    ...l3Down,
    ...(p12.loser === bl1Playoff ? [bl1Playoff] : []),
    ...(p23.loser === bl2RelPlayoff ? [bl2RelPlayoff] : []),
  ]);

  // Rebalance club reputation & league-tier budgets for promoted/relegated clubs
  for (const cid of Object.keys(clubs)) {
    const c = clubs[cid];
    if (promotedClubIds.has(cid)) {
      const nextRep = Math.min(92, Math.max(c.tier === 3 ? 56 : c.tier === 2 ? 64 : 73, c.reputation + 5));
      const minTransfer = c.tier === 1 ? 18000000 : c.tier === 2 ? 3200000 : 750000;
      const minSalary = c.tier === 1 ? 38000000 : c.tier === 2 ? 9000000 : 2800000;
      clubs[cid] = {
        ...c,
        reputation: nextRep,
        transferBudget: Math.max(c.transferBudget, minTransfer),
        salaryBudgetYearly: Math.max(c.salaryBudgetYearly, minSalary),
      };
    } else if (relegatedClubIds.has(cid)) {
      const nextRep = Math.max(38, c.reputation - 4);
      const capTransfer = c.tier === 2 ? 12000000 : c.tier === 3 ? 2800000 : 650000;
      const capSalary = c.tier === 2 ? 22000000 : c.tier === 3 ? 5200000 : 1400000;
      clubs[cid] = {
        ...c,
        reputation: nextRep,
        transferBudget: Math.min(Math.max(100000, c.transferBudget), capTransfer),
        salaryBudgetYearly: Math.min(Math.max(600000, c.salaryBudgetYearly), capSalary),
      };
    } else if (c.countryCode === 'DE' && c.tier === 1) {
      // Gentle regression toward league mean so giants don't run away infinitely
      const nextRep = c.reputation >= 88 ? c.reputation - 1 : c.reputation <= 73 ? c.reputation + 1 : c.reputation;
      clubs[cid] = { ...c, reputation: nextRep };
    }
  }

  const nextSeasonStart = state.seasonStartYear + 1;
  const seasonLabel = `${nextSeasonStart}/${String((nextSeasonStart + 1) % 100).padStart(2, '0')}`;

  // Check if user's club won its league championship before resetting tables
  const trophies = [...(state.trophies ?? [])];
  let manager = state.manager;
  let board = state.board;
  const extraLogs = [];
  if (manager.currentClubId) {
    const userClub = clubs[manager.currentClubId];
    const userLeague = userClub && userPrevLeagueId ? freshLeagues[userPrevLeagueId] : undefined;
    if (
      userClub &&
      userLeague &&
      userLeague.table[0]?.clubId === userClub.id &&
      userLeague.table[0]?.played > 0
    ) {
      const topScorer = userClub.rosterIds
        .map((id) => state.players[id])
        .filter(Boolean)
        .sort((a, b) => b.seasonStats.goals - a.seasonStats.goals)[0];
      const plaqueNote =
        topScorer && topScorer.seasonStats.goals > 0
          ? `Topscorer: ${topScorer.firstName} ${topScorer.lastName} (${topScorer.seasonStats.goals} Tore)`
          : undefined;
      const trophy = createTrophyEntry({
        competitionId: userLeague.id,
        competitionName: userLeague.name,
        season: prevSeasonLabel,
        year: nextSeasonStart,
        wonDate: state.currentDate,
        clubId: userClub.id,
        clubName: userClub.name,
        icon: 'SCHALE',
        plaqueNote,
      });
      trophies.unshift(trophy);
      manager = {
        ...manager,
        reputation: Math.min(100, manager.reputation + 8),
        careerTitles: [...manager.careerTitles, `${userLeague.name} ${prevSeasonLabel}`],
      };
      extraLogs.push({
        id: `log-league-champ-${userLeague.id}-${nextSeasonStart}`,
        date: state.currentDate,
        season: prevSeasonLabel,
        category: 'TITEL' as const,
        title: `Meister! ${trophy.customName}`,
        description: `${userClub.name} sichert sich den Titel in der ${userLeague.name} (${prevSeasonLabel}).`,
        clubId: userClub.id,
      });
    }
    if (userClub && userPrevTier !== undefined) {
      const userPromoted = userClub.tier < userPrevTier;
      const userRelegated = userClub.tier > userPrevTier;
      if (userPromoted) {
        board = {
          ...board,
          confidence: Math.min(100, Math.max(board.confidence, 82)),
          seasonObjective: 'Klassenerhalt',
          budgetWarningIssued: false,
          consecutiveWinless: 0,
        };
      } else if (userRelegated) {
        board = {
          ...board,
          confidence: Math.max(45, board.confidence - 10),
          seasonObjective: 'Aufstieg',
          budgetWarningIssued: false,
          consecutiveWinless: 0,
        };
      } else {
        board = {
          ...board,
          budgetWarningIssued: false,
          consecutiveWinless: 0,
        };
      }
    }
  }

  // Season Awards & Hall of Fame (vor Tabellen-Reset)
  const { award, hallEntry } = buildSeasonAwards(stateWithFreshTables, prevSeasonLabel);
  const seasonAwards = [award, ...(state.seasonAwards ?? [])];
  const hallOfFame = [hallEntry, ...(state.hallOfFame ?? [])];

  // UEFA 5-Jahres-Wertung & Startplatz-Neuverteilung (16 / 16 / 16)
  const uefaRes = reallocateEuroSlotsFromCoefficients(leagues, state.uefaCoefficients ?? []);
  const reallocatedLeagues = uefaRes.leagues;
  Object.keys(reallocatedLeagues).forEach((lid) => {
    leagues[lid] = reallocatedLeagues[lid];
  });

  // Rebuild empty fixtures & tables for next season (with proper Winterpause dates)
  for (const leagueId of Object.keys(leagues)) {
    const lg = leagues[leagueId];
    const n = lg.clubIds.length;
    const teams = [...lg.clubIds];
    const fixtures: Fixture[] = [];
    const halfRounds = n % 2 === 0 ? n - 1 : n;
    for (let round = 0; round < halfRounds; round++) {
      const dStr = computeMatchdayDate(nextSeasonStart, round + 1, halfRounds);
      for (let i = 0; i < Math.floor(teams.length / 2); i++) {
        fixtures.push({
          id: `${leagueId}-s${nextSeasonStart}-md${round + 1}-${i + 1}`,
          competitionId: leagueId,
          matchday: round + 1,
          date: dStr,
          homeClubId: round % 2 === 0 ? teams[i] : teams[teams.length - 1 - i],
          awayClubId: round % 2 === 0 ? teams[teams.length - 1 - i] : teams[i],
          played: false,
          homeScore: null,
          awayScore: null,
        });
      }
      const last = teams.pop()!;
      teams.splice(1, 0, last);
    }
    const hinCount = fixtures.length;
    for (let i = 0; i < hinCount; i++) {
      const f = fixtures[i];
      const md = f.matchday + halfRounds;
      fixtures.push({
        id: `${leagueId}-s${nextSeasonStart}-md${md}-${i}`,
        competitionId: leagueId,
        matchday: md,
        date: computeMatchdayDate(nextSeasonStart, md, halfRounds),
        homeClubId: f.awayClubId,
        awayClubId: f.homeClubId,
        played: false,
        homeScore: null,
        awayScore: null,
      });
    }
    leagues[leagueId] = {
      ...lg,
      fixtures,
      pointsDeductions: {},
      table: recalculateLeagueTable(lg.clubIds, []),
    };
  }

  // Age players by 1, develop/decline attributes, evaluate relegation clauses, return loans, handle contracts & retirements
  const players: Record<string, Player> = { ...state.players };
  const clampAttr = (v: number, min = 38, max = 94) => Math.max(min, Math.min(max, Math.round(v)));
  for (const pid of Object.keys(players)) {
    const p = players[pid];
    let nextClubId = p.clubId;
    let loanedFrom = p.loanedFromClubId;
    let loanReturn = p.loanReturnDate;
    let nextSalary = p.salary;
    let nextClause = p.releaseClause;
    let nextTransferListed = p.transferListed;
    let nextContractUntil = p.contractUntil;

    // Abstiegsklauseln anwenden
    if (p.clubId && relegatedClubIds.has(p.clubId) && p.relegationClause && p.relegationClause !== 'KEINE') {
      if (p.relegationClause === 'GEHALTSREDUKTION_25') {
        nextSalary = Math.max(12000, Math.round((p.salary * 0.75) / 500) * 500);
      } else if (p.relegationClause === 'FREIGABE_ABLOESEFREI') {
        nextClause = 0;
        nextTransferListed = true;
      } else if (p.relegationClause === 'FIXE_AUSSTIEGSKLAUSEL' && p.relegationReleaseFee) {
        nextClause = p.relegationReleaseFee;
        nextTransferListed = true;
      }
    }

    if (p.loanedFromClubId && clubs[p.loanedFromClubId] && p.clubId && clubs[p.clubId]) {
      const oldClub = clubs[p.clubId];
      const parentClub = clubs[p.loanedFromClubId];
      clubs[oldClub.id] = {
        ...oldClub,
        rosterIds: oldClub.rosterIds.filter((id) => id !== pid),
      };
      if (!parentClub.rosterIds.includes(pid)) {
        clubs[parentClub.id] = {
          ...parentClub,
          rosterIds: [...parentClub.rosterIds, pid],
        };
      }
      nextClubId = parentClub.id;
      loanedFrom = undefined;
      loanReturn = undefined;
    }

    // Automatisches Karriereende für angekündigte Rentner / >= 38 J. (sofern Kader > 15 bleibt)
    const retiringNow = Boolean(
      (p.retiringAtSeasonEnd || p.age >= 38) &&
        nextClubId &&
        clubs[nextClubId] &&
        clubs[nextClubId].rosterIds.length > 15
    );
    if (retiringNow && nextClubId) {
      clubs[nextClubId] = {
        ...clubs[nextClubId],
        rosterIds: clubs[nextClubId].rosterIds.filter((id) => id !== pid),
      };
      nextClubId = null;
      nextTransferListed = false;
      summaryLines.push(`Karriereende: ${p.firstName} ${p.lastName} (${p.age} J.)`);
    }

    // Auslaufende Verträge fortschreiben (ohne laufenden Bosman-Vorvertrag)
    if (!retiringNow && nextClubId && clubs[nextClubId] && !p.preContract && nextContractUntil <= nextSeasonStart) {
      const club = clubs[nextClubId];
      const isUser = nextClubId === userClubId;
      const gkCount = club.rosterIds.filter((id) => players[id]?.primaryPosition === 'TW').length;
      const mustKeepForBalance =
        club.rosterIds.length <= (isUser ? 16 : 19) ||
        (p.primaryPosition === 'TW' && gkCount <= 2);
      if (!isUser || mustKeepForBalance) {
        nextContractUntil = nextSeasonStart + (isUser ? 1 : 1 + (p.age <= 26 ? 1 : 0));
      } else {
        clubs[nextClubId] = {
          ...club,
          rosterIds: club.rosterIds.filter((id) => id !== pid),
        };
        nextClubId = null;
        nextTransferListed = true;
        summaryLines.push(`Vertrag ausgelaufen: ${p.firstName} ${p.lastName}`);
      }
    }

    // Saison-Entwicklung / Altersabbau (moderate Dynamik)
    const nextAge = p.age + 1;
    let deltaOvr = 0;
    if (nextAge <= 22 && p.attributes.overall < p.potential) {
      deltaOvr = Math.min(2, p.potential - p.attributes.overall);
    } else if (nextAge <= 24 && p.attributes.overall < p.potential) {
      deltaOvr = 1;
    } else if (nextAge >= 35) {
      deltaOvr = -2;
    } else if (nextAge >= 32) {
      deltaOvr = -1;
    }
    const nextAttrs =
      deltaOvr !== 0
        ? {
            overall: clampAttr(p.attributes.overall + deltaOvr, 42, 92),
            pace: clampAttr(p.attributes.pace + (deltaOvr < 0 ? deltaOvr : deltaOvr)),
            shooting: clampAttr(p.attributes.shooting + deltaOvr),
            passing: clampAttr(p.attributes.passing + (deltaOvr < 0 ? 0 : deltaOvr)),
            dribbling: clampAttr(p.attributes.dribbling + deltaOvr),
            defending: clampAttr(p.attributes.defending + deltaOvr),
            physical: clampAttr(p.attributes.physical + deltaOvr),
          }
        : p.attributes;

    players[pid] = {
      ...p,
      clubId: nextClubId,
      attributes: nextAttrs,
      salary: nextSalary,
      contractUntil: nextContractUntil,
      releaseClause: nextClause,
      transferListed: nextTransferListed,
      loanedFromClubId: loanedFrom,
      loanReturnDate: loanReturn,
      loanFee: loanedFrom ? p.loanFee : undefined,
      loanBuyOption: loanedFrom ? p.loanBuyOption : undefined,
      loanRecallAllowed: loanedFrom ? p.loanRecallAllowed : undefined,
      age: nextAge,
      retiringAtSeasonEnd: retiringNow ? true : nextAge >= 36,
      consecutiveBenchMatches: 0,
      consecutiveTribuneMatches: 0,
      contractFrozen: false,
      freshness: 92,
      form: 68,
      matchRust: 10,
      injuryDaysRemaining: 0,
      suspensionMatches: 0,
      seasonStats: {
        appearances: 0,
        goals: 0,
        assists: 0,
        cleanSheets: 0,
        yellowCards: 0,
        yellowRedCards: 0,
        redCards: 0,
        minutesPlayed: 0,
      },
    };
  }

  // Execute Bosman pre-contracts for next season
  for (const pid of Object.keys(players)) {
    const p = players[pid];
    if (!p?.preContract) continue;
    const targetId = p.preContract.targetClubId;
    const targetClub = clubs[targetId];
    if (!targetClub) continue;
    if (p.clubId && clubs[p.clubId]) {
      clubs[p.clubId] = {
        ...clubs[p.clubId],
        rosterIds: clubs[p.clubId].rosterIds.filter((id) => id !== pid),
      };
    }
    clubs[targetId] = {
      ...targetClub,
      rosterIds: [...targetClub.rosterIds, pid],
    };
    players[pid] = {
      ...p,
      clubId: targetId,
      salary: p.preContract.salaryYearly,
      contractUntil: nextSeasonStart + p.preContract.contractYears,
      preContract: undefined,
      transferListed: false,
      loanListed: false,
    };
    summaryLines.push(`Bosman-Wechsel: ${p.firstName} ${p.lastName} -> ${targetClub.shortName}`);
  }

  // Ensure every club keeps >= 18 players & >= 2 goalkeepers after retirements/expirations
  let synthIdx = 1;
  for (const cid of Object.keys(clubs)) {
    let c = clubs[cid];
    const currentGks = c.rosterIds.filter((id) => players[id]?.primaryPosition === 'TW').length;
    const neededGks = Math.max(0, 2 - currentGks);
    const addSynth = (pos: Player['primaryPosition']) => {
      const id = `p-s${nextSeasonStart}-${cid}-${synthIdx++}`;
      const ovr = c.tier === 1 ? 70 : c.tier === 2 ? 64 : c.tier === 3 ? 58 : 52;
      players[id] = {
        id,
        firstName: 'Nachwuchs',
        lastName: `Talent ${synthIdx}`,
        age: 19,
        nationalityCode: c.countryCode,
        clubId: c.id,
        primaryPosition: pos,
        positions: [pos],
        attributes: {
          overall: ovr,
          pace: pos === 'TW' ? ovr - 18 : ovr,
          shooting: pos === 'TW' ? ovr - 28 : ovr - 4,
          passing: ovr - 3,
          dribbling: pos === 'TW' ? ovr - 18 : ovr - 2,
          defending: pos === 'TW' || pos === 'IV' ? ovr + 2 : ovr - 12,
          physical: ovr,
        },
        potential: ovr + 8,
        isWonderkid: false,
        marketValue: c.tier === 1 ? 900000 : c.tier === 2 ? 250000 : c.tier === 3 ? 110000 : 45000,
        salary: c.tier === 1 ? 300000 : c.tier === 2 ? 120000 : c.tier === 3 ? 60000 : 28000,
        contractUntil: nextSeasonStart + 2,
        form: 68,
        freshness: 94,
        morale: 74,
        matchRust: 8,
        personality: 'Profi',
        injuryDaysRemaining: 0,
        suspensionMatches: 0,
        seasonStats: {
          appearances: 0,
          goals: 0,
          assists: 0,
          cleanSheets: 0,
          yellowCards: 0,
          yellowRedCards: 0,
          redCards: 0,
          minutesPlayed: 0,
        },
        scoutingByClub: {},
      };
      c = { ...c, rosterIds: [...c.rosterIds, id] };
    };
    for (let g = 0; g < neededGks; g++) addSynth('TW');
    const fillPos: Player['primaryPosition'][] = ['IV', 'ZM', 'LV', 'ST'];
    let k = 0;
    while (c.rosterIds.length < 18) {
      addSynth(fillPos[k % fillPos.length]);
      k++;
    }
    const reserveIds = cid === userClubId ? new Set(state.reserveTeam?.playerIds ?? []) : new Set<string>();
    const eligibleForLineup = {
      ...c,
      rosterIds: c.rosterIds.filter((id) => !reserveIds.has(id)),
    };
    clubs[cid] = {
      ...c,
      tactics: autoPickLineup(eligibleForLineup, players, c.tactics.formation),
    };
  }

  // Staff-Verträge fortschreiben
  const staff = { ...state.staff };
  for (const sid of Object.keys(staff)) {
    const s = staff[sid];
    if (!s || !s.clubId) continue;
    if (s.contractUntil <= nextSeasonStart) {
      staff[sid] = {
        ...s,
        contractUntil: nextSeasonStart + (s.clubId === userClubId ? 1 : 2),
      };
    }
  }

  // Increment Ewige Tabelle seasons & titles
  const nextAllTime = (state.allTimeTable ?? []).map((row) => {
    const isBl1Champ = freshLeagues['de-bl1']?.table[0]?.clubId === row.clubId;
    return {
      ...row,
      seasons: row.seasons + 1,
      titles: row.titles + (isBl1Champ ? 1 : 0),
    };
  });

  // Fresh Youth Academy Intake (with chance of Goldene Generation)
  const userClubNow = manager.currentClubId ? clubs[manager.currentClubId] : null;
  const youthStaffSkill = userClubNow
    ? Math.max(
        50,
        ...userClubNow.staffIds
          .map((id) => staff[id])
          .filter((s) => s && (s.role === 'Jugendleiter' || s.role === 'Jugendscout'))
          .map((s) => s.attributes?.jugend ?? s.skill)
      )
    : 52;
  const isGolden = ((nextSeasonStart * 31 + (userClubNow?.reputation ?? 40)) % 10) === 0;
  const nextYouth = userClubNow
    ? {
        ...state.youthAcademy,
        isGoldenGeneration: isGolden,
        goldenGenSeason: isGolden ? seasonLabel : undefined,
        u17Rank: 6,
        u19Rank: 6,
        youthCupStage: 'Gruppenphase',
        prospects: generateYouthProspectsForSeason(
          userClubNow,
          nextSeasonStart,
          youthStaffSkill,
          state.youthAcademy.scoutingFocus,
          isGolden
        ),
      }
    : state.youthAcademy;

  const userStartDate = userClubNow
    ? leagues[userClubNow.leagueId]?.fixtures.find((f) => f.matchday === 1)?.date
    : undefined;
  const newSeasonStartDate = userStartDate ?? `${nextSeasonStart}-08-22`;
  const userPromoted = Boolean(userClubNow && userPrevTier !== undefined && userClubNow.tier < userPrevTier);
  const userRelegated = Boolean(userClubNow && userPrevTier !== undefined && userClubNow.tier > userPrevTier);

  // Gestufte Saisonziele auswerten & Prämien auszahlen
  let nextSponsors = state.sponsors;
  const activeInv = state.finances.activeInvestor;
  const expiredInvestor = Boolean(
    activeInv?.expiresAtSeasonStartYear && nextSeasonStart >= activeInv.expiresAtSeasonStartYear
  );
  if (expiredInvestor && activeInv) {
    summaryLines.push(`Investor-Vertrag ausgelaufen: ${activeInv.name}`);
  }
  let nextFinances = {
    ...state.finances,
    activeInvestor: expiredInvestor ? null : activeInv,
    availableInvestors: userClubNow
      ? generateInvestorOffers(userClubNow, nextSeasonStart)
      : state.finances.availableInvestors,
    pointsDeductedThisSeason: 0,
    taxLedger: userClubNow ? createInitialTaxLedger(userClubNow) : state.finances.taxLedger,
  };
  let nextBoard = board;
  const seasonEndLogs = [...extraLogs];

  if (userClubNow && manager.currentClubId) {
    const activeUserClubId = manager.currentClubId;
    const evalObj = evaluateTieredObjectivesProgress(stateWithFreshTables, true);
    if (evalObj) {
      let bonusCash = 0;
      let bonusConf = 0;
      let bonusRep = 0;
      for (const item of [evalObj.pflicht, evalObj.wunsch, evalObj.bonus]) {
        if (item.status === 'ERREICHT') {
          bonusCash += item.rewardBudget;
          bonusConf += item.rewardConfidence;
          bonusRep += item.rewardReputation;
          summaryLines.push(`Ziel erreicht (${item.tier}): ${item.label} (+${item.rewardBudget.toLocaleString('de-DE')} €)`);
        }
      }
      if (bonusCash > 0) {
        clubs[activeUserClubId] = {
          ...clubs[activeUserClubId],
          transferBudget: clubs[activeUserClubId].transferBudget + bonusCash,
        };
      }
      nextBoard = {
        ...nextBoard,
        confidence: Math.max(10, Math.min(100, nextBoard.confidence + bonusConf - (evalObj.pflicht.status === 'VERFEHLT' ? 12 : 0))),
      };
      manager = {
        ...manager,
        reputation: Math.max(0, Math.min(100, manager.reputation + bonusRep)),
      };
      if (evalObj.pflicht.status === 'VERFEHLT') {
        const missedRes = triggerSponsorExitClauses(
          { ...state, clubs, sponsors: nextSponsors, logbook: seasonEndLogs },
          'ZIEL_VERFEHLT'
        );
        nextSponsors = missedRes.state.sponsors;
        if (missedRes.terminatedNames.length > 0) {
          summaryLines.push(`Sponsor-Klausel ausgelöst: ${missedRes.terminatedNames.join(', ')}`);
        }
      }
    }

    if (userRelegated) {
      const relExit = triggerSponsorExitClauses(
        { ...state, clubs, sponsors: nextSponsors, logbook: seasonEndLogs },
        'ABSTIEG'
      );
      nextSponsors = relExit.state.sponsors;
      if (relExit.terminatedNames.length > 0) {
        summaryLines.push(`Abstiegsklausel Sponsor: ${relExit.terminatedNames.join(', ')}`);
      }
    }

    // Auslaufende Sponsorenverträge entfernen & neue reputationsgestaffelte Angebote erstellen
    const activeMain =
      nextSponsors.mainSponsor && nextSponsors.mainSponsor.contractUntilSeason > nextSeasonStart
        ? nextSponsors.mainSponsor
        : null;
    const activeCos = (nextSponsors.coSponsors ?? []).filter((c) => c.contractUntilSeason > nextSeasonStart);
    nextSponsors = {
      ...nextSponsors,
      mainSponsor: activeMain,
      shirt: activeMain,
      coSponsors: activeCos,
      stadium: activeCos.find((c) => c.category === 'STADION') ?? null,
      kit: activeCos.find((c) => c.category === 'AUSRUESTER') ?? null,
      availableOffers: generateSponsorOffers(clubs[activeUserClubId], nextSeasonStart, trophies.length),
    };

    nextBoard = {
      ...nextBoard,
      tieredObjectives: buildTieredSeasonObjectives(
        clubs[activeUserClubId],
        leagues[clubs[activeUserClubId].leagueId],
        nextSeasonStart,
        nextBoard.seasonObjective
      ),
    };
  }

  const nextState: GameState = {
    ...state,
    seasonStartYear: nextSeasonStart,
    currentMatchday: 1,
    currentDate: newSeasonStartDate,
    manager,
    board: nextBoard,
    leagues,
    clubs,
    players,
    staff,
    trophies,
    sponsors: nextSponsors,
    allTimeTable: nextAllTime,
    lastMatchContextForPk: null,
    activeLiveMatch: null,
    activePressConference: null,
    activeDisciplineCase: null,
    activeMediaEvent: null,
    uefaCoefficients: uefaRes.coefficients,
    seasonAwards,
    hallOfFame,
    seasonArchive: [archiveSnapshot, ...(state.seasonArchive ?? [])],
    youthAcademy: nextYouth,
    merchandising: state.merchandising
      ? {
          ...state.merchandising,
          totalRevenueSeason: 0,
          lastWeeklyRevenue: 0,
          items: state.merchandising.items.map((it) => ({ ...it, unitsSoldSeason: 0, revenueSeason: 0 })),
        }
      : undefined,
    attendance: state.attendance
      ? {
          ...state.attendance,
          totalTicketRevenueSeason: 0,
        }
      : undefined,
    partnerships: (state.partnerships ?? []).map((pt) => ({ ...pt, loanedPlayerIds: [] })),
    finances: nextFinances,
    updatedAt: new Date().toISOString(),
    logbook: [
      ...seasonEndLogs,
      {
        id: `log-season-${nextSeasonStart}`,
        date: newSeasonStartDate,
        season: seasonLabel,
        category: 'KARRIERE',
        title: `Saisonwechsel ${seasonLabel}`,
        description: summaryLines.join(' | '),
      },
      ...state.logbook,
    ],
  };

  nextState.finances = {
    ...nextState.finances,
    licensingAudit: evaluateLicensingAudit(nextState),
  };

  return {
    nextState,
    summaryLines,
    previousStandingsByLeague,
    userPreviousLeagueId: userPrevLeagueId,
    userFinalRank,
    userPromoted,
    userRelegated,
  };
}

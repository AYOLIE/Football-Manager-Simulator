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
  guaranteedClubId?: string
): { participants: string[]; amateurPot: string[]; proPot: string[] } {
  const chosen = new Set<string>();
  const addSafe = (id: string) => {
    const club = clubs[id];
    if (!club) return;
    if (rule.disallowReserveTeams && isReserveClubName(club.name)) return;
    chosen.add(id);
  };

  const bl1Ranked = rankLeagueClubs(leagues['de-bl1'], clubs);
  const bl2Ranked = rankLeagueClubs(leagues['de-bl2'], clubs);
  const l3Ranked = rankLeagueClubs(leagues['de-l3'], clubs);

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
    const ranked = rankLeagueClubs(leagues[leagueId], clubs).filter(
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
    ...rlGroups.flatMap(({ id }) => rankLeagueClubs(leagues[id], clubs)),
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
 * - 1. BL: 17-18 Abstieg, 16 Relegation vs. 2. BL 3.
 * - 2. BL: 1-2 Aufstieg, 3 Relegation; 16 Relegation vs. 3. Liga 3., 17-18 Abstieg
 * - 3. Liga: 1-2 Aufstieg, 3 Relegation; 17-20 Abstieg
 * - 5 Regionalligen: 3 Direktaufsteiger + Playoff-Sieger (Nord vs Nordost) -> 4 Aufsteiger in 3. Liga
 * Keine U23-Reserve-Teams erlaubt!
 */
export function resolveSeasonPromotionAndRelegation(state: GameState): {
  nextState: GameState;
  summaryLines: string[];
} {
  const prevSeasonLabel = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  // Snapshot MUSS vor dem Tabellen-, Kader- und Statistik-Reset erstellt werden!
  const archiveSnapshot = buildSeasonArchiveSnapshot(state, prevSeasonLabel);

  const summaryLines: string[] = [];
  const leagues = { ...state.leagues };
  const clubs = { ...state.clubs };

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
  const l3Down = l3Table.slice(16, 20).map((r) => r.clubId);

  // Simple rating-based relegation playoff resolution
  const winPlayoff = (aId: string, bId: string) => {
    const aRep = clubs[aId]?.reputation ?? 50;
    const bRep = clubs[bId]?.reputation ?? 50;
    return aRep >= bRep ? { winner: aId, loser: bId } : { winner: bId, loser: aId };
  };

  const p12 = winPlayoff(bl1Playoff, bl2Playoff);
  const p23 = winPlayoff(bl2RelPlayoff, l3Playoff);

  // Regionalliga champions -> 4 spots into 3. Liga (West, Südwest, Bayern direct + Nord vs Nordost playoff)
  const rlWestChamp = leagues['de-rl-west'].table[0].clubId;
  const rlSuedChamp = leagues['de-rl-suedwest'].table[0].clubId;
  const rlBayernChamp = leagues['de-rl-bayern'].table[0].clubId;
  const rlNordChamp = leagues['de-rl-nord'].table[0].clubId;
  const rlNordostChamp = leagues['de-rl-nordost'].table[0].clubId;
  const rlPlayoff = winPlayoff(rlNordChamp, rlNordostChamp);
  const rlPromoted = [rlWestChamp, rlSuedChamp, rlBayernChamp, rlPlayoff.winner];

  summaryLines.push(`Meister 1. Bundesliga: ${clubs[bl1Table[0].clubId]?.name}`);
  summaryLines.push(`Aufsteiger in 1. Bundesliga: ${bl2Up.map((id) => clubs[id]?.name).join(', ')}${p12.winner === bl2Playoff ? `, ${clubs[bl2Playoff]?.name} (Relegation)` : ''}`);
  summaryLines.push(`Absteiger aus 1. Bundesliga: ${bl1Down.map((id) => clubs[id]?.name).join(', ')}${p12.loser === bl1Playoff ? `, ${clubs[bl1Playoff]?.name} (Relegation)` : ''}`);
  summaryLines.push(`Aufsteiger in 2. Bundesliga: ${l3Up.map((id) => clubs[id]?.name).join(', ')}${p23.winner === l3Playoff ? `, ${clubs[l3Playoff]?.name} (Relegation)` : ''}`);
  summaryLines.push(`Aufsteiger in 3. Liga: ${rlPromoted.map((id) => clubs[id]?.name).join(', ')} (Playoff-Sieger: ${clubs[rlPlayoff.winner]?.name} gg. ${clubs[rlPlayoff.loser]?.name})`);
  summaryLines.push(`Absteiger aus 3. Liga: ${l3Down.map((id) => clubs[id]?.name).join(', ')}`);

  // Swap club IDs in leagues
  const swapSet = (list: string[], removeIds: string[], addIds: string[]) => [
    ...list.filter((id) => !removeIds.includes(id)),
    ...addIds,
  ];

  const newBl1Ids = swapSet(leagues['de-bl1'].clubIds, [...bl1Down, p12.loser === bl1Playoff ? bl1Playoff : ''], [...bl2Up, p12.winner === bl2Playoff ? bl2Playoff : ''].filter(Boolean));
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

  // Assign downgraded 3. Liga clubs to RL leagues that lost a team
  const rlGroups = ['de-rl-west', 'de-rl-suedwest', 'de-rl-bayern', rlPlayoff.winner === rlNordChamp ? 'de-rl-nord' : 'de-rl-nordost'];
  rlGroups.forEach((rlId, idx) => {
    const promoted = rlPromoted[idx];
    const relegated = l3Down[idx];
    if (promoted && relegated) {
      leagues[rlId] = {
        ...leagues[rlId],
        clubIds: swapSet(leagues[rlId].clubIds, [promoted], [relegated]),
      };
      clubs[relegated] = { ...clubs[relegated], leagueId: rlId, tier: 4, isSelectableStart: true };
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

  const nextSeasonStart = state.seasonStartYear + 1;
  const seasonLabel = `${nextSeasonStart}/${String((nextSeasonStart + 1) % 100).padStart(2, '0')}`;

  // Check if user's club won its league championship before resetting tables
  const trophies = [...(state.trophies ?? [])];
  let manager = state.manager;
  const extraLogs = [];
  if (manager.currentClubId) {
    const userClub = clubs[manager.currentClubId];
    const userLeague = userClub ? state.leagues[userClub.leagueId] : undefined;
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
  }

  // Season Awards & Hall of Fame (vor Tabellen-Reset)
  const { award, hallEntry } = buildSeasonAwards(state, prevSeasonLabel);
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

  // Age players by 1, evaluate relegation clauses, return loans, handle retirements & reset season stats
  const relegatedClubIds = new Set<string>([
    ...bl1Down,
    ...bl2Down,
    ...l3Down,
    ...(p12.loser === bl1Playoff ? [bl1Playoff] : []),
    ...(p23.loser === bl2RelPlayoff ? [bl2RelPlayoff] : []),
  ]);
  const players = { ...state.players };
  for (const pid of Object.keys(players)) {
    const p = players[pid];
    let nextClubId = p.clubId;
    let loanedFrom = p.loanedFromClubId;
    let loanReturn = p.loanReturnDate;
    let nextSalary = p.salary;
    let nextClause = p.releaseClause;
    let nextTransferListed = p.transferListed;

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
      // Return player to parent club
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
    const retiringNow = Boolean((p.retiringAtSeasonEnd || p.age >= 38) && nextClubId && clubs[nextClubId] && clubs[nextClubId].rosterIds.length > 15);
    if (retiringNow && nextClubId) {
      clubs[nextClubId] = {
        ...clubs[nextClubId],
        rosterIds: clubs[nextClubId].rosterIds.filter((id) => id !== pid),
      };
      nextClubId = null;
      nextTransferListed = false;
      summaryLines.push(`Karriereende: ${p.firstName} ${p.lastName} (${p.age} J.)`);
    }

    players[pid] = {
      ...p,
      clubId: nextClubId,
      salary: nextSalary,
      releaseClause: nextClause,
      transferListed: nextTransferListed,
      loanedFromClubId: loanedFrom,
      loanReturnDate: loanReturn,
      loanFee: loanedFrom ? p.loanFee : undefined,
      loanBuyOption: loanedFrom ? p.loanBuyOption : undefined,
      loanRecallAllowed: loanedFrom ? p.loanRecallAllowed : undefined,
      age: p.age + 1,
      retiringAtSeasonEnd: retiringNow ? true : p.age + 1 >= 36,
      consecutiveBenchMatches: 0,
      consecutiveTribuneMatches: 0,
      contractFrozen: false,
      freshness: 92,
      matchRust: 10,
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

  // Increment Ewige Tabelle seasons & titles
  const nextAllTime = (state.allTimeTable ?? []).map((row) => {
    const isBl1Champ = leagues['de-bl1']?.table[0]?.clubId === row.clubId;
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
          .map((id) => state.staff[id])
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

  const nextState: GameState = {
    ...state,
    seasonStartYear: nextSeasonStart,
    currentMatchday: 1,
    currentDate: newSeasonStartDate,
    manager,
    leagues,
    clubs,
    players,
    trophies,
    allTimeTable: nextAllTime,
    lastMatchContextForPk: null,
    uefaCoefficients: uefaRes.coefficients,
    seasonAwards,
    hallOfFame,
    seasonArchive: [archiveSnapshot, ...(state.seasonArchive ?? [])],
    youthAcademy: nextYouth,
    partnerships: (state.partnerships ?? []).map((pt) => ({ ...pt, loanedPlayerIds: [] })),
    finances: { ...state.finances, pointsDeductedThisSeason: 0 },
    updatedAt: new Date().toISOString(),
    logbook: [
      ...extraLogs,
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

  return { nextState, summaryLines };
}

import type {
  AttributeKey,
  AttributeRange,
  Club,
  Fixture,
  GameState,
  League,
  LeagueStandingRow,
  Player,
  PlayerAttributes,
  PlayerPosition,
  PromotionRelegationRule,
  RegionalligaGroup,
  SeasonObjective,
  StaffMember,
  StaffRole,
  Tournament,
  TournamentRound,
  WeeklyTrainingPlan,
} from '../types';
import { ALL_STAFF_ROLES } from '../types';
import { COUNTRIES_LIST, COUNTRIES_MAP } from './countries';
import { FIRST_NAMES, LAST_NAMES } from './names';
import { ALL_CLUB_SEEDS, LEAGUE_SEEDS, type ClubSeed } from './clubsSeed';
import { autoPickLineup, createInitialFormationFamiliarity } from '../engine/tactics';
import { computeMatchdayDate } from '../engine/competition';
import { buildAllSeasonTournaments } from '../engine/tournaments';
import { buildTimetableFromPlan, ensureThreeSlotDay } from '../engine/training';
import { createInitialReserveTeam, createInitialYouthAcademy } from '../engine/youthAndReserve';
import {
  buildTieredSeasonObjectives,
  computeInitialFanBase,
  createDefaultJerseyDesign,
  createInitialAttendanceState,
  createInitialFinances,
  createInitialGovernanceState,
  createInitialMerchandising,
  createInitialSponsors,
  createInitialTaxLedger,
  evaluateLicensingAudit,
} from '../engine/financeAndSponsors';
import { computeDressingRoom } from '../engine/dressingRoomAndMedia';
import {
  createInitialAllTimeTable,
  createInitialClubRecords,
  createInitialRivalries,
  createInitialUefaCoefficients,
} from '../engine/historyCoefficientsAwards';
import { computeRoleSpecificAttributes } from '../engine/staffEngine';
import { createInitialScoutingNetwork } from '../engine/scouting';
import { createInitialPreseasonEvents } from '../engine/phase6DepthAndHistory';
import { createDefaultWishlistProfile, createInitialInbox } from '../engine/inboxEngine';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle<T>(rng: () => number, arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface RegionalligaClubPreview {
  id: string;
  name: string;
  shortName: string;
  city: string;
  leagueId: string;
  regionalligaGroup: RegionalligaGroup;
  primaryColor: string;
  secondaryColor: string;
  stadiumName: string;
  stadiumCapacity: number;
  reputation: number;
  estimatedAvgOvr: number;
  estimatedTransferBudget: number;
  estimatedSalaryBudget: number;
  objective: SeasonObjective;
}

export function computeInitialClubBudgets(
  reputation: number,
  tier: number,
  isGerman: boolean,
  yearlyWageSum: number
): { rawTransferBudget: number; transferBudget: number; salaryBudgetYearly: number } {
  const rawTransferBudget = isGerman
    ? tier === 1
      ? Math.round(Math.max(0, (reputation - 60) * 1200000))
      : tier === 2
        ? Math.round(Math.max(0, (reputation - 52) * 260000))
        : tier === 3
          ? Math.round(Math.max(0, (reputation - 46) * 55000))
          : Math.round(Math.max(0, (reputation - 35) * 18000))
    : Math.round(Math.max(0, (reputation - 60) * 1800000));

  const transferBudget = Math.max(50000, Math.round(rawTransferBudget / 10000) * 10000);
  const salaryBudgetYearly = Math.max(250000, Math.round((Math.max(0, yearlyWageSum) * 1.18) / 10000) * 10000);

  return { rawTransferBudget, transferBudget, salaryBudgetYearly };
}

export function validateSquadBalance(
  club: Club,
  playersMap: Record<string, Player>
): { ok: boolean; goalkeepers: number; defenders: number; midfielders: number; forwards: number } {
  let goalkeepers = 0;
  let defenders = 0;
  let midfielders = 0;
  let forwards = 0;
  for (const pid of club.rosterIds) {
    const pos = playersMap[pid]?.primaryPosition;
    if (!pos) continue;
    if (pos === 'TW') goalkeepers++;
    else if (pos === 'LV' || pos === 'IV' || pos === 'RV') defenders++;
    else if (pos === 'ZDM' || pos === 'ZM' || pos === 'ZOM' || pos === 'LM' || pos === 'RM') midfielders++;
    else forwards++;
  }
  return {
    ok: goalkeepers >= 2 && defenders >= 6 && midfielders >= 6 && forwards >= 3,
    goalkeepers,
    defenders,
    midfielders,
    forwards,
  };
}

export function getRegionalligaStartClubsPreview(): Record<RegionalligaGroup, RegionalligaClubPreview[]> {
  const grouped: Record<RegionalligaGroup, RegionalligaClubPreview[]> = {
    Nord: [],
    Nordost: [],
    West: [],
    Südwest: [],
    Bayern: [],
  };
  for (const seed of ALL_CLUB_SEEDS) {
    if (seed.tier === 4 && seed.regionalligaGroup) {
      const objective: SeasonObjective =
        seed.reputation >= 48
          ? 'Aufstieg'
          : seed.reputation >= 45
            ? 'Oberes Drittel'
            : seed.reputation >= 42
              ? 'Gesichertes Mittelfeld'
              : 'Klassenerhalt';
      grouped[seed.regionalligaGroup].push({
        id: seed.id,
        name: seed.name,
        shortName: seed.shortName,
        city: seed.city,
        leagueId: seed.leagueId,
        regionalligaGroup: seed.regionalligaGroup,
        primaryColor: seed.primaryColor,
        secondaryColor: seed.secondaryColor,
        stadiumName: seed.stadiumName,
        stadiumCapacity: seed.stadiumCapacity,
        reputation: seed.reputation,
        estimatedAvgOvr: clamp(seed.reputation + 12, 51, 63),
        estimatedTransferBudget: Math.max(0, Math.round(Math.max(0, (seed.reputation - 35) * 18000))),
        estimatedSalaryBudget: Math.max(0, Math.round(Math.max(0, (seed.reputation - 30) * 62000))),
        objective,
      });
    }
  }
  return grouped;
}

const DEFAULT_TRAINING_PLAN: WeeklyTrainingPlan = {
  Mo: 'Passen',
  Di: 'Pressing',
  Mi: 'Schuss',
  Do: 'Passen',
  Fr: 'Frei',
};

export function deriveDeterministicPersonality(
  seedKey: string
): 'Loyal' | 'Söldner' | 'Hitzkopf' | 'Profi' | 'Rampensau' {
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const pool: readonly ('Loyal' | 'Söldner' | 'Hitzkopf' | 'Profi' | 'Rampensau')[] = [
    'Loyal',
    'Profi',
    'Söldner',
    'Profi',
    'Hitzkopf',
    'Loyal',
    'Rampensau',
  ];
  return pool[(h >>> 0) % pool.length];
}

const ROLE_SPECIALTIES: Record<StaffRole, readonly string[]> = {
  Trainer: ['Gegenpressing', 'Ballbesitz', 'Standard-Experte', 'Umschaltspiel', 'Defensiv-Stabilität'],
  Athletiktrainer: ['Sprint-Explosivität', 'Grundlagen-Ausdauer', 'Belastungssteuerung', 'Core & Stabilität'],
  Physio: ['Muskel-Prävention', 'Reha-Spezialist', 'Lymphdrainage', 'Schnelle Regeneration'],
  Teamarzt: ['Sportorthopädie', 'Knie- & Bandexperte', 'Diagnostik', 'Langzeit-Reha'],
  Scout: ['Deutschland-Kenner', 'Europa-Netzwerk', 'Südamerika-Experte', 'Afrika- & Asien-Scouting'],
  Sportdirektor: ['Harter Verhandler', 'Ablösefreie Deals', 'Kaderplanung', 'Leihgeschäft-Profi'],
  Jugendleiter: ['NLZ-Aufbau', 'Talentbindung', 'Schulkooperation', 'Förderkonzepte'],
  Jugendcoach: ['Technik-Ausbildung', 'Taktik-Grundlagen', 'U19-Entwicklung', 'Torwart-Nachwuchs'],
  Jugendscout: ['Regional-Auge', 'Wunderkind-Instinkt', 'U17-Turniere', 'Internationaler Nachwuchs'],
};

const GERMAN_SQUAD_TEMPLATE: readonly PlayerPosition[] = [
  'TW', 'TW',
  'LV', 'LV', 'IV', 'IV', 'IV', 'IV', 'RV', 'RV',
  'ZDM', 'ZDM', 'ZM', 'ZM', 'ZOM', 'ZOM', 'LM', 'RM',
  'LF', 'RF', 'ST', 'ST',
]; // 22: 2 TW, 8 DEF, 8 MID, 4 ATT

const FOREIGN_SQUAD_TEMPLATE: readonly PlayerPosition[] = [
  'TW', 'TW',
  'LV', 'LV', 'IV', 'IV', 'IV', 'RV', 'RV',
  'ZDM', 'ZDM', 'ZM', 'ZM', 'ZOM', 'LM', 'RM',
  'LF', 'RF', 'ST', 'ST',
]; // 20: 2 TW, 7 DEF, 7 MID, 4 ATT

function getSecondaryPositions(primary: PlayerPosition): PlayerPosition[] {
  const map: Record<PlayerPosition, PlayerPosition[]> = {
    TW: ['TW'],
    LV: ['LV', 'LM'],
    IV: ['IV', 'ZDM'],
    RV: ['RV', 'RM'],
    ZDM: ['ZDM', 'ZM'],
    ZM: ['ZM', 'ZDM', 'ZOM'],
    ZOM: ['ZOM', 'ZM', 'LF', 'RF'],
    LM: ['LM', 'LF', 'LV'],
    RM: ['RM', 'RF', 'RV'],
    LF: ['LF', 'LM', 'ST'],
    RF: ['RF', 'RM', 'ST'],
    ST: ['ST', 'LF', 'RF'],
  };
  return map[primary];
}

function generateAttributes(rng: () => number, position: PlayerPosition, overall: number): PlayerAttributes {
  const n = (spread = 7) => (rng() - 0.5) * 2 * spread;
  if (position === 'TW') {
    return {
      overall,
      pace: clamp(overall - 24 + n(6), 30, 80),
      shooting: clamp(overall - 36 + n(5), 20, 65),
      passing: clamp(overall - 10 + n(7), 35, 90),
      dribbling: clamp(overall - 22 + n(6), 25, 78),
      defending: clamp(overall + 2 + n(5), 40, 96),
      physical: clamp(overall - 3 + n(5), 45, 95),
    };
  }
  const base: Record<Exclude<PlayerPosition, 'TW'>, [number, number, number, number, number, number]> = {
    // [pace, shooting, passing, dribbling, defending, physical]
    IV: [-8, -22, -6, -12, +4, +4],
    LV: [+5, -14, -2, -2, -2, 0],
    RV: [+5, -14, -2, -2, -2, 0],
    ZDM: [-5, -12, +1, -4, +2, +3],
    ZM: [-1, -4, +4, +2, -6, -2],
    ZOM: [+1, +1, +4, +5, -22, -8],
    LM: [+6, -3, +1, +4, -18, -6],
    RM: [+6, -3, +1, +4, -18, -6],
    LF: [+7, +2, 0, +6, -26, -7],
    RF: [+7, +2, 0, +6, -26, -7],
    ST: [+2, +5, -8, +1, -28, +2],
  };
  const b = base[position];
  return {
    overall,
    pace: clamp(overall + b[0] + n(6), 32, 98),
    shooting: clamp(overall + b[1] + n(6), 25, 98),
    passing: clamp(overall + b[2] + n(6), 30, 98),
    dribbling: clamp(overall + b[3] + n(6), 30, 98),
    defending: clamp(overall + b[4] + n(6), 22, 96),
    physical: clamp(overall + b[5] + n(6), 35, 97),
  };
}

function buildInitialFogRanges(rng: () => number, attrs: PlayerAttributes): Record<AttributeKey, AttributeRange> {
  const keys: AttributeKey[] = ['overall', 'pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];
  const out = {} as Record<AttributeKey, AttributeRange>;
  for (const key of keys) {
    const val = attrs[key];
    const halfWidth = 6 + Math.floor(rng() * 4); // 6..9 -> e.g. 70-84
    const offset = Math.floor((rng() - 0.5) * 6);
    const min = clamp(val + offset - halfWidth, 20, 97);
    const max = clamp(Math.max(min + 6, val + offset + halfWidth), min + 4, 99);
    out[key] = [min, max];
  }
  return out;
}

function pickPlayerCountry(rng: () => number, clubCountry: string, tier: number): string {
  const r = rng();
  if (clubCountry === 'DE') {
    if (tier === 4) {
      if (r < 0.78) return 'DE';
      if (r < 0.87) return pick(rng, ['TR', 'PL', 'AT', 'HR', 'RS', 'NL']);
      return pick(rng, ['FR', 'IT', 'GH', 'CI', 'NG', 'JP', 'TH', 'BR', 'MA', 'SN']);
    }
    if (tier === 3) {
      if (r < 0.70) return 'DE';
      if (r < 0.84) return pick(rng, ['AT', 'CH', 'NL', 'PL', 'HR', 'TR', 'DK', 'FR']);
      return pick(rng, ['BR', 'CI', 'SN', 'JP', 'KR', 'TH', 'US', 'NG', 'MA', 'GH']);
    }
    if (r < 0.48) return 'DE';
    if (r < 0.75) return pick(rng, ['FR', 'AT', 'CH', 'NL', 'ES', 'PT', 'HR', 'DK', 'NO', 'SE', 'BE', 'PL', 'CZ', 'TR', 'EN', 'IT']);
    return pick(rng, ['BR', 'AR', 'UY', 'CO', 'CI', 'SN', 'NG', 'MA', 'GH', 'CM', 'JP', 'KR', 'TH', 'US', 'CA', 'EG']);
  }
  // Foreign league
  if (r < 0.46) return clubCountry;
  if (r < 0.76) return pick(rng, ['ES', 'FR', 'PT', 'BR', 'AR', 'NL', 'DE', 'IT', 'EN', 'BE', 'HR', 'DK', 'SE', 'NO']);
  return pick(rng, ['CI', 'SN', 'NG', 'MA', 'GH', 'CM', 'EG', 'JP', 'KR', 'TH', 'UY', 'CO', 'US', 'MX', 'AU']);
}

function estimateMarketValue(overall: number, age: number, potential: number): number {
  const base = Math.pow(Math.max(1, overall - 42), 3.15) * 42;
  const ageFactor = age <= 21 ? 1.45 : age <= 24 ? 1.25 : age <= 28 ? 1.0 : age <= 31 ? 0.65 : 0.35;
  const potBonus = Math.max(0, potential - overall) * 0.035 + 1;
  return Math.max(15000, Math.round((base * ageFactor * potBonus) / 5000) * 5000);
}

function estimateYearlySalary(overall: number, tier: number, clubCountry: string): number {
  const tierBase =
    clubCountry === 'DE'
      ? tier === 1
        ? 1800000
        : tier === 2
          ? 420000
          : tier === 3
            ? 145000
            : 46000
      : 2100000;
  const ovrMult = Math.max(0.45, Math.pow(overall / (tier === 4 ? 57 : tier === 3 ? 64 : tier === 2 ? 70 : 78), 2.8));
  return Math.max(18000, Math.round((tierBase * ovrMult) / 1000) * 1000);
}

function generateRoundRobinFixtures(
  rng: () => number,
  leagueId: string,
  clubIds: string[],
  seasonStartYear: number
): Fixture[] {
  const teams = shuffle(rng, [...clubIds]);
  if (teams.length % 2 === 1) teams.push('__BYE__');
  const n = teams.length;
  const roundsPerHalf = n - 1;
  const fixtures: Fixture[] = [];

  for (let round = 0; round < roundsPerHalf; round++) {
    const dateStr = computeMatchdayDate(seasonStartYear, round + 1, roundsPerHalf);
    for (let i = 0; i < n / 2; i++) {
      const home = teams[i];
      const away = teams[n - 1 - i];
      if (home === '__BYE__' || away === '__BYE__') continue;
      const flip = round % 2 === 1;
      fixtures.push({
        id: `${leagueId}-md${round + 1}-${i + 1}`,
        competitionId: leagueId,
        matchday: round + 1,
        date: dateStr,
        homeClubId: flip ? away : home,
        awayClubId: flip ? home : away,
        played: false,
        homeScore: null,
        awayScore: null,
      });
    }
    // Rotate except first element
    const last = teams.pop()!;
    teams.splice(1, 0, last);
  }

  // Rückrunde anhand der tatsächlichen Hinrunden-Anzahl & Winterpause
  const hinrundeCount = fixtures.length;
  for (let i = 0; i < hinrundeCount; i++) {
    const f = fixtures[i];
    const matchday = f.matchday + roundsPerHalf;
    fixtures.push({
      id: `${leagueId}-md${matchday}-${(i % (n / 2)) + 1}`,
      competitionId: leagueId,
      matchday,
      date: computeMatchdayDate(seasonStartYear, matchday, roundsPerHalf),
      homeClubId: f.awayClubId,
      awayClubId: f.homeClubId,
      played: false,
      homeScore: null,
      awayScore: null,
    });
  }

  return fixtures;
}

function buildPromotionRelegationRule(leagueId: string): PromotionRelegationRule {
  switch (leagueId) {
    case 'de-bl1':
      return {
        leagueId,
        directPromotionCount: 0,
        promotionPlayoffRanks: [],
        promotionTargetLeagueId: null,
        directRelegationCount: 2, // 17, 18
        relegationPlayoffRanks: [16], // Relegation vs 2. BL 3.
        relegationTargetLeagueIds: ['de-bl2'],
        disallowReserveTeams: true,
      };
    case 'de-bl2':
      return {
        leagueId,
        directPromotionCount: 2, // 1, 2
        promotionPlayoffRanks: [3], // Relegation vs 1. BL 16.
        promotionTargetLeagueId: 'de-bl1',
        directRelegationCount: 2, // 17, 18
        relegationPlayoffRanks: [16], // Relegation vs 3. Liga 3.
        relegationTargetLeagueIds: ['de-l3'],
        disallowReserveTeams: true,
      };
    case 'de-l3':
      return {
        leagueId,
        directPromotionCount: 2, // 1, 2
        promotionPlayoffRanks: [3], // Relegation vs 2. BL 16.
        promotionTargetLeagueId: 'de-bl2',
        directRelegationCount: 5, // 16-20 -> 1 Absteiger pro Regionalliga-Staffel
        relegationPlayoffRanks: [],
        relegationTargetLeagueIds: ['de-rl-nord', 'de-rl-nordost', 'de-rl-west', 'de-rl-suedwest', 'de-rl-bayern'],
        disallowReserveTeams: true,
      };
    case 'de-rl-nord':
    case 'de-rl-nordost':
    case 'de-rl-west':
    case 'de-rl-suedwest':
    case 'de-rl-bayern':
      return {
        leagueId,
        directPromotionCount: 1, // Jeder Regionalliga-Meister steigt direkt in die 3. Liga auf
        promotionPlayoffRanks: [],
        promotionTargetLeagueId: 'de-l3',
        directRelegationCount: 2,
        relegationPlayoffRanks: [],
        relegationTargetLeagueIds: [],
        disallowReserveTeams: true,
        regionalligaChampionMode: 'DIRECT',
      };
    default:
      return {
        leagueId,
        directPromotionCount: 0,
        promotionPlayoffRanks: [],
        promotionTargetLeagueId: null,
        directRelegationCount: 0,
        relegationPlayoffRanks: [],
        relegationTargetLeagueIds: [],
        disallowReserveTeams: true,
      };
  }
}

export interface GenerateWorldOptions {
  seed?: number;
  managerName: string;
  managerAge: number;
  managerNationality: string;
  startingClubId: string;
  saveName?: string;
  autosaveAfterMatchday?: boolean;
}

export function generateWorld(options: GenerateWorldOptions): GameState {
  const seed = options.seed ?? Date.now();
  const rng = mulberry32(seed);
  const seasonStartYear = 2026;
  const nowIso = new Date().toISOString();
  const saveId = `save_${Date.now()}_${Math.floor(rng() * 10000)}`;

  const clubs: Record<string, Club> = {};
  const players: Record<string, Player> = {};
  const staff: Record<string, StaffMember> = {};
  const freeAgentStaffIds: string[] = [];
  const leagues: Record<string, League> = {};

  let playerCounter = 1;
  let staffCounter = 1;

  const createStaff = (role: StaffRole, clubId: string | null, tier: number, countryCode: string): StaffMember => {
    const natCode = rng() < 0.85 ? countryCode : pick(rng, ['DE', 'AT', 'CH', 'NL', 'ES', 'IT', 'FR', 'PT', 'EN']);
    const culture = COUNTRIES_MAP[natCode]?.nameCulture ?? 'DE';
    const baseSkill = tier === 1 ? 76 : tier === 2 ? 66 : tier === 3 ? 58 : 48;
    const skill = clamp(baseSkill + (rng() - 0.5) * 20, 35, 95);
    const id = `staff-${staffCounter++}`;

    const bias = (t: number, j: number, f: number, k: number) => ({
      taktik: clamp(skill + t + (rng() - 0.5) * 12, 30, 97),
      jugend: clamp(skill + j + (rng() - 0.5) * 12, 30, 97),
      fitness: clamp(skill + f + (rng() - 0.5) * 12, 30, 97),
      kommunikation: clamp(skill + k + (rng() - 0.5) * 12, 30, 97),
    });

    const attributes =
      role === 'Trainer'
        ? bias(7, 0, 1, 3)
        : role === 'Athletiktrainer'
          ? bias(-4, -3, 9, -2)
          : role === 'Physio' || role === 'Teamarzt'
            ? bias(-8, -4, 10, 2)
            : role === 'Sportdirektor'
              ? bias(1, 0, -6, 9)
              : role === 'Scout'
                ? bias(4, 3, -5, 4)
                : role === 'Jugendleiter' || role === 'Jugendcoach' || role === 'Jugendscout'
                  ? bias(0, 9, -1, 3)
                  : bias(0, 0, 0, 0);

    return {
      id,
      firstName: pick(rng, FIRST_NAMES[culture]),
      lastName: pick(rng, LAST_NAMES[culture]),
      age: 32 + Math.floor(rng() * 28),
      nationalityCode: natCode,
      role,
      clubId,
      skill,
      tacticalOrMedicalSkill:
        role === 'Physio' || role === 'Teamarzt' || role === 'Athletiktrainer'
          ? attributes.fitness
          : role === 'Jugendleiter' || role === 'Jugendcoach' || role === 'Jugendscout'
            ? attributes.jugend
            : role === 'Sportdirektor'
              ? attributes.kommunikation
              : attributes.taktik,
      attributes,
      roleAttributes: computeRoleSpecificAttributes(role, attributes, skill),
      salary:
        Math.round(
          ((tier === 1 ? 360000 : tier === 2 ? 115000 : tier === 3 ? 54000 : 26000) *
            (role === 'Trainer'
              ? 1.5
              : role === 'Sportdirektor'
                ? 1.35
                : role === 'Athletiktrainer'
                  ? 0.9
                  : role === 'Teamarzt'
                    ? 0.95
                    : 0.78) *
            (skill / 60)) /
            1000
        ) * 1000,
      qualificationLabel:
        skill >= 78
          ? role === 'Trainer'
            ? 'Pro-Lizenz'
            : role === 'Teamarzt' || role === 'Physio'
              ? 'Facharzt / DOSB'
              : 'Elite-Diplom'
          : skill >= 64
            ? role === 'Trainer'
              ? 'A-Lizenz'
              : 'Verbands-Zertifikat'
            : skill >= 52
              ? role === 'Trainer'
                ? 'B-Lizenz'
                : 'Regionale Lizenz'
              : 'Basis-Ausbildung',
      experienceYears: Math.max(2, Math.min(28, Math.round((skill - 32) * 0.4 + rng() * 6))),
      minClubReputation: skill >= 80 ? 70 : skill >= 68 ? 55 : skill >= 58 ? 42 : 0,
      contractUntil: seasonStartYear + 1 + Math.floor(rng() * 3),
      specialty: pick(rng, ROLE_SPECIALTIES[role]),
    };
  };

  // Validate starting club is Regionalliga (fallback to first Regionalliga club if invalid)
  let startClubSeed: ClubSeed =
    ALL_CLUB_SEEDS.find((c) => c.id === options.startingClubId && c.tier === 4) ??
    ALL_CLUB_SEEDS.find((c) => c.tier === 4)!;

  // Create clubs, players, and staff
  for (const clubSeed of ALL_CLUB_SEEDS) {
    const isGerman = clubSeed.countryCode === 'DE';
    const template = isGerman ? GERMAN_SQUAD_TEMPLATE : FOREIGN_SQUAD_TEMPLATE;
    const rosterIds: string[] = [];

    for (const pos of template) {
      const id = `p-${playerCounter++}`;
      const natCode = pickPlayerCountry(rng, clubSeed.countryCode, clubSeed.tier);
      const culture = COUNTRIES_MAP[natCode]?.nameCulture ?? 'DE';
      const age = 17 + Math.floor(rng() * 17); // 17..33
      const baseOvr =
        clubSeed.tier === 1
          ? clamp(73 + (clubSeed.reputation - 72) * 0.52 + (rng() - 0.5) * 9, 68, 90)
          : clubSeed.tier === 2
            ? clamp(66 + (clubSeed.reputation - 63) * 0.52 + (rng() - 0.5) * 8, 61, 76)
            : clubSeed.tier === 3
              ? clamp(60 + (clubSeed.reputation - 56) * 0.55 + (rng() - 0.5) * 8, 55, 70)
              : clamp(53 + (clubSeed.reputation - 41) * 0.55 + (rng() - 0.5) * 8, 48, 63);
      // Age adjustment
      const ageMod = age <= 19 ? -4 : age <= 21 ? -2 : age <= 28 ? +1 : age >= 32 ? -2 : 0;
      const overall = clamp(baseOvr + ageMod, 45, 93);

      // Hidden potential — Wunderkinder selten (~0.8%)
      const isYoung = age <= 21;
      const wonderkidRoll = rng();
      const isWonderkid = isYoung && wonderkidRoll < 0.008;
      const potential = isWonderkid
        ? clamp(Math.max(overall + 16, 86 + Math.floor(rng() * 9)), 86, 95)
        : isYoung
          ? clamp(overall + 5 + Math.floor(rng() * 12), overall, 91)
          : age <= 25
            ? clamp(overall + 1 + Math.floor(rng() * 6), overall, 92)
            : overall;

      const attributes = generateAttributes(rng, pos, overall);
      const isOwnStartClub = clubSeed.id === startClubSeed.id;

      const player: Player = {
        id,
        firstName: pick(rng, FIRST_NAMES[culture]),
        lastName: pick(rng, LAST_NAMES[culture]),
        age,
        nationalityCode: natCode,
        clubId: clubSeed.id,
        primaryPosition: pos,
        positions: getSecondaryPositions(pos),
        attributes,
        potential,
        isWonderkid,
        marketValue: estimateMarketValue(overall, age, potential),
        salary: estimateYearlySalary(overall, clubSeed.tier, clubSeed.countryCode),
        contractUntil: seasonStartYear + 1 + Math.floor(rng() * 4),
        releaseClause: rng() < 0.35 ? Math.round(estimateMarketValue(overall, age, potential) * 1.6) : undefined,
        form: 60 + Math.floor(rng() * 25),
        freshness: 84 + Math.floor(rng() * 14),
        morale: 68 + Math.floor(rng() * 20),
        matchRust: 0,
        transferListed: !isOwnStartClub && (overall >= 79 ? rng() < 0.005 : rng() < 0.048),
        loanListed: !isOwnStartClub && age <= 22 && rng() < 0.055,
        personality: deriveDeterministicPersonality(id),
        retiringAtSeasonEnd: age >= 36 || (age >= 34 && rng() < 0.25),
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
        scoutingByClub: isOwnStartClub
          ? {
              [startClubSeed.id]: {
                status: 'SCOUTED',
                progress: 100,
                assignedScoutId: null,
                estimatedRanges: buildInitialFogRanges(rng, attributes),
                lastUpdatedDate: `${seasonStartYear}-07-15`,
              },
            }
          : {
              [startClubSeed.id]: {
                status: 'UNSCOUTED',
                progress: 0,
                assignedScoutId: null,
                estimatedRanges: buildInitialFogRanges(rng, attributes),
              },
            },
      };
      players[id] = player;
      rosterIds.push(id);
    }

    // Staff generation (ALLE 9 Rollen konsistent für jeden Verein — In- & Ausland)
    const staffIds: string[] = [];
    for (const role of ALL_STAFF_ROLES) {
      const s = createStaff(role, clubSeed.id, clubSeed.tier, clubSeed.countryCode);
      staff[s.id] = s;
      staffIds.push(s.id);
    }

    const yearlyWageSum = rosterIds.reduce((sum, pid) => sum + players[pid].salary, 0);
    const { transferBudget, salaryBudgetYearly } = computeInitialClubBudgets(
      clubSeed.reputation,
      clubSeed.tier,
      isGerman,
      yearlyWageSum
    );

    const club: Club = {
      id: clubSeed.id,
      name: clubSeed.name,
      shortName: clubSeed.shortName,
      city: clubSeed.city,
      countryCode: clubSeed.countryCode,
      leagueId: clubSeed.leagueId,
      tier: clubSeed.tier,
      isSelectableStart: clubSeed.tier === 4 && isGerman,
      primaryColor: clubSeed.primaryColor,
      secondaryColor: clubSeed.secondaryColor,
      badgeUrl: clubSeed.badgeUrl,
      stadiumName: clubSeed.stadiumName,
      stadiumCapacity: clubSeed.stadiumCapacity,
      reputation: clubSeed.reputation,
      fanApproval: 65 + Math.floor(rng() * 15),
      transferBudget,
      salaryBudgetYearly,
      rosterIds,
      staffIds,
      tactics: {
        formation: '4-2-3-1',
        style: 'Ausgewogen',
        pressing: 'Normal',
        tempo: 'Normal',
        passingRisk: 'Ausgewogen',
        defensiveLine: 'Normal',
        tackling: 'Normal',
        lineup: {},
        bench: [],
        captainId: null,
        viceCaptainId: null,
      },
      philosophy: 'Keine Vorgabe',
      trainingPlan: { ...DEFAULT_TRAINING_PLAN },
      trainingTimetable: buildTimetableFromPlan(DEFAULT_TRAINING_PLAN),
    };

    club.tactics = autoPickLineup(club, players, '4-2-3-1');
    const sortedLeaders = rosterIds
      .map((id) => players[id])
      .filter(Boolean)
      .sort((a, b) => b.attributes.overall + b.age * 1.1 - (a.attributes.overall + a.age * 1.1));
    club.tactics.captainId = sortedLeaders[0]?.id ?? null;
    club.tactics.viceCaptainId = sortedLeaders[1]?.id ?? null;
    clubs[club.id] = club;
  }

  // Generate 24 Free Agent Players (ablösefrei für Bosman & Berater-Angebote)
  const faPositions: PlayerPosition[] = ['TW', 'IV', 'LV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST'];
  for (let i = 0; i < 24; i++) {
    const id = `p-fa-${i + 1}`;
    const pos = faPositions[i % faPositions.length];
    const natCode = pickPlayerCountry(rng, 'DE', i < 14 ? 4 : i < 20 ? 3 : 2);
    const culture = COUNTRIES_MAP[natCode]?.nameCulture ?? 'DE';
    const age = 20 + Math.floor(rng() * 12);
    const overall = i < 14 ? 50 + Math.floor(rng() * 10) : i < 20 ? 58 + Math.floor(rng() * 8) : 64 + Math.floor(rng() * 8);
    const potential = clamp(overall + (age <= 23 ? 8 : 2), overall, 85);
    const attrs = generateAttributes(rng, pos, overall);
    players[id] = {
      id,
      firstName: pick(rng, FIRST_NAMES[culture]),
      lastName: pick(rng, LAST_NAMES[culture]),
      age,
      nationalityCode: natCode,
      clubId: null,
      primaryPosition: pos,
      positions: getSecondaryPositions(pos),
      attributes: attrs,
      potential,
      isWonderkid: false,
      marketValue: estimateMarketValue(overall, age, potential),
      salary: estimateYearlySalary(overall, i < 14 ? 4 : i < 20 ? 3 : 2, 'DE'),
      contractUntil: seasonStartYear,
      transferListed: true,
      loanListed: false,
      personality: deriveDeterministicPersonality(id),
      retiringAtSeasonEnd: age >= 36,
      form: 60 + Math.floor(rng() * 15),
      freshness: 88,
      morale: 70,
      matchRust: 12,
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
      scoutingByClub: {
        [startClubSeed.id]: {
          status: 'UNSCOUTED',
          progress: 0,
          assignedScoutId: null,
          estimatedRanges: buildInitialFogRanges(rng, attrs),
        },
      },
    };
  }

  // Generate Free Agent Staff Market (5 per role = 45 realistic free agents)
  for (const role of ALL_STAFF_ROLES) {
    for (let i = 0; i < 5; i++) {
      const tier = i < 2 ? 4 : i < 4 ? 3 : 2;
      const fa = createStaff(role, null, tier, 'DE');
      staff[fa.id] = fa;
      freeAgentStaffIds.push(fa.id);
    }
  }

  // Build Leagues & Fixtures
  for (const meta of LEAGUE_SEEDS) {
    const clubIds = Object.values(clubs)
      .filter((c) => c.leagueId === meta.id)
      .map((c) => c.id);
    const table: LeagueStandingRow[] = clubIds.map((clubId) => ({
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
    leagues[meta.id] = {
      id: meta.id,
      name: meta.name,
      countryCode: meta.countryCode,
      tier: meta.tier,
      regionalligaGroup: meta.regionalligaGroup,
      isPlayable: meta.isPlayable,
      isBackgroundSimulated: meta.isBackgroundSimulated,
      clubIds,
      rules: buildPromotionRelegationRule(meta.id),
      table,
      fixtures: generateRoundRobinFixtures(rng, meta.id, clubIds, seasonStartYear),
      euroSlots: meta.euroSlots,
    };
  }

  // Build Tournaments (DFB-Pokal via Engine Rule, disjoint CL/EL/ECL, Supercups, Klub-WM & National-Turniere mit Gruppenphase -> K.O.)
  const byConf = (conf: string) =>
    COUNTRIES_LIST.filter((c) => c.confederation === conf)
      .sort((a, b) => b.fifaStrength - a.fifaStrength)
      .map((c) => c.code);

  const tournaments = buildAllSeasonTournaments(
    leagues,
    clubs,
    seasonStartYear,
    rng,
    startClubSeed.id,
    {
      uefa: byConf('UEFA'),
      conmebol: byConf('CONMEBOL'),
      caf: byConf('CAF'),
      afc: byConf('AFC'),
    }
  );

  const startClub = clubs[startClubSeed.id];
  const seasonObjective: SeasonObjective =
    startClub.reputation >= 48
      ? 'Aufstieg'
      : startClub.reputation >= 45
        ? 'Oberes Drittel'
        : startClub.reputation >= 42
          ? 'Gesichertes Mittelfeld'
          : 'Klassenerhalt';

  const startLeague = leagues[startClub.leagueId];
  const initialDate =
    startLeague.fixtures.find((f) => f.matchday === 1)?.date ?? `${seasonStartYear}-08-22`;
  const safeManagerName = options.managerName.trim() || 'Max Mustermann';
  const safeNat = COUNTRIES_MAP[options.managerNationality] ? options.managerNationality : 'DE';

  const baseState: GameState = {
    version: '0.5.2',
    saveId,
    saveName: options.saveName?.trim() || `${safeManagerName} – ${startClub.shortName}`,
    createdAt: nowIso,
    updatedAt: nowIso,
    currentDate: initialDate,
    seasonStartYear,
    currentMatchday: 1,
    settings: {
      autosaveAfterMatchday: options.autosaveAfterMatchday ?? true,
    },
    manager: {
      name: safeManagerName,
      age: clamp(options.managerAge || 36, 25, 75),
      nationalityCode: safeNat,
      roleTitle: 'Manager',
      reputation: 24,
      currentClubId: startClub.id,
      nationalTeamCode: null,
      isNationalTeamTemporary: false,
      nationalSquadPlayerIds: [],
      exClubCooldownUntilSeason: {},
      careerTitles: [],
    },
    board: {
      confidence: 72,
      seasonObjective,
      activeUltimatum: null,
      budgetWarningIssued: false,
      consecutiveWinless: 0,
    },
    countries: { ...COUNTRIES_MAP },
    leagues,
    tournaments,
    clubs,
    players,
    staff,
    freeAgentStaffIds,
    activeLiveMatch: null,
    activeNegotiation: null,
    incomingTransferOffers: [],
    activePressConference: {
      id: `pk-intro-${seasonStartYear}`,
      occasion: 'Amtsantritt',
      question: `Willkommen bei ${startClub.name}! Wie lauten Ihre Ziele für die neue Saison in der ${startLeague.name}?`,
      answered: false,
      options: [
        {
          id: 'ambitious',
          label: 'Offensiv',
          quote: 'Wir wollen oben angreifen und die Fans mit mutigem Fußball begeistern!',
          moraleDelta: 6,
          fanDelta: 8,
          boardDelta: 2,
        },
        {
          id: 'realistic',
          label: 'Sachlich',
          quote: 'Wir denken von Spieltag zu Spieltag und arbeiten hart an unserer Stabilität.',
          moraleDelta: 2,
          fanDelta: 3,
          boardDelta: 5,
        },
        {
          id: 'cautious',
          label: 'Vorsichtig',
          quote: 'Wir bauen Schritt für Schritt ein stabiles Fundament auf und arbeiten konzentriert.',
          moraleDelta: 1,
          fanDelta: 0,
          boardDelta: 6,
        },
        {
          id: 'youth',
          label: 'Jugendfokus',
          quote: 'Wir setzen konsequent auf Entwicklung, Scouting und junge Talente.',
          moraleDelta: 4,
          fanDelta: 5,
          boardDelta: 4,
        },
      ],
    },
    germanJobOffers: [],
    trophies: [],
    watchlistPlayerIds: [],
    recentCupResults: [],
    reserveTeam: createInitialReserveTeam(startClub),
    youthAcademy: createInitialYouthAcademy(startClub, seasonStartYear, 52),
    partnerships: [],
    rivalries: createInitialRivalries(startClub, clubs),
    clubRecords: createInitialClubRecords(),
    dressingRoom: { cohesion: 76, leaderIds: [], troublemakerIds: [], cliques: [] },
    activeMediaEvent: null,
    finances: createInitialFinances(startClub),
    sponsors: createInitialSponsors(startClub, seasonStartYear),
    transferRumors: [],
    uefaCoefficients: createInitialUefaCoefficients(),
    careerOffers: [],
    seasonAwards: [],
    hallOfFame: [],
    merchandising: createInitialMerchandising(startClub),
    trainingCamps: { history: [] },
    attendance: createInitialAttendanceState(startClub),
    activeDisciplineCase: null,
    scoutingNetwork: createInitialScoutingNetwork(),
    allTimeTable: createInitialAllTimeTable(clubs),
    inbox: [],
    wishlistProfile: createDefaultWishlistProfile(),
    lastMatchContextForPk: null,
    recentPressQuestionIds: [],
    seasonArchive: [],
    engineErrorLog: [],
    jerseyDesign: createDefaultJerseyDesign(startClub),
    governance: createInitialGovernanceState(startClub),
    preseasonEvents: createInitialPreseasonEvents(),
    mediaColumns: [],
    milestones: [],
    logbook: [
      {
        id: `log-start-${seasonStartYear}`,
        date: initialDate,
        season: `${seasonStartYear}/${String((seasonStartYear + 1) % 100).padStart(2, '0')}`,
        category: 'KARRIERE',
        title: `Vertrag als Manager bei ${startClub.name}`,
        description: `${safeManagerName} übernimmt das Amt des Managers in der ${startLeague.name}. Saisonziel des Vorstands: ${seasonObjective}.`,
        clubId: startClub.id,
      },
    ],
  };

  baseState.board.tieredObjectives = buildTieredSeasonObjectives(
    startClub,
    startLeague,
    seasonStartYear,
    seasonObjective
  );
  baseState.finances.licensingAudit = evaluateLicensingAudit(baseState);
  baseState.dressingRoom = computeDressingRoom(startClub, baseState, 76);
  baseState.inbox = createInitialInbox(baseState);
  return baseState;
}

export function ensureSaveCompatibility(raw: GameState): GameState {
  const club = raw.manager.currentClubId ? raw.clubs[raw.manager.currentClubId] : null;
  if (!club) return raw;
  const fallbackDate =
    raw.leagues[club.leagueId]?.fixtures.find((f) => f.matchday === raw.currentMatchday)?.date ??
    raw.currentDate;

  const updatedClubs = { ...raw.clubs };
  const c = updatedClubs[club.id];
  if (c) {
    const normalizeFocus = (f: string) => (f === 'Standards' || f === 'Regeneration' ? 'Passen' : f);
    const fixedPlan = {
      Mo: normalizeFocus(c.trainingPlan.Mo) as WeeklyTrainingPlan['Mo'],
      Di: normalizeFocus(c.trainingPlan.Di) as WeeklyTrainingPlan['Di'],
      Mi: normalizeFocus(c.trainingPlan.Mi) as WeeklyTrainingPlan['Mi'],
      Do: normalizeFocus(c.trainingPlan.Do) as WeeklyTrainingPlan['Do'],
      Fr: normalizeFocus(c.trainingPlan.Fr) as WeeklyTrainingPlan['Fr'],
    };
    const tt = c.trainingTimetable ?? buildTimetableFromPlan(fixedPlan);
    const fixBlocks = (day: keyof WeeklyTrainingPlan) =>
      ensureThreeSlotDay(tt[day], fixedPlan[day]).map((b) => ({
        ...b,
        timeLabel: b.slot === 'Abend' ? '18:00–19:30' : b.timeLabel,
        focus: normalizeFocus(b.focus) as WeeklyTrainingPlan['Mo'],
      }));
    updatedClubs[club.id] = {
      ...c,
      trainingPlan: fixedPlan,
      trainingTimetable: {
        Mo: fixBlocks('Mo'),
        Di: fixBlocks('Di'),
        Mi: fixBlocks('Mi'),
        Do: fixBlocks('Do'),
        Fr: fixBlocks('Fr'),
      },
    };
  }

  const updatedPlayers = { ...raw.players };
  for (const pid of Object.keys(updatedPlayers)) {
    const p = updatedPlayers[pid];
    if (p && !p.personality) {
      updatedPlayers[pid] = {
        ...p,
        personality: deriveDeterministicPersonality(p.id),
      };
    }
  }

  const updatedStaff = { ...raw.staff };
  for (const sid of Object.keys(updatedStaff)) {
    const s = updatedStaff[sid];
    if (s) {
      updatedStaff[sid] = {
        ...s,
        roleAttributes: s.roleAttributes ?? computeRoleSpecificAttributes(s.role, s.attributes, s.skill),
        qualificationLabel:
          s.qualificationLabel ??
          (s.skill >= 78 ? 'Elite-Diplom' : s.skill >= 64 ? 'A-Lizenz / Zertifikat' : s.skill >= 52 ? 'B-Lizenz' : 'Basis-Ausbildung'),
        experienceYears: s.experienceYears ?? Math.max(2, Math.round((s.skill - 30) * 0.35)),
        minClubReputation: s.minClubReputation ?? (s.skill >= 80 ? 70 : s.skill >= 68 ? 55 : s.skill >= 58 ? 42 : 0),
      };
    }
  }

  const updatedLeagues = { ...raw.leagues };
  for (const lid of ['de-l3', 'de-rl-nord', 'de-rl-nordost', 'de-rl-west', 'de-rl-suedwest', 'de-rl-bayern']) {
    if (updatedLeagues[lid]) {
      updatedLeagues[lid] = {
        ...updatedLeagues[lid],
        rules: buildPromotionRelegationRule(lid),
      };
    }
  }

  const base: GameState = {
    ...raw,
    version: '0.5.2',
    leagues: updatedLeagues,
    clubs: updatedClubs,
    players: updatedPlayers,
    staff: updatedStaff,
    currentDate: raw.currentDate || fallbackDate,
    trophies: raw.trophies ?? [],
    incomingTransferOffers: raw.incomingTransferOffers ?? [],
    watchlistPlayerIds: raw.watchlistPlayerIds ?? [],
    recentCupResults: raw.recentCupResults ?? [],
    reserveTeam: raw.reserveTeam ?? createInitialReserveTeam(club),
    youthAcademy: raw.youthAcademy
      ? {
          ...raw.youthAcademy,
          trainingFocus: raw.youthAcademy.trainingFocus ?? 'Technik & Ballbesitz',
          schedule: raw.youthAcademy.schedule ?? {
            Mo: 'Technik & Ballannahme',
            Di: 'Passspiel & Übersicht',
            Mi: 'Defensiv-Schulung',
            Do: 'Athletik & Tempo',
            Fr: 'Torabschluss',
            sessionsPerWeek: 4 as const,
            intensity: 'Standard' as const,
          },
          avgAttendance: raw.youthAcademy.avgAttendance ?? 92,
          avgLoad: raw.youthAcademy.avgLoad ?? 64,
          lastCoachNote: raw.youthAcademy.lastCoachNote ?? 'Stabiler Akademiewochenplan mit verlässlicher Beteiligung.',
          prospects: (raw.youthAcademy.prospects ?? []).map((pr) => ({
            ...pr,
            weeklyLoad: pr.weeklyLoad ?? 60,
            attendanceRate: pr.attendanceRate ?? 92,
            developmentProgress: pr.developmentProgress ?? 0,
            lastGrowthDelta: pr.lastGrowthDelta ?? 0,
          })),
          cohortProfile: raw.youthAcademy.cohortProfile ?? {
            season: `${raw.seasonStartYear}/${String((raw.seasonStartYear + 1) % 100).padStart(2, '0')}`,
            strengths: ['Einsatzbereitschaft', 'Grundtechnik'],
            weaknesses: ['Konstanz unter Druck'],
            summary: 'Ausgeglichener Jahrgang mit Entwicklungsbedarf in der Konstanz.',
          },
        }
      : createInitialYouthAcademy(club, raw.seasonStartYear),
    partnerships: raw.partnerships ?? [],
    rivalries: raw.rivalries ?? createInitialRivalries(club, raw.clubs),
    clubRecords: raw.clubRecords ?? createInitialClubRecords(),
    dressingRoom: raw.dressingRoom ?? { cohesion: 75, leaderIds: [], troublemakerIds: [], cliques: [] },
    activeMediaEvent: raw.activeMediaEvent ?? null,
    finances: raw.finances ?? createInitialFinances(club),
    sponsors: raw.sponsors ?? createInitialSponsors(club, raw.seasonStartYear),
    transferRumors: raw.transferRumors ?? [],
    uefaCoefficients: raw.uefaCoefficients ?? createInitialUefaCoefficients(),
    careerOffers: raw.careerOffers ?? [],
    seasonAwards: raw.seasonAwards ?? [],
    hallOfFame: raw.hallOfFame ?? [],
    merchandising: raw.merchandising ?? createInitialMerchandising(club),
    trainingCamps: raw.trainingCamps ?? { history: [] },
    attendance: raw.attendance
      ? {
          ...raw.attendance,
          totalFans: raw.attendance.totalFans ?? computeInitialFanBase(club),
          lastFanDelta: raw.attendance.lastFanDelta ?? 0,
        }
      : createInitialAttendanceState(club),
    activeDisciplineCase: raw.activeDisciplineCase ?? null,
    scoutingNetwork: raw.scoutingNetwork ?? createInitialScoutingNetwork(),
    allTimeTable: raw.allTimeTable ?? createInitialAllTimeTable(raw.clubs),
    wishlistProfile: raw.wishlistProfile ?? createDefaultWishlistProfile(),
    inbox: raw.inbox ?? [],
    lastMatchContextForPk: raw.lastMatchContextForPk ?? null,
    recentPressQuestionIds: raw.recentPressQuestionIds ?? [],
    seasonArchive: raw.seasonArchive ?? [],
    engineErrorLog: raw.engineErrorLog ?? [],
    summerBreak: raw.summerBreak ?? null,
    jerseyDesign: raw.jerseyDesign ?? createDefaultJerseyDesign(club),
    governance: raw.governance ?? createInitialGovernanceState(club),
    preseasonEvents: raw.preseasonEvents ?? createInitialPreseasonEvents(),
    mediaColumns: raw.mediaColumns ?? [],
    milestones: raw.milestones ?? [],
  };
  if (!base.clubs[club.id]?.tactics.formationFamiliarity) {
    base.clubs = {
      ...base.clubs,
      [club.id]: {
        ...base.clubs[club.id],
        tactics: {
          ...base.clubs[club.id].tactics,
          formationFamiliarity: createInitialFormationFamiliarity(base.clubs[club.id].tactics.formation),
        },
      },
    };
  }
  if (!base.finances.taxLedger) {
    base.finances = {
      ...base.finances,
      taxLedger: createInitialTaxLedger(club),
    };
  }
  if (!base.finances.licensingAudit) {
    base.finances = {
      ...base.finances,
      licensingAudit: evaluateLicensingAudit(base),
    };
  }
  if (!base.board.tieredObjectives) {
    base.board = {
      ...base.board,
      tieredObjectives: buildTieredSeasonObjectives(
        club,
        base.leagues[club.leagueId],
        base.seasonStartYear,
        base.board.seasonObjective
      ),
    };
  }
  if (base.dressingRoom.leaderIds.length === 0) {
    base.dressingRoom = computeDressingRoom(updatedClubs[club.id], base, base.dressingRoom.cohesion);
  }
  if (!base.inbox || base.inbox.length === 0) {
    base.inbox = createInitialInbox(base);
  }
  return base;
}

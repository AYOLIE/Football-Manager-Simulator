import type {
  Club,
  ClubPartnership,
  GameState,
  Player,
  PlayerPosition,
  ReserveTeamState,
  YouthAcademyState,
  YouthProspect,
  YouthSessionModule,
  YouthTrainingFocus,
  YouthTrainingSchedule,
} from '../types';
import { autoPickLineup } from './tactics';

export const ALL_YOUTH_MODULES: ReadonlyArray<YouthSessionModule> = [
  'Technik & Ballannahme',
  'Passspiel & Übersicht',
  'Athletik & Tempo',
  'Defensiv-Schulung',
  'Torabschluss',
  'Schule & Erholung',
];

export function createDefaultYouthSchedule(): YouthTrainingSchedule {
  return {
    Mo: 'Technik & Ballannahme',
    Di: 'Passspiel & Übersicht',
    Mi: 'Defensiv-Schulung',
    Do: 'Athletik & Tempo',
    Fr: 'Torabschluss',
    sessionsPerWeek: 4,
    intensity: 'Standard',
  };
}

export function evaluateYouthScheduleImpact(
  academy: YouthAcademyState,
  club: Club | undefined
): {
  avgLoad: number;
  avgAttendance: number;
  growthFactor: number;
  coachNote: string;
} {
  const sched = academy.schedule ?? createDefaultYouthSchedule();
  const days = [sched.Mo, sched.Di, sched.Mi, sched.Do, sched.Fr];
  const recoveryDays = days.filter((d) => d === 'Schule & Erholung').length;
  const athleticsDays = days.filter((d) => d === 'Athletik & Tempo').length;
  const intensityLoad = sched.intensity === 'Intensiv' ? 16 : sched.intensity === 'Standard' ? 8 : 0;
  const rawLoad = 42 + sched.sessionsPerWeek * 7 + athleticsDays * 6 + intensityLoad - recoveryDays * 11;
  const avgLoad = Math.max(25, Math.min(98, Math.round(rawLoad)));

  const levelBonus = (academy.academyLevel ?? 1) * 1.5;
  const overloadPenalty = avgLoad > 82 ? (avgLoad - 82) * 0.85 : 0;
  const rawAttendance = 91 + levelBonus + recoveryDays * 1.6 - overloadPenalty + (club && club.tier <= 2 ? 1.5 : 0);
  const avgAttendance = Math.max(68, Math.min(99, Math.round(rawAttendance)));

  const growthFactor = Math.max(
    0.55,
    Math.min(
      1.65,
      0.7 +
        (sched.sessionsPerWeek - 3) * 0.14 +
        (sched.intensity === 'Intensiv' ? 0.18 : sched.intensity === 'Standard' ? 0.08 : 0) +
        ((academy.academyLevel ?? 1) - 1) * 0.1 -
        (avgLoad > 85 ? 0.25 : 0)
    )
  );

  const coachNote =
    avgLoad > 85
      ? 'Belastung zu hoch: Anwesenheit sinkt, mehr „Schule & Erholung“ oder geringere Intensität empfohlen.'
      : recoveryDays >= 2
        ? 'Ausgewogene Schul- & Erholungsbalance: hohe Trainingsbeteiligung, moderates Entwicklungstempo.'
        : sched.sessionsPerWeek >= 5 && sched.intensity !== 'Dosiert'
          ? 'Anspruchsvoller Wochenplan: starke Entwicklungsimpulse bei erhöhtem Belastungsrisiko.'
          : 'Stabiler Akademiewochenplan mit verlässlicher Beteiligung.';

  return { avgLoad, avgAttendance, growthFactor, coachNote };
}

export function updateYouthSchedule(
  state: GameState,
  patch: Partial<YouthTrainingSchedule>
): GameState {
  const clubId = state.manager.currentClubId;
  const club = clubId ? state.clubs[clubId] : undefined;
  const nextSchedule: YouthTrainingSchedule = {
    ...(state.youthAcademy.schedule ?? createDefaultYouthSchedule()),
    ...patch,
  };
  const nextAcademyBase: YouthAcademyState = { ...state.youthAcademy, schedule: nextSchedule };
  const impact = evaluateYouthScheduleImpact(nextAcademyBase, club);
  return {
    ...state,
    youthAcademy: {
      ...nextAcademyBase,
      avgLoad: impact.avgLoad,
      avgAttendance: impact.avgAttendance,
      lastCoachNote: impact.coachNote,
    },
  };
}

const YOUTH_FIRST = ['Noah', 'Ben', 'Leon', 'Elias', 'Lukas', 'Jonas', 'Felix', 'Mika', 'Emil', 'Paul', 'Theo', 'Liam', 'Jannik', 'Kilian', 'Tariq', 'Kenji'];
const YOUTH_LAST = ['Bauer', 'Klein', 'Wolf', 'Neumann', 'Schulz', 'Krämer', 'Hartmann', 'Vogel', 'Berger', 'Seidel', 'Franke', 'Köhler', 'Sommer', 'Lindner', 'Brandt', 'Winkler'];
const POS_LIST: readonly PlayerPosition[] = ['TW', 'LV', 'IV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST'];

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function nextRand(seed: { v: number }): number {
  seed.v = (seed.v * 1664525 + 1013904223) >>> 0;
  return seed.v / 4294967296;
}

function getSecondaryPos(pos: PlayerPosition): PlayerPosition[] {
  if (pos === 'TW') return ['TW'];
  if (pos === 'IV') return ['IV', 'ZDM'];
  if (pos === 'LV') return ['LV', 'LM'];
  if (pos === 'RV') return ['RV', 'RM'];
  if (pos === 'ZDM') return ['ZDM', 'ZM'];
  if (pos === 'ZM') return ['ZM', 'ZDM', 'ZOM'];
  if (pos === 'ZOM') return ['ZOM', 'ZM', 'LF'];
  if (pos === 'LM') return ['LM', 'LF'];
  if (pos === 'RM') return ['RM', 'RF'];
  if (pos === 'LF') return ['LF', 'ST'];
  if (pos === 'RF') return ['RF', 'ST'];
  return ['ST', 'LF', 'RF'];
}

export function createInitialReserveTeam(club: Club): ReserveTeamState {
  return {
    unlocked: club.tier <= 2,
    playerIds: [],
    played: 0,
    points: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    lastResult: undefined,
    focus: 'Spielpraxis',
  };
}

const PROSPECT_STRENGTHS = ['Balltechnik', 'Spielintelligenz', 'Tempo', 'Zweikampf', 'Laufstärke', 'Abschlussinstinkt'] as const;
const PROSPECT_WEAKNESSES = ['Physis', 'Konstanz', 'Stellungsspiel', 'Kopfball', 'Defensivverhalten', 'Entscheidungsfindung'] as const;

export function generateCohortProfile(
  club: Club,
  seasonStartYear: number,
  jugendSkill: number,
  isGoldenGeneration: boolean
): NonNullable<YouthAcademyState['cohortProfile']> {
  const s = { v: hash(`cohort-${club.id}-${seasonStartYear}-${jugendSkill}`) };
  const season = `${seasonStartYear}/${String((seasonStartYear + 1) % 100).padStart(2, '0')}`;
  const s1 = PROSPECT_STRENGTHS[Math.floor(nextRand(s) * PROSPECT_STRENGTHS.length)];
  const s2 = PROSPECT_STRENGTHS[(Math.floor(nextRand(s) * (PROSPECT_STRENGTHS.length - 1)) + PROSPECT_STRENGTHS.indexOf(s1) + 1) % PROSPECT_STRENGTHS.length];
  const w1 = PROSPECT_WEAKNESSES[Math.floor(nextRand(s) * PROSPECT_WEAKNESSES.length)];
  return {
    season,
    strengths: isGoldenGeneration ? [s1, s2, 'Hohe Mentalität'] : [s1, s2],
    weaknesses: [w1],
    summary: isGoldenGeneration
      ? `Ausnahmejahrgang mit herausragender Basis in ${s1} & ${s2} (Entwicklungsfeld: ${w1}).`
      : `Jahrgangsprofil: Stark in ${s1} & ${s2}, gezielte Arbeit nötig bei ${w1}.`,
  };
}

export function generateYouthProspectsForSeason(
  club: Club,
  seasonStartYear: number,
  jugendSkill: number,
  focus: YouthAcademyState['scoutingFocus'],
  isGoldenGeneration: boolean
): YouthProspect[] {
  const s = { v: hash(`youth-${club.id}-${seasonStartYear}-${jugendSkill}`) };
  const baseOvr = club.tier === 1 ? 58 : club.tier === 2 ? 53 : club.tier === 3 ? 49 : 44;
  const focusPosPool: readonly PlayerPosition[] =
    focus === 'Defensiv'
      ? ['TW', 'LV', 'IV', 'IV', 'RV', 'ZDM']
      : focus === 'Mittelfeld'
        ? ['ZDM', 'ZM', 'ZM', 'ZOM', 'LM', 'RM']
        : focus === 'Offensiv'
          ? ['ZOM', 'LF', 'RF', 'ST', 'ST']
          : POS_LIST;

  const prospects: YouthProspect[] = [];
  for (let i = 0; i < 9; i++) {
    const team: YouthProspect['team'] = i < 3 ? 'U16' : i < 6 ? 'U17' : 'U19';
    const pos =
      i % 2 === 0
        ? focusPosPool[Math.floor(nextRand(s) * focusPosPool.length)]
        : POS_LIST[Math.floor(nextRand(s) * POS_LIST.length)];
    const goldenBoost = isGoldenGeneration && i < 3 ? 8 : 0;
    const teamOvrDelta = team === 'U19' ? 4 : team === 'U17' ? 1 : -2;
    const ovr = Math.max(
      38,
      Math.min(72, Math.round(baseOvr + teamOvrDelta + (jugendSkill - 50) * 0.12 + (nextRand(s) - 0.45) * 8 + goldenBoost * 0.4))
    );
    const pot = Math.max(
      ovr + 5,
      Math.min(94, Math.round(ovr + 9 + (jugendSkill - 45) * 0.18 + nextRand(s) * 14 + goldenBoost))
    );
    const talentLabel: YouthProspect['talentLabel'] =
      isGoldenGeneration && i < 2
        ? 'Goldenes Talent'
        : pot >= 80
          ? 'Top-Talent'
          : pot >= 70
            ? 'Talentiert'
            : 'Solid';
    const prognosis =
      talentLabel === 'Goldenes Talent'
        ? 'Ausnahmetalent mit Bundesliga-Perspektive'
        : talentLabel === 'Top-Talent'
          ? 'Gute Chance auf Stammplatz-Entwicklung'
          : talentLabel === 'Talentiert'
            ? 'Solider Kaderspieler bei gezielter Förderung'
            : 'Perspektive eher für Reserve / untere Ligen';
    const natRoll = nextRand(s);
    const nationalityCode =
      natRoll < 0.72 ? 'DE' : natRoll < 0.86 ? 'TR' : natRoll < 0.93 ? 'AT' : 'NL';

    prospects.push({
      id: `yp-${seasonStartYear}-${club.id}-${i + 1}`,
      firstName: YOUTH_FIRST[Math.floor(nextRand(s) * YOUTH_FIRST.length)],
      lastName: YOUTH_LAST[Math.floor(nextRand(s) * YOUTH_LAST.length)],
      age: team === 'U16' ? 15 : team === 'U17' ? 16 : 17 + Math.floor(nextRand(s) * 2),
      team,
      nationalityCode,
      position: pos,
      overall: ovr,
      potential: pot,
      talentLabel,
      developmentTier: talentLabel === 'Goldenes Talent' ? 'Elite-Förderung' : talentLabel === 'Top-Talent' ? 'Förderkader' : 'Basis',
      prognosis,
      strengthTag: PROSPECT_STRENGTHS[Math.floor(nextRand(s) * PROSPECT_STRENGTHS.length)],
      weaknessTag: PROSPECT_WEAKNESSES[Math.floor(nextRand(s) * PROSPECT_WEAKNESSES.length)],
      form: 62 + Math.floor(nextRand(s) * 20),
      weeklyLoad: 58,
      attendanceRate: 93,
      developmentProgress: Math.floor(nextRand(s) * 35),
      lastGrowthDelta: 0,
    });
  }
  return prospects;
}

export function createInitialYouthAcademy(
  club: Club,
  seasonStartYear: number,
  jugendSkill = 52
): YouthAcademyState {
  const s = { v: hash(`golden-${club.id}-${seasonStartYear}`) };
  const goldenChance = 0.08 + Math.max(0, (jugendSkill - 50) * 0.004);
  const isGoldenGeneration = nextRand(s) < goldenChance;
  const seasonLabel = `${seasonStartYear}/${String((seasonStartYear + 1) % 100).padStart(2, '0')}`;
  return {
    u17Rank: 6 + (hash(club.id) % 8),
    u19Rank: 5 + (hash(club.id + 'u19') % 9),
    youthCupStage: 'Gruppenphase',
    isGoldenGeneration,
    goldenGenSeason: isGoldenGeneration ? seasonLabel : undefined,
    scoutingFocus: 'Ausgewogen',
    trainingFocus: 'Technik & Ballbesitz',
    cohortProfile: generateCohortProfile(club, seasonStartYear, jugendSkill, isGoldenGeneration),
    academyLevel: club.tier === 1 ? 4 : club.tier === 2 ? 3 : club.tier === 3 ? 2 : 1,
    weeklyFunding: club.tier === 1 ? 45000 : club.tier === 2 ? 18000 : club.tier === 3 ? 8000 : 3000,
    schedule: createDefaultYouthSchedule(),
    avgAttendance: 93,
    avgLoad: 64,
    lastCoachNote: 'Stabiler Akademiewochenplan mit verlässlicher Beteiligung.',
    prospects: generateYouthProspectsForSeason(
      club,
      seasonStartYear,
      jugendSkill,
      'Ausgewogen',
      isGoldenGeneration
    ),
  };
}

export function setYouthProspectTier(
  state: GameState,
  prospectId: string,
  tier: 'Basis' | 'Förderkader' | 'Elite-Förderung'
): GameState {
  return {
    ...state,
    youthAcademy: {
      ...state.youthAcademy,
      prospects: state.youthAcademy.prospects.map((p) => (p.id === prospectId ? { ...p, developmentTier: tier } : p)),
    },
  };
}

export function upgradeYouthAcademyLevel(state: GameState): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const current = state.youthAcademy.academyLevel ?? 1;
  if (current >= 5) return { state, error: 'Akademie hat bereits Stufe 5 (Maximum).' };
  const cost = current * 180000;
  if (club.transferBudget < cost) {
    return { state, error: `Ausbau auf Stufe ${current + 1} kostet ${cost.toLocaleString('de-DE')} €.` };
  }
  return {
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - cost } },
      youthAcademy: {
        ...state.youthAcademy,
        academyLevel: current + 1,
        weeklyFunding: (state.youthAcademy.weeklyFunding ?? 3000) + 4000,
      },
    },
  };
}

export function unlockReserveTeam(state: GameState): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  if (state.reserveTeam.unlocked) return { state, error: 'Zweite Mannschaft / U23 ist bereits aktiv.' };
  const cost = 120000;
  if (club.transferBudget < cost) {
    return { state, error: `Benötigt ${cost.toLocaleString('de-DE')} € Budget für U23-Förderbetrieb.` };
  }
  return {
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - cost } },
      reserveTeam: { ...state.reserveTeam, unlocked: true },
      logbook: [
        {
          id: `log-u23-open-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'KARRIERE',
          title: 'Zweite Mannschaft (U23) eröffnet',
          description: `${club.name} richtet eine eigene U23-Förderrunde ein (ohne Blockierung der Regionalligen).`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function setReserveFocus(state: GameState, focus: ReserveTeamState['focus']): GameState {
  return { ...state, reserveTeam: { ...state.reserveTeam, focus } };
}

export function movePlayerToReserve(state: GameState, playerId: string): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  if (!state.reserveTeam.unlocked) {
    return { state, error: 'Eigene U23 noch nicht freigeschaltet (ab 2. BL oder per Antrag).' };
  }
  const club = state.clubs[clubId];
  const player = state.players[playerId];
  if (!player || player.clubId !== clubId) return { state, error: 'Spieler nicht im eigenen Kader.' };
  if (state.reserveTeam.playerIds.includes(playerId)) return { state };

  const activeFirstTeamCount = club.rosterIds.filter((id) => !state.reserveTeam.playerIds.includes(id)).length;
  if (activeFirstTeamCount <= 14) {
    return { state, error: 'Mindestens 14 Spieler müssen im Profikader bleiben.' };
  }

  const nextReserveIds = [...state.reserveTeam.playerIds, playerId];
  const nextLineup = { ...club.tactics.lineup };
  for (const k of Object.keys(nextLineup)) {
    if (nextLineup[k] === playerId) nextLineup[k] = null;
  }
  const nextBench = club.tactics.bench.filter((id) => id !== playerId);

  return {
    state: {
      ...state,
      reserveTeam: { ...state.reserveTeam, playerIds: nextReserveIds },
      clubs: {
        ...state.clubs,
        [clubId]: {
          ...club,
          tactics: autoPickLineup(
            { ...club, rosterIds: club.rosterIds.filter((id) => !nextReserveIds.includes(id)), tactics: { ...club.tactics, lineup: nextLineup, bench: nextBench } },
            state.players,
            club.tactics.formation
          ),
        },
      },
    },
  };
}

export function recallPlayerFromReserve(state: GameState, playerId: string): GameState {
  return {
    ...state,
    reserveTeam: {
      ...state.reserveTeam,
      playerIds: state.reserveTeam.playerIds.filter((id) => id !== playerId),
    },
  };
}

export function promoteYouthProspect(
  state: GameState,
  prospectId: string,
  target: 'PROFI' | 'U23'
): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const prospect = state.youthAcademy.prospects.find((p) => p.id === prospectId);
  if (!prospect) return { state, error: 'Talent nicht gefunden.' };
  if (target === 'U23' && !state.reserveTeam.unlocked) {
    return { state, error: 'U23 ist noch nicht freigeschaltet.' };
  }

  const newId = `p-youth-${Date.now()}-${prospect.id.slice(-3)}`;
  const ovr = prospect.overall;
  const newPlayer: Player = {
    id: newId,
    firstName: prospect.firstName,
    lastName: prospect.lastName,
    age: prospect.age,
    nationalityCode: prospect.nationalityCode,
    clubId,
    primaryPosition: prospect.position,
    positions: getSecondaryPos(prospect.position),
    attributes: {
      overall: ovr,
      pace: Math.min(92, ovr + (prospect.position === 'TW' ? -18 : 3) + (state.youthAcademy.trainingFocus === 'Athletik & Tempo' ? 2 : 0)),
      shooting: Math.max(25, ovr + (prospect.position === 'ST' ? 4 : -10) + (state.youthAcademy.trainingFocus === 'Torabschluss' ? 3 : 0)),
      passing: Math.max(30, ovr + (prospect.position === 'ZM' || prospect.position === 'ZOM' ? 3 : -2) + (state.youthAcademy.trainingFocus === 'Technik & Ballbesitz' ? 2 : 0)),
      dribbling: Math.max(30, ovr + (prospect.position === 'TW' ? -16 : 2) + (state.youthAcademy.trainingFocus === 'Technik & Ballbesitz' ? 2 : 0)),
      defending: Math.max(25, ovr + (prospect.position === 'IV' || prospect.position === 'TW' ? 3 : -14) + (state.youthAcademy.trainingFocus === 'Taktik & Defensive' ? 3 : 0)),
      physical: Math.max(35, ovr - 2 + (state.youthAcademy.trainingFocus === 'Athletik & Tempo' ? 2 : 0)),
    },
    potential: prospect.potential,
    isWonderkid: prospect.talentLabel === 'Goldenes Talent',
    marketValue: Math.max(20000, Math.round((ovr - 38) * 14000)),
    salary: club.tier === 1 ? 85000 : club.tier === 2 ? 42000 : 22000,
    contractUntil: state.seasonStartYear + 3,
    form: prospect.form,
    freshness: 92,
    morale: 82,
    injuryDaysRemaining: 0,
    suspensionMatches: 0,
    matchRust: 10,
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
      [clubId]: {
        status: 'SCOUTED',
        progress: 100,
        assignedScoutId: null,
        estimatedRanges: {
          overall: [ovr, ovr],
          pace: [ovr, ovr],
          shooting: [ovr, ovr],
          passing: [ovr, ovr],
          dribbling: [ovr, ovr],
          defending: [ovr, ovr],
          physical: [ovr, ovr],
        },
        potentialAssessment:
          prospect.talentLabel === 'Goldenes Talent'
            ? 'Wunderkind'
            : prospect.talentLabel === 'Top-Talent'
              ? 'Top-Talent'
              : 'Gutes Entwicklungspotenzial',
        lastUpdatedDate: state.currentDate,
      },
    },
  };

  return {
    state: {
      ...state,
      players: { ...state.players, [newId]: newPlayer },
      clubs: { ...state.clubs, [clubId]: { ...club, rosterIds: [...club.rosterIds, newId] } },
      reserveTeam:
        target === 'U23'
          ? { ...state.reserveTeam, playerIds: [...state.reserveTeam.playerIds, newId] }
          : state.reserveTeam,
      youthAcademy: {
        ...state.youthAcademy,
        prospects: state.youthAcademy.prospects.filter((p) => p.id !== prospectId),
      },
      logbook: [
        {
          id: `log-yp-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'KARRIERE',
          title: `Talent hochgezogen: ${prospect.firstName} ${prospect.lastName}`,
          description: `${prospect.team}-Spieler (${prospect.position}, ${prospect.talentLabel}) wurde in ${target === 'U23' ? 'die U23' : 'den Profikader'} befördert.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function setYouthScoutingFocus(state: GameState, focus: YouthAcademyState['scoutingFocus']): GameState {
  return { ...state, youthAcademy: { ...state.youthAcademy, scoutingFocus: focus } };
}

export function setYouthTrainingFocus(state: GameState, trainingFocus: YouthTrainingFocus): GameState {
  return { ...state, youthAcademy: { ...state.youthAcademy, trainingFocus } };
}

export function releaseYouthProspect(state: GameState, prospectId: string): GameState {
  return {
    ...state,
    youthAcademy: {
      ...state.youthAcademy,
      prospects: state.youthAcademy.prospects.filter((p) => p.id !== prospectId),
    },
  };
}

export interface PartnershipEvaluation {
  status: 'ZUSAGE_MOEGLICH' | 'VERHANDLUNG_NOETIG' | 'ABGELEHNT';
  requiredFee: number;
  minNegotiableFee: number;
  minClubReputationRequired: number;
  leagueDistance: number;
  sameLeagueBlocked: boolean;
  checks: {
    reputationOk: boolean;
    leagueDistanceOk: boolean;
    integrityOk: boolean;
    budgetOk: boolean;
  };
  reason: string;
}

export function inspectPartnershipEligibility(
  state: GameState,
  partnerClubId: string,
  offeredFee?: number
): PartnershipEvaluation {
  const userClubId = state.manager.currentClubId;
  const emptyChecks = { reputationOk: false, leagueDistanceOk: false, integrityOk: false, budgetOk: false };
  if (!userClubId) {
    return {
      status: 'ABGELEHNT',
      requiredFee: 0,
      minNegotiableFee: 0,
      minClubReputationRequired: 0,
      leagueDistance: 0,
      sameLeagueBlocked: false,
      checks: emptyChecks,
      reason: 'Kein Verein aktiv.',
    };
  }
  const userClub = state.clubs[userClubId];
  const partner = state.clubs[partnerClubId];
  if (!partner) {
    return {
      status: 'ABGELEHNT',
      requiredFee: 0,
      minNegotiableFee: 0,
      minClubReputationRequired: 0,
      leagueDistance: 0,
      sameLeagueBlocked: false,
      checks: emptyChecks,
      reason: 'Partnerverein nicht gefunden.',
    };
  }
  if (partner.id === userClub.id) {
    return {
      status: 'ABGELEHNT',
      requiredFee: 0,
      minNegotiableFee: 0,
      minClubReputationRequired: 0,
      leagueDistance: 0,
      sameLeagueBlocked: true,
      checks: emptyChecks,
      reason: 'Eigener Verein nicht möglich.',
    };
  }

  const isForeign = partner.countryCode !== 'DE';
  const leagueDistance = partner.tier - userClub.tier;
  const sameLeagueBlocked = partner.leagueId === userClub.leagueId;
  const minClubReputationRequired = isForeign ? 43 : Math.max(20, partner.reputation - 10);
  const baseFee = isForeign
    ? 75000
    : leagueDistance >= 3
      ? 50000
      : 35000;
  const requiredFee = isForeign
    ? Math.max(baseFee, Math.round((partner.reputation * 1600) / 5000) * 5000)
    : baseFee;
  const minNegotiableFee = Math.round((requiredFee * 0.85) / 2500) * 2500;

  const reputationOk = isForeign
    ? (userClub.reputation >= 43 || state.manager.reputation >= 32) && partner.reputation <= userClub.reputation + 14
    : partner.reputation <= userClub.reputation + 14 && (partner.tier !== userClub.tier || partner.reputation <= userClub.reputation - 2);
  const leagueDistanceOk = isForeign
    ? !sameLeagueBlocked
    : !sameLeagueBlocked && partner.tier >= userClub.tier;
  const integrityOk = !sameLeagueBlocked;
  const budgetOk = userClub.transferBudget >= (offeredFee ?? minNegotiableFee);
  const checks = { reputationOk, leagueDistanceOk, integrityOk, budgetOk };

  if (sameLeagueBlocked) {
    return {
      status: 'ABGELEHNT',
      requiredFee,
      minNegotiableFee,
      minClubReputationRequired,
      leagueDistance,
      sameLeagueBlocked,
      checks,
      reason: `Wettbewerbsintegrität: Keine Farmteam-Kooperation innerhalb derselben Liga (${state.leagues[userClub.leagueId]?.name ?? userClub.leagueId}).`,
    };
  }
  if (partner.reputation > userClub.reputation + 14) {
    return {
      status: 'ABGELEHNT',
      requiredFee,
      minNegotiableFee,
      minClubReputationRequired,
      leagueDistance,
      sameLeagueBlocked,
      checks,
      reason: `${partner.name} hält den sportlichen Abstand für zu groß (Reputation ${partner.reputation} vs. ${userClub.reputation}).`,
    };
  }
  if (!isForeign && partner.tier < userClub.tier) {
    return {
      status: 'ABGELEHNT',
      requiredFee,
      minNegotiableFee,
      minClubReputationRequired,
      leagueDistance,
      sameLeagueBlocked,
      checks,
      reason: `${partner.name} spielt höherklassig (Liga ${partner.tier} vs. ${userClub.tier}) und lehnt eine Farmteam-Rolle ab.`,
    };
  }
  if (!isForeign && partner.tier === userClub.tier && partner.reputation > userClub.reputation - 2) {
    return {
      status: 'ABGELEHNT',
      requiredFee,
      minNegotiableFee,
      minClubReputationRequired,
      leagueDistance,
      sameLeagueBlocked,
      checks,
      reason: `Auf gleicher Liga-Ebene benötigt ${userClub.shortName} einen klaren Reputationsvorsprung.`,
    };
  }
  if (isForeign && userClub.reputation < 43 && state.manager.reputation < 32) {
    return {
      status: 'ABGELEHNT',
      requiredFee,
      minNegotiableFee,
      minClubReputationRequired,
      leagueDistance,
      sameLeagueBlocked,
      checks,
      reason: `Für Auslands-Kooperationen wird mindestens Vereins-Reputation 43 oder Manager-Reputation 32 benötigt.`,
    };
  }

  if (offeredFee !== undefined) {
    if (offeredFee < minNegotiableFee) {
      return {
        status: 'VERHANDLUNG_NOETIG',
        requiredFee,
        minNegotiableFee,
        minClubReputationRequired,
        leagueDistance,
        sameLeagueBlocked,
        checks,
        reason: `${partner.name} lehnt ${offeredFee.toLocaleString('de-DE')} € ab und fordert mind. ${minNegotiableFee.toLocaleString('de-DE')} €–${requiredFee.toLocaleString('de-DE')} €/Jahr.`,
      };
    }
    if (offeredFee < requiredFee && userClub.reputation < partner.reputation + 6) {
      const midpoint = Math.round(((offeredFee + requiredFee) / 2) / 2500) * 2500;
      return {
        status: 'VERHANDLUNG_NOETIG',
        requiredFee: midpoint,
        minNegotiableFee,
        minClubReputationRequired,
        leagueDistance,
        sameLeagueBlocked,
        checks,
        reason: `Gegenangebot von ${partner.name}: ${midpoint.toLocaleString('de-DE')} €/Jahr.`,
      };
    }
  }

  return {
    status: 'ZUSAGE_MOEGLICH',
    requiredFee: offeredFee !== undefined && offeredFee >= minNegotiableFee ? offeredFee : requiredFee,
    minNegotiableFee,
    minClubReputationRequired,
    leagueDistance,
    sameLeagueBlocked,
    checks,
    reason: `Voraussetzungen erfüllt (${(offeredFee ?? requiredFee).toLocaleString('de-DE')} €/Jahr).`,
  };
}

export function getAvailablePartnerClubs(state: GameState): Club[] {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return [];
  const userClub = state.clubs[userClubId];
  const existingIds = new Set(state.partnerships.map((p) => p.partnerClubId));
  return Object.values(state.clubs)
    .filter((c) => c.id !== userClubId && !existingIds.has(c.id))
    .sort((a, b) => {
      const ea = inspectPartnershipEligibility(state, a.id).status === 'ZUSAGE_MOEGLICH' ? 0 : 1;
      const eb = inspectPartnershipEligibility(state, b.id).status === 'ZUSAGE_MOEGLICH' ? 0 : 1;
      if (ea !== eb) return ea - eb;
      return Math.abs(a.reputation - (userClub.reputation - 5)) - Math.abs(b.reputation - (userClub.reputation - 5));
    })
    .slice(0, 12);
}

export function establishPartnership(
  state: GameState,
  partnerClubId: string,
  offeredFee?: number
): { state: GameState; error?: string; requiredFee?: number } {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return { state, error: 'Kein Verein aktiv.' };
  const userClub = state.clubs[userClubId];
  const partner = state.clubs[partnerClubId];
  if (!partner) return { state, error: 'Partnerverein nicht gefunden.' };
  if (state.partnerships.length >= 3) {
    return { state, error: 'Maximal 3 aktive Kooperationen / Farmteams möglich.' };
  }
  if (state.partnerships.some((p) => p.partnerClubId === partnerClubId)) {
    return { state, error: 'Kooperation besteht bereits.' };
  }

  const evalRes = inspectPartnershipEligibility(state, partnerClubId, offeredFee);
  if (evalRes.status !== 'ZUSAGE_MOEGLICH') {
    return { state, error: evalRes.reason, requiredFee: evalRes.requiredFee };
  }

  const type: ClubPartnership['type'] = partner.countryCode === 'DE' ? 'FARMTEAM_INLAND' : 'KOOPERATION_AUSLAND';
  const annualFee = offeredFee ?? evalRes.requiredFee;
  if (userClub.transferBudget < annualFee) {
    return { state, error: `Kooperationsgebühr beträgt ${annualFee.toLocaleString('de-DE')} €.` };
  }
  const pEntry: ClubPartnership = {
    id: `part-${Date.now()}`,
    partnerClubId,
    type,
    annualFee,
    maxLoans: 3,
    loanedPlayerIds: [],
  };
  return {
    state: {
      ...state,
      clubs: { ...state.clubs, [userClubId]: { ...userClub, transferBudget: userClub.transferBudget - annualFee } },
      partnerships: [...state.partnerships, pEntry],
      logbook: [
        {
          id: `log-part-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'KARRIERE',
          title: `Kooperation: ${partner.name}`,
          description: `Neue ${type === 'FARMTEAM_INLAND' ? 'Farmteam-Partnerschaft' : 'Auslands-Kooperation'} mit ${partner.name} geschlossen (${annualFee.toLocaleString('de-DE')} €/Jahr).`,
          clubId: userClubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function terminatePartnership(state: GameState, partnershipId: string): GameState {
  return {
    ...state,
    partnerships: state.partnerships.filter((p) => p.id !== partnershipId),
  };
}

export function sendPlayerToFarmteamLoan(
  state: GameState,
  playerId: string,
  partnershipId: string
): { state: GameState; error?: string } {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return { state, error: 'Kein Verein aktiv.' };
  const userClub = state.clubs[userClubId];
  const part = state.partnerships.find((p) => p.id === partnershipId);
  if (!part) return { state, error: 'Partnerschaft nicht gefunden.' };
  const partner = state.clubs[part.partnerClubId];
  const player = state.players[playerId];
  if (!partner || !player || player.clubId !== userClubId) {
    return { state, error: 'Spieler nicht verfügbar.' };
  }
  if (part.loanedPlayerIds.length >= part.maxLoans) {
    return { state, error: `Maximal ${part.maxLoans} Leihspieler pro Partnerverein.` };
  }
  if (userClub.rosterIds.length <= 15) {
    return { state, error: 'Kader würde unter 15 Spieler fallen.' };
  }

  const returnDate = `${state.seasonStartYear + 1}-06-30`;
  const updatedPlayer: Player = {
    ...player,
    clubId: partner.id,
    loanedFromClubId: userClubId,
    loanReturnDate: returnDate,
    morale: Math.min(95, player.morale + 6),
    matchRust: Math.max(0, (player.matchRust ?? 0) - 20),
  };
  const updatedSeller: Club = {
    ...userClub,
    rosterIds: userClub.rosterIds.filter((id) => id !== playerId),
  };
  const updatedPartner: Club = {
    ...partner,
    rosterIds: [...partner.rosterIds, playerId],
  };

  return {
    state: {
      ...state,
      players: { ...state.players, [playerId]: updatedPlayer },
      clubs: {
        ...state.clubs,
        [userClubId]: {
          ...updatedSeller,
          tactics: autoPickLineup(updatedSeller, { ...state.players, [playerId]: updatedPlayer }, updatedSeller.tactics.formation),
        },
        [partner.id]: updatedPartner,
      },
      reserveTeam: {
        ...state.reserveTeam,
        playerIds: state.reserveTeam.playerIds.filter((id) => id !== playerId),
      },
      partnerships: state.partnerships.map((p) =>
        p.id === partnershipId ? { ...p, loanedPlayerIds: [...p.loanedPlayerIds, playerId] } : p
      ),
      logbook: [
        {
          id: `log-farm-loan-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'TRANSFER',
          title: `Farmteam-Leihe: ${player.firstName} ${player.lastName}`,
          description: `${player.lastName} wird bis ${returnDate} an Partnerklub ${partner.name} verliehen.`,
          clubId: userClubId,
        },
        ...state.logbook,
      ],
    },
  };
}

/**
 * Wöchentlicher Fortschritt für U23-Förderrunde, Jugend-Akademie (U17/U19)
 * und verliehene Spieler.
 */
export function advanceWeeklyYouthAndReserve(state: GameState): GameState {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return state;
  const seed = { v: hash(`wyr-${userClubId}-${state.currentMatchday}-${state.seasonStartYear}`) };
  const players = { ...state.players };

  // 1. U23 match simulation (gives match practice & reduces matchRust)
  let reserveTeam = state.reserveTeam;
  if (reserveTeam.unlocked) {
    const gf = Math.floor(nextRand(seed) * 4);
    const ga = Math.floor(nextRand(seed) * 3);
    const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
    reserveTeam = {
      ...reserveTeam,
      played: reserveTeam.played + 1,
      points: reserveTeam.points + pts,
      goalsFor: reserveTeam.goalsFor + gf,
      goalsAgainst: reserveTeam.goalsAgainst + ga,
      lastResult: `${gf}:${ga} (${pts === 3 ? 'Sieg' : pts === 1 ? 'Remis' : 'Niederlage'})`,
    };
    for (const pid of reserveTeam.playerIds) {
      const p = players[pid];
      if (!p || p.injuryDaysRemaining > 0) continue;
      const attrs = { ...p.attributes };
      if (p.age <= 23 && attrs.overall < p.potential && nextRand(seed) < 0.08) {
        attrs.overall = Math.min(p.potential, attrs.overall + 1);
      }
      players[pid] = {
        ...p,
        attributes: attrs,
        matchRust: Math.max(0, (p.matchRust ?? 0) - (reserveTeam.focus === 'Spielpraxis' ? 35 : 22)),
        form: Math.min(92, p.form + (pts === 3 ? 2 : 0)),
        freshness: Math.max(55, p.freshness - (reserveTeam.focus === 'Physis' ? 5 : 2)),
      };
    }
  }

  // 2. U16 / U17 / U19 ranks, training load, attendance & weekly development progress
  const youth = state.youthAcademy;
  const userClub = state.clubs[userClubId];
  const impact = evaluateYouthScheduleImpact(youth, userClub);
  const youthCoachBonus = userClub
    ? userClub.staffIds
        .map((id) => state.staff[id])
        .filter((s) => s && (s.role === 'Jugendcoach' || s.role === 'Jugendleiter'))
        .reduce((best, s) => Math.max(best, s.attributes?.jugend ?? s.skill), 50)
    : 50;
  const coachMult = 0.8 + (youthCoachBonus - 45) * 0.008;
  const u17Shift = nextRand(seed) < 0.35 ? -1 : nextRand(seed) < 0.65 ? 1 : 0;
  const u19Shift = nextRand(seed) < 0.35 ? -1 : nextRand(seed) < 0.65 ? 1 : 0;
  const nextProspects = youth.prospects.map((pr) => {
    const tierMult =
      pr.developmentTier === 'Elite-Förderung' ? 1.35 : pr.developmentTier === 'Förderkader' ? 1.15 : 0.9;
    const goldenMult = youth.isGoldenGeneration ? 1.25 : 1.0;
    const weeklyLoad = Math.max(25, Math.min(99, Math.round(impact.avgLoad + (nextRand(seed) - 0.5) * 10)));
    const attendanceRate = Math.max(65, Math.min(100, Math.round(impact.avgAttendance + (nextRand(seed) - 0.45) * 6)));
    const progressGain = Math.round(12 * impact.growthFactor * tierMult * goldenMult * coachMult * (attendanceRate / 92));
    const totalProgress = (pr.developmentProgress ?? 0) + progressGain;
    let ovrGain = 0;
    let nextProgress = totalProgress;
    if (totalProgress >= 100 && pr.overall < pr.potential - 2) {
      ovrGain = 1;
      nextProgress = totalProgress - 100;
    } else if (totalProgress >= 100) {
      nextProgress = 100;
    }
    return {
      ...pr,
      overall: pr.overall + ovrGain,
      form: Math.max(48, Math.min(92, pr.form + Math.round((nextRand(seed) - 0.45) * 4))),
      weeklyLoad,
      attendanceRate,
      developmentProgress: nextProgress,
      lastGrowthDelta: ovrGain,
    };
  });
  const cupStages = ['Gruppenphase', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'Finale', 'Pokalsieger'];
  const cupIdx = Math.min(cupStages.length - 1, Math.floor(state.currentMatchday / 6));

  return {
    ...state,
    players,
    reserveTeam,
    youthAcademy: {
      ...youth,
      schedule: youth.schedule ?? createDefaultYouthSchedule(),
      avgLoad: impact.avgLoad,
      avgAttendance: impact.avgAttendance,
      lastCoachNote: impact.coachNote,
      u17Rank: Math.max(1, Math.min(18, youth.u17Rank + u17Shift)),
      u19Rank: Math.max(1, Math.min(18, youth.u19Rank + u19Shift)),
      youthCupStage: cupStages[cupIdx],
      prospects: nextProspects,
    },
  };
}

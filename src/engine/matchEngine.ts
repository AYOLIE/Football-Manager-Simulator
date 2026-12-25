import type {
  Fixture,
  GameState,
  HalftimeTalkType,
  LiveInterventionType,
  LiveMatchSession,
  MatchEvent,
  Player,
  PlayerPosition,
} from '../types';
import { FORMATIONS, getFormationFamiliarity, getTacticsImpactSummary } from './tactics';
import {
  generateWeatherForFixture,
  getRefereeModifiers,
  getWeatherModifiers,
  pickRefereeForFixture,
} from './matchEnvironment';
import { evaluateCaptainCompatibility } from './dressingRoomAndMedia';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic 32-bit PRNG (splitmix32) with uniform [0, 1) distribution. */
function splitmix32(seed: number): number {
  let a = (seed + 0x9e3779b9) | 0;
  let t = Math.imul(a ^ (a >>> 16), 0x21f0aaad);
  t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function positionFitFactor(player: Player, target: PlayerPosition): number {
  if (player.primaryPosition === target) return 1.0;
  if (player.positions.includes(target)) return 0.93;
  if (target === 'TW') return 0.35;
  if (player.primaryPosition === 'TW') return 0.3;
  const groupOf = (p: PlayerPosition) => {
    if (p === 'LV' || p === 'IV' || p === 'RV') return 'DEF';
    if (p === 'ZDM' || p === 'ZM' || p === 'ZOM' || p === 'LM' || p === 'RM') return 'MID';
    return 'ATT';
  };
  return groupOf(player.primaryPosition) === groupOf(target) ? 0.84 : 0.68;
}

function pickPlayer(
  playersMap: Record<string, Player>,
  ids: string[],
  preferredGroups: string[],
  rand: number
): Player | null {
  const list = ids.map((id) => playersMap[id]).filter((p): p is Player => Boolean(p));
  if (list.length === 0) return null;
  const preferred = list.filter((p) => preferredGroups.includes(p.primaryPosition));
  const pool =
    preferred.length > 0 && rand < 0.74 ? preferred : list.filter((p) => p.primaryPosition !== 'TW');
  const finalPool = pool.length > 0 ? pool : list;
  return finalPool[Math.floor(rand * finalPool.length) % finalPool.length];
}

export interface LineupMatchRatings {
  attack: number;
  midfield: number;
  defense: number;
  goalkeeper: number;
  overall: number;
  shooting: number;
}

/**
 * Bewertet die tatsächlich auf dem Platz stehende Elf (inkl. Positions-Passung,
 * Form, Frische, Moral, Taktik-Stil und Trainer-Qualität).
 * Unterstützt sowohl Vereine als auch Nationalmannschaften (Country-Codes).
 */
export function calculateLineupMatchRatings(
  state: GameState,
  teamId: string,
  activeLineupIds: string[],
  sentOffIds: string[] = []
): LineupMatchRatings {
  const club = state.clubs[teamId];
  const onPitchIds = activeLineupIds.filter((id) => !sentOffIds.includes(id));

  if (!club) {
    // Nationalmannschaft: Länderstärke mit tatsächlichem Kader kombinieren
    const country = state.countries[teamId];
    const natPlayers = onPitchIds
      .map((id) => state.players[id])
      .filter((p): p is Player => Boolean(p));
    const base = country?.fifaStrength ?? 72;
    const avgOvr =
      natPlayers.length >= 7
        ? natPlayers.reduce((s, p) => s + p.attributes.overall, 0) / natPlayers.length * 0.65 + base * 0.35
        : base;
    return {
      attack: avgOvr,
      midfield: avgOvr,
      defense: avgOvr,
      goalkeeper: avgOvr,
      overall: avgOvr,
      shooting: avgOvr,
    };
  }

  const slots = FORMATIONS[club.tactics.formation];
  const slotByPlayerId = new Map<string, PlayerPosition>();
  for (const s of slots) {
    const pid = club.tactics.lineup[s.slotId];
    if (pid) slotByPlayerId.set(pid, s.requiredPosition);
  }

  const atkVals: number[] = [];
  const midVals: number[] = [];
  const defVals: number[] = [];
  const shotVals: number[] = [];
  const allVals: number[] = [];
  let gkVal = -1;

  for (const pid of onPitchIds) {
    const p = state.players[pid];
    if (!p) continue;
    const assignedSlotPos = slotByPlayerId.get(pid) ?? p.primaryPosition;
    const fit = positionFitFactor(p, assignedSlotPos);
    const rustPenalty = Math.min(0.07, ((p.matchRust ?? 0) / 100) * 0.07);
    const acclimPenalty = (p.acclimationWeeksRemaining ?? 0) > 0 ? Math.min(0.035, (p.acclimationWeeksRemaining ?? 0) * 0.005) : 0;
    const readiness =
      (0.91 + (p.freshness - 60) / 480 + (p.morale - 65) / 620 + (p.form - 65) / 600) *
      (1 - rustPenalty - acclimPenalty);
    const eff = p.attributes.overall * fit * clamp(readiness, 0.84, 1.06);
    allVals.push(eff);
    shotVals.push(p.attributes.shooting * fit);

    if (assignedSlotPos === 'TW' || p.primaryPosition === 'TW') {
      gkVal = Math.max(gkVal, eff * 0.7 + p.attributes.defending * 0.3);
    } else if (['LV', 'IV', 'RV'].includes(assignedSlotPos)) {
      defVals.push(eff * 0.75 + p.attributes.defending * 0.25);
    } else if (['ZDM', 'ZM', 'ZOM', 'LM', 'RM'].includes(assignedSlotPos)) {
      midVals.push(eff * 0.78 + p.attributes.passing * 0.22);
    } else {
      atkVals.push(eff * 0.72 + (p.attributes.shooting * 0.18 + p.attributes.pace * 0.1));
    }
  }

  const avg = (arr: number[], fallback: number) =>
    arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : fallback;

  const overallBase = avg(allVals, 45);
  const trainer = club.staffIds.map((id) => state.staff[id]).find((s) => s?.role === 'Trainer');
  const trainerTaktik = trainer?.attributes?.taktik ?? trainer?.skill ?? 50;
  const coachBonus = trainer ? (trainerTaktik - 50) * 0.08 : -0.5;

  const impact = getTacticsImpactSummary(club.tactics, club.philosophy);
  const familiarityMod = (getFormationFamiliarity(club) - 70) * 0.04;
  const cohesionMod =
    state.manager.currentClubId === teamId && state.dressingRoom
      ? (state.dressingRoom.cohesion - 65) * 0.035
      : 0;

  // Massive penalty for playing short-handed after red cards
  const missingPlayers = Math.max(0, 11 - onPitchIds.length);
  const redPenalty = missingPlayers * 5.5;

  const attack = Math.max(10, avg(atkVals, overallBase) + coachBonus + impact.attackMod + cohesionMod - redPenalty * 0.8);
  const midfield = Math.max(10, avg(midVals, overallBase) + coachBonus + impact.midfieldMod + familiarityMod + cohesionMod - redPenalty * 0.9);
  const defense = Math.max(10, avg(defVals, overallBase) + coachBonus + impact.defenseMod + familiarityMod + cohesionMod - redPenalty * 1.15);
  const goalkeeper = Math.max(10, (gkVal > 0 ? gkVal : overallBase * 0.85) + coachBonus * 0.4);
  const overall = Math.max(10, (attack * 0.3 + midfield * 0.3 + defense * 0.28 + goalkeeper * 0.12));

  return {
    attack,
    midfield,
    defense,
    goalkeeper,
    overall,
    shooting: avg(shotVals, overallBase),
  };
}

function getTeamDisplay(state: GameState, teamId: string): { name: string; shortName: string; stadiumName: string } {
  const club = state.clubs[teamId];
  if (club) return { name: club.name, shortName: club.shortName, stadiumName: club.stadiumName };
  const country = state.countries[teamId];
  if (country) return { name: country.name, shortName: country.code, stadiumName: 'Turnier-Stadion' };
  return { name: teamId, shortName: teamId.slice(0, 3).toUpperCase(), stadiumName: 'Stadion' };
}

function getStartingLineupForTeam(state: GameState, teamId: string): string[] {
  const club = state.clubs[teamId];
  if (club) {
    const starters = Object.values(club.tactics.lineup).filter((id): id is string => Boolean(id));
    return starters.length >= 7 ? starters : club.rosterIds.slice(0, 11);
  }
  // National team lineup from real player pool
  return Object.values(state.players)
    .filter((p) => p.nationalityCode === teamId)
    .sort((a, b) => b.attributes.overall - a.attributes.overall)
    .slice(0, 11)
    .map((p) => p.id);
}

export function formatMatchMinuteLabel(minute: number, inExtraTime = false): string {
  if (minute > 90 && !inExtraTime) {
    return `90+${minute - 90}’`;
  }
  return `${minute}’`;
}

export function calculateTeamNerveRating(
  state: GameState,
  teamId: string,
  activeLineupIds: string[],
  sentOffIds: string[] = []
): number {
  const club = state.clubs[teamId];
  if (!club) return 64;
  const onPitch = activeLineupIds
    .filter((id) => !sentOffIds.includes(id))
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p));
  if (onPitch.length === 0) return 55;

  const avgMorale = onPitch.reduce((s, p) => s + p.morale, 0) / onPitch.length;
  const calmCount = onPitch.filter((p) => p.personality === 'Profi' || p.personality === 'Loyal').length;
  const hotCount = onPitch.filter((p) => p.personality === 'Hitzkopf' || p.personality === 'Rampensau').length;
  const cap = club.tactics.captainId ? state.players[club.tactics.captainId] : null;
  const capScore = cap ? evaluateCaptainCompatibility(cap, club, state).totalScore : 60;
  const redPenalty = Math.max(0, 11 - onPitch.length) * 6;

  return Math.round(
    clamp(62 + (capScore - 60) * 0.22 + (avgMorale - 65) * 0.2 + calmCount * 1.5 - hotCount * 1.5 - redPenalty, 25, 95)
  );
}

export function applyHalftimeTalk(
  state: GameState,
  session: LiveMatchSession,
  clubId: string,
  talk: HalftimeTalkType | 'SKIP'
): LiveMatchSession {
  const isHome = clubId === session.homeClubId;
  const modifiers = { ...session.modifiers };
  const events = [...session.events];
  if (talk !== 'SKIP') {
    if (isHome) modifiers.homeHalftimeTalk = talk;
    else modifiers.awayHalftimeTalk = talk;
    const talkLabel =
      talk === 'AUFBAUEN'
        ? 'Kabinen-Ansprache in der Halbzeit: Mannschaft aufbauen.'
        : talk === 'WACHRUETTELN'
          ? 'Kabinen-Ansprache in der Halbzeit: Team wachrütteln.'
          : 'Kabinen-Ansprache in der Halbzeit: Ruhe bewahren.';
    events.push({
      id: `${session.fixtureId}-ht-talk-${events.length}`,
      minute: 45,
      type: 'INTERVENTION',
      clubId,
      text: talkLabel,
    });
  }
  return {
    ...session,
    halftimeTalkPending: false,
    modifiers,
    events,
  };
}

export function createLiveMatchSession(
  state: GameState,
  fixture: Fixture,
  competitionName: string
): LiveMatchSession {
  const home = getTeamDisplay(state, fixture.homeClubId);
  const away = getTeamDisplay(state, fixture.awayClubId);
  const weather = generateWeatherForFixture(fixture.id, fixture.date);
  const referee = pickRefereeForFixture(fixture.id);
  const activeHomeLineup = getStartingLineupForTeam(state, fixture.homeClubId);
  const activeAwayLineup = getStartingLineupForTeam(state, fixture.awayClubId);
  const homeClub = state.clubs[fixture.homeClubId];
  const awayClub = state.clubs[fixture.awayClubId];
  const livePlayerEnergy: Record<string, number> = {};
  for (const id of [...(homeClub?.rosterIds ?? []), ...activeHomeLineup, ...(awayClub?.rosterIds ?? []), ...activeAwayLineup]) {
    if (livePlayerEnergy[id] === undefined) {
      livePlayerEnergy[id] = state.players[id]?.freshness ?? 86;
    }
  }

  return {
    fixtureId: fixture.id,
    competitionId: fixture.competitionId,
    competitionName,
    minute: 0,
    isFinished: false,
    homeClubId: fixture.homeClubId,
    awayClubId: fixture.awayClubId,
    homeScore: 0,
    awayScore: 0,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homeXg: 0,
    awayXg: 0,
    homePossession: 50,
    livePlayerEnergy,
    substitutions: [],
    events: [
      {
        id: `${fixture.id}-kickoff`,
        minute: 0,
        type: 'KICKOFF',
        text: `Anstoß in ${home.stadiumName}: ${home.name} gegen ${away.name}. Wetter: ${weather.type} (${weather.temperatureC}°C) • SR: ${referee.name} (${referee.cardTendency}).${fixture.isLowerTierHomeRightApplied ? ' [Heimrecht unterklassig]' : ''}`,
      },
    ],
    modifiers: {
      homeMode: 'NORMAL',
      awayMode: 'NORMAL',
      homeMoraleBoostUsed: false,
      awayMoraleBoostUsed: false,
      homeSubsUsed: 0,
      awaySubsUsed: 0,
      homeSubSlotsUsed: 0,
      awaySubSlotsUsed: 0,
      homeInjuryExceptionUsed: false,
      awayInjuryExceptionUsed: false,
    },
    activeHomeLineup,
    activeAwayLineup,
    sentOffPlayerIds: [],
    yellowCardedPlayerIds: [],
    injuredPlayerIds: [],
    weather,
    referee,
    introConfirmed: true,
    inExtraTime: false,
    halftimeTalkPending: false,
    homeNerveRating: calculateTeamNerveRating(state, fixture.homeClubId, activeHomeLineup, []),
    awayNerveRating: calculateTeamNerveRating(state, fixture.awayClubId, activeAwayLineup, []),
  };
}

/**
 * Simuliert exakt eine Spielminute im Live-Ticker (1..90 + Nachspielzeit bzw. Verlängerung).
 * Die tatsächliche Kaderstärke (Overall + Positions-Passung + Form/Frische + Taktik/Eingespieltheit/Trainer)
 * steuert sowohl die Chancenverteilung (Possession / xG-Anteil) als auch die Tor-Abschlussquote.
 */
export function stepLiveMatchMinute(
  state: GameState,
  session: LiveMatchSession,
  options?: { maxMinute?: number; isNeutralVenue?: boolean; autoSim?: boolean; enableAiSubs?: boolean }
): LiveMatchSession {
  const effectivePlannedEnd =
    options?.maxMinute ??
    (session.inExtraTime ? 120 : 90 + (session.secondHalfStoppageMinutes ?? 0));
  if (session.isFinished && session.minute >= effectivePlannedEnd) return session;

  const minute = session.minute + 1;
  const home = getTeamDisplay(state, session.homeClubId);
  const away = getTeamDisplay(state, session.awayClubId);

  const homeRating = calculateLineupMatchRatings(
    state,
    session.homeClubId,
    session.activeHomeLineup,
    session.sentOffPlayerIds
  );
  const awayRating = calculateLineupMatchRatings(
    state,
    session.awayClubId,
    session.activeAwayLineup,
    session.sentOffPlayerIds
  );

  // Per-match daily form variance (±2.4) for realistic upsets without breaking big class gaps
  const matchHash = hashSeed(session.fixtureId);
  const homeDailyForm = (splitmix32(matchHash + 101) - 0.5) * 4.8;
  const awayDailyForm = (splitmix32(matchHash + 202) - 0.5) * 4.8;

  const refMod = getRefereeModifiers(session.referee);
  const weatherMod = getWeatherModifiers(session.weather);
  const fanMoodBoost =
    !options?.isNeutralVenue && state.manager.currentClubId === session.homeClubId && state.attendance
      ? state.attendance.moodMode === 'CHOREO'
        ? 0.7
        : state.attendance.moodMode === 'PROTEST'
          ? -0.6
          : 0
      : 0;
  // Capped single home advantage (no double/triple stacking)
  const hAdv = options?.isNeutralVenue
    ? 0
    : clamp(1.0 + refMod.homeAdvantageDelta * 0.35 + fanMoodBoost * 0.5, -0.4, 1.45);
  let homeAtk = homeRating.attack + homeDailyForm + hAdv * 0.8;
  let homeMid = homeRating.midfield + homeDailyForm + hAdv * 0.65 + weatherMod.shortPassMod * 0.4;
  let homeDef = homeRating.defense + homeDailyForm + hAdv * 0.55;
  let homeGk = homeRating.goalkeeper + homeDailyForm * 0.5;
  let homeOvr = homeRating.overall + homeDailyForm + hAdv * 0.65;

  let awayAtk = awayRating.attack + awayDailyForm;
  let awayMid = awayRating.midfield + awayDailyForm + weatherMod.shortPassMod * 0.4;
  let awayDef = awayRating.defense + awayDailyForm;
  let awayGk = awayRating.goalkeeper + awayDailyForm * 0.5;
  let awayOvr = awayRating.overall + awayDailyForm;

  const hMode = session.modifiers.homeMode;
  const aMode = session.modifiers.awayMode;

  if (hMode === 'ALL_OUT_ATTACK') { homeAtk += 5; homeDef -= 4; }
  if (hMode === 'PARK_THE_BUS') { homeAtk -= 4; homeDef += 5; }
  if (hMode === 'TIME_WASTING') { homeAtk -= 2.5; homeDef += 1.5; }
  if (aMode === 'ALL_OUT_ATTACK') { awayAtk += 5; awayDef -= 4; }
  if (aMode === 'PARK_THE_BUS') { awayAtk -= 4; awayDef += 5; }
  if (aMode === 'TIME_WASTING') { awayAtk -= 2.5; awayDef += 1.5; }

  if (session.modifiers.homeMoraleBoostUsed) {
    const hClub = state.clubs[session.homeClubId];
    const hCap = hClub?.tactics.captainId ? state.players[hClub.tactics.captainId] : null;
    const hCompat = hClub && hCap ? evaluateCaptainCompatibility(hCap, hClub, state).totalScore : 65;
    const hScale = 0.55 + (hCompat / 100) * 0.8;
    homeAtk += 2.2 * hScale;
    homeDef += 1.5 * hScale;
  }
  if (session.modifiers.awayMoraleBoostUsed) {
    const aClub = state.clubs[session.awayClubId];
    const aCap = aClub?.tactics.captainId ? state.players[aClub.tactics.captainId] : null;
    const aCompat = aClub && aCap ? evaluateCaptainCompatibility(aCap, aClub, state).totalScore : 65;
    const aScale = 0.55 + (aCompat / 100) * 0.8;
    awayAtk += 2.2 * aScale;
    awayDef += 1.5 * aScale;
  }

  // Halbzeit-Kabinenansprache (2. Halbzeit)
  let cardTalkMult = 1.0;
  let homeNerveRating =
    session.homeNerveRating ??
    calculateTeamNerveRating(state, session.homeClubId, session.activeHomeLineup, session.sentOffPlayerIds);
  let awayNerveRating =
    session.awayNerveRating ??
    calculateTeamNerveRating(state, session.awayClubId, session.activeAwayLineup, session.sentOffPlayerIds);

  if (minute > 45) {
    const htHome = session.modifiers.homeHalftimeTalk;
    const htAway = session.modifiers.awayHalftimeTalk;
    const hDiff = session.homeScore - session.awayScore;
    const aDiff = -hDiff;
    if (htHome === 'AUFBAUEN') {
      if (hDiff < 0) { homeAtk += 1.6; homeMid += 1.2; }
      else if (hDiff === 0) { homeMid += 0.5; }
    } else if (htHome === 'WACHRUETTELN') {
      if (hDiff <= 0) { homeAtk += 2.0; homeMid += 0.8; cardTalkMult += 0.1; }
      else if (hDiff >= 2) { homeDef -= 0.7; }
    } else if (htHome === 'RUHE_BEWAHREN') {
      if (hDiff > 0) { homeDef += 1.8; homeNerveRating = Math.min(98, homeNerveRating + 10); }
      else if (hDiff === 0) { homeDef += 0.9; homeMid += 0.9; }
      else if (hDiff <= -2) { homeAtk -= 0.5; }
    }
    if (htAway === 'AUFBAUEN') {
      if (aDiff < 0) { awayAtk += 1.6; awayMid += 1.2; }
      else if (aDiff === 0) { awayMid += 0.5; }
    } else if (htAway === 'WACHRUETTELN') {
      if (aDiff <= 0) { awayAtk += 2.0; awayMid += 0.8; cardTalkMult += 0.1; }
      else if (aDiff >= 2) { awayDef -= 0.7; }
    } else if (htAway === 'RUHE_BEWAHREN') {
      if (aDiff > 0) { awayDef += 1.8; awayNerveRating = Math.min(98, awayNerveRating + 10); }
      else if (aDiff === 0) { awayDef += 0.9; awayMid += 0.9; }
      else if (aDiff <= -2) { awayAtk -= 0.5; }
    }
  }

  // Nerven-Faktor in der heißen Schlussphase (82'+ bei engem Spielstand)
  if (minute >= 82 && !session.inExtraTime && Math.abs(session.homeScore - session.awayScore) <= 1) {
    const hNerveDelta = clamp((homeNerveRating - 62) * 0.05, -1.5, 1.5);
    const aNerveDelta = clamp((awayNerveRating - 62) * 0.05, -1.5, 1.5);
    homeAtk += hNerveDelta * 0.7;
    homeDef += hNerveDelta;
    awayAtk += aNerveDelta * 0.7;
    awayDef += aNerveDelta;
  }

  const minSeed = matchHash ^ Math.imul(minute, 2654435761);
  const r1 = splitmix32(minSeed + 1);
  const r2 = splitmix32(minSeed + 2);
  const r3 = splitmix32(minSeed + 3);
  const r4 = splitmix32(minSeed + 4);
  const r5 = splitmix32(minSeed + 5);

  const tempoFactor = hMode === 'TIME_WASTING' || aMode === 'TIME_WASTING' ? 0.76 : 1.0;
  const extraTimeDamp = minute > 90 ? 0.6 : 1.0;

  let { homeScore, awayScore, homeShots, awayShots } = session;
  let homeShotsOnTarget = session.homeShotsOnTarget ?? 0;
  let awayShotsOnTarget = session.awayShotsOnTarget ?? 0;
  let homeFouls = session.homeFouls ?? 0;
  let awayFouls = session.awayFouls ?? 0;
  let homeCorners = session.homeCorners ?? 0;
  let awayCorners = session.awayCorners ?? 0;
  let homeYellowCards = session.homeYellowCards ?? 0;
  let awayYellowCards = session.awayYellowCards ?? 0;
  let homeRedCards = session.homeRedCards ?? 0;
  let awayRedCards = session.awayRedCards ?? 0;
  let homeXg = session.homeXg ?? 0;
  let awayXg = session.awayXg ?? 0;
  const modifiers = { ...session.modifiers };
  const substitutions = [...(session.substitutions ?? [])];
  const livePlayerEnergy: Record<string, number> = { ...(session.livePlayerEnergy ?? {}) };
  const events: MatchEvent[] = [...session.events];
  const sentOffPlayerIds = [...session.sentOffPlayerIds];
  const yellowCardedPlayerIds = [...session.yellowCardedPlayerIds];
  const injuredPlayerIds = [...(session.injuredPlayerIds ?? [])];
  const activeHomeLineup = [...session.activeHomeLineup];
  const activeAwayLineup = [...session.activeAwayLineup];
  let firstHalfStoppageMinutes = session.firstHalfStoppageMinutes;
  let secondHalfStoppageMinutes = session.secondHalfStoppageMinutes;
  let halftimeTalkPending = session.halftimeTalkPending ?? false;

  // Live player condition drain per minute
  const homeDrain = hMode === 'ALL_OUT_ATTACK' ? 0.21 : hMode === 'PARK_THE_BUS' || hMode === 'TIME_WASTING' ? 0.1 : 0.14;
  const awayDrain = aMode === 'ALL_OUT_ATTACK' ? 0.21 : aMode === 'PARK_THE_BUS' || aMode === 'TIME_WASTING' ? 0.1 : 0.14;
  for (const pid of activeHomeLineup) {
    if (sentOffPlayerIds.includes(pid)) continue;
    const base = livePlayerEnergy[pid] ?? state.players[pid]?.freshness ?? 86;
    livePlayerEnergy[pid] = Math.max(18, Math.round((base - homeDrain) * 10) / 10);
  }
  for (const pid of activeAwayLineup) {
    if (sentOffPlayerIds.includes(pid)) continue;
    const base = livePlayerEnergy[pid] ?? state.players[pid]?.freshness ?? 86;
    livePlayerEnergy[pid] = Math.max(18, Math.round((base - awayDrain) * 10) / 10);
  }

  // Possession responds strongly to midfield & overall quality gap
  const possDiff = (homeMid - awayMid) * 0.65 + (homeOvr - awayOvr) * 0.35;
  const possTarget = clamp(50 + possDiff * 1.15, 18, 82);
  const homePossession = Math.round(session.homePossession * 0.86 + possTarget * 0.14);

  if (minute === 45 && !session.inExtraTime) {
    firstHalfStoppageMinutes = clamp(1 + Math.floor(events.length / 4), 1, 3);
    events.push({
      id: `${session.fixtureId}-ht`,
      minute: 45,
      type: 'HALFTIME',
      text: `Halbzeit (+${firstHalfStoppageMinutes}’ Nachspielzeit)! ${home.shortName} ${homeScore}:${awayScore} ${away.shortName}.`,
    });
    const userInMatch =
      state.manager.currentClubId === session.homeClubId ||
      state.manager.currentClubId === session.awayClubId;
    if (!options?.autoSim && userInMatch) {
      halftimeTalkPending = true;
    }
  }

  if (minute === 90 && !session.inExtraTime && !options?.maxMinute) {
    const subs = session.modifiers.homeSubsUsed + session.modifiers.awaySubsUsed;
    const stopBase = 2 + Math.floor(subs * 0.5 + sentOffPlayerIds.length + injuredPlayerIds.length);
    const timeWasteExtra = hMode === 'TIME_WASTING' || aMode === 'TIME_WASTING' ? 1 : 0;
    secondHalfStoppageMinutes = clamp(stopBase + timeWasteExtra, 2, 5);
    events.push({
      id: `${session.fixtureId}-stoppage-90`,
      minute: 90,
      type: 'INTERVENTION',
      text: `Offizielle Nachspielzeit: +${secondHalfStoppageMinutes} Minuten.`,
    });
  }

  // Compress normal intra-league rating differences while preserving large class gaps (cups / 90 vs 30)
  const compressRatingDiff = (diff: number): number => {
    const sign = diff < 0 ? -1 : 1;
    const abs = Math.abs(diff);
    return abs <= 14 ? sign * (abs * 0.56) : sign * (14 * 0.56 + (abs - 14) * 0.82);
  };

  // Event frequency rises gently with large quality gaps (no runaway shot floods in league play)
  const rawGap = Math.abs(homeOvr - awayOvr);
  const eventProb =
    (0.18 + Math.min(0.115, Math.max(0, rawGap - 10) * 0.0024)) * tempoFactor * extraTimeDamp;

  if (r1 < eventProb) {
    // Balanced dominance curve (weights sum to 1.0)
    const rawDom = (homeMid - awayMid) * 0.5 + (homeOvr - awayOvr) * 0.5;
    const dominance = compressRatingDiff(rawDom);
    const homeChanceWeight = clamp(1 / (1 + Math.exp(-dominance * 0.07)), 0.06, 0.94);
    const isHomeAction = r2 < homeChanceWeight;
    const attDisplay = isHomeAction ? home : away;
    const defDisplay = isHomeAction ? away : home;
    const attId = isHomeAction ? session.homeClubId : session.awayClubId;
    const defId = isHomeAction ? session.awayClubId : session.homeClubId;
    const attLineup = (isHomeAction ? activeHomeLineup : activeAwayLineup).filter(
      (id) => !sentOffPlayerIds.includes(id)
    );
    const defLineup = (isHomeAction ? activeAwayLineup : activeHomeLineup).filter(
      (id) => !sentOffPlayerIds.includes(id)
    );

    const attRating = isHomeAction ? homeAtk : awayAtk;
    const defEff = isHomeAction ? awayDef * 0.65 + awayGk * 0.35 : homeDef * 0.65 + homeGk * 0.35;
    const attVsDef = compressRatingDiff(attRating - defEff);

    // Logistic goal conversion with soft lead/high-score damping (prevents 7:0/9:0 snowballs in leagues)
    const baseGoalProb = 0.044 + 0.262 / (1 + Math.exp(-(attVsDef - 5.2) * 0.08));
    const currentLead = isHomeAction ? homeScore - awayScore : awayScore - homeScore;
    const totalGoalsSoFar = homeScore + awayScore;
    const isExtremeMismatch = rawGap >= 30;
    const leadDamp = isExtremeMismatch
      ? currentLead >= 6
        ? 0.55
        : currentLead >= 4
          ? 0.78
          : 1.0
      : currentLead >= 4
        ? 0.28
        : currentLead === 3
          ? 0.5
          : currentLead === 2
            ? 0.78
            : 1.0;
    const highScoreDamp = !isExtremeMismatch && totalGoalsSoFar >= 5 ? 0.62 : 1.0;
    const goalProb = clamp(
      baseGoalProb * clamp(weatherMod.goalRateMult, 0.86, 1.06) * leadDamp * highScoreDamp,
      0.008,
      0.32
    );

    if (r3 < goalProb) {
      const scorer = pickPlayer(state.players, attLineup, ['ST', 'LF', 'RF', 'ZOM', 'LM', 'RM'], r4);
      const assistPool = attLineup.filter((id) => id !== scorer?.id);
      const assister =
        r5 > 0.28
          ? pickPlayer(state.players, assistPool, ['ZOM', 'ZM', 'LM', 'RM', 'LV', 'RV'], splitmix32(minSeed + 9))
          : null;

      if (isHomeAction) {
        homeScore++;
        homeShots++;
      } else {
        awayScore++;
        awayShots++;
      }

      const isOwnGoal = splitmix32(minSeed + 17) < 0.025;
      if (isOwnGoal) {
        if (isHomeAction) homeXg += 0.07;
        else awayXg += 0.07;
        const unluckyDef = pickPlayer(state.players, defLineup, ['IV', 'LV', 'RV', 'ZDM'], r4);
        events.push({
          id: `${session.fixtureId}-og-${minute}-${events.length}`,
          minute,
          type: 'OWN_GOAL',
          clubId: attId,
          primaryPlayerId: unluckyDef?.id,
          text: `EIGENTOR! ${unluckyDef ? `${unluckyDef.firstName} ${unluckyDef.lastName} (${defDisplay.shortName})` : defDisplay.shortName} fälscht unglücklich ins eigene Netz ab – ${homeScore}:${awayScore}!`,
        });
      } else {
        const goalXg = clamp(0.2 + goalProb * 0.75 + splitmix32(minSeed + 31) * 0.18, 0.15, 0.65);
        if (isHomeAction) {
          homeShotsOnTarget++;
          homeXg += goalXg;
        } else {
          awayShotsOnTarget++;
          awayXg += goalXg;
        }
        events.push({
          id: `${session.fixtureId}-g-${minute}-${events.length}`,
          minute,
          type: 'GOAL',
          clubId: attId,
          primaryPlayerId: scorer?.id,
          secondaryPlayerId: assister?.id,
          text: `TOOOR für ${attDisplay.name}! ${scorer ? `${scorer.firstName} ${scorer.lastName}` : 'Ein Angreifer'} trifft zum ${homeScore}:${awayScore}!${assister ? ` (Vorlage: ${assister.firstName} ${assister.lastName})` : ''}`,
        });
      }
    } else if (r3 < goalProb + 0.11) {
      const woodXg = 0.14 + splitmix32(minSeed + 31) * 0.1;
      const woodCorner = splitmix32(minSeed + 32) < 0.35;
      if (isHomeAction) {
        homeShots++;
        homeXg += woodXg;
        if (woodCorner) homeCorners++;
      } else {
        awayShots++;
        awayXg += woodXg;
        if (woodCorner) awayCorners++;
      }
      const shooter = pickPlayer(state.players, attLineup, ['ST', 'ZOM', 'LF', 'RF'], r4);
      const part = r5 < 0.5 ? 'den Pfosten' : 'die Latte';
      events.push({
        id: `${session.fixtureId}-w-${minute}-${events.length}`,
        minute,
        type: 'WOODWORK',
        clubId: attId,
        primaryPlayerId: shooter?.id,
        text: `Aluminium! ${shooter ? `${shooter.firstName} ${shooter.lastName}` : attDisplay.shortName} hämmert den Ball an ${part}!`,
      });
    } else if (r3 < goalProb + 0.24) {
      const attacker = pickPlayer(state.players, attLineup, ['ST', 'LF', 'RF'], r4);
      events.push({
        id: `${session.fixtureId}-off-${minute}-${events.length}`,
        minute,
        type: 'OFFSIDE',
        clubId: attId,
        primaryPlayerId: attacker?.id,
        text: `Abseits! Der Assistent hebt die Fahne gegen ${attacker ? `${attacker.firstName} ${attacker.lastName}` : attDisplay.shortName}.`,
      });
    } else if (r3 < goalProb + 0.24 + 0.16 * refMod.cardMultiplier * cardTalkMult) {
      const fouler = pickPlayer(state.players, defLineup, ['IV', 'ZDM', 'LV', 'RV', 'ZM'], r4);
      if (fouler) {
        if (defId === session.homeClubId) {
          homeFouls++;
          homeYellowCards++;
        } else {
          awayFouls++;
          awayYellowCards++;
        }
        if (yellowCardedPlayerIds.includes(fouler.id)) {
          sentOffPlayerIds.push(fouler.id);
          if (defId === session.homeClubId) homeRedCards++;
          else awayRedCards++;
          events.push({
            id: `${session.fixtureId}-yr-${minute}-${events.length}`,
            minute,
            type: 'YELLOW_RED_CARD',
            clubId: defId,
            primaryPlayerId: fouler.id,
            text: `GELB-ROT! ${fouler.firstName} ${fouler.lastName} (${defDisplay.shortName}) fliegt nach erneutem Foul vom Platz!`,
          });
        } else {
          yellowCardedPlayerIds.push(fouler.id);
          events.push({
            id: `${session.fixtureId}-y-${minute}-${events.length}`,
            minute,
            type: 'YELLOW_CARD',
            clubId: defId,
            primaryPlayerId: fouler.id,
            text: `Gelbe Karte für ${fouler.firstName} ${fouler.lastName} (${defDisplay.shortName}) nach taktischem Foul.`,
          });
        }
      }
    } else if (r3 < goalProb + 0.24 + 0.16 * refMod.cardMultiplier * cardTalkMult + 0.015 * refMod.cardMultiplier) {
      const fouler = pickPlayer(state.players, defLineup, ['IV', 'ZDM'], r4);
      if (fouler && !sentOffPlayerIds.includes(fouler.id)) {
        sentOffPlayerIds.push(fouler.id);
        if (defId === session.homeClubId) {
          homeFouls++;
          homeRedCards++;
        } else {
          awayFouls++;
          awayRedCards++;
        }
        events.push({
          id: `${session.fixtureId}-r-${minute}-${events.length}`,
          minute,
          type: 'RED_CARD',
          clubId: defId,
          primaryPlayerId: fouler.id,
          text: `ROTE KARTE! Notbremse von ${fouler.firstName} ${fouler.lastName} (${defDisplay.shortName}) – glatt Rot!`,
        });
      }
    } else if (r3 < goalProb + 0.24 + 0.16 * refMod.cardMultiplier * cardTalkMult + 0.015 * refMod.cardMultiplier + 0.025 * weatherMod.injuryRiskMult) {
      const injured = pickPlayer(state.players, attLineup, ['ST', 'ZM', 'LV', 'RV', 'IV'], r4);
      if (injured) {
        if (!injuredPlayerIds.includes(injured.id)) {
          injuredPlayerIds.push(injured.id);
        }
        events.push({
          id: `${session.fixtureId}-inj-${minute}-${events.length}`,
          minute,
          type: 'INJURY',
          clubId: attId,
          primaryPlayerId: injured.id,
          text: `Verletzungsunterbrechung: ${injured.firstName} ${injured.lastName} (${attDisplay.shortName}) muss behandelt werden!`,
        });
      }
    } else {
      const savedXg = 0.08 + splitmix32(minSeed + 31) * 0.12;
      const savedCorner = splitmix32(minSeed + 32) < 0.45;
      if (isHomeAction) {
        homeShots++;
        homeShotsOnTarget++;
        homeXg += savedXg;
        if (savedCorner) homeCorners++;
      } else {
        awayShots++;
        awayShotsOnTarget++;
        awayXg += savedXg;
        if (savedCorner) awayCorners++;
      }
      const shooter = pickPlayer(state.players, attLineup, ['ST', 'ZOM', 'LM', 'RM'], r4);
      events.push({
        id: `${session.fixtureId}-sh-${minute}-${events.length}`,
        minute,
        type: 'INTERVENTION',
        clubId: attId,
        text: `Starke Parade! ${shooter ? `${shooter.firstName} ${shooter.lastName}` : attDisplay.shortName} scheitert am Torwart.`,
      });
    }
  }

  // Ambient live stats (uses disjoint splitmix32 seeds +41..46 so r1..r5 outcomes never change)
  const rAmb1 = splitmix32(minSeed + 41);
  const rAmb2 = splitmix32(minSeed + 42);
  const rAmb3 = splitmix32(minSeed + 43);
  const ambHomeShare = clamp(0.5 + (homeMid - awayMid) * 0.015, 0.22, 0.78);
  if (rAmb1 < 0.16 * tempoFactor * extraTimeDamp) {
    if (splitmix32(minSeed + 44) > ambHomeShare) homeFouls++;
    else awayFouls++;
  }
  if (rAmb2 < 0.085 * tempoFactor * extraTimeDamp) {
    if (splitmix32(minSeed + 45) < ambHomeShare) homeCorners++;
    else awayCorners++;
  }
  if (!(r1 < eventProb) && rAmb3 < 0.09 * tempoFactor * extraTimeDamp) {
    if (splitmix32(minSeed + 46) < ambHomeShare) {
      homeShots++;
      homeXg += 0.04;
    } else {
      awayShots++;
      awayXg += 0.04;
    }
  }
  homeXg = Math.round(homeXg * 100) / 100;
  awayXg = Math.round(awayXg * 100) / 100;

  // Automatic AI opponent live substitutions (never auto-subs for the human manager)
  if (!options?.autoSim || options?.enableAiSubs) {
    const posGroup = (pos: PlayerPosition) => {
      if (pos === 'TW') return 'TW';
      if (pos === 'LV' || pos === 'IV' || pos === 'RV') return 'DEF';
      if (pos === 'ZDM' || pos === 'ZM' || pos === 'ZOM' || pos === 'LM' || pos === 'RM') return 'MID';
      return 'ATT';
    };
    const sides: Array<{ clubId: string; isHomeSide: boolean; lineup: string[] }> = [
      { clubId: session.homeClubId, isHomeSide: true, lineup: activeHomeLineup },
      { clubId: session.awayClubId, isHomeSide: false, lineup: activeAwayLineup },
    ];
    for (const side of sides) {
      if (side.clubId === state.manager.currentClubId) continue;
      const club = state.clubs[side.clubId];
      if (!club) continue;
      const usedCount = side.isHomeSide ? modifiers.homeSubsUsed : modifiers.awaySubsUsed;
      if (usedCount >= 5) continue;
      const injuredOnPitch = side.lineup.find(
        (id) => !sentOffPlayerIds.includes(id) && injuredPlayerIds.includes(id)
      );
      const scheduledSub = minute === 60 || minute === 71 || minute === 81;
      if (!scheduledSub && !(minute >= 25 && injuredOnPitch)) continue;

      let outId: string | undefined = injuredOnPitch;
      if (!outId && minute >= 58) {
        const eligibleOut = side.lineup.filter(
          (id) => !sentOffPlayerIds.includes(id) && state.players[id]?.primaryPosition !== 'TW'
        );
        eligibleOut.sort((a, b) => (livePlayerEnergy[a] ?? 80) - (livePlayerEnergy[b] ?? 80));
        outId = eligibleOut[0];
      }
      if (!outId) continue;
      const outPlayer = state.players[outId];
      if (!outPlayer) continue;
      const outGroup = posGroup(outPlayer.primaryPosition);
      const benchPool = (club.tactics.bench.length > 0 ? club.tactics.bench : club.rosterIds).filter(
        (id) =>
          !side.lineup.includes(id) &&
          !sentOffPlayerIds.includes(id) &&
          !injuredPlayerIds.includes(id) &&
          !substitutions.some((s) => s.outPlayerId === id) &&
          (state.players[id]?.injuryDaysRemaining ?? 0) === 0 &&
          (state.players[id]?.suspensionMatches ?? 0) === 0
      );
      const candidatePool =
        outGroup === 'TW'
          ? benchPool.filter((id) => state.players[id]?.primaryPosition === 'TW')
          : benchPool.filter((id) => state.players[id]?.primaryPosition !== 'TW');
      const exactMatch = candidatePool.find((id) => state.players[id]?.primaryPosition === outPlayer.primaryPosition);
      const groupMatch = candidatePool.find((id) => {
        const p = state.players[id];
        return p && posGroup(p.primaryPosition) === outGroup;
      });
      const inId = exactMatch ?? groupMatch ?? candidatePool[0];
      if (!inId) continue;
      const inPlayer = state.players[inId];
      if (!inPlayer) continue;
      const idx = side.lineup.indexOf(outId);
      if (idx === -1) continue;
      side.lineup[idx] = inId;
      if (side.isHomeSide) modifiers.homeSubsUsed++;
      else modifiers.awaySubsUsed++;
      substitutions.push({ minute, clubId: side.clubId, outPlayerId: outId, inPlayerId: inId });
      livePlayerEnergy[inId] = inPlayer.freshness ?? 88;
      events.push({
        id: `${session.fixtureId}-aisub-${minute}-${events.length}`,
        minute,
        type: 'SUBSTITUTION',
        clubId: side.clubId,
        primaryPlayerId: inId,
        secondaryPlayerId: outId,
        text: `Wechsel (${club.shortName}): ${inPlayer.firstName} ${inPlayer.lastName} kommt für ${outPlayer.firstName} ${outPlayer.lastName}.`,
      });
    }
  }

  const targetEndMinute =
    options?.maxMinute ??
    (session.inExtraTime ? 120 : 90 + (secondHalfStoppageMinutes ?? 0));

  let isFinished = false;
  if (minute >= targetEndMinute) {
    isFinished = true;
    events.push({
      id: `${session.fixtureId}-ft-${minute}`,
      minute,
      type: 'FULLTIME',
      text: `${session.inExtraTime ? 'Abpfiff nach Verlängerung!' : 'Abpfiff!'} Endstand: ${home.name} ${homeScore}:${awayScore} ${away.name}.`,
    });
  }

  return {
    ...session,
    minute,
    isFinished,
    homeScore,
    awayScore,
    homeShots,
    awayShots,
    homeShotsOnTarget,
    awayShotsOnTarget,
    homeFouls,
    awayFouls,
    homeCorners,
    awayCorners,
    homeYellowCards,
    awayYellowCards,
    homeRedCards,
    awayRedCards,
    homeXg,
    awayXg,
    homePossession,
    livePlayerEnergy,
    substitutions,
    modifiers,
    events,
    activeHomeLineup,
    activeAwayLineup,
    sentOffPlayerIds,
    yellowCardedPlayerIds,
    injuredPlayerIds,
    firstHalfStoppageMinutes,
    secondHalfStoppageMinutes,
    halftimeTalkPending,
    homeNerveRating,
    awayNerveRating,
  };
}

export interface SubstitutionQuotaCheck {
  allowed: boolean;
  isInjuryException: boolean;
  consumesSlot: boolean;
  isStoppageTimeSub: boolean;
  subsUsed: number;
  maxSubs: number;
  slotsUsed: number;
  maxSlots: number;
  reason?: string;
}

export function inspectSubstitutionQuota(
  session: LiveMatchSession,
  clubId: string,
  outPlayerId?: string,
  playersMap?: Record<string, Player>
): SubstitutionQuotaCheck {
  const isHome = clubId === session.homeClubId;
  const subsUsed = isHome ? session.modifiers.homeSubsUsed : session.modifiers.awaySubsUsed;
  const slotsUsed = (isHome ? session.modifiers.homeSubSlotsUsed : session.modifiers.awaySubSlotsUsed) ?? 0;
  const lastSubMinute = isHome ? session.modifiers.homeLastSubMinute : session.modifiers.awayLastSubMinute;
  const injuryExceptionUsed = Boolean(
    isHome ? session.modifiers.homeInjuryExceptionUsed : session.modifiers.awayInjuryExceptionUsed
  );

  const inExtraTime = session.minute > 90;
  const maxSubs = inExtraTime ? 6 : 5;
  const maxSlots = inExtraTime ? 4 : 3;
  const isHalftime = session.minute === 45;
  const sameMinuteBatch = lastSubMinute !== undefined && lastSubMinute === session.minute;
  const consumesSlot = !isHalftime && !sameMinuteBatch;
  const isStoppageTimeSub = (session.minute >= 88 && session.minute <= 90) || session.minute >= 118;

  const isOutPlayerInjured = Boolean(
    outPlayerId &&
      (session.injuredPlayerIds?.includes(outPlayerId) ||
        (playersMap?.[outPlayerId]?.injuryDaysRemaining ?? 0) > 0)
  );

  if (subsUsed < maxSubs && (!consumesSlot || slotsUsed < maxSlots)) {
    return {
      allowed: true,
      isInjuryException: false,
      consumesSlot,
      isStoppageTimeSub,
      subsUsed,
      maxSubs,
      slotsUsed,
      maxSlots,
    };
  }

  if (isOutPlayerInjured && !injuryExceptionUsed) {
    return {
      allowed: true,
      isInjuryException: true,
      consumesSlot: false,
      isStoppageTimeSub,
      subsUsed,
      maxSubs,
      slotsUsed,
      maxSlots,
    };
  }

  const reason =
    subsUsed >= maxSubs
      ? `Alle ${maxSubs} regulären Auswechslungen verbraucht (nur noch Verletzungs-Ausnahme möglich).`
      : `Alle ${maxSlots} Wechsel-Slots (Unterbrechungsfenster) ausgeschöpft.`;
  return {
    allowed: false,
    isInjuryException: false,
    consumesSlot,
    isStoppageTimeSub,
    subsUsed,
    maxSubs,
    slotsUsed,
    maxSlots,
    reason,
  };
}

/**
 * Live-Eingriffe durch den Manager:
 * Auswechseln, Zeitspiel, Vollgas, Block dichtmachen, Kapitäns-Ansprache.
 */
export function applyLiveIntervention(
  session: LiveMatchSession,
  clubId: string,
  intervention: LiveInterventionType,
  playersMap: Record<string, Player>,
  payload?: { outPlayerId?: string; inPlayerId?: string }
): LiveMatchSession {
  const isHome = clubId === session.homeClubId;
  const modifiers = { ...session.modifiers };
  const events = [...session.events];
  const substitutions = [...(session.substitutions ?? [])];
  const livePlayerEnergy: Record<string, number> = { ...(session.livePlayerEnergy ?? {}) };
  let activeHomeLineup = [...session.activeHomeLineup];
  let activeAwayLineup = [...session.activeAwayLineup];

  const addLog = (
    text: string,
    type: MatchEvent['type'] = 'INTERVENTION',
    primaryPlayerId?: string,
    secondaryPlayerId?: string
  ) => {
    events.push({
      id: `${session.fixtureId}-int-${session.minute}-${events.length}`,
      minute: session.minute,
      type,
      clubId,
      primaryPlayerId,
      secondaryPlayerId,
      text,
    });
  };

  if (intervention === 'TIME_WASTING') {
    if (isHome) modifiers.homeMode = 'TIME_WASTING';
    else modifiers.awayMode = 'TIME_WASTING';
    addLog('Manager-Anweisung: Zeitspiel! Das Team nimmt spürbar Tempo aus der Partie.');
  } else if (intervention === 'ALL_OUT_ATTACK') {
    if (isHome) modifiers.homeMode = 'ALL_OUT_ATTACK';
    else modifiers.awayMode = 'ALL_OUT_ATTACK';
    addLog('Manager-Anweisung: Vollgas! Die Mannschaft wirft jetzt alles nach vorne!');
  } else if (intervention === 'PARK_THE_BUS') {
    if (isHome) modifiers.homeMode = 'PARK_THE_BUS';
    else modifiers.awayMode = 'PARK_THE_BUS';
    addLog('Manager-Anweisung: Block dichtmachen! Alle Reihen ziehen sich tief zurück.');
  } else if (intervention === 'CAPTAIN_SPEECH') {
    if (isHome && !modifiers.homeMoraleBoostUsed) {
      modifiers.homeMoraleBoostUsed = true;
      addLog('Kapitäns-Ansprache! Der Spielführer peitscht das Team lautstark nach vorne!');
    } else if (!isHome && !modifiers.awayMoraleBoostUsed) {
      modifiers.awayMoraleBoostUsed = true;
      addLog('Kapitäns-Ansprache! Neue Energie auf dem Rasen!');
    }
  } else if (intervention === 'SUBSTITUTE' && payload?.outPlayerId && payload?.inPlayerId) {
    const quota = inspectSubstitutionQuota(session, clubId, payload.outPlayerId, playersMap);
    if (!quota.allowed) {
      addLog(quota.reason ?? 'Wechsel nicht erlaubt.');
    } else {
      const lineup = isHome ? activeHomeLineup : activeAwayLineup;
      const idx = lineup.indexOf(payload.outPlayerId);
      if (idx !== -1 && !lineup.includes(payload.inPlayerId)) {
        lineup[idx] = payload.inPlayerId;
        if (isHome) {
          activeHomeLineup = lineup;
          if (quota.isInjuryException) {
            modifiers.homeInjuryExceptionUsed = true;
          } else {
            modifiers.homeSubsUsed++;
            if (quota.consumesSlot) modifiers.homeSubSlotsUsed = (modifiers.homeSubSlotsUsed ?? 0) + 1;
            modifiers.homeLastSubMinute = session.minute;
          }
        } else {
          activeAwayLineup = lineup;
          if (quota.isInjuryException) {
            modifiers.awayInjuryExceptionUsed = true;
          } else {
            modifiers.awaySubsUsed++;
            if (quota.consumesSlot) modifiers.awaySubSlotsUsed = (modifiers.awaySubSlotsUsed ?? 0) + 1;
            modifiers.awayLastSubMinute = session.minute;
          }
        }
        const outP = playersMap[payload.outPlayerId];
        const inP = playersMap[payload.inPlayerId];
        const extraTag = quota.isInjuryException
          ? ' (Verletzungs-Ausnahmewechsel)'
          : quota.isStoppageTimeSub
            ? ' (Taktischer Wechsel in der Schluss-/Nachspielzeit)'
            : session.minute === 45
              ? ' (Halbzeitwechsel – ohne Slot-Verbrauch)'
              : '';
        substitutions.push({
          minute: session.minute,
          clubId,
          outPlayerId: payload.outPlayerId,
          inPlayerId: payload.inPlayerId,
        });
        if (livePlayerEnergy[payload.inPlayerId] === undefined) {
          livePlayerEnergy[payload.inPlayerId] = inP?.freshness ?? 88;
        }
        addLog(
          `Wechsel: ${inP ? `${inP.firstName} ${inP.lastName}` : 'Einwechselspieler'} kommt für ${outP ? `${outP.firstName} ${outP.lastName}` : 'Spieler'}.${extraTag}`,
          'SUBSTITUTION',
          payload.inPlayerId,
          payload.outPlayerId
        );
      }
    }
  }

  return {
    ...session,
    modifiers,
    substitutions,
    livePlayerEnergy,
    events,
    activeHomeLineup,
    activeAwayLineup,
  };
}

export interface LiveLineupPlayerStatus {
  yellowCards: number;
  isSentOff: boolean;
  isInjured: boolean;
  goals: number;
  ownGoals: number;
  assists: number;
  subInMinute?: number;
  subOutMinute?: number;
  condition: number;
}

export interface LiveTeamLineupSnapshot {
  clubId: string;
  groups: {
    TOR: Player[];
    ABWEHR: Player[];
    MITTELFELD: Player[];
    STURM: Player[];
  };
  bench: Player[];
  subbedOut: Array<{
    player: Player;
    minute: number;
    replacedByName: string;
  }>;
  playerStatus: Record<string, LiveLineupPlayerStatus>;
}

/**
 * Liefert eine dauerhaft aktuelle Live-Aufstellungs-Ansicht eines Teams
 * (Startelf gruppiert nach Tor/Abwehr/Mittelfeld/Sturm, Bank, Ausgewechselte + Karten/Verletzungen/Kondition).
 */
export function getLiveMatchTeamLineupSnapshot(
  state: GameState,
  session: LiveMatchSession,
  teamId: string
): LiveTeamLineupSnapshot {
  const isHome = teamId === session.homeClubId;
  const activeIds = isHome ? session.activeHomeLineup : session.activeAwayLineup;
  const club = state.clubs[teamId];
  const subs = (session.substitutions ?? []).filter((s) => s.clubId === teamId);
  const subbedOutIds = new Set(subs.map((s) => s.outPlayerId));
  const activeSet = new Set(activeIds);

  const playerStatus: Record<string, LiveLineupPlayerStatus> = {};
  const ensureStatus = (pid: string): LiveLineupPlayerStatus => {
    if (!playerStatus[pid]) {
      playerStatus[pid] = {
        yellowCards: 0,
        isSentOff: session.sentOffPlayerIds.includes(pid),
        isInjured: Boolean(session.injuredPlayerIds?.includes(pid)),
        goals: 0,
        ownGoals: 0,
        assists: 0,
        condition: Math.round(session.livePlayerEnergy?.[pid] ?? state.players[pid]?.freshness ?? 85),
      };
    }
    return playerStatus[pid];
  };

  for (const id of activeIds) ensureStatus(id);
  for (const s of subs) {
    ensureStatus(s.outPlayerId).subOutMinute = s.minute;
    ensureStatus(s.inPlayerId).subInMinute = s.minute;
  }

  for (const ev of session.events) {
    if (ev.type === 'YELLOW_CARD' && ev.primaryPlayerId) {
      ensureStatus(ev.primaryPlayerId).yellowCards += 1;
    } else if (ev.type === 'YELLOW_RED_CARD' && ev.primaryPlayerId) {
      const st = ensureStatus(ev.primaryPlayerId);
      st.yellowCards = Math.max(st.yellowCards, 2);
      st.isSentOff = true;
    } else if (ev.type === 'RED_CARD' && ev.primaryPlayerId) {
      ensureStatus(ev.primaryPlayerId).isSentOff = true;
    } else if (ev.type === 'INJURY' && ev.primaryPlayerId) {
      ensureStatus(ev.primaryPlayerId).isInjured = true;
    } else if (ev.type === 'GOAL') {
      if (ev.primaryPlayerId) ensureStatus(ev.primaryPlayerId).goals += 1;
      if (ev.secondaryPlayerId) ensureStatus(ev.secondaryPlayerId).assists += 1;
    } else if (ev.type === 'OWN_GOAL' && ev.primaryPlayerId) {
      ensureStatus(ev.primaryPlayerId).ownGoals += 1;
    }
  }

  const groups: LiveTeamLineupSnapshot['groups'] = {
    TOR: [],
    ABWEHR: [],
    MITTELFELD: [],
    STURM: [],
  };

  for (const pid of activeIds) {
    const p = state.players[pid];
    if (!p) continue;
    ensureStatus(pid);
    if (p.primaryPosition === 'TW') groups.TOR.push(p);
    else if (p.primaryPosition === 'LV' || p.primaryPosition === 'IV' || p.primaryPosition === 'RV') {
      groups.ABWEHR.push(p);
    } else if (
      p.primaryPosition === 'ZDM' ||
      p.primaryPosition === 'ZM' ||
      p.primaryPosition === 'ZOM' ||
      p.primaryPosition === 'LM' ||
      p.primaryPosition === 'RM'
    ) {
      groups.MITTELFELD.push(p);
    } else {
      groups.STURM.push(p);
    }
  }

  const benchPoolIds = club
    ? club.tactics.bench.length > 0
      ? club.tactics.bench
      : club.rosterIds
    : [];
  const bench: Player[] = [];
  for (const pid of benchPoolIds) {
    if (activeSet.has(pid) || subbedOutIds.has(pid)) continue;
    const p = state.players[pid];
    if (!p) continue;
    if ((p.injuryDaysRemaining ?? 0) > 0 || (p.suspensionMatches ?? 0) > 0) continue;
    ensureStatus(pid);
    bench.push(p);
    if (bench.length >= 7) break;
  }

  const subbedOut = subs
    .map((s) => {
      const outP = state.players[s.outPlayerId];
      const inP = state.players[s.inPlayerId];
      if (!outP) return null;
      return {
        player: outP,
        minute: s.minute,
        replacedByName: inP ? inP.lastName : 'Wechselspieler',
      };
    })
    .filter((entry): entry is { player: Player; minute: number; replacedByName: string } => Boolean(entry));

  return { clubId: teamId, groups, bench, subbedOut, playerStatus };
}

export function simulateFixtureInstant(
  state: GameState,
  fixture: Fixture,
  competitionName = 'Liga',
  options?: { isNeutralVenue?: boolean }
): LiveMatchSession {
  let session = createLiveMatchSession(state, fixture, competitionName);
  while (!session.isFinished) {
    session = stepLiveMatchMinute(state, session, { isNeutralVenue: options?.isNeutralVenue, autoSim: true });
  }
  return session;
}

/**
 * K.O.-Entscheidung bei Unentschieden nach 90':
 * 1) 30 Minuten Verlängerung (91'–120')
 * 2) Bei weiterem Remis: Elfmeterschießen (inkl. Sudden Death)
 */
export function simulateKnockoutResolutionIfDraw(
  state: GameState,
  inputSession: LiveMatchSession,
  fixture: Fixture
): {
  session: LiveMatchSession;
  decidedBy: 'REGULAR' | 'EXTRA_TIME' | 'PENALTIES';
  penaltyHome?: number;
  penaltyAway?: number;
  winnerId: string;
} {
  if (inputSession.homeScore !== inputSession.awayScore) {
    return {
      session: inputSession,
      decidedBy: 'REGULAR',
      winnerId: inputSession.homeScore > inputSession.awayScore ? fixture.homeClubId : fixture.awayClubId,
    };
  }

  // Verlängerung 91'–120'
  let session: LiveMatchSession = {
    ...inputSession,
    minute: 90,
    inExtraTime: true,
    isFinished: false,
    events: [
      ...inputSession.events,
      {
        id: `${fixture.id}-et-start`,
        minute: 90,
        type: 'INTERVENTION',
        text: 'Unentschieden nach 90 Minuten – es geht in die Verlängerung (2 × 15 Minuten)!',
      },
    ],
  };

  while (session.minute < 120) {
    session = stepLiveMatchMinute(state, session, { maxMinute: 120, autoSim: true });
  }

  if (session.homeScore !== session.awayScore) {
    return {
      session,
      decidedBy: 'EXTRA_TIME',
      winnerId: session.homeScore > session.awayScore ? fixture.homeClubId : fixture.awayClubId,
    };
  }

  // Elfmeterschießen
  const hR = calculateLineupMatchRatings(state, fixture.homeClubId, session.activeHomeLineup, session.sentOffPlayerIds);
  const aR = calculateLineupMatchRatings(state, fixture.awayClubId, session.activeAwayLineup, session.sentOffPlayerIds);
  const homeConv = clamp(0.76 + (hR.shooting - aR.goalkeeper) * 0.0025, 0.55, 0.90);
  const awayConv = clamp(0.76 + (aR.shooting - hR.goalkeeper) * 0.0025, 0.55, 0.90);

  const penSeed = hashSeed(`${fixture.id}-pens`);
  let penaltyHome = 0;
  let penaltyAway = 0;
  let round = 0;
  while (round < 5 || penaltyHome === penaltyAway) {
    if (splitmix32(penSeed + round * 13 + 1) < homeConv) penaltyHome++;
    if (splitmix32(penSeed + round * 13 + 2) < awayConv) penaltyAway++;
    round++;
    if (round >= 15 && penaltyHome === penaltyAway) {
      penaltyHome++; // Hard safety breaker
      break;
    }
  }

  const homeName = getTeamDisplay(state, fixture.homeClubId).name;
  const awayName = getTeamDisplay(state, fixture.awayClubId).name;
  const winnerId = penaltyHome > penaltyAway ? fixture.homeClubId : fixture.awayClubId;

  session = {
    ...session,
    events: [
      ...session.events,
      {
        id: `${fixture.id}-pens-done`,
        minute: 120,
        type: 'FULLTIME',
        text: `Elfmeterschießen entschieden: ${homeName} ${penaltyHome}:${penaltyAway} ${awayName} i.E.!`,
      },
    ],
  };

  return {
    session,
    decidedBy: 'PENALTIES',
    penaltyHome,
    penaltyAway,
    winnerId,
  };
}

/**
 * Überträgt Tore, Assists, Karten und Zu-Null-Spiele einer fertigen Partie in die Spieler-Statistiken.
 */
export function applyMatchStatsToPlayers(
  state: GameState,
  session: LiveMatchSession
): GameState {
  const players = { ...state.players };
  const bump = (pid: string | undefined, fn: (p: Player) => Player) => {
    if (!pid || !players[pid]) return;
    players[pid] = fn(players[pid]);
  };

  const weatherMod = getWeatherModifiers(session.weather);
  const homeClub = state.clubs[session.homeClubId];
  const awayClub = state.clubs[session.awayClubId];
  const homeEnergyDrain = Math.round(
    (session.modifiers.homeMode === 'ALL_OUT_ATTACK' ? 14 : 9) *
      weatherMod.tempoEnergyMult *
      (homeClub ? getTacticsImpactSummary(homeClub.tactics, homeClub.philosophy).energyDrainMult : 1)
  );
  const awayEnergyDrain = Math.round(
    (session.modifiers.awayMode === 'ALL_OUT_ATTACK' ? 14 : 9) *
      weatherMod.tempoEnergyMult *
      (awayClub ? getTacticsImpactSummary(awayClub.tactics, awayClub.philosophy).energyDrainMult : 1)
  );

  for (const pid of session.activeHomeLineup) {
    bump(pid, (p) => {
      const prevRust = p.matchRust ?? 0;
      const relapseRisk =
        (p.recentInjuryProneUntilMatchday ?? 0) >= state.currentMatchday || prevRust >= 65;
      const relapseDays =
        relapseRisk && splitmix32(hashSeed(`${session.fixtureId}-rel-${pid}`)) < 0.07 ? 10 : 0;
      return {
        ...p,
        freshness: Math.max(25, p.freshness - homeEnergyDrain),
        matchRust: Math.max(0, prevRust - 30),
        injuryDaysRemaining: Math.max(p.injuryDaysRemaining, relapseDays),
        seasonStats: {
          ...p.seasonStats,
          appearances: p.seasonStats.appearances + 1,
          minutesPlayed: p.seasonStats.minutesPlayed + (session.inExtraTime ? 120 : 90),
          cleanSheets: session.awayScore === 0 ? p.seasonStats.cleanSheets + 1 : p.seasonStats.cleanSheets,
        },
      };
    });
  }

  for (const pid of session.activeAwayLineup) {
    bump(pid, (p) => {
      const prevRust = p.matchRust ?? 0;
      const relapseRisk =
        (p.recentInjuryProneUntilMatchday ?? 0) >= state.currentMatchday || prevRust >= 65;
      const relapseDays =
        relapseRisk && splitmix32(hashSeed(`${session.fixtureId}-rel-${pid}`)) < 0.07 ? 10 : 0;
      return {
        ...p,
        freshness: Math.max(25, p.freshness - awayEnergyDrain),
        matchRust: Math.max(0, prevRust - 30),
        injuryDaysRemaining: Math.max(p.injuryDaysRemaining, relapseDays),
        seasonStats: {
          ...p.seasonStats,
          appearances: p.seasonStats.appearances + 1,
          minutesPlayed: p.seasonStats.minutesPlayed + (session.inExtraTime ? 120 : 90),
          cleanSheets: session.homeScore === 0 ? p.seasonStats.cleanSheets + 1 : p.seasonStats.cleanSheets,
        },
      };
    });
  }

  for (const ev of session.events) {
    if (ev.type === 'GOAL') {
      bump(ev.primaryPlayerId, (p) => ({
        ...p,
        form: Math.min(99, p.form + 2),
        seasonStats: { ...p.seasonStats, goals: p.seasonStats.goals + 1 },
      }));
      bump(ev.secondaryPlayerId, (p) => ({
        ...p,
        seasonStats: { ...p.seasonStats, assists: p.seasonStats.assists + 1 },
      }));
    } else if (ev.type === 'YELLOW_CARD') {
      bump(ev.primaryPlayerId, (p) => ({
        ...p,
        seasonStats: { ...p.seasonStats, yellowCards: p.seasonStats.yellowCards + 1 },
      }));
    } else if (ev.type === 'YELLOW_RED_CARD') {
      bump(ev.primaryPlayerId, (p) => ({
        ...p,
        suspensionMatches: p.suspensionMatches + 1,
        seasonStats: { ...p.seasonStats, yellowRedCards: p.seasonStats.yellowRedCards + 1 },
      }));
    } else if (ev.type === 'RED_CARD') {
      bump(ev.primaryPlayerId, (p) => ({
        ...p,
        suspensionMatches: p.suspensionMatches + 2,
        seasonStats: { ...p.seasonStats, redCards: p.seasonStats.redCards + 1 },
      }));
    } else if (ev.type === 'INJURY') {
      bump(ev.primaryPlayerId, (p) => ({
        ...p,
        injuryDaysRemaining: Math.max(p.injuryDaysRemaining, 7),
        matchRust: Math.min(100, (p.matchRust ?? 0) + 35),
        recentInjuryProneUntilMatchday: state.currentMatchday + 4,
      }));
    }
  }

  return { ...state, players };
}

import type {
  Club,
  DisciplineCase,
  DressingRoomState,
  GameState,
  MediaScandalEvent,
  Player,
} from '../types';
import { applyClubFanDelta, createInitialGovernanceState, triggerSponsorExitClauses } from './financeAndSponsors';

export interface CaptainCompatibilityReason {
  label: string;
  impact: 'PRO' | 'CONTRA' | 'NEUTRAL';
}

export interface CaptainCompatibilityReport {
  playerId: string;
  leadershipScore: number; // 0..100
  roleFitScore: number; // 0..100
  lockerFitScore: number; // 0..100
  totalScore: number; // 0..100
  ratingLabel: 'Idealer Spielführer' | 'Solide Wahl' | 'Bedingt geeignet' | 'Kritische Wahl';
  summary: string;
  reasons: CaptainCompatibilityReason[];
}

export function evaluateCaptainCompatibility(
  player: Player,
  club: Club,
  state: GameState
): CaptainCompatibilityReport {
  const squad = club.rosterIds
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p));
  const avgOvr =
    squad.length > 0 ? squad.reduce((s, p) => s + p.attributes.overall, 0) / squad.length : 60;

  // 1) Führungsstärke: Alter/Reife-Kurve + Standing/OVR + Physis + Disziplin
  const ageScore =
    player.age >= 27 && player.age <= 34
      ? 88
      : player.age >= 25
        ? 78
        : player.age >= 23
          ? 64
          : player.age >= 21
            ? 48
            : 34;
  const ovrRel = Math.max(-12, Math.min(14, player.attributes.overall - avgOvr));
  const disciplinePenalty = player.seasonStats.redCards * 12 + player.seasonStats.yellowRedCards * 6;
  const leadershipScore = Math.max(
    18,
    Math.min(
      98,
      Math.round(ageScore * 0.55 + (55 + ovrRel * 2.5) * 0.25 + player.attributes.physical * 0.2 - disciplinePenalty)
    )
  );

  // 2) Kader-Rolle / Vertragsbindung
  const isStarter = Object.values(club.tactics.lineup).includes(player.id);
  const isBench = club.tactics.bench.includes(player.id);
  const remainingContract = Math.max(0, player.contractUntil - state.seasonStartYear);
  const isLoanedIn = Boolean(player.loanedFromClubId && player.loanedFromClubId !== club.id);
  const roleFitScore = Math.max(
    15,
    Math.min(
      98,
      Math.round(
        (isStarter ? 82 : isBench ? 62 : 42) +
          Math.min(14, remainingContract * 4) -
          (isLoanedIn ? 22 : 0) -
          (player.guaranteedStarter ? -2 : 0)
      )
    )
  );

  // 3) Kabinen-Passung (Eingewöhnung, Moral, Sprach-/Kultur-Nähe)
  const acclimPenalty = Math.min(35, (player.acclimationWeeksRemaining ?? 0) * 6);
  const clubCulture = state.countries[club.countryCode]?.nameCulture ?? 'DE';
  const playerCulture = state.countries[player.nationalityCode]?.nameCulture ?? 'DE';
  const cultureBonus = clubCulture === playerCulture ? 10 : -4;
  const personalityBoost =
    player.personality === 'Loyal' || player.personality === 'Profi'
      ? 6
      : player.personality === 'Hitzkopf'
        ? -7
        : player.personality === 'Söldner'
          ? -5
          : 0;
  const lockerFitScore = Math.max(
    15,
    Math.min(98, Math.round(player.morale * 0.65 + 24 + cultureBonus + personalityBoost - acclimPenalty))
  );

  const reasons: CaptainCompatibilityReason[] = [];
  if (player.age >= 27 && player.age <= 34) {
    reasons.push({ label: `Erfahrener Führungsspieler (${player.age} J.)`, impact: 'PRO' });
  } else if (player.age <= 21) {
    reasons.push({ label: `Sehr jung für die Kapitänsbinde (${player.age} J.)`, impact: 'CONTRA' });
  } else {
    reasons.push({ label: `Solides Alter (${player.age} J.)`, impact: 'NEUTRAL' });
  }
  if (isStarter) {
    reasons.push({ label: 'Fester Startelfspieler mit Präsenz auf dem Platz', impact: 'PRO' });
  } else if (isBench) {
    reasons.push({ label: 'Aktuell nur Ersatzbank – eingeschränkte Wirkung', impact: 'CONTRA' });
  } else {
    reasons.push({ label: 'Nicht im Spieltagskader (Tribüne)', impact: 'CONTRA' });
  }
  if (isLoanedIn) {
    reasons.push({ label: 'Nur geliehener Spieler – geringere Bindung', impact: 'CONTRA' });
  } else if (remainingContract >= 2) {
    reasons.push({ label: `Längere Vertragsbindung (bis ${player.contractUntil})`, impact: 'PRO' });
  }
  if (player.personality === 'Loyal') {
    reasons.push({ label: 'Persönlichkeit „Loyal“ – hohe Identifikation mit dem Verein', impact: 'PRO' });
  } else if (player.personality === 'Profi') {
    reasons.push({ label: 'Persönlichkeit „Profi“ – Vorbild in Kabine & Training', impact: 'PRO' });
  } else if (player.personality === 'Hitzkopf') {
    reasons.push({ label: 'Persönlichkeit „Hitzkopf“ – Risiko bei hitzigen Spielen', impact: 'CONTRA' });
  } else if (player.personality === 'Söldner') {
    reasons.push({ label: 'Persönlichkeit „Söldner“ – begrenzte Vereinstreue', impact: 'CONTRA' });
  } else if (player.personality === 'Rampensau') {
    reasons.push({ label: 'Persönlichkeit „Rampensau“ – polarisiert im Team', impact: 'NEUTRAL' });
  }
  if ((player.acclimationWeeksRemaining ?? 0) > 0) {
    reasons.push({ label: `Noch in der Eingewöhnung (${player.acclimationWeeksRemaining} W.)`, impact: 'CONTRA' });
  } else if (clubCulture === playerCulture) {
    reasons.push({ label: 'Gleicher Sprach- und Kulturraum in der Kabine', impact: 'PRO' });
  }
  if (player.seasonStats.redCards > 0) {
    reasons.push({ label: `Disziplin-Makel (${player.seasonStats.redCards}× Rot)`, impact: 'CONTRA' });
  }

  const totalScore = Math.round(leadershipScore * 0.4 + roleFitScore * 0.3 + lockerFitScore * 0.3);
  const ratingLabel: CaptainCompatibilityReport['ratingLabel'] =
    totalScore >= 80
      ? 'Idealer Spielführer'
      : totalScore >= 65
        ? 'Solide Wahl'
        : totalScore >= 50
          ? 'Bedingt geeignet'
          : 'Kritische Wahl';

  const summary =
    ratingLabel === 'Idealer Spielführer'
      ? 'Hohe Akzeptanz, klare Rolle und starke Präsenz in der Kabine.'
      : ratingLabel === 'Solide Wahl'
        ? 'Gute Führungseigenschaften – wird von der Mannschaft getragen.'
        : ratingLabel === 'Bedingt geeignet'
          ? (player.acclimationWeeksRemaining ?? 0) > 0
            ? 'Noch in der Eingewöhnungsphase – als Kapitän verfrüht.'
            : player.age <= 21
              ? 'Sehr jung für die Kapitänsbinde – weniger Erfahrung in Druckphasen.'
              : 'Eingeschränktes Standing oder unsichere Startelf-Rolle.'
          : 'Risiko für die Kabinen-Chemie – sollte eher nicht Kapitän sein.';

  return {
    playerId: player.id,
    leadershipScore,
    roleFitScore,
    lockerFitScore,
    totalScore,
    ratingLabel,
    summary,
    reasons,
  };
}

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export function getTeamDinnerCost(club: Club, pkg: 'STANDARD' | 'GALA' = 'STANDARD'): number {
  const base = club.tier === 1 ? 85000 : club.tier === 2 ? 38000 : club.tier === 3 ? 20000 : 12000;
  return pkg === 'GALA' ? Math.round(base * 1.8) : base;
}

/**
 * Vereinfachte Kabinen-Hierarchie (v0.4.0):
 * Keine Sprachgruppen/Cliquen mehr — Fokus auf Kapitän, Vize-Kapitän, Moral & Teamchemie.
 */
export function computeDressingRoom(
  club: Club,
  state: GameState,
  prevCohesion?: number
): DressingRoomState {
  const squad = club.rosterIds
    .map((id) => state.players[id])
    .filter(Boolean)
    .filter((p) => !state.reserveTeam?.playerIds.includes(p.id));

  const sortedByLead = [...squad].sort(
    (a, b) => b.attributes.overall + b.age * 1.1 - (a.attributes.overall + a.age * 1.1)
  );
  const captainId =
    club.tactics.captainId && state.players[club.tactics.captainId]
      ? club.tactics.captainId
      : sortedByLead[0]?.id ?? null;
  const viceId =
    club.tactics.viceCaptainId && state.players[club.tactics.viceCaptainId]
      ? club.tactics.viceCaptainId
      : sortedByLead.find((p) => p.id !== captainId)?.id ?? null;

  const leaderIds = [captainId, viceId].filter((id): id is string => Boolean(id));

  const starterIds = new Set(Object.values(club.tactics.lineup).filter(Boolean));
  const troublemakerIds = squad
    .filter((p) => p.morale < 56 || (p.guaranteedStarter && !starterIds.has(p.id)))
    .slice(0, 3)
    .map((p) => p.id);

  const avgMorale =
    squad.length > 0
      ? squad.reduce((s, p) => s + p.morale, 0) / squad.length
      : 72;
  const captainBoost =
    captainId && state.players[captainId]
      ? Math.round((evaluateCaptainCompatibility(state.players[captainId], club, state).totalScore - 62) * 0.22)
      : 0;
  const targetCohesion = Math.round(
    Math.max(25, Math.min(98, avgMorale - troublemakerIds.length * 5 + captainBoost))
  );
  const cohesion =
    prevCohesion !== undefined
      ? Math.round(prevCohesion * 0.65 + targetCohesion * 0.35)
      : targetCohesion;

  return {
    cohesion,
    leaderIds,
    troublemakerIds,
    cliques: [],
    lastActionMatchday: state.dressingRoom?.lastActionMatchday,
    lastTeamDinnerMatchday: state.dressingRoom?.lastTeamDinnerMatchday,
  };
}

export function setClubCaptains(
  state: GameState,
  captainId: string | null,
  viceCaptainId: string | null
): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  const players = { ...state.players };
  const oldCaptainId = club.tactics.captainId;

  if (oldCaptainId && oldCaptainId !== captainId && players[oldCaptainId]) {
    players[oldCaptainId] = {
      ...players[oldCaptainId],
      morale: Math.max(20, players[oldCaptainId].morale - 8),
    };
  }
  if (captainId && captainId !== oldCaptainId && players[captainId]) {
    players[captainId] = {
      ...players[captainId],
      morale: Math.min(100, players[captainId].morale + 6),
    };
  }

  const safeVice = viceCaptainId && viceCaptainId !== captainId ? viceCaptainId : null;
  const updatedClub: Club = {
    ...club,
    tactics: {
      ...club.tactics,
      captainId,
      viceCaptainId: safeVice,
    },
  };
  const nextState: GameState = {
    ...state,
    clubs: { ...state.clubs, [clubId]: updatedClub },
    players,
  };
  nextState.dressingRoom = computeDressingRoom(updatedClub, nextState, state.dressingRoom?.cohesion);
  return nextState;
}

export function holdTeamDinner(
  state: GameState,
  pkg: 'STANDARD' | 'GALA' = 'STANDARD'
): {
  state: GameState;
  error?: string;
  cost?: number;
  moraleDelta?: number;
  cohesionDelta?: number;
  freshnessDelta?: number;
  outcome?: 'DURCHBRUCH' | 'NEUTRAL' | 'KATER';
  headline?: string;
} {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const lastMd = state.dressingRoom.lastTeamDinnerMatchday ?? state.dressingRoom.lastActionMatchday;
  if (lastMd !== undefined && state.currentMatchday - lastMd < 4 && state.currentMatchday >= lastMd) {
    const nextAllowed = lastMd + 4;
    return { state, error: `Teamabend erst wieder ab Spieltag ${nextAllowed} möglich (Cooldown).` };
  }
  const club = state.clubs[clubId];
  const cost = getTeamDinnerCost(club, pkg);
  if (club.transferBudget < cost) {
    return { state, error: `Budget reicht nicht aus (${cost.toLocaleString('de-DE')} € benötigt).` };
  }

  // Deterministic outcome spectrum: DURCHBRUCH / NEUTRAL / KATER
  const squad = club.rosterIds.map((id) => state.players[id]).filter(Boolean);
  const partyRiskCount = squad.filter((p) => p.personality === 'Rampensau' || p.personality === 'Hitzkopf').length;
  const capPlayer = club.tactics.captainId ? state.players[club.tactics.captainId] : null;
  const capScore = capPlayer ? evaluateCaptainCompatibility(capPlayer, club, state).totalScore : 60;

  let seed = 0;
  const key = `dinner-${club.id}-${state.currentMatchday}-${pkg}`;
  for (let i = 0; i < key.length; i++) {
    seed = (Math.imul(seed, 31) + key.charCodeAt(i)) >>> 0;
  }
  const roll = (seed % 100) / 100;
  const breakthroughThreshold = Math.min(0.68, 0.36 + (capScore >= 75 ? 0.14 : 0) + (pkg === 'GALA' ? 0.08 : 0));
  const hangoverThreshold = Math.min(0.32, 0.16 + partyRiskCount * 0.025 + (pkg === 'GALA' ? 0.04 : 0));

  const outcome: 'DURCHBRUCH' | 'NEUTRAL' | 'KATER' =
    roll < breakthroughThreshold
      ? 'DURCHBRUCH'
      : roll > 1 - hangoverThreshold
        ? 'KATER'
        : 'NEUTRAL';

  const moraleDelta =
    outcome === 'DURCHBRUCH' ? (pkg === 'GALA' ? 12 : 8) : outcome === 'KATER' ? 2 : pkg === 'GALA' ? 6 : 4;
  const cohesionDelta =
    outcome === 'DURCHBRUCH' ? (pkg === 'GALA' ? 14 : 10) : outcome === 'KATER' ? -1 : pkg === 'GALA' ? 7 : 5;
  const freshnessDelta = outcome === 'KATER' ? -5 : 0;
  const headline =
    outcome === 'DURCHBRUCH'
      ? 'Durchbruch: Der Teamabend schweißt die Kabine außergewöhnlich eng zusammen!'
      : outcome === 'KATER'
        ? 'Kater-Stimmung: Lange Nacht – leichte Müdigkeit in den Beinen.'
        : 'Neutral: Solider, entspannter Abend ohne größere Ausschläge.';

  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p) continue;
    players[pid] = {
      ...p,
      morale: Math.max(20, Math.min(100, p.morale + moraleDelta)),
      freshness: Math.max(30, Math.min(100, p.freshness + freshnessDelta)),
    };
  }
  return {
    cost,
    moraleDelta,
    cohesionDelta,
    freshnessDelta,
    outcome,
    headline,
    state: {
      ...state,
      players,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - cost } },
      dressingRoom: {
        ...state.dressingRoom,
        cohesion: Math.max(25, Math.min(100, state.dressingRoom.cohesion + cohesionDelta)),
        lastActionMatchday: state.currentMatchday,
        lastTeamDinnerMatchday: state.currentMatchday,
      },
      logbook: [
        {
          id: `log-dinner-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `${pkg === 'GALA' ? 'Großer Teamabend (Gala)' : 'Teamabend'} — ${outcome}`,
          description: `${headline} Kosten: ${cost.toLocaleString('de-DE')} €. Effekt: Moral +${moraleDelta}%, Teamchemie ${cohesionDelta >= 0 ? `+${cohesionDelta}` : cohesionDelta}%${freshnessDelta < 0 ? `, Energie ${freshnessDelta}%` : ''}.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

/**
 * Aktualisiert Ersatzbank- und Tribünen-Moral nach einem Ligaspiel.
 */
export function applySquadPlayingTimeMorale(
  state: GameState,
  clubId: string,
  playedStarterIds: string[]
): GameState {
  const club = state.clubs[clubId];
  if (!club) return state;
  const starterSet = new Set(playedStarterIds);
  const benchSet = new Set(club.tactics.bench);
  const reserveSet = new Set(state.reserveTeam?.playerIds ?? []);
  const players = { ...state.players };

  for (const pid of club.rosterIds) {
    if (reserveSet.has(pid)) continue;
    const p = players[pid];
    if (!p || p.injuryDaysRemaining > 0 || p.suspensionMatches > 0) continue;

    if (starterSet.has(pid)) {
      players[pid] = {
        ...p,
        consecutiveBenchMatches: 0,
        consecutiveTribuneMatches: 0,
        morale: Math.min(100, p.morale + 1),
      };
    } else if (benchSet.has(pid)) {
      const nextBench = (p.consecutiveBenchMatches ?? 0) + 1;
      const isExpectedStarter =
        Boolean(p.guaranteedStarter) ||
        p.promisedRole === 'Schlüsselspieler' ||
        p.promisedRole === 'Stammspieler' ||
        p.attributes.overall >= 65;
      const threshold = p.personality === 'Loyal' || p.personality === 'Profi' ? 3 : 2;
      const drop =
        isExpectedStarter && nextBench >= threshold
          ? p.personality === 'Söldner' || p.personality === 'Rampensau'
            ? 5
            : p.personality === 'Loyal' || p.personality === 'Profi'
              ? 2
              : 3
          : 0;
      players[pid] = {
        ...p,
        consecutiveBenchMatches: nextBench,
        consecutiveTribuneMatches: 0,
        morale: Math.max(20, p.morale - drop),
      };
    } else {
      const nextTribune = (p.consecutiveTribuneMatches ?? 0) + 1;
      const threshold = p.personality === 'Profi' ? 3 : 2;
      const drop =
        nextTribune >= threshold
          ? p.personality === 'Rampensau' || p.personality === 'Hitzkopf'
            ? 7
            : p.personality === 'Profi'
              ? 3
              : 5
          : 1;
      players[pid] = {
        ...p,
        consecutiveBenchMatches: 0,
        consecutiveTribuneMatches: nextTribune,
        morale: Math.max(20, p.morale - drop),
      };
    }
  }

  return { ...state, players };
}

export function talkToPlayerRole(state: GameState, playerId: string): GameState {
  const p = state.players[playerId];
  if (!p) return state;
  const players = {
    ...state.players,
    [playerId]: { ...p, morale: Math.min(100, p.morale + 10) },
  };
  return {
    ...state,
    players,
    dressingRoom: {
      ...state.dressingRoom,
      cohesion: Math.min(100, state.dressingRoom.cohesion + 3),
      troublemakerIds: state.dressingRoom.troublemakerIds.filter((id) => id !== playerId),
    },
  };
}

export function maybeGenerateMediaEvent(state: GameState): MediaScandalEvent | null {
  if (state.activeMediaEvent && !state.activeMediaEvent.resolved) {
    return state.activeMediaEvent;
  }
  const clubId = state.manager.currentClubId;
  if (!clubId) return null;
  const club = state.clubs[clubId];

  if (state.dressingRoom.cohesion < 58 && state.currentMatchday % 2 === 0) {
    return {
      id: `media-leak-${state.currentMatchday}`,
      date: state.currentDate,
      type: 'KABINEN_LEAK',
      headline: `Maulwurf bei ${club.shortName}? Kabinen-Interna geleakt`,
      description: `Ein Boulevardblatt veröffentlicht Details über Unzufriedenheit innerhalb der Mannschaft von ${club.name}.`,
      resolved: false,
      options: [
        {
          id: 'open',
          label: 'Transparent aufklären',
          quote: 'Wir reden intern offen über alles – kein Thema wird totgeschwiegen.',
          moraleDelta: 4,
          cohesionDelta: 6,
          fanDelta: 2,
          boardDelta: 2,
        },
        {
          id: 'hard',
          label: 'Konsequenzen androhen',
          quote: 'Wer Interna weitergibt, fliegt aus dem Kader.',
          moraleDelta: -4,
          cohesionDelta: -3,
          fanDelta: 4,
          boardDelta: 5,
        },
        {
          id: 'ignore',
          label: 'Ruhig abblocken',
          quote: 'Solchen Boulevard-Spekulationen geben wir keine Bühne.',
          moraleDelta: 1,
          cohesionDelta: 2,
          fanDelta: -1,
          boardDelta: 3,
        },
      ],
    };
  }

  if (state.board.confidence < 45 && state.currentMatchday >= 4) {
    return {
      id: `media-pressure-${state.currentMatchday}`,
      date: state.currentDate,
      type: 'TRAINER_DRUCK',
      headline: `Unruhe im Umfeld: Diskussionen über den Kurs bei ${club.shortName}`,
      description: `Medien spekulieren nach durchwachsenen Wochen über die Zukunft der sportlichen Leitung.`,
      resolved: false,
      options: [
        {
          id: 'focus',
          label: 'Auf Ergebnisse fokussieren',
          quote: 'Wir antworten auf dem Platz, nicht in Schlagzeilen.',
          moraleDelta: 2,
          cohesionDelta: 3,
          fanDelta: 3,
          boardDelta: 3,
        },
        {
          id: 'shield',
          label: 'Team in Schutz nehmen',
          quote: 'Kritik bitte an mich, die Mannschaft arbeitet fantastisch.',
          moraleDelta: 7,
          cohesionDelta: 5,
          fanDelta: 4,
          boardDelta: -1,
        },
        {
          id: 'demand',
          label: 'Mehr Einsatz fordern',
          quote: 'Jeder Einzelne muss ab morgen mehr liefern.',
          moraleDelta: -3,
          cohesionDelta: -2,
          fanDelta: 5,
          boardDelta: 5,
        },
      ],
    };
  }

  return null;
}

export function triggerRefereeCriticism(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  const fine = club.tier === 1 ? 25000 : club.tier === 2 ? 12000 : 4000;
  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    if (players[pid]) players[pid] = { ...players[pid], morale: Math.min(100, players[pid].morale + 5) };
  }
  const withFans = applyClubFanDelta(
    {
      ...state,
      players,
      clubs: {
        ...state.clubs,
        [clubId]: {
          ...club,
          transferBudget: club.transferBudget - fine,
        },
      },
      board: { ...state.board, confidence: Math.max(0, state.board.confidence - 4) },
      logbook: [
        {
          id: `log-refcrit-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'BOARD',
          title: 'Schiedsrichter-Schelte geäußert',
          description: `Öffentliche Kritik an der Schiedsrichterleistung kostet ${fine.toLocaleString('de-DE')} € Verbandsstrafe.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
    clubId,
    6
  );
  return withFans;
}

export function answerMediaScandalEvent(state: GameState, optionId: string): GameState {
  const ev = state.activeMediaEvent;
  if (!ev || ev.resolved) return state;
  const opt = ev.options.find((o) => o.id === optionId);
  if (!opt) return state;
  const clubId = state.manager.currentClubId;
  const clubs = { ...state.clubs };
  const players = { ...state.players };
  if (clubId && clubs[clubId]) {
    const club = clubs[clubId];
    clubs[clubId] = {
      ...club,
      fanApproval: Math.max(5, Math.min(100, club.fanApproval + opt.fanDelta)),
      transferBudget: club.transferBudget + (opt.budgetDelta ?? 0),
    };
    for (const pid of club.rosterIds) {
      if (players[pid]) {
        players[pid] = {
          ...players[pid],
          morale: Math.max(20, Math.min(100, players[pid].morale + opt.moraleDelta)),
        };
      }
    }
  }
  const base: GameState = {
    ...state,
    clubs,
    players,
    board: {
      ...state.board,
      confidence: Math.max(0, Math.min(100, state.board.confidence + opt.boardDelta)),
    },
    dressingRoom: {
      ...state.dressingRoom,
      cohesion: Math.max(20, Math.min(100, state.dressingRoom.cohesion + opt.cohesionDelta)),
    },
    activeMediaEvent: { ...ev, resolved: true },
  };
  return clubId ? applyClubFanDelta(base, clubId, opt.fanDelta) : base;
}

/**
 * Disziplin-, Skandal- und Doping-/Verstoß-System (v0.4.0)
 */
export function maybeGenerateDisciplineCase(state: GameState): DisciplineCase | null {
  if (state.activeDisciplineCase && !state.activeDisciplineCase.resolved) {
    return state.activeDisciplineCase;
  }
  const clubId = state.manager.currentClubId;
  if (!clubId) return null;
  const club = state.clubs[clubId];
  if (!club || club.rosterIds.length === 0) return null;

  const md = state.currentMatchday;
  const roll = (md * 53 + club.name.length * 17) % 100;
  if (md < 3 || roll >= 14) return null;

  const playerId = club.rosterIds[(md * 7 + roll) % club.rosterIds.length];
  const p = state.players[playerId];
  if (!p) return null;

  if (roll < 3) {
    return {
      id: `disc-dop-${md}-${p.id}`,
      date: state.currentDate,
      playerId: p.id,
      severity: 'DOPING_VERSTOSS',
      headline: `Auffällige Trainingskontrolle bei ${p.firstName} ${p.lastName}`,
      description: `Bei einer internen Probe von ${p.firstName} ${p.lastName} wurde eine nicht gemeldete Substanz festgestellt. Melden Sie den Fall offiziell oder riskieren Sie eine Vertuschung?`,
      resolved: false,
    };
  }
  if (roll < 8) {
    return {
      id: `disc-sk-${md}-${p.id}`,
      date: state.currentDate,
      playerId: p.id,
      severity: 'SKANDAL',
      headline: `Nachtleben-Eklat um ${p.firstName} ${p.lastName}`,
      description: `Fotos zeigen ${p.lastName} zwei Tage vor dem Spiel spät abends in einem Club. Die Presse steht bereits vor dem Trainingsgelände.`,
      resolved: false,
    };
  }
  return {
    id: `disc-ds-${md}-${p.id}`,
    date: state.currentDate,
    playerId: p.id,
    severity: 'DISZIPLIN',
    headline: `Trainingsverstoß: ${p.firstName} ${p.lastName}`,
    description: `${p.firstName} ${p.lastName} erschien unentschuldigt 45 Minuten zu spät zum Vormittagstraining.`,
    resolved: false,
  };
}

export function resolveDisciplineCase(
  state: GameState,
  action: 'FINE' | 'SUSPEND' | 'REPORT_OFFICIAL' | 'COVER_UP'
): { state: GameState; summary: string; exposed?: boolean } {
  const dc = state.activeDisciplineCase;
  if (!dc || dc.resolved) return { state, summary: 'Kein offener Fall.' };
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, summary: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const player = state.players[dc.playerId];
  if (!player) {
    return { state: { ...state, activeDisciplineCase: { ...dc, resolved: true } }, summary: 'Fall geschlossen.' };
  }

  const season = formatSeasonLabel(state.seasonStartYear);
  let nextBudget = club.transferBudget;
  let nextFan = club.fanApproval;
  let nextBoard = state.board.confidence;
  let nextCohesion = state.dressingRoom.cohesion;
  const nextPlayer = { ...player };
  let summary = '';
  let exposed = false;

  if (action === 'FINE') {
    const fine = club.tier === 1 ? 40000 : club.tier === 2 ? 18000 : club.tier === 3 ? 9000 : 5000;
    nextBudget += fine;
    nextPlayer.morale = Math.max(20, nextPlayer.morale - 6);
    nextCohesion = Math.min(100, nextCohesion + 2);
    summary = `Geldstrafe (${fine.toLocaleString('de-DE')} € in die Vereinskasse) gegen ${player.lastName} verhängt.`;
  } else if (action === 'SUSPEND') {
    nextPlayer.suspensionMatches += 2;
    nextPlayer.morale = Math.max(20, nextPlayer.morale - 14);
    nextBoard = Math.min(100, nextBoard + 4);
    summary = `${player.lastName} wurde für 2 Spiele intern suspendiert (Vorstand +4).`;
  } else if (action === 'REPORT_OFFICIAL') {
    nextPlayer.suspensionMatches += 5;
    nextBoard = Math.min(100, nextBoard + 6);
    nextFan = Math.min(100, nextFan + 3);
    summary = `Fall sauber beim Verband gemeldet: ${player.lastName} erhält 5 Spiele Sperre, Verein bleibt straffrei.`;
  } else {
    const roll = (state.currentMatchday * 41 + player.lastName.length * 19 + club.name.length) % 100;
    exposed = roll < 45;
    if (exposed) {
      nextBoard = Math.max(0, nextBoard - 18);
      nextFan = Math.max(5, nextFan - 15);
      nextBudget -= 120000;
      nextPlayer.suspensionMatches += 8;
      summary = `VERTUSCHUNG AUFGEDECKT! Mega-Skandal: -120.000 € Strafe, Vorstand -18%, Fans -15%, ${player.lastName} 8 Spiele gesperrt!`;
    } else {
      nextPlayer.morale = Math.min(100, nextPlayer.morale + 5);
      summary = `Vertuschung blieb vorerst unentdeckt – ${player.lastName} bleibt spielberechtigt.`;
    }
  }

  const fanDelta = nextFan - club.fanApproval;
  let nextState: GameState = {
    ...state,
    clubs: {
      ...state.clubs,
      [clubId]: {
        ...club,
        transferBudget: nextBudget,
        reputation: exposed ? Math.max(15, club.reputation - 2) : club.reputation,
      },
    },
    players: { ...state.players, [player.id]: nextPlayer },
    board: { ...state.board, confidence: nextBoard },
    dressingRoom: { ...state.dressingRoom, cohesion: nextCohesion },
    activeDisciplineCase: { ...dc, resolved: true },
    logbook: [
      {
        id: `log-disc-${Date.now()}`,
        date: state.currentDate,
        season,
        category: 'BOARD',
        title: exposed
          ? `SKANDAL: Vertuschung aufgeflogen (${player.lastName})`
          : `Disziplinarfall geklärt: ${player.lastName}`,
        description: summary,
        clubId,
      },
      ...state.logbook,
    ],
  };

  // Konsequenzen auf Ultras/Fanclubs/Mitgliederrat & Sponsor-Skandalklauseln
  const gov = nextState.governance ?? createInitialGovernanceState(club);
  const moodAdjust = (id: string) => {
    if (exposed) return id === 'MITGLIEDERRAT' ? -18 : id === 'FANCLUBS_FAMILIEN' ? -14 : -12;
    if (action === 'REPORT_OFFICIAL') return id === 'MITGLIEDERRAT' ? 5 : 2;
    if (action === 'SUSPEND') return id === 'MITGLIEDERRAT' ? 3 : 1;
    if (action === 'FINE' && dc.severity === 'SKANDAL') return id === 'ULTRAS_KURVE' ? -2 : -4;
    return 0;
  };
  const nextFactions = gov.factions.map((f) => ({
    ...f,
    mood: Math.max(5, Math.min(100, f.mood + moodAdjust(f.id))),
  }));
  const nextUltrasMood = nextFactions.find((f) => f.id === 'ULTRAS_KURVE')?.mood ?? 65;
  nextState = {
    ...nextState,
    governance: {
      ...gov,
      factions: nextFactions,
      ultrasBoycottActive: nextUltrasMood < 28,
    },
  };

  if (exposed) {
    const exitRes = triggerSponsorExitClauses(nextState, 'SKANDAL');
    nextState = exitRes.state;
    if (exitRes.terminatedNames.length > 0) {
      summary += ` Sponsor-Sonderkündigung: ${exitRes.terminatedNames.join(', ')}.`;
    }
  }

  return {
    exposed,
    summary,
    state: fanDelta !== 0 ? applyClubFanDelta(nextState, clubId, fanDelta) : nextState,
  };
}

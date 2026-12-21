import type {
  Club,
  DisciplineCase,
  DressingRoomState,
  GameState,
  MediaScandalEvent,
} from '../types';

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
      ? Math.max(
          -4,
          Math.min(
            8,
            Math.round(
              (state.players[captainId].age - 22) * 0.6 +
                (state.players[captainId].morale - 60) * 0.1
            )
          )
        )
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
): { state: GameState; error?: string; cost?: number; moraleDelta?: number; cohesionDelta?: number } {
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

  const moraleDelta = pkg === 'GALA' ? 9 : 5;
  const cohesionDelta = pkg === 'GALA' ? 12 : 7;

  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p) continue;
    players[pid] = { ...p, morale: Math.min(100, p.morale + moraleDelta) };
  }
  return {
    cost,
    moraleDelta,
    cohesionDelta,
    state: {
      ...state,
      players,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - cost } },
      dressingRoom: {
        ...state.dressingRoom,
        cohesion: Math.min(100, state.dressingRoom.cohesion + cohesionDelta),
        lastActionMatchday: state.currentMatchday,
        lastTeamDinnerMatchday: state.currentMatchday,
      },
      logbook: [
        {
          id: `log-dinner-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: pkg === 'GALA' ? 'Großer Teamabend (Gala)' : 'Teamabend durchgeführt',
          description: `Kosten: ${cost.toLocaleString('de-DE')} € aus dem Budget. Effekt: Moral +${moraleDelta}%, Teamchemie +${cohesionDelta}%.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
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
  return {
    ...state,
    players,
    clubs: {
      ...state.clubs,
      [clubId]: {
        ...club,
        transferBudget: club.transferBudget - fine,
        fanApproval: Math.min(100, club.fanApproval + 6),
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
        description: `Öffentliche Kritik kostet ${fine.toLocaleString('de-DE')} € Verbandsstrafe und Vorstand-Vertrauen (-4%), pusht aber Fans (+6%) und Team-Trotz (+5% Moral).`,
        clubId,
      },
      ...state.logbook,
    ],
  };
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
  return {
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

  return {
    exposed,
    summary,
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: nextBudget, fanApproval: nextFan } },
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
    },
  };
}

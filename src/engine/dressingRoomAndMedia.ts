import type {
  Club,
  DressingRoomState,
  GameState,
  LockerClique,
  MediaScandalEvent,
} from '../types';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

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
  const leaderIds = sortedByLead.slice(0, 3).map((p) => p.id);

  const starterIds = new Set(Object.values(club.tactics.lineup).filter(Boolean));
  const troublemakerIds = squad
    .filter((p) => p.morale < 56 || (p.guaranteedStarter && !starterIds.has(p.id)))
    .slice(0, 3)
    .map((p) => p.id);

  // Language / culture cliques
  const groups = new Map<string, string[]>();
  for (const p of squad) {
    const culture = state.countries[p.nationalityCode]?.nameCulture ?? 'DE';
    const key =
      culture === 'DE'
        ? 'Deutschsprachige Gruppe'
        : culture === 'ES' || culture === 'LATAM' || culture === 'PT' || culture === 'BR'
          ? 'Iberisch / Südamerika'
          : culture === 'WEST_AFRICA' || culture === 'NORTH_AFRICA' || culture === 'FR'
            ? 'Frankophon / Afrika'
            : 'Internationales Team';
    const list = groups.get(key) ?? [];
    list.push(p.id);
    groups.set(key, list);
  }

  const cliques: LockerClique[] = Array.from(groups.entries())
    .filter(([, ids]) => ids.length >= 2)
    .map(([label, playerIds], idx) => {
      const avgMood = Math.round(
        playerIds.reduce((s, id) => s + (state.players[id]?.morale ?? 70), 0) / playerIds.length
      );
      return { id: `clq-${idx}`, label, playerIds, mood: avgMood };
    });

  const avgMorale =
    squad.length > 0
      ? squad.reduce((s, p) => s + p.morale, 0) / squad.length
      : 72;
  const targetCohesion = Math.round(
    Math.max(25, Math.min(98, avgMorale - troublemakerIds.length * 6 + leaderIds.length * 2))
  );
  const cohesion =
    prevCohesion !== undefined
      ? Math.round(prevCohesion * 0.65 + targetCohesion * 0.35)
      : targetCohesion;

  return {
    cohesion,
    leaderIds,
    troublemakerIds,
    cliques,
    lastActionMatchday: state.dressingRoom?.lastActionMatchday,
  };
}

export function holdTeamDinner(state: GameState): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  if (state.dressingRoom.lastActionMatchday === state.currentMatchday) {
    return { state, error: 'An diesem Spieltag wurde bereits eine Team-Maßnahme durchgeführt.' };
  }
  const club = state.clubs[clubId];
  const cost = club.tier === 1 ? 35000 : club.tier === 2 ? 15000 : 5000;
  if (club.transferBudget < cost) {
    return { state, error: `Benötigt ${cost.toLocaleString('de-DE')} € Teamkasse/Budget.` };
  }

  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p) continue;
    players[pid] = { ...p, morale: Math.min(100, p.morale + 5) };
  }
  return {
    state: {
      ...state,
      players,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - cost } },
      dressingRoom: {
        ...state.dressingRoom,
        cohesion: Math.min(100, state.dressingRoom.cohesion + 9),
        lastActionMatchday: state.currentMatchday,
      },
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

  // Low cohesion triggers Kabinen-Leak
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
          quote: 'Wer Interna weitergibt, hat im Kader nichts verloren.',
          moraleDelta: -4,
          cohesionDelta: 2,
          fanDelta: 1,
          boardDelta: 5,
        },
        {
          id: 'ignore',
          label: 'Abwiegeln',
          quote: 'Das sind Nebengeräusche, wir konzentrieren uns auf den Fußball.',
          moraleDelta: 0,
          cohesionDelta: -2,
          fanDelta: -1,
          boardDelta: 0,
        },
      ],
    };
  }

  // Winless streak triggers Trainer-Druck
  if (state.board.consecutiveWinless >= 3) {
    return {
      id: `media-press-${state.currentMatchday}`,
      date: state.currentDate,
      type: 'TRAINER_DRUCK',
      headline: `Stimmen werden lauter: Druck auf ${state.manager.name} wächst`,
      description: `Nach ${state.board.consecutiveWinless} sieglosen Spielen hinterfragen Experten die taktische Ausrichtung.`,
      resolved: false,
      options: [
        {
          id: 'defend',
          label: 'Kurs verteidigen',
          quote: 'Wir stehen voll hinter unserem Konzept – die Ergebnisse werden kommen.',
          moraleDelta: 3,
          cohesionDelta: 2,
          fanDelta: 1,
          boardDelta: -1,
        },
        {
          id: 'humble',
          label: 'Selbstkritik zeigen',
          quote: 'Wir nehmen die Kritik an und arbeiten ab sofort an konkreten Korrekturen.',
          moraleDelta: 1,
          cohesionDelta: 2,
          fanDelta: 4,
          boardDelta: 4,
        },
      ],
    };
  }

  // Periodic rumor
  if (state.currentMatchday % 5 === 0) {
    return {
      id: `media-rumor-${state.currentMatchday}`,
      date: state.currentDate,
      type: 'GERUECHT',
      headline: `Medien-Gerücht: Umbruch im Umfeld von ${club.name}?`,
      description: 'Lokale Reporter spekulieren über Unruhe vor dem nächsten wichtigen Spiel.',
      resolved: false,
      options: [
        {
          id: 'calm',
          label: 'Souverän dementieren',
          quote: 'Daran ist nichts dran. Unsere Mannschaft arbeitet fokussiert.',
          moraleDelta: 2,
          cohesionDelta: 3,
          fanDelta: 2,
          boardDelta: 2,
        },
        {
          id: 'attack',
          label: 'Presse scharf kritisieren',
          quote: 'Solche Geschichten helfen niemandem und sind frei erfunden.',
          moraleDelta: 4,
          cohesionDelta: 4,
          fanDelta: 3,
          boardDelta: -3,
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
  const fine = club.tier === 1 ? 25000 : club.tier === 2 ? 10000 : 3000;
  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (p) players[pid] = { ...p, morale: Math.min(100, p.morale + 3) };
  }
  return {
    ...state,
    players,
    clubs: {
      ...state.clubs,
      [clubId]: {
        ...club,
        transferBudget: club.transferBudget - fine,
        fanApproval: Math.min(100, club.fanApproval + 5),
      },
    },
    board: {
      ...state.board,
      confidence: Math.max(0, state.board.confidence - 4),
    },
    activeMediaEvent: {
      id: `media-ref-${Date.now()}`,
      date: state.currentDate,
      type: 'SCHIEDSRICHTER_SCHELTE',
      headline: `DFB-Geldstrafe nach Schiedsrichter-Schelte (${fine.toLocaleString('de-DE')} €)`,
      description: 'Ihre deutlichen Worte nach dem letzten Spiel sorgen für Trotzreaktion in der Mannschaft, kosten den Verein aber eine Strafe.',
      resolved: true,
      options: [],
    },
    logbook: [
      {
        id: `log-refcrit-${Date.now()}`,
        date: state.currentDate,
        season: formatSeasonLabel(state.seasonStartYear),
        category: 'BOARD',
        title: 'Schiedsrichter-Schelte',
        description: `Geldstrafe: ${fine.toLocaleString('de-DE')} €. Fans stehen hinter Ihnen (+5), Vorstand leicht verärgert (-4).`,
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
      const p = players[pid];
      if (p) players[pid] = { ...p, morale: Math.max(20, Math.min(100, p.morale + opt.moraleDelta)) };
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
      cohesion: Math.max(15, Math.min(100, state.dressingRoom.cohesion + opt.cohesionDelta)),
    },
    activeMediaEvent: { ...ev, resolved: true },
  };
}

import type {
  Club,
  FriendlyOpponentTier,
  GameState,
  HistoricalMilestoneEntry,
  LiveMatchSession,
  MediaColumnEntry,
  OpponentBriefing,
  Player,
  PreseasonEventsState,
} from '../types';
import { advanceClubFormationFamiliarity } from './tactics';
import { applyClubFanDelta, createInitialGovernanceState, createInitialMerchandising } from './financeAndSponsors';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

function hashCode(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function referenceMarketValue(p: Player, clubTier: number): number {
  const ovrFactor = Math.pow(Math.max(0.4, (p.attributes.overall - 36) / 38), 2.55);
  const ageMult = p.age <= 21 ? 1.38 : p.age <= 25 ? 1.2 : p.age <= 29 ? 1.0 : p.age <= 32 ? 0.72 : 0.45;
  const tierBase = clubTier === 1 ? 4500000 : clubTier === 2 ? 950000 : clubTier === 3 ? 280000 : 95000;
  return Math.max(15000, Math.round((tierBase * ovrFactor * ageMult) / 5000) * 5000);
}

export function createInitialPreseasonEvents(): PreseasonEventsState {
  return {
    friendliesPlayedThisWindow: 0,
    history: [],
  };
}

export function buildOpponentPreMatchBriefing(
  state: GameState,
  opponentClubId: string
): OpponentBriefing | null {
  const opp = state.clubs[opponentClubId];
  if (!opp) return null;
  const league = state.leagues[opp.leagueId];
  const rowIdx = league?.table.findIndex((r) => r.clubId === opp.id) ?? -1;
  const row = rowIdx >= 0 ? league!.table[rowIdx] : null;
  const recentFormLabel =
    row && row.form.length > 0 ? row.form.slice(-5).join('-') : 'Saisonstart';

  const roster = opp.rosterIds
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p))
    .sort((a, b) => b.seasonStats.goals - a.seasonStats.goals || b.attributes.overall - a.attributes.overall);
  const keyPlayer = roster[0];
  const keyPlayerName = keyPlayer ? `${keyPlayer.firstName} ${keyPlayer.lastName}` : 'Kollektiv';
  const keyPlayerInfo = keyPlayer
    ? `${keyPlayer.primaryPosition}, OVR ${keyPlayer.attributes.overall}${keyPlayer.seasonStats.goals > 0 ? `, ${keyPlayer.seasonStats.goals} Tore` : ''}`
    : 'Keine Einzeldaten';

  const avgDef =
    roster.filter((p) => ['IV', 'LV', 'RV'].includes(p.primaryPosition)).reduce((s, p) => s + p.attributes.defending, 0) /
    Math.max(1, roster.filter((p) => ['IV', 'LV', 'RV'].includes(p.primaryPosition)).length);
  const avgPace =
    roster.reduce((s, p) => s + p.attributes.pace, 0) / Math.max(1, roster.length);

  const style = opp.tactics.style;
  let strengthHint = 'Ausgeglichener Kader ohne klare Einzelspitze.';
  let vulnerabilityHint = 'Gelegentliche Abstimmungsprobleme bei schnellen Seitenwechseln.';
  let tacticalTip = 'Kompakt stehen und zweite Bälle im Zentrum gewinnen.';

  if (style === 'Gegenpressing') {
    strengthHint = 'Aggressives Anlaufen und schnelle Ballgewinne im Mittelfeld.';
    vulnerabilityHint = 'Anfällig für lange Bälle hinter die hochstehende Abwehrlinie.';
    tacticalTip = 'Direktes Umschalten / Konter nutzen, Passrisiko im Aufbau reduzieren.';
  } else if (style === 'Ballbesitz') {
    strengthHint = 'Hohe Passsicherheit und geduldige Spielkontrolle.';
    vulnerabilityHint = 'Schwerfällig bei hohem Pressing gegen die ersten beiden Ketten.';
    tacticalTip = 'Pressing phasenweise erhöhen und Flügel konsequent zustellen.';
  } else if (style === 'Konter') {
    strengthHint = 'Brandgefährliche Tiefenläufe nach eigenen Ballgewinnen.';
    vulnerabilityHint = 'Weniger Ideen gegen tief stehende, geduldige Gegner.';
    tacticalTip = 'Abwehrlinie nicht zu hoch ziehen und Restverteidigung absichern.';
  } else if (style === 'Abwehrriegel') {
    strengthHint = 'Sehr dichtes Zentrum und disziplinierte Raumaufteilung.';
    vulnerabilityHint = 'Geringe Entlastung und wenig Tempo im Gegenangriff.';
    tacticalTip = 'Breit über Flügelspiel agieren und mit Geduld Lücken erzwingen.';
  } else if (style === 'Flügelspiel') {
    strengthHint = 'Hohe Flankendichte über beide Außenbahnen.';
    vulnerabilityHint = 'Zentrale Überzahl oft nur schwach abgesichert.';
    tacticalTip = 'Im Zentrum kompakter staffeln und Außenbahnen doppeln.';
  } else if (avgPace >= avgDef + 4) {
    strengthHint = 'Überdurchschnittlich dynamisches Umschalt- und Laufspiel.';
  }

  return {
    opponentId: opp.id,
    opponentName: opp.name,
    formation: opp.tactics.formation,
    style,
    tableRank: rowIdx >= 0 ? rowIdx + 1 : null,
    points: row ? row.points : null,
    recentFormLabel,
    keyPlayerName,
    keyPlayerInfo,
    strengthHint,
    vulnerabilityHint,
    tacticalTip,
  };
}

export function getPreseasonEventWindowStatus(state: GameState): {
  canPlayFriendly: boolean;
  canHostSummerEvents: boolean;
  windowKey: string | null;
  windowLabel: string;
  friendliesPlayed: number;
  maxFriendlies: number;
  summerCupDone: boolean;
  openingFestivalDone: boolean;
} {
  const clubId = state.manager.currentClubId;
  const club = clubId ? state.clubs[clubId] : null;
  const league = club ? state.leagues[club.leagueId] : null;
  const roundsPerHalf = league ? Math.max(1, league.clubIds.length - 1) : 17;
  const winterStartMd = roundsPerHalf + 1;

  const myPlayed = league
    ? league.fixtures.filter((f) => f.played && (f.homeClubId === clubId || f.awayClubId === clubId)).length
    : 0;
  const winterStarted = league
    ? league.fixtures.some((f) => f.matchday === winterStartMd && f.played && (f.homeClubId === clubId || f.awayClubId === clubId))
    : false;

  const ps = state.preseasonEvents ?? createInitialPreseasonEvents();
  const isSummer = Boolean(state.summerBreak?.active || (state.currentMatchday === 1 && myPlayed === 0));
  const isWinter = !isSummer && state.currentMatchday === winterStartMd && !winterStarted;

  const windowKey = isSummer
    ? `S-${state.seasonStartYear}`
    : isWinter
      ? `W-${state.seasonStartYear}`
      : null;
  const friendliesPlayed = windowKey && ps.lastWindowKey === windowKey ? ps.friendliesPlayedThisWindow : 0;
  const maxFriendlies = 3;

  return {
    canPlayFriendly: Boolean(windowKey && friendliesPlayed < maxFriendlies),
    canHostSummerEvents: isSummer,
    windowKey,
    windowLabel: isSummer
      ? 'Sommervorbereitung offen'
      : isWinter
        ? `Winterpause offen (vor ST ${winterStartMd})`
        : 'Gesperrt im laufenden Spielbetrieb',
    friendliesPlayed,
    maxFriendlies,
    summerCupDone: ps.summerCupPlayedSeason === state.seasonStartYear,
    openingFestivalDone: ps.openingFestivalSeason === state.seasonStartYear,
  };
}

export function playPreseasonFriendly(
  state: GameState,
  tier: FriendlyOpponentTier
): { state: GameState; error?: string; headline?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const win = getPreseasonEventWindowStatus(state);
  const ps = state.preseasonEvents ?? createInitialPreseasonEvents();

  if (tier === 'SOMMER_CUP') {
    if (!win.canHostSummerEvents) {
      return { state, error: 'Das Sommer-Turnier ist nur in der Sommervorbereitung verfügbar.' };
    }
    if (win.summerCupDone) {
      return { state, error: 'Der Sommer-Cup wurde in dieser Vorbereitung bereits gespielt.' };
    }
  } else {
    if (!win.windowKey) {
      return { state, error: 'Testspiele sind nur in der Sommervorbereitung oder Winterpause möglich.' };
    }
    if (win.friendliesPlayed >= win.maxFriendlies) {
      return { state, error: `Maximal ${win.maxFriendlies} Testspiele pro Vorbereitungsfenster.` };
    }
  }

  const season = formatSeasonLabel(state.seasonStartYear);
  const h = hashCode(`${club.id}-${state.seasonStartYear}-${tier}-${win.friendliesPlayed}`);
  const scale = club.tier === 1 ? 8 : club.tier === 2 ? 3 : club.tier === 3 ? 1.4 : 0.7;

  let headline = '';
  let detail = '';
  let netBudgetDelta = 0;
  let rustDrop = 14;
  let famGain = 5;
  let formGain = 3;
  let moraleGain = 2;
  let fanGain = 0;

  if (tier === 'SOMMER_CUP') {
    const semiWin = (h % 100) < 62;
    const finalWin = (Math.floor(h / 7) % 100) < 55;
    const place = semiWin ? (finalWin ? '1. Platz (Turniersieg!)' : '2. Platz (Finale)') : finalWin ? '3. Platz' : '4. Platz';
    netBudgetDelta = Math.round(((place.startsWith('1') ? 85000 : place.startsWith('2') ? 55000 : 32000) * scale) / 1000) * 1000;
    headline = `Sommer-Cup: ${place}`;
    detail = `Starkes 4er-Vorbereitungsturnier vor heimischem Publikum. Einnahmen: +${netBudgetDelta.toLocaleString('de-DE')} €, deutlich bessere Eingespieltheit.`;
    rustDrop = 22;
    famGain = 9;
    formGain = 5;
    moraleGain = place.startsWith('1') ? 6 : 3;
    fanGain = place.startsWith('1') ? 3 : 1;
  } else {
    const pool = Object.values(state.clubs).filter((c) => {
      if (c.id === club.id) return false;
      if (tier === 'REGIONAL_TEST') return c.tier >= club.tier;
      if (tier === 'GLEICHWERTIG') return c.tier === club.tier;
      return c.tier < club.tier || c.reputation >= club.reputation + 10;
    });
    const opp: Club | undefined = pool[h % Math.max(1, pool.length)];
    const oppName = opp?.name ?? (tier === 'TOP_GAST' ? 'Europäischer Gastklub' : 'Regionalauswahl');
    const gap = tier === 'REGIONAL_TEST' ? 1 : tier === 'GLEICHWERTIG' ? 0 : -1;
    const myG = Math.max(0, Math.min(5, ((h % 3) + (gap > 0 ? 2 : 1))));
    const oppG = Math.max(0, Math.min(4, ((Math.floor(h / 5) % 3) + (gap < 0 ? 1 : 0))));
    const cashBase = tier === 'TOP_GAST' ? 62000 : tier === 'GLEICHWERTIG' ? 28000 : 14000;
    netBudgetDelta = Math.round((cashBase * scale) / 1000) * 1000;
    headline = `Testspiel: ${club.shortName} ${myG}:${oppG} ${opp?.shortName ?? 'GAST'}`;
    detail = `Gegner: ${oppName}. Einnahmen (netto): +${netBudgetDelta.toLocaleString('de-DE')} €, Match-Rost -${rustDrop}, Eingespieltheit +${famGain}%.`;
    if (myG > oppG) {
      formGain = 4;
      moraleGain = 3;
      fanGain = 1;
    } else if (myG < oppG) {
      formGain = 1;
      moraleGain = -1;
    }
  }

  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p || p.injuryDaysRemaining > 0) continue;
    players[pid] = {
      ...p,
      freshness: Math.max(65, p.freshness - (tier === 'SOMMER_CUP' ? 7 : 4)),
      matchRust: Math.max(0, (p.matchRust ?? 0) - rustDrop),
      form: Math.max(40, Math.min(96, p.form + formGain)),
      morale: Math.max(25, Math.min(100, p.morale + moraleGain)),
    };
  }

  const nextClub: Club = {
    ...club,
    transferBudget: club.transferBudget + netBudgetDelta,
    tactics: advanceClubFormationFamiliarity(club, famGain, 0),
  };

  let nextState: GameState = {
    ...state,
    clubs: { ...state.clubs, [clubId]: nextClub },
    players,
    preseasonEvents: {
      ...ps,
      lastWindowKey: tier === 'SOMMER_CUP' ? ps.lastWindowKey : win.windowKey ?? ps.lastWindowKey,
      friendliesPlayedThisWindow:
        tier === 'SOMMER_CUP' ? ps.friendliesPlayedThisWindow : win.friendliesPlayed + 1,
      summerCupPlayedSeason: tier === 'SOMMER_CUP' ? state.seasonStartYear : ps.summerCupPlayedSeason,
      history: [
        {
          id: `ps-${Date.now()}-${tier}`,
          season,
          date: state.currentDate,
          kind: (tier === 'SOMMER_CUP' ? 'SOMMER_TURNIER' : 'TESTSPIEL') as 'SOMMER_TURNIER' | 'TESTSPIEL',
          headline,
          detail,
          netBudgetDelta,
        },
        ...ps.history,
      ].slice(0, 18),
    },
    logbook: [
      {
        id: `log-ps-${Date.now()}-${tier}`,
        date: state.currentDate,
        season,
        category: 'KARRIERE',
        title: headline,
        description: detail,
        clubId,
      },
      ...state.logbook,
    ],
  };

  if (fanGain !== 0) {
    nextState = applyClubFanDelta(nextState, clubId, fanGain);
  }
  return { state: nextState, headline };
}

export function hostSeasonOpeningFestival(
  state: GameState
): { state: GameState; error?: string; headline?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const win = getPreseasonEventWindowStatus(state);
  if (!win.canHostSummerEvents) {
    return { state, error: 'Das Saison-Eröffnungsfest findet nur in der Sommervorbereitung statt.' };
  }
  if (win.openingFestivalDone) {
    return { state, error: 'Das Saison-Eröffnungsfest wurde diese Saison bereits ausgerichtet.' };
  }

  const eventCost = club.tier === 1 ? 140000 : club.tier === 2 ? 55000 : club.tier === 3 ? 22000 : 9000;
  if (club.transferBudget < eventCost) {
    return { state, error: `Benötigt ${eventCost.toLocaleString('de-DE')} € Organisationsbudget.` };
  }

  const merchBackflow = Math.round(eventCost * (0.85 + club.fanApproval / 220));
  const netDelta = merchBackflow - eventCost;
  const season = formatSeasonLabel(state.seasonStartYear);
  const ps = state.preseasonEvents ?? createInitialPreseasonEvents();
  const merch = state.merchandising ?? createInitialMerchandising(club);
  const gov = state.governance ?? createInitialGovernanceState(club);

  const headline = `Saison-Eröffnungsfest bei ${club.shortName}`;
  const detail = `Autogrammstunde, Familientag & Trikot-Vorstellung. Netto-Effekt: ${netDelta >= 0 ? '+' : ''}${netDelta.toLocaleString('de-DE')} € (Merch/Catering abzgl. Kosten), +5 Markenbekanntheit.`;

  let nextState: GameState = {
    ...state,
    clubs: {
      ...state.clubs,
      [clubId]: { ...club, transferBudget: club.transferBudget + netDelta },
    },
    merchandising: {
      ...merch,
      brandAwareness: Math.min(100, merch.brandAwareness + 5),
      totalRevenueSeason: merch.totalRevenueSeason + merchBackflow,
    },
    governance: {
      ...gov,
      factions: gov.factions.map((f) => ({ ...f, mood: Math.min(100, f.mood + 5) })),
    },
    preseasonEvents: {
      ...ps,
      openingFestivalSeason: state.seasonStartYear,
      history: [
        {
          id: `ps-fest-${Date.now()}`,
          season,
          date: state.currentDate,
          kind: 'EROEFFNUNGSFEST' as const,
          headline,
          detail,
          netBudgetDelta: netDelta,
        },
        ...ps.history,
      ].slice(0, 18),
    },
    logbook: [
      {
        id: `log-fest-${Date.now()}`,
        date: state.currentDate,
        season,
        category: 'KARRIERE',
        title: headline,
        description: detail,
        clubId,
      },
      ...state.logbook,
    ],
  };

  nextState = applyClubFanDelta(nextState, clubId, 5, Math.round((state.attendance?.totalFans ?? 10000) * 0.015));
  return { state: nextState, headline };
}

export function updateDynamicMarketValues(
  state: GameState,
  reason: 'WEEKLY_STREAK' | 'TOURNAMENT_ROUND',
  highlightedClubIds?: string[]
): GameState {
  const userClubId = state.manager.currentClubId;
  const targetClubIds = new Set<string>(highlightedClubIds ?? []);
  if (userClubId) targetClubIds.add(userClubId);
  if (targetClubIds.size === 0) return state;

  const players = { ...state.players };
  let changed = false;

  for (const cid of targetClubIds) {
    const club = state.clubs[cid];
    if (!club) continue;
    const isTournamentBoost = reason === 'TOURNAMENT_ROUND';
    for (const pid of club.rosterIds) {
      const p = players[pid];
      if (!p) continue;
      let pct = 0;
      if (isTournamentBoost) {
        pct = 0.03;
      } else {
        if (p.form >= 80) pct += 0.025;
        else if (p.form <= 48) pct -= 0.025;
        if (p.seasonStats.goals >= 8 && p.seasonStats.appearances <= 16) pct += 0.03;
        if (p.primaryPosition === 'TW' && p.seasonStats.cleanSheets >= 6) pct += 0.025;
        if (cid === userClubId && (state.clubRecords?.currentWinStreak ?? 0) >= 3) pct += 0.015;
      }
      if (pct === 0) continue;

      const refVal = referenceMarketValue(p, club.tier);
      const minVal = Math.max(
        10000,
        Math.round((Math.min(refVal * 0.55, p.marketValue * 0.9)) / 5000) * 5000
      );
      const maxVal = Math.round((Math.max(refVal * 1.85, p.marketValue * 1.08)) / 5000) * 5000;
      const rawNext = Math.round((p.marketValue * (1 + pct)) / 5000) * 5000;
      const nextVal = Math.max(minVal, Math.min(maxVal, rawNext));
      if (nextVal !== p.marketValue) {
        players[pid] = {
          ...p,
          marketValue: nextVal,
          lastMarketValueDelta: nextVal - p.marketValue,
        };
        changed = true;
      }
    }
  }

  return changed ? { ...state, players } : state;
}

const MEDIA_OUTLETS = ['Kicker-Notizbuch', 'Sport-Echo', 'Taktik-Tafel', 'Montags-Kommentar'] as const;

export function maybeGenerateMediaColumn(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) return state;
  const club = state.clubs[clubId];
  const md = state.currentMatchday;
  const winStreak = state.clubRecords?.currentWinStreak ?? 0;
  const unbeaten = state.clubRecords?.currentUnbeaten ?? 0;
  const winless = state.board.consecutiveWinless;

  const isTrigger = md >= 3 && (md % 3 === 0 || winStreak >= 4 || winless >= 4);
  if (!isTrigger) return state;

  const outletName = MEDIA_OUTLETS[(md + club.name.length) % MEDIA_OUTLETS.length];
  let tone: MediaColumnEntry['tone'] = 'ANALYSE';
  let headline = '';
  let body = '';
  let fanNudge = 0;

  if (winStreak >= 4) {
    tone = 'LOB';
    headline = `Lauf von ${club.shortName}: ${winStreak} Siege in Serie!`;
    body = `${club.name} spielt aktuell mit beeindruckender Überzeugung. Selbst neutrale Beobachter trauen der Elf im weiteren Saisonverlauf mehr zu.`;
    fanNudge = 1;
  } else if (winless >= 4) {
    tone = 'KRITISCH';
    headline = `Druck steigt bei ${club.shortName} (${winless} ohne Sieg)`;
    body = `Nach ${winless} Ligaspielen ohne Dreier werden in den Kommentarspalten erste Fragen zur Spielidee und Kaderbalance laut.`;
    fanNudge = -1;
  } else if (unbeaten >= 5) {
    tone = 'KAMPAGNE';
    headline = `Medien-Hype um die ungeschlagene Serie von ${club.shortName}`;
    body = `Die regionale Presse widmet ${club.name} eine Sonderkolumne über mannschaftliche Geschlossenheit und konstante Defensivarbeit.`;
    fanNudge = 1;
  } else {
    const league = state.leagues[club.leagueId];
    const rank = (league?.table.findIndex((r) => r.clubId === clubId) ?? 0) + 1;
    headline = `Zwischenbilanz ST ${md}: Wo steht ${club.shortName}?`;
    body = `Auf Platz ${rank} in der ${league?.name ?? 'Liga'} zeigt ${club.name} klare Ansätze unter Spielstil „${club.tactics.style}“.`;
  }

  const entry: MediaColumnEntry = {
    id: `col-${state.seasonStartYear}-${md}`,
    date: state.currentDate,
    matchday: md,
    outletName,
    tone,
    headline,
    body,
  };
  const nextCols = [entry, ...(state.mediaColumns ?? []).filter((c) => c.id !== entry.id)].slice(0, 25);
  const base: GameState = { ...state, mediaColumns: nextCols };
  return fanNudge !== 0 ? applyClubFanDelta(base, clubId, fanNudge) : base;
}

const APP_MILESTONES = [50, 100, 150, 200] as const;
const GOAL_MILESTONES = [25, 50, 100] as const;

export function recordPostMatchMilestones(
  state: GameState,
  session: LiveMatchSession,
  clubId: string
): GameState {
  const club = state.clubs[clubId];
  if (!club) return state;
  const isHome = session.homeClubId === clubId;
  const playedIds = isHome ? session.activeHomeLineup : session.activeAwayLineup;
  const season = formatSeasonLabel(state.seasonStartYear);

  const goalsByPlayer = new Map<string, number>();
  for (const ev of session.events) {
    if (ev.type === 'GOAL' && ev.clubId === clubId && ev.primaryPlayerId) {
      goalsByPlayer.set(ev.primaryPlayerId, (goalsByPlayer.get(ev.primaryPlayerId) ?? 0) + 1);
    }
  }

  const players = { ...state.players };
  const milestones: HistoricalMilestoneEntry[] = [...(state.milestones ?? [])];
  const logbook = [...state.logbook];
  let changed = false;

  const pushMilestone = (m: Omit<HistoricalMilestoneEntry, 'id' | 'date' | 'season' | 'clubId'>) => {
    const entry: HistoricalMilestoneEntry = {
      id: `ms-${Date.now()}-${m.category}-${m.playerId ?? 'mgr'}-${Math.random().toString(36).slice(2, 6)}`,
      date: state.currentDate,
      season,
      clubId,
      ...m,
    };
    milestones.unshift(entry);
    logbook.unshift({
      id: `log-${entry.id}`,
      date: state.currentDate,
      season,
      category: 'REKORD',
      title: entry.title,
      description: entry.description,
      clubId,
    });
    changed = true;
  };

  for (const pid of playedIds) {
    const p = players[pid];
    if (!p) continue;
    const prevApps = p.careerClubAppearances ?? Math.max(0, p.seasonStats.appearances - 1);
    const nextApps = prevApps + 1;
    const matchGoals = goalsByPlayer.get(pid) ?? 0;
    const prevGoals = p.careerClubGoals ?? Math.max(0, p.seasonStats.goals - matchGoals);
    const nextGoals = prevGoals + matchGoals;

    let debutTag = p.debutRecordedForClubId;
    if (p.age <= 17 && prevApps === 0 && debutTag !== clubId) {
      debutTag = clubId;
      pushMilestone({
        category: 'DEBUET_JUNG',
        playerId: pid,
        title: `Junges Debüt: ${p.firstName} ${p.lastName} (${p.age} J.)`,
        description: `${p.firstName} ${p.lastName} feiert mit erst ${p.age} Jahren sein Pflichtspiel-Debüt für ${club.name}.`,
      });
    }

    for (const target of APP_MILESTONES) {
      if (prevApps < target && nextApps >= target) {
        pushMilestone({
          category: 'JUBILAEUM_SPIELE',
          playerId: pid,
          title: `${target}. Spiel: ${p.firstName} ${p.lastName}`,
          description: `${p.lastName} absolviert sein ${target}. Pflichtspiel im Trikot von ${club.name}.`,
        });
      }
    }
    for (const target of GOAL_MILESTONES) {
      if (prevGoals < target && nextGoals >= target) {
        pushMilestone({
          category: 'TOR_MEILENSTEIN',
          playerId: pid,
          title: `${target}. Tor: ${p.firstName} ${p.lastName}`,
          description: `${p.lastName} erzielt sein ${target}. Pflichtspieltor für ${club.name}.`,
        });
      }
    }

    players[pid] = {
      ...p,
      careerClubAppearances: nextApps,
      careerClubGoals: nextGoals,
      debutRecordedForClubId: debutTag,
    };
    changed = true;
  }

  const prevMgrMatches = state.clubRecords.managerMatchesCount ?? 0;
  const nextMgrMatches = prevMgrMatches + 1;
  if (nextMgrMatches === 50 || nextMgrMatches === 100 || nextMgrMatches === 200) {
    pushMilestone({
      category: 'MANAGER_JUBILAEUM',
      title: `${nextMgrMatches}. Pflichtspiel an der Seitenlinie`,
      description: `${state.manager.name} erreicht die Marke von ${nextMgrMatches} Spielen als Manager.`,
    });
  }

  if (!changed) return state;
  return {
    ...state,
    players,
    clubRecords: {
      ...state.clubRecords,
      managerMatchesCount: nextMgrMatches,
    },
    milestones: milestones.slice(0, 60),
    logbook,
  };
}

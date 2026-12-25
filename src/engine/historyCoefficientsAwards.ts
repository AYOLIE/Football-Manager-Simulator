import type {
  AllTimeClubRow,
  AllTimeSplitStats,
  Club,
  ClubHistoryRecords,
  Fixture,
  GameState,
  HallOfFameEntry,
  League,
  ProactiveCareerOffer,
  RivalryEntry,
  SeasonAwardSummary,
  UefaCountryCoefficient,
} from '../types';

function emptySplit(): AllTimeSplitStats {
  return { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
}

function bumpSplit(s: AllTimeSplitStats, gf: number, ga: number): AllTimeSplitStats {
  return {
    played: s.played + 1,
    won: s.won + (gf > ga ? 1 : 0),
    drawn: s.drawn + (gf === ga ? 1 : 0),
    lost: s.lost + (gf < ga ? 1 : 0),
    goalsFor: s.goalsFor + gf,
    goalsAgainst: s.goalsAgainst + ga,
    points: s.points + (gf > ga ? 3 : gf === ga ? 1 : 0),
  };
}

export function createInitialAllTimeTable(clubs: Record<string, Club>): AllTimeClubRow[] {
  return Object.values(clubs)
    .filter((c) => c.countryCode === 'DE')
    .map((c) => ({
      clubId: c.id,
      leagueTierSnapshot: c.tier,
      seasons: 1,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      titles: 0,
      home: emptySplit(),
      away: emptySplit(),
      bySeason: {},
    }));
}

export function updateAllTimeTableFromFixtures(
  table: AllTimeClubRow[],
  fixtures: Fixture[],
  clubs: Record<string, Club>,
  seasonLabel?: string
): AllTimeClubRow[] {
  const map = new Map<string, AllTimeClubRow>();
  for (const row of table) {
    map.set(row.clubId, {
      ...row,
      home: row.home ? { ...row.home } : emptySplit(),
      away: row.away ? { ...row.away } : emptySplit(),
      bySeason: row.bySeason ? { ...row.bySeason } : {},
    });
  }

  for (const f of fixtures) {
    if (!f.played || f.homeScore === null || f.awayScore === null) continue;
    const hClub = clubs[f.homeClubId];
    const aClub = clubs[f.awayClubId];
    if (!hClub || !aClub || (hClub.countryCode !== 'DE' && aClub.countryCode !== 'DE')) continue;

    const apply = (cid: string, gf: number, ga: number, isHome: boolean) => {
      const c = clubs[cid];
      if (!c || c.countryCode !== 'DE') return;
      const cur = map.get(cid) ?? {
        clubId: cid,
        leagueTierSnapshot: c.tier,
        seasons: 1,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        titles: 0,
        home: emptySplit(),
        away: emptySplit(),
        bySeason: {},
      };
      cur.played += 1;
      cur.goalsFor += gf;
      cur.goalsAgainst += ga;
      if (gf > ga) {
        cur.won += 1;
        cur.points += 3;
      } else if (gf === ga) {
        cur.drawn += 1;
        cur.points += 1;
      } else {
        cur.lost += 1;
      }
      if (isHome) cur.home = bumpSplit(cur.home ?? emptySplit(), gf, ga);
      else cur.away = bumpSplit(cur.away ?? emptySplit(), gf, ga);

      if (seasonLabel) {
        const sMap = { ...(cur.bySeason ?? {}) };
        const sEntry = sMap[seasonLabel] ?? { home: emptySplit(), away: emptySplit() };
        sMap[seasonLabel] = {
          home: isHome ? bumpSplit(sEntry.home, gf, ga) : sEntry.home,
          away: !isHome ? bumpSplit(sEntry.away, gf, ga) : sEntry.away,
        };
        cur.bySeason = sMap;
      }
      map.set(cid, cur);
    };

    apply(f.homeClubId, f.homeScore, f.awayScore, true);
    apply(f.awayClubId, f.awayScore, f.homeScore, false);
  }

  return Array.from(map.values()).sort(
    (a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst)
  );
}

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export function createInitialClubRecords(): ClubHistoryRecords {
  return {
    biggestWin: null,
    biggestLoss: null,
    topScorerAllTime: null,
    longestUnbeaten: 0,
    currentUnbeaten: 0,
    longestWinStreak: 0,
    currentWinStreak: 0,
    recordAttendance: null,
    managerMatchesCount: 0,
    recordSigning: null,
    recordSale: null,
  };
}

export function createInitialRivalries(
  userClub: Club,
  clubsMap: Record<string, Club>
): Record<string, RivalryEntry> {
  const out: Record<string, RivalryEntry> = {};
  const sameCity = Object.values(clubsMap).filter(
    (c) => c.id !== userClub.id && c.city === userClub.city
  );
  for (const opp of sameCity.slice(0, 2)) {
    out[opp.id] = {
      opponentClubId: opp.id,
      intensity: 62,
      label: 'Stadtderby',
      wins: 0,
      draws: 0,
      losses: 0,
      notes: ['Historisches Nachbarschaftsduell'],
    };
  }
  const sameLeagueClose = Object.values(clubsMap)
    .filter((c) => c.id !== userClub.id && c.leagueId === userClub.leagueId && !out[c.id])
    .sort((a, b) => Math.abs(a.reputation - userClub.reputation) - Math.abs(b.reputation - userClub.reputation));
  if (sameLeagueClose[0]) {
    out[sameLeagueClose[0].id] = {
      opponentClubId: sameLeagueClose[0].id,
      intensity: 38,
      label: 'Ligakonkurrent',
      wins: 0,
      draws: 0,
      losses: 0,
      notes: ['Sportlicher Rivale auf Augenhöhe'],
    };
  }
  return out;
}

export function recordMatchForRivalryAndRecords(
  state: GameState,
  opponentClubId: string,
  myGoals: number,
  oppGoals: number,
  isKnockoutCup = false,
  context?: {
    isHome?: boolean;
    competitionName?: string;
    matchday?: number;
    attendance?: number;
  }
): GameState {
  const userClubId = state.manager.currentClubId;
  if (!userClubId || !state.clubs[opponentClubId]) return state;
  const opp = state.clubs[opponentClubId];
  const diff = myGoals - oppGoals;
  const score = `${myGoals}:${oppGoals}`;

  const rivalries = { ...state.rivalries };
  const existing = rivalries[opponentClubId] ?? {
    opponentClubId,
    intensity: isKnockoutCup ? 25 : 10,
    label: isKnockoutCup ? 'Pokal-Duell' : 'Gegner',
    wins: 0,
    draws: 0,
    losses: 0,
    notes: [],
  };

  const intensityGain = (isKnockoutCup ? 18 : 4) + (Math.abs(diff) >= 3 ? 6 : 0);
  const nextIntensity = Math.min(100, existing.intensity + intensityGain);
  const nextLabel =
    nextIntensity >= 80
      ? 'Erzrivale'
      : nextIntensity >= 55
        ? 'Derby / Rivale'
        : existing.label;

  const notes = [...existing.notes];
  if (isKnockoutCup) notes.unshift(`Pokal-K.O. am ${state.currentDate} (${score})`);

  rivalries[opponentClubId] = {
    ...existing,
    intensity: nextIntensity,
    label: nextLabel,
    wins: existing.wins + (diff > 0 ? 1 : 0),
    draws: existing.draws + (diff === 0 ? 1 : 0),
    losses: existing.losses + (diff < 0 ? 1 : 0),
    notes: notes.slice(0, 5),
  };

  const records = { ...state.clubRecords };
  if (diff >= 0) {
    records.currentUnbeaten += 1;
    records.longestUnbeaten = Math.max(records.longestUnbeaten, records.currentUnbeaten);
  } else {
    records.currentUnbeaten = 0;
  }
  if (diff > 0) {
    records.currentWinStreak = (records.currentWinStreak ?? 0) + 1;
    records.longestWinStreak = Math.max(records.longestWinStreak ?? 0, records.currentWinStreak);
  } else {
    records.currentWinStreak = 0;
  }

  const season = formatSeasonLabel(state.seasonStartYear);
  const venue = context?.isHome === undefined ? undefined : context.isHome ? 'Heim' : 'Auswärts';
  const competitionName = context?.competitionName ?? (isKnockoutCup ? 'Pokal' : 'Liga');
  const parseDiff = (sc: string) => {
    const [a, b] = sc.split(':').map(Number);
    return (a || 0) - (b || 0);
  };
  if (diff > 0 && (!records.biggestWin || diff > parseDiff(records.biggestWin.score))) {
    records.biggestWin = {
      score,
      opponentName: opp.name,
      date: state.currentDate,
      competitionName,
      season,
      matchday: context?.matchday ?? state.currentMatchday,
      venue,
    };
  }
  if (diff < 0 && (!records.biggestLoss || diff < parseDiff(records.biggestLoss.score))) {
    records.biggestLoss = {
      score,
      opponentName: opp.name,
      date: state.currentDate,
      competitionName,
      season,
      matchday: context?.matchday ?? state.currentMatchday,
      venue,
    };
  }
  if (
    context?.isHome &&
    context.attendance &&
    (!records.recordAttendance || context.attendance > records.recordAttendance.attendance)
  ) {
    records.recordAttendance = {
      attendance: context.attendance,
      opponentName: opp.name,
      date: state.currentDate,
      competitionName,
    };
  }

  return { ...state, rivalries, clubRecords: records };
}

export function createInitialUefaCoefficients(): UefaCountryCoefficient[] {
  return [
    { countryCode: 'EN', seasons: [19.4, 21.0, 17.8, 22.1, 18.6], total: 98.9, slots: { cl: 3, el: 2, ecl: 2 } },
    { countryCode: 'IT', seasons: [17.2, 20.4, 21.0, 16.5, 17.9], total: 93.0, slots: { cl: 3, el: 2, ecl: 2 } },
    { countryCode: 'ES', seasons: [16.8, 17.5, 16.2, 18.4, 17.0], total: 85.9, slots: { cl: 3, el: 2, ecl: 2 } },
    { countryCode: 'DE', seasons: [17.1, 19.3, 15.8, 16.2, 15.9], total: 84.3, slots: { cl: 3, el: 3, ecl: 3 } },
    { countryCode: 'FR', seasons: [12.4, 15.2, 14.0, 13.8, 14.1], total: 69.5, slots: { cl: 2, el: 3, ecl: 2 } },
    { countryCode: 'NL', seasons: [13.5, 10.0, 12.6, 11.4, 12.8], total: 60.3, slots: { cl: 1, el: 2, ecl: 3 } },
    { countryCode: 'PT', seasons: [11.0, 11.8, 10.5, 12.2, 11.5], total: 57.0, slots: { cl: 1, el: 2, ecl: 2 } },
  ];
}

export function addUefaCoefficientPoints(
  coeffs: UefaCountryCoefficient[],
  countryCode: string,
  points: number
): UefaCountryCoefficient[] {
  return coeffs
    .map((c) => {
      if (c.countryCode !== countryCode) return c;
      const seasons = [...c.seasons];
      seasons[seasons.length - 1] = Math.round((seasons[seasons.length - 1] + points) * 10) / 10;
      const total = Math.round(seasons.reduce((a, b) => a + b, 0) * 10) / 10;
      return { ...c, seasons, total };
    })
    .sort((a, b) => b.total - a.total);
}

/**
 * Verteilt CL=16, EL=16, ECL=16 Startplätze nach 5-Jahres-Wertung.
 * Garantiert exakt 16 / 16 / 16 disjunkte europäische Startplätze!
 */
export function reallocateEuroSlotsFromCoefficients(
  leagues: Record<string, League>,
  coeffs: UefaCountryCoefficient[]
): { leagues: Record<string, League>; coefficients: UefaCountryCoefficient[] } {
  const rankSlotTable: Array<{ cl: number; el: number; ecl: number }> = [
    { cl: 3, el: 3, ecl: 3 }, // Rang 1
    { cl: 3, el: 2, ecl: 2 }, // Rang 2
    { cl: 3, el: 2, ecl: 2 }, // Rang 3
    { cl: 3, el: 2, ecl: 2 }, // Rang 4
    { cl: 2, el: 3, ecl: 2 }, // Rang 5
    { cl: 1, el: 2, ecl: 3 }, // Rang 6
    { cl: 1, el: 2, ecl: 2 }, // Rang 7
  ]; // Summe: CL = 16, EL = 16, ECL = 16

  const sorted = [...coeffs].sort((a, b) => b.total - a.total);
  const nextCoeffs = sorted.map((c, idx) => ({
    ...c,
    seasons: [...c.seasons.slice(1), 0],
    slots: rankSlotTable[idx] ?? { cl: 1, el: 2, ecl: 2 },
  }));

  const nextLeagues = { ...leagues };
  for (const lgId of Object.keys(nextLeagues)) {
    const lg = nextLeagues[lgId];
    if (lg.tier !== 1) continue;
    const found = nextCoeffs.find((c) => c.countryCode === lg.countryCode);
    if (found) {
      nextLeagues[lgId] = { ...lg, euroSlots: found.slots };
    }
  }

  return { leagues: nextLeagues, coefficients: nextCoeffs };
}

export function generateProactiveCareerOffers(state: GameState): ProactiveCareerOffer[] {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return state.careerOffers ?? [];
  const club = state.clubs[userClubId];
  if (!club) return [];
  if (state.currentMatchday % 6 !== 0 && state.currentMatchday < 10) {
    return (state.careerOffers ?? []).filter((o) => o.expiresMatchday >= state.currentMatchday);
  }

  const offers: ProactiveCareerOffer[] = [];
  const rep = state.manager.reputation;

  // Offer from a slightly stronger German club
  if (rep >= 30 || state.board.confidence >= 76) {
    const candidates = Object.values(state.clubs)
      .filter((c) => c.countryCode === 'DE' && c.id !== userClubId && c.reputation >= club.reputation + 4 && c.reputation <= club.reputation + 22)
      .sort((a, b) => a.reputation - b.reputation);
    const target = candidates[state.currentMatchday % Math.max(1, Math.min(4, candidates.length))];
    if (target) {
      offers.push({
        id: `car-club-${target.id}-${state.currentMatchday}`,
        kind: 'CLUB',
        targetId: target.id,
        title: `${target.name} (${state.leagues[target.leagueId]?.name})`,
        buyoutFeeRequired: Math.round(club.reputation * 2500),
        salaryBudget: target.salaryBudgetYearly,
        transferBudget: target.transferBudget,
        expectation: target.tier <= 2 ? 'Oberes Drittel' : 'Aufstieg',
        expiresMatchday: state.currentMatchday + 4,
      });
    }
  }

  // National team offer at high reputation
  if (rep >= 65 && !state.manager.nationalTeamCode) {
    const natCode = rep >= 80 ? 'DE' : 'AT';
    const nat = state.countries[natCode];
    if (nat) {
      offers.push({
        id: `car-nat-${natCode}-${state.currentMatchday}`,
        kind: 'NATIONAL',
        targetId: natCode,
        title: `Nationaltrainer: ${nat.name}`,
        buyoutFeeRequired: 0,
        salaryBudget: 0,
        transferBudget: 0,
        expectation: 'Oberes Drittel',
        expiresMatchday: state.currentMatchday + 5,
      });
    }
  }

  return offers;
}

export function acceptProactiveCareerOffer(
  state: GameState,
  offerId: string
): { state: GameState; error?: string } {
  const offer = state.careerOffers.find((o) => o.id === offerId);
  if (!offer) return { state, error: 'Angebot abgelaufen.' };

  if (offer.kind === 'NATIONAL') {
    const squadIds = Object.values(state.players)
      .filter((p) => p.nationalityCode === offer.targetId)
      .sort((a, b) => b.attributes.overall - a.attributes.overall)
      .slice(0, 23)
      .map((p) => p.id);
    return {
      state: {
        ...state,
        manager: {
          ...state.manager,
          nationalTeamCode: offer.targetId,
          isNationalTeamTemporary: false,
          nationalSquadPlayerIds: squadIds,
        },
        careerOffers: state.careerOffers.filter((o) => o.id !== offerId),
        logbook: [
          {
            id: `log-nat-acc-${Date.now()}`,
            date: state.currentDate,
            season: formatSeasonLabel(state.seasonStartYear),
            category: 'KARRIERE',
            title: `Nationaltrainer: ${state.countries[offer.targetId]?.name}`,
            description: `Turnier-Kader mit ${squadIds.length} Spielern übernommen.`,
          },
          ...state.logbook,
        ],
      },
    };
  }

  const newClub = state.clubs[offer.targetId];
  const oldClubId = state.manager.currentClubId;
  if (!newClub) return { state, error: 'Verein nicht gefunden.' };
  const clubs = { ...state.clubs };
  if (oldClubId && clubs[oldClubId]) {
    clubs[oldClubId] = {
      ...clubs[oldClubId],
      transferBudget: clubs[oldClubId].transferBudget + offer.buyoutFeeRequired,
    };
  }
  clubs[newClub.id] = {
    ...newClub,
    transferBudget: Math.max(0, newClub.transferBudget - offer.buyoutFeeRequired),
  };

  return {
    state: {
      ...state,
      clubs,
      manager: {
        ...state.manager,
        currentClubId: newClub.id,
        reputation: Math.min(100, state.manager.reputation + 4),
      },
      board: {
        confidence: 70,
        seasonObjective: offer.expectation,
        activeUltimatum: null,
        budgetWarningIssued: false,
        consecutiveWinless: 0,
      },
      careerOffers: [],
      logbook: [
        {
          id: `log-step-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `Wechsel zu ${newClub.name}`,
          description: `Trainer-Ablöse zwischen den Vereinen: ${offer.buyoutFeeRequired.toLocaleString('de-DE')} €.`,
          clubId: newClub.id,
        },
        ...state.logbook,
      ],
    },
  };
}

export function buildSeasonAwards(
  state: GameState,
  seasonLabel: string
): { award: SeasonAwardSummary; hallEntry: HallOfFameEntry } {
  const userClubId = state.manager.currentClubId;
  const leagueId = (userClubId && state.clubs[userClubId]?.leagueId) || 'de-bl1';
  const league = state.leagues[leagueId];

  const leaguePlayers = (league?.clubIds ?? []).flatMap((cid) =>
    (state.clubs[cid]?.rosterIds ?? []).map((pid) => state.players[pid]).filter(Boolean)
  );

  const scorePlayer = (p: (typeof leaguePlayers)[number]) =>
    p.seasonStats.goals * 4 + p.seasonStats.assists * 3 + p.seasonStats.cleanSheets * 2 + p.attributes.overall * 0.4;

  const teamOfTheYearPlayerIds = [...leaguePlayers]
    .sort((a, b) => scorePlayer(b) - scorePlayer(a))
    .slice(0, 11)
    .map((p) => p.id);

  const champClubId = league?.table[0]?.clubId ?? userClubId;
  const champClub = champClubId ? state.clubs[champClubId] : null;
  const champTrainer = champClub?.staffIds.map((id) => state.staff[id]).find((s) => s?.role === 'Trainer');

  const topP = state.players[teamOfTheYearPlayerIds[0]];
  const flopCandidates = [...leaguePlayers]
    .filter((p) => p.marketValue >= 50000)
    .sort((a, b) => (a.seasonStats.goals + a.seasonStats.assists) - (b.seasonStats.goals + b.seasonStats.assists));
  const flopP = flopCandidates[0];

  const award: SeasonAwardSummary = {
    season: seasonLabel,
    leagueId,
    teamOfTheYearPlayerIds,
    coachOfTheYear: {
      name: champClubId === userClubId
        ? state.manager.name
        : champTrainer
          ? `${champTrainer.firstName} ${champTrainer.lastName}`
          : 'Meistertrainer',
      clubName: champClub?.name ?? '-',
    },
    topTransfer: {
      playerName: topP ? `${topP.firstName} ${topP.lastName}` : '-',
      clubName: topP?.clubId ? state.clubs[topP.clubId]?.name ?? '-' : '-',
      note: topP ? `${topP.seasonStats.goals} Tore / ${topP.seasonStats.assists} Assists` : 'Überzeugende Saison',
    },
    flopTransfer: {
      playerName: flopP ? `${flopP.firstName} ${flopP.lastName}` : '-',
      clubName: flopP?.clubId ? state.clubs[flopP.clubId]?.name ?? '-' : '-',
      note: 'Blieb hinter den Erwartungen zurück',
    },
  };

  const hallEntry: HallOfFameEntry = {
    id: `hof-${seasonLabel}-${Date.now()}`,
    season: seasonLabel,
    title: `Saison ${seasonLabel}: ${champClub?.name ?? league?.name}`,
    subtitle: `Trainer des Jahres: ${award.coachOfTheYear.name} • Topspieler: ${award.topTransfer.playerName}`,
    category: 'SAISON',
  };

  return { award, hallEntry };
}

import type {
  Club,
  ClubFinanceState,
  GameState,
  InvestorOffer,
  SponsorDeal,
  SponsorState,
} from '../types';
import { recalculateLeagueTable } from './competition';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export function generateSponsorOffers(
  club: Club,
  seasonStartYear: number,
  trophyCount: number
): SponsorDeal[] {
  const tierFactor = club.tier === 1 ? 14 : club.tier === 2 ? 4.5 : club.tier === 3 ? 1.4 : 0.45;
  const trophyBonusMult = 1 + Math.min(0.8, trophyCount * 0.12);
  const base = Math.round(180000 * tierFactor * trophyBonusMult / 10000) * 10000;

  return [
    {
      id: `sp-shirt-${seasonStartYear}-1`,
      name: 'NordWerk Energie',
      category: 'TRIKOT',
      annualAmount: base,
      titleBonus: Math.round(base * 0.25),
      contractUntilSeason: seasonStartYear + 2,
    },
    {
      id: `sp-shirt-${seasonStartYear}-2`,
      name: 'RheinFinanz Direkt',
      category: 'TRIKOT',
      annualAmount: Math.round(base * 1.15 / 10000) * 10000,
      titleBonus: Math.round(base * 0.15),
      contractUntilSeason: seasonStartYear + 3,
    },
    {
      id: `sp-stad-${seasonStartYear}-1`,
      name: 'SüdBahn Vermarktung (Namensrecht)',
      category: 'STADION',
      annualAmount: Math.round(base * 0.72 / 10000) * 10000,
      titleBonus: Math.round(base * 0.1),
      contractUntilSeason: seasonStartYear + 4,
    },
    {
      id: `sp-kit-${seasonStartYear}-1`,
      name: 'Komet Sporttextil',
      category: 'AUSRUESTER',
      annualAmount: Math.round(base * 0.55 / 10000) * 10000,
      titleBonus: Math.round(base * 0.2),
      contractUntilSeason: seasonStartYear + 3,
    },
    {
      id: `sp-kit-${seasonStartYear}-2`,
      name: 'AlpenGear Athletics',
      category: 'AUSRUESTER',
      annualAmount: Math.round(base * 0.62 / 10000) * 10000,
      titleBonus: Math.round(base * 0.12),
      contractUntilSeason: seasonStartYear + 2,
    },
  ];
}

export function createInitialSponsors(club: Club, seasonStartYear: number): SponsorState {
  const offers = generateSponsorOffers(club, seasonStartYear, 0);
  return {
    shirt: offers[0],
    stadium: offers[2],
    kit: offers[3],
    availableOffers: offers.filter((_, i) => i === 1 || i === 4),
  };
}

export function generateInvestorOffers(club: Club): InvestorOffer[] {
  const scale = club.tier === 1 ? 15 : club.tier === 2 ? 4 : club.tier === 3 ? 1.5 : 0.6;
  return [
    {
      id: 'inv-local',
      name: 'Regionaler Mäzen',
      kind: 'Regionaler Mäzen',
      cashInjection: Math.round(600000 * scale / 10000) * 10000,
      conditionLabel: 'Ruhiger Kurs, verlangt mindestens „Oberes Drittel“.',
      targetObjective: 'Oberes Drittel',
      boardUltimatumFloor: 25,
    },
    {
      id: 'inv-partner',
      name: 'Vektor Sport-Holding',
      kind: 'Strategischer Partner',
      cashInjection: Math.round(1400000 * scale / 10000) * 10000,
      conditionLabel: 'Erhöhtes Vertrauen-Minimum (30%) & Ziel „Aufstieg“.',
      targetObjective: 'Aufstieg',
      boardUltimatumFloor: 30,
    },
    {
      id: 'inv-roi',
      name: 'Meridian Kapital',
      kind: 'Rendite-Investor',
      cashInjection: Math.round(2400000 * scale / 10000) * 10000,
      conditionLabel: 'Strenge Auflage: Ultimatum schon ab 35% Vorstandsvertrauen.',
      targetObjective: 'Aufstieg',
      boardUltimatumFloor: 35,
    },
  ];
}

export function createInitialFinances(club: Club): ClubFinanceState {
  return {
    debt: 0,
    insolvencyRisk: 'NIEDRIG',
    transferBanUntilMatchday: 0,
    pointsDeductedThisSeason: 0,
    activeInvestor: null,
    availableInvestors: generateInvestorOffers(club),
  };
}

export function signSponsorDeal(
  state: GameState,
  offerId: string
): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const offer = state.sponsors.availableOffers.find((s) => s.id === offerId);
  if (!offer) return { state, error: 'Angebot nicht gefunden.' };
  const club = state.clubs[clubId];
  const signingBonus = Math.round(offer.annualAmount * 0.25);

  const nextSponsors: SponsorState = {
    ...state.sponsors,
    shirt: offer.category === 'TRIKOT' ? offer : state.sponsors.shirt,
    stadium: offer.category === 'STADION' ? offer : state.sponsors.stadium,
    kit: offer.category === 'AUSRUESTER' ? offer : state.sponsors.kit,
    availableOffers: state.sponsors.availableOffers.filter((s) => s.id !== offerId),
  };

  return {
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget + signingBonus } },
      sponsors: nextSponsors,
      logbook: [
        {
          id: `log-sp-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `Sponsoren-Deal: ${offer.name}`,
          description: `Kategorie ${offer.category} – ${offer.annualAmount.toLocaleString('de-DE')} €/Jahr (+${signingBonus.toLocaleString('de-DE')} € Antrittsprämie).`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function acceptInvestorOffer(
  state: GameState,
  investorId: string
): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  if (state.finances.activeInvestor) {
    return { state, error: 'Es ist bereits ein Investor / Mäzen beteiligt.' };
  }
  const offer = state.finances.availableInvestors.find((i) => i.id === investorId);
  if (!offer) return { state, error: 'Investor nicht gefunden.' };
  const club = state.clubs[clubId];
  const newBudget = club.transferBudget + offer.cashInjection;
  const remainingDebt = Math.max(0, state.finances.debt - offer.cashInjection);

  return {
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: newBudget } },
      board: {
        ...state.board,
        seasonObjective: offer.targetObjective ?? state.board.seasonObjective,
      },
      finances: {
        ...state.finances,
        debt: remainingDebt,
        insolvencyRisk: remainingDebt > 500000 ? 'ERHÖHT' : 'NIEDRIG',
        activeInvestor: {
          name: offer.name,
          kind: offer.kind,
          investedAmount: offer.cashInjection,
          conditionLabel: offer.conditionLabel,
          boardUltimatumFloor: offer.boardUltimatumFloor,
          joinedSeason: formatSeasonLabel(state.seasonStartYear),
        },
      },
      logbook: [
        {
          id: `log-inv-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'BOARD',
          title: `Investor eingestiegen: ${offer.name}`,
          description: `Finanzspritze: +${offer.cashInjection.toLocaleString('de-DE')} €. Auflage: ${offer.conditionLabel}`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

/**
 * Wöchentliche Finanzprüfung:
 * - Bucht anteilige Sponsoreneinnahmen
 * - Erkennt Schuldenfalle -> Transfersperre & ggf. Punktabzug in der Liga
 */
export function evaluateWeeklyFinancesAndDebt(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  if (!club) return state;

  const annualSponsorIncome =
    (state.sponsors.shirt?.annualAmount ?? 0) +
    (state.sponsors.stadium?.annualAmount ?? 0) +
    (state.sponsors.kit?.annualAmount ?? 0);
  const weeklyIncome = Math.round(annualSponsorIncome / 34);
  const updatedBudget = club.transferBudget + weeklyIncome;

  const debt = updatedBudget < 0 ? Math.abs(updatedBudget) : Math.max(0, state.finances.debt - weeklyIncome);
  let insolvencyRisk: ClubFinanceState['insolvencyRisk'] = 'NIEDRIG';
  let transferBanUntilMatchday = state.finances.transferBanUntilMatchday;
  let pointsDeductedThisSeason = state.finances.pointsDeductedThisSeason;
  const leagues = { ...state.leagues };
  const logbook = [...state.logbook];
  const season = formatSeasonLabel(state.seasonStartYear);

  if (debt >= 750000) {
    insolvencyRisk = 'AKUT';
    transferBanUntilMatchday = Math.max(transferBanUntilMatchday, state.currentMatchday + 6);
    if (pointsDeductedThisSeason === 0) {
      pointsDeductedThisSeason = 3;
      const lg = leagues[club.leagueId];
      if (lg) {
        const nextDeductions = {
          ...(lg.pointsDeductions ?? {}),
          [clubId]: ((lg.pointsDeductions ?? {})[clubId] ?? 0) + 3,
        };
        leagues[club.leagueId] = {
          ...lg,
          pointsDeductions: nextDeductions,
          table: recalculateLeagueTable(lg.clubIds, lg.fixtures, nextDeductions),
        };
      }
      logbook.unshift({
        id: `log-insolv-${Date.now()}`,
        date: state.currentDate,
        season,
        category: 'BOARD',
        title: 'Schuldenfalle: Punktabzug & Transfersperre!',
        description: `Wegen akuter Überschuldung (${debt.toLocaleString('de-DE')} €) verhängt der Verband 3 Punkte Abzug und eine Transfersperre.`,
        clubId,
      });
    }
  } else if (debt >= 250000) {
    insolvencyRisk = 'ERHÖHT';
    if (transferBanUntilMatchday < state.currentMatchday) {
      transferBanUntilMatchday = state.currentMatchday + 3;
      logbook.unshift({
        id: `log-ban-${Date.now()}`,
        date: state.currentDate,
        season,
        category: 'BOARD',
        title: 'Transfersperre verhängt',
        description: `Verbindlichkeiten über ${debt.toLocaleString('de-DE')} € – Zugänge sind bis Spieltag ${transferBanUntilMatchday} gesperrt.`,
        clubId,
      });
    }
  }

  return {
    ...state,
    clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: updatedBudget } },
    leagues,
    finances: {
      ...state.finances,
      debt,
      insolvencyRisk,
      transferBanUntilMatchday,
      pointsDeductedThisSeason,
    },
    logbook,
  };
}

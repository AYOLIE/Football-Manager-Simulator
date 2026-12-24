import type {
  AttendanceFanState,
  Club,
  ClubFinanceState,
  GameState,
  InvestorOffer,
  MerchandisingState,
  SponsorDeal,
  SponsorState,
} from '../types';
import { recalculateLeagueTable } from './competition';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export const SPONSOR_BRAND_POOL: ReadonlyArray<{ name: string; industry: string }> = [
  { name: 'Aldor Markt', industry: 'Supermarkt' },
  { name: 'Lidel Frische', industry: 'Einzelhandel' },
  { name: 'Rewa Gruppe', industry: 'Supermarkt' },
  { name: 'Edika Handel', industry: 'Supermarkt' },
  { name: 'E.ONex Energie', industry: 'Energie' },
  { name: 'RWEa Kraft', industry: 'Energie' },
  { name: 'EnBWe Strom', industry: 'Energie' },
  { name: 'Vattenfaller', industry: 'Energie' },
  { name: 'DHLx Logistik', industry: 'Logistik' },
  { name: 'Hermax Paket', industry: 'Logistik' },
  { name: 'DB CargoNet', industry: 'Logistik' },
  { name: 'Telemagenta', industry: 'Telekommunikation' },
  { name: 'VodaPhonix', industry: 'Telekommunikation' },
  { name: 'Allianzer Versicherung', industry: 'Finanzen' },
  { name: 'Sparkassa Verbund', industry: 'Finanzen' },
  { name: 'DeuBank Direkt', industry: 'Finanzen' },
  { name: 'SAPhir Cloud', industry: 'Software' },
  { name: 'Bosh Technik', industry: 'Industrie' },
  { name: 'Siemenx AG', industry: 'Industrie' },
  { name: 'ContiReifen', industry: 'Automobil' },
  { name: 'VauWeh Mobility', industry: 'Automobil' },
  { name: 'Lufthanseatic', industry: 'Luftfahrt' },
  { name: 'Adidax Sport', industry: 'Ausrüster' },
  { name: 'Pumax Athletics', industry: 'Ausrüster' },
  { name: 'Jakox Teamwear', industry: 'Ausrüster' },
  { name: 'Bitbräu Pils', industry: 'Getränke' },
  { name: 'Krombacherl', industry: 'Getränke' },
  { name: 'Gerolsteinerin', industry: 'Getränke' },
  { name: 'Harpex Reisen', industry: 'Touristik' },
  { name: 'ObiMax Bau', industry: 'Baumarkt' },
];

export function getMaxCoSponsorsForClub(club: Club): number {
  const base = club.tier === 1 ? 5 : club.tier === 2 ? 4 : club.tier === 3 ? 3 : 2;
  return base + (club.reputation >= 78 ? 1 : 0);
}

export function generateSponsorOffers(
  club: Club,
  seasonStartYear: number,
  trophyCount: number
): SponsorDeal[] {
  const tierFactor = club.tier === 1 ? 14 : club.tier === 2 ? 4.5 : club.tier === 3 ? 1.4 : 0.45;
  const trophyBonusMult = 1 + Math.min(0.8, trophyCount * 0.12);
  const baseMain = Math.round((220000 * tierFactor * trophyBonusMult) / 10000) * 10000;
  const pickBrand = (idx: number) => SPONSOR_BRAND_POOL[(idx + club.name.length + seasonStartYear) % SPONSOR_BRAND_POOL.length];

  const main1 = pickBrand(0);
  const main2 = pickBrand(4);
  const co1 = pickBrand(8);
  const co2 = pickBrand(11);
  const co3 = pickBrand(14);
  const kit1 = pickBrand(22);

  return [
    {
      id: `sp-main-${seasonStartYear}-1`,
      name: main1.name,
      industry: main1.industry,
      category: 'TRIKOT',
      tierType: 'HAUPTSPONSOR',
      annualAmount: baseMain,
      titleBonus: Math.round(baseMain * 0.25),
      promotionBonus: Math.round(baseMain * 0.2),
      relegationPenaltyPercent: 25,
      europeBonus: club.tier <= 2 ? Math.round(baseMain * 0.3) : 0,
      durationYears: 2,
      contractUntilSeason: seasonStartYear + 2,
    },
    {
      id: `sp-main-${seasonStartYear}-2`,
      name: main2.name,
      industry: main2.industry,
      category: 'TRIKOT',
      tierType: 'HAUPTSPONSOR',
      annualAmount: Math.round((baseMain * 1.18) / 10000) * 10000,
      titleBonus: Math.round(baseMain * 0.18),
      promotionBonus: Math.round(baseMain * 0.28),
      relegationPenaltyPercent: 35,
      europeBonus: club.tier <= 2 ? Math.round(baseMain * 0.35) : 0,
      durationYears: 3,
      contractUntilSeason: seasonStartYear + 3,
    },
    {
      id: `sp-co-${seasonStartYear}-1`,
      name: co1.name,
      industry: co1.industry,
      category: 'STADION',
      tierType: 'CO_SPONSOR',
      annualAmount: Math.round((baseMain * 0.32) / 5000) * 5000,
      titleBonus: Math.round(baseMain * 0.08),
      promotionBonus: Math.round(baseMain * 0.06),
      relegationPenaltyPercent: 20,
      durationYears: 1,
      contractUntilSeason: seasonStartYear + 1,
    },
    {
      id: `sp-co-${seasonStartYear}-2`,
      name: co2.name,
      industry: co2.industry,
      category: 'STADION',
      tierType: 'CO_SPONSOR',
      annualAmount: Math.round((baseMain * 0.38) / 5000) * 5000,
      titleBonus: Math.round(baseMain * 0.1),
      promotionBonus: Math.round(baseMain * 0.08),
      relegationPenaltyPercent: 20,
      durationYears: 2,
      contractUntilSeason: seasonStartYear + 2,
    },
    {
      id: `sp-co-${seasonStartYear}-3`,
      name: co3.name,
      industry: co3.industry,
      category: 'AUSRUESTER',
      tierType: 'CO_SPONSOR',
      annualAmount: Math.round((baseMain * 0.28) / 5000) * 5000,
      titleBonus: Math.round(baseMain * 0.07),
      promotionBonus: Math.round(baseMain * 0.05),
      relegationPenaltyPercent: 15,
      durationYears: 3,
      contractUntilSeason: seasonStartYear + 3,
    },
    {
      id: `sp-kit-${seasonStartYear}-1`,
      name: kit1.name,
      industry: kit1.industry,
      category: 'AUSRUESTER',
      tierType: 'CO_SPONSOR',
      annualAmount: Math.round((baseMain * 0.44) / 5000) * 5000,
      titleBonus: Math.round(baseMain * 0.15),
      promotionBonus: Math.round(baseMain * 0.1),
      relegationPenaltyPercent: 20,
      durationYears: 2,
      contractUntilSeason: seasonStartYear + 2,
    },
  ];
}

export function createInitialSponsors(club: Club, seasonStartYear: number): SponsorState {
  const offers = generateSponsorOffers(club, seasonStartYear, 0);
  const main = offers[0];
  const co1 = offers[2];
  const kit = offers[5];
  return {
    shirt: main,
    stadium: co1,
    kit,
    mainSponsor: main,
    coSponsors: [co1, kit],
    maxCoSponsors: getMaxCoSponsorsForClub(club),
    availableOffers: [offers[1], offers[3], offers[4]],
  };
}

export function generateInvestorOffers(club: Club): InvestorOffer[] {
  const scale = club.tier === 1 ? 15 : club.tier === 2 ? 4 : club.tier === 3 ? 1.5 : 0.6;
  return [
    {
      id: 'inv-local',
      name: 'Regionaler Mäzen',
      kind: 'Regionaler Mäzen',
      cashInjection: Math.round((600000 * scale) / 10000) * 10000,
      conditionLabel: 'Ruhiger Kurs, verlangt mindestens „Oberes Drittel“.',
      targetObjective: 'Oberes Drittel',
      boardUltimatumFloor: 25,
    },
    {
      id: 'inv-partner',
      name: 'Vektor Sport-Holding',
      kind: 'Strategischer Partner',
      cashInjection: Math.round((1400000 * scale) / 10000) * 10000,
      conditionLabel: 'Erhöhtes Vertrauen-Minimum (30%) & Ziel „Aufstieg“.',
      targetObjective: 'Aufstieg',
      boardUltimatumFloor: 30,
    },
    {
      id: 'inv-roi',
      name: 'Meridian Kapital',
      kind: 'Rendite-Investor',
      cashInjection: Math.round((2400000 * scale) / 10000) * 10000,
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

export function createInitialMerchandising(club: Club): MerchandisingState {
  const priceScale = club.tier === 1 ? 1.25 : club.tier === 2 ? 1.0 : club.tier === 3 ? 0.9 : 0.8;
  const make = (id: string, name: string, ref: number, isDrop = false) => {
    const referencePrice = Math.round(ref * priceScale);
    return {
      id,
      name,
      active: !isDrop,
      price: referencePrice,
      referencePrice,
      minPrice: Math.round(referencePrice * 0.6),
      maxPrice: Math.round(referencePrice * 1.7),
      isDrop,
      unitsSoldSeason: 0,
      revenueSeason: 0,
    };
  };
  return {
    brandAwareness: Math.min(95, Math.max(18, Math.round(club.reputation * 0.85))),
    totalRevenueSeason: 0,
    lastWeeklyRevenue: 0,
    activeCampaignUntilMatchday: 0,
    items: [
      make('merch-jersey', 'Heimtrikot', 69),
      make('merch-scarf', 'Vereinsschal', 20),
      make('merch-cap', 'Fan-Cap', 24),
      make('merch-retro', 'Retro-Traditionstrikot', 79, true),
      make('merch-drop', 'Sonder-Drop Kollektion', 59, true),
    ],
  };
}

export function toggleMerchItem(state: GameState, itemId: string): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const merch = state.merchandising ?? createInitialMerchandising(state.clubs[clubId]);
  return {
    ...state,
    merchandising: {
      ...merch,
      items: merch.items.map((it) => (it.id === itemId ? { ...it, active: !it.active } : it)),
    },
  };
}

export function setMerchItemPrice(state: GameState, itemId: string, price: number): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  const merch = state.merchandising ?? createInitialMerchandising(club);
  let fanDelta = 0;

  const items = merch.items.map((it) => {
    if (it.id !== itemId) return it;
    const clamped = Math.max(it.minPrice, Math.min(it.maxPrice, Math.round(price)));
    if (clamped > it.referencePrice * 1.38 && it.price <= it.referencePrice * 1.38) {
      fanDelta = -2;
    } else if (clamped < it.referencePrice * 0.85 && it.price >= it.referencePrice * 0.85) {
      fanDelta = 1;
    }
    return { ...it, price: clamped };
  });

  return {
    ...state,
    clubs: fanDelta !== 0 ? { ...state.clubs, [clubId]: { ...club, fanApproval: Math.max(5, Math.min(100, club.fanApproval + fanDelta)) } } : state.clubs,
    merchandising: { ...merch, items },
  };
}

export function launchMerchDropOrCampaign(
  state: GameState,
  itemId?: string
): { state: GameState; error?: string; revenue?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const merch = state.merchandising ?? createInitialMerchandising(club);
  const cost = club.tier === 1 ? 180000 : club.tier === 2 ? 75000 : club.tier === 3 ? 30000 : 12000;
  if (club.transferBudget < cost) {
    return { state, error: `Benötigt ${cost.toLocaleString('de-DE')} € Marketing-/Produktionsbudget.` };
  }

  if (itemId) {
    const item = merch.items.find((i) => i.id === itemId);
    if (!item) return { state, error: 'Artikel nicht gefunden.' };
    if ((item.dropCooldownUntilMatchday ?? 0) > state.currentMatchday) {
      return { state, error: `Drop erst wieder ab Spieltag ${item.dropCooldownUntilMatchday} möglich.` };
    }
    const demand = Math.round((club.reputation * 18 + merch.brandAwareness * 14 + club.fanApproval * 10) * (club.tier === 1 ? 3.5 : club.tier === 2 ? 1.8 : 0.7));
    const rev = Math.round(demand * item.price * 0.35);
    return {
      revenue: rev,
      state: {
        ...state,
        clubs: {
          ...state.clubs,
          [clubId]: {
            ...club,
            transferBudget: club.transferBudget - cost + rev,
            fanApproval: Math.min(100, club.fanApproval + 3),
          },
        },
        merchandising: {
          ...merch,
          brandAwareness: Math.min(100, merch.brandAwareness + 4),
          totalRevenueSeason: merch.totalRevenueSeason + rev,
          items: merch.items.map((i) =>
            i.id === itemId
              ? {
                  ...i,
                  active: true,
                  dropCooldownUntilMatchday: state.currentMatchday + 5,
                  unitsSoldSeason: i.unitsSoldSeason + demand,
                  revenueSeason: i.revenueSeason + rev,
                }
              : i
          ),
        },
      },
    };
  }

  // General Marketing Campaign
  return {
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - cost } },
      merchandising: {
        ...merch,
        brandAwareness: Math.min(100, merch.brandAwareness + 6),
        activeCampaignUntilMatchday: state.currentMatchday + 5,
      },
    },
  };
}

export function computeInitialFanBase(club: Club): number {
  const tierBase =
    club.tier === 1
      ? 360000
      : club.tier === 2
        ? 110000
        : club.tier === 3
          ? 34000
          : 9500;
  const repScale = 0.65 + (club.reputation / 100) * 1.45;
  const capScale = 0.75 + Math.min(1.5, club.stadiumCapacity / 45000);
  return Math.max(2500, Math.round((tierBase * repScale * capScale) / 100) * 100);
}

/**
 * Aktualisiert Fan-Zufriedenheit (club.fanApproval) UND die getrennte Gesamt-Fanbasis (attendance.totalFans).
 * Zuschauerschnitt (avgAttendance) bleibt separat erhalten.
 */
export function applyClubFanDelta(
  state: GameState,
  clubId: string,
  fanApprovalDelta: number,
  directFanCountDelta = 0
): GameState {
  const club = state.clubs[clubId];
  if (!club) return state;
  const nextApproval = Math.max(5, Math.min(100, club.fanApproval + fanApprovalDelta));
  const att = state.attendance ?? createInitialAttendanceState(club);
  const currentTotalFans = att.totalFans ?? computeInitialFanBase(club);
  const countDelta = Math.round(currentTotalFans * (fanApprovalDelta * 0.0018) + directFanCountDelta);
  const nextTotalFans = Math.max(1500, currentTotalFans + countDelta);

  return {
    ...state,
    clubs: {
      ...state.clubs,
      [clubId]: { ...club, fanApproval: nextApproval },
    },
    attendance:
      state.manager.currentClubId === clubId
        ? {
            ...att,
            totalFans: nextTotalFans,
            lastFanDelta: countDelta,
          }
        : state.attendance,
  };
}

export function createInitialAttendanceState(club: Club): AttendanceFanState {
  const ticketPrice = club.tier === 1 ? 34 : club.tier === 2 ? 22 : club.tier === 3 ? 16 : 12;
  const fill = Math.max(0.28, Math.min(0.88, club.fanApproval / 115 + club.reputation / 210));
  const avg = Math.round(club.stadiumCapacity * fill);
  return {
    ticketPrice,
    avgAttendance: avg,
    lastHomeAttendance: avg,
    totalTicketRevenueSeason: 0,
    moodMode: club.fanApproval >= 76 ? 'CHOREO' : club.fanApproval >= 55 ? 'POSITIV' : 'NEUTRAL',
    lastHeadline: 'Saisonstart: Fans freuen sich auf die Heimspiele.',
    totalFans: computeInitialFanBase(club),
    lastFanDelta: 0,
  };
}

export function setClubTicketPrice(state: GameState, price: number): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  const att = state.attendance ?? createInitialAttendanceState(club);
  const safePrice = Math.max(6, Math.min(75, Math.round(price)));
  const refPrice = club.tier === 1 ? 34 : club.tier === 2 ? 22 : club.tier === 3 ? 16 : 12;
  const fanDelta =
    safePrice > refPrice * 1.45 && att.ticketPrice <= refPrice * 1.45
      ? -6
      : safePrice < refPrice * 0.8 && att.ticketPrice >= refPrice * 0.8
        ? 3
        : 0;

  const updatedState = fanDelta !== 0 ? applyClubFanDelta(state, clubId, fanDelta) : state;
  return {
    ...updatedState,
    attendance: { ...(updatedState.attendance ?? att), ticketPrice: safePrice },
  };
}

export function evaluateHomeMatchAttendance(state: GameState, opponentClubId: string): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  const att = state.attendance ?? createInitialAttendanceState(club);
  const refPrice = club.tier === 1 ? 34 : club.tier === 2 ? 22 : club.tier === 3 ? 16 : 12;
  const pricePenalty = att.ticketPrice > refPrice * 1.25 ? Math.min(0.35, (att.ticketPrice - refPrice * 1.25) / 40) : 0;
  const rivalryBoost = (state.rivalries[opponentClubId]?.intensity ?? 0) >= 55 ? 0.14 : 0;

  let moodMode: AttendanceFanState['moodMode'] = 'NEUTRAL';
  let lastHeadline = 'Ordentliche Kulisse im eigenen Stadion.';
  let moodFactor = 1.0;

  if (club.fanApproval <= 34 || att.ticketPrice > refPrice * 1.65) {
    moodMode = 'PROTEST';
    moodFactor = 0.72;
    lastHeadline = 'Fan-Protest: Stimmungsboykott und Banner gegen die Klubführung!';
  } else if (club.fanApproval <= 48) {
    moodMode = 'UNRUHE';
    moodFactor = 0.86;
    lastHeadline = 'Unruhe auf den Rängen: Erste Pfiffe bei Ballverlusten.';
  } else if (club.fanApproval >= 76 || rivalryBoost > 0) {
    moodMode = 'CHOREO';
    moodFactor = 1.12;
    lastHeadline = rivalryBoost > 0 ? 'Derby-Choreo! Ausverkaufte Stimmung trägt das Team!' : 'Beeindruckende Choreo der Fankurve!';
  } else if (club.fanApproval >= 60) {
    moodMode = 'POSITIV';
    moodFactor = 1.02;
    lastHeadline = 'Positive, geschlossene Stimmung im Stadion.';
  }

  const totalFans = att.totalFans ?? computeInitialFanBase(club);
  const fanDemandFactor = Math.max(0.75, Math.min(1.25, totalFans / Math.max(1, computeInitialFanBase(club))));
  const rawFill = (0.42 + club.fanApproval / 180 + club.reputation / 280 + rivalryBoost - pricePenalty) * moodFactor * fanDemandFactor;
  const crowd = Math.max(250, Math.min(club.stadiumCapacity, Math.round(club.stadiumCapacity * Math.max(0.25, Math.min(1, rawFill)))));
  const revenue = Math.round(crowd * att.ticketPrice * 0.62); // Anteil nach Betriebskosten
  const nextAvg = Math.round(att.avgAttendance * 0.7 + crowd * 0.3);

  return {
    ...state,
    clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget + revenue } },
    attendance: {
      ...att,
      totalFans,
      lastHomeAttendance: crowd,
      avgAttendance: nextAvg,
      totalTicketRevenueSeason: att.totalTicketRevenueSeason + revenue,
      moodMode,
      lastHeadline,
    },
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

  const isMain = offer.tierType === 'HAUPTSPONSOR' || offer.category === 'TRIKOT';
  const maxCo = state.sponsors.maxCoSponsors ?? getMaxCoSponsorsForClub(club);
  const currentCos = state.sponsors.coSponsors ?? [];

  if (!isMain && currentCos.length >= maxCo) {
    return { state, error: `Alle ${maxCo} Co-Sponsor-Plätze sind bereits belegt.` };
  }

  const nextSponsors: SponsorState = {
    ...state.sponsors,
    mainSponsor: isMain ? offer : state.sponsors.mainSponsor ?? state.sponsors.shirt,
    shirt: isMain ? offer : state.sponsors.shirt,
    coSponsors: isMain ? currentCos : [...currentCos, offer],
    maxCoSponsors: maxCo,
    stadium: !isMain && offer.category === 'STADION' ? offer : state.sponsors.stadium,
    kit: !isMain && offer.category === 'AUSRUESTER' ? offer : state.sponsors.kit,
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
          description: `${isMain ? 'Hauptsponsor' : 'Co-Sponsor'} (${offer.durationYears ?? 2} J.) – ${offer.annualAmount.toLocaleString('de-DE')} €/Jahr (+${signingBonus.toLocaleString('de-DE')} € Antrittsprämie).`,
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

export function evaluateWeeklyFinancesAndDebt(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  if (!club) return state;

  const mainIncome = (state.sponsors.mainSponsor ?? state.sponsors.shirt)?.annualAmount ?? 0;
  const coList = state.sponsors.coSponsors ?? [];
  const coIncome =
    coList.length > 0
      ? coList.reduce((sum, s) => sum + s.annualAmount, 0)
      : (state.sponsors.stadium?.annualAmount ?? 0) + (state.sponsors.kit?.annualAmount ?? 0);
  const weeklySponsorIncome = Math.round((mainIncome + coIncome) / 34);

  // Weekly Merchandising revenue
  const merch = state.merchandising ?? createInitialMerchandising(club);
  const campaignBoost = merch.activeCampaignUntilMatchday >= state.currentMatchday ? 1.45 : 1.0;
  const starOvr = club.rosterIds.reduce((best, id) => Math.max(best, state.players[id]?.attributes.overall ?? 0), 50);
  const starFactor = Math.max(0.7, starOvr / 65);
  let weeklyMerchRevenue = 0;

  const nextMerchItems = merch.items.map((item) => {
    if (!item.active) return item;
    const priceRatio = item.price / Math.max(1, item.referencePrice);
    const elasticity = priceRatio <= 1 ? 1 + (1 - priceRatio) * 0.8 : Math.max(0.18, 1 - (priceRatio - 1) * 1.45);
    const units = Math.max(
      1,
      Math.round(
        ((club.reputation * 0.6 + merch.brandAwareness * 0.7 + club.fanApproval * 0.4) *
          starFactor *
          elasticity *
          campaignBoost *
          (club.tier === 1 ? 2.4 : club.tier === 2 ? 1.15 : 0.45)) /
          (item.isDrop ? 2.8 : 1.0)
      )
    );
    const rev = Math.round(units * item.price * 0.42); // Deckungsbeitrag
    weeklyMerchRevenue += rev;
    return {
      ...item,
      unitsSoldSeason: item.unitsSoldSeason + units,
      revenueSeason: item.revenueSeason + rev,
    };
  });

  const updatedBudget = club.transferBudget + weeklySponsorIncome + weeklyMerchRevenue;

  const debt = updatedBudget < 0 ? Math.abs(updatedBudget) : Math.max(0, state.finances.debt - weeklySponsorIncome - weeklyMerchRevenue);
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
    merchandising: {
      ...merch,
      totalRevenueSeason: merch.totalRevenueSeason + weeklyMerchRevenue,
      lastWeeklyRevenue: weeklyMerchRevenue,
      items: nextMerchItems,
    },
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

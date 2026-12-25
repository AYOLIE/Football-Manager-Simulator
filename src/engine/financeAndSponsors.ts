import type {
  AttendanceFanState,
  Club,
  ClubFinanceState,
  ClubGovernanceState,
  FanFactionState,
  GameState,
  InvestorOffer,
  JerseyDesignConfig,
  League,
  LicensingAuditReport,
  LicensingStatus,
  MemberElectionMotion,
  MerchandisingState,
  MerchPriceTier,
  MerchSeasonPhase,
  ObjectiveProgressStatus,
  SeasonObjective,
  SponsorBrandTier,
  SponsorDeal,
  SponsorExitClauseType,
  SponsorState,
  TaxLedgerState,
  TieredObjectiveItem,
  TieredSeasonObjectives,
} from '../types';
import { recalculateLeagueTable } from './competition';

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export interface SponsorBrandEntry {
  name: string;
  industry: string;
  brandTier: SponsorBrandTier;
  minReputation: number;
}

export const SPONSOR_BRAND_POOL: ReadonlyArray<SponsorBrandEntry> = [
  // REGIONAL (ab Reputation 0 — authentische Marken für Regionalliga & 3. Liga)
  { name: 'Stadtwerke Nord-Strom', industry: 'Energie', brandTier: 'REGIONAL', minReputation: 0 },
  { name: 'Brauhaus Bergquell', industry: 'Getränke', brandTier: 'REGIONAL', minReputation: 0 },
  { name: 'Bäckerei & Mühle Westend', industry: 'Handwerk', brandTier: 'REGIONAL', minReputation: 0 },
  { name: 'Sparkassa Rhein-Neckar', industry: 'Finanzen', brandTier: 'REGIONAL', minReputation: 0 },
  { name: 'Bauzentrum Krause', industry: 'Handwerk & Bau', brandTier: 'REGIONAL', minReputation: 0 },
  { name: 'Autohaus Südring', industry: 'Automobil', brandTier: 'REGIONAL', minReputation: 0 },
  { name: 'Getränke Hofmeister', industry: 'Getränke', brandTier: 'REGIONAL', minReputation: 0 },
  // NATIONAL (ab Reputation 55 — 2. Bundesliga / starke 3. Liga)
  { name: 'Rewa Frischemarkt', industry: 'Supermarkt', brandTier: 'NATIONAL', minReputation: 55 },
  { name: 'Lidel Discount', industry: 'Einzelhandel', brandTier: 'NATIONAL', minReputation: 55 },
  { name: 'DGL Express Logistik', industry: 'Logistik', brandTier: 'NATIONAL', minReputation: 55 },
  { name: 'EnBWerk Energie', industry: 'Energie', brandTier: 'NATIONAL', minReputation: 55 },
  { name: 'ProfiSport24', industry: 'Ausrüster', brandTier: 'NATIONAL', minReputation: 55 },
  { name: 'HansaBau Gruppe', industry: 'Bau & Immobilien', brandTier: 'NATIONAL', minReputation: 55 },
  { name: 'Veltiner Braukunst', industry: 'Getränke', brandTier: 'NATIONAL', minReputation: 55 },
  // INTERNATIONAL (ab Reputation 75 — Spitzenklubs 1. Bundesliga)
  { name: 'TeleKomm Deutschland', industry: 'Telekommunikation', brandTier: 'INTERNATIONAL', minReputation: 75 },
  { name: 'Allianzer Versicherung', industry: 'Finanzen', brandTier: 'INTERNATIONAL', minReputation: 75 },
  { name: 'Adidax Performance', industry: 'Ausrüster', brandTier: 'INTERNATIONAL', minReputation: 75 },
  { name: 'Pumax Teamwear', industry: 'Ausrüster', brandTier: 'INTERNATIONAL', minReputation: 75 },
  { name: 'Saphir Enterprise Cloud', industry: 'Software', brandTier: 'INTERNATIONAL', minReputation: 75 },
  { name: 'Lufthansee Cargo', industry: 'Luftfahrt', brandTier: 'INTERNATIONAL', minReputation: 75 },
  { name: 'VolksKraft Mobility', industry: 'Automobil', brandTier: 'INTERNATIONAL', minReputation: 75 },
];

export const SPONSOR_EXIT_CLAUSE_LABELS: Record<SponsorExitClauseType, string> = {
  KEINE: 'Keine Ausstiegsklausel',
  ABSTIEG_SOFORT_ENDE: 'Sofort-Ausstieg bei Abstieg',
  SKANDAL_KUENDIGUNG: 'Sonderkündigung bei Skandal',
  ZIEL_VERFEHLT: 'Ausstieg bei verfehltem Pflichtziel',
};

export const SPONSOR_TIER_LABELS: Record<SponsorBrandTier, string> = {
  REGIONAL: 'Regional',
  NATIONAL: 'National',
  INTERNATIONAL: 'International',
};

export function getMaxCoSponsorsForClub(club: Club): number {
  const base = club.tier === 1 ? 5 : club.tier === 2 ? 4 : club.tier === 3 ? 3 : 2;
  return base + (club.reputation >= 78 ? 1 : 0);
}

export function generateSponsorOffers(
  club: Club,
  seasonStartYear: number,
  trophyCount: number,
  currentMatchday = 1,
  maxCount?: number
): SponsorDeal[] {
  const tierFactor = club.tier === 1 ? 14 : club.tier === 2 ? 4.5 : club.tier === 3 ? 1.4 : 0.45;
  const trophyBonusMult = 1 + Math.min(0.8, trophyCount * 0.12);
  const baseMain = Math.round((220000 * tierFactor * trophyBonusMult) / 10000) * 10000;

  const eligiblePool = SPONSOR_BRAND_POOL.filter((b) => b.minReputation <= club.reputation + 2);
  const pool = eligiblePool.length >= 6 ? eligiblePool : SPONSOR_BRAND_POOL.filter((b) => b.brandTier === 'REGIONAL');
  const maxUnlockedTier: SponsorBrandTier =
    club.reputation + 2 >= 75 ? 'INTERNATIONAL' : club.reputation + 2 >= 55 ? 'NATIONAL' : 'REGIONAL';
  const topPool = pool.filter((b) => b.brandTier === maxUnlockedTier);
  const pickFrom = (arr: ReadonlyArray<SponsorBrandEntry>, idx: number) =>
    arr[(idx + club.name.length + seasonStartYear + Math.floor(currentMatchday / 3)) % arr.length];

  const main1 = pickFrom(topPool.length >= 2 ? topPool : pool, 0);
  const main2 = pickFrom(topPool.length >= 2 ? topPool : pool, 1);
  const co1 = pickFrom(pool, 3);
  const co2 = pickFrom(pool, 8);
  const co3 = pickFrom(pool, 13);
  const kit1 = pickFrom(topPool.length >= 3 ? topPool : pool, 2);

  const main2Ask = Math.round((baseMain * 1.18) / 10000) * 10000;
  const co1Ask = Math.round((baseMain * 0.32) / 5000) * 5000;
  const co2Ask = Math.round((baseMain * 0.38) / 5000) * 5000;
  const co3Ask = Math.round((baseMain * 0.28) / 5000) * 5000;
  const kit1Ask = Math.round((baseMain * 0.44) / 5000) * 5000;
  const expiresMatchday = currentMatchday + 5;

  const full: SponsorDeal[] = [
    {
      id: `sp-main-${seasonStartYear}-md${currentMatchday}-1`,
      name: main1.name,
      industry: main1.industry,
      brandTier: main1.brandTier,
      minReputation: main1.minReputation,
      exitClause: 'ABSTIEG_SOFORT_ENDE',
      negotiationPatience: 3,
      baseAskAmount: baseMain,
      category: 'TRIKOT',
      tierType: 'HAUPTSPONSOR',
      annualAmount: baseMain,
      titleBonus: Math.round(baseMain * 0.25),
      promotionBonus: Math.round(baseMain * 0.2),
      relegationPenaltyPercent: 25,
      europeBonus: club.tier <= 2 ? Math.round(baseMain * 0.3) : 0,
      durationYears: 2,
      contractUntilSeason: seasonStartYear + 2,
      expiresMatchday,
    },
    {
      id: `sp-main-${seasonStartYear}-md${currentMatchday}-2`,
      name: main2.name,
      industry: main2.industry,
      brandTier: main2.brandTier,
      minReputation: main2.minReputation,
      exitClause: 'SKANDAL_KUENDIGUNG',
      negotiationPatience: 3,
      baseAskAmount: main2Ask,
      category: 'TRIKOT',
      tierType: 'HAUPTSPONSOR',
      annualAmount: main2Ask,
      titleBonus: Math.round(baseMain * 0.18),
      promotionBonus: Math.round(baseMain * 0.28),
      relegationPenaltyPercent: 35,
      europeBonus: club.tier <= 2 ? Math.round(baseMain * 0.35) : 0,
      durationYears: 3,
      contractUntilSeason: seasonStartYear + 3,
      expiresMatchday: expiresMatchday + 1,
    },
    {
      id: `sp-co-${seasonStartYear}-md${currentMatchday}-1`,
      name: co1.name,
      industry: co1.industry,
      brandTier: co1.brandTier,
      minReputation: co1.minReputation,
      exitClause: 'KEINE',
      negotiationPatience: 3,
      baseAskAmount: co1Ask,
      category: 'STADION',
      tierType: 'CO_SPONSOR',
      annualAmount: co1Ask,
      titleBonus: Math.round(baseMain * 0.08),
      promotionBonus: Math.round(baseMain * 0.06),
      relegationPenaltyPercent: 20,
      durationYears: 1,
      contractUntilSeason: seasonStartYear + 1,
      expiresMatchday,
    },
    {
      id: `sp-co-${seasonStartYear}-md${currentMatchday}-2`,
      name: co2.name,
      industry: co2.industry,
      brandTier: co2.brandTier,
      minReputation: co2.minReputation,
      exitClause: 'SKANDAL_KUENDIGUNG',
      negotiationPatience: 3,
      baseAskAmount: co2Ask,
      category: 'STADION',
      tierType: 'CO_SPONSOR',
      annualAmount: co2Ask,
      titleBonus: Math.round(baseMain * 0.1),
      promotionBonus: Math.round(baseMain * 0.08),
      relegationPenaltyPercent: 20,
      durationYears: 2,
      contractUntilSeason: seasonStartYear + 2,
      expiresMatchday: expiresMatchday + 1,
    },
    {
      id: `sp-co-${seasonStartYear}-md${currentMatchday}-3`,
      name: co3.name,
      industry: co3.industry,
      brandTier: co3.brandTier,
      minReputation: co3.minReputation,
      exitClause: 'ZIEL_VERFEHLT',
      negotiationPatience: 3,
      baseAskAmount: co3Ask,
      category: 'AUSRUESTER',
      tierType: 'CO_SPONSOR',
      annualAmount: co3Ask,
      titleBonus: Math.round(baseMain * 0.07),
      promotionBonus: Math.round(baseMain * 0.05),
      relegationPenaltyPercent: 15,
      durationYears: 3,
      contractUntilSeason: seasonStartYear + 3,
      expiresMatchday: expiresMatchday + 2,
    },
    {
      id: `sp-kit-${seasonStartYear}-md${currentMatchday}-1`,
      name: kit1.name,
      industry: kit1.industry,
      brandTier: kit1.brandTier,
      minReputation: kit1.minReputation,
      exitClause: 'ABSTIEG_SOFORT_ENDE',
      negotiationPatience: 3,
      baseAskAmount: kit1Ask,
      category: 'AUSRUESTER',
      tierType: 'CO_SPONSOR',
      annualAmount: kit1Ask,
      titleBonus: Math.round(baseMain * 0.15),
      promotionBonus: Math.round(baseMain * 0.1),
      relegationPenaltyPercent: 20,
      durationYears: 2,
      contractUntilSeason: seasonStartYear + 2,
      expiresMatchday: expiresMatchday + 2,
    },
  ];

  // Scarce offer list gated by league tier / reputation (keeping highest unlocked tier at index 0)
  const targetCount = maxCount ?? (club.tier >= 3 ? 2 : 3);
  if (targetCount >= full.length) return full;
  const picks: SponsorDeal[] = [full[0]];
  if (targetCount >= 2) picks.push(full[2 + ((currentMatchday + club.name.length) % 3)]);
  if (targetCount >= 3) picks.push(full[(currentMatchday % 2 === 0) ? 1 : 5]);
  return picks.slice(0, targetCount);
}

export function negotiateSponsorOffer(
  state: GameState,
  offerId: string,
  proposal: {
    desiredAnnualAmount: number;
    durationYears: 1 | 2 | 3;
    exitClause: SponsorExitClauseType;
  }
): {
  state: GameState;
  outcome: 'ACCEPTED' | 'COUNTER' | 'WALKOUT';
  message: string;
  error?: string;
} {
  const clubId = state.manager.currentClubId;
  if (!clubId) {
    return { state, outcome: 'WALKOUT', message: 'Kein Verein aktiv.', error: 'Kein Verein aktiv.' };
  }
  const club = state.clubs[clubId];
  const offer = state.sponsors.availableOffers.find((s) => s.id === offerId);
  if (!offer) {
    return { state, outcome: 'WALKOUT', message: 'Angebot nicht gefunden.', error: 'Angebot nicht gefunden.' };
  }

  const baseAsk = offer.baseAskAmount ?? offer.annualAmount;
  const exitMult =
    proposal.exitClause === 'ZIEL_VERFEHLT'
      ? 1.09
      : proposal.exitClause === 'ABSTIEG_SOFORT_ENDE'
        ? 1.07
        : proposal.exitClause === 'SKANDAL_KUENDIGUNG'
          ? 1.06
          : 0.94;
  const durationMult = proposal.durationYears === 3 ? 1.06 : proposal.durationYears === 1 ? 0.95 : 1.0;
  const repExcess = Math.max(0, club.reputation - (offer.minReputation ?? 0));
  const repBonusMult = 1 + Math.min(0.08, repExcess * 0.0025);
  const maxWillingness = Math.round((baseAsk * exitMult * durationMult * repBonusMult) / 5000) * 5000;
  const desired = Math.max(5000, Math.round(proposal.desiredAnnualAmount / 5000) * 5000);
  const currentPatience = offer.negotiationPatience ?? 3;

  if (desired <= maxWillingness) {
    const revisedOffer: SponsorDeal = {
      ...offer,
      annualAmount: desired,
      durationYears: proposal.durationYears,
      contractUntilSeason: state.seasonStartYear + proposal.durationYears,
      exitClause: proposal.exitClause,
      lastCounterNote: 'Gegenangebot akzeptiert.',
    };
    const prepState: GameState = {
      ...state,
      sponsors: {
        ...state.sponsors,
        availableOffers: state.sponsors.availableOffers.map((s) => (s.id === offerId ? revisedOffer : s)),
      },
    };
    const signed = signSponsorDeal(prepState, offerId);
    if (signed.error) {
      return { state, outcome: 'COUNTER', message: signed.error, error: signed.error };
    }
    return {
      state: signed.state,
      outcome: 'ACCEPTED',
      message: `${offer.name} stimmt Ihrem Gegenangebot (${desired.toLocaleString('de-DE')} €/J., ${proposal.durationYears} J.) zu!`,
    };
  }

  if (desired > maxWillingness * 1.28 || currentPatience <= 1) {
    const msg =
      desired > maxWillingness * 1.28
        ? `${offer.name} bricht die Gespräche ab – Ihre Forderung liegt deutlich über der Schmerzgrenze.`
        : `${offer.name} verliert die Geduld und zieht das Angebot zurück.`;
    return {
      state: {
        ...state,
        sponsors: {
          ...state.sponsors,
          availableOffers: state.sponsors.availableOffers.filter((s) => s.id !== offerId),
        },
      },
      outcome: 'WALKOUT',
      message: msg,
    };
  }

  const counterAmount = Math.round(((offer.annualAmount + maxWillingness) / 2) / 5000) * 5000;
  const clampedCounter = Math.min(maxWillingness, Math.max(baseAsk, counterAmount));
  const nextPatience = currentPatience - 1;
  const counterMsg = `${offer.name}: Maximal ${clampedCounter.toLocaleString('de-DE')} €/J. bei ${proposal.durationYears} J. (${SPONSOR_EXIT_CLAUSE_LABELS[proposal.exitClause]}). Geduld: ${nextPatience}/3.`;
  return {
    state: {
      ...state,
      sponsors: {
        ...state.sponsors,
        availableOffers: state.sponsors.availableOffers.map((s) =>
          s.id === offerId
            ? {
                ...s,
                annualAmount: clampedCounter,
                durationYears: proposal.durationYears,
                contractUntilSeason: state.seasonStartYear + proposal.durationYears,
                exitClause: proposal.exitClause,
                negotiationPatience: nextPatience,
                lastCounterNote: counterMsg,
              }
            : s
        ),
      },
    },
    outcome: 'COUNTER',
    message: counterMsg,
  };
}

export function triggerSponsorExitClauses(
  state: GameState,
  trigger: 'SKANDAL' | 'ABSTIEG' | 'ZIEL_VERFEHLT'
): { state: GameState; terminatedNames: string[] } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, terminatedNames: [] };
  const club = state.clubs[clubId];
  if (!club) return { state, terminatedNames: [] };

  const targetClause: SponsorExitClauseType =
    trigger === 'SKANDAL'
      ? 'SKANDAL_KUENDIGUNG'
      : trigger === 'ABSTIEG'
        ? 'ABSTIEG_SOFORT_ENDE'
        : 'ZIEL_VERFEHLT';

  const terminatedNames: string[] = [];
  let mainSponsor = state.sponsors.mainSponsor ?? state.sponsors.shirt;
  if (mainSponsor?.exitClause === targetClause) {
    terminatedNames.push(`${mainSponsor.name} (Hauptsponsor)`);
    mainSponsor = null;
  }

  const nextCoSponsors: SponsorDeal[] = [];
  for (const co of state.sponsors.coSponsors ?? []) {
    if (co.exitClause === targetClause) {
      terminatedNames.push(`${co.name} (Co-Sponsor)`);
    } else {
      nextCoSponsors.push(co);
    }
  }

  if (terminatedNames.length === 0) {
    return { state, terminatedNames };
  }

  const reasonLabel =
    trigger === 'SKANDAL'
      ? 'Skandal-Sonderkündigung'
      : trigger === 'ABSTIEG'
        ? 'Abstiegs-Ausstiegsklausel'
        : 'Verfehltes Pflichtziel';
  const freshOffers = generateSponsorOffers(club, state.seasonStartYear, state.trophies?.length ?? 0);
  const season = formatSeasonLabel(state.seasonStartYear);

  return {
    terminatedNames,
    state: {
      ...state,
      sponsors: {
        ...state.sponsors,
        mainSponsor,
        shirt: mainSponsor,
        coSponsors: nextCoSponsors,
        stadium: nextCoSponsors.find((c) => c.category === 'STADION') ?? null,
        kit: nextCoSponsors.find((c) => c.category === 'AUSRUESTER') ?? null,
        availableOffers: freshOffers,
      },
      logbook: [
        {
          id: `log-sp-exit-${Date.now()}`,
          date: state.currentDate,
          season,
          category: 'BOARD',
          title: `Sponsor-Kündigung (${reasonLabel})`,
          description: `Vertraglich beendet: ${terminatedNames.join(', ')}. Neue Ersatzangebote stehen bereit.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function createInitialSponsors(club: Club, seasonStartYear: number): SponsorState {
  const full = generateSponsorOffers(club, seasonStartYear, 0, 1, 6);
  const main = full[0];
  const co1 = full[2];
  const initialOffers = club.tier <= 2 ? [full[1], full[3]] : [full[3]];
  return {
    shirt: main,
    stadium: co1,
    kit: null,
    mainSponsor: main,
    coSponsors: [co1],
    maxCoSponsors: getMaxCoSponsorsForClub(club),
    availableOffers: initialOffers.map((o) => ({ ...o, expiresMatchday: 6 })),
  };
}

export interface InvestorPoolTemplate {
  id: string;
  name: string;
  kind: InvestorOffer['kind'];
  scaleFactor: number;
  durationSeasons: number;
  revenueSharePercent: number;
  transferSaleCutPercent: number;
  minReputation: number;
  boardUltimatumFloor: number;
  targetObjective: SeasonObjective;
  conditionLabel: string;
}

export const INVESTOR_POOL: ReadonlyArray<InvestorPoolTemplate> = [
  {
    id: 'inv-local',
    name: 'Regionaler Förderkreis',
    kind: 'Regionaler Mäzen',
    scaleFactor: 0.65,
    durationSeasons: 3,
    revenueSharePercent: 0,
    transferSaleCutPercent: 0,
    minReputation: 0,
    boardUltimatumFloor: 24,
    targetObjective: 'Gesichertes Mittelfeld',
    conditionLabel: 'Geduldiger Kurs, 3 Saisons Laufzeit, keine Umsatzbeteiligung.',
  },
  {
    id: 'inv-heinz',
    name: 'Unternehmerfamilie Kern',
    kind: 'Regionaler Mäzen',
    scaleFactor: 0.85,
    durationSeasons: 2,
    revenueSharePercent: 0,
    transferSaleCutPercent: 5,
    minReputation: 0,
    boardUltimatumFloor: 26,
    targetObjective: 'Oberes Drittel',
    conditionLabel: '2 Saisons Laufzeit, 5 % Anteil an Transfererlösen, Ziel „Oberes Drittel“.',
  },
  {
    id: 'inv-brauerei',
    name: 'Kurpfalz Brau-Beteiligung',
    kind: 'Regionaler Mäzen',
    scaleFactor: 0.72,
    durationSeasons: 3,
    revenueSharePercent: 3,
    transferSaleCutPercent: 0,
    minReputation: 25,
    boardUltimatumFloor: 25,
    targetObjective: 'Oberes Drittel',
    conditionLabel: '3 % Anteil an wöchentlichen Sponsor-/Merch-Erlösen (3 Saisons).',
  },
  {
    id: 'inv-stiftung',
    name: 'Sportstiftung Süd-West',
    kind: 'Regionaler Mäzen',
    scaleFactor: 0.55,
    durationSeasons: 4,
    revenueSharePercent: 0,
    transferSaleCutPercent: 0,
    minReputation: 0,
    boardUltimatumFloor: 22,
    targetObjective: 'Klassenerhalt',
    conditionLabel: 'Sehr ruhig (4 Saisons), Fokus auf schuldenfreie Stabilität.',
  },
  {
    id: 'inv-mittelstand',
    name: 'Mittelstands-Konsortium Nord',
    kind: 'Strategischer Partner',
    scaleFactor: 1.15,
    durationSeasons: 2,
    revenueSharePercent: 4,
    transferSaleCutPercent: 0,
    minReputation: 35,
    boardUltimatumFloor: 28,
    targetObjective: 'Oberes Drittel',
    conditionLabel: '4 % Umsatzanteil, erhöhtes Vertrauensminimum (28 %), 2 Saisons.',
  },
  {
    id: 'inv-partner',
    name: 'Vektor Sport-Holding',
    kind: 'Strategischer Partner',
    scaleFactor: 1.4,
    durationSeasons: 3,
    revenueSharePercent: 5,
    transferSaleCutPercent: 8,
    minReputation: 30,
    boardUltimatumFloor: 30,
    targetObjective: 'Aufstieg',
    conditionLabel: '5 % Umsatzanteil, 8 % Transferbeteiligung, Ziel „Aufstieg“.',
  },
  {
    id: 'inv-logistik',
    name: 'Rheinhafen Kapitalpartner',
    kind: 'Strategischer Partner',
    scaleFactor: 1.3,
    durationSeasons: 3,
    revenueSharePercent: 4,
    transferSaleCutPercent: 5,
    minReputation: 42,
    boardUltimatumFloor: 29,
    targetObjective: 'Oberes Drittel',
    conditionLabel: '3 Saisons, 4 % Umsatzanteil & 5 % Transferbeteiligung.',
  },
  {
    id: 'inv-medien',
    name: 'Nordlicht Medien-Gruppe',
    kind: 'Strategischer Partner',
    scaleFactor: 1.55,
    durationSeasons: 2,
    revenueSharePercent: 6,
    transferSaleCutPercent: 0,
    minReputation: 50,
    boardUltimatumFloor: 31,
    targetObjective: 'Aufstieg',
    conditionLabel: '2 Saisons, 6 % Umsatzanteil, klares Aufstiegs-/Top-Ziel.',
  },
  {
    id: 'inv-immobilien',
    name: 'Alpenblick Immobilien AG',
    kind: 'Strategischer Partner',
    scaleFactor: 1.65,
    durationSeasons: 3,
    revenueSharePercent: 5,
    transferSaleCutPercent: 10,
    minReputation: 55,
    boardUltimatumFloor: 32,
    targetObjective: 'Aufstieg',
    conditionLabel: '3 Saisons, 5 % Umsatzanteil & 10 % Weiterverkaufsanteil.',
  },
  {
    id: 'inv-roi',
    name: 'Meridian Kapital',
    kind: 'Rendite-Investor',
    scaleFactor: 2.35,
    durationSeasons: 2,
    revenueSharePercent: 8,
    transferSaleCutPercent: 15,
    minReputation: 0,
    boardUltimatumFloor: 35,
    targetObjective: 'Aufstieg',
    conditionLabel: 'Streng: Ultimatum ab 35 % Vertrauen, 8 % Umsatz & 15 % Transferanteil.',
  },
  {
    id: 'inv-kestrel',
    name: 'Kestrel Equity Partners',
    kind: 'Rendite-Investor',
    scaleFactor: 2.6,
    durationSeasons: 2,
    revenueSharePercent: 10,
    transferSaleCutPercent: 12,
    minReputation: 52,
    boardUltimatumFloor: 36,
    targetObjective: 'Aufstieg',
    conditionLabel: 'Renditefokus: 10 % Umsatzanteil, 12 % Transferanteil, Ultimatum ab 36 %.',
  },
  {
    id: 'inv-helvetia',
    name: 'Helvetia Sports Fund',
    kind: 'Rendite-Investor',
    scaleFactor: 2.1,
    durationSeasons: 3,
    revenueSharePercent: 7,
    transferSaleCutPercent: 10,
    minReputation: 45,
    boardUltimatumFloor: 34,
    targetObjective: 'Oberes Drittel',
    conditionLabel: '3 Saisons, 7 % Umsatzanteil, 10 % Transferanteil, Ultimatum ab 34 %.',
  },
  {
    id: 'inv-atlas',
    name: 'Atlas Global Ventures',
    kind: 'Rendite-Investor',
    scaleFactor: 2.9,
    durationSeasons: 2,
    revenueSharePercent: 9,
    transferSaleCutPercent: 18,
    minReputation: 68,
    boardUltimatumFloor: 38,
    targetObjective: 'Aufstieg',
    conditionLabel: 'Hohes Kapital, aber streng: 9 % Umsatz & 18 % Transferanteil.',
  },
  {
    id: 'inv-donau',
    name: 'Donau Beteiligungs GmbH',
    kind: 'Regionaler Mäzen',
    scaleFactor: 0.95,
    durationSeasons: 3,
    revenueSharePercent: 2,
    transferSaleCutPercent: 0,
    minReputation: 28,
    boardUltimatumFloor: 25,
    targetObjective: 'Gesichertes Mittelfeld',
    conditionLabel: 'Verlässlicher Partner (3 Saisons), 2 % Umsatzanteil, geringe Auflagen.',
  },
];

export function generateInvestorOffers(club: Club, seedOffset = 0): InvestorOffer[] {
  const scale = club.tier === 1 ? 15 : club.tier === 2 ? 4 : club.tier === 3 ? 1.5 : 0.6;
  const eligible = INVESTOR_POOL.filter((i) => i.minReputation <= club.reputation + 4);
  const pool = eligible.length >= 3 ? eligible : INVESTOR_POOL;
  const count = club.tier <= 2 ? 3 : 2;
  const seedBase = Math.abs(club.name.length * 7 + club.tier * 13 + seedOffset);
  const chosen: InvestorPoolTemplate[] = [];

  for (let i = 0; i < pool.length && chosen.length < count; i++) {
    const candidate = pool[(seedBase + i * 3) % pool.length];
    if (!chosen.some((c) => c.id === candidate.id)) {
      chosen.push(candidate);
    }
  }
  return chosen.map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    kind: tpl.kind,
    cashInjection: Math.max(50000, Math.round((1000000 * tpl.scaleFactor * scale) / 10000) * 10000),
    conditionLabel: tpl.conditionLabel,
    targetObjective: tpl.targetObjective,
    boardUltimatumFloor: tpl.boardUltimatumFloor,
    durationSeasons: tpl.durationSeasons,
    revenueSharePercent: tpl.revenueSharePercent,
    transferSaleCutPercent: tpl.transferSaleCutPercent,
    minReputation: tpl.minReputation,
  }));
}

export function createInitialTaxLedger(club: Club): TaxLedgerState {
  const associationTicketLevyRate =
    club.tier === 1 ? 0.06 : club.tier === 2 ? 0.05 : club.tier === 3 ? 0.04 : 0.03;
  return {
    corporateTaxRate: 0.15,
    associationTicketLevyRate,
    solidarityTransferRate: 0.025,
    paidCorporateTaxSeason: 0,
    paidTicketLeviesSeason: 0,
    paidSolidarityLeviesSeason: 0,
    lastWeeklyTaxAndLevy: 0,
  };
}

export function createInitialFinances(club: Club): ClubFinanceState {
  return {
    debt: 0,
    insolvencyRisk: 'NIEDRIG',
    transferBanUntilMatchday: 0,
    pointsDeductedThisSeason: 0,
    activeInvestor: null,
    availableInvestors: generateInvestorOffers(club),
    taxLedger: createInitialTaxLedger(club),
  };
}

export function recordTransferSolidarityLevy(
  state: GameState,
  grossOutgoingFee: number
): { state: GameState; levy: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId || grossOutgoingFee <= 0) return { state, levy: 0 };
  const club = state.clubs[clubId];
  if (!club) return { state, levy: 0 };
  const ledger = state.finances.taxLedger ?? createInitialTaxLedger(club);
  const levy = Math.round(grossOutgoingFee * ledger.solidarityTransferRate);
  if (levy <= 0) return { state, levy: 0 };
  return {
    levy,
    state: {
      ...state,
      finances: {
        ...state.finances,
        taxLedger: {
          ...ledger,
          paidSolidarityLeviesSeason: ledger.paidSolidarityLeviesSeason + levy,
        },
      },
    },
  };
}

export function evaluateLicensingAudit(state: GameState): LicensingAuditReport {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) {
    return {
      status: 'LIZENZ_SICHER',
      liquidityBuffer: 0,
      wageToRevenueRatio: 0,
      estimatedAnnualRevenue: 0,
      annualWageLoad: 0,
      debtCeiling: 350000,
      conditions: [],
      lastAuditDate: state.currentDate,
    };
  }
  const club = state.clubs[clubId];
  const fin = state.finances;
  const debtCeiling =
    club.tier === 1 ? 8000000 : club.tier === 2 ? 2500000 : club.tier === 3 ? 900000 : 350000;

  const annualPlayerWages = club.rosterIds.reduce((sum, id) => {
    const p = state.players[id];
    if (!p) return sum;
    return sum + Math.round(p.salary * (p.contractFrozen ? 0.4 : 1));
  }, 0);
  const annualStaffWages = club.staffIds.reduce((sum, id) => sum + (state.staff[id]?.salary ?? 0), 0);
  const annualWageLoad = annualPlayerWages + annualStaffWages;

  const mainIncome = (state.sponsors.mainSponsor ?? state.sponsors.shirt)?.annualAmount ?? 0;
  const coList = state.sponsors.coSponsors ?? [];
  const coIncome =
    coList.length > 0
      ? coList.reduce((sum, s) => sum + s.annualAmount, 0)
      : (state.sponsors.stadium?.annualAmount ?? 0) + (state.sponsors.kit?.annualAmount ?? 0);
  const att = state.attendance ?? createInitialAttendanceState(club);
  const projectedTickets = Math.round(att.avgAttendance * att.ticketPrice * 0.62 * 17);
  const merch = state.merchandising ?? createInitialMerchandising(club);
  const projectedMerch = Math.max(
    club.tier === 1 ? 1500000 : club.tier === 2 ? 420000 : club.tier === 3 ? 130000 : 50000,
    merch.lastWeeklyRevenue * 34
  );
  const estimatedAnnualRevenue = Math.max(100000, mainIncome + coIncome + projectedTickets + projectedMerch);
  const wageToRevenueRatio = Number((annualWageLoad / estimatedAnnualRevenue).toFixed(2));
  const liquidityBuffer = club.transferBudget - fin.debt;

  const conditions: string[] = [];
  let status: LicensingStatus = 'LIZENZ_SICHER';

  if (fin.debt > debtCeiling) {
    status = 'GEFAEHRDET';
    conditions.push(`Schulden-Obergrenze überschritten (${fin.debt.toLocaleString('de-DE')} € / max. ${debtCeiling.toLocaleString('de-DE')} €).`);
  } else if (fin.debt > debtCeiling * 0.45) {
    status = 'AUFLAGEN';
    conditions.push(`Schuldenstand beobachten (${fin.debt.toLocaleString('de-DE')} € von ${debtCeiling.toLocaleString('de-DE')} € Grenze).`);
  }

  if (club.transferBudget < -Math.round(debtCeiling * 0.6)) {
    status = 'GEFAEHRDET';
    conditions.push('Negatives Liquiditätskonto gefährdet die Zulassung.');
  } else if (club.transferBudget < 0) {
    if (status === 'LIZENZ_SICHER') status = 'AUFLAGEN';
    conditions.push('Transferbudget im Minus: Keine teuren Zugänge bis zum Ausgleich.');
  }

  if (wageToRevenueRatio > 1.15) {
    status = 'GEFAEHRDET';
    conditions.push(`Gehaltsquote kritisch (${Math.round(wageToRevenueRatio * 100)}% der geschätzten Erlöse).`);
  } else if (wageToRevenueRatio > 0.88) {
    if (status === 'LIZENZ_SICHER') status = 'AUFLAGEN';
    conditions.push(`Gehaltsquote erhöht (${Math.round(wageToRevenueRatio * 100)}% – Richtwert ≤ 88%).`);
  }

  if (conditions.length === 0) {
    conditions.push('Alle Liquiditäts-, Schulden- und Gehaltskriterien erfüllt.');
  }

  return {
    status,
    liquidityBuffer,
    wageToRevenueRatio,
    estimatedAnnualRevenue,
    annualWageLoad,
    debtCeiling,
    conditions,
    lastAuditDate: state.currentDate,
  };
}

export interface MerchSeasonalityInfo {
  phase: MerchSeasonPhase;
  label: string;
  demandMultiplier: number;
  dropBonusMultiplier: number;
  favoredItemIds: string[];
}

export function getCurrentMerchSeasonality(currentDate: string, currentMatchday = 1): MerchSeasonalityInfo {
  const month = Number(currentDate?.slice(5, 7));
  if (month === 12 || month === 1) {
    return {
      phase: 'WEIHNACHTSGESCHAEFT',
      label: 'Weihnachts- & Wintergeschäft',
      demandMultiplier: 1.36,
      dropBonusMultiplier: 1.35,
      favoredItemIds: ['merch-jersey', 'merch-scarf', 'merch-drop'],
    };
  }
  if (month === 7 || month === 8 || month === 9 || (Number.isNaN(month) && currentMatchday <= 6)) {
    return {
      phase: 'SAISONSTART_SOMMER',
      label: 'Saisonstart & Trikot-Boom',
      demandMultiplier: 1.24,
      dropBonusMultiplier: 1.2,
      favoredItemIds: ['merch-jersey', 'merch-cap'],
    };
  }
  if (month === 10 || month === 11) {
    return {
      phase: 'HERBST_SPIELBETRIEB',
      label: 'Herbst- & Flutlichtwochen',
      demandMultiplier: 1.06,
      dropBonusMultiplier: 1.1,
      favoredItemIds: ['merch-scarf', 'merch-retro'],
    };
  }
  if (month === 4 || month === 5 || month === 6) {
    return {
      phase: 'SAISONFINALE',
      label: 'Saisonfinale & Endspurt',
      demandMultiplier: 1.18,
      dropBonusMultiplier: 1.25,
      favoredItemIds: ['merch-drop', 'merch-cap'],
    };
  }
  return {
    phase: 'REGULAER_FRUEHJAHR',
    label: 'Regulärer Frühjahrsbetrieb',
    demandMultiplier: 1.0,
    dropBonusMultiplier: 1.0,
    favoredItemIds: [],
  };
}

export function evaluateMerchPriceTier(
  price: number,
  referencePrice: number
): { tier: MerchPriceTier; detailLabel: string; elasticity: number; ratio: number } {
  const ratio = price / Math.max(1, referencePrice);
  if (ratio <= 1.15) {
    const elasticity = Math.max(0.92, Math.min(1.35, 1.32 - (ratio - 0.8) * 1.05));
    return {
      tier: 'Fair',
      detailLabel: ratio <= 0.9 ? 'Fair (günstig)' : 'Fair',
      elasticity,
      ratio,
    };
  }
  if (ratio <= 1.38) {
    const elasticity = Math.max(0.54, Math.min(0.92, 0.92 - (ratio - 1.15) * 1.55));
    return { tier: 'Teuer', detailLabel: 'Teuer', elasticity, ratio };
  }
  const elasticity = Math.max(0.16, Math.min(0.54, 0.54 - (ratio - 1.38) * 1.1));
  return { tier: 'Überzogen', detailLabel: 'Überzogen', elasticity, ratio };
}

export function createDefaultJerseyDesign(club: Club): JerseyDesignConfig {
  const primary = /^#[0-9a-fA-F]{6}$/.test(club.primaryColor) ? club.primaryColor : '#1f2937';
  const secondary = /^#[0-9a-fA-F]{6}$/.test(club.secondaryColor) ? club.secondaryColor : '#e5e7eb';
  return {
    collar: 'RUNDHALS',
    pattern: 'LAENGSSTREIFEN',
    primaryColor: primary,
    secondaryColor: secondary,
    numberColor: secondary,
    numberStyle: 'KLASSISCH',
    previewNumber: 10,
    sponsorPlacement: 'BRUST_MITTE',
    sleevePatch: true,
  };
}

export function updateJerseyDesign(state: GameState, patch: Partial<JerseyDesignConfig>): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) return state;
  const current = state.jerseyDesign ?? createDefaultJerseyDesign(state.clubs[clubId]);
  const safeNum =
    patch.previewNumber !== undefined
      ? Math.max(1, Math.min(99, Math.round(patch.previewNumber)))
      : current.previewNumber;
  return {
    ...state,
    jerseyDesign: {
      ...current,
      ...patch,
      previewNumber: safeNum,
      customizedSeason: state.seasonStartYear,
    },
  };
}

export function serializeJerseyDesignJson(design: JerseyDesignConfig): string {
  return JSON.stringify(design, null, 2);
}

export function parseJerseyDesignJson(
  rawJson: string
): { design?: JerseyDesignConfig; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<JerseyDesignConfig>;
    const validCollars = new Set<JerseyDesignConfig['collar']>(['RUNDHALS', 'V_KRAGEN', 'POLO']);
    const validPatterns = new Set<JerseyDesignConfig['pattern']>([
      'UNI',
      'LAENGSSTREIFEN',
      'QUERSTREIFEN',
      'SCHAERPE',
      'HALBIERT',
    ]);
    const validStyles = new Set<JerseyDesignConfig['numberStyle']>(['KLASSISCH', 'BLOCK', 'KOMPAKT']);
    const validPlacement = new Set<JerseyDesignConfig['sponsorPlacement']>([
      'BRUST_MITTE',
      'BRUST_HOCH',
      'KOMPAKT_LINKS',
      'KEIN_AUFDRUCK',
    ]);
    const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);

    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Ungültiges JSON-Format.' };
    }
    const collar = validCollars.has(parsed.collar as JerseyDesignConfig['collar'])
      ? (parsed.collar as JerseyDesignConfig['collar'])
      : 'RUNDHALS';
    const pattern = validPatterns.has(parsed.pattern as JerseyDesignConfig['pattern'])
      ? (parsed.pattern as JerseyDesignConfig['pattern'])
      : 'UNI';
    const numberStyle = validStyles.has(parsed.numberStyle as JerseyDesignConfig['numberStyle'])
      ? (parsed.numberStyle as JerseyDesignConfig['numberStyle'])
      : 'KLASSISCH';
    const sponsorPlacement = validPlacement.has(
      parsed.sponsorPlacement as JerseyDesignConfig['sponsorPlacement']
    )
      ? (parsed.sponsorPlacement as JerseyDesignConfig['sponsorPlacement'])
      : 'BRUST_MITTE';

    return {
      design: {
        collar,
        pattern,
        primaryColor: isHex(parsed.primaryColor) ? parsed.primaryColor : '#1f2937',
        secondaryColor: isHex(parsed.secondaryColor) ? parsed.secondaryColor : '#e5e7eb',
        numberColor: isHex(parsed.numberColor) ? parsed.numberColor : '#ffffff',
        numberStyle,
        previewNumber: Math.max(1, Math.min(99, Number(parsed.previewNumber) || 10)),
        sponsorPlacement,
        sleevePatch: Boolean(parsed.sleevePatch),
        customizedSeason: typeof parsed.customizedSeason === 'number' ? parsed.customizedSeason : undefined,
      },
    };
  } catch {
    return { error: 'JSON konnte nicht gelesen werden.' };
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildJerseySvgString(
  design: JerseyDesignConfig,
  view: 'FRONT' | 'BACK',
  sponsorName: string,
  clubShortName: string
): string {
  const clipId = `kit-clip-${view.toLowerCase()}`;
  const torsoPath =
    'M62 24 L94 14 L126 14 L158 24 L204 54 L184 92 L156 76 L156 206 L64 206 L64 76 L36 92 L16 54 Z';

  let patternMarkup = '';
  if (design.pattern === 'LAENGSSTREIFEN') {
    patternMarkup = [76, 102, 128].map((x) => `<rect x="${x}" y="14" width="14" height="196" fill="${design.secondaryColor}" opacity="0.88" />`).join('');
  } else if (design.pattern === 'QUERSTREIFEN') {
    patternMarkup = [48, 86, 124, 162].map((y) => `<rect x="16" y="${y}" width="190" height="16" fill="${design.secondaryColor}" opacity="0.88" />`).join('');
  } else if (design.pattern === 'SCHAERPE') {
    patternMarkup = `<polygon points="154,18 176,30 68,208 46,196" fill="${design.secondaryColor}" opacity="0.9" />`;
  } else if (design.pattern === 'HALBIERT') {
    patternMarkup = `<rect x="110" y="12" width="100" height="200" fill="${design.secondaryColor}" opacity="0.92" />`;
  }

  let collarMarkup = `<path d="M90 14 Q110 38 130 14" fill="#0b0d10" stroke="${design.secondaryColor}" stroke-width="5" />`;
  if (design.collar === 'V_KRAGEN') {
    collarMarkup = `<polygon points="90,14 110,46 130,14" fill="#0b0d10" stroke="${design.secondaryColor}" stroke-width="4" />`;
  } else if (design.collar === 'POLO') {
    collarMarkup = `<polygon points="84,14 110,36 136,14 128,6 92,6" fill="${design.secondaryColor}" /><rect x="107" y="30" width="6" height="22" fill="${design.secondaryColor}" />`;
  }

  const sleevePatchMarkup = design.sleevePatch
    ? `<rect x="164" y="64" width="14" height="14" rx="2" fill="${design.secondaryColor}" stroke="#0b0d10" stroke-width="1" />`
    : '';

  let contentMarkup = '';
  if (view === 'FRONT') {
    const cleanSponsor = escapeXml((sponsorName || 'SPONSOR').slice(0, 14).toUpperCase());
    const cleanClub = escapeXml((clubShortName || 'FC').slice(0, 5).toUpperCase());
    const crestMarkup = `<rect x="128" y="54" width="18" height="20" rx="3" fill="${design.secondaryColor}" stroke="#0b0d10" stroke-width="1.2" /><text x="137" y="67" font-size="7" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle" fill="${design.primaryColor}">${cleanClub}</text>`;
    let sponsorMarkup = '';
    if (design.sponsorPlacement === 'BRUST_MITTE') {
      sponsorMarkup = `<rect x="74" y="96" width="72" height="24" rx="2" fill="#0b0d10" opacity="0.65" /><text x="110" y="112" font-size="9" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle" fill="#f4f4f5">${cleanSponsor}</text>`;
    } else if (design.sponsorPlacement === 'BRUST_HOCH') {
      sponsorMarkup = `<rect x="76" y="79" width="68" height="20" rx="2" fill="#0b0d10" opacity="0.65" /><text x="110" y="93" font-size="8.5" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle" fill="#f4f4f5">${cleanSponsor}</text>`;
    } else if (design.sponsorPlacement === 'KOMPAKT_LINKS') {
      sponsorMarkup = `<rect x="74" y="56" width="44" height="16" rx="2" fill="#0b0d10" opacity="0.7" /><text x="96" y="67" font-size="6.5" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle" fill="#f4f4f5">${cleanSponsor.slice(0, 8)}</text>`;
    }
    contentMarkup = `${crestMarkup}${sponsorMarkup}`;
  } else {
    const fontFamily =
      design.numberStyle === 'BLOCK'
        ? 'Impact, Arial Black, sans-serif'
        : design.numberStyle === 'KOMPAKT'
          ? 'Courier New, monospace'
          : 'Arial, Helvetica, sans-serif';
    const fontWeight = design.numberStyle === 'KOMPAKT' ? '700' : '900';
    const cleanClub = escapeXml((clubShortName || 'CLUB').toUpperCase());
    contentMarkup = `<text x="110" y="68" font-size="11" letter-spacing="1.5" font-family="Arial, sans-serif" font-weight="bold" text-anchor="middle" fill="${design.numberColor}">${cleanClub}</text><text x="110" y="148" font-size="66" font-family="${fontFamily}" font-weight="${fontWeight}" text-anchor="middle" fill="${design.numberColor}" stroke="#0b0d10" stroke-width="1.5">${design.previewNumber}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220" width="220" height="220"><defs><clipPath id="${clipId}"><path d="${torsoPath}" /></clipPath></defs><path d="${torsoPath}" fill="${design.primaryColor}" /><g clip-path="url(#${clipId})">${patternMarkup}${sleevePatchMarkup}</g><path d="${torsoPath}" fill="none" stroke="#3f3f46" stroke-width="2" />${collarMarkup}${contentMarkup}</svg>`;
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
    const seasonality = getCurrentMerchSeasonality(state.currentDate, state.currentMatchday);
    const priceEval = evaluateMerchPriceTier(item.price, item.referencePrice);
    const seasonBoost = seasonality.favoredItemIds.includes(item.id)
      ? seasonality.dropBonusMultiplier
      : 1 + (seasonality.dropBonusMultiplier - 1) * 0.5;
    const demand = Math.max(
      20,
      Math.round(
        (club.reputation * 18 + merch.brandAwareness * 14 + club.fanApproval * 10) *
          (club.tier === 1 ? 3.5 : club.tier === 2 ? 1.8 : 0.7) *
          priceEval.elasticity *
          seasonBoost
      )
    );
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
  const cap = state.governance?.ticketPriceCap ?? null;
  const upperBound = cap !== null ? Math.min(75, cap) : 75;
  const safePrice = Math.max(6, Math.min(upperBound, Math.round(price)));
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
  const ultrasMood = state.governance?.factions.find((f) => f.id === 'ULTRAS_KURVE')?.mood ?? 65;
  const ultrasBoycott = Boolean(state.governance?.ultrasBoycottActive || ultrasMood < 28);

  let moodMode: AttendanceFanState['moodMode'] = 'NEUTRAL';
  let lastHeadline = 'Ordentliche Kulisse im eigenen Stadion.';
  let moodFactor = 1.0;

  if (ultrasBoycott || club.fanApproval <= 34 || att.ticketPrice > refPrice * 1.65) {
    moodMode = 'PROTEST';
    moodFactor = ultrasBoycott ? 0.7 : 0.72;
    lastHeadline = ultrasBoycott
      ? 'Ultras-Boykott: Stiller Support und Protestbanner in der Kurve.'
      : 'Fan-Protest: Stimmungsboykott und Banner gegen die Klubführung!';
  } else if (club.fanApproval <= 48) {
    moodMode = 'UNRUHE';
    moodFactor = 0.86;
    lastHeadline = 'Unruhe auf den Rängen: Erste Pfiffe bei Ballverlusten.';
  } else if (ultrasMood >= 78 || club.fanApproval >= 76 || rivalryBoost > 0) {
    moodMode = 'CHOREO';
    moodFactor = ultrasMood >= 78 ? 1.15 : 1.12;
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
  const grossRevenue = Math.round(crowd * att.ticketPrice * 0.62); // Anteil nach Betriebskosten
  const ledger = state.finances.taxLedger ?? createInitialTaxLedger(club);
  const ticketLevy = Math.round(grossRevenue * ledger.associationTicketLevyRate);
  const netRevenue = Math.max(0, grossRevenue - ticketLevy);
  const nextAvg = Math.round(att.avgAttendance * 0.7 + crowd * 0.3);

  return {
    ...state,
    clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget + netRevenue } },
    finances: {
      ...state.finances,
      taxLedger: {
        ...ledger,
        paidTicketLeviesSeason: ledger.paidTicketLeviesSeason + ticketLevy,
      },
    },
    attendance: {
      ...att,
      totalFans,
      lastHomeAttendance: crowd,
      avgAttendance: nextAvg,
      totalTicketRevenueSeason: att.totalTicketRevenueSeason + netRevenue,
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
  if (offer.kind === 'Rendite-Investor' && state.governance?.strict50Plus1Enforced) {
    return {
      state,
      error: 'Satzungssperre: Die Mitgliederversammlung hat Rendite-Investoren per 50+1-Beschluss ausgeschlossen.',
    };
  }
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
          durationSeasons: offer.durationSeasons,
          revenueSharePercent: offer.revenueSharePercent,
          transferSaleCutPercent: offer.transferSaleCutPercent,
          expiresAtSeasonStartYear: offer.durationSeasons
            ? state.seasonStartYear + offer.durationSeasons
            : undefined,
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

  // Weekly Merchandising revenue (mit Saisonalität & gleitender Preislogik)
  const merch = state.merchandising ?? createInitialMerchandising(club);
  const seasonality = getCurrentMerchSeasonality(state.currentDate, state.currentMatchday);
  const campaignBoost = merch.activeCampaignUntilMatchday >= state.currentMatchday ? 1.45 : 1.0;
  const starOvr = club.rosterIds.reduce((best, id) => Math.max(best, state.players[id]?.attributes.overall ?? 0), 50);
  const starFactor = Math.max(0.7, starOvr / 65);
  let weeklyMerchRevenue = 0;

  const nextMerchItems = merch.items.map((item) => {
    if (!item.active) return item;
    const priceEval = evaluateMerchPriceTier(item.price, item.referencePrice);
    const seasonFactor = seasonality.favoredItemIds.includes(item.id)
      ? seasonality.demandMultiplier
      : 1 + (seasonality.demandMultiplier - 1) * 0.45;
    const units = Math.max(
      1,
      Math.round(
        ((club.reputation * 0.6 + merch.brandAwareness * 0.7 + club.fanApproval * 0.4) *
          starFactor *
          priceEval.elasticity *
          seasonFactor *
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

  // Ertrags-/Körperschaftssteuer nur auf positiven wöchentlichen Betriebsüberschuss
  const ledger = state.finances.taxLedger ?? createInitialTaxLedger(club);
  const weeklyPlayerWages = Math.round(
    club.rosterIds.reduce((s, id) => {
      const p = state.players[id];
      if (!p) return s;
      return s + p.salary * (p.contractFrozen ? 0.4 : 1);
    }, 0) / 34
  );
  const weeklyStaffWages = Math.round(
    club.staffIds.reduce((s, id) => s + (state.staff[id]?.salary ?? 0), 0) / 34
  );
  const weeklyOperatingSurplus = weeklySponsorIncome + weeklyMerchRevenue - weeklyPlayerWages - weeklyStaffWages;
  const weeklyCorporateTax =
    weeklyOperatingSurplus > 0 ? Math.round(weeklyOperatingSurplus * ledger.corporateTaxRate) : 0;
  const nextTaxLedger: TaxLedgerState = {
    ...ledger,
    paidCorporateTaxSeason: ledger.paidCorporateTaxSeason + weeklyCorporateTax,
    lastWeeklyTaxAndLevy: weeklyCorporateTax,
  };

  const grossWeeklyInflow = weeklySponsorIncome + weeklyMerchRevenue;
  const investorShareRate = Math.max(0, state.finances.activeInvestor?.revenueSharePercent ?? 0) / 100;
  const investorShare = grossWeeklyInflow > 0 ? Math.round(grossWeeklyInflow * investorShareRate) : 0;
  const netWeeklyInflow = grossWeeklyInflow - investorShare - weeklyCorporateTax;
  const updatedBudget = club.transferBudget + netWeeklyInflow;

  const debt = updatedBudget < 0 ? Math.abs(updatedBudget) : Math.max(0, state.finances.debt - netWeeklyInflow);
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

  const intermediate: GameState = {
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
      taxLedger: nextTaxLedger,
    },
    logbook,
  };
  const rotated = rotateSponsorAndInvestorOffersWeekly(intermediate);
  return {
    ...rotated,
    finances: {
      ...rotated.finances,
      licensingAudit: evaluateLicensingAudit(rotated),
    },
  };
}

export function rotateSponsorAndInvestorOffersWeekly(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  if (!club) return state;

  const md = state.currentMatchday;
  const maxOpen = club.tier <= 2 ? 3 : 2;
  let nextOffers = (state.sponsors.availableOffers ?? []).filter(
    (o) => o.expiresMatchday === undefined || o.expiresMatchday >= md
  );
  // Rotate in 0–1 scarce new offer every 3 matchdays (or when empty every 2 matchdays)
  const shouldRotateIn =
    nextOffers.length < maxOpen && (md % 3 === 0 || (nextOffers.length === 0 && md % 2 === 0));
  if (shouldRotateIn) {
    const candidates = generateSponsorOffers(club, state.seasonStartYear, state.trophies?.length ?? 0, md, 6);
    const fresh = candidates.find(
      (c) =>
        !nextOffers.some((o) => o.name === c.name) &&
        state.sponsors.mainSponsor?.name !== c.name &&
        !(state.sponsors.coSponsors ?? []).some((co) => co.name === c.name)
    );
    if (fresh) {
      nextOffers = [...nextOffers, { ...fresh, expiresMatchday: md + 5 }];
    }
  }

  let nextInvestors = state.finances.availableInvestors;
  if (md > 1 && md % 6 === 0 && !state.finances.activeInvestor) {
    nextInvestors = generateInvestorOffers(club, md + state.seasonStartYear);
  }

  return {
    ...state,
    sponsors: { ...state.sponsors, availableOffers: nextOffers },
    finances: { ...state.finances, availableInvestors: nextInvestors },
  };
}

export function buildTieredSeasonObjectives(
  club: Club,
  league: League | undefined,
  seasonStartYear: number,
  mainObjective: SeasonObjective
): TieredSeasonObjectives {
  const teamCount = league?.clubIds.length ?? 18;
  const tierScale = club.tier === 1 ? 2500000 : club.tier === 2 ? 650000 : club.tier === 3 ? 180000 : 45000;
  const season = formatSeasonLabel(seasonStartYear);

  let pflichtRank = Math.max(6, teamCount - 4);
  let wunschRank = Math.max(4, Math.floor(teamCount * 0.5));
  let bonusRank = Math.max(2, Math.floor(teamCount * 0.25));
  let pflichtLabel = `Klassenerhalt (mind. Platz ${pflichtRank})`;
  let wunschLabel = `Gesichertes Mittelfeld (Top ${wunschRank})`;
  let bonusLabel = `Oben angreifen (Top ${bonusRank})`;

  if (mainObjective === 'Aufstieg') {
    pflichtRank = Math.max(3, Math.min(6, Math.floor(teamCount * 0.3)));
    wunschRank = 3;
    bonusRank = 1;
    pflichtLabel = `Aufstiegsrennen (Top ${pflichtRank})`;
    wunschLabel = 'Relegation / Aufstiegsplatz (Top 3)';
    bonusLabel = 'Meisterschaft (Platz 1)';
  } else if (mainObjective === 'Oberes Drittel') {
    pflichtRank = Math.max(6, Math.floor(teamCount * 0.55));
    wunschRank = Math.max(3, Math.floor(teamCount * 0.33));
    bonusRank = 2;
    pflichtLabel = `Sichere Tabellenhälfte (Top ${pflichtRank})`;
    wunschLabel = `Oberes Drittel (Top ${wunschRank})`;
    bonusLabel = 'Direkter Aufstiegs-/Spitzenplatz (Top 2)';
  } else if (mainObjective === 'Gesichertes Mittelfeld') {
    pflichtRank = Math.max(8, teamCount - 5);
    wunschRank = Math.max(5, Math.floor(teamCount * 0.48));
    bonusRank = Math.max(3, Math.floor(teamCount * 0.28));
    pflichtLabel = `Keine Abstiegssorgen (Top ${pflichtRank})`;
    wunschLabel = `Obere Tabellenhälfte (Top ${wunschRank})`;
    bonusLabel = `Überraschungs-Saison (Top ${bonusRank})`;
  }

  const pflicht: TieredObjectiveItem = {
    tier: 'PFLICHT',
    label: pflichtLabel,
    targetMaxRank: pflichtRank,
    rewardBudget: Math.round(tierScale * 0.5),
    rewardConfidence: 5,
    rewardReputation: 1,
    status: 'AUF_KURS',
  };
  const wunsch: TieredObjectiveItem = {
    tier: 'WUNSCH',
    label: wunschLabel,
    targetMaxRank: wunschRank,
    rewardBudget: tierScale,
    rewardConfidence: 8,
    rewardReputation: 2,
    status: 'AUF_KURS',
  };
  const bonus: TieredObjectiveItem = {
    tier: 'BONUS',
    label: bonusLabel,
    targetMaxRank: bonusRank,
    targetMinGoalDiff: club.tier === 1 ? 10 : 8,
    rewardBudget: Math.round(tierScale * 1.8),
    rewardConfidence: 12,
    rewardReputation: 4,
    status: 'WACKELT',
  };
  return { season, pflicht, wunsch, bonus };
}

function evalSingleObjective(
  item: TieredObjectiveItem,
  rank: number,
  goalDiff: number,
  seasonOver: boolean
): ObjectiveProgressStatus {
  const maxR = item.targetMaxRank ?? 18;
  const rankOk = rank <= maxR && (item.targetMinGoalDiff === undefined || goalDiff >= item.targetMinGoalDiff || rank <= Math.max(1, maxR - 1));
  if (seasonOver) {
    return rankOk ? 'ERREICHT' : 'VERFEHLT';
  }
  if (rankOk) return 'AUF_KURS';
  if (rank <= maxR + 2) return 'WACKELT';
  return 'GEFAEHRDET';
}

export function evaluateTieredObjectivesProgress(
  state: GameState,
  seasonOver = false
): TieredSeasonObjectives | undefined {
  const clubId = state.manager.currentClubId;
  if (!clubId) return undefined;
  const club = state.clubs[clubId];
  if (!club) return undefined;
  const league = state.leagues[club.leagueId];
  const current =
    state.board.tieredObjectives ??
    buildTieredSeasonObjectives(club, league, state.seasonStartYear, state.board.seasonObjective);
  const idx = league?.table.findIndex((r) => r.clubId === clubId) ?? -1;
  const rank = idx >= 0 ? idx + 1 : Math.ceil((league?.clubIds.length ?? 18) / 2);
  const goalDiff = idx >= 0 ? league!.table[idx].goalDifference : 0;
  return {
    season: current.season,
    pflicht: { ...current.pflicht, status: evalSingleObjective(current.pflicht, rank, goalDiff, seasonOver) },
    wunsch: { ...current.wunsch, status: evalSingleObjective(current.wunsch, rank, goalDiff, seasonOver) },
    bonus: { ...current.bonus, status: evalSingleObjective(current.bonus, rank, goalDiff, seasonOver) },
  };
}

function describeFactionStatus(id: FanFactionState['id'], mood: number): string {
  if (id === 'ULTRAS_KURVE') {
    if (mood < 28) return 'Stimmungsboykott und Protestbanner aktiv.';
    if (mood < 48) return 'Kritische Spruchbänder gegen Kurs und Preise.';
    if (mood >= 78) return 'Geschlossene Kurve mit Choreo-Bereitschaft.';
    return 'Loyaler Grundsupport mit Blick auf Tradition.';
  }
  if (id === 'FANCLUBS_FAMILIEN') {
    if (mood < 35) return 'Merklicher Rückgang bei Familien- & Tagesgästen.';
    if (mood >= 75) return 'Hohe Treue und starkes Stadionerlebnis.';
    return 'Ruhige, konstruktive Begleitung.';
  }
  if (mood < 38) return 'Wachsende Kritik an Satzungs- und Finanzkurs.';
  if (mood >= 76) return 'Deutlicher Rückhalt für die Vereinsführung.';
  return 'Sachliche Kontrolle der langfristigen Ausrichtung.';
}

export function createInitialGovernanceState(club: Club): ClubGovernanceState {
  const base = Math.max(45, Math.min(82, club.fanApproval));
  return {
    factions: [
      {
        id: 'ULTRAS_KURVE',
        name: 'Aktive Ultras & Stehkurve',
        mood: Math.max(40, base - 2),
        priorityLabel: 'Stehplatz-Preise, 50+1 & Kampfgeist',
        statusNote: describeFactionStatus('ULTRAS_KURVE', Math.max(40, base - 2)),
      },
      {
        id: 'FANCLUBS_FAMILIEN',
        name: 'Fanclubs & Familienblöcke',
        mood: Math.min(88, base + 4),
        priorityLabel: 'Faire Tageskarten, Heimserie & Identifikation',
        statusNote: describeFactionStatus('FANCLUBS_FAMILIEN', Math.min(88, base + 4)),
      },
      {
        id: 'MITGLIEDERRAT',
        name: 'Mitgliederrat & Tradition',
        mood: base,
        priorityLabel: 'Solide Finanzen, Jugend & Satzungstreue',
        statusNote: describeFactionStatus('MITGLIEDERRAT', base),
      },
    ],
    strict50Plus1Enforced: false,
    ticketPriceCap: null,
    youthPromotionPledge: false,
    ultrasBoycottActive: false,
    activeElection: null,
    electionHistory: [],
  };
}

function buildElectionMotion(state: GameState, club: Club): MemberElectionMotion {
  const season = formatSeasonLabel(state.seasonStartYear);
  const md = state.currentMatchday;
  const idx = (state.seasonStartYear + md + club.name.length) % 4;
  const refCap = club.tier === 1 ? 35 : club.tier === 2 ? 24 : club.tier === 3 ? 17 : 13;

  if (idx === 0) {
    return {
      id: `elec-501-${state.seasonStartYear}-${md}`,
      season,
      matchdayIssued: md,
      kind: 'SATZUNG_50_PLUS_1',
      title: 'Satzungsantrag: Strenger 50+1-Schutz',
      description: 'Teile der Mitgliedschaft beantragen, externe Rendite-Investoren dauerhaft per Vereinssatzung auszuschließen.',
      options: [
        {
          id: 'strict',
          label: '50+1 streng verankern',
          description: 'Schließt reine Rendite-Investoren aus und bewahrt den Kurs der Vereinsmitglieder.',
        },
        {
          id: 'open',
          label: 'Kommerzielle Offenheit wahren',
          description: 'Belässt sämtliche Investoren-Modelle als mögliche Finanzierungsoption.',
        },
        {
          id: 'compromise',
          label: 'Prüfausschuss einsetzen',
          description: 'Vertagt die Grundsatzfrage und bindet größere Einstiege an Rücksprachen.',
        },
      ],
      resolved: false,
    };
  }
  if (idx === 1) {
    return {
      id: `elec-tix-${state.seasonStartYear}-${md}`,
      season,
      matchdayIssued: md,
      kind: 'TICKETPREIS_DECKEL',
      title: `Mitgliederantrag: Ticketpreis-Deckel (${refCap} €)`,
      description: `Fanclubs und Kurve fordern eine satzungsgemäße Obergrenze von ${refCap} € für reguläre Durchschnittstickets.`,
      options: [
        {
          id: 'cap',
          label: `Preisdeckel ${refCap} € einführen`,
          description: 'Begrenzt den Ticketpreis-Regler dauerhaft nach oben.',
        },
        {
          id: 'market',
          label: 'Freie Preisgestaltung behalten',
          description: 'Die Vereinsführung behält volle Flexibilität bei den Eintrittspreisen.',
        },
        {
          id: 'youth_discount',
          label: 'Ermäßigungs-Kontingent ausbauen',
          description: 'Verzichtet auf harte Deckelung zugunsten vergünstigter Plätze.',
        },
      ],
      resolved: false,
    };
  }
  if (idx === 2) {
    return {
      id: `elec-jug-${state.seasonStartYear}-${md}`,
      season,
      matchdayIssued: md,
      kind: 'JUGEND_QUOTE',
      title: 'Abstimmung: Verbindliche Jugend-Förderquote',
      description: 'Der Mitgliederrat schlägt vor, den eigenen Nachwuchs stärker in den Fokus der Saisonplanung zu rücken.',
      options: [
        {
          id: 'pledge',
          label: 'Nachwuchs-Selbstverpflichtung beschließen',
          description: 'Verstärkt die Förderung der eigenen Akademie-Jahrgänge.',
        },
        {
          id: 'balanced',
          label: 'Offene Kaderpolitik beibehalten',
          description: 'Keine feste Bindung zwischen Akademie und Profibudget.',
        },
        {
          id: 'reserve',
          label: 'Fokus auf U23-Struktur legen',
          description: 'Bündelt die Nachwuchsarbeit auf Übergangsspieler.',
        },
      ],
      resolved: false,
    };
  }
  return {
    id: `elec-ent-${state.seasonStartYear}-${md}`,
    season,
    matchdayIssued: md,
    kind: 'PRAESIDIUMS_ENTLASTUNG',
    title: 'Außerordentliche Mitgliederversammlung: Kursabstimmung',
    description: 'Die Mitglieder bewerten den aktuellen sportlichen und wirtschaftlichen Weg der Vereinsführung.',
    options: [
      {
        id: 'stability',
        label: 'Kurs der Kontinuität stützen',
        description: 'Setzt auf langfristige Konsolidierung und geschlossenes Auftreten.',
      },
      {
        id: 'ambition',
        label: 'Sportliche Offensive fordern',
        description: 'Erhöht den Anspruch auf kurzfristige Tabellen-Fortschritte.',
      },
      {
        id: 'transparency',
        label: 'Mehr Mitsprache & Transparenz',
        description: 'Stärkt den Dialog mit Fanclubs und Gremien.',
      },
    ],
    resolved: false,
  };
}

export function evaluateWeeklyGovernanceAndUltras(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) return state;
  const club = state.clubs[clubId];
  const gov = state.governance ?? createInitialGovernanceState(club);
  const att = state.attendance ?? createInitialAttendanceState(club);
  const refPrice = club.tier === 1 ? 34 : club.tier === 2 ? 22 : club.tier === 3 ? 16 : 12;
  const merch = state.merchandising ?? createInitialMerchandising(club);
  const overpricedCount = merch.items.filter(
    (it) => it.active && evaluateMerchPriceTier(it.price, it.referencePrice).tier === 'Überzogen'
  ).length;
  const hasRoiInvestor = state.finances.activeInvestor?.kind === 'Rendite-Investor';

  const nextFactions = gov.factions.map((f) => {
    let delta = 0;
    if (f.id === 'ULTRAS_KURVE') {
      if (att.ticketPrice > refPrice * 1.35) delta -= 3;
      else if (att.ticketPrice <= refPrice) delta += 1;
      if (overpricedCount > 0) delta -= 2;
      if (hasRoiInvestor) delta -= 3;
      if (gov.strict50Plus1Enforced) delta += 1;
    } else if (f.id === 'FANCLUBS_FAMILIEN') {
      if (club.fanApproval >= 68) delta += 1;
      else if (club.fanApproval <= 42) delta -= 2;
      if (overpricedCount >= 2) delta -= 2;
      if (att.ticketPrice > refPrice * 1.5) delta -= 2;
    } else {
      const status = state.finances.licensingAudit?.status;
      if (status === 'GEFAEHRDET') delta -= 4;
      else if (status === 'AUFLAGEN') delta -= 1;
      else delta += 1;
      if (gov.youthPromotionPledge) delta += 1;
    }
    const nextMood = Math.max(5, Math.min(100, f.mood + delta));
    return {
      ...f,
      mood: nextMood,
      statusNote: describeFactionStatus(f.id, nextMood),
    };
  });

  const ultrasMood = nextFactions.find((f) => f.id === 'ULTRAS_KURVE')?.mood ?? 65;
  const ultrasBoycottActive = ultrasMood < 28;

  let activeElection = gov.activeElection;
  const inbox = [...(state.inbox ?? [])];
  if (!activeElection && (state.currentMatchday === 6 || state.currentMatchday === 22)) {
    const alreadyThisMd = gov.electionHistory.some(
      (h) => h.season === formatSeasonLabel(state.seasonStartYear) && h.id.includes(`-${state.currentMatchday}`)
    );
    if (!alreadyThisMd) {
      activeElection = buildElectionMotion(state, club);
      inbox.unshift({
        id: `inbox-elec-${activeElection.id}`,
        date: state.currentDate,
        senderType: 'VORSTAND',
        senderName: 'Mitgliederrat & Präsidium',
        subject: `Mitgliederversammlung: ${activeElection.title}`,
        body: `${activeElection.description} Abstimmung unter Finanzen → Lizenz & Verein.`,
        read: false,
        resolved: true,
        isImportantStop: false,
      });
    }
  }

  return {
    ...state,
    inbox,
    governance: {
      ...gov,
      factions: nextFactions,
      ultrasBoycottActive,
      activeElection,
    },
  };
}

export function voteInMemberElection(
  state: GameState,
  optionId: string
): { state: GameState; error?: string; outcomeHeadline?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId || !state.clubs[clubId]) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const gov = state.governance ?? createInitialGovernanceState(club);
  const motion = gov.activeElection;
  if (!motion || motion.resolved) return { state, error: 'Keine offene Abstimmung vorhanden.' };
  const chosen = motion.options.find((o) => o.id === optionId);
  if (!chosen) return { state, error: 'Ungültige Option.' };

  let ultrasDelta = 0;
  let fanclubDelta = 0;
  let councilDelta = 0;
  let boardDelta = 0;
  let fanDelta = 0;
  let strict50Plus1Enforced = gov.strict50Plus1Enforced;
  let ticketPriceCap = gov.ticketPriceCap;
  let youthPromotionPledge = gov.youthPromotionPledge;
  let nextBudget = club.transferBudget;
  let outcomeHeadline = `Beschluss gefasst: ${chosen.label}.`;

  if (motion.kind === 'SATZUNG_50_PLUS_1') {
    if (optionId === 'strict') {
      strict50Plus1Enforced = true;
      ultrasDelta = 12;
      councilDelta = 10;
      fanDelta = 4;
      boardDelta = -2;
      outcomeHeadline = '50+1-Schutzsatzung verankert: Rendite-Investoren sind ab sofort ausgeschlossen.';
    } else if (optionId === 'open') {
      strict50Plus1Enforced = false;
      ultrasDelta = -10;
      councilDelta = -6;
      boardDelta = 5;
      fanDelta = -3;
      outcomeHeadline = 'Kommerzielle Offenheit bestätigt: Investoren-Optionen bleiben zulässig.';
    } else {
      ultrasDelta = 2;
      councilDelta = 3;
      outcomeHeadline = 'Prüfausschuss eingesetzt: Investoren-Frage bleibt vertagt.';
    }
  } else if (motion.kind === 'TICKETPREIS_DECKEL') {
    const refCap = club.tier === 1 ? 35 : club.tier === 2 ? 24 : club.tier === 3 ? 17 : 13;
    if (optionId === 'cap') {
      ticketPriceCap = refCap;
      ultrasDelta = 10;
      fanclubDelta = 10;
      fanDelta = 5;
      boardDelta = -2;
      outcomeHeadline = `Ticketpreis-Deckel auf max. ${refCap} € in der Satzung verankert.`;
    } else if (optionId === 'market') {
      ultrasDelta = -8;
      fanclubDelta = -6;
      boardDelta = 4;
      fanDelta = -3;
      outcomeHeadline = 'Preisdeckel abgelehnt: Freie Ticketpreisgestaltung bleibt bestehen.';
    } else {
      fanclubDelta = 5;
      ultrasDelta = 3;
      fanDelta = 2;
      outcomeHeadline = 'Ermäßigungs-Kontingent erweitert.';
    }
  } else if (motion.kind === 'JUGEND_QUOTE') {
    if (optionId === 'pledge') {
      youthPromotionPledge = true;
      councilDelta = 9;
      ultrasDelta = 4;
      fanDelta = 3;
      outcomeHeadline = 'Verbindliche Nachwuchs-Förderquote beschlossen.';
    } else if (optionId === 'balanced') {
      boardDelta = 3;
      councilDelta = -3;
      outcomeHeadline = 'Offene Kaderpolitik beibehalten.';
    } else {
      councilDelta = 5;
      const smallBoost = club.tier === 1 ? 120000 : club.tier === 2 ? 45000 : 18000;
      nextBudget += smallBoost;
      outcomeHeadline = 'U23-Übergangsförderung durch Mitgliederbeschluss gestärkt.';
    }
  } else {
    if (optionId === 'stability') {
      boardDelta = 6;
      councilDelta = 6;
      outcomeHeadline = 'Präsidium und Kurs der Kontinuität deutlich entlastet.';
    } else if (optionId === 'ambition') {
      ultrasDelta = 6;
      fanclubDelta = 4;
      boardDelta = -3;
      outcomeHeadline = 'Mitglieder fordern eine mutigere sportliche Gangart.';
    } else {
      ultrasDelta = 5;
      fanclubDelta = 6;
      councilDelta = 5;
      fanDelta = 3;
      outcomeHeadline = 'Mehr Transparenz und Fandialog beschlossen.';
    }
  }

  const nextFactions = gov.factions.map((f) => {
    const d = f.id === 'ULTRAS_KURVE' ? ultrasDelta : f.id === 'FANCLUBS_FAMILIEN' ? fanclubDelta : councilDelta;
    const nextMood = Math.max(5, Math.min(100, f.mood + d));
    return { ...f, mood: nextMood, statusNote: describeFactionStatus(f.id, nextMood) };
  });
  const nextUltrasMood = nextFactions.find((f) => f.id === 'ULTRAS_KURVE')?.mood ?? 65;

  const att = state.attendance ?? createInitialAttendanceState(club);
  const clampedTicket = ticketPriceCap !== null ? Math.min(att.ticketPrice, ticketPriceCap) : att.ticketPrice;

  const nextBase: GameState = {
    ...state,
    clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: nextBudget } },
    board: { ...state.board, confidence: Math.max(0, Math.min(100, state.board.confidence + boardDelta)) },
    attendance: { ...att, ticketPrice: clampedTicket },
    governance: {
      ...gov,
      factions: nextFactions,
      strict50Plus1Enforced,
      ticketPriceCap,
      youthPromotionPledge,
      ultrasBoycottActive: nextUltrasMood < 28,
      activeElection: null,
      electionHistory: [
        { id: motion.id, season: motion.season, title: motion.title, outcomeHeadline },
        ...gov.electionHistory,
      ],
    },
    logbook: [
      {
        id: `log-elec-${Date.now()}`,
        date: state.currentDate,
        season: formatSeasonLabel(state.seasonStartYear),
        category: 'BOARD',
        title: `Mitglieder-Beschluss: ${motion.title}`,
        description: outcomeHeadline,
        clubId,
      },
      ...state.logbook,
    ],
  };

  return {
    outcomeHeadline,
    state: fanDelta !== 0 ? applyClubFanDelta(nextBase, clubId, fanDelta) : nextBase,
  };
}

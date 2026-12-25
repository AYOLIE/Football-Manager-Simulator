import type {
  AgentAgendaType,
  AgentContractTerms,
  ClubTransferTerms,
  GameState,
  IncomingTransferOffer,
  NegotiationSession,
  Player,
  SeveranceBreakdown,
  TransferDealType,
} from '../types';
import { autoPickLineup } from './tactics';
import { recordTransferSolidarityLevy } from './financeAndSponsors';

export interface ContractBudgetPreview {
  currentEffectiveWageBill: number;
  newEffectiveWageBill: number;
  yearlySalaryDelta: number;
  estimatedYearlyBonuses: number;
  totalYearlyCommitment: number;
  salaryBudgetYearly: number;
  remainingSalaryBudget: number;
  immediateCashCost: number;
  remainingTransferBudget: number;
  overWageBudget: boolean;
  overTransferBudget: boolean;
}

export function getEffectivePlayerSalary(player: Player): number {
  return player.contractFrozen ? Math.round(player.salary * 0.4) : player.salary;
}

export function previewContractBudgetImpact(
  state: GameState,
  clubId: string,
  newSalaryYearly: number,
  options?: {
    replacingPlayerId?: string;
    appearanceBonus?: number;
    goalBonus?: number;
    cleanSheetBonus?: number;
    immediateCashCost?: number;
    position?: Player['primaryPosition'];
  }
): ContractBudgetPreview {
  const club = state.clubs[clubId];
  if (!club) {
    return {
      currentEffectiveWageBill: 0,
      newEffectiveWageBill: newSalaryYearly,
      yearlySalaryDelta: newSalaryYearly,
      estimatedYearlyBonuses: 0,
      totalYearlyCommitment: newSalaryYearly,
      salaryBudgetYearly: 0,
      remainingSalaryBudget: -newSalaryYearly,
      immediateCashCost: options?.immediateCashCost ?? 0,
      remainingTransferBudget: -(options?.immediateCashCost ?? 0),
      overWageBudget: true,
      overTransferBudget: true,
    };
  }
  const currentEffectiveWageBill = club.rosterIds.reduce((sum, id) => {
    const p = state.players[id];
    return sum + (p ? getEffectivePlayerSalary(p) : 0);
  }, 0);
  const replacedOldSalary =
    options?.replacingPlayerId && state.players[options.replacingPlayerId]?.clubId === clubId
      ? getEffectivePlayerSalary(state.players[options.replacingPlayerId])
      : 0;
  const newEffectiveWageBill = Math.max(0, currentEffectiveWageBill - replacedOldSalary + newSalaryYearly);
  const pos = options?.position ?? (options?.replacingPlayerId ? state.players[options.replacingPlayerId]?.primaryPosition : undefined);
  const estGoals = pos === 'ST' || pos === 'LF' || pos === 'RF' ? 12 : pos === 'ZOM' || pos === 'LM' || pos === 'RM' ? 6 : 2;
  const estCleanSheets = pos === 'TW' || pos === 'IV' || pos === 'LV' || pos === 'RV' || pos === 'ZDM' ? 10 : 4;
  const estimatedYearlyBonuses =
    (options?.appearanceBonus ?? 0) * 24 +
    (options?.goalBonus ?? 0) * estGoals +
    (options?.cleanSheetBonus ?? 0) * estCleanSheets;
  const totalYearlyCommitment = newEffectiveWageBill + estimatedYearlyBonuses;
  const immediateCashCost = options?.immediateCashCost ?? 0;

  return {
    currentEffectiveWageBill,
    newEffectiveWageBill,
    yearlySalaryDelta: newSalaryYearly - replacedOldSalary,
    estimatedYearlyBonuses,
    totalYearlyCommitment,
    salaryBudgetYearly: club.salaryBudgetYearly,
    remainingSalaryBudget: club.salaryBudgetYearly - newEffectiveWageBill,
    immediateCashCost,
    remainingTransferBudget: club.transferBudget - immediateCashCost,
    overWageBudget: newEffectiveWageBill > club.salaryBudgetYearly,
    overTransferBudget: club.transferBudget < immediateCashCost,
  };
}

export interface PoachingResistanceReport {
  level: 'GERING' | 'MITTEL' | 'HOCH' | 'UNVERKÄUFLICH';
  multiplier: number;
  reason: string;
  blocksTalks: boolean;
}

export function evaluatePoachingResistance(
  state: GameState,
  player: Player
): PoachingResistanceReport {
  const buyerId = state.manager.currentClubId;
  const buyer = buyerId ? state.clubs[buyerId] : null;
  const seller = player.clubId ? state.clubs[player.clubId] : null;
  if (!seller || !buyer) {
    return { level: 'GERING', multiplier: 0, reason: 'Vertragslos – keine Ablöseforderung.', blocksTalks: false };
  }
  if (player.transferListed || player.loanListed) {
    return { level: 'GERING', multiplier: 0.96, reason: 'Steht auf der Transfer-/Leihliste.', blocksTalks: false };
  }
  const remYears = Math.max(0, player.contractUntil - state.seasonStartYear);
  const isCaptain = seller.tactics.captainId === player.id;
  const repGap = seller.reputation - buyer.reputation;
  const rivalry = state.rivalries?.[seller.id]?.intensity ?? 0;
  let score = 1.25 + Math.min(0.45, remYears * 0.12);
  const notes: string[] = ['nicht auf der Transferliste'];

  if (isCaptain) {
    score += 0.3;
    notes.push('Mannschaftskapitän');
  }
  if (player.personality === 'Loyal') {
    score += 0.28;
    notes.push('sehr loyal');
  } else if (player.personality === 'Söldner') {
    score -= 0.15;
    notes.push('offen für Angebote');
  }
  if (repGap >= 15) {
    score += 0.35;
    notes.push('deutlich höherer Vereins-Status');
  } else if (repGap <= -15) {
    score -= 0.12;
  }
  if (rivalry >= 65) {
    score += 0.3;
    notes.push('direkter Rivale');
  }

  const multiplier = Math.round(Math.max(1.15, Math.min(2.6, score)) * 100) / 100;
  const level: PoachingResistanceReport['level'] =
    multiplier >= 2.05
      ? 'UNVERKÄUFLICH'
      : multiplier >= 1.65
        ? 'HOCH'
        : 'MITTEL';
  return {
    level,
    multiplier,
    reason: `Widerstand (${notes.join(', ')}) – Richtwert ab ${Math.round(multiplier * 100)}% Marktwert${player.releaseClause ? ` oder AK ${player.releaseClause.toLocaleString('de-DE')} €` : ''}.`,
    blocksTalks: level === 'UNVERKÄUFLICH' && !player.releaseClause,
  };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildAgentReaction(
  playerName: string,
  offeringClubName: string,
  sellingTier: number,
  offeringTier: number,
  dealType: TransferDealType,
  mood: 'INTERESTED' | 'NEUTRAL' | 'ANNOYED' | 'HAPPY'
): string {
  if (mood === 'HAPPY') {
    return `Berater: „${playerName} freut sich sehr über den Schritt zu ${offeringClubName} und dankt für die faire Einigung!“`;
  }
  if (mood === 'ANNOYED') {
    return `Berater: „${playerName} ist enttäuscht, dass ein Wechsel zu ${offeringClubName} blockiert wurde – das könnte kurzfristig auf die Stimmung drücken.“`;
  }
  if (dealType === 'LOAN') {
    return `Berater: „Eine Leihe zu ${offeringClubName} würde ${playerName} wichtige Spielpraxis bringen.“`;
  }
  if (offeringTier < sellingTier) {
    return `Berater: „${offeringClubName} spielt eine Klasse höher! ${playerName} wäre einem Gespräch definitiv nicht abgeneigt.“`;
  }
  return `Berater: „${playerName} fühlt sich wohl, prüft das Angebot von ${offeringClubName} aber professionell.“`;
}

/**
 * Generiert ein realistisches KI-Kauf- oder Leihangebot für einen eigenen Spieler.
 * Kann wöchentlich automatisch oder manuell ("Spieler anbieten") ausgelöst werden.
 */
export function generateIncomingAiOffers(
  state: GameState,
  forcedPlayerId?: string,
  forcedDealType?: TransferDealType
): GameState {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return state;
  const userClub = state.clubs[userClubId];
  if (!userClub || userClub.rosterIds.length <= 15) return state;

  const existing = state.incomingTransferOffers ?? [];
  const pendingCount = existing.filter((o) => o.status === 'PENDING' || o.status === 'COUNTERED').length;
  if (!forcedPlayerId && pendingCount >= 3) return state;

  const targetPlayer = forcedPlayerId
    ? state.players[forcedPlayerId]
    : (() => {
        const candidates = userClub.rosterIds
          .map((id) => state.players[id])
          .filter((p) => p && !existing.some((o) => o.playerId === p.id && (o.status === 'PENDING' || o.status === 'COUNTERED')))
          .sort((a, b) => b.attributes.overall - a.attributes.overall);
        if (candidates.length === 0) return null;
        const idx = hashStr(`${state.currentDate}-${state.currentMatchday}`) % Math.min(6, candidates.length);
        return candidates[idx];
      })();

  if (!targetPlayer || targetPlayer.clubId !== userClubId) return state;

  const seed = hashStr(`${targetPlayer.id}-${state.currentDate}-${existing.length}`);
  const buyingCandidates = Object.values(state.clubs)
    .filter((c) => {
      if (c.id === userClubId) return false;
      if (c.tier > userClub.tier + 1) return false;
      return c.transferBudget >= Math.max(40000, targetPlayer.marketValue * 0.55);
    })
    .sort((a, b) => Math.abs(a.reputation - (userClub.reputation + 6)) - Math.abs(b.reputation - (userClub.reputation + 6)));

  if (buyingCandidates.length === 0) return state;
  const buyer = buyingCandidates[seed % Math.min(8, buyingCandidates.length)];

  const dealType: TransferDealType =
    forcedDealType ?? (targetPlayer.age <= 22 && seed % 3 === 0 ? 'LOAN' : 'BUY');

  const baseRatio = 0.78 + ((seed % 18) / 100); // 78%..95% of market value
  const totalApprox = Math.round((targetPlayer.marketValue * baseRatio) / 5000) * 5000;
  const upfrontFee = dealType === 'LOAN' ? 0 : Math.min(buyer.transferBudget, Math.round((totalApprox * 0.75) / 5000) * 5000);
  const installmentsFee = dealType === 'LOAN' ? 0 : Math.max(0, totalApprox - upfrontFee);
  const sellOnPercentage = dealType === 'LOAN' ? 0 : (seed % 3 === 0 ? 10 : 5);
  const loanFee = dealType === 'LOAN' ? Math.max(10000, Math.round((targetPlayer.marketValue * 0.08) / 5000) * 5000) : 0;
  const loanBuyOption = dealType === 'LOAN' ? Math.round((targetPlayer.marketValue * 1.1) / 5000) * 5000 : 0;

  const fullName = `${targetPlayer.firstName} ${targetPlayer.lastName}`;
  const terms: ClubTransferTerms = {
    dealType,
    upfrontFee,
    installmentsFee,
    installmentsYears: installmentsFee > 0 ? 2 : 0,
    sellOnPercentage,
    loanFee,
    loanBuyOption,
  };

  const offer: IncomingTransferOffer = {
    id: `in-offer-${Date.now()}-${seed % 10000}`,
    playerId: targetPlayer.id,
    offeringClubId: buyer.id,
    sellingClubId: userClubId,
    createdDate: state.currentDate,
    status: 'PENDING',
    patience: 100,
    terms,
    agentReaction: buildAgentReaction(fullName, buyer.name, userClub.tier, buyer.tier, dealType, 'NEUTRAL'),
    dialogue: [
      {
        speaker: 'CLUB_REP',
        mood: 'NEUTRAL',
        text:
          dealType === 'LOAN'
            ? `${buyer.name}: „Wir möchten ${fullName} für eine Saison ausleihen (${loanFee.toLocaleString('de-DE')} € Leihgebühr, Kaufoption ${loanBuyOption.toLocaleString('de-DE')} €).“`
            : `${buyer.name}: „Wir bieten für ${fullName}: ${upfrontFee.toLocaleString('de-DE')} € sofort${installmentsFee > 0 ? ` + ${installmentsFee.toLocaleString('de-DE')} € in Raten (2 J.)` : ''}${sellOnPercentage > 0 ? ` + ${sellOnPercentage}% Weiterverkaufsbeteiligung` : ''}.“`,
      },
    ],
  };

  return {
    ...state,
    incomingTransferOffers: [offer, ...existing],
  };
}

function finalizeOutgoingTransfer(
  state: GameState,
  offer: IncomingTransferOffer,
  terms: ClubTransferTerms
): GameState {
  const player = state.players[offer.playerId];
  const sellingClub = state.clubs[offer.sellingClubId];
  const buyingClub = state.clubs[offer.offeringClubId];
  if (!player || !sellingClub || !buyingClub) return state;

  const immediateIncome =
    terms.dealType === 'LOAN'
      ? (terms.loanFee ?? 0)
      : terms.upfrontFee + Math.round(terms.installmentsFee * 0.5); // 1. Rate sofort/buchhalterisch berücksichtigt

  const clubs = { ...state.clubs };
  const players = { ...state.players };

  const sellOnPayout =
    terms.dealType === 'BUY' &&
    player.sellOnClausePercent &&
    player.sellOnBeneficiaryClubId &&
    player.sellOnBeneficiaryClubId !== sellingClub.id &&
    state.clubs[player.sellOnBeneficiaryClubId]
      ? Math.round((immediateIncome * player.sellOnClausePercent) / 100)
      : 0;
  const levyRate =
    terms.dealType === 'BUY' && sellingClub.id === state.manager.currentClubId
      ? (state.finances.taxLedger?.solidarityTransferRate ?? 0.025)
      : 0;
  const solidarityLevy = Math.round(immediateIncome * levyRate);
  const netSellerIncome = Math.max(0, immediateIncome - sellOnPayout - solidarityLevy);

  const updatedSeller = {
    ...sellingClub,
    rosterIds: sellingClub.rosterIds.filter((id) => id !== player.id),
    transferBudget: sellingClub.transferBudget + netSellerIncome,
  };
  const updatedBuyer = {
    ...buyingClub,
    rosterIds: [...buyingClub.rosterIds, player.id],
    transferBudget: Math.max(0, buyingClub.transferBudget - (terms.dealType === 'LOAN' ? terms.loanFee ?? 0 : terms.upfrontFee)),
  };

  if (sellOnPayout > 0 && player.sellOnBeneficiaryClubId && clubs[player.sellOnBeneficiaryClubId]) {
    clubs[player.sellOnBeneficiaryClubId] = {
      ...clubs[player.sellOnBeneficiaryClubId],
      transferBudget: clubs[player.sellOnBeneficiaryClubId].transferBudget + sellOnPayout,
    };
  }

  players[player.id] = {
    ...player,
    clubId: buyingClub.id,
    loanedFromClubId: terms.dealType === 'LOAN' ? sellingClub.id : undefined,
    loanReturnDate: terms.dealType === 'LOAN' ? `${state.seasonStartYear + 1}-06-30` : undefined,
    loanFee: terms.dealType === 'LOAN' ? terms.loanFee : undefined,
    loanBuyOption: terms.dealType === 'LOAN' ? terms.loanBuyOption : undefined,
    loanRecallAllowed: terms.dealType === 'LOAN' ? (terms.loanRecallAllowed ?? true) : undefined,
    sellOnClausePercent: terms.dealType === 'BUY' && terms.sellOnPercentage > 0 ? terms.sellOnPercentage : undefined,
    sellOnBeneficiaryClubId: terms.dealType === 'BUY' && terms.sellOnPercentage > 0 ? sellingClub.id : undefined,
    morale: Math.min(95, player.morale + 5),
  };

  clubs[sellingClub.id] = {
    ...updatedSeller,
    tactics: autoPickLineup(updatedSeller, players, updatedSeller.tactics.formation),
  };
  clubs[buyingClub.id] = {
    ...updatedBuyer,
    tactics: autoPickLineup(updatedBuyer, players, updatedBuyer.tactics.formation),
  };

  const fullName = `${player.firstName} ${player.lastName}`;
  const seasonLabel = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  const agentReaction = buildAgentReaction(fullName, buyingClub.name, sellingClub.tier, buyingClub.tier, terms.dealType, 'HAPPY');

  const afterLevy =
    solidarityLevy > 0 && sellingClub.id === state.manager.currentClubId
      ? recordTransferSolidarityLevy(state, immediateIncome).state
      : state;

  return {
    ...afterLevy,
    clubs,
    players,
    incomingTransferOffers: state.incomingTransferOffers.map((o) =>
      o.id === offer.id
        ? {
            ...o,
            status: 'ACCEPTED',
            terms,
            agentReaction,
            dialogue: [
              ...o.dialogue,
              {
                speaker: 'CLUB_REP',
                mood: 'DEAL',
                text: `${buyingClub.name}: „Perfekt! Der Deal für ${fullName} ist unter Dach und Fach.“`,
              },
              {
                speaker: 'AGENT',
                mood: 'DEAL',
                text: agentReaction,
              },
            ],
          }
        : o
    ),
    logbook: [
      {
        id: `log-sale-${Date.now()}`,
        date: state.currentDate,
        season: seasonLabel,
        category: 'TRANSFER',
        title: `${terms.dealType === 'LOAN' ? 'Abgang (Leihe)' : 'Verkauf'}: ${fullName}`,
        description: `${sellingClub.name} gibt ${fullName} an ${buyingClub.name} ab. Einnahmen: ${immediateIncome.toLocaleString('de-DE')} €${terms.installmentsFee > 0 ? ` (zzgl. Raten-Rest / Gesamt ${ (terms.upfrontFee + terms.installmentsFee).toLocaleString('de-DE')} €)` : ''}${terms.sellOnPercentage > 0 ? `, ${terms.sellOnPercentage}% Weiterverkaufsbeteiligung` : ''}.`,
        clubId: sellingClub.id,
      },
      ...state.logbook,
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function acceptIncomingOffer(
  state: GameState,
  offerId: string
): { state: GameState; error?: string } {
  const offer = state.incomingTransferOffers.find((o) => o.id === offerId);
  if (!offer || (offer.status !== 'PENDING' && offer.status !== 'COUNTERED')) {
    return { state, error: 'Angebot ist nicht mehr aktiv.' };
  }
  const seller = state.clubs[offer.sellingClubId];
  const player = state.players[offer.playerId];
  if (!seller || !player) return { state, error: 'Verein oder Spieler nicht gefunden.' };

  if (seller.rosterIds.length <= 15) {
    return { state, error: 'Kadergröße würde unter 15 Spieler fallen – Verkauf blockiert.' };
  }
  if (player.primaryPosition === 'TW') {
    const remainingTw = seller.rosterIds.filter(
      (id) => id !== player.id && state.players[id]?.primaryPosition === 'TW'
    ).length;
    if (remainingTw < 1) {
      return { state, error: 'Sie benötigen mindestens 1 Torwart im Kader!' };
    }
  }

  return { state: finalizeOutgoingTransfer(state, offer, offer.terms) };
}

export function rejectIncomingOffer(state: GameState, offerId: string): GameState {
  const offer = state.incomingTransferOffers.find((o) => o.id === offerId);
  if (!offer || (offer.status !== 'PENDING' && offer.status !== 'COUNTERED')) return state;
  const player = state.players[offer.playerId];
  const seller = state.clubs[offer.sellingClubId];
  const buyer = state.clubs[offer.offeringClubId];
  if (!player || !seller || !buyer) return state;

  const isStepUp = buyer.tier < seller.tier;
  const agentReaction = buildAgentReaction(
    `${player.firstName} ${player.lastName}`,
    buyer.name,
    seller.tier,
    buyer.tier,
    offer.terms.dealType,
    isStepUp ? 'ANNOYED' : 'NEUTRAL'
  );

  return {
    ...state,
    players: {
      ...state.players,
      [player.id]: {
        ...player,
        morale: Math.max(20, Math.min(100, player.morale + (isStepUp ? -3 : 1))),
      },
    },
    incomingTransferOffers: state.incomingTransferOffers.map((o) =>
      o.id === offerId
        ? {
            ...o,
            status: 'REJECTED',
            agentReaction,
            dialogue: [
              ...o.dialogue,
              { speaker: 'MANAGER', mood: 'NEUTRAL', text: 'Wir lehnen das Angebot dankend ab.' },
              { speaker: 'AGENT', mood: isStepUp ? 'ANNOYED' : 'NEUTRAL', text: agentReaction },
            ],
          }
        : o
    ),
  };
}

export function counterIncomingOffer(
  state: GameState,
  offerId: string,
  counterTerms: ClubTransferTerms
): { state: GameState; outcome: 'ACCEPTED' | 'COUNTERED' | 'REJECTED'; error?: string } {
  const offer = state.incomingTransferOffers.find((o) => o.id === offerId);
  if (!offer || (offer.status !== 'PENDING' && offer.status !== 'COUNTERED')) {
    return { state, outcome: 'REJECTED', error: 'Angebot ist nicht mehr aktiv.' };
  }
  const player = state.players[offer.playerId];
  const seller = state.clubs[offer.sellingClubId];
  const buyer = state.clubs[offer.offeringClubId];
  if (!player || !seller || !buyer) return { state, outcome: 'REJECTED', error: 'Ungültige Daten.' };

  if (seller.rosterIds.length <= 15) {
    return { state, outcome: 'REJECTED', error: 'Kadergröße würde unter 15 Spieler fallen.' };
  }

  const sportdir = seller.staffIds.map((id) => state.staff[id]).find((s) => s?.role === 'Sportdirektor');
  const sellerLeverage = sportdir ? Math.min(0.14, ((sportdir.attributes?.kommunikation ?? sportdir.skill) - 40) * 0.0025) : 0;

  const demandScore =
    counterTerms.dealType === 'LOAN'
      ? (counterTerms.loanFee ?? 0) * 1.0 + (counterTerms.loanBuyOption ?? 0) * 0.06
      : counterTerms.upfrontFee +
        counterTerms.installmentsFee * (1 - counterTerms.installmentsYears * 0.03) +
        player.marketValue * (counterTerms.sellOnPercentage / 100) * 0.5;

  const maxWillingness =
    counterTerms.dealType === 'LOAN'
      ? player.marketValue * (0.18 + sellerLeverage * 0.3)
      : player.marketValue * (1.16 + sellerLeverage);

  if (demandScore <= maxWillingness && (counterTerms.dealType === 'LOAN' || counterTerms.upfrontFee <= buyer.transferBudget * 1.25)) {
    return { state: finalizeOutgoingTransfer(state, offer, counterTerms), outcome: 'ACCEPTED' };
  }

  const nextPatience = offer.patience - 35;
  if (demandScore <= maxWillingness * 1.32 && nextPatience > 0) {
    const reasons: string[] = [];
    if (counterTerms.dealType === 'LOAN') {
      if ((counterTerms.loanFee ?? 0) > player.marketValue * 0.14) reasons.push('Leihgebühr über Marktrahmen');
      if ((counterTerms.loanBuyOption ?? 0) > player.marketValue * 1.5) reasons.push('Kaufoption unrealistisch hoch');
    } else {
      if (demandScore > maxWillingness) reasons.push('Ablöseforderung über Bewertung');
      if (counterTerms.upfrontFee > buyer.transferBudget) reasons.push('Sofortzahlung übersteigt Vereinsbudget');
      if (counterTerms.sellOnPercentage > 20) reasons.push('Weiterverkaufsbeteiligung zu hoch');
    }
    if (reasons.length === 0) reasons.push('Gesamtpaket über Zahlungsbereitschaft');

    // AI improves its own offer halfway
    const improvedTerms: ClubTransferTerms =
      counterTerms.dealType === 'LOAN'
        ? {
            ...offer.terms,
            loanFee: Math.round(((offer.terms.loanFee ?? 0) + (counterTerms.loanFee ?? 0)) / 2 / 5000) * 5000,
            loanBuyOption: Math.round(((offer.terms.loanBuyOption ?? 0) + (counterTerms.loanBuyOption ?? 0)) / 2 / 5000) * 5000,
          }
        : {
            ...offer.terms,
            upfrontFee: Math.round((offer.terms.upfrontFee + Math.min(counterTerms.upfrontFee, buyer.transferBudget)) / 2 / 5000) * 5000,
            installmentsFee: Math.round((offer.terms.installmentsFee + counterTerms.installmentsFee) / 2 / 5000) * 5000,
            installmentsYears: counterTerms.installmentsYears || 2,
            sellOnPercentage: Math.min(25, Math.round((offer.terms.sellOnPercentage + counterTerms.sellOnPercentage) / 2)),
          };

    const fullName = `${player.firstName} ${player.lastName}`;
    const agentReaction = `Berater: „Beide Seiten bewegen sich aufeinander zu – ${fullName} hofft auf eine zeitnahe Lösung.“`;

    return {
      outcome: 'COUNTERED',
      state: {
        ...state,
        incomingTransferOffers: state.incomingTransferOffers.map((o) =>
          o.id === offerId
            ? {
                ...o,
                status: 'COUNTERED',
                patience: nextPatience,
                terms: improvedTerms,
                agentReaction,
                dialogue: [
                  ...o.dialogue,
                  {
                    speaker: 'MANAGER',
                    mood: 'NEUTRAL',
                    text:
                      counterTerms.dealType === 'LOAN'
                        ? `Gegenangebot: ${(counterTerms.loanFee ?? 0).toLocaleString('de-DE')} € Leihgebühr, Kaufoption ${(counterTerms.loanBuyOption ?? 0).toLocaleString('de-DE')} €.`
                        : `Gegenangebot: ${counterTerms.upfrontFee.toLocaleString('de-DE')} € sofort + ${counterTerms.installmentsFee.toLocaleString('de-DE')} € Raten + ${counterTerms.sellOnPercentage}% Weiterverkauf.`,
                  },
                  {
                    speaker: 'CLUB_REP',
                    mood: 'NEUTRAL',
                    reasons,
                    text:
                      improvedTerms.dealType === 'LOAN'
                        ? `${buyer.name}: „Wir gehen hoch auf ${(improvedTerms.loanFee ?? 0).toLocaleString('de-DE')} € Leihgebühr (Option ${(improvedTerms.loanBuyOption ?? 0).toLocaleString('de-DE')} €). Einverstanden?“`
                        : `${buyer.name}: „Unser letztes Entgegenkommen: ${improvedTerms.upfrontFee.toLocaleString('de-DE')} € sofort + ${improvedTerms.installmentsFee.toLocaleString('de-DE')} € Raten + ${improvedTerms.sellOnPercentage}% Weiterverkauf.“`,
                  },
                ],
              }
            : o
        ),
      },
    };
  }

  // AI walks away
  const walkoutReasons: string[] = [];
  if (counterTerms.dealType === 'LOAN') {
    walkoutReasons.push('Leihkonditionen über Marktrahmen');
  } else {
    if (demandScore > maxWillingness) walkoutReasons.push('Ablöseforderung deutlich über Bewertung');
    if (counterTerms.upfrontFee > buyer.transferBudget) walkoutReasons.push('Sofortzahlung übersteigt Vereinsbudget');
  }
  const agentReaction = buildAgentReaction(
    `${player.firstName} ${player.lastName}`,
    buyer.name,
    seller.tier,
    buyer.tier,
    offer.terms.dealType,
    'ANNOYED'
  );
  return {
    outcome: 'REJECTED',
    state: {
      ...state,
      incomingTransferOffers: state.incomingTransferOffers.map((o) =>
        o.id === offerId
          ? {
              ...o,
              status: 'REJECTED',
              patience: 0,
              agentReaction,
              dialogue: [
                ...o.dialogue,
                {
                  speaker: 'CLUB_REP',
                  mood: 'WALKOUT',
                  reasons: walkoutReasons,
                  text: `${buyer.name}: „Diese Forderung sprengt unseren Rahmen (${walkoutReasons[0]}). Wir ziehen unser Angebot zurück.“`,
                },
              ],
            }
          : o
      ),
    },
  };
}

export function toggleWatchlistPlayer(state: GameState, playerId: string): GameState {
  const existing = state.watchlistPlayerIds ?? [];
  const next = existing.includes(playerId)
    ? existing.filter((id) => id !== playerId)
    : [playerId, ...existing];
  return { ...state, watchlistPlayerIds: next };
}

export function isDeadlineDayMatchday(matchday: number): boolean {
  return matchday === 3 || matchday === 19;
}

export function advanceAiTransferMarket(state: GameState): GameState {
  const userClubId = state.manager.currentClubId;
  const deadline = isDeadlineDayMatchday(state.currentMatchday);
  const clubsList = Object.values(state.clubs).filter((c) => c.id !== userClubId);
  if (clubsList.length < 2) return state;

  const seed = hashStr(`mkt-${state.currentDate}-${state.currentMatchday}`);
  const listedPool = Object.values(state.players).filter(
    (p) => p.clubId && p.clubId !== userClubId && (p.transferListed || p.loanListed)
  );
  const pickPlayer = listedPool[seed % Math.max(1, listedPool.length)];
  const nextRumors = [...(state.transferRumors ?? [])];

  if (pickPlayer) {
    const dest = clubsList[(seed >>> 3) % clubsList.length];
    if (!dest) {
      return { ...state, transferRumors: nextRumors.slice(0, 10) };
    }
    const fromClub = pickPlayer.clubId ? state.clubs[pickPlayer.clubId] : null;
    nextRumors.unshift({
      id: `rum-${state.currentMatchday}-${pickPlayer.id}`,
      date: state.currentDate,
      playerId: pickPlayer.id,
      fromClubId: pickPlayer.clubId,
      toClubId: dest.id,
      headline: deadline
        ? `DEADLINE DAY: ${dest.name} arbeitet an Last-Minute-Deal für ${pickPlayer.firstName} ${pickPlayer.lastName} (${fromClub?.shortName ?? 'Frei'})`
        : `Gerücht: ${dest.name} beobachtet ${pickPlayer.firstName} ${pickPlayer.lastName} (${pickPlayer.primaryPosition})`,
      isDeadlineDay: deadline,
    });
  }

  let nextState: GameState = {
    ...state,
    transferRumors: nextRumors.slice(0, 10),
  };

  // Keep thin AI squads competitive by occasionally signing a free agent during transfer windows
  const md = state.currentMatchday;
  const inWindow = md <= 4 || (md >= 17 && md <= 20);
  if (inWindow) {
    const thinClubs = Object.values(nextState.clubs).filter(
      (c) => c.id !== userClubId && c.rosterIds.length < 20
    );
    if (thinClubs.length > 0) {
      const freeAgents = Object.values(nextState.players).filter((p) => p.clubId === null);
      if (freeAgents.length > 0) {
        const targetClub = thinClubs[seed % thinClubs.length];
        const suitable = freeAgents.filter((p) =>
          targetClub.tier >= 3 ? p.attributes.overall <= 68 : p.attributes.overall >= 58
        );
        const signed = suitable[(seed >>> 5) % Math.max(1, suitable.length)] ?? freeAgents[0];
        if (signed && targetClub) {
          const updatedClubs = {
            ...nextState.clubs,
            [targetClub.id]: {
              ...targetClub,
              rosterIds: [...targetClub.rosterIds, signed.id],
            },
          };
          const updatedPlayers = {
            ...nextState.players,
            [signed.id]: {
              ...signed,
              clubId: targetClub.id,
              contractUntil: nextState.seasonStartYear + 2,
              transferListed: false,
              loanListed: false,
            },
          };
          nextState = { ...nextState, clubs: updatedClubs, players: updatedPlayers };
        }
      }
    }
  }

  // On Deadline Day, spawn a panic incoming AI offer for user's player
  if (deadline && userClubId) {
    nextState = generateIncomingAiOffers(nextState);
  }
  return nextState;
}

export function negotiateContractExtension(
  state: GameState,
  playerId: string,
  terms: AgentContractTerms
): { state: GameState; accepted: boolean; reasons: string[] } {
  const player = state.players[playerId];
  const clubId = state.manager.currentClubId;
  if (!player || !clubId || player.clubId !== clubId) {
    return { state, accepted: false, reasons: ['Spieler nicht im eigenen Kader'] };
  }
  const club = state.clubs[clubId];
  const totalBonus = terms.signingBonus + (terms.agentFee ?? 0);
  const reasons: string[] = [];

  if (terms.salaryYearly < player.salary * 1.04 && player.personality !== 'Loyal') reasons.push('Jahresgehalt unter Erwartung');
  if ((terms.agentFee ?? 0) < Math.round(player.salary * 0.04)) reasons.push('Berater-Gebühr zu niedrig');
  if (terms.playingTime === 'Ergänzungsspieler' && player.attributes.overall >= 60) {
    reasons.push('Rolle im Kader zu klein');
  }
  if (club.transferBudget < totalBonus) {
    reasons.push('Nicht genug Budget für Handgeld & Berater-Gebühr');
  }

  const starterBonus = terms.guaranteedStarter ? 1.08 : 1.0;
  const appBonusFactor = (terms.appearanceBonus ?? 0) >= 1000 ? 1.04 : 1.0;
  const isDefensivePos = ['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(player.primaryPosition);
  const cleanSheetBonusWeight = isDefensivePos ? 11 : 4;
  const relegationFactor =
    terms.relegationClause === 'FREIGABE_ABLOESEFREI' || terms.relegationClause === 'FIXE_AUSSTIEGSKLAUSEL'
      ? 1.06
      : terms.relegationClause === 'GEHALTSREDUKTION_25'
        ? 0.96
        : 1.0;
  const personalityMult = player.personality === 'Loyal' ? 0.95 : player.personality === 'Söldner' ? 1.1 : 1.0;
  const score =
    (terms.salaryYearly +
      terms.signingBonus * 0.35 +
      (terms.goalBonus ?? 0) * 8 +
      (terms.cleanSheetBonus ?? 0) * cleanSheetBonusWeight) *
    starterBonus *
    appBonusFactor *
    relegationFactor;
  const needed = player.salary * 1.08 * personalityMult;

  if (score >= needed && club.transferBudget >= totalBonus && reasons.length === 0) {
    return {
      accepted: true,
      reasons: [],
      state: {
        ...state,
        clubs: {
          ...state.clubs,
          [clubId]: { ...club, transferBudget: club.transferBudget - totalBonus },
        },
        players: {
          ...state.players,
          [playerId]: {
            ...player,
            salary: terms.salaryYearly,
            contractUntil: state.seasonStartYear + terms.contractYears,
            releaseClause: terms.releaseClause ?? undefined,
            appearanceBonus: terms.appearanceBonus,
            goalBonus: terms.goalBonus,
            cleanSheetBonus: terms.cleanSheetBonus,
            relegationClause: terms.relegationClause ?? 'KEINE',
            relegationReleaseFee: terms.relegationReleaseFee,
            promisedRole: terms.playingTime,
            guaranteedStarter: terms.guaranteedStarter,
            contractUltimatum: player.contractUltimatum
              ? { ...player.contractUltimatum, status: 'RESOLVED' }
              : undefined,
            morale: Math.min(100, player.morale + 10),
          },
        },
        logbook: [
          {
            id: `log-ext-${Date.now()}`,
            date: state.currentDate,
            season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
            category: 'TRANSFER',
            title: `Vertrag verlängert: ${player.firstName} ${player.lastName}`,
            description: `Bis ${state.seasonStartYear + terms.contractYears} • ${terms.salaryYearly.toLocaleString('de-DE')} €/J., Handgeld ${terms.signingBonus.toLocaleString('de-DE')} €, Berater ${(terms.agentFee ?? 0).toLocaleString('de-DE')} €.${terms.guaranteedStarter ? ' (Stammplatz-Garantie)' : ''}`,
            clubId,
          },
          ...state.logbook,
        ],
      },
    };
  }

  return {
    state,
    accepted: false,
    reasons: reasons.length > 0 ? reasons : ['Gesamtpaket aus Gehalt & Prämien zu niedrig'],
  };
}

export function openTransferNegotiation(
  state: GameState,
  playerId: string,
  dealType: TransferDealType = 'BUY',
  agentAgenda?: AgentAgendaType
): GameState {
  const clubId = state.manager.currentClubId;
  const player = state.players[playerId];
  if (!clubId || !player || player.clubId === clubId) return state;

  if (state.finances && state.finances.transferBanUntilMatchday >= state.currentMatchday) {
    return {
      ...state,
      activeNegotiation: {
        id: `neg-ban-${Date.now()}`,
        playerId,
        sellingClubId: player.clubId,
        buyingClubId: clubId,
        stage: 'COLLAPSED',
        patience: 0,
        clubTerms: { dealType, upfrontFee: 0, installmentsFee: 0, installmentsYears: 0, sellOnPercentage: 0 },
        agentTerms: { salaryYearly: player.salary, contractYears: 3, signingBonus: 0, releaseClause: null, playingTime: 'Stammspieler' },
        dialogue: [
          {
            speaker: 'CLUB_REP',
            mood: 'WALKOUT',
            reasons: [`Transfersperre bis Spieltag ${state.finances.transferBanUntilMatchday}`],
            text: `Wegen einer aktiven Verbandssperre (Schuldenfalle) dürfen bis Spieltag ${state.finances.transferBanUntilMatchday} keine Spieler verpflichtet werden.`,
          },
        ],
      },
    };
  }

  const buyingClub = state.clubs[clubId];
  const sellingClub = player.clubId ? state.clubs[player.clubId] : null;
  const sportdirektor = buyingClub.staffIds
    .map((id) => state.staff[id])
    .find((s) => s?.role === 'Sportdirektor');
  const isListed = Boolean(player.transferListed || (dealType === 'LOAN' && player.loanListed) || !sellingClub);
  const resistance = sellingClub ? evaluatePoachingResistance(state, player) : null;

  const session: NegotiationSession = {
    id: `neg-${Date.now()}`,
    playerId,
    sellingClubId: player.clubId,
    buyingClubId: clubId,
    stage: sellingClub ? 'CLUB_FEE' : 'AGENT_CONTRACT',
    patience: 100,
    agentAgenda,
    clubTerms: {
      dealType,
      upfrontFee: dealType === 'LOAN' ? 0 : Math.round(player.marketValue * 0.85),
      installmentsFee: dealType === 'LOAN' ? 0 : Math.round(player.marketValue * 0.15),
      installmentsYears: 2,
      sellOnPercentage: 10,
      loanFee: dealType === 'LOAN' ? Math.round(player.marketValue * 0.08) : 0,
      loanBuyOption: dealType === 'LOAN' ? Math.round(player.marketValue * 1.1) : 0,
      loanRecallAllowed: dealType === 'LOAN',
    },
    agentTerms: {
      salaryYearly: Math.round(player.salary * 1.1),
      contractYears: 3,
      signingBonus: Math.round(player.salary * 0.15),
      agentFee: Math.round(player.salary * 0.06),
      appearanceBonus: Math.round(player.salary * 0.015),
      goalBonus: Math.round(player.salary * 0.01),
      cleanSheetBonus: ['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(player.primaryPosition)
        ? Math.round(player.salary * 0.012)
        : 0,
      relegationClause: 'KEINE',
      guaranteedStarter: true,
      releaseClause: player.releaseClause ?? null,
      playingTime: 'Stammspieler',
    },
    dialogue: [
      {
        speaker: 'CLUB_REP',
        mood: isListed ? 'NEUTRAL' : 'ANNOYED',
        reasons: isListed
          ? undefined
          : [
              'Spieler steht nicht auf der Transferliste',
              ...(resistance?.reason && resistance.reason !== 'Spieler steht nicht auf der Transferliste'
                ? [resistance.reason]
                : []),
            ],
        text: sellingClub
          ? isListed
            ? `${sellingClub.name}: „${player.firstName} ${player.lastName} ist verfügbar (${dealType === 'LOAN' ? 'Leihliste' : 'Transferliste'}). Wir stellen uns rund ${player.marketValue.toLocaleString('de-DE')} € vor.${sportdirektor ? ' Ihr Sportdirektor genießt bei uns einen guten Ruf.' : ''}“`
            : `${sellingClub.name}: „${player.firstName} ${player.lastName} steht NICHT auf der Transferliste. ${resistance?.reason ?? 'Nur ein deutliches Über-Angebot überzeugt uns.'}“`
          : `Berater von ${player.firstName} ${player.lastName}: „Mein Klient ist vertragslos und offen für Gespräche.“`,
      },
    ],
  };

  return { ...state, activeNegotiation: session };
}

export function submitClubOffer(state: GameState, terms: ClubTransferTerms): GameState {
  const neg = state.activeNegotiation;
  if (!neg || neg.stage !== 'CLUB_FEE') return state;
  const player = state.players[neg.playerId];
  const buyingClub = state.clubs[neg.buyingClubId];
  const sellingClub = neg.sellingClubId ? state.clubs[neg.sellingClubId] : null;
  if (!player || !buyingClub || !sellingClub) return state;

  const sportdir = buyingClub.staffIds
    .map((id) => state.staff[id])
    .find((s) => s?.role === 'Sportdirektor');
  const discount = sportdir ? Math.min(0.12, ((sportdir.attributes?.kommunikation ?? sportdir.skill) - 40) * 0.0022) : 0;

  if (terms.dealType === 'LOAN') {
    const minLoanFee = Math.round(player.marketValue * 0.06 * (1 - discount));
    const minOption = Math.round(player.marketValue * 1.1);
    const ok = (terms.loanFee ?? 0) >= minLoanFee || (terms.loanBuyOption ?? 0) >= minOption;
    if (ok) {
      return {
        ...state,
        activeNegotiation: {
          ...neg,
          stage: 'AGENT_CONTRACT',
          clubTerms: terms,
          dialogue: [
            ...neg.dialogue,
            {
              speaker: 'MANAGER',
              mood: 'NEUTRAL',
              text: `Leih-Angebot: ${(terms.loanFee ?? 0).toLocaleString('de-DE')} € Leihgebühr, Kaufoption ${(terms.loanBuyOption ?? 0).toLocaleString('de-DE')} €.`,
            },
            {
              speaker: 'CLUB_REP',
              mood: 'DEAL',
              text: `${sellingClub.name}: „Einverstanden! Eine Leihe mit dieser Struktur ergibt Sinn. Verhandeln Sie nun mit dem Berater.“`,
            },
          ],
        },
      };
    }

    const loanReasons: string[] = [];
    if ((terms.loanFee ?? 0) < minLoanFee) loanReasons.push('Leihgebühr zu niedrig');
    if ((terms.loanBuyOption ?? 0) < minOption) loanReasons.push('Kaufoption unter Marktwert');
    const nextLoanPatience = neg.patience - 28;
    return {
      ...state,
      activeNegotiation: {
        ...neg,
        patience: Math.max(0, nextLoanPatience),
        stage: nextLoanPatience <= 0 ? 'COLLAPSED' : 'CLUB_FEE',
        clubTerms: terms,
        dialogue: [
          ...neg.dialogue,
          {
            speaker: 'MANAGER',
            mood: 'NEUTRAL',
            text: `Leih-Angebot: ${(terms.loanFee ?? 0).toLocaleString('de-DE')} € Leihgebühr, Kaufoption ${(terms.loanBuyOption ?? 0).toLocaleString('de-DE')} €.`,
          },
          {
            speaker: 'CLUB_REP',
            mood: nextLoanPatience <= 0 ? 'WALKOUT' : 'ANNOYED',
            reasons: loanReasons,
            text:
              nextLoanPatience <= 0
                ? `${sellingClub.name}: „So kommen wir bei einer Leihe nicht zusammen. Verhandlung abgebrochen.“`
                : `${sellingClub.name}: „Für eine Leihe reicht das noch nicht (${loanReasons.join(', ')}). Wir erwarten mindestens ${minLoanFee.toLocaleString('de-DE')} € Gebühr oder ${minOption.toLocaleString('de-DE')} € Kaufoption.“`,
          },
        ],
      },
    };
  }

  const totalEffective =
    terms.upfrontFee +
    terms.installmentsFee * (1 - terms.installmentsYears * 0.04) +
    player.marketValue * (terms.sellOnPercentage / 100) * 0.55;
  const isNotListed = !player.transferListed && !player.loanListed;
  const releaseTriggered = Boolean(player.releaseClause && terms.upfrontFee >= player.releaseClause);
  const resistance = evaluatePoachingResistance(state, player);
  const required = isNotListed && !releaseTriggered
    ? player.marketValue * Math.max(1.6, resistance.multiplier)
    : player.marketValue * (0.94 - discount);

  if (totalEffective >= required || releaseTriggered) {
    return {
      ...state,
      activeNegotiation: {
        ...neg,
        stage: 'AGENT_CONTRACT',
        clubTerms: terms,
        dialogue: [
          ...neg.dialogue,
          {
            speaker: 'MANAGER',
            mood: 'NEUTRAL',
            text: `Angebot: ${terms.upfrontFee.toLocaleString('de-DE')} € sofort + ${terms.installmentsFee.toLocaleString('de-DE')} € Raten (${terms.installmentsYears} J.) + ${terms.sellOnPercentage}% Weiterverkauf.`,
          },
          {
            speaker: 'CLUB_REP',
            mood: 'DEAL',
            text: `${sellingClub.name}: „Starkes Paket! Wir nehmen an. Sie dürfen jetzt die persönlichen Konditionen mit dem Berater klären.“`,
          },
        ],
      },
    };
  }

  const clubReasons: string[] = [];
  if (isNotListed && !releaseTriggered) clubReasons.push('Spieler steht nicht auf der Transferliste');
  if (terms.upfrontFee + terms.installmentsFee < required) clubReasons.push('Ablöse unter Forderung');
  if (terms.installmentsFee > terms.upfrontFee * 0.8) clubReasons.push('Sofortzahlung zu gering / Ratenanteil zu hoch');
  if (terms.sellOnPercentage < 10 && totalEffective >= required * 0.88) clubReasons.push('Weiterverkaufsbeteiligung zu niedrig');
  if (clubReasons.length === 0) clubReasons.push('Ablöse unter Forderung');

  const nextPatience = neg.patience - 28;
  if (nextPatience <= 0) {
    return {
      ...state,
      activeNegotiation: {
        ...neg,
        patience: 0,
        stage: 'COLLAPSED',
        clubTerms: terms,
        dialogue: [
          ...neg.dialogue,
          {
            speaker: 'CLUB_REP',
            mood: 'WALKOUT',
            reasons: clubReasons,
            text: `${sellingClub.name}: „Das liegt zu weit auseinander (${clubReasons[0]}). Wir brechen die Verhandlungen ab.“`,
          },
        ],
      },
    };
  }

  return {
    ...state,
    activeNegotiation: {
      ...neg,
      patience: nextPatience,
      clubTerms: terms,
      dialogue: [
        ...neg.dialogue,
        {
          speaker: 'MANAGER',
          mood: 'NEUTRAL',
          text: `Angebot: ${terms.upfrontFee.toLocaleString('de-DE')} € sofort + ${terms.installmentsFee.toLocaleString('de-DE')} € Raten + ${terms.sellOnPercentage}% Weiterverkauf.`,
        },
        {
          speaker: 'CLUB_REP',
          mood: 'ANNOYED',
          reasons: clubReasons,
          text: `${sellingClub.name}: „Noch zu niedrig (${clubReasons.join(', ')}). Wir bräuchten eher um die ${Math.round(required).toLocaleString('de-DE')} € Gesamtwert.“`,
        },
      ],
    },
  };
}

export function submitAgentContractOffer(state: GameState, terms: AgentContractTerms): GameState {
  const neg = state.activeNegotiation;
  if (!neg || neg.stage !== 'AGENT_CONTRACT') return state;
  const player = state.players[neg.playerId];
  const buyingClub = state.clubs[neg.buyingClubId];
  if (!player || !buyingClub) return state;

  const promisedBonus =
    terms.playingTime === 'Schlüsselspieler'
      ? 1.12
      : terms.playingTime === 'Stammspieler'
        ? 1.05
        : terms.playingTime === 'Rotationsspieler'
          ? 0.96
          : 0.85;
  const clauseBonus = terms.releaseClause && terms.releaseClause <= player.marketValue * 1.4 ? 1.08 : 1.0;
  const starterBonus = terms.guaranteedStarter ? 1.07 : 1.0;
  const agentBonus = (terms.agentFee ?? 0) >= player.salary * 0.05 ? 1.04 : 0.97;
  const isDefensivePos = ['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(player.primaryPosition);
  const cleanSheetWeight = isDefensivePos ? 11 : 4;
  const relClauseMult =
    terms.relegationClause === 'FREIGABE_ABLOESEFREI' || terms.relegationClause === 'FIXE_AUSSTIEGSKLAUSEL'
      ? 1.06
      : terms.relegationClause === 'GEHALTSREDUKTION_25'
        ? 0.96
        : 1.0;
  const agendaMult =
    neg.agentAgenda === 'PROVISION_MAXIMIEREN' && (terms.agentFee ?? 0) < player.salary * 0.08
      ? 0.92
      : neg.agentAgenda === 'SPIELZEIT_GARANTIE' && !terms.guaranteedStarter
        ? 0.9
        : neg.agentAgenda === 'SCHAUFENSTER_KLAUSEL' && (terms.releaseClause === null || terms.releaseClause > player.marketValue * 1.5)
          ? 0.92
          : neg.agentAgenda === 'LETZTER_GROSSVERTRAG' && terms.contractYears < 3
            ? 0.94
            : 1.0;
  const packageScore =
    (terms.salaryYearly +
      terms.signingBonus * 0.45 +
      (terms.appearanceBonus ?? 0) * 12 +
      (terms.goalBonus ?? 0) * 6 +
      (terms.cleanSheetBonus ?? 0) * cleanSheetWeight) *
    promisedBonus *
    clauseBonus *
    starterBonus *
    agentBonus *
    relClauseMult *
    agendaMult;
  const expected = player.salary * 1.06 * (player.personality === 'Söldner' ? 1.08 : 1.0);

  if (packageScore >= expected) {
    const immediateCost =
      neg.clubTerms.dealType === 'LOAN'
        ? (neg.clubTerms.loanFee ?? 0) + terms.signingBonus + (terms.agentFee ?? 0)
        : neg.clubTerms.upfrontFee + terms.signingBonus + (terms.agentFee ?? 0);

    const sellingClub = neg.sellingClubId ? state.clubs[neg.sellingClubId] : null;
    const clubs = { ...state.clubs };

    const isBosmanPreContract =
      neg.clubTerms.dealType === 'BUY' &&
      neg.clubTerms.upfrontFee === 0 &&
      neg.clubTerms.installmentsFee === 0 &&
      sellingClub !== null &&
      player.contractUntil <= state.seasonStartYear + 1 &&
      (state.currentMatchday >= 17 || state.currentDate >= `${state.seasonStartYear + 1}-01-01`);

    const acclim = computeInitialAcclimation(state, player, buyingClub.id);
    const isRecordFee =
      neg.clubTerms.dealType === 'BUY' &&
      immediateCost > (state.clubRecords?.recordSigning?.fee ?? 0) &&
      immediateCost >= 50000;

    if (isBosmanPreContract) {
      const prePlayer = {
        ...player,
        preContract: {
          targetClubId: buyingClub.id,
          salaryYearly: terms.salaryYearly,
          contractYears: terms.contractYears,
          signedDate: state.currentDate,
        },
      };
      const seasonLabel = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
      return {
        ...state,
        players: { ...state.players, [player.id]: prePlayer },
        activeNegotiation: {
          ...neg,
          stage: 'COMPLETED',
          agentTerms: terms,
          dialogue: [
            ...neg.dialogue,
            {
              speaker: 'AGENT',
              mood: 'DEAL',
              text: `Berater: „Bosman-Vorvertrag unterzeichnet! ${player.firstName} ${player.lastName} wechselt ablösefrei zum Saisonende zu ${buyingClub.name}.“`,
            },
          ],
        },
        logbook: [
          {
            id: `log-bos-${Date.now()}`,
            date: state.currentDate,
            season: seasonLabel,
            category: 'TRANSFER',
            title: `Bosman-Vorvertrag: ${player.firstName} ${player.lastName}`,
            description: `Ablösefreier Wechsel zum Saisonwechsel vereinbart (${terms.salaryYearly.toLocaleString('de-DE')} €/Jahr).`,
            clubId: buyingClub.id,
          },
          ...state.logbook,
        ],
      };
    }

    const sellOnPayout =
      neg.clubTerms.dealType === 'BUY' &&
      sellingClub &&
      player.sellOnClausePercent &&
      player.sellOnBeneficiaryClubId &&
      player.sellOnBeneficiaryClubId !== sellingClub.id &&
      clubs[player.sellOnBeneficiaryClubId]
        ? Math.round((neg.clubTerms.upfrontFee * player.sellOnClausePercent) / 100)
        : 0;

    if (sellingClub) {
      clubs[sellingClub.id] = {
        ...sellingClub,
        rosterIds: sellingClub.rosterIds.filter((id) => id !== player.id),
        transferBudget:
          sellingClub.transferBudget +
          Math.max(
            0,
            (neg.clubTerms.dealType === 'LOAN' ? neg.clubTerms.loanFee ?? 0 : neg.clubTerms.upfrontFee) -
              sellOnPayout
          ),
      };
    }
    if (sellOnPayout > 0 && player.sellOnBeneficiaryClubId && clubs[player.sellOnBeneficiaryClubId]) {
      clubs[player.sellOnBeneficiaryClubId] = {
        ...clubs[player.sellOnBeneficiaryClubId],
        transferBudget: clubs[player.sellOnBeneficiaryClubId].transferBudget + sellOnPayout,
      };
    }

    clubs[buyingClub.id] = {
      ...buyingClub,
      transferBudget: buyingClub.transferBudget - immediateCost,
      rosterIds: [...buyingClub.rosterIds, player.id],
    };

    const updatedPlayer = {
      ...player,
      clubId: buyingClub.id,
      loanedFromClubId: neg.clubTerms.dealType === 'LOAN' ? sellingClub?.id : undefined,
      loanReturnDate:
        neg.clubTerms.dealType === 'LOAN' ? `${state.seasonStartYear + 1}-06-30` : undefined,
      loanFee: neg.clubTerms.dealType === 'LOAN' ? neg.clubTerms.loanFee : undefined,
      loanBuyOption: neg.clubTerms.dealType === 'LOAN' ? neg.clubTerms.loanBuyOption : undefined,
      loanRecallAllowed:
        neg.clubTerms.dealType === 'LOAN' ? (neg.clubTerms.loanRecallAllowed ?? true) : undefined,
      sellOnClausePercent:
        neg.clubTerms.dealType === 'BUY' && neg.clubTerms.sellOnPercentage > 0
          ? neg.clubTerms.sellOnPercentage
          : undefined,
      sellOnBeneficiaryClubId:
        neg.clubTerms.dealType === 'BUY' && neg.clubTerms.sellOnPercentage > 0 && sellingClub
          ? sellingClub.id
          : undefined,
      salary: terms.salaryYearly,
      contractUntil: state.seasonStartYear + terms.contractYears,
      releaseClause: terms.releaseClause ?? undefined,
      appearanceBonus: terms.appearanceBonus,
      goalBonus: terms.goalBonus,
      cleanSheetBonus: terms.cleanSheetBonus,
      relegationClause: terms.relegationClause ?? 'KEINE',
      relegationReleaseFee: terms.relegationReleaseFee,
      promisedRole: terms.playingTime,
      guaranteedStarter: terms.guaranteedStarter,
      transferListed: false,
      loanListed: false,
      acclimationWeeksRemaining: acclim.weeks,
      acclimationNote: acclim.note,
      acclimationFactors: acclim.factors,
      languageBuddyAssigned: false,
      morale: Math.min(95, player.morale + 10),
      scoutingByClub: {
        ...player.scoutingByClub,
        [buyingClub.id]: {
          status: 'SCOUTED' as const,
          progress: 100,
          assignedScoutId: null,
          estimatedRanges: player.scoutingByClub[buyingClub.id]?.estimatedRanges ?? {
            overall: [player.attributes.overall, player.attributes.overall],
            pace: [player.attributes.pace, player.attributes.pace],
            shooting: [player.attributes.shooting, player.attributes.shooting],
            passing: [player.attributes.passing, player.attributes.passing],
            dribbling: [player.attributes.dribbling, player.attributes.dribbling],
            defending: [player.attributes.defending, player.attributes.defending],
            physical: [player.attributes.physical, player.attributes.physical],
          },
          lastUpdatedDate: state.currentDate,
        },
      },
    };

    const players = { ...state.players, [player.id]: updatedPlayer };
    clubs[buyingClub.id] = {
      ...clubs[buyingClub.id],
      tactics: autoPickLineup(clubs[buyingClub.id], players, clubs[buyingClub.id].tactics.formation),
    };

    const seasonLabel = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
    const dealLabel = neg.clubTerms.dealType === 'LOAN' ? 'Leihe' : 'Verpflichtung';
    const nextRecords = isRecordFee
      ? {
          ...state.clubRecords,
          recordSigning: {
            playerName: `${player.firstName} ${player.lastName}`,
            fee: immediateCost,
            date: state.currentDate,
          },
        }
      : state.clubRecords;

    return {
      ...state,
      clubs,
      players,
      clubRecords: nextRecords,
      lastMatchContextForPk: isRecordFee
        ? {
            myGoals: state.lastMatchContextForPk?.myGoals ?? 0,
            oppGoals: state.lastMatchContextForPk?.oppGoals ?? 0,
            opponentName: state.lastMatchContextForPk?.opponentName ?? '',
            score: state.lastMatchContextForPk?.score ?? '0:0',
            hadOwnGoal: state.lastMatchContextForPk?.hadOwnGoal ?? false,
            hadRedCard: state.lastMatchContextForPk?.hadRedCard ?? false,
            hadStoppageComeback: state.lastMatchContextForPk?.hadStoppageComeback ?? false,
            brokeTransferRecord: true,
          }
        : state.lastMatchContextForPk,
      activeNegotiation: {
        ...neg,
        stage: 'COMPLETED',
        agentTerms: terms,
        dialogue: [
          ...neg.dialogue,
          {
            speaker: 'AGENT',
            mood: 'DEAL',
            text: `Berater: „Fantastisch! ${player.firstName} ${player.lastName} unterschreibt bis ${state.seasonStartYear + terms.contractYears} als ${terms.playingTime}! Willkommen im Verein!“`,
          },
        ],
      },
      logbook: [
        {
          id: `log-tr-${Date.now()}`,
          date: state.currentDate,
          season: seasonLabel,
          category: 'TRANSFER',
          title: `${dealLabel}: ${player.firstName} ${player.lastName}`,
          description: `${buyingClub.name} sichert sich ${player.firstName} ${player.lastName} (${player.primaryPosition}) ${sellingClub ? `von ${sellingClub.name}` : 'ablösefrei'}. Kosten sofort: ${immediateCost.toLocaleString('de-DE')} €, Gehalt: ${terms.salaryYearly.toLocaleString('de-DE')} €/Jahr.`,
          clubId: buyingClub.id,
        },
        ...state.logbook,
      ],
      updatedAt: new Date().toISOString(),
    };
  }

  const agentReasons: string[] = [];
  if (terms.salaryYearly < player.salary * 1.04) agentReasons.push('Gehalt zu niedrig');
  if (
    terms.playingTime === 'Ergänzungsspieler' ||
    terms.playingTime === 'Perspektivspieler' ||
    (terms.playingTime === 'Rotationsspieler' && player.attributes.overall >= 60)
  ) {
    agentReasons.push('Rolle im Kader zu klein');
  }
  if (terms.signingBonus < player.salary * 0.1) agentReasons.push('Handgeld zu gering');
  if ((terms.agentFee ?? 0) < player.salary * 0.04) agentReasons.push('Berater-Gebühr zu niedrig');
  if (terms.releaseClause !== null && terms.releaseClause > player.marketValue * 1.6) {
    agentReasons.push('Ausstiegsklausel zu hoch');
  }
  if (agentReasons.length === 0) agentReasons.push('Gesamtpaket aus Gehalt & Handgeld zu niedrig');

  const nextPatience = neg.patience - 30;
  return {
    ...state,
    activeNegotiation: {
      ...neg,
      patience: Math.max(0, nextPatience),
      stage: nextPatience <= 0 ? 'COLLAPSED' : 'AGENT_CONTRACT',
      agentTerms: terms,
      dialogue: [
        ...neg.dialogue,
        {
          speaker: 'AGENT',
          mood: nextPatience <= 0 ? 'WALKOUT' : 'ANNOYED',
          reasons: agentReasons,
          text:
            nextPatience <= 0
              ? `Berater: „So werden wir nicht einig (${agentReasons[0]}). Mein Klient prüft andere Optionen.“`
              : `Berater: „Das reicht noch nicht (${agentReasons.join(', ')}). Wir stellen uns eher ${Math.round(expected).toLocaleString('de-DE')} € Paketwert vor.“`,
        },
      ],
    },
  };
}

export function closeNegotiation(state: GameState): GameState {
  return { ...state, activeNegotiation: null };
}

/**
 * Bosman-Regel (6 Monate vorher): Ablösefrei bei Vereinslosen oder Vorvertrag ab Januar / Rückrunde (ST 17).
 */
export function isBosmanEligible(state: GameState, player: GameState['players'][string]): boolean {
  if (!player) return false;
  if (player.clubId === null) return true;
  if (player.clubId === state.manager.currentClubId) return false;
  if (player.preContract) return false;
  const inFinalSixMonths =
    state.currentDate >= `${state.seasonStartYear + 1}-01-01` || state.currentMatchday >= 17;
  return player.contractUntil <= state.seasonStartYear + 1 && inFinalSixMonths;
}

export function openBosmanNegotiation(
  state: GameState,
  playerId: string,
  agentAgenda?: AgentAgendaType
): GameState {
  const clubId = state.manager.currentClubId;
  const player = state.players[playerId];
  if (!clubId || !player || !isBosmanEligible(state, player)) return state;
  const buyingClub = state.clubs[clubId];
  const isImmediate = player.clubId === null;

  return {
    ...state,
    activeNegotiation: {
      id: `neg-bosman-${Date.now()}`,
      playerId,
      sellingClubId: player.clubId,
      buyingClubId: clubId,
      stage: 'AGENT_CONTRACT',
      patience: 100,
      agentAgenda,
      clubTerms: {
        dealType: 'BUY',
        upfrontFee: 0,
        installmentsFee: 0,
        installmentsYears: 0,
        sellOnPercentage: 0,
      },
      agentTerms: {
        salaryYearly: Math.round(player.salary * 1.1),
        contractYears: 3,
        signingBonus: Math.round(player.salary * 0.2),
        agentFee: Math.round(player.salary * 0.06),
        appearanceBonus: Math.round(player.salary * 0.015),
        goalBonus: Math.round(player.salary * 0.01),
        cleanSheetBonus: ['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(player.primaryPosition)
          ? Math.round(player.salary * 0.012)
          : 0,
        relegationClause: 'KEINE',
        guaranteedStarter: false,
        releaseClause: null,
        playingTime: 'Stammspieler',
      },
      dialogue: [
        {
          speaker: 'AGENT',
          mood: 'POSITIVE',
          text: isImmediate
            ? `Berater: „${player.firstName} ${player.lastName} ist vereinslos und ablösefrei sofort für ${buyingClub.name} spielberechtigt.“`
            : `Berater (Bosman): „Der Vertrag läuft am Saisonende aus – wir dürfen ablösefrei über einen Vorvertrag zur neuen Saison verhandeln.“`,
        },
      ],
    },
  };
}

function areCulturesLanguageCompatible(a: string, b: string): boolean {
  if (a === b) return true;
  const groups = [
    new Set(['ES', 'LATAM']),
    new Set(['PT', 'BR']),
    new Set(['FR', 'WEST_AFRICA']),
    new Set(['DE', 'NORDIC', 'NL']),
  ];
  return groups.some((g) => g.has(a) && g.has(b));
}

export function computeInitialAcclimation(
  state: GameState,
  player: GameState['players'][string],
  targetClubId: string
): { weeks: number; note: string; factors: string[] } {
  const club = state.clubs[targetClubId];
  if (!club) return { weeks: 2, note: 'Kurze Eingewöhnungsphase', factors: ['Kurze Umstellung'] };
  const playerCulture = state.countries[player.nationalityCode]?.nameCulture ?? 'DE';
  const clubCulture = state.countries[club.countryCode]?.nameCulture ?? 'DE';
  const sameCulture = playerCulture === clubCulture;

  const compatriots = club.rosterIds
    .map((id) => state.players[id])
    .filter((p): p is Player => Boolean(p && p.id !== player.id && p.nationalityCode === player.nationalityCode));
  const languageBuddies = club.rosterIds
    .map((id) => state.players[id])
    .filter((p): p is Player => {
      if (!p || p.id === player.id || p.nationalityCode === player.nationalityCode) return false;
      const otherCulture = state.countries[p.nationalityCode]?.nameCulture ?? 'DE';
      return areCulturesLanguageCompatible(playerCulture, otherCulture);
    });

  const trainer = club.staffIds.map((id) => state.staff[id]).find((s) => s?.role === 'Trainer');
  const trainerCulture = trainer ? state.countries[trainer.nationalityCode]?.nameCulture ?? 'DE' : null;
  const sameTrainerNat = Boolean(trainer && trainer.nationalityCode === player.nationalityCode);
  const sameTrainerLang = Boolean(
    trainer && !sameTrainerNat && trainerCulture && areCulturesLanguageCompatible(playerCulture, trainerCulture)
  );
  const commBonus = (trainer?.attributes?.kommunikation ?? 50) >= 70 ? 1 : 0;

  let weeks = sameCulture ? 2 : 8;
  const factors: string[] = [];

  if (sameCulture) {
    factors.push('Gleiche Landessprache (-Basisdauer)');
  } else {
    factors.push('Neuer Sprach- & Kulturraum');
  }
  if (!sameCulture && compatriots.length > 0) {
    const red = Math.min(3, compatriots.length + 1);
    weeks -= red;
    factors.push(`Landsleute im Kader: ${compatriots.slice(0, 2).map((c) => c.lastName).join(', ')} (-${red} W.)`);
  }
  if (!sameCulture && languageBuddies.length > 0) {
    weeks -= 1;
    factors.push(`Sprach-Buddies verfügbar: ${languageBuddies.slice(0, 2).map((b) => b.lastName).join(', ')} (-1 W.)`);
  }
  if (sameTrainerNat && trainer) {
    weeks -= 2;
    factors.push(`Trainer (${trainer.lastName}) gleiche Herkunft (-2 W.)`);
  } else if (sameTrainerLang && trainer) {
    weeks -= 1;
    factors.push(`Trainer (${trainer.lastName}) spricht selbe Sprachfamilie (-1 W.)`);
  }
  if (commBonus > 0) {
    weeks -= 1;
    factors.push('Hohe Menschenführung des Trainers (-1 W.)');
  }
  if (player.age <= 20) {
    weeks += 1;
    factors.push('Junger Spieler (+1 W. Umstellung)');
  }
  weeks = Math.max(1, weeks);

  const note = factors.join(' • ');
  return { weeks, note, factors };
}

export function assignLanguageBuddy(
  state: GameState,
  newcomerId: string,
  buddyPlayerId: string
): { state: GameState; error?: string; weeksReduced?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const newcomer = state.players[newcomerId];
  const buddy = state.players[buddyPlayerId];
  if (!newcomer || !buddy || newcomer.clubId !== clubId || buddy.clubId !== clubId || newcomer.id === buddy.id) {
    return { state, error: 'Ungültige Spieler-Auswahl.' };
  }
  if ((newcomer.acclimationWeeksRemaining ?? 0) <= 0) {
    return { state, error: `${newcomer.lastName} ist bereits integriert.` };
  }
  if (newcomer.languageBuddyAssigned) {
    return { state, error: 'Es wurde bereits ein Sprach-Buddy zugewiesen.' };
  }
  const c1 = state.countries[newcomer.nationalityCode]?.nameCulture ?? 'DE';
  const c2 = state.countries[buddy.nationalityCode]?.nameCulture ?? 'DE';
  const sameNat = newcomer.nationalityCode === buddy.nationalityCode;
  const weeksReduced = sameNat ? 2 : areCulturesLanguageCompatible(c1, c2) ? 2 : 1;
  const nextWeeks = Math.max(0, (newcomer.acclimationWeeksRemaining ?? 0) - weeksReduced);
  return {
    weeksReduced,
    state: {
      ...state,
      players: {
        ...state.players,
        [newcomerId]: {
          ...newcomer,
          acclimationWeeksRemaining: nextWeeks,
          languageBuddyAssigned: true,
          morale: Math.min(100, newcomer.morale + 3),
          acclimationFactors: [
            ...(newcomer.acclimationFactors ?? []),
            `Sprach-Buddy: ${buddy.firstName} ${buddy.lastName} (-${weeksReduced} W.)`,
          ],
          acclimationNote: `Buddy ${buddy.lastName} zugewiesen – noch ${nextWeeks} W.`,
        },
      },
    },
  };
}

export function recallLoanedPlayer(
  state: GameState,
  playerId: string
): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const player = state.players[playerId];
  if (!player || player.loanedFromClubId !== clubId || !player.clubId) {
    return { state, error: 'Spieler ist aktuell nicht verliehen.' };
  }
  if (player.loanRecallAllowed === false) {
    return { state, error: 'Im Leihvertrag wurde keine Rückruf-Klausel vereinbart.' };
  }
  const borrowingClub = state.clubs[player.clubId];
  const parentClub = state.clubs[clubId];
  if (!borrowingClub || !parentClub) return { state, error: 'Verein nicht gefunden.' };

  const nextPlayers = {
    ...state.players,
    [playerId]: {
      ...player,
      clubId,
      loanedFromClubId: undefined,
      loanReturnDate: undefined,
      loanFee: undefined,
      loanBuyOption: undefined,
      loanRecallAllowed: undefined,
    },
  };
  const updatedBorrower = {
    ...borrowingClub,
    rosterIds: borrowingClub.rosterIds.filter((id) => id !== playerId),
  };
  const updatedParent = {
    ...parentClub,
    rosterIds: parentClub.rosterIds.includes(playerId)
      ? parentClub.rosterIds
      : [...parentClub.rosterIds, playerId],
  };

  return {
    state: {
      ...state,
      players: nextPlayers,
      clubs: {
        ...state.clubs,
        [borrowingClub.id]: {
          ...updatedBorrower,
          tactics: autoPickLineup(updatedBorrower, nextPlayers, updatedBorrower.tactics.formation),
        },
        [clubId]: updatedParent,
      },
      partnerships: state.partnerships.map((pt) => ({
        ...pt,
        loanedPlayerIds: pt.loanedPlayerIds.filter((id) => id !== playerId),
      })),
      logbook: [
        {
          id: `log-recall-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'TRANSFER',
          title: `Leih-Rückruf: ${player.firstName} ${player.lastName}`,
          description: `${parentClub.name} ruft ${player.lastName} vorzeitig von ${borrowingClub.name} zurück.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function exerciseLoanBuyOption(
  state: GameState,
  playerId: string
): { state: GameState; error?: string; fee?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const player = state.players[playerId];
  const club = state.clubs[clubId];
  if (!player || player.clubId !== clubId || !player.loanedFromClubId) {
    return { state, error: 'Kein aktiver Leihspieler.' };
  }
  const fee = player.loanBuyOption ?? 0;
  if (fee <= 0) {
    return { state, error: 'Keine Kaufoption im Leihvertrag hinterlegt.' };
  }
  if (club.transferBudget < fee) {
    return { state, error: `Nicht genug Budget (Kaufoption: ${fee.toLocaleString('de-DE')} €).` };
  }
  const parentClub = state.clubs[player.loanedFromClubId];
  const sellOnPayout =
    player.sellOnClausePercent &&
    player.sellOnBeneficiaryClubId &&
    player.sellOnBeneficiaryClubId !== player.loanedFromClubId &&
    state.clubs[player.sellOnBeneficiaryClubId]
      ? Math.round((fee * player.sellOnClausePercent) / 100)
      : 0;

  const clubs = { ...state.clubs };
  clubs[clubId] = { ...club, transferBudget: club.transferBudget - fee };
  if (parentClub) {
    clubs[parentClub.id] = {
      ...parentClub,
      transferBudget: parentClub.transferBudget + Math.max(0, fee - sellOnPayout),
    };
  }
  if (sellOnPayout > 0 && player.sellOnBeneficiaryClubId && clubs[player.sellOnBeneficiaryClubId]) {
    clubs[player.sellOnBeneficiaryClubId] = {
      ...clubs[player.sellOnBeneficiaryClubId],
      transferBudget: clubs[player.sellOnBeneficiaryClubId].transferBudget + sellOnPayout,
    };
  }

  return {
    fee,
    state: {
      ...state,
      clubs,
      players: {
        ...state.players,
        [playerId]: {
          ...player,
          loanedFromClubId: undefined,
          loanReturnDate: undefined,
          loanFee: undefined,
          loanBuyOption: undefined,
          loanRecallAllowed: undefined,
          contractUntil: state.seasonStartYear + 3,
          morale: Math.min(100, player.morale + 8),
        },
      },
      logbook: [
        {
          id: `log-buyopt-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'TRANSFER',
          title: `Kaufoption gezogen: ${player.firstName} ${player.lastName}`,
          description: `${club.name} verpflichtet Leihspieler ${player.lastName} fest für ${fee.toLocaleString('de-DE')} €.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function freezeLongTermInjuredContract(
  state: GameState,
  playerId: string
): { state: GameState; error?: string; monthlySavings?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const player = state.players[playerId];
  if (!player || player.clubId !== clubId) return { state, error: 'Spieler nicht im eigenen Kader.' };
  if (player.injuryDaysRemaining < 28) {
    return { state, error: 'Vertrags-Einfrieren nur bei Langzeitverletzung (ab 28 Tagen Ausfall) möglich.' };
  }
  if (player.contractFrozen) return { state, error: 'Vertrag ist bereits eingefroren.' };
  const monthlySavings = Math.round((player.salary * 0.6) / 12);
  return {
    monthlySavings,
    state: {
      ...state,
      players: {
        ...state.players,
        [playerId]: { ...player, contractFrozen: true },
      },
      logbook: [
        {
          id: `log-freeze-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'TRANSFER',
          title: `Vertrag eingefroren: ${player.firstName} ${player.lastName}`,
          description: `Langzeitverletzung (${player.injuryDaysRemaining} Tage): 60% Gehaltsersparnis bis zur Genesung.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function unfreezePlayerContract(state: GameState, playerId: string): GameState {
  const p = state.players[playerId];
  if (!p || !p.contractFrozen) return state;
  return {
    ...state,
    players: { ...state.players, [playerId]: { ...p, contractFrozen: false } },
  };
}

export function issuePlayerContractUltimatum(
  state: GameState,
  playerId: string
): { state: GameState; error?: string } {
  const clubId = state.manager.currentClubId;
  const p = state.players[playerId];
  if (!clubId || !p || p.clubId !== clubId) return { state, error: 'Spieler nicht im Kader.' };
  if (p.contractUltimatum?.status === 'ACTIVE') return { state, error: 'Ultimatum läuft bereits.' };
  const minSalaryDemand = Math.round((p.salary * 1.12) / 500) * 500;
  const deadlineMatchday = state.currentMatchday + 4;
  return {
    state: {
      ...state,
      players: {
        ...state.players,
        [playerId]: {
          ...p,
          contractUltimatum: {
            deadlineMatchday,
            minSalaryDemand,
            status: 'ACTIVE',
          },
        },
      },
      logbook: [
        {
          id: `log-cult-${Date.now()}`,
          date: state.currentDate,
          season: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
          category: 'TRANSFER',
          title: `Vertrags-Ultimatum: ${p.firstName} ${p.lastName}`,
          description: `${p.lastName} fordert eine Verlängerung bis ST ${deadlineMatchday} (Richtwert ${minSalaryDemand.toLocaleString('de-DE')} €/Jahr).`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function advanceContractUltimatums(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;
  const club = state.clubs[clubId];
  if (!club) return state;

  let changed = false;
  const players = { ...state.players };
  const logbook = [...state.logbook];
  const season = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;

  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p?.contractUltimatum || p.contractUltimatum.status !== 'ACTIVE') continue;
    if (state.currentMatchday > p.contractUltimatum.deadlineMatchday) {
      players[pid] = {
        ...p,
        morale: Math.max(20, p.morale - 12),
        transferListed: true,
        contractUltimatum: { ...p.contractUltimatum, status: 'EXPIRED' },
      };
      logbook.unshift({
        id: `log-cult-exp-${Date.now()}-${pid}`,
        date: state.currentDate,
        season,
        category: 'TRANSFER',
        title: `Ultimatum abgelaufen: ${p.firstName} ${p.lastName}`,
        description: `${p.lastName} zieht die Verlängerungsbereitschaft zurück und lässt sich auf die Transferliste setzen.`,
        clubId,
      });
      changed = true;
    }
  }

  return changed ? { ...state, players, logbook } : state;
}

export function calculatePlayerSeverance(player: GameState['players'][string], seasonStartYear: number): number {
  const remYears = Math.max(1, player.contractUntil - seasonStartYear);
  return Math.round((remYears * player.salary * 0.45) / 500) * 500;
}

export function calculateDetailedPlayerSeverance(
  state: GameState,
  playerId: string
): SeveranceBreakdown | null {
  const clubId = state.manager.currentClubId;
  if (!clubId) return null;
  const club = state.clubs[clubId];
  const player = state.players[playerId];
  if (!club || !player || player.clubId !== clubId) return null;

  const remainingYears = Math.max(1, player.contractUntil - state.seasonStartYear);
  const baseFactor = 0.45;
  let clauseAdjustmentFactor = 0;
  const notes: string[] = [];

  if (player.guaranteedStarter || player.promisedRole === 'Schlüsselspieler') {
    clauseAdjustmentFactor += 0.08;
    notes.push('Stammplatz-/Schlüsselspieler-Klausel (+8%)');
  }
  if (player.transferListed) {
    clauseAdjustmentFactor -= 0.08;
    notes.push('Bereits wechselwillig / Transferliste (-8%)');
  }
  if (player.contractFrozen) {
    clauseAdjustmentFactor -= 0.15;
    notes.push('Eingefrorener Vertrag (-15%)');
  }

  const baseSeverance = Math.round((remainingYears * player.salary * baseFactor) / 500) * 500;
  const clauseAdjustmentEuro = Math.round((remainingYears * player.salary * clauseAdjustmentFactor) / 500) * 500;
  const subtotal = Math.max(5000, baseSeverance + clauseAdjustmentEuro);
  const adminFeeEuro = Math.round((subtotal * 0.02) / 100) * 100;
  const totalSeverance = subtotal + adminFeeEuro;
  const annualSalarySaved = Math.round(player.salary * (player.contractFrozen ? 0.4 : 1));
  const netFirstYearEffect = annualSalarySaved - totalSeverance;
  const budgetBefore = club.transferBudget;
  const budgetAfter = budgetBefore - totalSeverance;

  let canTerminate = true;
  let blockerReason: string | undefined;
  if (club.rosterIds.length <= 14) {
    canTerminate = false;
    blockerReason = 'Kader würde unter die Mindestgröße von 14 Spielern fallen.';
  } else if (budgetBefore < totalSeverance) {
    canTerminate = false;
    blockerReason = `Transferbudget reicht nicht aus (${totalSeverance.toLocaleString('de-DE')} € benötigt).`;
  }

  return {
    targetType: 'PLAYER',
    targetId: player.id,
    name: `${player.firstName} ${player.lastName}`,
    roleLabel: `${player.primaryPosition} • ${player.promisedRole ?? 'Kaderspieler'}`,
    annualSalary: player.salary,
    remainingYears,
    baseFactor,
    clauseAdjustmentFactor,
    clauseNote: notes.length > 0 ? notes.join(' • ') : 'Standard-Auflösung ohne Sonderzuschlag',
    baseSeverance,
    clauseAdjustmentEuro,
    adminFeeEuro,
    totalSeverance,
    annualSalarySaved,
    netFirstYearEffect,
    budgetBefore,
    budgetAfter,
    canTerminate,
    blockerReason,
  };
}

export function terminatePlayerWithSeverance(
  state: GameState,
  playerId: string
): { state: GameState; error?: string; severance?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const player = state.players[playerId];
  if (!player || player.clubId !== clubId) return { state, error: 'Spieler nicht im eigenen Kader.' };
  if (club.rosterIds.length <= 14) {
    return { state, error: 'Kader würde unter 14 Spieler fallen.' };
  }
  const detailed = calculateDetailedPlayerSeverance(state, playerId);
  const severance = detailed?.totalSeverance ?? calculatePlayerSeverance(player, state.seasonStartYear);
  if (club.transferBudget < severance) {
    return { state, error: `Abfindung beträgt ${severance.toLocaleString('de-DE')} € – Budget reicht nicht.` };
  }
  const updatedClub = {
    ...club,
    rosterIds: club.rosterIds.filter((id) => id !== playerId),
    transferBudget: club.transferBudget - severance,
  };
  const updatedPlayer = {
    ...player,
    clubId: null,
    transferListed: true,
    loanListed: false,
    guaranteedStarter: false,
    acclimationWeeksRemaining: 0,
  };
  const players = { ...state.players, [playerId]: updatedPlayer };
  updatedClub.tactics = autoPickLineup(updatedClub, players, updatedClub.tactics.formation);

  const season = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  return {
    severance,
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: updatedClub },
      players,
      reserveTeam: {
        ...state.reserveTeam,
        playerIds: state.reserveTeam.playerIds.filter((id) => id !== playerId),
      },
      logbook: [
        {
          id: `log-pl-term-${Date.now()}`,
          date: state.currentDate,
          season,
          category: 'TRANSFER',
          title: `Vertrag aufgelöst: ${player.firstName} ${player.lastName}`,
          description: `${player.lastName} ist ablösefrei. Abfindung an den Spieler: ${severance.toLocaleString('de-DE')} €.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

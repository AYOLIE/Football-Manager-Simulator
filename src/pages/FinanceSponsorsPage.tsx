import React, { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Landmark,
  Megaphone,
  Scale,
  Shirt,
  ShoppingBag,
  Users,
  Vote,
} from 'lucide-react';
import type { SponsorExitClauseType } from '../types';
import { useGame } from '../store/gameStore';
import {
  SPONSOR_EXIT_CLAUSE_LABELS,
  SPONSOR_TIER_LABELS,
  acceptInvestorOffer,
  buildTieredSeasonObjectives,
  createInitialAttendanceState,
  createInitialGovernanceState,
  createInitialMerchandising,
  createInitialTaxLedger,
  evaluateLicensingAudit,
  evaluateMerchPriceTier,
  getCurrentMerchSeasonality,
  getMaxCoSponsorsForClub,
  launchMerchDropOrCampaign,
  negotiateSponsorOffer,
  setClubTicketPrice,
  setMerchItemPrice,
  signSponsorDeal,
  toggleMerchItem,
  updateJerseyDesign,
  voteInMemberElection,
} from '../engine';
import { formatEuro } from '../components/Shared';
import { JerseyStudioPanel } from '../components/JerseyStudioPanel';

export const FinanceSponsorsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'sponsoren' | 'merch' | 'lizenz' | 'investoren'>('sponsoren');
  const [negOfferId, setNegOfferId] = useState<string | null>(null);
  const [negAmount, setNegAmount] = useState(50000);
  const [negDuration, setNegDuration] = useState<1 | 2 | 3>(2);
  const [negExitClause, setNegExitClause] = useState<SponsorExitClauseType>('ABSTIEG_SOFORT_ENDE');

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const league = gameState.leagues[club.leagueId];
  const fin = gameState.finances;
  const sp = gameState.sponsors;
  const merch = gameState.merchandising ?? createInitialMerchandising(club);
  const att = gameState.attendance ?? createInitialAttendanceState(club);
  const tax = fin.taxLedger ?? createInitialTaxLedger(club);
  const audit = fin.licensingAudit ?? evaluateLicensingAudit(gameState);
  const gov = gameState.governance ?? createInitialGovernanceState(club);
  const seasonality = getCurrentMerchSeasonality(gameState.currentDate, gameState.currentMatchday);
  const objectives =
    gameState.board.tieredObjectives ??
    buildTieredSeasonObjectives(club, league, gameState.seasonStartYear, gameState.board.seasonObjective);

  const wageBill = club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.salary ?? 0), 0);
  const mainSponsor = sp.mainSponsor ?? sp.shirt;
  const coSponsors = sp.coSponsors ?? [sp.stadium, sp.kit].filter((x): x is NonNullable<typeof x> => Boolean(x));
  const maxCo = sp.maxCoSponsors ?? getMaxCoSponsorsForClub(club);
  const annualSponsors =
    (mainSponsor?.annualAmount ?? 0) + coSponsors.reduce((s, c) => s + c.annualAmount, 0);
  const totalTaxesPaid =
    tax.paidCorporateTaxSeason + tax.paidTicketLeviesSeason + tax.paidSolidarityLeviesSeason;

  const openNegotiation = (offerId: string) => {
    const off = sp.availableOffers.find((o) => o.id === offerId);
    if (!off) return;
    setNegOfferId(off.id);
    setNegAmount(off.annualAmount);
    setNegDuration((off.durationYears ?? 2) as 1 | 2 | 3);
    setNegExitClause(off.exitClause ?? 'ABSTIEG_SOFORT_ENDE');
  };

  const objStatusClass = (s: string) =>
    s === 'ERREICHT' || s === 'AUF_KURS'
      ? 'text-emerald-400 border-emerald-900 bg-emerald-950/30'
      : s === 'WACKELT'
        ? 'text-amber-300 border-amber-900 bg-amber-950/30'
        : 'text-rose-400 border-rose-900 bg-rose-950/30';

  const objStatusLabel = (s: string) =>
    s === 'ERREICHT'
      ? 'Erreicht'
      : s === 'VERFEHLT'
        ? 'Verfehlt'
        : s === 'AUF_KURS'
          ? 'Auf Kurs'
          : s === 'WACKELT'
            ? 'Wackelt'
            : 'Gefährdet';

  const ticketUpperBound = gov.ticketPriceCap ?? 75;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-zinc-400" /> Finanzen, Sponsoren & Verein
          </h2>
          <p className="text-xs text-zinc-500">
            Sponsoren-Verhandlung, Merch & Trikot-Studio, Lizenzierungs-Audit, Steuern, Saisonziele & Mitgliederversammlung.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {([
            ['sponsoren', 'Sponsoren'],
            ['merch', 'Merch & Trikot'],
            ['lizenz', 'Lizenz & Verein'],
            ['investoren', 'Investoren'],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setSubTab(k)}
              className={`px-3 py-1.5 rounded-sm border font-medium ${subTab === k ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800 hover:text-zinc-200'}`}
            >
              {lbl}
              {k === 'lizenz' && gov.activeElection && (
                <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-amber-400 align-middle" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4">
          <div className="text-zinc-500">Transferbudget</div>
          <div className={`text-lg font-semibold mt-1 ${club.transferBudget < 0 ? 'text-rose-400' : 'text-zinc-100'}`}>
            {formatEuro(club.transferBudget)}
          </div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4">
          <div className="text-zinc-500">Spieler-Gehälter / Rahmen</div>
          <div className="text-sm font-semibold text-zinc-100 mt-1">
            {formatEuro(wageBill)} / {formatEuro(club.salaryBudgetYearly)}
          </div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4">
          <div className="text-zinc-500">Sponsoring / Jahr</div>
          <div className="text-lg font-semibold text-emerald-400 mt-1">{formatEuro(annualSponsors)}</div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4">
          <div className="text-zinc-500">Lizenz / Schulden</div>
          <div className={`text-sm font-semibold mt-1 ${audit.status === 'GEFAEHRDET' ? 'text-rose-400' : audit.status === 'AUFLAGEN' ? 'text-amber-300' : 'text-emerald-400'}`}>
            {audit.status === 'LIZENZ_SICHER' ? 'Sicher' : audit.status === 'AUFLAGEN' ? 'Auflagen' : 'Gefährdet'} ({formatEuro(fin.debt)})
          </div>
        </div>
      </div>

      {(fin.transferBanUntilMatchday >= gameState.currentMatchday || fin.pointsDeductedThisSeason > 0) && (
        <div className="rounded bg-rose-950/40 border border-rose-800 p-4 text-xs text-rose-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <div>
            {fin.transferBanUntilMatchday >= gameState.currentMatchday && (
              <span>Aktive Transfersperre bis Spieltag {fin.transferBanUntilMatchday}. </span>
            )}
            {fin.pointsDeductedThisSeason > 0 && (
              <span>Verbandssanktion: -{fin.pointsDeductedThisSeason} Punkte in dieser Saison.</span>
            )}
          </div>
        </div>
      )}

      {subTab === 'sponsoren' && (
        <section className="space-y-4">
          <div className="bg-[#12151a] border border-amber-800/60 rounded p-4 space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
              <Shirt className="w-3.5 h-3.5" /> Hauptsponsor (Trikotbrust)
            </div>
            {mainSponsor ? (
              <>
                <div className="text-base font-semibold text-zinc-100 flex items-center gap-2 flex-wrap">
                  <span>{mainSponsor.name}</span>
                  <span className="text-[10px] font-normal px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-700 text-zinc-300">
                    {SPONSOR_TIER_LABELS[mainSponsor.brandTier ?? 'REGIONAL']}
                  </span>
                  <span className="text-xs font-normal text-zinc-400">({mainSponsor.industry ?? 'Partner'})</span>
                </div>
                <div className="text-zinc-300">
                  {formatEuro(mainSponsor.annualAmount)} / Jahr • Laufzeit {mainSponsor.durationYears ?? 2} J. (bis {mainSponsor.contractUntilSeason})
                </div>
                <div className="text-[11px] text-zinc-500">
                  Klauseln: Titel +{formatEuro(mainSponsor.titleBonus)}
                  {mainSponsor.promotionBonus ? ` • Aufstieg +${formatEuro(mainSponsor.promotionBonus)}` : ''}
                  {mainSponsor.europeBonus ? ` • Europapokal +${formatEuro(mainSponsor.europeBonus)}` : ''}
                  {mainSponsor.exitClause ? ` • ${SPONSOR_EXIT_CLAUSE_LABELS[mainSponsor.exitClause]}` : ''}
                </div>
              </>
            ) : (
              <div className="text-zinc-500">Aktuell kein Hauptsponsor aktiv. Bitte unten einen neuen Vertrag verhandeln.</div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-200">
              Co- & Mini-Sponsoren ({coSponsors.length} / {maxCo} Plätze belegt)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {coSponsors.map((deal) => (
                <div key={deal.id} className="bg-[#12151a] border border-zinc-800 rounded p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-zinc-100">{deal.name}</div>
                    <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-[#0b0d10] border border-zinc-800 text-zinc-400">
                      {SPONSOR_TIER_LABELS[deal.brandTier ?? 'REGIONAL']}
                    </span>
                  </div>
                  <div className="text-[10px] text-zinc-500">{deal.industry ?? deal.category} • bis {deal.contractUntilSeason}</div>
                  <div className="text-emerald-400 font-medium">{formatEuro(deal.annualAmount)} / J.</div>
                  <div className="text-[10px] text-zinc-500">
                    {deal.exitClause ? SPONSOR_EXIT_CLAUSE_LABELS[deal.exitClause] : 'Standardkondition'}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-zinc-300">Offene Sponsoren-Angebote & Verhandlung</h3>
              <span className="text-[11px] text-zinc-500">
                Aktuelle Vereins-Reputation: <strong className="text-zinc-300">{club.reputation}</strong> (National ab 55 • International ab 75)
              </span>
            </div>
            {sp.availableOffers.length === 0 ? (
              <div className="bg-[#12151a] border border-zinc-800 rounded p-4 text-xs text-zinc-500">
                Aktuell keine weiteren Angebote auf dem Tisch.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sp.availableOffers.map((offer) => {
                  const isNeg = negOfferId === offer.id;
                  const base = offer.baseAskAmount ?? offer.annualAmount;
                  return (
                    <div key={offer.id} className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-zinc-100 flex items-center gap-1.5 flex-wrap">
                            <span>{offer.name}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-700 text-zinc-300">
                              {offer.tierType === 'HAUPTSPONSOR' || offer.category === 'TRIKOT' ? 'HAUPTSPONSOR' : 'CO-SPONSOR'}
                            </span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-[#0b0d10] border border-zinc-800 text-zinc-400">
                              {SPONSOR_TIER_LABELS[offer.brandTier ?? 'REGIONAL']}
                            </span>
                          </div>
                          <div className="text-zinc-400">
                            {formatEuro(offer.annualAmount)} / J. • {offer.durationYears ?? 2} J. • bis {offer.contractUntilSeason}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            Klausel: {SPONSOR_EXIT_CLAUSE_LABELS[offer.exitClause ?? 'KEINE']} • Geduld: {offer.negotiationPatience ?? 3}/3
                          </div>
                          {offer.lastCounterNote && (
                            <div className="text-[10px] text-amber-300 pt-0.5">{offer.lastCounterNote}</div>
                          )}
                        </div>
                        <div className="flex flex-col gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              const res = signSponsorDeal(gameState, offer.id);
                              if (res.error) return showToast(res.error, 'error');
                              updateState(() => res.state, false);
                              if (isNeg) setNegOfferId(null);
                              showToast(`Sponsoren-Deal mit ${offer.name} abgeschlossen.`, 'success');
                            }}
                            className="px-3 py-1.5 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white font-medium"
                          >
                            Unterschreiben
                          </button>
                          <button
                            onClick={() => (isNeg ? setNegOfferId(null) : openNegotiation(offer.id))}
                            className="px-3 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200"
                          >
                            {isNeg ? 'Schließen' : 'Verhandeln'}
                          </button>
                        </div>
                      </div>

                      {isNeg && (
                        <div className="border-t border-zinc-800 pt-3 space-y-2.5">
                          <div>
                            <div className="flex justify-between text-[11px] mb-1">
                              <span className="text-zinc-400">Geforderter Jahresbetrag</span>
                              <strong className="text-zinc-100 font-mono">{formatEuro(negAmount)}</strong>
                            </div>
                            <input
                              type="range"
                              min={Math.max(10000, Math.round((base * 0.85) / 5000) * 5000)}
                              max={Math.round((base * 1.45) / 5000) * 5000}
                              step={5000}
                              value={negAmount}
                              onChange={(e) => setNegAmount(Number(e.target.value))}
                              className="w-full accent-emerald-500"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-zinc-500 mb-1">Laufzeit</label>
                              <select
                                value={negDuration}
                                onChange={(e) => setNegDuration(Number(e.target.value) as 1 | 2 | 3)}
                                className="w-full px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                              >
                                <option value={1}>1 Jahr</option>
                                <option value={2}>2 Jahre</option>
                                <option value={3}>3 Jahre</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-zinc-500 mb-1">Ausstiegsklausel</label>
                              <select
                                value={negExitClause}
                                onChange={(e) => setNegExitClause(e.target.value as SponsorExitClauseType)}
                                className="w-full px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                              >
                                {(Object.keys(SPONSOR_EXIT_CLAUSE_LABELS) as SponsorExitClauseType[]).map((cl) => (
                                  <option key={cl} value={cl}>
                                    {SPONSOR_EXIT_CLAUSE_LABELS[cl]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="flex justify-end">
                            <button
                              onClick={() => {
                                const res = negotiateSponsorOffer(gameState, offer.id, {
                                  desiredAnnualAmount: negAmount,
                                  durationYears: negDuration,
                                  exitClause: negExitClause,
                                });
                                updateState(() => res.state, false);
                                if (res.outcome !== 'COUNTER') setNegOfferId(null);
                                showToast(
                                  res.message,
                                  res.outcome === 'ACCEPTED'
                                    ? 'success'
                                    : res.outcome === 'WALKOUT'
                                      ? 'error'
                                      : 'info'
                                );
                              }}
                              className="px-3 py-1.5 rounded-sm bg-zinc-200 hover:bg-white text-zinc-950 font-semibold"
                            >
                              Gegenangebot senden
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {subTab === 'merch' && (
        <section className="space-y-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap gap-6">
              <div>
                <div className="text-zinc-500">Marken-Bekanntheit</div>
                <div className="text-lg font-semibold text-zinc-100">{merch.brandAwareness}/100</div>
              </div>
              <div>
                <div className="text-zinc-500">Saison-Umsatz (Deckungsbeitrag)</div>
                <div className="text-lg font-semibold text-emerald-400">{formatEuro(merch.totalRevenueSeason)}</div>
              </div>
              <div>
                <div className="text-zinc-500">Letzte Woche</div>
                <div className="text-lg font-semibold text-zinc-100">{formatEuro(merch.lastWeeklyRevenue)}</div>
              </div>
              <div>
                <div className="text-zinc-500">Saisonale Nachfrage</div>
                <div className="text-sm font-semibold text-zinc-200 mt-0.5">{seasonality.label}</div>
                <div className="text-[10px] text-zinc-500">Faktor ×{seasonality.demandMultiplier.toFixed(2)}</div>
              </div>
            </div>
            <button
              onClick={() => {
                const res = launchMerchDropOrCampaign(gameState);
                if (res.error) return showToast(res.error, 'error');
                updateState(() => res.state, false);
                showToast('Marketing-Kampagne gestartet (+6 Bekanntheit, höherer Absatz).', 'success');
              }}
              className="px-3.5 py-2 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center gap-1.5"
            >
              <Megaphone className="w-3.5 h-3.5" /> Marketing-Kampagne starten
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {merch.items.map((item) => {
              const priceEval = evaluateMerchPriceTier(item.price, item.referencePrice);
              const priceCls =
                priceEval.tier === 'Fair'
                  ? 'text-emerald-400'
                  : priceEval.tier === 'Teuer'
                    ? 'text-amber-300'
                    : 'text-rose-400';
              const favored = seasonality.favoredItemIds.includes(item.id);
              const cd = (item.dropCooldownUntilMatchday ?? 0) > gameState.currentMatchday;
              return (
                <div key={item.id} className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-semibold text-zinc-100 flex items-center gap-1.5 flex-wrap">
                      <ShoppingBag className="w-3.5 h-3.5 text-zinc-400" /> {item.name}
                      {item.isDrop && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-700 text-zinc-300">
                          DROP
                        </span>
                      )}
                      {favored && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-emerald-950/50 border border-emerald-900 text-emerald-300">
                          Saison-Favorit
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => updateState((prev) => toggleMerchItem(prev, item.id), false)}
                      className={`px-2.5 py-0.5 rounded-sm border text-[10px] font-medium ${item.active ? 'bg-emerald-950 border-emerald-800 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-500'}`}
                    >
                      {item.active ? 'Aktiv' : 'Inaktiv'}
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-zinc-400">
                        Preis: <strong className="text-zinc-100">{item.price} €</strong> (Ref {item.referencePrice} €)
                      </span>
                      <span className={`font-medium ${priceCls}`}>
                        {priceEval.detailLabel}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={item.minPrice}
                      max={item.maxPrice}
                      value={item.price}
                      onChange={(e) => updateState((prev) => setMerchItemPrice(prev, item.id, Number(e.target.value)), false)}
                      className="w-full accent-emerald-500"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>
                      Verkauft: {item.unitsSoldSeason.toLocaleString('de-DE')} Stk • {formatEuro(item.revenueSeason)}
                    </span>
                    {item.isDrop && (
                      <button
                        disabled={cd}
                        onClick={() => {
                          const res = launchMerchDropOrCampaign(gameState, item.id);
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(`Sonder-Drop verkauft (+${formatEuro(res.revenue ?? 0)} Erlös)!`, 'success');
                        }}
                        className="px-2.5 py-1 rounded-sm bg-zinc-800 hover:bg-emerald-700 disabled:opacity-40 text-zinc-100 font-medium"
                      >
                        {cd ? `CD bis ST ${item.dropCooldownUntilMatchday}` : 'Drop launchen'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-semibold text-zinc-200">Ø Ticketpreis:</span>
              <strong className="font-mono text-zinc-100">{att.ticketPrice} €</strong>
              <input
                type="range"
                min={6}
                max={ticketUpperBound}
                value={Math.min(att.ticketPrice, ticketUpperBound)}
                onChange={(e) => updateState((prev) => setClubTicketPrice(prev, Number(e.target.value)), false)}
                className="w-40 accent-emerald-500"
              />
              {gov.ticketPriceCap !== null && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-700 text-zinc-300">
                  Satzungs-Deckel: max. {gov.ticketPriceCap} €
                </span>
              )}
              <span className="text-[11px] text-zinc-500">
                {att.ticketPrice > 40 ? 'Überzogen' : att.ticketPrice > 28 ? 'Teuer' : 'Fair'}
              </span>
            </div>
            <div className="text-[11px] text-zinc-400">
              Ticket-Erlös Saison (netto): <strong className="text-emerald-400">{formatEuro(att.totalTicketRevenueSeason)}</strong>
            </div>
          </div>

          <JerseyStudioPanel
            club={club}
            sponsorName={mainSponsor?.name ?? ''}
            design={gameState.jerseyDesign}
            onChange={(patch) => updateState((prev) => updateJerseyDesign(prev, patch), false)}
            onNotify={(msg, type) => showToast(msg, type ?? 'info')}
          />
        </section>
      )}

      {subTab === 'lizenz' && (
        <section className="space-y-4 text-xs">
          {/* Lizenzierungs-Check & Steuern */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-zinc-400" /> Finanz-Audit & Lizenzierung
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-sm border text-[10px] font-semibold ${
                    audit.status === 'LIZENZ_SICHER'
                      ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300'
                      : audit.status === 'AUFLAGEN'
                        ? 'border-amber-800 bg-amber-950/40 text-amber-200'
                        : 'border-rose-800 bg-rose-950/40 text-rose-200'
                  }`}
                >
                  {audit.status === 'LIZENZ_SICHER'
                    ? 'Lizenz sicher'
                    : audit.status === 'AUFLAGEN'
                      ? 'Lizenz mit Auflagen'
                      : 'Lizenz gefährdet'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2.5">
                  <div className="text-[10px] text-zinc-500">Liquiditätspuffer</div>
                  <div className={`font-mono font-semibold mt-0.5 ${audit.liquidityBuffer < 0 ? 'text-rose-400' : 'text-zinc-100'}`}>
                    {formatEuro(audit.liquidityBuffer)}
                  </div>
                </div>
                <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2.5">
                  <div className="text-[10px] text-zinc-500">Gehaltsquote (Lohn / Erlös)</div>
                  <div className={`font-mono font-semibold mt-0.5 ${audit.wageToRevenueRatio > 1.15 ? 'text-rose-400' : audit.wageToRevenueRatio > 0.88 ? 'text-amber-300' : 'text-emerald-400'}`}>
                    {Math.round(audit.wageToRevenueRatio * 100)}%
                  </div>
                </div>
                <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2.5">
                  <div className="text-[10px] text-zinc-500">Gesch. Jahreserlös</div>
                  <div className="font-mono text-zinc-200 mt-0.5">{formatEuro(audit.estimatedAnnualRevenue)}</div>
                </div>
                <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2.5">
                  <div className="text-[10px] text-zinc-500">Schulden-Obergrenze</div>
                  <div className="font-mono text-zinc-200 mt-0.5">{formatEuro(audit.debtCeiling)}</div>
                </div>
              </div>
              <div className="space-y-1">
                {audit.conditions.map((cond, idx) => (
                  <div key={idx} className="text-[11px] text-zinc-300 flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                    <span>{cond}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <h3 className="text-sm font-semibold text-zinc-100">Steuer- & Abgaben-Bilanz</h3>
                <span className="text-[11px] font-mono text-zinc-400">
                  Saison: {formatEuro(totalTaxesPaid)}
                </span>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between bg-[#0b0d10] border border-zinc-800 rounded-sm px-3 py-2">
                  <span className="text-zinc-400">Ertragssteuer auf Überschuss ({Math.round(tax.corporateTaxRate * 100)}%)</span>
                  <span className="font-mono text-zinc-100">{formatEuro(tax.paidCorporateTaxSeason)}</span>
                </div>
                <div className="flex justify-between bg-[#0b0d10] border border-zinc-800 rounded-sm px-3 py-2">
                  <span className="text-zinc-400">Verbands-Ticketabgabe ({Math.round(tax.associationTicketLevyRate * 100)}%)</span>
                  <span className="font-mono text-zinc-100">{formatEuro(tax.paidTicketLeviesSeason)}</span>
                </div>
                <div className="flex justify-between bg-[#0b0d10] border border-zinc-800 rounded-sm px-3 py-2">
                  <span className="text-zinc-400">Solidaritätsabgabe Transfers ({(tax.solidarityTransferRate * 100).toFixed(1)}%)</span>
                  <span className="font-mono text-zinc-100">{formatEuro(tax.paidSolidarityLeviesSeason)}</span>
                </div>
                <div className="text-[11px] text-zinc-500 pt-1">
                  Steuern auf den laufenden Spielbetrieb fallen nur in Wochen mit positivem Betriebsüberschuss an. Letzte Woche: <strong className="text-zinc-300">{formatEuro(tax.lastWeeklyTaxAndLevy)}</strong>.
                </div>
              </div>
            </div>
          </div>

          {/* Gestufte Saison-Ziele */}
          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">
              Saison-Ziele ({objectives.season}) — Pflicht / Wunsch / Bonus
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[objectives.pflicht, objectives.wunsch, objectives.bonus].map((obj) => (
                <div key={obj.tier} className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                      {obj.tier === 'PFLICHT' ? 'Pflichtziel' : obj.tier === 'WUNSCH' ? 'Wunschziel' : 'Bonusziel'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded-sm border text-[10px] ${objStatusClass(obj.status)}`}>
                      {objStatusLabel(obj.status)}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-zinc-100">{obj.label}</div>
                  <div className="text-[10px] text-zinc-500">
                    Prämie: +{formatEuro(obj.rewardBudget)} • +{obj.rewardConfidence} Vertrauen • +{obj.rewardReputation} Rep
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ultras, Fanclubs & Mitgliederversammlung */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-zinc-400" /> Fanbasis & Gruppen
                </h3>
                <span className="text-[10px] text-zinc-500">
                  Gesamt: {(att.totalFans ?? 0).toLocaleString('de-DE')} • Ø Stadion: {att.avgAttendance.toLocaleString('de-DE')}
                </span>
              </div>

              {gov.ultrasBoycottActive && (
                <div className="bg-rose-950/40 border border-rose-800 rounded-sm p-2.5 text-[11px] text-rose-200">
                  Stimmungsboykott der aktiven Ultras aktiv – geringere Stadionauslastung bei Heimspielen.
                </div>
              )}

              <div className="space-y-2.5">
                {gov.factions.map((f) => (
                  <div key={f.id} className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2.5 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-200">{f.name}</span>
                      <span className={`font-mono text-[11px] ${f.mood < 35 ? 'text-rose-400' : f.mood >= 72 ? 'text-emerald-400' : 'text-zinc-300'}`}>
                        {f.mood}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-900 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${f.mood < 35 ? 'bg-rose-600' : f.mood >= 72 ? 'bg-emerald-600' : 'bg-zinc-400'}`}
                        style={{ width: `${f.mood}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-zinc-500">{f.statusNote}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1 text-[10px]">
                <span className={`px-2 py-0.5 rounded-sm border ${gov.strict50Plus1Enforced ? 'border-emerald-800 text-emerald-300 bg-emerald-950/30' : 'border-zinc-800 text-zinc-500 bg-[#0b0d10]'}`}>
                  50+1-Schutz: {gov.strict50Plus1Enforced ? 'Aktiv' : 'Standard'}
                </span>
                <span className={`px-2 py-0.5 rounded-sm border ${gov.ticketPriceCap !== null ? 'border-emerald-800 text-emerald-300 bg-emerald-950/30' : 'border-zinc-800 text-zinc-500 bg-[#0b0d10]'}`}>
                  Ticket-Deckel: {gov.ticketPriceCap !== null ? `max. ${gov.ticketPriceCap} €` : 'Keiner'}
                </span>
                <span className={`px-2 py-0.5 rounded-sm border ${gov.youthPromotionPledge ? 'border-emerald-800 text-emerald-300 bg-emerald-950/30' : 'border-zinc-800 text-zinc-500 bg-[#0b0d10]'}`}>
                  Jugend-Quote: {gov.youthPromotionPledge ? 'Beschlossen' : 'Frei'}
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
              <div className="border-b border-zinc-800 pb-2">
                <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Vote className="w-4 h-4 text-zinc-400" /> Satzungs- & Mitglieder-Wahlen
                </h3>
              </div>

              {gov.activeElection ? (
                <div className="bg-[#0b0d10] border border-amber-800/70 rounded-sm p-3.5 space-y-3">
                  <div>
                    <div className="text-[10px] text-amber-300 uppercase">Offener Antrag ({gov.activeElection.season})</div>
                    <div className="text-sm font-semibold text-zinc-100 mt-0.5">{gov.activeElection.title}</div>
                    <p className="text-[11px] text-zinc-400 mt-1">{gov.activeElection.description}</p>
                  </div>
                  <div className="space-y-1.5">
                    {gov.activeElection.options.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => {
                          const res = voteInMemberElection(gameState, opt.id);
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(res.outcomeHeadline ?? 'Abstimmung abgeschlossen.', 'info');
                        }}
                        className="w-full text-left p-2.5 rounded-sm border border-zinc-700 bg-[#12151a] hover:bg-zinc-800 space-y-0.5"
                      >
                        <div className="font-semibold text-zinc-100">{opt.label}</div>
                        <div className="text-[10px] text-zinc-400">{opt.description}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-3.5 text-[11px] text-zinc-500">
                  Aktuell steht keine Abstimmung an. Die nächste ordentliche Mitgliederversammlung tagt im Laufe der Saison (ab ST 6 / ST 22).
                </div>
              )}

              {gov.electionHistory.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] text-zinc-500 uppercase">Bisherige Beschlüsse</div>
                  {gov.electionHistory.slice(0, 4).map((h) => (
                    <div key={h.id} className="bg-[#0b0d10] border border-zinc-800 rounded-sm px-2.5 py-2 text-[11px]">
                      <div className="font-medium text-zinc-200">{h.title} ({h.season})</div>
                      <div className="text-zinc-500">{h.outcomeHeadline}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {subTab === 'investoren' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-zinc-400" /> Investoren & Mäzene
            </h3>
            {gov.strict50Plus1Enforced && (
              <span className="text-[11px] px-2 py-0.5 rounded-sm border border-amber-800 bg-amber-950/30 text-amber-200">
                50+1-Satzung aktiv: Rendite-Investoren gesperrt
              </span>
            )}
          </div>
          {fin.activeInvestor ? (
            <div className="bg-[#12151a] border border-emerald-800/70 rounded p-4 text-xs space-y-1">
              <div className="font-semibold text-emerald-300 text-sm">{fin.activeInvestor.name} ({fin.activeInvestor.kind})</div>
              <div className="text-zinc-300">Einlage: {formatEuro(fin.activeInvestor.investedAmount)} • Einstieg: {fin.activeInvestor.joinedSeason}</div>
              <div className="text-zinc-500">Auflage: {fin.activeInvestor.conditionLabel}</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {fin.availableInvestors.map((inv) => {
                const blockedBy501 = inv.kind === 'Rendite-Investor' && gov.strict50Plus1Enforced;
                return (
                  <div key={inv.id} className="bg-[#12151a] border border-zinc-800 rounded p-4 flex flex-col justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="text-sm font-semibold text-zinc-100">{inv.name}</div>
                      <div className="text-[11px] text-zinc-500">{inv.kind}</div>
                      <div className="text-base font-semibold text-emerald-400 pt-1">+{formatEuro(inv.cashInjection)}</div>
                      <p className="text-zinc-400 leading-snug">{inv.conditionLabel}</p>
                    </div>
                    <button
                      disabled={blockedBy501}
                      onClick={() => {
                        const res = acceptInvestorOffer(gameState, inv.id);
                        if (res.error) return showToast(res.error, 'error');
                        updateState(() => res.state, false);
                        showToast(`Investor ${inv.name} eingestiegen.`, 'success');
                      }}
                      className="w-full py-2 rounded-sm bg-zinc-800 hover:bg-emerald-700 disabled:opacity-40 text-zinc-100 font-medium"
                    >
                      {blockedBy501 ? 'Durch 50+1 gesperrt' : 'Einstieg akzeptieren'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

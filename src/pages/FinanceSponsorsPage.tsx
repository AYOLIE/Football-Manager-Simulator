import React, { useState } from 'react';
import { AlertTriangle, Briefcase, Landmark, Megaphone, Shirt, ShoppingBag, Users } from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  acceptInvestorOffer,
  createInitialAttendanceState,
  createInitialMerchandising,
  getMaxCoSponsorsForClub,
  launchMerchDropOrCampaign,
  setClubTicketPrice,
  setMerchItemPrice,
  signSponsorDeal,
  toggleMerchItem,
} from '../engine';
import { formatEuro } from '../components/Shared';

export const FinanceSponsorsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'sponsoren' | 'merch' | 'fans' | 'investoren'>('sponsoren');

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const fin = gameState.finances;
  const sp = gameState.sponsors;
  const merch = gameState.merchandising ?? createInitialMerchandising(club);
  const att = gameState.attendance ?? createInitialAttendanceState(club);

  const wageBill = club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.salary ?? 0), 0);
  const mainSponsor = sp.mainSponsor ?? sp.shirt;
  const coSponsors = sp.coSponsors ?? [sp.stadium, sp.kit].filter((x): x is NonNullable<typeof x> => Boolean(x));
  const maxCo = sp.maxCoSponsors ?? getMaxCoSponsorsForClub(club);
  const annualSponsors =
    (mainSponsor?.annualAmount ?? 0) + coSponsors.reduce((s, c) => s + c.annualAmount, 0);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-zinc-400" /> Finanzen, Sponsoren & Merchandising
          </h2>
          <p className="text-xs text-zinc-500">
            1 Hauptsponsor + gestaffelte Co-Sponsoren, Merchandising-Drops, Zuschauer/Choreos & Investoren.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {([
            ['sponsoren', 'Sponsoren'],
            ['merch', 'Merch & Marketing'],
            ['fans', 'Zuschauer & Fans'],
            ['investoren', 'Investoren'],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              onClick={() => setSubTab(k)}
              className={`px-3 py-1.5 rounded-lg border font-medium ${subTab === k ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-zinc-500">Transferbudget</div>
          <div className={`text-lg font-semibold mt-1 ${club.transferBudget < 0 ? 'text-rose-400' : 'text-zinc-100'}`}>
            {formatEuro(club.transferBudget)}
          </div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-zinc-500">Spieler-Gehälter / Rahmen</div>
          <div className="text-sm font-semibold text-zinc-100 mt-1">
            {formatEuro(wageBill)} / {formatEuro(club.salaryBudgetYearly)}
          </div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-zinc-500">Sponsoring / Jahr</div>
          <div className="text-lg font-semibold text-emerald-400 mt-1">{formatEuro(annualSponsors)}</div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-zinc-500">Insolvenzrisiko / Schulden</div>
          <div className={`text-sm font-semibold mt-1 ${fin.insolvencyRisk === 'AKUT' ? 'text-rose-400' : fin.insolvencyRisk === 'ERHÖHT' ? 'text-amber-300' : 'text-emerald-400'}`}>
            {fin.insolvencyRisk} ({formatEuro(fin.debt)})
          </div>
        </div>
      </div>

      {(fin.transferBanUntilMatchday >= gameState.currentMatchday || fin.pointsDeductedThisSeason > 0) && (
        <div className="rounded-xl bg-rose-950/40 border border-rose-800 p-4 text-xs text-rose-200 flex items-center gap-2.5">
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
          <div className="bg-[#12151a] border border-amber-800/60 rounded-xl p-4 space-y-1.5 text-xs">
            <div className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
              <Shirt className="w-3.5 h-3.5" /> Hauptsponsor (Trikotbrust)
            </div>
            {mainSponsor ? (
              <>
                <div className="text-base font-semibold text-zinc-100">
                  {mainSponsor.name}{' '}
                  <span className="text-xs font-normal text-zinc-400">({mainSponsor.industry ?? 'Partner'})</span>
                </div>
                <div className="text-zinc-300">
                  {formatEuro(mainSponsor.annualAmount)} / Jahr • Laufzeit {mainSponsor.durationYears ?? 2} J. (bis {mainSponsor.contractUntilSeason})
                </div>
                <div className="text-[11px] text-zinc-500">
                  Klauseln: Titel +{formatEuro(mainSponsor.titleBonus)}
                  {mainSponsor.promotionBonus ? ` • Aufstieg +${formatEuro(mainSponsor.promotionBonus)}` : ''}
                  {mainSponsor.europeBonus ? ` • Europapokal +${formatEuro(mainSponsor.europeBonus)}` : ''}
                  {mainSponsor.relegationPenaltyPercent ? ` • Abstieg -${mainSponsor.relegationPenaltyPercent}%` : ''}
                </div>
              </>
            ) : (
              <div className="text-zinc-500">Aktuell kein Hauptsponsor aktiv.</div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-200">
              Co- & Mini-Sponsoren ({coSponsors.length} / {maxCo} Plätze belegt)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {coSponsors.map((deal) => (
                <div key={deal.id} className="bg-[#12151a] border border-zinc-800 rounded-xl p-3.5 text-xs space-y-1">
                  <div className="font-semibold text-zinc-100">{deal.name}</div>
                  <div className="text-[10px] text-zinc-500">{deal.industry ?? deal.category} • bis {deal.contractUntilSeason}</div>
                  <div className="text-emerald-400 font-medium">{formatEuro(deal.annualAmount)} / J.</div>
                  <div className="text-[10px] text-zinc-500">Titel +{formatEuro(deal.titleBonus)}</div>
                </div>
              ))}
            </div>
          </div>

          {sp.availableOffers.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-zinc-800">
              <h3 className="text-xs font-semibold text-zinc-300">Offene Sponsoren-Angebote</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sp.availableOffers.map((offer) => (
                  <div key={offer.id} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-zinc-100">
                        {offer.name}{' '}
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
                          {offer.tierType === 'HAUPTSPONSOR' || offer.category === 'TRIKOT' ? 'HAUPTSPONSOR' : 'CO-SPONSOR'}
                        </span>
                      </div>
                      <div className="text-zinc-400">
                        {formatEuro(offer.annualAmount)} / J. • {offer.durationYears ?? 2} J. • bis {offer.contractUntilSeason}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        Titel +{formatEuro(offer.titleBonus)}
                        {offer.relegationPenaltyPercent ? ` • Abstieg -${offer.relegationPenaltyPercent}%` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const res = signSponsorDeal(gameState, offer.id);
                        if (res.error) return showToast(res.error, 'error');
                        updateState(() => res.state, false);
                        showToast(`Sponsoren-Deal mit ${offer.name} abgeschlossen.`, 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-medium shrink-0"
                    >
                      Unterschreiben
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {subTab === 'merch' && (
        <section className="space-y-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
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
            </div>
            <button
              onClick={() => {
                const res = launchMerchDropOrCampaign(gameState);
                if (res.error) return showToast(res.error, 'error');
                updateState(() => res.state, false);
                showToast('Marketing-Kampagne gestartet (+6 Bekanntheit, höherer Absatz).', 'success');
              }}
              className="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold flex items-center gap-1.5"
            >
              <Megaphone className="w-3.5 h-3.5" /> Marketing-Kampagne starten
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {merch.items.map((item) => {
              const priceRatio = item.price / Math.max(1, item.referencePrice);
              const priceFeedback =
                priceRatio <= 0.9
                  ? { label: 'Preis günstig', cls: 'text-emerald-400' }
                  : priceRatio <= 1.15
                    ? { label: 'Preis fair', cls: 'text-zinc-400' }
                    : priceRatio <= 1.35
                      ? { label: 'Preis hoch', cls: 'text-amber-300' }
                      : { label: 'Preis zu hoch', cls: 'text-rose-400' };
              const cd = (item.dropCooldownUntilMatchday ?? 0) > gameState.currentMatchday;
              return (
                <div key={item.id} className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-zinc-100 flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-zinc-400" /> {item.name}
                      {item.isDrop && <span className="text-[9px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-700 text-zinc-300">DROP</span>}
                    </div>
                    <button
                      onClick={() => updateState((prev) => toggleMerchItem(prev, item.id), false)}
                      className={`px-2.5 py-0.5 rounded border text-[10px] font-medium ${item.active ? 'bg-emerald-950 border-emerald-800 text-emerald-300' : 'bg-zinc-900 border-zinc-700 text-zinc-500'}`}
                    >
                      {item.active ? 'Aktiv' : 'Inaktiv'}
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-zinc-400">Preis: <strong className="text-zinc-100">{item.price} €</strong> (Ref {item.referencePrice} €)</span>
                      <span className={priceFeedback.cls}>{priceFeedback.label}</span>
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
                    <span>Verkauft: {item.unitsSoldSeason.toLocaleString('de-DE')} Stk • {formatEuro(item.revenueSeason)}</span>
                    {item.isDrop && (
                      <button
                        disabled={cd}
                        onClick={() => {
                          const res = launchMerchDropOrCampaign(gameState, item.id);
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(`Sonder-Drop verkauft (+${formatEuro(res.revenue ?? 0)} Erlös)!`, 'success');
                        }}
                        className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-emerald-700 disabled:opacity-40 text-zinc-100 font-medium"
                      >
                        {cd ? `CD bis ST ${item.dropCooldownUntilMatchday}` : 'Drop launchen'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {subTab === 'fans' && (
        <section className="bg-[#12151a] border border-zinc-800 rounded p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-zinc-400" /> Zuschauer, Fans, Choreos & Ticketpreis
            </h3>
            <span className="px-2 py-0.5 rounded-sm border border-zinc-700 bg-zinc-900 text-[11px] font-semibold text-zinc-200">
              {att.moodMode}
            </span>
          </div>
          <p className="text-zinc-400">{att.lastHeadline}</p>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="rounded bg-[#0b0d10] border border-zinc-800 p-3.5">
              <div className="text-zinc-500">Gesamt-Fans (Fanbasis)</div>
              <div className="text-lg font-semibold text-zinc-100 mt-0.5">
                {(att.totalFans ?? 0).toLocaleString('de-DE')}
              </div>
              <div className={`text-[10px] mt-0.5 font-mono ${(att.lastFanDelta ?? 0) > 0 ? 'text-emerald-400' : (att.lastFanDelta ?? 0) < 0 ? 'text-rose-400' : 'text-zinc-500'}`}>
                Letzte Veränderung: {(att.lastFanDelta ?? 0) > 0 ? `+${(att.lastFanDelta ?? 0).toLocaleString('de-DE')}` : (att.lastFanDelta ?? 0).toLocaleString('de-DE')}
              </div>
            </div>
            <div className="rounded bg-[#0b0d10] border border-zinc-800 p-3.5">
              <div className="text-zinc-500">Zuschauerschnitt</div>
              <div className="text-lg font-semibold text-zinc-100 mt-0.5">
                {att.avgAttendance.toLocaleString('de-DE')} / {club.stadiumCapacity.toLocaleString('de-DE')}
              </div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Fan-Stimmung: {club.fanApproval}%</div>
            </div>
            <div className="rounded bg-[#0b0d10] border border-zinc-800 p-3.5">
              <div className="text-zinc-500">Ticket-Einnahmen Saison</div>
              <div className="text-lg font-semibold text-emerald-400 mt-0.5">{formatEuro(att.totalTicketRevenueSeason)}</div>
            </div>
            <div className="rounded bg-[#0b0d10] border border-zinc-800 p-3.5">
              <div className="flex justify-between text-zinc-400 mb-1">
                <span>Ø Ticketpreis</span>
                <strong className="text-zinc-100">{att.ticketPrice} €</strong>
              </div>
              <input
                type="range"
                min={6}
                max={75}
                value={att.ticketPrice}
                onChange={(e) => updateState((prev) => setClubTicketPrice(prev, Number(e.target.value)), false)}
                className="w-full accent-emerald-500"
              />
              <div className="text-[10px] text-zinc-500 mt-1">
                {att.ticketPrice > 40 ? 'Preis zu hoch' : att.ticketPrice > 28 ? 'Preis hoch' : att.ticketPrice >= 15 ? 'Preis fair' : 'Preis günstig'}
              </div>
            </div>
          </div>
        </section>
      )}

      {subTab === 'investoren' && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Briefcase className="w-4 h-4 text-zinc-400" /> Investoren & Mäzene
          </h3>
          {fin.activeInvestor ? (
            <div className="bg-[#12151a] border border-emerald-800/70 rounded-xl p-4 text-xs space-y-1">
              <div className="font-semibold text-emerald-300 text-sm">{fin.activeInvestor.name} ({fin.activeInvestor.kind})</div>
              <div className="text-zinc-300">Einlage: {formatEuro(fin.activeInvestor.investedAmount)} • Einstieg: {fin.activeInvestor.joinedSeason}</div>
              <div className="text-zinc-500">Auflage: {fin.activeInvestor.conditionLabel}</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {fin.availableInvestors.map((inv) => (
                <div key={inv.id} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 flex flex-col justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-zinc-100">{inv.name}</div>
                    <div className="text-[11px] text-zinc-500">{inv.kind}</div>
                    <div className="text-base font-semibold text-emerald-400 pt-1">+{formatEuro(inv.cashInjection)}</div>
                    <p className="text-zinc-400 leading-snug">{inv.conditionLabel}</p>
                  </div>
                  <button
                    onClick={() => {
                      const res = acceptInvestorOffer(gameState, inv.id);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`Investor ${inv.name} eingestiegen.`, 'success');
                    }}
                    className="w-full py-2 rounded-lg bg-zinc-800 hover:bg-emerald-700 text-zinc-100 font-medium"
                  >
                    Einstieg akzeptieren
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

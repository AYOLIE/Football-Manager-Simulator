import React from 'react';
import { AlertTriangle, Briefcase, Landmark, Shirt } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { acceptInvestorOffer, signSponsorDeal } from '../engine';
import { formatEuro } from '../components/Shared';

export const FinanceSponsorsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const fin = gameState.finances;
  const sp = gameState.sponsors;
  const wageBill = club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.salary ?? 0), 0);
  const annualSponsors =
    (sp.shirt?.annualAmount ?? 0) + (sp.stadium?.annualAmount ?? 0) + (sp.kit?.annualAmount ?? 0);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
          <Landmark className="w-4 h-4 text-zinc-400" /> Finanzen, Investoren & Sponsoren
        </h2>
        <p className="text-xs text-zinc-500">
          Schulden-Überwachung, Mäzene mit Auflagen sowie Trikot-, Ausrüster- und Namensrechts-Vermarktung.
        </p>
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
          <div className="text-zinc-500">Gehälter / Rahmen</div>
          <div className="text-sm font-semibold text-zinc-100 mt-1">
            {formatEuro(wageBill)} / {formatEuro(club.salaryBudgetYearly)}
          </div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-zinc-500">Verbindlichkeiten</div>
          <div className="text-lg font-semibold text-zinc-100 mt-1">{formatEuro(fin.debt)}</div>
        </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-zinc-500">Insolvenzrisiko</div>
          <div className={`text-lg font-semibold mt-1 ${fin.insolvencyRisk === 'AKUT' ? 'text-rose-400' : fin.insolvencyRisk === 'ERHÖHT' ? 'text-amber-300' : 'text-emerald-400'}`}>
            {fin.insolvencyRisk}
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

      {/* Sponsors & Kit Deals */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Shirt className="w-4 h-4 text-zinc-400" /> Aktive Sponsoren & Ausrüster ({formatEuro(annualSponsors)} / Jahr)
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {([
            ['Trikotsponsor', sp.shirt],
            ['Stadion-Vermarktung', sp.stadium],
            ['Ausrüster', sp.kit],
          ] as const).map(([label, deal]) => (
            <div key={label} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-1 text-xs">
              <div className="text-zinc-500">{label}</div>
              <div className="text-sm font-semibold text-zinc-100">{deal?.name ?? 'Kein Vertrag'}</div>
              {deal && (
                <div className="text-zinc-400">
                  {formatEuro(deal.annualAmount)} / J. • Titelbonus {formatEuro(deal.titleBonus)} • bis {deal.contractUntilSeason}
                </div>
              )}
            </div>
          ))}
        </div>

        {sp.availableOffers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {sp.availableOffers.map((offer) => (
              <div key={offer.id} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-semibold text-zinc-100">{offer.name} ({offer.category})</div>
                  <div className="text-zinc-400">
                    {formatEuro(offer.annualAmount)} / J. • Titelbonus {formatEuro(offer.titleBonus)} • bis {offer.contractUntilSeason}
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
        )}
      </section>

      {/* Investors */}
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
    </div>
  );
};

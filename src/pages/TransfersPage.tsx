import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Eye, Handshake, Search, Upload, X } from 'lucide-react';
import type { ClubTransferTerms, IncomingTransferOffer, PlayingTimePromise } from '../types';
import { useGame } from '../store/gameStore';
import {
  acceptIncomingOffer,
  calculateScoutingCost,
  closeNegotiation,
  counterIncomingOffer,
  generateIncomingAiOffers,
  getDisplayedPlayerCard,
  openTransferNegotiation,
  rejectIncomingOffer,
  startPlayerScouting,
  submitAgentContractOffer,
  submitClubOffer,
} from '../engine';
import { importCustomDataFromJSON, importPlayersFromCSV } from '../data/importer';
import { openImportFile } from '../store/storage';
import { ClubBadge, formatEuro } from '../components/Shared';

export const TransfersPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'incoming' | 'outgoing'>('incoming');
  const [query, setQuery] = useState('');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [posFilter, setPosFilter] = useState<string>('ALL');

  // Incoming buy negotiation form states
  const [upfrontFee, setUpfrontFee] = useState(0);
  const [installmentsFee, setInstallmentsFee] = useState(0);
  const [sellOn, setSellOn] = useState(10);
  const [salary, setSalary] = useState(50000);
  const [signingBonus, setSigningBonus] = useState(10000);
  const [releaseClause, setReleaseClause] = useState<number>(0);
  const [playingTime, setPlayingTime] = useState<PlayingTimePromise>('Stammspieler');

  // Outgoing counter-offer editing
  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterTerms, setCounterTerms] = useState<ClubTransferTerms | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const userClub = gameState.clubs[gameState.manager.currentClubId];

  const allIncomingOffers = gameState.incomingTransferOffers ?? [];
  const activeOutgoingOffers = allIncomingOffers.filter((o) => o.status === 'PENDING' || o.status === 'COUNTERED');

  const market = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(gameState.players)
      .filter((p) => {
        if (p.clubId === userClub.id) return false;
        const pClub = p.clubId ? gameState.clubs[p.clubId] : null;
        if (leagueFilter !== 'ALL' && pClub?.leagueId !== leagueFilter) return false;
        if (posFilter !== 'ALL' && p.primaryPosition !== posFilter) return false;
        if (q && !`${p.firstName} ${p.lastName} ${pClub?.name ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 60);
  }, [gameState.players, gameState.clubs, userClub.id, query, leagueFilter, posFilter]);

  const myRoster = useMemo(
    () =>
      userClub.rosterIds
        .map((id) => gameState.players[id])
        .filter(Boolean)
        .sort((a, b) => b.marketValue - a.marketValue),
    [userClub.rosterIds, gameState.players]
  );

  const handleStartScout = (playerId: string) => {
    const res = startPlayerScouting(gameState, playerId);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    updateState(() => res.state);
    showToast(`Scouting gestartet! Kosten: ${formatEuro(res.cost ?? 0)}`, 'success');
  };

  const handleOpenNeg = (playerId: string, dealType: 'BUY' | 'LOAN') => {
    const p = gameState.players[playerId];
    setUpfrontFee(Math.round(p.marketValue * 0.9));
    setInstallmentsFee(Math.round(p.marketValue * 0.1));
    setSellOn(10);
    setSalary(Math.round(p.salary * 1.12));
    setSigningBonus(Math.round(p.salary * 0.15));
    setReleaseClause(Math.round(p.marketValue * 1.5));
    setPlayingTime('Stammspieler');
    updateState((prev) => openTransferNegotiation(prev, playerId, dealType), false);
  };

  const handleCustomImport = async () => {
    const file = await openImportFile();
    if (!file) return;
    try {
      const report = file.fileName.toLowerCase().endsWith('.csv')
        ? importPlayersFromCSV(gameState, file.content)
        : importCustomDataFromJSON(gameState, file.content);
      updateState(() => report.updatedState);
      showToast(
        `Import fertig: ${report.importedPlayers} Spieler, ${report.renamedClubs} Vereinsnamen aktualisiert${report.rejectedEntries.length ? ` (${report.rejectedEntries.length} abgelehnt)` : ''}.`,
        'success'
      );
    } catch (e) {
      showToast(`Importfehler: ${e instanceof Error ? e.message : String(e)}`, 'error');
    }
  };

  const openCounter = (offer: IncomingTransferOffer) => {
    setCounterOfferId(offer.id);
    setCounterTerms({
      ...offer.terms,
      upfrontFee: offer.terms.dealType === 'BUY' ? Math.round(offer.terms.upfrontFee * 1.15) : 0,
      sellOnPercentage: offer.terms.dealType === 'BUY' ? Math.min(25, offer.terms.sellOnPercentage + 5) : 0,
      loanFee: offer.terms.dealType === 'LOAN' ? Math.round((offer.terms.loanFee ?? 0) * 1.2) : 0,
    });
  };

  const submitCounter = (offerId: string) => {
    if (!counterTerms) return;
    const res = counterIncomingOffer(gameState, offerId, counterTerms);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    updateState(() => res.state, false);
    if (res.outcome === 'ACCEPTED') {
      showToast('KI-Verein hat dein Gegenangebot angenommen!', 'success');
      setCounterOfferId(null);
      setCounterTerms(null);
    } else if (res.outcome === 'COUNTERED') {
      showToast('KI-Verein hat ein verbessertes Gegenangebot gesendet.', 'info');
      setCounterOfferId(null);
      setCounterTerms(null);
    } else {
      showToast('KI-Verein hat die Verhandlung abgebrochen.', 'error');
      setCounterOfferId(null);
      setCounterTerms(null);
    }
  };

  const neg = gameState.activeNegotiation;
  const negPlayer = neg ? gameState.players[neg.playerId] : null;

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSubTab('incoming')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              subTab === 'incoming' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" /> Zugänge & Scouting
          </button>
          <button
            onClick={() => setSubTab('outgoing')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              subTab === 'outgoing' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" /> Abgänge & KI-Angebote
            {activeOutgoingOffers.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
                {activeOutgoingOffers.length}
              </span>
            )}
          </button>
        </div>

        {subTab === 'incoming' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Spieler oder Verein…"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
            </div>
            <select
              value={leagueFilter}
              onChange={(e) => setLeagueFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="ALL">Alle Ligen</option>
              {Object.values(gameState.leagues).map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
            >
              <option value="ALL">Alle Pos.</option>
              {['TW', 'LV', 'IV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST'].map((pos) => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
            <button
              onClick={handleCustomImport}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
              title="Benutzerdefinierte Namen/Spieler per JSON oder CSV importieren"
            >
              <Upload className="w-3.5 h-3.5" /> JSON/CSV
            </button>
          </div>
        )}
      </div>

      {subTab === 'incoming' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 text-left">Spieler / Verein</th>
                  <th className="py-2.5 px-2 text-center">Pos</th>
                  <th className="py-2.5 px-2 text-center">Alt</th>
                  <th className="py-2.5 px-2 text-center">OVR</th>
                  <th className="py-2.5 px-2 text-center">PAC</th>
                  <th className="py-2.5 px-2 text-center">SHO</th>
                  <th className="py-2.5 px-2 text-center">PAS</th>
                  <th className="py-2.5 px-2 text-center">Scouting</th>
                  <th className="py-2.5 px-3 text-right">Marktwert</th>
                  <th className="py-2.5 px-3 text-right">Aktionen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {market.map((p) => {
                  const pClub = p.clubId ? gameState.clubs[p.clubId] : null;
                  const card = getDisplayedPlayerCard(p, userClub.id);
                  const intel = p.scoutingByClub[userClub.id];
                  const scoutCost = calculateScoutingCost(p, userClub, gameState.clubs, gameState.countries);
                  const isForeign = pClub ? pClub.countryCode !== 'DE' : false;
                  return (
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-white">
                          {gameState.countries[p.nationalityCode]?.flagEmoji} {p.firstName} {p.lastName}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {pClub?.name ?? 'Vereinslos'} {isForeign && <span className="text-amber-400">(Ausland)</span>}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-emerald-300">{p.primaryPosition}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{p.age}</td>
                      <td className="py-2 px-2 text-center font-extrabold text-amber-300">{card.overall.label}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{card.pace.label}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{card.shooting.label}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{card.passing.label}</td>
                      <td className="py-2 px-2 text-center">
                        {intel?.status === 'SCOUTED' ? (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">Fertig</span>
                        ) : intel?.status === 'IN_PROGRESS' ? (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">{intel.progress}%</span>
                        ) : (
                          <button
                            onClick={() => handleStartScout(p.id)}
                            className="text-[10px] px-2 py-1 rounded bg-slate-800 hover:bg-sky-700 text-sky-300 font-semibold inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> {formatEuro(scoutCost)}
                          </button>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-200">{formatEuro(p.marketValue)}</td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleOpenNeg(p.id, 'BUY')}
                          className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold mr-1"
                        >
                          Kaufen
                        </button>
                        <button
                          onClick={() => handleOpenNeg(p.id, 'LOAN')}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                        >
                          Leihen
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Active AI Incoming Offers */}
          <section className="space-y-3">
            <h3 className="text-sm font-bold text-white">Eingegangene KI-Angebote ({activeOutgoingOffers.length} offen)</h3>
            {activeOutgoingOffers.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                Aktuell liegen keine offenen Angebote vor. Biete unten einen eigenen Spieler aktiv zum Verkauf oder zur Leihe an!
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activeOutgoingOffers.map((offer) => {
                  const player = gameState.players[offer.playerId];
                  const buyer = gameState.clubs[offer.offeringClubId];
                  const buyerLeague = buyer ? gameState.leagues[buyer.leagueId] : null;
                  if (!player || !buyer) return null;
                  const isEditing = counterOfferId === offer.id && counterTerms !== null;
                  return (
                    <div key={offer.id} className="bg-slate-900 border border-amber-500/40 rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <ClubBadge shortName={buyer.shortName} primaryColor={buyer.primaryColor} secondaryColor={buyer.secondaryColor} size="sm" />
                          <div>
                            <div className="text-xs font-bold text-white">
                              {buyer.name} <span className="text-slate-400 font-normal">({buyerLeague?.name})</span>
                            </div>
                            <div className="text-xs text-emerald-300 font-semibold">
                              Interesse an {player.firstName} {player.lastName} ({player.primaryPosition}, OVR {player.attributes.overall})
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">
                          {offer.terms.dealType === 'LOAN' ? 'Leihe' : 'Kauf'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-950/70 rounded-lg p-2.5 border border-slate-800">
                        {offer.terms.dealType === 'LOAN' ? (
                          <>
                            <div><span className="text-slate-400 block">Leihgebühr</span><b className="text-emerald-400">{formatEuro(offer.terms.loanFee ?? 0)}</b></div>
                            <div><span className="text-slate-400 block">Kaufoption</span><b className="text-white">{formatEuro(offer.terms.loanBuyOption ?? 0)}</b></div>
                            <div><span className="text-slate-400 block">Marktwert</span><b className="text-slate-300">{formatEuro(player.marketValue)}</b></div>
                          </>
                        ) : (
                          <>
                            <div><span className="text-slate-400 block">Sofort</span><b className="text-emerald-400">{formatEuro(offer.terms.upfrontFee)}</b></div>
                            <div><span className="text-slate-400 block">Raten ({offer.terms.installmentsYears}J)</span><b className="text-white">{formatEuro(offer.terms.installmentsFee)}</b></div>
                            <div><span className="text-slate-400 block">Weiterverkauf</span><b className="text-amber-300">{offer.terms.sellOnPercentage}%</b></div>
                          </>
                        )}
                      </div>

                      <div className="text-xs bg-sky-950/40 border border-sky-500/30 rounded-lg p-2.5 text-sky-200 italic">
                        {offer.agentReaction}
                      </div>

                      {offer.dialogue.length > 0 && (
                        <div className="space-y-1.5 max-h-28 overflow-y-auto text-[11px]">
                          {offer.dialogue.slice(-2).map((d, idx) => (
                            <div key={idx} className="text-slate-300 bg-slate-950/60 px-2.5 py-1.5 rounded space-y-1">
                              <div>{d.text}</div>
                              {d.reasons && d.reasons.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {d.reasons.map((r, rIdx) => (
                                    <span key={rIdx} className="px-1.5 py-0.5 rounded bg-rose-950/80 border border-rose-500/40 text-[10px] font-semibold text-rose-200">
                                      Begründung: {r}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {isEditing && counterTerms ? (
                        <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-950 p-3 rounded-xl border border-slate-700">
                          {counterTerms.dealType === 'LOAN' ? (
                            <>
                              <div>
                                <label className="block text-slate-400 mb-0.5">Leihgebühr (€)</label>
                                <input type="number" value={counterTerms.loanFee ?? 0} onChange={(e) => setCounterTerms({ ...counterTerms, loanFee: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white" />
                              </div>
                              <div className="col-span-2">
                                <label className="block text-slate-400 mb-0.5">Kaufoption (€)</label>
                                <input type="number" value={counterTerms.loanBuyOption ?? 0} onChange={(e) => setCounterTerms({ ...counterTerms, loanBuyOption: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white" />
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <label className="block text-slate-400 mb-0.5">Sofort (€)</label>
                                <input type="number" value={counterTerms.upfrontFee} onChange={(e) => setCounterTerms({ ...counterTerms, upfrontFee: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white" />
                              </div>
                              <div>
                                <label className="block text-slate-400 mb-0.5">Raten (€)</label>
                                <input type="number" value={counterTerms.installmentsFee} onChange={(e) => setCounterTerms({ ...counterTerms, installmentsFee: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white" />
                              </div>
                              <div>
                                <label className="block text-slate-400 mb-0.5">Weiterverk. (%)</label>
                                <input type="number" min={0} max={40} value={counterTerms.sellOnPercentage} onChange={(e) => setCounterTerms({ ...counterTerms, sellOnPercentage: Number(e.target.value) })} className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white" />
                              </div>
                            </>
                          )}
                          <button onClick={() => submitCounter(offer.id)} className="col-span-2 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold">
                            Gegenangebot senden
                          </button>
                          <button onClick={() => { setCounterOfferId(null); setCounterTerms(null); }} className="py-1.5 rounded bg-slate-800 text-slate-300 font-semibold">
                            Abbrechen
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2 text-xs">
                          <button
                            onClick={() => {
                              const res = acceptIncomingOffer(gameState, offer.id);
                              if (res.error) return showToast(res.error, 'error');
                              updateState(() => res.state, false);
                              showToast('Transfer abgeschlossen!', 'success');
                            }}
                            className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                          >
                            Annehmen
                          </button>
                          <button
                            onClick={() => openCounter(offer)}
                            className="flex-1 py-1.5 rounded-lg bg-amber-600/90 hover:bg-amber-500 text-white font-bold"
                          >
                            Gegenangebot
                          </button>
                          <button
                            onClick={() => {
                              updateState((prev) => rejectIncomingOffer(prev, offer.id), false);
                              showToast('Angebot abgelehnt.', 'info');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-slate-300 hover:text-rose-200 font-semibold"
                          >
                            Ablehnen
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Own Roster Offer-Out Table */}
          <section className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">Eigene Spieler aktiv auf dem Markt anbieten</h3>
              <p className="text-[11px] text-slate-400">Generiert sofort ein realistisches KI-Kauf- oder Leihangebot inklusive Berater-Reaktion.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-2 px-3 text-left">Spieler</th>
                    <th className="py-2 px-2 text-center">Pos</th>
                    <th className="py-2 px-2 text-center">Alt</th>
                    <th className="py-2 px-2 text-center">OVR</th>
                    <th className="py-2 px-3 text-right">Marktwert</th>
                    <th className="py-2 px-3 text-right">Anbieten</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {myRoster.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-semibold text-white">
                        {gameState.countries[p.nationalityCode]?.flagEmoji} {p.firstName} {p.lastName}
                      </td>
                      <td className="py-2 px-2 text-center font-bold text-emerald-300">{p.primaryPosition}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{p.age}</td>
                      <td className="py-2 px-2 text-center font-extrabold text-amber-300">{p.attributes.overall}</td>
                      <td className="py-2 px-3 text-right text-slate-200">{formatEuro(p.marketValue)}</td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            updateState((prev) => generateIncomingAiOffers(prev, p.id, 'BUY'), false);
                            showToast(`Kaufanfrage für ${p.lastName} eingeholt!`, 'info');
                          }}
                          className="px-2 py-1 rounded bg-emerald-600/80 hover:bg-emerald-500 text-white text-[10px] font-bold mr-1"
                        >
                          Zum Verkauf
                        </button>
                        <button
                          onClick={() => {
                            updateState((prev) => generateIncomingAiOffers(prev, p.id, 'LOAN'), false);
                            showToast(`Leihanfrage für ${p.lastName} eingeholt!`, 'info');
                          }}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold"
                        >
                          Zur Leihe
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Incoming Buy Negotiation Dialogue Modal */}
      {neg && negPlayer && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl max-w-2xl w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-white">
                <Handshake className="w-5 h-5 text-emerald-400" />
                Verhandlung: {negPlayer.firstName} {negPlayer.lastName} ({neg.clubTerms.dealType === 'LOAN' ? 'Leihe' : 'Kauf'})
              </div>
              <button onClick={() => updateState((prev) => closeNegotiation(prev), false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-950 rounded-xl border border-slate-800 p-3 max-h-56 overflow-y-auto space-y-2 text-xs">
              {neg.dialogue.map((d, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-lg space-y-1.5 ${
                    d.mood === 'DEAL'
                      ? 'bg-emerald-950/60 text-emerald-200 border border-emerald-500/30'
                      : d.mood === 'WALKOUT'
                        ? 'bg-rose-950/60 text-rose-200 border border-rose-500/30'
                        : d.speaker === 'MANAGER'
                          ? 'bg-sky-950/50 text-sky-200'
                          : 'bg-slate-900 text-slate-200 border border-slate-800'
                  }`}
                >
                  <div>{d.text}</div>
                  {d.reasons && d.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {d.reasons.map((r, rIdx) => (
                        <span key={rIdx} className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/40 text-[10px] font-bold text-rose-200">
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {neg.stage === 'CLUB_FEE' && (
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Sofortzahlung (€)</label>
                  <input type="number" value={upfrontFee} onChange={(e) => setUpfrontFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ratenzahlung (€)</label>
                  <input type="number" value={installmentsFee} onChange={(e) => setInstallmentsFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Weiterverkauf (%)</label>
                  <input type="number" min={0} max={50} value={sellOn} onChange={(e) => setSellOn(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white" />
                </div>
                <button
                  onClick={() =>
                    updateState(
                      (prev) =>
                        submitClubOffer(prev, {
                          dealType: neg.clubTerms.dealType,
                          upfrontFee,
                          installmentsFee,
                          installmentsYears: 2,
                          sellOnPercentage: sellOn,
                          loanFee: Math.round(negPlayer.marketValue * 0.08),
                          loanBuyOption: upfrontFee,
                        }),
                      false
                    )
                  }
                  className="col-span-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Angebot an abgebenden Verein senden
                </button>
              </div>
            )}

            {neg.stage === 'AGENT_CONTRACT' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Jahresgehalt (€)</label>
                  <input type="number" value={salary} onChange={(e) => setSalary(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Handgeld (€)</label>
                  <input type="number" value={signingBonus} onChange={(e) => setSigningBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Ausstiegsklausel (€)</label>
                  <input type="number" value={releaseClause} onChange={(e) => setReleaseClause(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white" />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Spielzeit-Garantie</label>
                  <select value={playingTime} onChange={(e) => setPlayingTime(e.target.value as PlayingTimePromise)} className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white">
                    <option value="Schlüsselspieler">Schlüsselspieler</option>
                    <option value="Stammspieler">Stammspieler</option>
                    <option value="Rotationsspieler">Rotationsspieler</option>
                    <option value="Ergänzungsspieler">Ergänzungsspieler</option>
                  </select>
                </div>
                <button
                  onClick={() =>
                    updateState(
                      (prev) =>
                        submitAgentContractOffer(prev, {
                          salaryYearly: salary,
                          contractYears: 3,
                          signingBonus,
                          releaseClause: releaseClause > 0 ? releaseClause : null,
                          playingTime,
                        }),
                      false
                    )
                  }
                  className="col-span-2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Vertragsangebot an Berater abgeben
                </button>
              </div>
            )}

            {(neg.stage === 'COMPLETED' || neg.stage === 'COLLAPSED') && (
              <button
                onClick={() => updateState((prev) => closeNegotiation(prev), false)}
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs"
              >
                Verhandlung schließen
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

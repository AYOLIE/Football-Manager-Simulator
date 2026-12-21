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
import { ClubBadge, ImportDataModal, PositionPill, formatEuro } from '../components/Shared';

function getExpectedSquadRole(playerOvr: number, teamAvgOvr: number): string {
  const diff = playerOvr - teamAvgOvr;
  if (diff >= 5) return 'Schlüsselspieler';
  if (diff >= 0) return 'Stammspieler';
  if (diff >= -5) return 'Rotationsspieler';
  return 'Ergänzungsspieler';
}

export const TransfersPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'incoming' | 'outgoing'>('incoming');
  const [query, setQuery] = useState('');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [importOpen, setImportOpen] = useState(false);

  // Buy negotiation states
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

  const myTeamAvgOvr = useMemo(() => {
    const list = userClub.rosterIds.map((id) => gameState.players[id]).filter(Boolean);
    if (list.length === 0) return 55;
    return Math.round(list.reduce((s, p) => s + p.attributes.overall, 0) / list.length);
  }, [userClub.rosterIds, gameState.players]);

  const allIncomingOffers = gameState.incomingTransferOffers ?? [];
  const activeOutgoingOffers = allIncomingOffers.filter(
    (o) => o.status === 'PENDING' || o.status === 'COUNTERED'
  );

  const market = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(gameState.players)
      .filter((p) => {
        if (p.clubId === userClub.id) return false;
        const pClub = p.clubId ? gameState.clubs[p.clubId] : null;
        if (leagueFilter !== 'ALL' && pClub?.leagueId !== leagueFilter) return false;
        if (posFilter !== 'ALL' && p.primaryPosition !== posFilter) return false;
        if (q && !`${p.firstName} ${p.lastName} ${pClub?.name ?? ''}`.toLowerCase().includes(q))
          return false;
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
    showToast(`Scouting gestartet (${formatEuro(res.cost ?? 0)}).`, 'success');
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

  const openCounter = (offer: IncomingTransferOffer) => {
    setCounterOfferId(offer.id);
    setCounterTerms({
      ...offer.terms,
      upfrontFee: offer.terms.dealType === 'BUY' ? Math.round(offer.terms.upfrontFee * 1.15) : 0,
      sellOnPercentage:
        offer.terms.dealType === 'BUY' ? Math.min(25, offer.terms.sellOnPercentage + 5) : 0,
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
    if (res.outcome === 'ACCEPTED') showToast('Gegenangebot angenommen!', 'success');
    else if (res.outcome === 'COUNTERED') showToast('Neues Gegenangebot erhalten.', 'info');
    else showToast('Verhandlung abgebrochen.', 'error');
    setCounterOfferId(null);
    setCounterTerms(null);
  };

  const neg = gameState.activeNegotiation;
  const negPlayer = neg ? gameState.players[neg.playerId] : null;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSubTab('incoming')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              subTab === 'incoming'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" /> Kaufen & Scouting
          </button>
          <button
            onClick={() => setSubTab('outgoing')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              subTab === 'outgoing'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" /> Verkaufen & Angebote
            {activeOutgoingOffers.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] leading-none">
                {activeOutgoingOffers.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'incoming' && (
            <>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Spieler oder Verein…"
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <select
                value={leagueFilter}
                onChange={(e) => setLeagueFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-xs text-slate-900"
              >
                <option value="ALL">Alle Ligen</option>
                {Object.values(gameState.leagues).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-xs text-slate-900"
              >
                <option value="ALL">Alle Pos.</option>
                {['TW', 'LV', 'IV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST'].map(
                  (pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  )
                )}
              </select>
            </>
          )}
          <button
            onClick={() => setImportOpen(true)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1"
            title="Excel, CSV oder JSON importieren"
          >
            <Upload className="w-3.5 h-3.5" /> Import
          </button>
        </div>
      </div>

      {subTab === 'incoming' ? (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#f8f9fa] text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-left">Spieler / Verein</th>
                  <th className="py-2.5 px-2 text-center">Position</th>
                  <th className="py-2.5 px-2 text-center">Rolle</th>
                  <th className="py-2.5 px-2 text-center">Alt</th>
                  <th className="py-2.5 px-2 text-center">OVR</th>
                  <th className="py-2.5 px-2 text-center">Scouting</th>
                  <th className="py-2.5 px-3 text-right">Marktwert</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {market.map((p) => {
                  const pClub = p.clubId ? gameState.clubs[p.clubId] : null;
                  const card = getDisplayedPlayerCard(p, userClub.id);
                  const intel = p.scoutingByClub[userClub.id];
                  const scoutCost = calculateScoutingCost(
                    p,
                    userClub,
                    gameState.clubs,
                    gameState.countries
                  );
                  const isForeign = pClub ? pClub.countryCode !== 'DE' : false;
                  const roleHint =
                    intel?.status === 'SCOUTED'
                      ? getExpectedSquadRole(p.attributes.overall, myTeamAvgOvr)
                      : 'Nach Scouting';
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-900">
                          {gameState.countries[p.nationalityCode]?.flagEmoji} {p.firstName}{' '}
                          {p.lastName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {pClub?.name ?? 'Vereinslos'}{' '}
                          {isForeign && <span className="text-amber-700">(Ausland)</span>}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <PositionPill position={p.primaryPosition} size="xs" />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                          {roleHint}
                        </span>
                      </td>
                      <td className="py-2 px-2 text-center text-slate-600">{p.age}</td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-900">
                        {card.overall.label}
                      </td>
                      <td className="py-2 px-2 text-center">
                        {intel?.status === 'SCOUTED' ? (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            Bekannt
                          </span>
                        ) : intel?.status === 'IN_PROGRESS' ? (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-medium">
                            {intel.progress}%
                          </span>
                        ) : (
                          <button
                            onClick={() => handleStartScout(p.id)}
                            className="text-[10px] px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> {formatEuro(scoutCost)}
                          </button>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {formatEuro(p.marketValue)}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleOpenNeg(p.id, 'BUY')}
                          className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-medium mr-1"
                        >
                          Verhandeln
                        </button>
                        <button
                          onClick={() => handleOpenNeg(p.id, 'LOAN')}
                          className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[10px] font-medium"
                        >
                          Leihe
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
            <h3 className="text-sm font-semibold text-slate-900">
              Offene Angebote ({activeOutgoingOffers.length})
            </h3>
            {activeOutgoingOffers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
                Aktuell liegen keine offenen Angebote vor. Biete unten einen eigenen Spieler an.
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
                    <div
                      key={offer.id}
                      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <ClubBadge
                            shortName={buyer.shortName}
                            primaryColor={buyer.primaryColor}
                            secondaryColor={buyer.secondaryColor}
                            badgeUrl={buyer.badgeUrl}
                            size="sm"
                          />
                          <div>
                            <div className="text-xs font-semibold text-slate-900">
                              {buyer.name}{' '}
                              <span className="text-slate-500 font-normal">
                                ({buyerLeague?.name})
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
                              <PositionPill position={player.primaryPosition} size="xs" />
                              <span>
                                {player.firstName} {player.lastName} (OVR {player.attributes.overall})
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                          {offer.terms.dealType === 'LOAN' ? 'Leihe' : 'Kauf'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#f8f9fa] rounded-lg p-2.5 border border-slate-200">
                        {offer.terms.dealType === 'LOAN' ? (
                          <>
                            <div>
                              <span className="text-slate-500 block">Leihgebühr</span>
                              <strong className="text-slate-900">
                                {formatEuro(offer.terms.loanFee ?? 0)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Kaufoption</span>
                              <strong className="text-slate-900">
                                {formatEuro(offer.terms.loanBuyOption ?? 0)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Marktwert</span>
                              <strong className="text-slate-700">
                                {formatEuro(player.marketValue)}
                              </strong>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <span className="text-slate-500 block">Sofort</span>
                              <strong className="text-slate-900">
                                {formatEuro(offer.terms.upfrontFee)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">
                                Raten ({offer.terms.installmentsYears}J)
                              </span>
                              <strong className="text-slate-900">
                                {formatEuro(offer.terms.installmentsFee)}
                              </strong>
                            </div>
                            <div>
                              <span className="text-slate-500 block">Weiterverkauf</span>
                              <strong className="text-slate-900">
                                {offer.terms.sellOnPercentage}%
                              </strong>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="text-xs bg-sky-50 border border-sky-200 rounded-lg p-2.5 text-sky-900">
                        {offer.agentReaction}
                      </div>

                      {offer.dialogue.length > 0 && (
                        <div className="space-y-1.5 max-h-28 overflow-y-auto text-[11px]">
                          {offer.dialogue.slice(-2).map((d, idx) => (
                            <div
                              key={idx}
                              className="text-slate-700 bg-[#f8f9fa] border border-slate-200 px-2.5 py-1.5 rounded space-y-1"
                            >
                              <div>{d.text}</div>
                              {d.reasons && d.reasons.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {d.reasons.map((r, rIdx) => (
                                    <span
                                      key={rIdx}
                                      className="px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-medium text-rose-800"
                                    >
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {isEditing && counterTerms ? (
                        <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#f8f9fa] p-3 rounded-xl border border-slate-200">
                          {counterTerms.dealType === 'LOAN' ? (
                            <>
                              <div>
                                <label className="block text-slate-600 mb-0.5">
                                  Leihgebühr (€)
                                </label>
                                <input
                                  type="number"
                                  value={counterTerms.loanFee ?? 0}
                                  onChange={(e) =>
                                    setCounterTerms({
                                      ...counterTerms,
                                      loanFee: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                              <div className="col-span-2">
                                <label className="block text-slate-600 mb-0.5">
                                  Kaufoption (€)
                                </label>
                                <input
                                  type="number"
                                  value={counterTerms.loanBuyOption ?? 0}
                                  onChange={(e) =>
                                    setCounterTerms({
                                      ...counterTerms,
                                      loanBuyOption: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <label className="block text-slate-600 mb-0.5">Sofort (€)</label>
                                <input
                                  type="number"
                                  value={counterTerms.upfrontFee}
                                  onChange={(e) =>
                                    setCounterTerms({
                                      ...counterTerms,
                                      upfrontFee: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                              <div>
                                <label className="block text-slate-600 mb-0.5">Raten (€)</label>
                                <input
                                  type="number"
                                  value={counterTerms.installmentsFee}
                                  onChange={(e) =>
                                    setCounterTerms({
                                      ...counterTerms,
                                      installmentsFee: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                              <div>
                                <label className="block text-slate-600 mb-0.5">
                                  Weiterverk. (%)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={40}
                                  value={counterTerms.sellOnPercentage}
                                  onChange={(e) =>
                                    setCounterTerms({
                                      ...counterTerms,
                                      sellOnPercentage: Number(e.target.value),
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-white border border-slate-200 text-slate-900"
                                />
                              </div>
                            </>
                          )}
                          <button
                            onClick={() => submitCounter(offer.id)}
                            className="col-span-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium"
                          >
                            Gegenangebot senden
                          </button>
                          <button
                            onClick={() => {
                              setCounterOfferId(null);
                              setCounterTerms(null);
                            }}
                            className="py-1.5 rounded border border-slate-200 bg-white text-slate-700 font-medium"
                          >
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
                              showToast('Transfer abgeschlossen.', 'success');
                            }}
                            className="flex-1 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium"
                          >
                            Annehmen
                          </button>
                          <button
                            onClick={() => openCounter(offer)}
                            className="flex-1 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-medium"
                          >
                            Gegenangebot
                          </button>
                          <button
                            onClick={() => {
                              updateState((prev) => rejectIncomingOffer(prev, offer.id), false);
                              showToast('Angebot abgelehnt.', 'info');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 font-medium"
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
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Eigene Spieler auf dem Markt anbieten
              </h3>
              <p className="text-[11px] text-slate-500">
                Holt ein realistisches Kauf- oder Leihangebot inklusive Berater-Einschätzung ein.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#f8f9fa] text-slate-500 uppercase text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">Spieler</th>
                    <th className="py-2 px-2 text-center">Position</th>
                    <th className="py-2 px-2 text-center">Alt</th>
                    <th className="py-2 px-2 text-center">OVR</th>
                    <th className="py-2 px-3 text-right">Marktwert</th>
                    <th className="py-2 px-3 text-right">Anbieten</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myRoster.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {gameState.countries[p.nationalityCode]?.flagEmoji} {p.firstName}{' '}
                        {p.lastName}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <PositionPill position={p.primaryPosition} size="xs" />
                      </td>
                      <td className="py-2 px-2 text-center text-slate-600">{p.age}</td>
                      <td className="py-2 px-2 text-center font-semibold text-slate-900">
                        {p.attributes.overall}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {formatEuro(p.marketValue)}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => {
                            updateState(
                              (prev) => generateIncomingAiOffers(prev, p.id, 'BUY'),
                              false
                            );
                            showToast(`Kaufanfrage für ${p.lastName} eingeholt.`, 'info');
                          }}
                          className="px-2 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-medium mr-1"
                        >
                          Verkauf
                        </button>
                        <button
                          onClick={() => {
                            updateState(
                              (prev) => generateIncomingAiOffers(prev, p.id, 'LOAN'),
                              false
                            );
                            showToast(`Leihanfrage für ${p.lastName} eingeholt.`, 'info');
                          }}
                          className="px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[10px] font-medium"
                        >
                          Leihe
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

      {/* Buy/Loan Negotiation Modal */}
      {neg && negPlayer && (
        <div className="fixed inset-0 bg-slate-900/35 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
                <Handshake className="w-4 h-4 text-slate-700" />
                <span>
                  Verhandlung: {negPlayer.firstName} {negPlayer.lastName}
                </span>
                <PositionPill position={negPlayer.primaryPosition} size="xs" />
                <span className="text-xs font-normal text-slate-500">
                  ({neg.clubTerms.dealType === 'LOAN' ? 'Leihe' : 'Kauf'})
                </span>
              </div>
              <button
                onClick={() => updateState((prev) => closeNegotiation(prev), false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#f8f9fa] rounded-xl border border-slate-200 p-3 max-h-56 overflow-y-auto space-y-2 text-xs">
              {neg.dialogue.map((d, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-lg border space-y-1.5 ${
                    d.mood === 'DEAL'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      : d.mood === 'WALKOUT'
                        ? 'bg-rose-50 text-rose-900 border-rose-200'
                        : d.speaker === 'MANAGER'
                          ? 'bg-white text-slate-900 border-slate-300'
                          : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  <div>{d.text}</div>
                  {d.reasons && d.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {d.reasons.map((r, rIdx) => (
                        <span
                          key={rIdx}
                          className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-medium text-rose-800"
                        >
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
                  <label className="block text-slate-600 mb-1">Sofortzahlung (€)</label>
                  <input
                    type="number"
                    value={upfrontFee}
                    onChange={(e) => setUpfrontFee(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Ratenzahlung (€)</label>
                  <input
                    type="number"
                    value={installmentsFee}
                    onChange={(e) => setInstallmentsFee(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Weiterverkauf (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={sellOn}
                    onChange={(e) => setSellOn(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  />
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
                  className="col-span-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium"
                >
                  Angebot an Verein senden
                </button>
              </div>
            )}

            {neg.stage === 'AGENT_CONTRACT' && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-600 mb-1">Jahresgehalt (€)</label>
                  <input
                    type="number"
                    value={salary}
                    onChange={(e) => setSalary(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Handgeld (€)</label>
                  <input
                    type="number"
                    value={signingBonus}
                    onChange={(e) => setSigningBonus(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Ausstiegsklausel (€)</label>
                  <input
                    type="number"
                    value={releaseClause}
                    onChange={(e) => setReleaseClause(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Spielzeit-Garantie / Rolle</label>
                  <select
                    value={playingTime}
                    onChange={(e) => setPlayingTime(e.target.value as PlayingTimePromise)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
                  >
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
                  className="col-span-2 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium"
                >
                  Vertragsangebot an Berater abgeben
                </button>
              </div>
            )}

            {(neg.stage === 'COMPLETED' || neg.stage === 'COLLAPSED') && (
              <button
                onClick={() => updateState((prev) => closeNegotiation(prev), false)}
                className="w-full py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-900 font-medium text-xs"
              >
                Verhandlung schließen
              </button>
            )}
          </div>
        </div>
      )}

      <ImportDataModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        gameState={gameState}
        onApply={(nextState, summary) => {
          updateState(() => nextState, false);
          showToast(summary, 'success');
        }}
      />
    </div>
  );
};

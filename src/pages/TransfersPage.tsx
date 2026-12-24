import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Eye, Globe2, Handshake, Search, Star, X } from 'lucide-react';
import type {
  ClubTransferTerms,
  IncomingTransferOffer,
  PlayingTimePromise,
  RelegationClauseType,
  ScoutingRegion,
  TalentReportFocus,
} from '../types';
import { useGame } from '../store/gameStore';
import {
  acceptIncomingOffer,
  assignScoutToRegion,
  calculateScoutingCost,
  closeNegotiation,
  counterIncomingOffer,
  createInitialScoutingNetwork,
  generateIncomingAiOffers,
  getDisplayedPlayerCard,
  getRegionalTalentReportCost,
  isBosmanEligible,
  isDeadlineDayMatchday,
  openBosmanNegotiation,
  openTransferNegotiation,
  previewContractBudgetImpact,
  recallLoanedPlayer,
  rejectIncomingOffer,
  requestRegionalTalentReport,
  startPlayerScouting,
  submitAgentContractOffer,
  submitClubOffer,
  toggleWatchlistPlayer,
} from '../engine';
import {
  ClubBadge,
  CountryFlag,
  PositionPill,
  formatEuro,
} from '../components/Shared';

export const TransfersPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'incoming' | 'bosman' | 'network' | 'watchlist' | 'outgoing'>('incoming');
  const [query, setQuery] = useState('');
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [posFilter, setPosFilter] = useState<string>('ALL');
  const [onlyListed, setOnlyListed] = useState(true);

  const [upfrontFee, setUpfrontFee] = useState(0);
  const [installmentsFee, setInstallmentsFee] = useState(0);
  const [sellOn, setSellOn] = useState(10);
  const [loanFee, setLoanFee] = useState(0);
  const [loanBuyOption, setLoanBuyOption] = useState(0);
  const [loanRecallAllowed, setLoanRecallAllowed] = useState(true);
  const [salary, setSalary] = useState(50000);
  const [signingBonus, setSigningBonus] = useState(10000);
  const [agentFee, setAgentFee] = useState(5000);
  const [appBonus, setAppBonus] = useState(1500);
  const [goalBonus, setGoalBonus] = useState(1000);
  const [cleanSheetBonus, setCleanSheetBonus] = useState(0);
  const [relegationClause, setRelegationClause] = useState<RelegationClauseType>('KEINE');
  const [relegationReleaseFee, setRelegationReleaseFee] = useState(0);
  const [releaseClause, setReleaseClause] = useState(0);
  const [playingTime, setPlayingTime] = useState<PlayingTimePromise>('Stammspieler');
  const [guaranteedStarter, setGuaranteedStarter] = useState(true);
  const [regionFocusDraft, setRegionFocusDraft] = useState<Record<string, TalentReportFocus>>({});

  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterTerms, setCounterTerms] = useState<ClubTransferTerms | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const userClub = gameState.clubs[gameState.manager.currentClubId];
  const watchlistIds = gameState.watchlistPlayerIds ?? [];
  const watchlistSet = useMemo(() => new Set(watchlistIds), [watchlistIds]);
  const allIncomingOffers = gameState.incomingTransferOffers ?? [];
  const activeOutgoingOffers = allIncomingOffers.filter((o) => o.status === 'PENDING' || o.status === 'COUNTERED');
  const deadline = isDeadlineDayMatchday(gameState.currentMatchday);
  const scoutingNetwork = gameState.scoutingNetwork ?? createInitialScoutingNetwork();
  const scouts = userClub.staffIds
    .map((id) => gameState.staff[id])
    .filter((s) => s && (s.role === 'Scout' || s.role === 'Jugendscout'));
  const loanedOutPlayers = useMemo(
    () =>
      Object.values(gameState.players).filter(
        (p) => p.loanedFromClubId === userClub.id && p.clubId !== userClub.id
      ),
    [gameState.players, userClub.id]
  );

  const market = useMemo(() => {
    const q = query.trim().toLowerCase();
    return Object.values(gameState.players)
      .filter((p) => {
        if (p.clubId === userClub.id) return false;
        if (subTab === 'watchlist') return watchlistSet.has(p.id);
        if (subTab === 'bosman') return isBosmanEligible(gameState, p);
        if (onlyListed && !p.transferListed && !p.loanListed && p.clubId !== null) return false;
        const pClub = p.clubId ? gameState.clubs[p.clubId] : null;
        if (leagueFilter !== 'ALL' && pClub?.leagueId !== leagueFilter) return false;
        if (posFilter !== 'ALL' && p.primaryPosition !== posFilter) return false;
        if (q && !`${p.firstName} ${p.lastName} ${pClub?.name ?? 'vereinslos'}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .slice(0, 60);
  }, [gameState, userClub.id, query, leagueFilter, posFilter, onlyListed, subTab, watchlistSet]);

  const myRoster = useMemo(
    () => userClub.rosterIds.map((id) => gameState.players[id]).filter(Boolean).sort((a, b) => b.marketValue - a.marketValue),
    [userClub.rosterIds, gameState.players]
  );

  const handleStartScout = (playerId: string) => {
    const res = startPlayerScouting(gameState, playerId);
    if (res.error) return showToast(res.error, 'error');
    updateState(() => res.state);
    showToast(`Scouting gestartet (${formatEuro(res.cost ?? 0)}).`, 'success');
  };

  const handleOpenNeg = (playerId: string, dealType: 'BUY' | 'LOAN') => {
    const p = gameState.players[playerId];
    if (p.clubId === null || (dealType === 'BUY' && isBosmanEligible(gameState, p) && !p.transferListed)) {
      setSalary(Math.round(p.salary * 1.1 / 500) * 500);
      setSigningBonus(Math.round(p.salary * 0.2 / 500) * 500);
      setAgentFee(Math.round(p.salary * 0.06 / 500) * 500);
      setAppBonus(Math.round(p.salary * 0.015 / 100) * 100);
      setGoalBonus(Math.round(p.salary * 0.01 / 100) * 100);
      setCleanSheetBonus(['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(p.primaryPosition) ? Math.round(p.salary * 0.012 / 100) * 100 : 0);
      setRelegationClause('KEINE');
      setRelegationReleaseFee(Math.round(p.marketValue * 0.65 / 5000) * 5000);
      setReleaseClause(0);
      setPlayingTime('Stammspieler');
      setGuaranteedStarter(false);
      updateState((prev) => openBosmanNegotiation(prev, playerId), false);
      return;
    }
    setUpfrontFee(Math.round(p.marketValue * 0.9 / 5000) * 5000);
    setInstallmentsFee(Math.round(p.marketValue * 0.1 / 5000) * 5000);
    setSellOn(10);
    setLoanFee(Math.round(p.marketValue * 0.08 / 1000) * 1000);
    setLoanBuyOption(Math.round(p.marketValue * 0.9 / 5000) * 5000);
    setLoanRecallAllowed(true);
    setSalary(Math.round(p.salary * 1.12 / 500) * 500);
    setSigningBonus(Math.round(p.salary * 0.15 / 500) * 500);
    setAgentFee(Math.round(p.salary * 0.06 / 500) * 500);
    setAppBonus(Math.round(p.salary * 0.015 / 100) * 100);
    setGoalBonus(Math.round(p.salary * 0.01 / 100) * 100);
    setCleanSheetBonus(['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(p.primaryPosition) ? Math.round(p.salary * 0.012 / 100) * 100 : 0);
    setRelegationClause('KEINE');
    setRelegationReleaseFee(Math.round(p.marketValue * 0.65 / 5000) * 5000);
    setReleaseClause(Math.round(p.marketValue * 1.5 / 5000) * 5000);
    setPlayingTime('Stammspieler');
    setGuaranteedStarter(true);
    updateState((prev) => openTransferNegotiation(prev, playerId, dealType), false);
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
    if (res.error) return showToast(res.error, 'error');
    updateState(() => res.state, false);
    if (res.outcome === 'ACCEPTED') showToast('Gegenangebot angenommen!', 'success');
    else if (res.outcome === 'COUNTERED') showToast('Neues Gegenangebot erhalten.', 'info');
    else showToast('Verhandlung abgebrochen.', 'error');
    setCounterOfferId(null);
    setCounterTerms(null);
  };

  const neg = gameState.activeNegotiation;
  const negPlayer = neg ? gameState.players[neg.playerId] : null;
  const negBudgetPreview = negPlayer
    ? previewContractBudgetImpact(gameState, userClub.id, salary, {
        appearanceBonus: appBonus,
        goalBonus,
        cleanSheetBonus,
        immediateCashCost:
          (neg?.clubTerms.dealType === 'LOAN' ? loanFee : upfrontFee) + signingBonus + agentFee,
        position: negPlayer.primaryPosition,
      })
    : null;

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {(deadline || (gameState.transferRumors?.length ?? 0) > 0) && (
        <div className={`rounded-xl border p-3 text-xs space-y-1 ${deadline ? 'bg-rose-950/35 border-rose-800 text-rose-100' : 'bg-[#12151a] border-zinc-800 text-zinc-300'}`}>
          {deadline && <div className="font-semibold text-rose-300">DEADLINE DAY – Last-Minute-Angebote & Leihen aktiv!</div>}
          {(gameState.transferRumors ?? []).slice(0, 2).map((r) => (
            <div key={r.id} className="text-[11px] text-zinc-400">• {r.headline}</div>
          ))}
        </div>
      )}

      {/* Header Controls */}
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={() => setSubTab('incoming')} className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${subTab === 'incoming' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>
            <ArrowDownLeft className="w-3.5 h-3.5" /> Markt
          </button>
          <button onClick={() => setSubTab('bosman')} className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${subTab === 'bosman' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>
            Ablösefrei / Bosman
          </button>
          <button onClick={() => setSubTab('network')} className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${subTab === 'network' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>
            <Globe2 className="w-3.5 h-3.5" /> Scouting-Netzwerk
          </button>
          <button onClick={() => setSubTab('watchlist')} className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${subTab === 'watchlist' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>
            <Star className="w-3.5 h-3.5" /> Watchlist ({watchlistIds.length})
          </button>
          <button onClick={() => setSubTab('outgoing')} className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${subTab === 'outgoing' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}>
            <ArrowUpRight className="w-3.5 h-3.5" /> Angebote ({activeOutgoingOffers.length})
          </button>
        </div>

        {(subTab === 'incoming' || subTab === 'bosman') && (
          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'incoming' && (
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 px-2 py-1 rounded border border-zinc-800 bg-[#0b0d10] cursor-pointer">
                <input type="checkbox" checked={onlyListed} onChange={(e) => setOnlyListed(e.target.checked)} />
                Nur Transfer-/Leihliste
              </label>
            )}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Spieler oder Verein…"
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#0b0d10] border border-zinc-800 text-xs text-zinc-100"
              />
            </div>
            <select value={leagueFilter} onChange={(e) => setLeagueFilter(e.target.value)} className="px-2 py-1.5 rounded-lg bg-[#0b0d10] border border-zinc-800 text-xs text-zinc-200">
              <option value="ALL">Alle Ligen</option>
              {Object.values(gameState.leagues).map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
            <select value={posFilter} onChange={(e) => setPosFilter(e.target.value)} className="px-2 py-1.5 rounded-lg bg-[#0b0d10] border border-zinc-800 text-xs text-zinc-200">
              <option value="ALL">Alle Pos.</option>
              {['TW', 'LV', 'IV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST'].map((pos) => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {subTab === 'network' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          {scoutingNetwork.map((reg) => (
            <div key={reg.region} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Globe2 className="w-4 h-4 text-sky-400" /> {reg.region}
                </div>
                <span className="font-semibold text-emerald-400">{reg.knowledgeLevel}%</span>
              </div>
              <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                <div className="h-full bg-emerald-600 transition-all" style={{ width: `${reg.knowledgeLevel}%` }} />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">Zugewiesener Scout</label>
                <select
                  value={reg.assignedScoutId ?? ''}
                  onChange={(e) => updateState((prev) => assignScoutToRegion(prev, reg.region as ScoutingRegion, e.target.value || null, reg.weeklyBudget), false)}
                  className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                >
                  <option value="">— Kein Scout —</option>
                  {scouts.map((s) => (
                    <option key={s.id} value={s.id}>{s.firstName} {s.lastName} ({s.role}, Ø {s.skill})</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Wochenbudget</span>
                  <strong className="text-zinc-100">{formatEuro(reg.weeklyBudget)}</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={15000}
                  step={500}
                  value={reg.weeklyBudget}
                  onChange={(e) => updateState((prev) => assignScoutToRegion(prev, reg.region as ScoutingRegion, reg.assignedScoutId, Number(e.target.value)), false)}
                  className="w-full accent-emerald-500"
                />
              </div>
              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div className="flex gap-1.5">
                  <select
                    value={regionFocusDraft[reg.region] ?? reg.reportFocus ?? 'HOHES_POTENZIAL'}
                    onChange={(e) =>
                      setRegionFocusDraft((prev) => ({
                        ...prev,
                        [reg.region]: e.target.value as TalentReportFocus,
                      }))
                    }
                    className="flex-1 px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-[11px] text-zinc-200"
                  >
                    <option value="HOHES_POTENZIAL">Hohes Potenzial</option>
                    <option value="NATURTALENTE">Naturtalente</option>
                    <option value="SPAETSTARTER">Spätstarter</option>
                  </select>
                  <button
                    onClick={() => {
                      const focus = regionFocusDraft[reg.region] ?? reg.reportFocus ?? 'HOHES_POTENZIAL';
                      const res = requestRegionalTalentReport(gameState, reg.region as ScoutingRegion, focus);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`Talent-Report (${res.reports.length} Treffer, ${formatEuro(res.cost)}) erstellt.`, 'success');
                    }}
                    className="px-2 py-1 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-medium shrink-0"
                  >
                    Report ({formatEuro(getRegionalTalentReportCost(reg.region as ScoutingRegion))})
                  </button>
                </div>
                {reg.lastReports && reg.lastReports.length > 0 && (
                  <div className="space-y-1">
                    {reg.lastReports.map((rep) => {
                      const rp = gameState.players[rep.playerId];
                      return (
                        <div key={rep.playerId} className="px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-800 flex items-center justify-between gap-2 text-[10px]">
                          <div className="min-w-0">
                            <div className="text-zinc-100 font-medium truncate">
                              {rp ? `${rp.firstName} ${rp.lastName} (${rp.primaryPosition}, ${rp.age} J.)` : rep.playerId}
                            </div>
                            <div className="text-zinc-500">
                              OVR {rep.estimatedOverallLabel} • {rep.archetype}
                            </div>
                          </div>
                          <button
                            onClick={() => handleStartScout(rep.playerId)}
                            className="px-1.5 py-0.5 rounded-sm border border-zinc-700 bg-zinc-900 text-zinc-200 shrink-0"
                          >
                            Scouten
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : subTab !== 'outgoing' ? (
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] border-b border-zinc-800">
                <tr>
                  <th className="py-2.5 px-2 text-center w-8">★</th>
                  <th className="py-2.5 px-3 text-left">Spieler / Verein</th>
                  <th className="py-2.5 px-2 text-center">Pos</th>
                  <th className="py-2.5 px-2 text-center">Status</th>
                  <th className="py-2.5 px-2 text-center">Alt</th>
                  <th className="py-2.5 px-2 text-center">OVR</th>
                  <th className="py-2.5 px-2 text-center">Scouting</th>
                  <th className="py-2.5 px-3 text-right">Marktwert</th>
                  <th className="py-2.5 px-3 text-right">Aktion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {market.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-zinc-500">
                      {subTab === 'bosman'
                        ? 'Aktuell keine passenden ablösefreien Spieler (Bosman-Vorverträge öffnen ab Spieltag 18).'
                        : 'Keine Spieler für diese Filterauswahl gefunden.'}
                    </td>
                  </tr>
                ) : (
                  market.map((p) => {
                    const pClub = p.clubId ? gameState.clubs[p.clubId] : null;
                    const card = getDisplayedPlayerCard(p, userClub.id);
                    const intel = p.scoutingByClub[userClub.id];
                    const scoutCost = calculateScoutingCost(p, userClub, gameState.clubs, gameState.countries);
                    const watched = watchlistSet.has(p.id);
                    const bosman = isBosmanEligible(gameState, p);
                    return (
                      <tr key={p.id} className="hover:bg-zinc-900/70">
                        <td className="py-2 px-2 text-center">
                          <button onClick={() => updateState((prev) => toggleWatchlistPlayer(prev, p.id), false)} className="text-zinc-500 hover:text-amber-300">
                            <Star className={`w-3.5 h-3.5 ${watched ? 'fill-amber-400 text-amber-400' : ''}`} />
                          </button>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium text-zinc-100 flex items-center gap-1.5">
                            <CountryFlag code={p.nationalityCode} size="xs" />
                            <span>{p.firstName} {p.lastName}</span>
                          </div>
                          <div className="text-[11px] text-zinc-500">{pClub?.name ?? 'Vereinslos (Ablösefrei)'}</div>
                        </td>
                        <td className="py-2 px-2 text-center"><PositionPill position={p.primaryPosition} size="xs" /></td>
                        <td className="py-2 px-2 text-center">
                          {p.clubId === null ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 border border-sky-800 text-sky-300">Ablösefrei</span>
                          ) : p.transferListed ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-emerald-300">Transferliste</span>
                          ) : p.loanListed ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 border border-sky-800 text-sky-300">Leihliste</span>
                          ) : bosman ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950 border border-indigo-800 text-indigo-300">Bosman</span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-500">Gebunden</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-center text-zinc-400">{p.age}</td>
                        <td className="py-2 px-2 text-center font-semibold text-zinc-100">{card.overall.label}</td>
                        <td className="py-2 px-2 text-center">
                          {intel?.status === 'SCOUTED' ? (
                            <span className="text-[10px] text-emerald-400">Bekannt</span>
                          ) : intel?.status === 'IN_PROGRESS' ? (
                            <span className="text-[10px] text-sky-400">{intel.progress}%</span>
                          ) : (
                            <button onClick={() => handleStartScout(p.id)} className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300 inline-flex items-center gap-1">
                              <Eye className="w-3 h-3" /> {formatEuro(scoutCost)}
                            </button>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right text-zinc-300">{formatEuro(p.marketValue)}</td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {p.clubId === null || subTab === 'bosman' ? (
                            <button onClick={() => handleOpenNeg(p.id, 'BUY')} className="px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white text-[10px] font-medium">
                              Vertrag (0 €)
                            </button>
                          ) : (
                            <>
                              <button onClick={() => handleOpenNeg(p.id, 'BUY')} className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-medium mr-1">
                                Kauf
                              </button>
                              <button onClick={() => handleOpenNeg(p.id, 'LOAN')} className="px-2 py-1 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-300 text-[10px]">
                                Leihe
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-200">Offene KI-Angebote ({activeOutgoingOffers.length})</h3>
            {activeOutgoingOffers.length === 0 ? (
              <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-6 text-center text-xs text-zinc-500">
                Keine offenen Angebote. Biete unten eigene Spieler an.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {activeOutgoingOffers.map((offer) => {
                  const player = gameState.players[offer.playerId];
                  const buyer = gameState.clubs[offer.offeringClubId];
                  if (!player || !buyer) return null;
                  const isEditing = counterOfferId === offer.id && counterTerms !== null;
                  return (
                    <div key={offer.id} className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <ClubBadge shortName={buyer.shortName} primaryColor={buyer.primaryColor} secondaryColor={buyer.secondaryColor} badgeUrl={buyer.badgeUrl} size="sm" />
                          <div>
                            <div className="text-xs font-semibold text-zinc-100">{buyer.name}</div>
                            <div className="text-[11px] text-zinc-400">{player.firstName} {player.lastName} ({player.primaryPosition}, OVR {player.attributes.overall})</div>
                          </div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
                          {offer.terms.dealType === 'LOAN' ? 'Leihe' : 'Kauf'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#0b0d10] rounded-lg p-2.5 border border-zinc-800">
                        <div><span className="text-zinc-500 block">Sofort/Gebühr</span><strong className="text-zinc-100">{formatEuro(offer.terms.dealType === 'LOAN' ? offer.terms.loanFee ?? 0 : offer.terms.upfrontFee)}</strong></div>
                        <div><span className="text-zinc-500 block">Raten/Option</span><strong className="text-zinc-100">{formatEuro(offer.terms.dealType === 'LOAN' ? offer.terms.loanBuyOption ?? 0 : offer.terms.installmentsFee)}</strong></div>
                        <div><span className="text-zinc-500 block">Weiterverk.</span><strong className="text-zinc-100">{offer.terms.sellOnPercentage}%</strong></div>
                      </div>
                      <div className="text-[11px] bg-sky-950/35 border border-sky-800/70 rounded p-2 text-sky-200">{offer.agentReaction}</div>

                      {isEditing && counterTerms ? (
                        <div className="grid grid-cols-3 gap-2 text-[11px]">
                          <input type="number" value={counterTerms.upfrontFee} onChange={(e) => setCounterTerms({ ...counterTerms, upfrontFee: Number(e.target.value) })} className="px-2 py-1 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                          <input type="number" value={counterTerms.installmentsFee} onChange={(e) => setCounterTerms({ ...counterTerms, installmentsFee: Number(e.target.value) })} className="px-2 py-1 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                          <input type="number" value={counterTerms.sellOnPercentage} onChange={(e) => setCounterTerms({ ...counterTerms, sellOnPercentage: Number(e.target.value) })} className="px-2 py-1 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                          <button onClick={() => submitCounter(offer.id)} className="col-span-2 py-1.5 rounded bg-emerald-700 text-white font-medium">Senden</button>
                          <button onClick={() => { setCounterOfferId(null); setCounterTerms(null); }} className="py-1.5 rounded border border-zinc-700 text-zinc-300">Abbrechen</button>
                        </div>
                      ) : (
                        <div className="flex gap-2 text-xs">
                          <button onClick={() => { const res = acceptIncomingOffer(gameState, offer.id); if (res.error) return showToast(res.error, 'error'); updateState(() => res.state, false); showToast('Transfer abgeschlossen.', 'success'); }} className="flex-1 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-medium">Annehmen</button>
                          <button onClick={() => openCounter(offer)} className="flex-1 py-1.5 rounded border border-zinc-700 bg-[#0b0d10] text-zinc-200">Gegenangebot</button>
                          <button onClick={() => updateState((prev) => rejectIncomingOffer(prev, offer.id), false)} className="px-3 py-1.5 rounded border border-zinc-800 bg-[#0b0d10] text-rose-300">Ablehnen</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
            <div className="p-3.5 border-b border-zinc-800 text-xs font-semibold text-zinc-200">
              Ausgeliehene eigene Spieler ({loanedOutPlayers.length})
            </div>
            {loanedOutPlayers.length === 0 ? (
              <div className="p-4 text-xs text-zinc-500">Aktuell keine eigenen Spieler verliehen.</div>
            ) : (
              <table className="w-full text-xs">
                <tbody className="divide-y divide-zinc-800/70">
                  {loanedOutPlayers.map((p) => {
                    const host = p.clubId ? gameState.clubs[p.clubId] : null;
                    return (
                      <tr key={p.id} className="hover:bg-zinc-900/60">
                        <td className="py-2 px-3 text-zinc-100">{p.firstName} {p.lastName}</td>
                        <td className="py-2 px-2"><PositionPill position={p.primaryPosition} size="xs" /></td>
                        <td className="py-2 px-2 text-zinc-400">{host?.name ?? 'Leihverein'}</td>
                        <td className="py-2 px-2 text-zinc-500 text-[11px]">
                          {p.loanRecallAllowed === false ? 'Kein Rückruf' : 'Rückruf erlaubt'}
                          {p.loanBuyOption ? ` • KO ${formatEuro(p.loanBuyOption)}` : ''}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            disabled={p.loanRecallAllowed === false}
                            onClick={() => {
                              const res = recallLoanedPlayer(gameState, p.id);
                              if (res.error) return showToast(res.error, 'error');
                              updateState(() => res.state, false);
                              showToast(`${p.lastName} vorzeitig zurückgerufen.`, 'info');
                            }}
                            className="px-2 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-40 text-[10px] text-zinc-200"
                          >
                            Leih-Rückruf
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>

          <section className="bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-3.5 border-b border-zinc-800 text-xs font-semibold text-zinc-200">Eigene Spieler anbieten</div>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-zinc-800/70">
                {myRoster.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-900/60">
                    <td className="py-2 px-3 text-zinc-100">{p.firstName} {p.lastName}</td>
                    <td className="py-2 px-2"><PositionPill position={p.primaryPosition} size="xs" /></td>
                    <td className="py-2 px-2 text-zinc-400">OVR {p.attributes.overall}</td>
                    <td className="py-2 px-3 text-right text-zinc-300">{formatEuro(p.marketValue)}</td>
                    <td className="py-2 px-3 text-right">
                      <button onClick={() => { updateState((prev) => generateIncomingAiOffers(prev, p.id, 'BUY'), false); showToast(`Kaufanfrage für ${p.lastName} eingeholt.`, 'info'); }} className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-200 mr-1">Verkauf</button>
                      <button onClick={() => { updateState((prev) => generateIncomingAiOffers(prev, p.id, 'LOAN'), false); showToast(`Leihanfrage für ${p.lastName} eingeholt.`, 'info'); }} className="px-2 py-1 rounded border border-zinc-700 bg-[#0b0d10] text-[10px] text-zinc-300">Leihe</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* Negotiation / Vertrags-Poker Modal */}
      {neg && negPlayer && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl max-w-2xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-zinc-100 text-sm flex-wrap">
                <Handshake className="w-4 h-4 text-emerald-400" />
                <span>{negPlayer.firstName} {negPlayer.lastName}</span>
                <PositionPill position={negPlayer.primaryPosition} size="xs" />
                {neg.agentAgenda && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-sm border border-zinc-700 bg-zinc-900 text-zinc-300 font-normal">
                    Berater-Agenda: {neg.agentAgenda}
                  </span>
                )}
              </div>
              <button onClick={() => updateState((prev) => closeNegotiation(prev), false)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="bg-[#0b0d10] rounded-lg border border-zinc-800 p-3 max-h-48 overflow-y-auto space-y-2 text-xs">
              {neg.dialogue.map((d, i) => (
                <div key={i} className={`p-2 rounded border ${d.mood === 'DEAL' ? 'bg-emerald-950/50 border-emerald-800 text-emerald-200' : d.mood === 'WALKOUT' ? 'bg-rose-950/50 border-rose-800 text-rose-200' : 'bg-[#12151a] border-zinc-800 text-zinc-300'}`}>
                  <div>{d.text}</div>
                  {d.reasons && d.reasons.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {d.reasons.map((r, idx) => (
                        <span key={idx} className="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-800 text-[10px] text-rose-200">{r}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {neg.stage === 'CLUB_FEE' && (
              <div className="space-y-3 text-xs">
                {neg.clubTerms.dealType === 'LOAN' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-zinc-400 mb-1">Leihgebühr (€)</label>
                      <input type="number" step={1000} value={loanFee} onChange={(e) => setLoanFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                    </div>
                    <div>
                      <label className="block text-zinc-400 mb-1">Kaufoption (€)</label>
                      <input type="number" step={5000} value={loanBuyOption} onChange={(e) => setLoanBuyOption(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                    </div>
                    <label className="col-span-2 flex items-center gap-2 text-zinc-300">
                      <input type="checkbox" checked={loanRecallAllowed} onChange={(e) => setLoanRecallAllowed(e.target.checked)} />
                      Leih-Rückruf-Klausel erlauben
                    </label>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    <div><label className="block text-zinc-400 mb-1">Sofort (€)</label><input type="number" step={5000} value={upfrontFee} onChange={(e) => setUpfrontFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                    <div><label className="block text-zinc-400 mb-1">Raten (€)</label><input type="number" step={5000} value={installmentsFee} onChange={(e) => setInstallmentsFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                    <div><label className="block text-zinc-400 mb-1">Weiterverk. (%)</label><input type="number" value={sellOn} onChange={(e) => setSellOn(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  </div>
                )}
                {neg.clubTerms.dealType === 'BUY' && negPlayer.releaseClause && negPlayer.releaseClause > 0 && (
                  <button
                    onClick={() => {
                      const rc = negPlayer.releaseClause ?? 0;
                      setUpfrontFee(rc);
                      setInstallmentsFee(0);
                      setSellOn(0);
                      updateState(
                        (prev) =>
                          submitClubOffer(prev, {
                            dealType: 'BUY',
                            upfrontFee: rc,
                            installmentsFee: 0,
                            installmentsYears: 0,
                            sellOnPercentage: 0,
                          }),
                        false
                      );
                    }}
                    className="w-full py-1.5 rounded-sm border border-amber-800 bg-amber-950/35 hover:bg-amber-950 text-amber-200 font-medium"
                  >
                    Ausstiegsklausel ziehen ({formatEuro(negPlayer.releaseClause)})
                  </button>
                )}
                <button
                  onClick={() =>
                    updateState(
                      (prev) =>
                        submitClubOffer(prev, {
                          dealType: neg.clubTerms.dealType,
                          upfrontFee: neg.clubTerms.dealType === 'LOAN' ? 0 : upfrontFee,
                          installmentsFee: neg.clubTerms.dealType === 'LOAN' ? 0 : installmentsFee,
                          installmentsYears: neg.clubTerms.dealType === 'LOAN' ? 0 : 2,
                          sellOnPercentage: neg.clubTerms.dealType === 'LOAN' ? 0 : sellOn,
                          loanFee: neg.clubTerms.dealType === 'LOAN' ? loanFee : 0,
                          loanBuyOption: neg.clubTerms.dealType === 'LOAN' ? loanBuyOption : 0,
                          loanRecallAllowed: neg.clubTerms.dealType === 'LOAN' ? loanRecallAllowed : undefined,
                        }),
                      false
                    )
                  }
                  className="w-full py-2 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold"
                >
                  Angebot an Verein senden
                </button>
              </div>
            )}

            {neg.stage === 'AGENT_CONTRACT' && (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-zinc-400">Jahresgehalt</span>
                    <strong className="text-zinc-100">{formatEuro(salary)}</strong>
                  </div>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {[-5000, -1000, -500, 500, 1000, 5000].map((d) => (
                      <button key={d} onClick={() => setSalary((v) => Math.max(10000, v + d))} className="px-2 py-0.5 rounded bg-[#0b0d10] border border-zinc-800 text-[10px] text-zinc-300">
                        {d > 0 ? `+${d}` : d} €
                      </button>
                    ))}
                  </div>
                  {negBudgetPreview && (
                    <div className="text-[11px] bg-[#0b0d10] border border-zinc-800 rounded p-2 text-zinc-400 space-y-0.5">
                      <div>
                        Budget-Impact Gehalt: neu{' '}
                        <strong className={negBudgetPreview.overWageBudget ? 'text-rose-400' : 'text-emerald-400'}>
                          {formatEuro(negBudgetPreview.newEffectiveWageBill)}
                        </strong>{' '}
                        / {formatEuro(negBudgetPreview.salaryBudgetYearly)}
                      </div>
                      <div className="text-[10px] text-zinc-500">
                        Gesch. Prämien: {formatEuro(negBudgetPreview.estimatedYearlyBonuses)} / Jahr • Sofortkosten:{' '}
                        <span className={negBudgetPreview.overTransferBudget ? 'text-rose-400' : 'text-zinc-300'}>
                          {formatEuro(negBudgetPreview.immediateCashCost)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div><label className="block text-zinc-400 mb-1">Handgeld (€)</label><input type="number" step={500} value={signingBonus} onChange={(e) => setSigningBonus(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  <div><label className="block text-zinc-400 mb-1">Berater-Gebühr (€)</label><input type="number" step={500} value={agentFee} onChange={(e) => setAgentFee(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  <div><label className="block text-zinc-400 mb-1">Einsatzprämie (€)</label><input type="number" step={100} value={appBonus} onChange={(e) => setAppBonus(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  <div><label className="block text-zinc-400 mb-1">Torprämie (€)</label><input type="number" step={100} value={goalBonus} onChange={(e) => setGoalBonus(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  <div><label className="block text-zinc-400 mb-1">Zu-Null-Prämie (€)</label><input type="number" step={100} value={cleanSheetBonus} onChange={(e) => setCleanSheetBonus(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  <div><label className="block text-zinc-400 mb-1">Klausel (€)</label><input type="number" step={5000} value={releaseClause} onChange={(e) => setReleaseClause(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" /></div>
                  <div>
                    <label className="block text-zinc-400 mb-1">Abstiegsklausel</label>
                    <select value={relegationClause} onChange={(e) => setRelegationClause(e.target.value as RelegationClauseType)} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                      <option value="KEINE">Keine</option>
                      <option value="GEHALTSREDUKTION_25">Gehalt -25%</option>
                      <option value="FIXE_AUSSTIEGSKLAUSEL">Fixe Ablöse</option>
                      <option value="FREIGABE_ABLOESEFREI">Ablösefrei</option>
                    </select>
                  </div>
                  {relegationClause === 'FIXE_AUSSTIEGSKLAUSEL' && (
                    <div>
                      <label className="block text-zinc-400 mb-1">Abstiegs-AK (€)</label>
                      <input type="number" step={5000} value={relegationReleaseFee} onChange={(e) => setRelegationReleaseFee(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                    </div>
                  )}
                  <select value={playingTime} onChange={(e) => setPlayingTime(e.target.value as PlayingTimePromise)} className="px-2 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100 self-end">
                    <option value="Schlüsselspieler">Schlüsselspieler</option>
                    <option value="Stammspieler">Stammspieler</option>
                    <option value="Rotationsspieler">Rotationsspieler</option>
                    <option value="Ergänzungsspieler">Ergänzungsspieler</option>
                  </select>
                </div>
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input type="checkbox" checked={guaranteedStarter} onChange={(e) => setGuaranteedStarter(e.target.checked)} /> Stammplatz-Garantie gewähren
                </label>
                <button
                  onClick={() =>
                    updateState(
                      (prev) =>
                        submitAgentContractOffer(prev, {
                          salaryYearly: salary,
                          contractYears: 3,
                          signingBonus,
                          agentFee,
                          appearanceBonus: appBonus,
                          goalBonus,
                          cleanSheetBonus,
                          relegationClause,
                          relegationReleaseFee: relegationClause === 'FIXE_AUSSTIEGSKLAUSEL' ? relegationReleaseFee : undefined,
                          guaranteedStarter,
                          releaseClause: releaseClause > 0 ? releaseClause : null,
                          playingTime,
                        }),
                      false
                    )
                  }
                  className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold"
                >
                  Vertrags-Poker abgeben
                </button>
              </div>
            )}

            {(neg.stage === 'COMPLETED' || neg.stage === 'COLLAPSED') && (
              <button onClick={() => updateState((prev) => closeNegotiation(prev), false)} className="w-full py-2 rounded-lg border border-zinc-700 bg-[#0b0d10] text-zinc-200 text-xs font-medium">
                Schließen
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

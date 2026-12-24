import React, { useMemo, useState } from 'react';
import { Building2, Eye, Handshake, Search, Star, UserPlus } from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  calculateScoutingCost,
  calculateStaffBuyoutFee,
  establishPartnership,
  evaluatePoachingResistance,
  getDisplayedPlayerCard,
  getRoleSpecificStats,
  inspectPartnershipEligibility,
  isBosmanEligible,
  openBosmanNegotiation,
  openTransferNegotiation,
  poachStaffFromOtherClub,
  startPlayerScouting,
  toggleWatchlistPlayer,
} from '../engine';
import { ClubBadge, CountryFlag, PositionPill, formatEuro } from '../components/Shared';

export const AllClubsPage: React.FC = () => {
  const { gameState, updateState, setActiveTab, showToast } = useGame();
  const [leagueId, setLeagueId] = useState<string>('de-bl1');
  const [query, setQuery] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'kader' | 'staff'>('kader');

  if (!gameState || !gameState.manager.currentClubId) return null;
  const userClub = gameState.clubs[gameState.manager.currentClubId];
  const watchlistSet = useMemo(() => new Set(gameState.watchlistPlayerIds ?? []), [gameState.watchlistPlayerIds]);

  const leaguesList = Object.values(gameState.leagues);
  const filteredClubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = Object.values(gameState.clubs).filter((c) => {
      if (q) return c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
      return c.leagueId === leagueId;
    });
    return list.sort((a, b) => b.reputation - a.reputation);
  }, [gameState.clubs, leagueId, query]);

  const activeClub = (selectedClubId && gameState.clubs[selectedClubId]) || filteredClubs[0] || null;
  const activeLeague = activeClub ? gameState.leagues[activeClub.leagueId] : null;
  const partnerEval = activeClub ? inspectPartnershipEligibility(gameState, activeClub.id) : null;

  const activePlayers = useMemo(
    () =>
      activeClub
        ? activeClub.rosterIds
            .map((id) => gameState.players[id])
            .filter(Boolean)
            .sort((a, b) => b.attributes.overall - a.attributes.overall)
        : [],
    [activeClub, gameState.players]
  );

  const activeStaff = useMemo(
    () => (activeClub ? activeClub.staffIds.map((id) => gameState.staff[id]).filter(Boolean) : []),
    [activeClub, gameState.staff]
  );

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-zinc-400" /> Alle Vereine
          </h2>
          <p className="text-xs text-zinc-500">
            Durchstöbere alle Ligen im In- und Ausland, prüfe Kader & Staff und wirb gezielt ab.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Verein oder Stadt…"
              className="pl-8 pr-3 py-1.5 rounded-lg bg-[#12151a] border border-zinc-800 text-xs text-zinc-100"
            />
          </div>
          <select
            value={leagueId}
            onChange={(e) => {
              setLeagueId(e.target.value);
              setQuery('');
              setSelectedClubId(null);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-[#12151a] border border-zinc-800 text-xs text-zinc-200"
          >
            {leaguesList.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Club List */}
        <section className="lg:col-span-4 bg-[#12151a] border border-zinc-800 rounded-xl p-2 space-y-1 max-h-[620px] overflow-y-auto">
          {filteredClubs.map((c) => {
            const active = activeClub?.id === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedClubId(c.id)}
                className={`w-full text-left px-3 py-2 rounded-lg border flex items-center gap-2.5 text-xs transition ${
                  active ? 'bg-zinc-800/90 border-zinc-600 text-zinc-100' : 'bg-transparent border-transparent hover:bg-zinc-900 text-zinc-300'
                }`}
              >
                <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} badgeUrl={c.badgeUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{c.name}</div>
                  <div className="text-[10px] text-zinc-500 flex items-center gap-1">
                    <CountryFlag code={c.countryCode} size="xs" />
                    <span>{c.city} • Rep {c.reputation}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </section>

        {/* Club Detail */}
        <section className="lg:col-span-8 bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden flex flex-col">
          {activeClub ? (
            <>
              <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ClubBadge shortName={activeClub.shortName} primaryColor={activeClub.primaryColor} secondaryColor={activeClub.secondaryColor} badgeUrl={activeClub.badgeUrl} size="lg" />
                  <div>
                    <div className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                      <CountryFlag code={activeClub.countryCode} size="xs" />
                      {activeClub.name}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {activeLeague?.name} • {activeClub.city} • {activeClub.stadiumName} ({activeClub.stadiumCapacity.toLocaleString('de-DE')})
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      Reputation {activeClub.reputation} • Stil: {activeClub.philosophy ?? 'Keine Vorgabe'}
                    </div>
                  </div>
                </div>

                {activeClub.id !== userClub.id && partnerEval && (
                  <button
                    onClick={() => {
                      const res = establishPartnership(gameState, activeClub.id);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`Kooperation mit ${activeClub.name} geschlossen!`, 'success');
                    }}
                    title={partnerEval.reason}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${
                      partnerEval.status === 'ZUSAGE_MOEGLICH'
                        ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200 hover:bg-emerald-900'
                        : 'bg-[#0b0d10] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Handshake className="w-3.5 h-3.5" /> Kooperation ({formatEuro(partnerEval.requiredFee)}/J.)
                  </button>
                )}
              </div>

              <div className="px-4 py-2 border-b border-zinc-800 bg-[#0b0d10] flex gap-1.5 text-xs">
                <button onClick={() => setDetailTab('kader')} className={`px-3 py-1 rounded border ${detailTab === 'kader' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}>
                  Kader ({activePlayers.length})
                </button>
                <button onClick={() => setDetailTab('staff')} className={`px-3 py-1 rounded border ${detailTab === 'staff' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}>
                  Staff ({activeStaff.length})
                </button>
              </div>

              {detailTab === 'kader' ? (
                <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] sticky top-0 border-b border-zinc-800">
                      <tr>
                        <th className="py-2 px-2 w-8">★</th>
                        <th className="py-2 px-3 text-left">Spieler</th>
                        <th className="py-2 px-2 text-center">Pos</th>
                        <th className="py-2 px-2 text-center">OVR</th>
                        <th className="py-2 px-2 text-center">Vertrag</th>
                        <th className="py-2 px-3 text-right">Marktwert</th>
                        <th className="py-2 px-3 text-right">Aktion</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {activePlayers.map((p) => {
                        const card = getDisplayedPlayerCard(p, userClub.id);
                        const scoutCost = calculateScoutingCost(p, userClub, gameState.clubs, gameState.countries);
                        const isMine = activeClub.id === userClub.id;
                        const bosman = !isMine && isBosmanEligible(gameState, p);
                        const intel = p.scoutingByClub[userClub.id];
                        const resistance = !isMine ? evaluatePoachingResistance(gameState, p) : null;
                        return (
                          <tr key={p.id} className="hover:bg-zinc-900/70">
                            <td className="py-2 px-2 text-center">
                              {!isMine && (
                                <button onClick={() => updateState((prev) => toggleWatchlistPlayer(prev, p.id), false)}>
                                  <Star className={`w-3.5 h-3.5 ${watchlistSet.has(p.id) ? 'fill-amber-400 text-amber-400' : 'text-zinc-600'}`} />
                                </button>
                              )}
                            </td>
                            <td className="py-2 px-3 text-zinc-100 flex items-center gap-1.5 flex-wrap">
                              <CountryFlag code={p.nationalityCode} size="xs" />
                              <span>{p.firstName} {p.lastName}</span>
                              {p.transferListed && <span className="text-[9px] px-1 rounded-sm bg-emerald-950 text-emerald-300 border border-emerald-800">TL</span>}
                              {resistance && (
                                <span
                                  title={resistance.reason}
                                  className={`text-[9px] px-1 py-0.5 rounded-sm border font-mono ${
                                    resistance.level === 'UNVERKÄUFLICH'
                                      ? 'bg-rose-950/60 border-rose-800 text-rose-300'
                                      : resistance.level === 'HOCH'
                                        ? 'bg-amber-950/50 border-amber-800 text-amber-300'
                                        : resistance.level === 'MITTEL'
                                          ? 'bg-zinc-900 border-zinc-700 text-zinc-300'
                                          : 'bg-emerald-950/40 border-emerald-900 text-emerald-300'
                                  }`}
                                >
                                  {resistance.level}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 text-center"><PositionPill position={p.primaryPosition} size="xs" /></td>
                            <td className="py-2 px-2 text-center font-semibold text-zinc-100">{card.overall.label}</td>
                            <td className="py-2 px-2 text-center text-zinc-400">{p.contractUntil}</td>
                            <td className="py-2 px-3 text-right text-zinc-300">{formatEuro(p.marketValue)}</td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              {!isMine && (
                                <div className="inline-flex gap-1">
                                  {intel?.status !== 'SCOUTED' && intel?.status !== 'IN_PROGRESS' && (
                                    <button
                                      onClick={() => {
                                        const res = startPlayerScouting(gameState, p.id);
                                        if (res.error) return showToast(res.error, 'error');
                                        updateState(() => res.state);
                                        showToast(`Scouting gestartet (${formatEuro(scoutCost)}).`, 'success');
                                      }}
                                      className="px-1.5 py-0.5 rounded border border-zinc-700 bg-[#0b0d10] text-zinc-300 text-[10px]"
                                      title="Spieler scouten"
                                    >
                                      <Eye className="w-3 h-3" />
                                    </button>
                                  )}
                                  {bosman && (
                                    <button
                                      onClick={() => {
                                        updateState((prev) => openBosmanNegotiation(prev, p.id), false);
                                        setActiveTab('transfers');
                                      }}
                                      className="px-2 py-0.5 rounded bg-sky-800 hover:bg-sky-700 text-white text-[10px]"
                                    >
                                      Bosman
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      updateState((prev) => openTransferNegotiation(prev, p.id, 'BUY'), false);
                                      setActiveTab('transfers');
                                    }}
                                    className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[10px]"
                                  >
                                    Anfrage
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="divide-y divide-zinc-800/70 max-h-[480px] overflow-y-auto">
                  {activeStaff.map((s) => {
                    const stats = getRoleSpecificStats(s);
                    const buyout = calculateStaffBuyoutFee(s, gameState.seasonStartYear);
                    const isMine = activeClub.id === userClub.id;
                    return (
                      <div key={s.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-semibold text-zinc-100 flex items-center gap-1.5">
                            <CountryFlag code={s.nationalityCode} size="xs" />
                            <span>{s.firstName} {s.lastName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">{s.role}</span>
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-1">
                            {stats.map((st) => `${st.label}: ${st.value}`).join(' • ')} • Gehalt {formatEuro(s.salary)}
                          </div>
                        </div>
                        {!isMine && (
                          <button
                            onClick={() => {
                              const offerSal = Math.round(s.salary * 1.15);
                              const res = poachStaffFromOtherClub(gameState, s.id, offerSal);
                              if (res.error) return showToast(res.error, 'error');
                              updateState(() => res.state, false);
                              showToast(`${s.role} ${s.lastName} abgeworben!`, 'success');
                            }}
                            className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <UserPlus className="w-3.5 h-3.5" /> Abwerben ({formatEuro(buyout)})
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-xs text-zinc-500">Kein Verein gefunden.</div>
          )}
        </section>
      </div>
    </div>
  );
};

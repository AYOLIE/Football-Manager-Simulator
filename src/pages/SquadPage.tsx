import React, { useMemo, useState } from 'react';
import { Award, Crown, HeartPulse, Shield, Trash2, Users, X } from 'lucide-react';
import type { Player, PlayingTimePromise } from '../types';
import { useGame } from '../store/gameStore';
import {
  calculatePlayerSeverance,
  getDisplayedPlayerCard,
  getQualitativePotentialHint,
  getTeamDinnerCost,
  holdTeamDinner,
  movePlayerToReserve,
  negotiateContractExtension,
  setClubCaptains,
  talkToPlayerRole,
  terminatePlayerWithSeverance,
} from '../engine';
import { CountryFlag, PositionPill, formatEuro } from '../components/Shared';

export const SquadPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'kader' | 'kabine'>('kader');
  const [sortBy, setSortBy] = useState<'overall' | 'age' | 'value' | 'freshness' | 'position'>('overall');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pokerPlayerId, setPokerPlayerId] = useState<string | null>(null);
  const [extSalary, setExtSalary] = useState(50000);
  const [extYears, setExtYears] = useState(3);
  const [extSignBonus, setExtSignBonus] = useState(10000);
  const [extAgentFee, setExtAgentFee] = useState(5000);
  const [extAppBonus, setExtAppBonus] = useState(1500);
  const [extGoalBonus, setExtGoalBonus] = useState(1000);
  const [extClause, setExtClause] = useState(0);
  const [extRole, setExtRole] = useState<PlayingTimePromise>('Stammspieler');
  const [extStarter, setExtStarter] = useState(true);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const reserveSet = useMemo(
    () => new Set(gameState.reserveTeam?.playerIds ?? []),
    [gameState.reserveTeam?.playerIds]
  );
  const starterSet = useMemo(
    () => new Set(Object.values(club.tactics.lineup).filter((id): id is string => Boolean(id))),
    [club.tactics.lineup]
  );
  const benchSet = useMemo(() => new Set(club.tactics.bench), [club.tactics.bench]);

  const sortPlayers = (list: Player[]) =>
    [...list].sort((a, b) => {
      if (sortBy === 'overall') return b.attributes.overall - a.attributes.overall;
      if (sortBy === 'age') return a.age - b.age;
      if (sortBy === 'value') return b.marketValue - a.marketValue;
      if (sortBy === 'freshness') return a.freshness - b.freshness;
      return a.primaryPosition.localeCompare(b.primaryPosition);
    });

  const roster = useMemo(
    () =>
      club.rosterIds
        .map((id) => gameState.players[id])
        .filter((p): p is Player => Boolean(p && !reserveSet.has(p.id))),
    [club.rosterIds, gameState.players, reserveSet]
  );

  const starters = useMemo(() => sortPlayers(roster.filter((p) => starterSet.has(p.id))), [roster, starterSet, sortBy]);
  const bench = useMemo(() => sortPlayers(roster.filter((p) => !starterSet.has(p.id) && benchSet.has(p.id))), [roster, starterSet, benchSet, sortBy]);
  const reserve = useMemo(() => sortPlayers(roster.filter((p) => !starterSet.has(p.id) && !benchSet.has(p.id))), [roster, starterSet, benchSet, sortBy]);

  const selected = (selectedId && gameState.players[selectedId]) || starters[0] || roster[0];
  const card = selected ? getDisplayedPlayerCard(selected, club.id) : null;
  const potHint = selected
    ? getQualitativePotentialHint(selected, club.id, gameState.staff, gameState.clubs)
    : null;

  const moveToBench = (playerId: string) => {
    if (club.tactics.bench.length >= 7 && !club.tactics.bench.includes(playerId)) {
      showToast('Die Bank ist voll (max. 7 Spieler).', 'error');
      return;
    }
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) nextLineup[k] = null;
      }
      const nextBench = c.tactics.bench.includes(playerId)
        ? c.tactics.bench
        : [...c.tactics.bench, playerId].slice(0, 7);
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } } },
      };
    });
  };

  const moveToReserveSlot = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) nextLineup[k] = null;
      }
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: c.tactics.bench.filter((id) => id !== playerId) } },
        },
      };
    });
  };

  const moveToStartelf = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      const emptyKey = Object.keys(nextLineup).find((k) => !nextLineup[k]);
      if (emptyKey) {
        nextLineup[emptyKey] = playerId;
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: c.tactics.bench.filter((id) => id !== playerId) } },
          },
        };
      }
      const targetPos = prev.players[playerId]?.primaryPosition;
      const slots = Object.keys(nextLineup);
      const replaceSlot = slots.find((k) => prev.players[nextLineup[k] ?? '']?.primaryPosition === targetPos) ?? slots[slots.length - 1];
      const displaced = nextLineup[replaceSlot];
      nextLineup[replaceSlot] = playerId;
      const nextBench = c.tactics.bench.filter((id) => id !== playerId);
      if (displaced && nextBench.length < 7 && !nextBench.includes(displaced)) nextBench.push(displaced);
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } } },
      };
    });
  };

  const openPoker = (p: Player) => {
    setPokerPlayerId(p.id);
    setExtSalary(Math.round(p.salary * 1.1 / 500) * 500);
    setExtYears(3);
    setExtSignBonus(Math.round(p.salary * 0.1 / 500) * 500);
    setExtAgentFee(Math.round(p.salary * 0.05 / 500) * 500);
    setExtAppBonus(Math.round(p.salary * 0.015 / 100) * 100);
    setExtGoalBonus(Math.round(p.salary * 0.01 / 100) * 100);
    setExtClause(Math.round(p.marketValue * 1.5 / 5000) * 5000);
    setExtRole(p.attributes.overall >= 60 ? 'Stammspieler' : 'Rotationsspieler');
    setExtStarter(p.attributes.overall >= 62);
  };

  const submitPoker = () => {
    if (!pokerPlayerId) return;
    const res = negotiateContractExtension(gameState, pokerPlayerId, {
      salaryYearly: extSalary,
      contractYears: extYears,
      signingBonus: extSignBonus,
      agentFee: extAgentFee,
      appearanceBonus: extAppBonus,
      goalBonus: extGoalBonus,
      releaseClause: extClause > 0 ? extClause : null,
      playingTime: extRole,
      guaranteedStarter: extStarter,
    });
    if (res.accepted) {
      updateState(() => res.state, false);
      showToast('Vertragsverlängerung abgeschlossen.', 'success');
      setPokerPlayerId(null);
    } else {
      showToast(`Abgelehnt: ${res.reasons.join(', ')}`, 'error');
    }
  };

  const renderGroup = (title: string, subtitle: string, players: Player[], group: 'start' | 'bench' | 'reserve') => (
    <div className="border-b border-zinc-800/80 last:border-b-0">
      <div className="px-4 py-2 bg-[#0b0d10] border-y border-zinc-800 flex items-center justify-between">
        <div className="text-xs font-semibold text-zinc-200">
          {title} <span className="font-normal text-zinc-500">• {subtitle}</span>
        </div>
        <span className="text-[11px] text-zinc-500">{players.length}</span>
      </div>
      {players.length === 0 ? (
        <div className="px-4 py-3 text-xs text-zinc-500">Keine Spieler.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-zinc-500 uppercase text-[10px] border-b border-zinc-800/60">
              <tr>
                <th className="py-2 px-3 text-left">Spieler</th>
                <th className="py-2 px-2 text-center">Pos</th>
                <th className="py-2 px-2 text-center">Alt</th>
                <th className="py-2 px-2 text-center">OVR</th>
                <th className="py-2 px-2 text-center">Energie</th>
                <th className="py-2 px-2 text-right">Marktwert</th>
                <th className="py-2 px-3 text-right">Zuordnung</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {players.map((p) => {
                const c = getDisplayedPlayerCard(p, club.id);
                const isActive = selected?.id === p.id;
                const isCap = club.tactics.captainId === p.id;
                const isVice = club.tactics.viceCaptainId === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer transition ${isActive ? 'bg-zinc-800/70' : 'hover:bg-zinc-900/70'}`}
                  >
                    <td className="py-2 px-3">
                      <div className="font-medium text-zinc-100 flex items-center gap-1.5">
                        <CountryFlag code={p.nationalityCode} size="xs" title={gameState.countries[p.nationalityCode]?.name} />
                        <span>{p.firstName} {p.lastName}</span>
                        {isCap && <span className="text-[9px] px-1 rounded bg-amber-950 border border-amber-700 text-amber-300 font-bold">K</span>}
                        {isVice && <span className="text-[9px] px-1 rounded bg-zinc-800 border border-zinc-600 text-zinc-300 font-bold">VK</span>}
                        {p.injuryDaysRemaining > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                            Verl. {p.injuryDaysRemaining}T
                          </span>
                        )}
                        {(p.acclimationWeeksRemaining ?? 0) > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800">
                            Eingew. {p.acclimationWeeksRemaining}W
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center"><PositionPill position={p.primaryPosition} size="xs" /></td>
                    <td className="py-2 px-2 text-center text-zinc-400">{p.age}</td>
                    <td className="py-2 px-2 text-center font-semibold text-zinc-100">{c.overall.label}</td>
                    <td className="py-2 px-2 text-center">
                      <span className={p.freshness < 55 ? 'text-rose-400 font-semibold' : 'text-zinc-300'}>
                        {p.freshness}%
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-300">{formatEuro(p.marketValue)}</td>
                    <td className="py-2 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1">
                        {group !== 'start' && (
                          <button onClick={() => moveToStartelf(p.id)} className="px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-emerald-700 text-[10px] text-zinc-200">
                            Startelf
                          </button>
                        )}
                        {group !== 'bench' && (
                          <button onClick={() => moveToBench(p.id)} className="px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-300">
                            Bank
                          </button>
                        )}
                        {group !== 'reserve' && (
                          <button onClick={() => moveToReserveSlot(p.id)} className="px-1.5 py-0.5 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-[10px] text-zinc-500">
                            Kader
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const pokerPlayer = pokerPlayerId ? gameState.players[pokerPlayerId] : null;
  const dr = gameState.dressingRoom;
  const dinnerStdCost = getTeamDinnerCost(club, 'STANDARD');
  const dinnerGalaCost = getTeamDinnerCost(club, 'GALA');
  const acclimating = roster.filter((p) => (p.acclimationWeeksRemaining ?? 0) > 0);
  const currentWageBill = club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.salary ?? 0), 0);

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            onClick={() => setSubTab('kader')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${subTab === 'kader' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}
          >
            Kader-Aufgebot ({roster.length})
          </button>
          <button
            onClick={() => setSubTab('kabine')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${subTab === 'kabine' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}
          >
            <Crown className="w-3.5 h-3.5" /> Kapitäne & Teamabend (Chemie {dr?.cohesion ?? 75}%)
          </button>
        </div>
      </div>

      {subTab === 'kabine' && dr ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-400" /> Kapitänswahl
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-zinc-400 mb-1">Mannschaftskapitän (K)</label>
                <select
                  value={club.tactics.captainId ?? ''}
                  onChange={(e) => {
                    updateState((prev) => setClubCaptains(prev, e.target.value || null, club.tactics.viceCaptainId ?? null), false);
                    showToast('Kapitän aktualisiert (Wechsel beeinflusst Moral).', 'info');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                >
                  {roster.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} ({p.primaryPosition}, {p.age} J., OVR {p.attributes.overall})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Vize-Kapitän (VK)</label>
                <select
                  value={club.tactics.viceCaptainId ?? ''}
                  onChange={(e) => {
                    updateState((prev) => setClubCaptains(prev, club.tactics.captainId, e.target.value || null), false);
                    showToast('Vize-Kapitän aktualisiert.', 'info');
                  }}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                >
                  <option value="">— keiner —</option>
                  {roster
                    .filter((p) => p.id !== club.tactics.captainId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName} {p.lastName} ({p.primaryPosition}, {p.age} J., OVR {p.attributes.overall})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 space-y-2">
              <div className="text-[11px] font-semibold text-zinc-300">Unzufriedene Spieler</div>
              {dr.troublemakerIds.length === 0 ? (
                <div className="text-zinc-500">Alle Spieler ziehen ruhig mit.</div>
              ) : (
                dr.troublemakerIds.map((pid) => {
                  const p = gameState.players[pid];
                  if (!p) return null;
                  return (
                    <div key={pid} className="px-3 py-2 rounded-lg bg-rose-950/30 border border-rose-800/70 flex items-center justify-between">
                      <span className="text-rose-200">{p.firstName} {p.lastName} (Moral {p.morale}%)</span>
                      <button
                        onClick={() => {
                          updateState((prev) => talkToPlayerRole(prev, pid), false);
                          showToast(`Einzelgespräch mit ${p.lastName} geführt.`, 'success');
                        }}
                        className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200"
                      >
                        Gespräch
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-400" /> Teamabend (budgetpflichtig)
              </h3>
              <p className="text-zinc-400">
                Stärkt Teamchemie und Moral – Cooldown: alle 4 Spieltage. Kosten gehen direkt aus dem Budget.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    const res = holdTeamDinner(gameState, 'STANDARD');
                    if (res.error) return showToast(res.error, 'error');
                    updateState(() => res.state, false);
                    showToast(`Teamabend durchgeführt (${formatEuro(res.cost ?? 0)}): Moral +${res.moraleDelta}%, Chemie +${res.cohesionDelta}%.`, 'success');
                  }}
                  className="p-3 rounded-lg bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-700 text-left space-y-1"
                >
                  <div className="font-semibold text-zinc-100">Standard-Abend</div>
                  <div className="text-amber-300 font-medium">{formatEuro(dinnerStdCost)}</div>
                  <div className="text-[10px] text-emerald-400">Moral +5% • Chemie +7%</div>
                </button>
                <button
                  onClick={() => {
                    const res = holdTeamDinner(gameState, 'GALA');
                    if (res.error) return showToast(res.error, 'error');
                    updateState(() => res.state, false);
                    showToast(`Gala-Teamabend durchgeführt (${formatEuro(res.cost ?? 0)}): Moral +${res.moraleDelta}%, Chemie +${res.cohesionDelta}%.`, 'success');
                  }}
                  className="p-3 rounded-lg bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-700 text-left space-y-1"
                >
                  <div className="font-semibold text-zinc-100">Große Team-Gala</div>
                  <div className="text-amber-300 font-medium">{formatEuro(dinnerGalaCost)}</div>
                  <div className="text-[10px] text-emerald-400">Moral +9% • Chemie +12%</div>
                </button>
              </div>
            </div>

            <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-zinc-100">Eingewöhnungsphase (Neuzugänge)</h3>
              {acclimating.length === 0 ? (
                <div className="text-zinc-500">Alle aktuellen Kader-Spieler sind vollständig integriert.</div>
              ) : (
                acclimating.map((p) => (
                  <div key={p.id} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-2.5">
                    <div className="flex justify-between font-medium text-zinc-200">
                      <span>{p.firstName} {p.lastName}</span>
                      <span className="text-sky-400">noch {p.acclimationWeeksRemaining} W.</span>
                    </div>
                    <div className="text-[11px] text-zinc-500">{p.acclimationNote}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <section className="xl:col-span-8 bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden flex flex-col">
            <div className="p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-zinc-100">{club.name}</div>
              <div className="flex flex-wrap gap-1 text-xs">
                {([['overall', 'OVR'], ['position', 'Pos'], ['age', 'Alter'], ['freshness', 'Energie'], ['value', 'Marktwert']] as const).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setSortBy(key)}
                    className={`px-2 py-1 rounded border font-medium text-[11px] ${sortBy === key ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {renderGroup('Startelf', 'Auf dem Platz (11)', starters, 'start')}
            {renderGroup('Bank', 'Spieltagsbank (max. 7)', bench, 'bench')}
            {renderGroup('Restlicher Kader', 'Nicht im Spieltagskader', reserve, 'reserve')}
          </section>

          {selected && card && (
            <aside className="xl:col-span-4 space-y-4">
              <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-4xl font-semibold text-zinc-100 leading-none">{card.overall.label}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      <PositionPill position={selected.primaryPosition} />
                      {selected.positions.filter((pos) => pos !== selected.primaryPosition).map((pos) => (
                        <PositionPill key={pos} position={pos} size="xs" />
                      ))}
                    </div>
                    <div className="text-xs text-zinc-400 mt-2 flex items-center gap-1.5">
                      <CountryFlag code={selected.nationalityCode} size="sm" />
                      <span>{gameState.countries[selected.nationalityCode]?.name}</span>
                    </div>
                  </div>
                  {potHint && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-[10px] font-medium text-emerald-300">
                      <Award className="w-3 h-3" /> {potHint}
                    </div>
                  )}
                </div>

                <div className="mt-4 pb-3 border-b border-zinc-800">
                  <h3 className="text-base font-semibold text-zinc-100">{selected.firstName} {selected.lastName}</h3>
                  <p className="text-xs text-zinc-500">
                    {selected.age} J. • Vertrag bis {selected.contractUntil}
                    {selected.loanReturnDate ? ` • Leihe bis ${selected.loanReturnDate}` : ''}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  {([['PAC', card.pace.label], ['SHO', card.shooting.label], ['PAS', card.passing.label], ['DRI', card.dribbling.label], ['DEF', card.defending.label], ['PHY', card.physical.label]] as const).map(([lbl, val]) => (
                    <div key={lbl} className="bg-[#0b0d10] rounded-lg py-2 border border-zinc-800">
                      <div className="text-base font-semibold text-zinc-100">{val}</div>
                      <div className="text-[10px] text-zinc-500">{lbl}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-zinc-500">Marktwert</span><span className="font-semibold text-zinc-100">{formatEuro(selected.marketValue)}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Jahresgehalt</span><span className="font-semibold text-zinc-100">{formatEuro(selected.salary)}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Form / Moral / Energie</span><span className="font-semibold text-zinc-100">{selected.form}% / {selected.morale}% / {selected.freshness}%</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Saison (Sp / T / A)</span><span className="font-semibold text-zinc-100">{selected.seasonStats.appearances} / {selected.seasonStats.goals} / {selected.seasonStats.assists}</span></div>
                {selected.injuryDaysRemaining > 0 && (
                  <div className="flex items-center gap-1.5 text-rose-200 bg-rose-950/60 border border-rose-800 p-2 rounded-lg">
                    <HeartPulse className="w-4 h-4" /> Verletzt – noch {selected.injuryDaysRemaining} Tage
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1.5 pt-2">
                  <button onClick={() => openPoker(selected)} className="py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-medium flex items-center justify-center gap-1">
                    <Shield className="w-3.5 h-3.5" /> Gehalt & Vertrag
                  </button>
                  <button
                    onClick={() => {
                      const res = movePlayerToReserve(gameState, selected.id);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`${selected.lastName} in die U23 verschoben.`, 'info');
                    }}
                    className="py-2 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium"
                  >
                    In U23 parken
                  </button>
                </div>
                <button
                  onClick={() => {
                    const sev = calculatePlayerSeverance(selected, gameState.seasonStartYear);
                    const res = terminatePlayerWithSeverance(gameState, selected.id);
                    if (res.error) return showToast(res.error, 'error');
                    updateState(() => res.state, false);
                    setSelectedId(null);
                    showToast(`Vertrag aufgelöst (${formatEuro(res.severance ?? sev)} Abfindung).`, 'info');
                  }}
                  className="w-full py-1.5 rounded-lg border border-rose-900/70 bg-rose-950/25 hover:bg-rose-950 text-rose-300 text-[11px] flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Vertrag auflösen (Abfindung: {formatEuro(calculatePlayerSeverance(selected, gameState.seasonStartYear))})
                </button>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* Vertrags-Poker Modal mit feiner Gehaltsanpassung & Budget-Impact */}
      {pokerPlayer && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Gehalt & Vertrag: {pokerPlayer.firstName} {pokerPlayer.lastName}
              </h3>
              <button onClick={() => setPokerPlayerId(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-zinc-400">Jahresgehalt (€)</label>
                  <span className="text-zinc-200 font-semibold">{formatEuro(extSalary)}</span>
                </div>
                <input
                  type="range"
                  min={Math.max(10000, Math.round(pokerPlayer.salary * 0.6))}
                  max={Math.round(pokerPlayer.salary * 2.2)}
                  step={500}
                  value={extSalary}
                  onChange={(e) => setExtSalary(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[-5000, -1000, -500, 500, 1000, 5000].map((delta) => (
                    <button
                      key={delta}
                      onClick={() => setExtSalary((v) => Math.max(10000, v + delta))}
                      className="px-2 py-0.5 rounded bg-[#0b0d10] border border-zinc-800 hover:bg-zinc-800 text-[10px] text-zinc-300"
                    >
                      {delta > 0 ? `+${delta}` : delta} €
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 text-[11px] bg-[#0b0d10] border border-zinc-800 rounded p-2 text-zinc-400">
                  Budget-Impact: Gehaltssumme neu{' '}
                  <strong className={currentWageBill - pokerPlayer.salary + extSalary > club.salaryBudgetYearly ? 'text-rose-400' : 'text-emerald-400'}>
                    {formatEuro(currentWageBill - pokerPlayer.salary + extSalary)}
                  </strong>{' '}
                  / {formatEuro(club.salaryBudgetYearly)} ({extSalary - pokerPlayer.salary >= 0 ? '+' : ''}{formatEuro(extSalary - pokerPlayer.salary)} / Jahr)
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">Laufzeit (Jahre)</label>
                  <input type="number" min={1} max={5} value={extYears} onChange={(e) => setExtYears(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Handgeld (€)</label>
                  <input type="number" step={500} value={extSignBonus} onChange={(e) => setExtSignBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Berater-Gebühr (€)</label>
                  <input type="number" step={500} value={extAgentFee} onChange={(e) => setExtAgentFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Einsatzprämie (€)</label>
                  <input type="number" step={100} value={extAppBonus} onChange={(e) => setExtAppBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Torprämie (€)</label>
                  <input type="number" step={100} value={extGoalBonus} onChange={(e) => setExtGoalBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Ausstiegsklausel (€)</label>
                  <input type="number" step={5000} value={extClause} onChange={(e) => setExtClause(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div className="col-span-2">
                  <label className="block text-zinc-400 mb-1">Rolle</label>
                  <select value={extRole} onChange={(e) => setExtRole(e.target.value as PlayingTimePromise)} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                    <option value="Schlüsselspieler">Schlüsselspieler</option>
                    <option value="Stammspieler">Stammspieler</option>
                    <option value="Rotationsspieler">Rotationsspieler</option>
                    <option value="Ergänzungsspieler">Ergänzungsspieler</option>
                  </select>
                </div>
                <label className="col-span-2 flex items-center gap-2 text-zinc-300">
                  <input type="checkbox" checked={extStarter} onChange={(e) => setExtStarter(e.target.checked)} />
                  Stammplatz-Garantie gewähren
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPokerPlayerId(null)} className="px-3 py-1.5 rounded border border-zinc-700 text-xs text-zinc-300">Abbrechen</button>
              <button onClick={submitPoker} className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white">Angebot vorlegen</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

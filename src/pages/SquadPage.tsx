import React, { useMemo, useState } from 'react';
import { Award, HeartPulse, Shield } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { getDisplayedPlayerCard, getQualitativePotentialHint } from '../engine';
import { formatEuro } from '../components/Shared';

export const SquadPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [sortBy, setSortBy] = useState<'overall' | 'age' | 'value' | 'freshness' | 'position'>('overall');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];

  const roster = useMemo(() => {
    const list = club.rosterIds.map((id) => gameState.players[id]).filter(Boolean);
    return list.sort((a, b) => {
      if (sortBy === 'overall') return b.attributes.overall - a.attributes.overall;
      if (sortBy === 'age') return a.age - b.age;
      if (sortBy === 'value') return b.marketValue - a.marketValue;
      if (sortBy === 'freshness') return a.freshness - b.freshness;
      return a.primaryPosition.localeCompare(b.primaryPosition);
    });
  }, [club.rosterIds, gameState.players, sortBy]);

  const selected = (selectedId && gameState.players[selectedId]) || roster[0];
  const card = selected ? getDisplayedPlayerCard(selected, club.id) : null;
  const potHint = selected
    ? getQualitativePotentialHint(selected, club.id, gameState.staff, gameState.clubs)
    : null;

  const extendContract = (playerId: string) => {
    const p = gameState.players[playerId];
    if (!p) return;
    const newSalary = Math.round(p.salary * 1.12);
    updateState((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [playerId]: {
          ...p,
          contractUntil: prev.seasonStartYear + 3,
          salary: newSalary,
          morale: Math.min(100, p.morale + 8),
        },
      },
    }));
    showToast(`Vertrag von ${p.firstName} ${p.lastName} verlängert bis ${gameState.seasonStartYear + 3}!`, 'success');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 max-w-7xl mx-auto">
      <section className="xl:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Kader – {club.name} ({roster.length} Spieler)</h2>
            <p className="text-xs text-slate-400">Sortieren und Spieler anklicken für vollständige FIFA-Karten-Stats.</p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {([
              ['overall', 'OVR'],
              ['position', 'Pos'],
              ['age', 'Alter'],
              ['freshness', 'Frische'],
              ['value', 'Marktwert'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSortBy(key)}
                className={`px-2.5 py-1 rounded-lg font-semibold ${
                  sortBy === key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3 text-left">Spieler</th>
                <th className="py-2.5 px-2 text-center">Pos</th>
                <th className="py-2.5 px-2 text-center">Alt</th>
                <th className="py-2.5 px-2 text-center">OVR</th>
                <th className="py-2.5 px-2 text-center">PAC</th>
                <th className="py-2.5 px-2 text-center">SHO</th>
                <th className="py-2.5 px-2 text-center">PAS</th>
                <th className="py-2.5 px-2 text-center">DRI</th>
                <th className="py-2.5 px-2 text-center">DEF</th>
                <th className="py-2.5 px-2 text-center">PHY</th>
                <th className="py-2.5 px-2 text-center">Frische</th>
                <th className="py-2.5 px-3 text-right">Marktwert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {roster.map((p) => {
                const c = getDisplayedPlayerCard(p, club.id);
                const country = gameState.countries[p.nationalityCode];
                const isActive = selected?.id === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer transition ${
                      isActive ? 'bg-emerald-950/50' : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2 px-3">
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <span>{country?.flagEmoji}</span>
                        <span>{p.firstName} {p.lastName}</span>
                        {p.injuryDaysRemaining > 0 && (
                          <span className="text-[10px] px-1 rounded bg-rose-900/70 text-rose-200">Verl. {p.injuryDaysRemaining}T</span>
                        )}
                        {p.suspensionMatches > 0 && (
                          <span className="text-[10px] px-1 rounded bg-amber-900/70 text-amber-200">Gesp.</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center font-bold text-emerald-300">{p.primaryPosition}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{p.age}</td>
                    <td className="py-2 px-2 text-center font-extrabold text-amber-300">{c.overall.label}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{c.pace.label}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{c.shooting.label}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{c.passing.label}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{c.dribbling.label}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{c.defending.label}</td>
                    <td className="py-2 px-2 text-center text-slate-300">{c.physical.label}</td>
                    <td className="py-2 px-2 text-center">
                      <span className={p.freshness < 55 ? 'text-rose-400 font-bold' : 'text-emerald-400'}>{p.freshness}%</span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-200 font-medium">{formatEuro(p.marketValue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* FIFA-Card Detail Panel (Potenzial NIE numerisch anzeigen!) */}
      {selected && card && (
        <aside className="xl:col-span-4 space-y-4">
          <div className="bg-gradient-to-br from-amber-900/40 via-slate-900 to-slate-950 border border-amber-500/40 rounded-2xl p-5 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-4xl font-black text-amber-300 leading-none">{card.overall.label}</div>
                <div className="text-sm font-extrabold text-white mt-1">{selected.primaryPosition}</div>
                <div className="text-xs text-slate-300 mt-1">
                  {gameState.countries[selected.nationalityCode]?.flagEmoji}{' '}
                  {gameState.countries[selected.nationalityCode]?.name}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">Nebenpositionen</div>
                <div className="text-xs font-semibold text-emerald-300">{selected.positions.join(', ')}</div>
                {potHint && (
                  <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                    <Award className="w-3 h-3" /> {potHint}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 pb-3 border-b border-amber-500/20">
              <h3 className="text-xl font-extrabold text-white">
                {selected.firstName} {selected.lastName}
              </h3>
              <p className="text-xs text-slate-400">Alter: {selected.age} • Vertrag bis {selected.contractUntil}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 mt-4 text-center">
              {([
                ['PAC', card.pace.label],
                ['SHO', card.shooting.label],
                ['PAS', card.passing.label],
                ['DRI', card.dribbling.label],
                ['DEF', card.defending.label],
                ['PHY', card.physical.label],
              ] as const).map(([lbl, val]) => (
                <div key={lbl} className="bg-slate-950/70 rounded-xl py-2.5 border border-slate-800">
                  <div className="text-xl font-black text-white">{val}</div>
                  <div className="text-[10px] font-bold text-amber-400/90">{lbl}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex justify-between"><span className="text-slate-400">Marktwert</span><span className="font-bold text-white">{formatEuro(selected.marketValue)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Jahresgehalt</span><span className="font-bold text-white">{formatEuro(selected.salary)}</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Form / Moral / Frische</span><span className="font-bold text-emerald-400">{selected.form}% / {selected.morale}% / {selected.freshness}%</span></div>
            <div className="flex justify-between"><span className="text-slate-400">Saison (Sp. / Tore / Ass.)</span><span className="font-bold text-white">{selected.seasonStats.appearances} / {selected.seasonStats.goals} / {selected.seasonStats.assists}</span></div>
            {selected.injuryDaysRemaining > 0 && (
              <div className="flex items-center gap-1.5 text-rose-300 bg-rose-950/50 border border-rose-500/30 p-2 rounded-lg">
                <HeartPulse className="w-4 h-4" /> Verletzt – noch {selected.injuryDaysRemaining} Tage
              </div>
            )}
            <button
              onClick={() => extendContract(selected.id)}
              className="w-full mt-2 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" /> Vertrag verlängern (bis {gameState.seasonStartYear + 3})
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};

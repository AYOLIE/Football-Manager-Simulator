import React, { useState } from 'react';
import { RefreshCw, Shield } from 'lucide-react';
import type { FormationName, TacticalStyle } from '../types';
import { useGame } from '../store/gameStore';
import { ALL_FORMATIONS, autoPickLineup, calculateTeamMatchRatings, FORMATIONS } from '../engine';

const STYLES: readonly TacticalStyle[] = [
  'Ausgewogen',
  'Gegenpressing',
  'Ballbesitz',
  'Konter',
  'Abwehrriegel',
];

export const TacticsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const slots = FORMATIONS[club.tactics.formation];
  const ratings = calculateTeamMatchRatings(club, gameState.players, gameState.staff);

  const starterIds = new Set(Object.values(club.tactics.lineup).filter(Boolean));
  const benchAndReserve = club.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && !starterIds.has(p.id))
    .sort((a, b) => b.attributes.overall - a.attributes.overall);

  const changeFormation = (formation: FormationName) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: autoPickLineup(c, prev.players, formation) },
        },
      };
    });
    setActiveSlotId(null);
    showToast(`Formation auf ${formation} umgestellt.`, 'info');
  };

  const changeStyle = (style: TacticalStyle) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: { ...c.tactics, style } } },
      };
    });
  };

  const assignPlayerToSlot = (playerId: string) => {
    if (!activeSlotId) return;
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      // If player was already in another slot, swap them
      const prevPlayer = nextLineup[activeSlotId];
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) {
          nextLineup[k] = prevPlayer ?? null;
        }
      }
      nextLineup[activeSlotId] = playerId;
      const used = new Set(Object.values(nextLineup).filter(Boolean));
      const bench = c.rosterIds
        .filter((id) => !used.has(id))
        .sort((a, b) => (prev.players[b]?.attributes.overall ?? 0) - (prev.players[a]?.attributes.overall ?? 0))
        .slice(0, 7);
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench } } },
      };
    });
    setActiveSlotId(null);
  };

  const autoFill = () => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: autoPickLineup(c, prev.players, c.tactics.formation) } },
      };
    });
    showToast('Beste Elf automatisch aufgestellt.', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-0.5">Grundordnung (10 Systeme)</label>
            <select
              value={club.tactics.formation}
              onChange={(e) => changeFormation(e.target.value as FormationName)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-white"
            >
              {ALL_FORMATIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-400 uppercase mb-0.5">Spielstil</label>
            <select
              value={club.tactics.style}
              onChange={(e) => changeStyle(e.target.value as TacticalStyle)}
              className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-emerald-300"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <button
            onClick={autoFill}
            className="mt-4 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Beste Elf
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="text-center"><div className="text-slate-400">ANG</div><div className="font-black text-rose-400 text-base">{ratings.attack}</div></div>
          <div className="text-center"><div className="text-slate-400">MIT</div><div className="font-black text-sky-400 text-base">{ratings.midfield}</div></div>
          <div className="text-center"><div className="text-slate-400">ABW</div><div className="font-black text-emerald-400 text-base">{ratings.defense}</div></div>
          <div className="text-center"><div className="text-slate-400">TOR</div><div className="font-black text-amber-300 text-base">{ratings.goalkeeper}</div></div>
          <div className="text-center border-l border-slate-700 pl-4"><div className="text-slate-400">GESAMT</div><div className="font-black text-white text-lg">{ratings.overall}</div></div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 2D Pitch */}
        <section className="lg:col-span-7 relative rounded-2xl border-2 border-emerald-700/60 overflow-hidden bg-gradient-to-b from-pitch-800 via-pitch-700 to-pitch-800 aspect-[4/4.3] shadow-inner">
          {/* Pitch Markings */}
          <div className="absolute inset-4 border-2 border-white/25 rounded pointer-events-none" />
          <div className="absolute left-4 right-4 top-1/2 h-px bg-white/25 pointer-events-none" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-white/25 pointer-events-none" />
          <div className="absolute left-1/2 top-4 -translate-x-1/2 w-48 h-20 border-2 border-t-0 border-white/25 pointer-events-none" />
          <div className="absolute left-1/2 bottom-4 -translate-x-1/2 w-48 h-20 border-2 border-b-0 border-white/25 pointer-events-none" />

          {slots.map((slot) => {
            const pid = club.tactics.lineup[slot.slotId];
            const player = pid ? gameState.players[pid] : null;
            const selected = activeSlotId === slot.slotId;
            return (
              <button
                key={slot.slotId}
                onClick={() => setActiveSlotId(selected ? null : slot.slotId)}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition transform ${
                  selected ? 'scale-110 z-20' : 'hover:scale-105 z-10'
                }`}
              >
                <div className={`w-11 h-11 rounded-full border-2 flex items-center justify-center font-extrabold text-xs shadow-lg ${
                  selected
                    ? 'bg-amber-400 border-white text-slate-950 ring-4 ring-amber-400/40'
                    : 'bg-slate-950/90 border-emerald-400 text-white'
                }`}>
                  {player ? player.attributes.overall : slot.label}
                </div>
                <div className="mt-1 px-2 py-0.5 rounded bg-slate-950/85 border border-white/15 text-[10px] font-bold text-white whitespace-nowrap">
                  <span className="text-emerald-400 mr-1">{slot.label}</span>
                  {player ? player.lastName : 'Leer'}
                </div>
              </button>
            );
          })}
        </section>

        {/* Bench & Manual Assignment */}
        <section className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-400" />
                {activeSlotId
                  ? `Spieler für Position ${slots.find((s) => s.slotId === activeSlotId)?.label} wählen`
                  : 'Bank & Kader-Reserve'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {activeSlotId
                  ? 'Klicke einen Spieler an, um ihn auf das Feld zu setzen.'
                  : 'Klicke zuerst auf einen Kreis auf dem Spielfeld zum Wechseln.'}
              </p>
            </div>
            {activeSlotId && (
              <button onClick={() => setActiveSlotId(null)} className="text-xs text-slate-400 hover:text-white">
                Fertig
              </button>
            )}
          </div>

          <div className="space-y-1.5 overflow-y-auto max-h-[460px] pr-1">
            {benchAndReserve.map((p) => {
              const isBench = club.tactics.bench.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => activeSlotId && assignPlayerToSlot(p.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between text-xs transition ${
                    activeSlotId
                      ? 'bg-slate-950 hover:bg-emerald-950/60 border-slate-700 hover:border-emerald-500 cursor-pointer'
                      : 'bg-slate-950/70 border-slate-800 cursor-default'
                  }`}
                >
                  <div>
                    <span className="font-bold text-emerald-300 mr-2">{p.primaryPosition}</span>
                    <span className="font-semibold text-white">{p.firstName} {p.lastName}</span>
                    {isBench && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-900/50 text-sky-300">Bank</span>}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={p.freshness < 55 ? 'text-rose-400' : 'text-slate-400'}>{p.freshness}%</span>
                    <span className="font-extrabold text-amber-300 w-6 text-right">{p.attributes.overall}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

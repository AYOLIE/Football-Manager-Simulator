import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { FormationName, TacticalStyle } from '../types';
import { useGame } from '../store/gameStore';
import {
  ALL_FORMATIONS,
  autoPickLineup,
  calculateTeamMatchRatings,
  FORMATIONS,
} from '../engine';
import { PositionPill } from '../components/Shared';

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
  const currentFormation: FormationName = FORMATIONS[club.tactics.formation]
    ? club.tactics.formation
    : '4-4-2';
  const slots = FORMATIONS[currentFormation];
  const ratings = calculateTeamMatchRatings(club, gameState.players, gameState.staff);

  const starterIds = new Set(Object.values(club.tactics.lineup).filter(Boolean));
  const benchIds = new Set(club.tactics.bench);

  const benchPlayers = club.tactics.bench
    .map((id) => gameState.players[id])
    .filter((p) => p && !starterIds.has(p.id));
  const reservePlayers = club.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && !starterIds.has(p.id) && !benchIds.has(p.id))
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
      const prevPlayer = nextLineup[activeSlotId];
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) {
          nextLineup[k] = prevPlayer ?? null;
        }
      }
      nextLineup[activeSlotId] = playerId;
      const used = new Set(Object.values(nextLineup).filter(Boolean));
      const nextBench = c.tactics.bench.filter((id) => !used.has(id));
      if (prevPlayer && !used.has(prevPlayer) && nextBench.length < 7) {
        nextBench.unshift(prevPlayer);
      }
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } },
        },
      };
    });
    setActiveSlotId(null);
  };

  const toggleBenchPlayer = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      if (c.tactics.bench.includes(playerId)) {
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [club.id]: {
              ...c,
              tactics: { ...c.tactics, bench: c.tactics.bench.filter((id) => id !== playerId) },
            },
          },
        };
      }
      if (c.tactics.bench.length >= 7) {
        showToast('Maximal 7 Spieler auf der Bank erlaubt.', 'error');
        return prev;
      }
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: {
            ...c,
            tactics: { ...c.tactics, bench: [...c.tactics.bench, playerId] },
          },
        },
      };
    });
  };

  const autoFill = () => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: autoPickLineup(c, prev.players, currentFormation) },
        },
      };
    });
    showToast('Beste Elf und Bank automatisch aufgestellt.', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-0.5">
              Grundordnung
            </label>
            <select
              value={currentFormation}
              onChange={(e) => changeFormation(e.target.value as FormationName)}
              className="px-3 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-xs font-semibold text-slate-900"
            >
              {ALL_FORMATIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-500 uppercase mb-0.5">Spielstil</label>
            <select
              value={club.tactics.style}
              onChange={(e) => changeStyle(e.target.value as TacticalStyle)}
              className="px-3 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-xs font-semibold text-slate-900"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={autoFill}
            className="mt-4 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Beste Elf
          </button>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="text-center">
            <div className="text-slate-500">ANG</div>
            <div className="font-semibold text-slate-900 text-sm">{ratings.attack}</div>
          </div>
          <div className="text-center">
            <div className="text-slate-500">MIT</div>
            <div className="font-semibold text-slate-900 text-sm">{ratings.midfield}</div>
          </div>
          <div className="text-center">
            <div className="text-slate-500">ABW</div>
            <div className="font-semibold text-slate-900 text-sm">{ratings.defense}</div>
          </div>
          <div className="text-center">
            <div className="text-slate-500">TOR</div>
            <div className="font-semibold text-slate-900 text-sm">{ratings.goalkeeper}</div>
          </div>
          <div className="text-center border-l border-slate-200 pl-4">
            <div className="text-slate-500">GESAMT</div>
            <div className="font-semibold text-slate-900 text-base">{ratings.overall}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Muted Light 2D Pitch */}
        <section className="lg:col-span-7 relative rounded-2xl border border-emerald-200 overflow-hidden bg-[#e8f3ec] aspect-[4/4.2]">
          <div className="absolute inset-4 border border-emerald-700/25 rounded pointer-events-none" />
          <div className="absolute left-4 right-4 top-1/2 h-px bg-emerald-700/25 pointer-events-none" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border border-emerald-700/25 pointer-events-none" />
          <div className="absolute left-1/2 top-4 -translate-x-1/2 w-48 h-20 border border-t-0 border-emerald-700/25 pointer-events-none" />
          <div className="absolute left-1/2 bottom-4 -translate-x-1/2 w-48 h-20 border border-b-0 border-emerald-700/25 pointer-events-none" />

          {slots.map((slot) => {
            const pid = club.tactics.lineup[slot.slotId];
            const player = pid ? gameState.players[pid] : null;
            const selected = activeSlotId === slot.slotId;
            return (
              <button
                key={slot.slotId}
                onClick={() => setActiveSlotId(selected ? null : slot.slotId)}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center transition ${
                  selected ? 'scale-105 z-20' : 'hover:scale-105 z-10'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-semibold text-xs shadow-sm ${
                    selected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-emerald-700/60 text-slate-900'
                  }`}
                >
                  {player ? player.attributes.overall : slot.label}
                </div>
                <div className="mt-1 px-2 py-0.5 rounded bg-white/95 border border-slate-200 text-[10px] font-medium text-slate-900 whitespace-nowrap">
                  <span className="text-emerald-800 font-semibold mr-1">{slot.label}</span>
                  {player ? player.lastName : 'Leer'}
                </div>
              </button>
            );
          })}
        </section>

        {/* Explicit Bench & Reserve Management */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-4 max-h-[600px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {activeSlotId
                  ? `Position ${slots.find((s) => s.slotId === activeSlotId)?.label} besetzen`
                  : 'Bank & Restlicher Kader'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {activeSlotId
                  ? 'Spieler anklicken, um ihn in die Startelf zu setzen.'
                  : 'Positionskreis links anklicken zum Tauschen. Bank fasst max. 7 Spieler.'}
              </p>
            </div>
            {activeSlotId && (
              <button
                onClick={() => setActiveSlotId(null)}
                className="text-xs text-slate-600 hover:text-slate-900 font-medium"
              >
                Fertig
              </button>
            )}
          </div>

          {/* Bank */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-700 flex justify-between">
              <span>Bank (im Spieltagskader)</span>
              <span className="text-slate-500">{benchPlayers.length} / 7</span>
            </div>
            {benchPlayers.map((p) => (
              <div
                key={p.id}
                onClick={() => activeSlotId && assignPlayerToSlot(p.id)}
                className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs ${
                  activeSlotId
                    ? 'bg-emerald-50/60 border-emerald-200 hover:border-slate-900 cursor-pointer'
                    : 'bg-[#f8f9fa] border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <span className="font-medium text-slate-900 truncate">
                    {p.firstName} {p.lastName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={p.freshness < 55 ? 'text-rose-700' : 'text-slate-500'}>
                    {p.freshness}%
                  </span>
                  <span className="font-semibold text-slate-900 w-5 text-right">
                    {p.attributes.overall}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBenchPlayer(p.id);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-500 hover:text-slate-900"
                    title="Von der Bank nehmen"
                  >
                    Kader
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Restlicher Kader */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-700 flex justify-between">
              <span>Restlicher Kader</span>
              <span className="text-slate-500">{reservePlayers.length}</span>
            </div>
            {reservePlayers.map((p) => (
              <div
                key={p.id}
                onClick={() => activeSlotId && assignPlayerToSlot(p.id)}
                className={`px-3 py-2 rounded-lg border flex items-center justify-between text-xs ${
                  activeSlotId
                    ? 'bg-white border-slate-200 hover:border-slate-900 cursor-pointer'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <span className="font-medium text-slate-700 truncate">
                    {p.firstName} {p.lastName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={p.freshness < 55 ? 'text-rose-700' : 'text-slate-500'}>
                    {p.freshness}%
                  </span>
                  <span className="font-semibold text-slate-900 w-5 text-right">
                    {p.attributes.overall}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBenchPlayer(p.id);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-slate-200 bg-[#f8f9fa] text-slate-700 hover:bg-slate-900 hover:text-white"
                  >
                    + Bank
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

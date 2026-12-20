import React, { useState } from 'react';
import { Award, Check, Globe2, Pencil, Shield, Trophy, X } from 'lucide-react';
import type { TrophyIconType } from '../types';
import { useGame } from '../store/gameStore';
import { renameTrophy } from '../engine';

function getTrophyVisual(icon: TrophyIconType) {
  switch (icon) {
    case 'SCHALE':
      return {
        label: 'Meisterschale',
        Icon: Shield,
        cardBorder: 'border-amber-400/50 from-amber-950/50 via-slate-900 to-slate-950',
        iconBg: 'bg-amber-500/20 border-amber-400/40 text-amber-300',
      };
    case 'EUROPA':
      return {
        label: 'Europapokal',
        Icon: Award,
        cardBorder: 'border-sky-400/50 from-sky-950/50 via-slate-900 to-slate-950',
        iconBg: 'bg-sky-500/20 border-sky-400/40 text-sky-300',
      };
    case 'WELT':
      return {
        label: 'National / Welt',
        Icon: Globe2,
        cardBorder: 'border-emerald-400/50 from-emerald-950/50 via-slate-900 to-slate-950',
        iconBg: 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300',
      };
    default:
      return {
        label: 'Pokal',
        Icon: Trophy,
        cardBorder: 'border-yellow-400/50 from-yellow-950/50 via-slate-900 to-slate-950',
        iconBg: 'bg-yellow-500/20 border-yellow-400/40 text-yellow-300',
      };
  }
}

export const TrophyRoomPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  if (!gameState) return null;
  const trophies = gameState.trophies ?? [];

  const countByIcon = (icon: TrophyIconType) => trophies.filter((t) => t.icon === icon).length;

  const startEdit = (id: string, currentName: string) => {
    setEditingId(id);
    setDraftName(currentName);
  };

  const commitEdit = (id: string) => {
    if (!draftName.trim()) return;
    updateState((prev) => renameTrophy(prev, id, draftName), false);
    setEditingId(null);
    setDraftName('');
    showToast('Trophäen-Name gespeichert!', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-400" /> Trophäenraum & Vitrine
          </h2>
          <p className="text-xs text-slate-400">
            Alle gewonnenen Titel deiner Manager-Karriere – klicke auf „Umbenennen“, um jeder Trophäe einen eigenen Custom-Namen zu geben.
          </p>
        </div>
        <div className="px-4 py-2 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs font-bold">
          Gesamt: <span className="text-base font-black text-amber-300 ml-1">{trophies.length}</span> Titel
        </div>
      </div>

      {/* Summary Counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {([
          ['SCHALE', 'Meisterschaften', countByIcon('SCHALE'), 'text-amber-300'],
          ['POKAL', 'Nationale Pokale', countByIcon('POKAL'), 'text-yellow-300'],
          ['EUROPA', 'Europapokal', countByIcon('EUROPA'), 'text-sky-300'],
          ['WELT', 'National / Welt', countByIcon('WELT'), 'text-emerald-300'],
        ] as const).map(([key, label, count, color]) => (
          <div key={key} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-400">{label}</div>
            <div className={`text-2xl font-black mt-1 ${color}`}>{count}</div>
          </div>
        ))}
      </div>

      {/* Trophy Showcase Grid */}
      {trophies.length === 0 ? (
        <div className="bg-gradient-to-b from-slate-900 to-slate-950 border border-dashed border-slate-700 rounded-2xl p-12 text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center">
            <Trophy className="w-8 h-8 text-slate-500" />
          </div>
          <h3 className="text-base font-bold text-slate-200">Deine Vitrine ist noch leer</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Gewinne eine Meisterschaft, den DFB-Pokal, einen Europapokal oder ein Nationalmannschaftsturnier – jede Trophäe erscheint hier und lässt sich individuell benennen (z. B. „Meister-Schale 2026/27“).
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {trophies.map((trophy) => {
            const vis = getTrophyVisual(trophy.icon);
            const Icon = vis.Icon;
            const isEditing = editingId === trophy.id;
            return (
              <div
                key={trophy.id}
                className={`bg-gradient-to-br ${vis.cardBorder} border rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${vis.iconBg}`}>
                    <Icon className="w-7 h-7" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-950/70 border border-slate-700 text-slate-300">
                    {trophy.season}
                  </span>
                </div>

                <div className="space-y-1">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && commitEdit(trophy.id)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-amber-400/60 text-sm font-bold text-white focus:outline-none"
                        autoFocus
                      />
                      <button
                        onClick={() => commitEdit(trophy.id)}
                        className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                        title="Speichern"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                        title="Abbrechen"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <h3 className="text-lg font-extrabold text-white leading-tight">{trophy.customName}</h3>
                  )}
                  <div className="text-xs text-amber-300 font-semibold">{trophy.competitionName}</div>
                  <div className="text-[11px] text-slate-400">
                    {trophy.clubName} • Jahr {trophy.year} • {trophy.wonDate}
                  </div>
                </div>

                {!isEditing && (
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">{vis.label}</span>
                    <button
                      onClick={() => startEdit(trophy.id, trophy.customName)}
                      className="text-xs font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Umbenennen
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

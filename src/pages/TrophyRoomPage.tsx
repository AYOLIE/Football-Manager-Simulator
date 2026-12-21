import React, { useState } from 'react';
import { Award, Check, Globe2, Pencil, Shield, Trophy, X } from 'lucide-react';
import type { TrophyIconType } from '../types';
import { useGame } from '../store/gameStore';
import { STANDARD_TROPHIES_CATALOG, updateTrophyDetails } from '../engine';

function getTrophyVisual(icon: TrophyIconType) {
  switch (icon) {
    case 'SCHALE':
      return { label: 'Meisterschale', Icon: Shield, iconCls: 'bg-amber-50 border-amber-200 text-amber-700' };
    case 'EUROPA':
      return { label: 'Europapokal', Icon: Award, iconCls: 'bg-sky-50 border-sky-200 text-sky-700' };
    case 'WELT':
      return { label: 'National / Welt', Icon: Globe2, iconCls: 'bg-emerald-50 border-emerald-200 text-emerald-700' };
    default:
      return { label: 'Pokal', Icon: Trophy, iconCls: 'bg-yellow-50 border-yellow-200 text-yellow-700' };
  }
}

export const TrophyRoomPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftPlaque, setDraftPlaque] = useState('');

  if (!gameState) return null;
  const trophies = gameState.trophies ?? [];

  const countByIcon = (icon: TrophyIconType) => trophies.filter((t) => t.icon === icon).length;
  const wonCountByComp = (compId: string) =>
    trophies.filter((t) => t.competitionId === compId).length;

  const startEdit = (id: string, currentName: string, currentPlaque?: string) => {
    setEditingId(id);
    setDraftName(currentName);
    setDraftPlaque(currentPlaque ?? '');
  };

  const commitEdit = (id: string) => {
    if (!draftName.trim()) return;
    updateState(
      (prev) =>
        updateTrophyDetails(prev, id, {
          customName: draftName,
          plaqueNote: draftPlaque,
        }),
      false
    );
    setEditingId(null);
    setDraftName('');
    setDraftPlaque('');
    showToast('Trophäe & Plakette gespeichert.', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Award className="w-5 h-5 text-slate-700" /> Trophäenraum
          </h2>
          <p className="text-xs text-slate-500">
            Standard-Trophäen für alle Wettbewerbe als Basis sowie editierbare Custom-Namen und
            Jahres-Plaketten pro Gewinn.
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700">
          Gewonnen: <span className="font-semibold text-slate-900 ml-1">{trophies.length}</span>{' '}
          Titel
        </div>
      </div>

      {/* Summary Counters */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(
          [
            ['SCHALE', 'Meisterschaften', countByIcon('SCHALE')],
            ['POKAL', 'Nationale Pokale', countByIcon('POKAL')],
            ['EUROPA', 'Europapokal', countByIcon('EUROPA')],
            ['WELT', 'National / Welt', countByIcon('WELT')],
          ] as const
        ).map(([key, label, count]) => (
          <div key={key} className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="text-2xl font-semibold text-slate-900 mt-1">{count}</div>
          </div>
        ))}
      </div>

      {/* Earned Trophies */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Gewonnene Titel & Jahres-Plaketten
        </h3>
        {trophies.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500">
            Noch keine Titel gewonnen. Sobald du eine Meisterschaft oder einen Pokal gewinnst,
            erscheint die Trophäe hier mit editierbarer Plakette (z. B. Final-Held / Topscorer).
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
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${vis.iconCls}`}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#f8f9fa] border border-slate-200 text-slate-600">
                      {trophy.season}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {isEditing ? (
                      <div className="space-y-2">
                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">
                            Custom-Name
                          </label>
                          <input
                            type="text"
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-300 text-xs font-semibold text-slate-900"
                            autoFocus
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500 mb-0.5">
                            Jahres-Plakette (z. B. Final-Held / Topscorer)
                          </label>
                          <input
                            type="text"
                            value={draftPlaque}
                            onChange={(e) => setDraftPlaque(e.target.value)}
                            placeholder="z. B. Topscorer: M. Weber (24 Tore)"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-300 text-xs text-slate-800"
                          />
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <button
                            onClick={() => commitEdit(trophy.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-slate-900 text-white text-xs font-medium"
                          >
                            <Check className="w-3.5 h-3.5" /> Speichern
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-600 text-xs"
                          >
                            <X className="w-3.5 h-3.5" /> Abbrechen
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-base font-semibold text-slate-900 leading-tight">
                          {trophy.customName}
                        </h3>
                        <div className="text-xs text-slate-600 font-medium">
                          {trophy.competitionName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {trophy.clubName} • {trophy.wonDate}
                        </div>
                        {trophy.plaqueNote && (
                          <div className="mt-1 px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-[11px] text-slate-700">
                            {trophy.plaqueNote}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-[10px] text-slate-400">{vis.label}</span>
                      <button
                        onClick={() =>
                          startEdit(trophy.id, trophy.customName, trophy.plaqueNote)
                        }
                        className="text-xs font-medium text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" /> Bearbeiten
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Standard Trophy Catalog */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Standard-Trophäen (Katalog)</h3>
          <p className="text-xs text-slate-500">
            Übersicht aller Wettbewerbstrophäen im Spiel als Basis für deine Sammlung.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {STANDARD_TROPHIES_CATALOG.map((item) => {
            const vis = getTrophyVisual(item.icon);
            const Icon = vis.Icon;
            const wins = wonCountByComp(item.competitionId);
            return (
              <div
                key={item.competitionId}
                className={`rounded-xl border p-3.5 flex items-center gap-3 ${
                  wins > 0
                    ? 'bg-white border-slate-300'
                    : 'bg-[#f8f9fa] border-slate-200 opacity-75'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${
                    wins > 0
                      ? vis.iconCls
                      : 'bg-white border-slate-200 text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${
                    wins > 0
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  {wins}×
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

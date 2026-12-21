import React, { useState } from 'react';
import { Award, Check, Flame, Globe2, Pencil, Shield, Trophy, X } from 'lucide-react';
import type { TrophyIconType } from '../types';
import { useGame } from '../store/gameStore';
import { STANDARD_TROPHIES_CATALOG, updateTrophyDetails } from '../engine';

function getTrophyVisual(icon: TrophyIconType) {
  switch (icon) {
    case 'SCHALE':
      return { label: 'Meisterschale', Icon: Shield, iconCls: 'bg-amber-950/60 border-amber-800 text-amber-300' };
    case 'EUROPA':
      return { label: 'Europapokal', Icon: Award, iconCls: 'bg-sky-950/60 border-sky-800 text-sky-300' };
    case 'WELT':
      return { label: 'National / Welt', Icon: Globe2, iconCls: 'bg-emerald-950/60 border-emerald-800 text-emerald-300' };
    default:
      return { label: 'Pokal', Icon: Trophy, iconCls: 'bg-yellow-950/60 border-yellow-800 text-yellow-300' };
  }
}

export const TrophyRoomPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'trophies' | 'history' | 'awards'>('trophies');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftPlaque, setDraftPlaque] = useState('');

  if (!gameState) return null;
  const trophies = gameState.trophies ?? [];
  const rivalries = Object.values(gameState.rivalries ?? {}).sort((a, b) => b.intensity - a.intensity);
  const records = gameState.clubRecords;
  const awards = gameState.seasonAwards ?? [];
  const hof = gameState.hallOfFame ?? [];

  const wonCountByComp = (compId: string) => trophies.filter((t) => t.competitionId === compId).length;

  const commitEdit = (id: string) => {
    if (!draftName.trim()) return;
    updateState((prev) => updateTrophyDetails(prev, id, { customName: draftName, plaqueNote: draftPlaque }), false);
    setEditingId(null);
    showToast('Trophäe & Plakette gespeichert.', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-zinc-400" /> Trophäen, Historie & Awards
          </h2>
          <p className="text-xs text-zinc-500">
            Standard-Trophäen, editierbare Jahres-Plaketten, wachsende Rivalitäten & Hall of Fame.
          </p>
        </div>
        <div className="flex gap-1.5 text-xs">
          {([
            ['trophies', `Trophäen (${trophies.length})`],
            ['history', 'Rivalitäten & Rekorde'],
            ['awards', 'Awards & Hall of Fame'],
          ] as const).map(([k, lbl]) => (
            <button key={k} onClick={() => setSubTab(k)} className={`px-3 py-1.5 rounded-lg border font-medium ${subTab === k ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}>
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'trophies' && (
        <div className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-zinc-300">Gewonnene Titel & Jahres-Plaketten</h3>
            {trophies.length === 0 ? (
              <div className="bg-[#12151a] border border-dashed border-zinc-700 rounded-xl p-8 text-center text-xs text-zinc-500">
                Noch keine Titel gewonnen. Gewonnene Meisterschaften & Pokale können hier umbenannt und mit Jahres-Plaketten versehen werden.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {trophies.map((trophy) => {
                  const vis = getTrophyVisual(trophy.icon);
                  const Icon = vis.Icon;
                  const isEditing = editingId === trophy.id;
                  return (
                    <div key={trophy.id} className="bg-[#12151a] border border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-4">
                      <div className="flex items-start justify-between">
                        <div className={`w-11 h-11 rounded-lg border flex items-center justify-center ${vis.iconCls}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[#0b0d10] border border-zinc-800 text-zinc-400">{trophy.season}</span>
                      </div>
                      {isEditing ? (
                        <div className="space-y-2 text-xs">
                          <input value={draftName} onChange={(e) => setDraftName(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" placeholder="Custom-Name" />
                          <input value={draftPlaque} onChange={(e) => setDraftPlaque(e.target.value)} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-200" placeholder="Plakette (z. B. Final-Held)" />
                          <div className="flex gap-1.5">
                            <button onClick={() => commitEdit(trophy.id)} className="px-3 py-1 rounded bg-emerald-700 text-white inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Speichern</button>
                            <button onClick={() => setEditingId(null)} className="px-2.5 py-1 rounded border border-zinc-700 text-zinc-400 inline-flex items-center gap-1"><X className="w-3.5 h-3.5" /> Abbrechen</button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-zinc-100">{trophy.customName}</div>
                          <div className="text-xs text-zinc-400">{trophy.competitionName}</div>
                          <div className="text-[11px] text-zinc-500">{trophy.clubName} • {trophy.wonDate}</div>
                          {trophy.plaqueNote && <div className="mt-1 px-2.5 py-1 rounded bg-[#0b0d10] border border-zinc-800 text-[11px] text-zinc-300">{trophy.plaqueNote}</div>}
                        </div>
                      )}
                      {!isEditing && (
                        <div className="flex justify-end pt-2 border-t border-zinc-800">
                          <button onClick={() => { setEditingId(trophy.id); setDraftName(trophy.customName); setDraftPlaque(trophy.plaqueNote ?? ''); }} className="text-xs text-zinc-300 hover:text-white inline-flex items-center gap-1">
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

          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-300">Standard-Trophäen (Katalog)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {STANDARD_TROPHIES_CATALOG.map((item) => {
                const vis = getTrophyVisual(item.icon);
                const Icon = vis.Icon;
                const wins = wonCountByComp(item.competitionId);
                return (
                  <div key={item.competitionId} className={`rounded-xl border p-3.5 flex items-center gap-3 ${wins > 0 ? 'bg-[#12151a] border-zinc-600' : 'bg-[#0b0d10] border-zinc-800 opacity-75'}`}>
                    <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${wins > 0 ? vis.iconCls : 'bg-zinc-900 border-zinc-800 text-zinc-500'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-zinc-100 truncate">{item.title}</div>
                      <div className="text-[11px] text-zinc-500 truncate">{item.subtitle}</div>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">{wins}×</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {subTab === 'history' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5"><Flame className="w-4 h-4 text-rose-400" /> Dynamische Rivalitäten</h3>
            {rivalries.length === 0 ? (
              <div className="text-zinc-500">Noch keine ausgeprägten Rivalitäten gespeichert.</div>
            ) : (
              <div className="space-y-2">
                {rivalries.map((r) => (
                  <div key={r.opponentClubId} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-3 space-y-1">
                    <div className="flex justify-between font-semibold text-zinc-100">
                      <span>{gameState.clubs[r.opponentClubId]?.name ?? r.opponentClubId} ({r.label})</span>
                      <span className="text-rose-400">{r.intensity}/100</span>
                    </div>
                    <div className="text-zinc-400">Bilanz: {r.wins} S • {r.draws} U • {r.losses} N</div>
                    {r.notes[0] && <div className="text-[11px] text-zinc-500">{r.notes[0]}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2.5 text-xs">
            <h3 className="text-sm font-semibold text-zinc-100">Vereinsrekorde</h3>
            <div className="flex justify-between py-2 border-b border-zinc-800"><span className="text-zinc-500">Höchster Sieg</span><span className="text-zinc-100">{records?.biggestWin ? `${records.biggestWin.score} vs ${records.biggestWin.opponentName}` : '–'}</span></div>
            <div className="flex justify-between py-2 border-b border-zinc-800"><span className="text-zinc-500">Höchste Niederlage</span><span className="text-zinc-100">{records?.biggestLoss ? `${records.biggestLoss.score} vs ${records.biggestLoss.opponentName}` : '–'}</span></div>
            <div className="flex justify-between py-2 border-b border-zinc-800"><span className="text-zinc-500">Längste Serie ungeschlagen</span><span className="text-zinc-100">{records?.longestUnbeaten ?? 0} Spiele</span></div>
            <div className="flex justify-between py-2"><span className="text-zinc-500">Aktuelle Serie ungeschlagen</span><span className="text-zinc-100">{records?.currentUnbeaten ?? 0} Spiele</span></div>
          </div>
        </div>
      )}

      {subTab === 'awards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-zinc-100">Saison-Rückblick & Awards</h3>
            {awards.length === 0 ? (
              <div className="text-zinc-500">Wird automatisch am Ende jeder Saison erzeugt (Elf des Jahres, Trainer des Jahres, Top-/Flop-Transfer).</div>
            ) : (
              awards.map((aw) => (
                <div key={aw.season} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-3 space-y-1">
                  <div className="font-semibold text-zinc-100">Saison {aw.season}</div>
                  <div className="text-zinc-300">Trainer des Jahres: {aw.coachOfTheYear.name} ({aw.coachOfTheYear.clubName})</div>
                  <div className="text-emerald-400">Topspieler: {aw.topTransfer.playerName} – {aw.topTransfer.note}</div>
                  <div className="text-rose-400">Flop-Transfer: {aw.flopTransfer.playerName} ({aw.flopTransfer.clubName})</div>
                </div>
              ))
            )}
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-zinc-100">Hall of Fame</h3>
            {hof.length === 0 ? (
              <div className="text-zinc-500">Noch keine Einträge. Nach dem ersten Saisonwechsel füllt sich die Ruhmeshalle automatisch.</div>
            ) : (
              hof.map((h) => (
                <div key={h.id} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-3">
                  <div className="font-semibold text-zinc-100">{h.title}</div>
                  <div className="text-zinc-400">{h.subtitle}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

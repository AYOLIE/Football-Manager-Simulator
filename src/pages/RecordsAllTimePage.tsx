import React, { useMemo, useState } from 'react';
import { BarChart3, Flame, Trophy } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { ClubBadge, formatEuro } from '../components/Shared';

export const RecordsAllTimePage: React.FC = () => {
  const { gameState } = useGame();
  const [tierFilter, setTierFilter] = useState<'ALL' | 1 | 2 | 3 | 4>('ALL');

  if (!gameState) return null;
  const userClubId = gameState.manager.currentClubId;
  const records = gameState.clubRecords;
  const rivalries = Object.values(gameState.rivalries ?? {}).sort((a, b) => b.intensity - a.intensity);

  const allTimeRows = useMemo(() => {
    const raw = gameState.allTimeTable ?? [];
    return raw
      .filter((r) => tierFilter === 'ALL' || r.leagueTierSnapshot === tierFilter)
      .sort((a, b) => b.points - a.points || (b.goalsFor - b.goalsAgainst) - (a.goalsFor - a.goalsAgainst));
  }, [gameState.allTimeTable, tierFilter]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-zinc-400" /> Vereins-Rekorde & Ewige Tabelle
        </h2>
        <p className="text-xs text-zinc-500">
          Historische Bestmarken deines Vereins sowie die fortlaufende Ewige Tabelle aller deutschen Ligen.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2 text-xs">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5 mb-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Vereins-Rekorde
          </h3>
          <div className="flex justify-between py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Höchster Sieg</span>
            <span className="text-zinc-100 font-medium">{records?.biggestWin ? `${records.biggestWin.score} vs ${records.biggestWin.opponentName} (${records.biggestWin.date})` : '–'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Höchste Niederlage</span>
            <span className="text-zinc-100 font-medium">{records?.biggestLoss ? `${records.biggestLoss.score} vs ${records.biggestLoss.opponentName} (${records.biggestLoss.date})` : '–'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Rekord-Zugang</span>
            <span className="text-emerald-400 font-medium">{records?.recordSigning ? `${records.recordSigning.playerName} (${formatEuro(records.recordSigning.fee)})` : '–'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Längste Serie ungeschlagen</span>
            <span className="text-zinc-100 font-medium">{records?.longestUnbeaten ?? 0} Spiele</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-zinc-500">Aktuelle Serie ungeschlagen</span>
            <span className="text-zinc-100 font-medium">{records?.currentUnbeaten ?? 0} Spiele</span>
          </div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-rose-400" /> Rivalitäten
          </h3>
          {rivalries.length === 0 ? (
            <div className="text-zinc-500">Noch keine ausgeprägten Rivalitäten.</div>
          ) : (
            rivalries.slice(0, 5).map((r) => (
              <div key={r.opponentClubId} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-2.5">
                <div className="flex justify-between font-semibold text-zinc-100">
                  <span>{gameState.clubs[r.opponentClubId]?.name ?? r.opponentClubId} ({r.label})</span>
                  <span className="text-rose-400">{r.intensity}/100</span>
                </div>
                <div className="text-zinc-400">Bilanz: {r.wins} S • {r.draws} U • {r.losses} N</div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Ewige Tabelle */}
      <section className="bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-200">Ewige Tabelle (Deutschland)</h3>
          <div className="flex flex-wrap gap-1 text-[11px]">
            {([
              ['ALL', 'Alle Ligen'],
              [1, '1. BL'],
              [2, '2. BL'],
              [3, '3. Liga'],
              [4, 'Regionalligen'],
            ] as const).map(([val, lbl]) => (
              <button
                key={String(val)}
                onClick={() => setTierFilter(val)}
                className={`px-2.5 py-1 rounded border ${tierFilter === val ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] sticky top-0 border-b border-zinc-800">
              <tr>
                <th className="py-2 px-3 text-center w-10">#</th>
                <th className="py-2 px-3 text-left">Verein</th>
                <th className="py-2 px-2 text-center">Sais.</th>
                <th className="py-2 px-2 text-center">Sp</th>
                <th className="py-2 px-2 text-center">S</th>
                <th className="py-2 px-2 text-center">U</th>
                <th className="py-2 px-2 text-center">N</th>
                <th className="py-2 px-2 text-center">Tore</th>
                <th className="py-2 px-2 text-center">TD</th>
                <th className="py-2 px-2 text-center">Titel</th>
                <th className="py-2 px-3 text-right">Pkt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {allTimeRows.slice(0, 60).map((row, idx) => {
                const c = gameState.clubs[row.clubId];
                if (!c) return null;
                const isMine = row.clubId === userClubId;
                return (
                  <tr key={row.clubId} className={isMine ? 'bg-emerald-950/30 font-semibold' : 'hover:bg-zinc-900/70'}>
                    <td className="py-2 px-3 text-center text-zinc-400">{idx + 1}</td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} badgeUrl={c.badgeUrl} size="sm" />
                        <span className="text-zinc-100">{c.name}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center text-zinc-400">{row.seasons}</td>
                    <td className="py-2 px-2 text-center text-zinc-300">{row.played}</td>
                    <td className="py-2 px-2 text-center text-zinc-300">{row.won}</td>
                    <td className="py-2 px-2 text-center text-zinc-400">{row.drawn}</td>
                    <td className="py-2 px-2 text-center text-zinc-400">{row.lost}</td>
                    <td className="py-2 px-2 text-center text-zinc-400">{row.goalsFor}:{row.goalsAgainst}</td>
                    <td className="py-2 px-2 text-center text-zinc-300">{row.goalsFor - row.goalsAgainst}</td>
                    <td className="py-2 px-2 text-center text-amber-300">{row.titles || '–'}</td>
                    <td className="py-2 px-3 text-right font-semibold text-zinc-100">{row.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

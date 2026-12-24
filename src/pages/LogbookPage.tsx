import React, { useMemo, useState } from 'react';
import { Archive, BookOpen, Download } from 'lucide-react';
import type { LogbookCategory } from '../types';
import { useGame } from '../store/gameStore';

const CATEGORIES: { id: LogbookCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Alle' },
  { id: 'KARRIERE', label: 'Karriere' },
  { id: 'TRANSFER', label: 'Transfers' },
  { id: 'BOARD', label: 'Vorstand & Ultimaten' },
  { id: 'TITEL', label: 'Titel' },
  { id: 'REKORD', label: 'Rekorde' },
  { id: 'POKALE_TURNIERE', label: 'Turniere' },
];

export const LogbookPage: React.FC = () => {
  const { gameState, exportSeasonArchiveJson } = useGame();
  const [subTab, setSubTab] = useState<'chronik' | 'archiv'>('chronik');
  const [filter, setFilter] = useState<LogbookCategory | 'ALL'>('ALL');
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>('');
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('de-bl1');

  if (!gameState) return null;

  const entries = gameState.logbook.filter((e) => filter === 'ALL' || e.category === filter);
  const archiveList = gameState.seasonArchive ?? [];
  const activeArchive = useMemo(
    () => archiveList.find((a) => a.id === selectedArchiveId) ?? archiveList[0] ?? null,
    [archiveList, selectedArchiveId]
  );

  const availableArchiveLeagues = activeArchive ? Object.values(activeArchive.leagues) : [];
  const activeLeagueSnap = activeArchive
    ? activeArchive.leagues[selectedLeagueId] ?? availableArchiveLeagues[0] ?? null
    : null;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            {subTab === 'chronik' ? (
              <BookOpen className="w-4 h-4 text-zinc-400" />
            ) : (
              <Archive className="w-4 h-4 text-zinc-400" />
            )}
            {subTab === 'chronik' ? 'Save-Logbuch & Chronik' : 'Saison-Archiv (JSON-Snapshots)'}
          </h2>
          <p className="text-xs text-zinc-500">
            {subTab === 'chronik'
              ? 'Alle Verpflichtungen, Verkäufe, Beförderungen, Sanktionen, Ultimaten, Titel und Rekorde.'
              : 'Archivierte Abschluss-Tabellen, Torschützen und Pokalsieger jedes Jahrgangs.'}
          </p>
        </div>

        <div className="flex gap-1 text-xs">
          <button
            onClick={() => setSubTab('chronik')}
            className={`px-3 py-1.5 rounded border font-medium ${
              subTab === 'chronik'
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'bg-[#12151a] text-zinc-400 border-zinc-800 hover:text-zinc-100'
            }`}
          >
            Chronik & Logbuch
          </button>
          <button
            onClick={() => setSubTab('archiv')}
            className={`px-3 py-1.5 rounded border font-medium ${
              subTab === 'archiv'
                ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                : 'bg-[#12151a] text-zinc-400 border-zinc-800 hover:text-zinc-100'
            }`}
          >
            Saison-Archiv ({archiveList.length})
          </button>
        </div>
      </div>

      {subTab === 'chronik' ? (
        <>
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setFilter(c.id)}
                className={`px-2.5 py-1 rounded border text-xs font-medium ${
                  filter === c.id
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                    : 'bg-[#12151a] text-zinc-400 border-zinc-800 hover:text-zinc-100'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {entries.length === 0 ? (
              <div className="bg-[#12151a] border border-zinc-800 rounded p-8 text-center text-xs text-zinc-500">
                Keine Einträge in dieser Kategorie.
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-[#12151a] border border-zinc-800 rounded p-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-sm bg-[#0b0d10] text-zinc-300 border border-zinc-800">
                      {entry.category}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {entry.date} • Saison {entry.season}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-100 mt-1.5">{entry.title}</h3>
                  <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{entry.description}</p>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {archiveList.length > 0 && (
                <>
                  <select
                    value={activeArchive?.id ?? ''}
                    onChange={(e) => setSelectedArchiveId(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                  >
                    {archiveList.map((a) => (
                      <option key={a.id} value={a.id}>
                        Saison {a.season} ({a.userClubName ?? 'Vereinslos'})
                      </option>
                    ))}
                  </select>
                  <select
                    value={activeLeagueSnap?.leagueId ?? ''}
                    onChange={(e) => setSelectedLeagueId(e.target.value)}
                    className="px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                  >
                    {availableArchiveLeagues.map((lg) => (
                      <option key={lg.leagueId} value={lg.leagueId}>
                        {lg.leagueName}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {activeArchive && (
                <button
                  onClick={() => void exportSeasonArchiveJson(activeArchive.id)}
                  className="px-3 py-1.5 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Jahrgang als JSON exportieren
                </button>
              )}
              <button
                onClick={() => void exportSeasonArchiveJson('__LIVE__')}
                className="px-3 py-1.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-medium inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Aktuellen Saisonstand als JSON-Snapshot
              </button>
            </div>
          </div>

          {!activeArchive ? (
            <div className="bg-[#12151a] border border-zinc-800 rounded p-8 text-center text-xs text-zinc-500">
              Noch keine abgeschlossene Saison archiviert. Beim Saisonwechsel wird automatisch ein vollständiger JSON-Snapshot mit Abschlusstabelle, Torschützen und Pokalsiegern gespeichert.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              {/* Abschlusstabelle */}
              <section className="lg:col-span-7 bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
                <div className="px-4 py-2.5 bg-[#0b0d10] border-b border-zinc-800 flex items-center justify-between">
                  <span className="font-semibold text-zinc-200">
                    Abschlusstabelle — {activeLeagueSnap?.leagueName} ({activeArchive.season})
                  </span>
                  {activeLeagueSnap?.championClubName && (
                    <span className="text-[11px] text-amber-300">
                      Meister: {activeLeagueSnap.championClubName}
                    </span>
                  )}
                </div>
                <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] border-b border-zinc-800 sticky top-0">
                      <tr>
                        <th className="py-2 px-2 text-center w-8">#</th>
                        <th className="py-2 px-2 text-left">Verein</th>
                        <th className="py-2 px-1.5 text-center">Sp</th>
                        <th className="py-2 px-1.5 text-center">S/U/N</th>
                        <th className="py-2 px-1.5 text-center">TD</th>
                        <th className="py-2 px-2 text-right">Pkt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {(activeLeagueSnap?.finalTable ?? []).map((r) => (
                        <tr
                          key={r.clubId}
                          className={r.clubId === activeArchive.userClubId ? 'bg-zinc-800/70 font-semibold' : ''}
                        >
                          <td className="py-1.5 px-2 text-center font-mono text-zinc-400">{r.rank}</td>
                          <td className="py-1.5 px-2 text-zinc-100">{r.clubName}</td>
                          <td className="py-1.5 px-1.5 text-center text-zinc-400">{r.played}</td>
                          <td className="py-1.5 px-1.5 text-center text-zinc-400 font-mono">
                            {r.won}/{r.drawn}/{r.lost}
                          </td>
                          <td className="py-1.5 px-1.5 text-center font-mono text-zinc-300">
                            {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono font-semibold text-zinc-100">
                            {r.points}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Torschützen & Pokalsieger */}
              <div className="lg:col-span-5 space-y-4">
                <section className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#0b0d10] border-b border-zinc-800 font-semibold text-zinc-200">
                    Torschützen Top 10 ({activeLeagueSnap?.leagueName})
                  </div>
                  {(activeLeagueSnap?.topScorers ?? []).length === 0 ? (
                    <div className="p-4 text-zinc-500">Keine Tore erfasst.</div>
                  ) : (
                    <div className="divide-y divide-zinc-800/70">
                      {activeLeagueSnap?.topScorers.map((sc) => (
                        <div key={sc.playerId} className="px-4 py-1.5 flex items-center justify-between gap-2">
                          <div className="truncate">
                            <span className="font-mono text-zinc-500 mr-1.5">{sc.rank}.</span>
                            <span className="text-zinc-100 font-medium">{sc.playerName}</span>
                            <span className="text-[10px] text-zinc-500 ml-1">({sc.clubName})</span>
                          </div>
                          <span className="font-mono font-semibold text-zinc-100 shrink-0">
                            {sc.goals} T
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#0b0d10] border-b border-zinc-800 font-semibold text-zinc-200">
                    Pokalsieger & Turniere ({activeArchive.season})
                  </div>
                  <div className="divide-y divide-zinc-800/70 max-h-60 overflow-y-auto">
                    {activeArchive.cupWinners.map((cw) => (
                      <div key={cw.tournamentId} className="px-4 py-1.5 flex items-center justify-between gap-2">
                        <span className="text-zinc-300 truncate">{cw.tournamentName}</span>
                        <span className="text-zinc-100 font-medium text-right truncate">
                          {cw.winnerName ?? 'Offen'}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

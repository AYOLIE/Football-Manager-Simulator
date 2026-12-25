import React, { useMemo, useState } from 'react';
import { Award, BarChart3, Flame, Newspaper, Trophy } from 'lucide-react';
import type { AllTimeSplitStats } from '../types';
import { useGame } from '../store/gameStore';
import { ClubBadge, formatEuro } from '../components/Shared';

function sumSplits(a?: AllTimeSplitStats, b?: AllTimeSplitStats): AllTimeSplitStats {
  const x = a ?? { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
  const y = b ?? { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 };
  return {
    played: x.played + y.played,
    won: x.won + y.won,
    drawn: x.drawn + y.drawn,
    lost: x.lost + y.lost,
    goalsFor: x.goalsFor + y.goalsFor,
    goalsAgainst: x.goalsAgainst + y.goalsAgainst,
    points: x.points + y.points,
  };
}

export const RecordsAllTimePage: React.FC = () => {
  const { gameState } = useGame();
  const [tierFilter, setTierFilter] = useState<'ALL' | 1 | 2 | 3 | 4>('ALL');
  const [venueFilter, setVenueFilter] = useState<'ALL' | 'HOME' | 'AWAY'>('ALL');
  const [seasonFilter, setSeasonFilter] = useState<string>('ALL');

  if (!gameState) return null;
  const userClubId = gameState.manager.currentClubId;
  const records = gameState.clubRecords;
  const rivalries = Object.values(gameState.rivalries ?? {}).sort((a, b) => b.intensity - a.intensity);
  const milestones = gameState.milestones ?? [];
  const columns = gameState.mediaColumns ?? [];

  const availableSeasons = useMemo(() => {
    const set = new Set<string>();
    for (const row of gameState.allTimeTable ?? []) {
      for (const s of Object.keys(row.bySeason ?? {})) set.add(s);
    }
    return Array.from(set).sort().reverse();
  }, [gameState.allTimeTable]);

  const allTimeRows = useMemo(() => {
    const raw = gameState.allTimeTable ?? [];
    return raw
      .filter((r) => tierFilter === 'ALL' || r.leagueTierSnapshot === tierFilter)
      .map((r) => {
        let split: AllTimeSplitStats;
        if (seasonFilter !== 'ALL') {
          const se = r.bySeason?.[seasonFilter];
          if (venueFilter === 'HOME') split = se?.home ?? sumSplits();
          else if (venueFilter === 'AWAY') split = se?.away ?? sumSplits();
          else split = sumSplits(se?.home, se?.away);
        } else if (venueFilter === 'HOME') {
          split = r.home ?? sumSplits();
        } else if (venueFilter === 'AWAY') {
          split = r.away ?? sumSplits();
        } else {
          split = {
            played: r.played,
            won: r.won,
            drawn: r.drawn,
            lost: r.lost,
            goalsFor: r.goalsFor,
            goalsAgainst: r.goalsAgainst,
            points: r.points,
          };
        }
        return { base: r, stats: split };
      })
      .sort(
        (a, b) =>
          b.stats.points - a.stats.points ||
          (b.stats.goalsFor - b.stats.goalsAgainst) - (a.stats.goalsFor - a.stats.goalsAgainst)
      );
  }, [gameState.allTimeTable, tierFilter, venueFilter, seasonFilter]);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-zinc-400" /> Vereins-Rekorde, Meilensteine & Ewige Tabelle
        </h2>
        <p className="text-xs text-zinc-500">
          Bestmarken mit Wettbewerbs-Kontext, Meilensteine, Presse-Kolumnen sowie die Ewige Tabelle mit Saison- & Heim/Auswärts-Filter.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2 text-xs">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5 mb-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Vereins-Rekorde (mit Kontext)
          </h3>
          <div className="flex justify-between gap-2 py-2 border-b border-zinc-800">
            <span className="text-zinc-500 shrink-0">Höchster Sieg</span>
            <span className="text-zinc-100 font-medium text-right">
              {records?.biggestWin
                ? `${records.biggestWin.score} vs ${records.biggestWin.opponentName} • ${[records.biggestWin.competitionName, records.biggestWin.venue, records.biggestWin.season].filter(Boolean).join(', ') || records.biggestWin.date}`
                : '–'}
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2 border-b border-zinc-800">
            <span className="text-zinc-500 shrink-0">Höchste Niederlage</span>
            <span className="text-zinc-100 font-medium text-right">
              {records?.biggestLoss
                ? `${records.biggestLoss.score} vs ${records.biggestLoss.opponentName} • ${[records.biggestLoss.competitionName, records.biggestLoss.venue, records.biggestLoss.season].filter(Boolean).join(', ') || records.biggestLoss.date}`
                : '–'}
            </span>
          </div>
          <div className="flex justify-between gap-2 py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Zuschauerrekord</span>
            <span className="text-zinc-100 font-medium text-right">
              {records?.recordAttendance
                ? `${records.recordAttendance.attendance.toLocaleString('de-DE')} vs ${records.recordAttendance.opponentName} (${records.recordAttendance.competitionName ?? 'Liga'})`
                : '–'}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Rekord-Zugang / -Verkauf</span>
            <span className="text-emerald-400 font-medium text-right">
              {records?.recordSigning ? `${records.recordSigning.playerName} (${formatEuro(records.recordSigning.fee)})` : '–'}
              {' / '}
              {records?.recordSale ? `${records.recordSale.playerName} (${formatEuro(records.recordSale.fee)})` : '–'}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-zinc-800">
            <span className="text-zinc-500">Längste Siegesserie / Ungeschlagen</span>
            <span className="text-zinc-100 font-medium">
              {records?.longestWinStreak ?? 0} S. / {records?.longestUnbeaten ?? 0} Sp.
            </span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-zinc-500">Pflichtspiele im Amt</span>
            <span className="text-zinc-100 font-medium">{records?.managerMatchesCount ?? 0}</span>
          </div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2.5 text-xs">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-rose-400" /> Rivalitäten
          </h3>
          {rivalries.length === 0 ? (
            <div className="text-zinc-500">Noch keine ausgeprägten Rivalitäten.</div>
          ) : (
            rivalries.slice(0, 5).map((r) => (
              <div key={r.opponentClubId} className="rounded-sm bg-[#0b0d10] border border-zinc-800 p-2.5">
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

      {/* Historische Meilensteine & Medien-Kolumnen */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2.5">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-zinc-400" /> Historische Meilensteine
          </h3>
          {milestones.length === 0 ? (
            <div className="text-zinc-500">Noch keine Jubiläen oder Debüts (z. B. 100. Spiel, Debüt mit 17).</div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {milestones.slice(0, 12).map((m) => (
                <div key={m.id} className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2">
                  <div className="font-semibold text-zinc-100">{m.title}</div>
                  <div className="text-[11px] text-zinc-400">{m.description} ({m.season})</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2.5">
          <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
            <Newspaper className="w-4 h-4 text-zinc-400" /> Medien-Kolumnen & Pressestimmen
          </h3>
          {columns.length === 0 ? (
            <div className="text-zinc-500">Erste Kolumnen erscheinen nach den ersten Spieltagen.</div>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {columns.slice(0, 8).map((c) => (
                <div key={c.id} className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2 space-y-0.5">
                  <div className="flex justify-between text-[10px] text-zinc-500">
                    <span>{c.outletName} • ST {c.matchday}</span>
                    <span>{c.tone}</span>
                  </div>
                  <div className="font-semibold text-zinc-100">{c.headline}</div>
                  <div className="text-[11px] text-zinc-400">{c.body}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ewige Tabelle mit Liga-, Ort- & Saison-Filter */}
      <section className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
        <div className="p-4 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-zinc-200">Ewige Tabelle (Deutschland)</h3>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <div className="flex flex-wrap gap-1">
              {([
                ['ALL', 'Alle'],
                [1, '1. BL'],
                [2, '2. BL'],
                [3, '3. Liga'],
                [4, 'RL'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={String(val)}
                  onClick={() => setTierFilter(val)}
                  className={`px-2 py-1 rounded-sm border ${tierFilter === val ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex gap-1 border-l border-zinc-800 pl-2">
              {([
                ['ALL', 'Gesamt'],
                ['HOME', 'Heim'],
                ['AWAY', 'Auswärts'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={val}
                  onClick={() => setVenueFilter(val)}
                  className={`px-2 py-1 rounded-sm border ${venueFilter === val ? 'bg-zinc-200 text-zinc-950 border-zinc-200' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <select
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value)}
              className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-200"
            >
              <option value="ALL">Alle Saisons</option>
              {availableSeasons.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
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
              {allTimeRows.slice(0, 60).map(({ base, stats }, idx) => {
                const c = gameState.clubs[base.clubId];
                if (!c) return null;
                const isMine = base.clubId === userClubId;
                return (
                  <tr key={base.clubId} className={isMine ? 'bg-emerald-950/30 font-semibold' : 'hover:bg-zinc-900/70'}>
                    <td className="py-2 px-3 text-center text-zinc-400">{idx + 1}</td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2">
                        <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} badgeUrl={c.badgeUrl} size="sm" />
                        <span className="text-zinc-100">{c.name}</span>
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center text-zinc-400">{base.seasons}</td>
                    <td className="py-2 px-2 text-center text-zinc-300">{stats.played}</td>
                    <td className="py-2 px-2 text-center text-zinc-300">{stats.won}</td>
                    <td className="py-2 px-2 text-center text-zinc-400">{stats.drawn}</td>
                    <td className="py-2 px-2 text-center text-zinc-400">{stats.lost}</td>
                    <td className="py-2 px-2 text-center text-zinc-400">{stats.goalsFor}:{stats.goalsAgainst}</td>
                    <td className="py-2 px-2 text-center text-zinc-300">{stats.goalsFor - stats.goalsAgainst}</td>
                    <td className="py-2 px-2 text-center text-amber-300">{base.titles || '–'}</td>
                    <td className="py-2 px-3 text-right font-semibold text-zinc-100">{stats.points}</td>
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

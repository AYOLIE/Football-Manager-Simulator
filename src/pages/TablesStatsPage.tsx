import React, { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { League } from '../types';
import { useGame } from '../store/gameStore';
import { advanceTournamentNextRound, getLeaguePlayerLeaderboards } from '../engine';
import { ClubBadge } from '../components/Shared';

type SubTab = 'tabelle' | 'torjaeger' | 'assists' | 'zunull' | 'karten';

interface TableZoneInfo {
  rowCls: string;
  badge?: string;
  badgeCls?: string;
  legendKey?: string;
  legendLabel?: string;
  swatchCls?: string;
}

function getTableZoneInfo(league: League, rank: number, totalTeams: number): TableZoneInfo {
  // Europapokal-Plätze in Top-Ligen (Tier 1)
  if (league.tier === 1) {
    const { cl, el, ecl } = league.euroSlots;
    if (cl > 0 && rank <= cl) {
      return {
        rowCls: 'border-l-4 border-l-sky-400 bg-sky-950/20',
        badge: rank === 1 ? 'Meister / CL' : 'CL',
        badgeCls: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
        legendKey: 'cl',
        legendLabel: rank === 1 ? 'Champions League (Platz 1 Meister)' : 'Champions League',
        swatchCls: 'bg-sky-400',
      };
    }
    if (el > 0 && rank <= cl + el) {
      return {
        rowCls: 'border-l-4 border-l-orange-400 bg-orange-950/15',
        badge: 'EL',
        badgeCls: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
        legendKey: 'el',
        legendLabel: 'Europa League',
        swatchCls: 'bg-orange-400',
      };
    }
    if (ecl > 0 && rank <= cl + el + ecl) {
      return {
        rowCls: 'border-l-4 border-l-teal-400 bg-teal-950/15',
        badge: 'ECL',
        badgeCls: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
        legendKey: 'ecl',
        legendLabel: 'Conference League',
        swatchCls: 'bg-teal-400',
      };
    }
  }

  // Direkter Aufstieg
  if (league.rules.directPromotionCount > 0 && rank <= league.rules.directPromotionCount) {
    return {
      rowCls: 'border-l-4 border-l-emerald-400 bg-emerald-950/25',
      badge: 'Direkter Aufstieg',
      badgeCls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      legendKey: 'prom-direct',
      legendLabel: 'Direkter Aufstieg',
      swatchCls: 'bg-emerald-400',
    };
  }

  // Aufstiegs-Relegation / Playoff
  if (league.rules.promotionPlayoffRanks.includes(rank)) {
    const label = league.tier === 4 ? 'Aufstiegs-Playoff' : 'Relegation (Aufstieg)';
    return {
      rowCls: 'border-l-4 border-l-lime-400 bg-lime-950/20',
      badge: label,
      badgeCls: 'bg-lime-500/20 text-lime-300 border-lime-500/30',
      legendKey: 'prom-playoff',
      legendLabel: label,
      swatchCls: 'bg-lime-400',
    };
  }

  // Abstiegs-Relegation
  if (league.rules.relegationPlayoffRanks.includes(rank)) {
    return {
      rowCls: 'border-l-4 border-l-amber-500 bg-amber-950/25',
      badge: 'Relegation (Abstieg)',
      badgeCls: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      legendKey: 'rel-playoff',
      legendLabel: 'Relegation (Abstieg)',
      swatchCls: 'bg-amber-500',
    };
  }

  // Direkter Abstieg
  if (league.rules.directRelegationCount > 0 && rank > totalTeams - league.rules.directRelegationCount) {
    return {
      rowCls: 'border-l-4 border-l-rose-500 bg-rose-950/25',
      badge: 'Direkter Abstieg',
      badgeCls: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
      legendKey: 'rel-direct',
      legendLabel: 'Direkter Abstieg',
      swatchCls: 'bg-rose-500',
    };
  }

  return { rowCls: 'border-l-4 border-l-transparent' };
}

export const TablesStatsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const userClub = gameState?.manager.currentClubId ? gameState.clubs[gameState.manager.currentClubId] : null;
  const [selectedCompId, setSelectedCompId] = useState<string>(userClub?.leagueId ?? 'de-bl1');
  const [subTab, setSubTab] = useState<SubTab>('tabelle');

  if (!gameState) return null;

  const isLeague = Boolean(gameState.leagues[selectedCompId]);
  const league = isLeague ? gameState.leagues[selectedCompId] : null;
  const tournament = !isLeague ? gameState.tournaments[selectedCompId] : null;

  const leaderboards = useMemo(
    () => (league ? getLeaguePlayerLeaderboards(league, gameState.clubs, gameState.players) : null),
    [league, gameState.clubs, gameState.players]
  );

  const legendItems = useMemo(() => {
    if (!league) return [];
    const seen = new Set<string>();
    const items: { key: string; label: string; swatchCls: string }[] = [];
    for (let rank = 1; rank <= league.table.length; rank++) {
      const z = getTableZoneInfo(league, rank, league.table.length);
      if (z.legendKey && !seen.has(z.legendKey)) {
        seen.add(z.legendKey);
        items.push({
          key: z.legendKey,
          label: z.legendKey === 'cl' ? 'Champions League (CL)' : z.legendLabel!,
          swatchCls: z.swatchCls!,
        });
      }
    }
    return items;
  }, [league]);

  const formatTeamName = (id: string, isNational: boolean) =>
    isNational
      ? `${gameState.countries[id]?.flagEmoji ?? ''} ${gameState.countries[id]?.name ?? id}`
      : gameState.clubs[id]?.name ?? id;

  const groupOrLpRounds = tournament
    ? tournament.rounds.filter((r) => r.id.includes('-grp-') || r.id.includes('-lp-'))
    : [];
  const knockoutRounds = tournament
    ? tournament.rounds.filter((r) => !r.id.includes('-grp-') && !r.id.includes('-lp-'))
    : [];

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Trophy className="w-5 h-5 text-amber-400" />
          <select
            value={selectedCompId}
            onChange={(e) => {
              setSelectedCompId(e.target.value);
              setSubTab('tabelle');
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-sm font-bold text-white"
          >
            <optgroup label="Deutschland">
              {Object.values(gameState.leagues)
                .filter((l) => l.countryCode === 'DE')
                .map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
            </optgroup>
            <optgroup label="Ausland (Hintergrund-Simulation)">
              {Object.values(gameState.leagues)
                .filter((l) => l.countryCode !== 'DE')
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {gameState.countries[l.countryCode]?.flagEmoji} {l.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Pokale & Turniere">
              {Object.values(gameState.tournaments).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </optgroup>
          </select>
        </div>

        {isLeague && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            {([
              ['tabelle', 'Tabelle'],
              ['torjaeger', 'Torjäger'],
              ['assists', 'Assists'],
              ['zunull', 'Zu-Null-Spiele'],
              ['karten', 'Karten'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSubTab(key)}
                className={`px-3 py-1.5 rounded-lg font-semibold ${
                  subTab === key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {league && subTab === 'tabelle' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-950/90 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3 text-center w-10">#</th>
                  <th className="py-2.5 px-3 text-left">Verein</th>
                  <th className="py-2.5 px-2 text-center" title="Spiele">Sp</th>
                  <th className="py-2.5 px-2 text-center" title="Siege (Wins)">S</th>
                  <th className="py-2.5 px-2 text-center" title="Unentschieden (Draws)">U</th>
                  <th className="py-2.5 px-2 text-center" title="Niederlagen (Losses)">N</th>
                  <th className="py-2.5 px-2 text-center">Tore</th>
                  <th className="py-2.5 px-2 text-center" title="Tordifferenz">TD</th>
                  <th className="py-2.5 px-2 text-center" title="Punkte">Pkt</th>
                  <th className="py-2.5 px-3 text-center">Form</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {league.table.map((row, idx) => {
                  const c = gameState.clubs[row.clubId];
                  if (!c) return null;
                  const rank = idx + 1;
                  const isMine = c.id === userClub?.id;
                  const zone = getTableZoneInfo(league, rank, league.table.length);
                  return (
                    <tr
                      key={row.clubId}
                      className={`${zone.rowCls} ${isMine ? 'ring-1 ring-inset ring-emerald-500/60 bg-emerald-950/35' : 'hover:bg-slate-800/40'}`}
                    >
                      <td className="py-2 px-3 text-center font-bold text-slate-300">{rank}</td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} size="sm" />
                          <span>{c.name}</span>
                          {zone.badge && (
                            <span className={`ml-1 text-[9px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${zone.badgeCls}`}>
                              {zone.badge}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center text-slate-300 font-medium">{row.played}</td>
                      <td className="py-2 px-2 text-center text-emerald-400 font-semibold">{row.won}</td>
                      <td className="py-2 px-2 text-center text-slate-400">{row.drawn}</td>
                      <td className="py-2 px-2 text-center text-rose-400">{row.lost}</td>
                      <td className="py-2 px-2 text-center text-slate-300">{row.goalsFor}:{row.goalsAgainst}</td>
                      <td className={`py-2 px-2 text-center font-semibold ${
                        row.goalDifference > 0 ? 'text-emerald-300' : row.goalDifference < 0 ? 'text-rose-300' : 'text-slate-400'
                      }`}>
                        {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                      </td>
                      <td className="py-2 px-2 text-center font-black text-white">{row.points}</td>
                      <td className="py-2 px-3 text-center">
                        <div className="inline-flex gap-1">
                          {row.form.map((res, i) => (
                            <span
                              key={i}
                              className={`w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center ${
                                res === 'W' ? 'bg-emerald-600 text-white' : res === 'D' ? 'bg-amber-600 text-white' : 'bg-rose-600 text-white'
                              }`}
                            >
                              {res === 'W' ? 'S' : res === 'D' ? 'U' : 'N'}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Color Legend Bar */}
          <div className="p-3 bg-slate-950/90 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-300">
            <div className="flex flex-wrap items-center gap-3">
              {legendItems.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5">
                  <span className={`w-3 h-3 rounded-sm ${item.swatchCls}`} />
                  {item.label}
                </span>
              ))}
            </div>
            {league.tier === 4 && (
              <span className="text-slate-400">
                {league.rules.regionalligaChampionMode === 'DIRECT'
                  ? 'Meister steigt direkt in die 3. Liga auf.'
                  : 'Meister spielt Aufstiegs-Playoff gegen Partner-Regionalliga.'}
              </span>
            )}
          </div>
        </div>
      )}

      {league && leaderboards && subTab !== 'tabelle' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3 text-center w-10">#</th>
                <th className="py-2.5 px-3 text-left">Spieler</th>
                <th className="py-2.5 px-3 text-left">Verein</th>
                <th className="py-2.5 px-2 text-center">Pos</th>
                <th className="py-2.5 px-2 text-center">Sp</th>
                <th className="py-2.5 px-3 text-right">
                  {subTab === 'torjaeger'
                    ? 'Tore'
                    : subTab === 'assists'
                      ? 'Assists'
                      : subTab === 'zunull'
                        ? 'Zu-Null'
                        : 'G / GR / R'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {(subTab === 'torjaeger'
                ? leaderboards.scorers
                : subTab === 'assists'
                  ? leaderboards.assists
                  : subTab === 'zunull'
                    ? leaderboards.cleanSheets
                    : leaderboards.cards
              ).map((p, i) => (
                <tr key={p.id} className="hover:bg-slate-800/40">
                  <td className="py-2 px-3 text-center text-slate-400 font-bold">{i + 1}</td>
                  <td className="py-2 px-3 font-semibold text-white">
                    {gameState.countries[p.nationalityCode]?.flagEmoji} {p.firstName} {p.lastName}
                  </td>
                  <td className="py-2 px-3 text-slate-300">{p.clubId ? gameState.clubs[p.clubId]?.name : '-'}</td>
                  <td className="py-2 px-2 text-center text-emerald-300 font-bold">{p.primaryPosition}</td>
                  <td className="py-2 px-2 text-center text-slate-400">{p.seasonStats.appearances}</td>
                  <td className="py-2 px-3 text-right font-black text-amber-300">
                    {subTab === 'torjaeger'
                      ? p.seasonStats.goals
                      : subTab === 'assists'
                        ? p.seasonStats.assists
                        : subTab === 'zunull'
                          ? p.seasonStats.cleanSheets
                          : `${p.seasonStats.yellowCards} / ${p.seasonStats.yellowRedCards} / ${p.seasonStats.redCards}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tournament && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-white">{tournament.name}</h3>
              <p className="text-xs text-slate-400">
                {tournament.isNationalTeam ? 'Nationalmannschafts-Turnier' : 'Vereinswettbewerb'}
                {tournament.lowerTierHasHomeRight && ' • Unterklassiges Team genießt automatisch Heimrecht!'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-semibold">
                {tournament.participantIds.length} Teilnehmer
              </span>
              {!tournament.winnerId && (
                <button
                  onClick={() => {
                    updateState((prev) => advanceTournamentNextRound(prev, tournament.id), false);
                    showToast(`Nächste Runde in ${tournament.name} simuliert!`, 'success');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  Nächste Runde simulieren
                </button>
              )}
            </div>
          </div>

          {tournament.winnerId && (
            <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/50 text-amber-200 text-sm font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              Turniersieger: {formatTeamName(tournament.winnerId, tournament.isNationalTeam)}
            </div>
          )}

          {/* Group Stage + Knockout Tree side-by-side layout */}
          {tournament.groups && tournament.groups.length > 0 ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Left: Gruppenphase (Tabellen + Gruppen-Spielstände) */}
              <div className="xl:col-span-7 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                  Gruppenphase (Tabellen & Spielstände)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {tournament.groups.map((grp) => {
                    const grpFixtures = groupOrLpRounds.flatMap((r) =>
                      r.fixtures.filter((f) => f.groupId === grp.id)
                    );
                    return (
                      <div key={grp.id} className="bg-slate-950/85 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
                        <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-400">{grp.name}</span>
                          <span className="text-[10px] text-slate-400">Top 2 → K.O.</span>
                        </div>
                        <table className="w-full text-[11px]">
                          <thead className="text-slate-400 border-b border-slate-800/60">
                            <tr>
                              <th className="py-1.5 px-2 text-left">Team</th>
                              <th className="py-1.5 px-1 text-center">Sp</th>
                              <th className="py-1.5 px-1 text-center">S</th>
                              <th className="py-1.5 px-1 text-center">U</th>
                              <th className="py-1.5 px-1 text-center">N</th>
                              <th className="py-1.5 px-1 text-center">TD</th>
                              <th className="py-1.5 px-2 text-center">Pkt</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/50">
                            {grp.table.map((r, i) => (
                              <tr key={r.clubId} className={i < 2 ? 'border-l-2 border-l-emerald-400 bg-emerald-950/20' : ''}>
                                <td className="py-1 px-2 text-white font-semibold truncate max-w-[110px]">
                                  {formatTeamName(r.clubId, tournament.isNationalTeam)}
                                </td>
                                <td className="py-1 px-1 text-center text-slate-400">{r.played}</td>
                                <td className="py-1 px-1 text-center text-emerald-400">{r.won}</td>
                                <td className="py-1 px-1 text-center text-slate-400">{r.drawn}</td>
                                <td className="py-1 px-1 text-center text-rose-400">{r.lost}</td>
                                <td className="py-1 px-1 text-center text-slate-300">
                                  {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                                </td>
                                <td className="py-1 px-2 text-center font-black text-amber-300">{r.points}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {/* Group Match Results */}
                        <div className="p-2 bg-slate-900/60 border-t border-slate-800 space-y-1">
                          {grpFixtures.map((f) => (
                            <div key={f.id} className="text-[10px] flex items-center justify-between gap-1 text-slate-300">
                              <span className="text-slate-500 font-mono w-6">ST{f.matchday}</span>
                              <span className="truncate flex-1">{formatTeamName(f.homeClubId, tournament.isNationalTeam)}</span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-950 font-bold text-amber-300">
                                {f.played ? `${f.homeScore}:${f.awayScore}` : '–'}
                              </span>
                              <span className="truncate flex-1 text-right">{formatTeamName(f.awayClubId, tournament.isNationalTeam)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right: K.O.-Baum */}
              <div className="xl:col-span-5 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-amber-400">
                  K.O.-Baum (Finalrunde)
                </h4>
                {knockoutRounds.length > 0 ? (
                  <div className="space-y-3">
                    {knockoutRounds.map((round) => (
                      <div key={round.id} className="bg-slate-950/85 border border-slate-800 rounded-xl p-3 space-y-2">
                        <div className="text-[11px] font-bold text-amber-300 flex items-center justify-between">
                          <span>{round.name}</span>
                          <span className="text-slate-500 font-normal">{round.date} {round.completed && '✓'}</span>
                        </div>
                        <div className="space-y-1.5">
                          {round.fixtures.map((f) => {
                            const scoreLabel = !f.played
                              ? 'vs'
                              : f.decidedBy === 'PENALTIES'
                                ? `${f.homeScore}:${f.awayScore} (${f.penaltyHome}:${f.penaltyAway} i.E.)`
                                : f.decidedBy === 'EXTRA_TIME'
                                  ? `${f.homeScore}:${f.awayScore} n.V.`
                                  : `${f.homeScore}:${f.awayScore}`;
                            return (
                              <div key={f.id} className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between gap-2">
                                <span className="font-semibold text-white truncate flex-1">{formatTeamName(f.homeClubId, tournament.isNationalTeam)}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-950 text-amber-300 font-bold text-[11px] whitespace-nowrap">
                                  {scoreLabel}
                                </span>
                                <span className="font-semibold text-white truncate flex-1 text-right">{formatTeamName(f.awayClubId, tournament.isNationalTeam)}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-slate-950/70 border border-dashed border-slate-700 rounded-xl p-4 space-y-2 text-xs text-slate-400">
                    <div className="font-bold text-slate-200">Vorschau K.O.-Baum (nach Gruppenphase)</div>
                    {tournament.groups.length === 4 ? (
                      <div className="space-y-1 text-[11px]">
                        <div className="p-2 rounded bg-slate-900/70">VF 1: 1. Gruppe A vs. 2. Gruppe B</div>
                        <div className="p-2 rounded bg-slate-900/70">VF 2: 1. Gruppe B vs. 2. Gruppe A</div>
                        <div className="p-2 rounded bg-slate-900/70">VF 3: 1. Gruppe C vs. 2. Gruppe D</div>
                        <div className="p-2 rounded bg-slate-900/70">VF 4: 1. Gruppe D vs. 2. Gruppe C</div>
                      </div>
                    ) : (
                      <div className="space-y-1 text-[11px]">
                        <div className="p-2 rounded bg-slate-900/70">HF 1: 1. Gruppe A vs. 2. Gruppe B</div>
                        <div className="p-2 rounded bg-slate-900/70">HF 2: 1. Gruppe B vs. 2. Gruppe A</div>
                      </div>
                    )}
                    <p className="text-[10px] text-slate-500 pt-1">
                      Nach Abschluss der 3 Gruppenspieltage wird der K.O.-Baum automatisch befüllt.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* League Phase Table for CL / EL / ECL */}
              {tournament.leaguePhaseTable && tournament.leaguePhaseTable.length > 0 && (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-3 py-2 bg-slate-900 border-b border-slate-800 text-xs font-bold text-sky-400 flex justify-between">
                    <span>Ligaphase-Tabelle</span>
                    <span className="text-[10px] text-slate-400">Top 8 → Viertelfinale</span>
                  </div>
                  <table className="w-full text-[11px]">
                    <thead className="text-slate-400 border-b border-slate-800/70">
                      <tr>
                        <th className="py-1.5 px-2 text-center">#</th>
                        <th className="py-1.5 px-2 text-left">Verein</th>
                        <th className="py-1.5 px-1.5 text-center">Sp</th>
                        <th className="py-1.5 px-1.5 text-center">S</th>
                        <th className="py-1.5 px-1.5 text-center">U</th>
                        <th className="py-1.5 px-1.5 text-center">N</th>
                        <th className="py-1.5 px-1.5 text-center">TD</th>
                        <th className="py-1.5 px-2 text-center">Pkt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {tournament.leaguePhaseTable.map((r, i) => (
                        <tr key={r.clubId} className={i < 8 ? 'border-l-2 border-l-emerald-400 bg-emerald-950/15' : ''}>
                          <td className="py-1.5 px-2 text-center text-slate-400 font-bold">{i + 1}</td>
                          <td className="py-1.5 px-2 text-white font-semibold">{formatTeamName(r.clubId, false)}</td>
                          <td className="py-1.5 px-1.5 text-center text-slate-400">{r.played}</td>
                          <td className="py-1.5 px-1.5 text-center text-emerald-400">{r.won}</td>
                          <td className="py-1.5 px-1.5 text-center text-slate-400">{r.drawn}</td>
                          <td className="py-1.5 px-1.5 text-center text-rose-400">{r.lost}</td>
                          <td className="py-1.5 px-1.5 text-center text-slate-300">{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
                          <td className="py-1.5 px-2 text-center font-black text-amber-300">{r.points}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Standard Tournament Rounds */}
              {tournament.rounds.map((round) => (
                <div key={round.id} className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {round.name} ({round.date}) {round.completed && '✓'}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {round.fixtures.slice(0, 32).map((f) => {
                      const scoreLabel = !f.played
                        ? 'vs'
                        : f.decidedBy === 'PENALTIES'
                          ? `${f.homeScore}:${f.awayScore} (${f.penaltyHome}:${f.penaltyAway} i.E.)`
                          : f.decidedBy === 'EXTRA_TIME'
                            ? `${f.homeScore}:${f.awayScore} n.V.`
                            : `${f.homeScore}:${f.awayScore}`;
                      return (
                        <div key={f.id} className="bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2">
                          <span className="font-semibold text-white truncate flex-1">
                            {formatTeamName(f.homeClubId, tournament.isNationalTeam)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-bold whitespace-nowrap">
                            {scoreLabel}
                          </span>
                          <span className="font-semibold text-white truncate flex-1 text-right">
                            {formatTeamName(f.awayClubId, tournament.isNationalTeam)}
                          </span>
                          {f.isLowerTierHomeRightApplied && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0" title="Heimrecht für den unterklassigen Verein">
                              HR
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

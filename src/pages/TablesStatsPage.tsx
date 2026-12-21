import React, { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { League } from '../types';
import { useGame } from '../store/gameStore';
import { advanceTournamentNextRound, getLeaguePlayerLeaderboards } from '../engine';
import { ClubBadge, PositionPill } from '../components/Shared';

type SubTab = 'tabelle' | 'torjaeger' | 'assists' | 'zunull' | 'karten';

interface TableZoneInfo {
  stripCls: string;
  legendKey?: string;
  legendLabel?: string;
  swatchCls?: string;
}

function getTableZoneInfo(league: League, rank: number, totalTeams: number): TableZoneInfo {
  if (league.tier === 1) {
    const { cl, el, ecl } = league.euroSlots;
    if (cl > 0 && rank <= cl) {
      return {
        stripCls: 'border-l-[3px] border-l-blue-600',
        legendKey: 'cl',
        legendLabel: 'Champions League (CL)',
        swatchCls: 'bg-blue-600',
      };
    }
    if (el > 0 && rank <= cl + el) {
      return {
        stripCls: 'border-l-[3px] border-l-orange-500',
        legendKey: 'el',
        legendLabel: 'Europa League (EL)',
        swatchCls: 'bg-orange-500',
      };
    }
    if (ecl > 0 && rank <= cl + el + ecl) {
      return {
        stripCls: 'border-l-[3px] border-l-teal-600',
        legendKey: 'ecl',
        legendLabel: 'Conference League (ECL)',
        swatchCls: 'bg-teal-600',
      };
    }
  }

  if (league.rules.directPromotionCount > 0 && rank <= league.rules.directPromotionCount) {
    return {
      stripCls: 'border-l-[3px] border-l-emerald-600',
      legendKey: 'prom-direct',
      legendLabel: 'Direkter Aufstieg',
      swatchCls: 'bg-emerald-600',
    };
  }

  if (league.rules.promotionPlayoffRanks.includes(rank)) {
    const label = league.tier === 4 ? 'Aufstiegs-Playoff' : 'Relegation (Aufstieg)';
    return {
      stripCls: 'border-l-[3px] border-l-lime-600',
      legendKey: 'prom-playoff',
      legendLabel: label,
      swatchCls: 'bg-lime-600',
    };
  }

  if (league.rules.relegationPlayoffRanks.includes(rank)) {
    return {
      stripCls: 'border-l-[3px] border-l-amber-500',
      legendKey: 'rel-playoff',
      legendLabel: 'Relegation (Abstieg)',
      swatchCls: 'bg-amber-500',
    };
  }

  if (
    league.rules.directRelegationCount > 0 &&
    rank > totalTeams - league.rules.directRelegationCount
  ) {
    return {
      stripCls: 'border-l-[3px] border-l-rose-600',
      legendKey: 'rel-direct',
      legendLabel: 'Direkter Abstieg',
      swatchCls: 'bg-rose-600',
    };
  }

  return { stripCls: 'border-l-[3px] border-l-transparent' };
}

function buildFormTooltip(form: ('W' | 'D' | 'L')[]): string {
  if (form.length === 0) return 'Noch keine Spiele absolviert';
  const mapped = form.map((r) => (r === 'W' ? 'S' : r === 'D' ? 'U' : 'N')).join(' · ');
  let streakCount = 1;
  const last = form[form.length - 1];
  for (let i = form.length - 2; i >= 0; i--) {
    if (form[i] === last) streakCount++;
    else break;
  }
  const streakLabel =
    last === 'W'
      ? `${streakCount} Siege in Folge`
      : last === 'D'
        ? `${streakCount} Unentschieden in Folge`
        : `${streakCount} Niederlagen in Folge`;
  return `Form (letzte ${form.length}): ${mapped} — Serie: ${streakLabel}`;
}

export const TablesStatsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const userClub = gameState?.manager.currentClubId
    ? gameState.clubs[gameState.manager.currentClubId]
    : null;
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
        items.push({ key: z.legendKey, label: z.legendLabel!, swatchCls: z.swatchCls! });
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
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-4 h-4 text-slate-700" />
          <select
            value={selectedCompId}
            onChange={(e) => {
              setSelectedCompId(e.target.value);
              setSubTab('tabelle');
            }}
            className="px-3 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-xs font-semibold text-slate-900"
          >
            <optgroup label="Deutschland">
              {Object.values(gameState.leagues)
                .filter((l) => l.countryCode === 'DE')
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Ausland (Hintergrund)">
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
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {isLeague && (
          <div className="flex flex-wrap gap-1 text-xs">
            {(
              [
                ['tabelle', 'Tabelle'],
                ['torjaeger', 'Torjäger'],
                ['assists', 'Assists'],
                ['zunull', 'Zu-Null'],
                ['karten', 'Karten'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSubTab(key)}
                className={`px-3 py-1.5 rounded-md border font-medium ${
                  subTab === key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-3 Stat Cards for League */}
      {league && leaderboards && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              title: 'Top-3 Tore',
              list: leaderboards.scorers.slice(0, 3),
              val: (p: (typeof leaderboards.scorers)[number]) => p.seasonStats.goals,
            },
            {
              title: 'Top-3 Assists',
              list: leaderboards.assists.slice(0, 3),
              val: (p: (typeof leaderboards.assists)[number]) => p.seasonStats.assists,
            },
            {
              title: 'Top-3 Karten (G / GR / R)',
              list: leaderboards.cards.slice(0, 3),
              val: (p: (typeof leaderboards.cards)[number]) =>
                `${p.seasonStats.yellowCards}/${p.seasonStats.yellowRedCards}/${p.seasonStats.redCards}`,
            },
          ].map((box) => (
            <div
              key={box.title}
              className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2"
            >
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                {box.title}
              </div>
              <div className="space-y-1.5">
                {box.list.map((p, idx) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 truncate">
                      <span className="text-slate-400 font-semibold mr-1.5">{idx + 1}.</span>
                      <span className="font-medium text-slate-900">
                        {p.firstName} {p.lastName}
                      </span>
                      <span className="text-[11px] text-slate-500 ml-1.5">
                        ({p.clubId ? gameState.clubs[p.clubId]?.shortName : '-'})
                      </span>
                    </div>
                    <span className="font-semibold text-slate-900 shrink-0">{box.val(p)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {league && subTab === 'tabelle' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#f8f9fa] text-slate-500 uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 text-center w-10">#</th>
                  <th className="py-2.5 px-3 text-left">Verein</th>
                  <th className="py-2.5 px-2 text-center">Sp</th>
                  <th className="py-2.5 px-2 text-center">S</th>
                  <th className="py-2.5 px-2 text-center">U</th>
                  <th className="py-2.5 px-2 text-center">N</th>
                  <th className="py-2.5 px-2 text-center">Tore</th>
                  <th className="py-2.5 px-2 text-center">TD</th>
                  <th className="py-2.5 px-3 text-center">Pkt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {league.table.map((row, idx) => {
                  const c = gameState.clubs[row.clubId];
                  if (!c) return null;
                  const rank = idx + 1;
                  const isMine = c.id === userClub?.id;
                  const zone = getTableZoneInfo(league, rank, league.table.length);
                  const tooltip = buildFormTooltip(row.form);
                  return (
                    <tr
                      key={row.clubId}
                      title={tooltip}
                      className={`${zone.stripCls} ${
                        isMine ? 'bg-slate-100 font-semibold' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2 px-3 text-center text-slate-600 font-medium">{rank}</td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2 text-slate-900 font-medium">
                          <ClubBadge
                            shortName={c.shortName}
                            primaryColor={c.primaryColor}
                            secondaryColor={c.secondaryColor}
                            badgeUrl={c.badgeUrl}
                            size="sm"
                          />
                          <span>{c.name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-center text-slate-600">{row.played}</td>
                      <td className="py-2 px-2 text-center text-emerald-700 font-medium">
                        {row.won}
                      </td>
                      <td className="py-2 px-2 text-center text-slate-600">{row.drawn}</td>
                      <td className="py-2 px-2 text-center text-rose-700">{row.lost}</td>
                      <td className="py-2 px-2 text-center text-slate-600">
                        {row.goalsFor}:{row.goalsAgainst}
                      </td>
                      <td
                        className={`py-2 px-2 text-center font-medium ${
                          row.goalDifference > 0
                            ? 'text-emerald-700'
                            : row.goalDifference < 0
                              ? 'text-rose-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold text-slate-900">
                        {row.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 bg-[#f8f9fa] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-3.5">
              {legendItems.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5">
                  <span className={`w-1.5 h-3.5 rounded-sm ${item.swatchCls}`} />
                  {item.label}
                </span>
              ))}
            </div>
            <span className="text-slate-400">Hover über eine Zeile zeigt Form & Serie</span>
          </div>
        </div>
      )}

      {league && leaderboards && subTab !== 'tabelle' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f8f9fa] text-slate-500 uppercase text-[10px] border-b border-slate-200">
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
            <tbody className="divide-y divide-slate-100">
              {(subTab === 'torjaeger'
                ? leaderboards.scorers
                : subTab === 'assists'
                  ? leaderboards.assists
                  : subTab === 'zunull'
                    ? leaderboards.cleanSheets
                    : leaderboards.cards
              ).map((p, i) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 text-center text-slate-500">{i + 1}</td>
                  <td className="py-2 px-3 font-medium text-slate-900">
                    {gameState.countries[p.nationalityCode]?.flagEmoji} {p.firstName}{' '}
                    {p.lastName}
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    {p.clubId ? gameState.clubs[p.clubId]?.name : '-'}
                  </td>
                  <td className="py-2 px-2 text-center">
                    <PositionPill position={p.primaryPosition} size="xs" />
                  </td>
                  <td className="py-2 px-2 text-center text-slate-600">
                    {p.seasonStats.appearances}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold text-slate-900">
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
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{tournament.name}</h3>
              <p className="text-xs text-slate-500">
                {tournament.isNationalTeam ? 'Nationalmannschafts-Turnier' : 'Vereinswettbewerb'}
                {tournament.lowerTierHasHomeRight &&
                  ' • Unterklassiges Team genießt automatisch Heimrecht'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-1 rounded bg-[#f8f9fa] border border-slate-200 text-slate-700 font-medium">
                {tournament.participantIds.length} Teilnehmer
              </span>
              {!tournament.winnerId && (
                <button
                  onClick={() => {
                    updateState((prev) => advanceTournamentNextRound(prev, tournament.id), false);
                    showToast(`Nächste Runde in ${tournament.name} simuliert.`, 'success');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium"
                >
                  Nächste Runde simulieren
                </button>
              )}
            </div>
          </div>

          {tournament.winnerId && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-700" />
              Turniersieger: {formatTeamName(tournament.winnerId, tournament.isNationalTeam)}
            </div>
          )}

          {tournament.groups && tournament.groups.length > 0 ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className="xl:col-span-7 space-y-3">
                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                  Gruppenphase (Tabellen & Ergebnisse)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {tournament.groups.map((grp) => {
                    const grpFixtures = groupOrLpRounds.flatMap((r) =>
                      r.fixtures.filter((f) => f.groupId === grp.id)
                    );
                    return (
                      <div
                        key={grp.id}
                        className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                      >
                        <div className="px-3 py-1.5 bg-[#f8f9fa] border-b border-slate-200 flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-900">{grp.name}</span>
                          <span className="text-[10px] text-slate-500">Top 2 → K.O.</span>
                        </div>
                        <table className="w-full text-[11px]">
                          <thead className="text-slate-500 border-b border-slate-100">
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
                          <tbody className="divide-y divide-slate-100">
                            {grp.table.map((r, i) => (
                              <tr
                                key={r.clubId}
                                className={
                                  i < 2 ? 'border-l-[3px] border-l-emerald-600' : 'border-l-[3px] border-l-transparent'
                                }
                              >
                                <td className="py-1 px-2 text-slate-900 font-medium truncate max-w-[110px]">
                                  {formatTeamName(r.clubId, tournament.isNationalTeam)}
                                </td>
                                <td className="py-1 px-1 text-center text-slate-500">{r.played}</td>
                                <td className="py-1 px-1 text-center text-emerald-700">{r.won}</td>
                                <td className="py-1 px-1 text-center text-slate-500">{r.drawn}</td>
                                <td className="py-1 px-1 text-center text-rose-700">{r.lost}</td>
                                <td className="py-1 px-1 text-center text-slate-600">
                                  {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                                </td>
                                <td className="py-1 px-2 text-center font-semibold text-slate-900">
                                  {r.points}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div className="p-2 bg-[#f8f9fa] border-t border-slate-100 space-y-1">
                          {grpFixtures.map((f) => (
                            <div
                              key={f.id}
                              className="text-[10px] flex items-center justify-between gap-1 text-slate-700"
                            >
                              <span className="text-slate-400 font-mono w-6">
                                ST{f.matchday}
                              </span>
                              <span className="truncate flex-1">
                                {formatTeamName(f.homeClubId, tournament.isNationalTeam)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-semibold text-slate-900">
                                {f.played ? `${f.homeScore}:${f.awayScore}` : '–'}
                              </span>
                              <span className="truncate flex-1 text-right">
                                {formatTeamName(f.awayClubId, tournament.isNationalTeam)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="xl:col-span-5 space-y-3">
                <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                  K.O.-Baum (Finalrunde)
                </h4>
                {knockoutRounds.length > 0 ? (
                  <div className="space-y-3">
                    {knockoutRounds.map((round) => (
                      <div
                        key={round.id}
                        className="bg-[#f8f9fa] border border-slate-200 rounded-xl p-3 space-y-2"
                      >
                        <div className="text-[11px] font-semibold text-slate-800 flex items-center justify-between">
                          <span>{round.name}</span>
                          <span className="text-slate-500 font-normal">
                            {round.date} {round.completed && '✓'}
                          </span>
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
                              <div
                                key={f.id}
                                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between gap-2"
                              >
                                <span className="font-medium text-slate-900 truncate flex-1">
                                  {formatTeamName(f.homeClubId, tournament.isNationalTeam)}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-[#f8f9fa] border border-slate-200 text-slate-900 font-semibold text-[11px] whitespace-nowrap">
                                  {scoreLabel}
                                </span>
                                <span className="font-medium text-slate-900 truncate flex-1 text-right">
                                  {formatTeamName(f.awayClubId, tournament.isNationalTeam)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-[#f8f9fa] border border-dashed border-slate-300 rounded-xl p-4 space-y-2 text-xs text-slate-600">
                    <div className="font-semibold text-slate-800">
                      Vorschau K.O.-Baum (nach Gruppenphase)
                    </div>
                    {tournament.groups.length === 4 ? (
                      <div className="space-y-1 text-[11px]">
                        <div className="p-2 rounded bg-white border border-slate-200">
                          VF 1: 1. Gruppe A vs. 2. Gruppe B
                        </div>
                        <div className="p-2 rounded bg-white border border-slate-200">
                          VF 2: 1. Gruppe B vs. 2. Gruppe A
                        </div>
                        <div className="p-2 rounded bg-white border border-slate-200">
                          VF 3: 1. Gruppe C vs. 2. Gruppe D
                        </div>
                        <div className="p-2 rounded bg-white border border-slate-200">
                          VF 4: 1. Gruppe D vs. 2. Gruppe C
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1 text-[11px]">
                        <div className="p-2 rounded bg-white border border-slate-200">
                          HF 1: 1. Gruppe A vs. 2. Gruppe B
                        </div>
                        <div className="p-2 rounded bg-white border border-slate-200">
                          HF 2: 1. Gruppe B vs. 2. Gruppe A
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              {tournament.leaguePhaseTable && tournament.leaguePhaseTable.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-3 py-2 bg-[#f8f9fa] border-b border-slate-200 text-xs font-semibold text-slate-800 flex justify-between">
                    <span>Ligaphase-Tabelle</span>
                    <span className="text-[10px] text-slate-500">Top 8 → Viertelfinale</span>
                  </div>
                  <table className="w-full text-[11px]">
                    <thead className="text-slate-500 border-b border-slate-100">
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
                    <tbody className="divide-y divide-slate-100">
                      {tournament.leaguePhaseTable.map((r, i) => (
                        <tr
                          key={r.clubId}
                          className={
                            i < 8 ? 'border-l-[3px] border-l-emerald-600' : 'border-l-[3px] border-l-transparent'
                          }
                        >
                          <td className="py-1.5 px-2 text-center text-slate-500">{i + 1}</td>
                          <td className="py-1.5 px-2 text-slate-900 font-medium">
                            {formatTeamName(r.clubId, false)}
                          </td>
                          <td className="py-1.5 px-1.5 text-center text-slate-500">{r.played}</td>
                          <td className="py-1.5 px-1.5 text-center text-emerald-700">{r.won}</td>
                          <td className="py-1.5 px-1.5 text-center text-slate-500">{r.drawn}</td>
                          <td className="py-1.5 px-1.5 text-center text-rose-700">{r.lost}</td>
                          <td className="py-1.5 px-1.5 text-center text-slate-600">
                            {r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}
                          </td>
                          <td className="py-1.5 px-2 text-center font-semibold text-slate-900">
                            {r.points}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tournament.rounds.map((round) => (
                <div key={round.id} className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700">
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
                        <div
                          key={f.id}
                          className="bg-[#f8f9fa] border border-slate-200 rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="font-medium text-slate-900 truncate flex-1">
                            {formatTeamName(f.homeClubId, tournament.isNationalTeam)}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-900 font-semibold whitespace-nowrap">
                            {scoreLabel}
                          </span>
                          <span className="font-medium text-slate-900 truncate flex-1 text-right">
                            {formatTeamName(f.awayClubId, tournament.isNationalTeam)}
                          </span>
                          {f.isLowerTierHomeRightApplied && (
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 shrink-0"
                              title="Heimrecht für den unterklassigen Verein"
                            >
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

import React, { useMemo, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { League } from '../types';
import { useGame } from '../store/gameStore';
import { getLeaguePlayerLeaderboards } from '../engine';
import { ClubBadge, CountryFlag, PositionPill } from '../components/Shared';

type TopCategory = 'liga' | 'pokale' | 'turniere' | 'ausland';
type SubTab = 'tabelle' | 'torjaeger' | 'assists' | 'zunull' | 'karten' | 'uefa';

interface TableZoneInfo {
  stripCls: string;
  hexColor: string;
  code?: string;
  rowTintCls: string;
  legendKey?: string;
  legendLabel?: string;
  swatchCls?: string;
}

function getTableZoneInfo(league: League, rank: number, totalTeams: number): TableZoneInfo {
  if (league.tier === 1) {
    const { cl, el, ecl } = league.euroSlots;
    if (cl > 0 && rank <= cl) {
      return {
        stripCls: 'border-l-4 border-l-blue-500',
        hexColor: '#3b82f6',
        code: 'CL',
        rowTintCls: 'bg-blue-950/15',
        legendKey: 'cl',
        legendLabel: 'Champions League (CL)',
        swatchCls: 'bg-blue-500',
      };
    }
    if (el > 0 && rank <= cl + el) {
      return {
        stripCls: 'border-l-4 border-l-orange-500',
        hexColor: '#f97316',
        code: 'EL',
        rowTintCls: 'bg-orange-950/15',
        legendKey: 'el',
        legendLabel: 'Europa League (EL)',
        swatchCls: 'bg-orange-500',
      };
    }
    if (ecl > 0 && rank <= cl + el + ecl) {
      return {
        stripCls: 'border-l-4 border-l-teal-500',
        hexColor: '#14b8a6',
        code: 'ECL',
        rowTintCls: 'bg-teal-950/15',
        legendKey: 'ecl',
        legendLabel: 'Conference League (ECL)',
        swatchCls: 'bg-teal-500',
      };
    }
  }

  if (league.rules.directPromotionCount > 0 && rank <= league.rules.directPromotionCount) {
    return {
      stripCls: 'border-l-4 border-l-emerald-500',
      hexColor: '#10b981',
      code: 'AUF',
      rowTintCls: 'bg-emerald-950/15',
      legendKey: 'prom-direct',
      legendLabel: 'Direkter Aufstieg (AUF)',
      swatchCls: 'bg-emerald-500',
    };
  }

  if (league.rules.promotionPlayoffRanks.includes(rank)) {
    const label = league.tier === 4 ? 'Aufstiegs-Playoff (REL)' : 'Relegation Aufstieg (REL)';
    return {
      stripCls: 'border-l-4 border-l-lime-500',
      hexColor: '#84cc16',
      code: 'REL',
      rowTintCls: 'bg-lime-950/10',
      legendKey: 'prom-playoff',
      legendLabel: label,
      swatchCls: 'bg-lime-500',
    };
  }

  if (league.rules.relegationPlayoffRanks.includes(rank)) {
    return {
      stripCls: 'border-l-4 border-l-amber-500',
      hexColor: '#f59e0b',
      code: 'REL',
      rowTintCls: 'bg-amber-950/15',
      legendKey: 'rel-playoff',
      legendLabel: 'Relegation Abstieg (REL)',
      swatchCls: 'bg-amber-500',
    };
  }

  if (league.rules.directRelegationCount > 0 && rank > totalTeams - league.rules.directRelegationCount) {
    return {
      stripCls: 'border-l-4 border-l-rose-500',
      hexColor: '#f43f5e',
      code: 'AB',
      rowTintCls: 'bg-rose-950/15',
      legendKey: 'rel-direct',
      legendLabel: 'Direkter Abstieg (AB)',
      swatchCls: 'bg-rose-500',
    };
  }

  return { stripCls: 'border-l-4 border-l-transparent', hexColor: 'transparent', rowTintCls: '' };
}

function buildFormTooltip(form: ('W' | 'D' | 'L')[]): string {
  if (form.length === 0) return 'Noch keine Spiele absolviert';
  const mapped = form.map((r) => (r === 'W' ? 'S' : r === 'D' ? 'U' : 'N')).join(' · ');
  let streak = 1;
  const last = form[form.length - 1];
  for (let i = form.length - 2; i >= 0; i--) {
    if (form[i] === last) streak++;
    else break;
  }
  const streakLabel =
    last === 'W' ? `${streak} Siege in Folge` : last === 'D' ? `${streak} Remis in Folge` : `${streak} Niederlagen in Folge`;
  return `Form: ${mapped} — Serie: ${streakLabel}`;
}

export const TablesStatsPage: React.FC = () => {
  const { gameState } = useGame();
  const userClub = gameState?.manager.currentClubId ? gameState.clubs[gameState.manager.currentClubId] : null;
  const [category, setCategory] = useState<TopCategory>('liga');
  const [selectedCompId, setSelectedCompId] = useState<string>(userClub?.leagueId ?? 'de-bl1');
  const [subTab, setSubTab] = useState<SubTab>('tabelle');
  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  const [tournamentView, setTournamentView] = useState<'groups' | 'ko'>('groups');

  if (!gameState) return null;

  const germanLeagues = Object.values(gameState.leagues).filter((l) => l.countryCode === 'DE');
  const foreignLeagues = Object.values(gameState.leagues).filter((l) => l.countryCode !== 'DE');
  const clubCups = Object.values(gameState.tournaments).filter((t) => !t.isNationalTeam);
  const nationalTournaments = Object.values(gameState.tournaments).filter((t) => t.isNationalTeam);

  const switchCategory = (next: TopCategory) => {
    setCategory(next);
    setSubTab('tabelle');
    setSelectedRoundId('');
    setTournamentView('groups');
    if (next === 'liga') setSelectedCompId(userClub?.leagueId ?? germanLeagues[0]?.id ?? 'de-bl1');
    else if (next === 'pokale') setSelectedCompId(clubCups[0]?.id ?? 'dfb-pokal');
    else if (next === 'turniere') setSelectedCompId(nationalTournaments[0]?.id ?? 'wm');
    else setSelectedCompId(foreignLeagues[0]?.id ?? 'en-pl');
  };

  const isLeague = category === 'liga' || category === 'ausland';
  const league = isLeague ? gameState.leagues[selectedCompId] ?? null : null;
  const tournament = !isLeague ? gameState.tournaments[selectedCompId] ?? null : null;

  const leaderboards = useMemo(
    () => (league ? getLeaguePlayerLeaderboards(league, gameState.clubs, gameState.players) : null),
    [league, gameState.clubs, gameState.players]
  );

  const legendItems = useMemo(() => {
    if (!league) return [];
    const seen = new Set<string>();
    const items: { key: string; label: string; hexColor: string }[] = [];
    for (let rank = 1; rank <= league.table.length; rank++) {
      const z = getTableZoneInfo(league, rank, league.table.length);
      if (z.legendKey && !seen.has(z.legendKey)) {
        seen.add(z.legendKey);
        items.push({ key: z.legendKey, label: z.legendLabel!, hexColor: z.hexColor });
      }
    }
    return items;
  }, [league]);

  const formatTeamName = (id: string, isNational: boolean) =>
    isNational ? gameState.countries[id]?.name ?? id : gameState.clubs[id]?.name ?? id;

  const groupOrLpRounds = tournament
    ? tournament.rounds.filter((r) => r.id.includes('-grp-') || r.id.includes('-lp-'))
    : [];
  const knockoutRounds = tournament
    ? tournament.rounds.filter((r) => !r.id.includes('-grp-') && !r.id.includes('-lp-'))
    : [];

  const activeOptions =
    category === 'liga'
      ? germanLeagues.map((l) => ({ id: l.id, label: l.name }))
      : category === 'ausland'
        ? foreignLeagues.map((l) => ({ id: l.id, label: `${l.countryCode} – ${l.name}` }))
        : category === 'pokale'
          ? clubCups.map((t) => ({ id: t.id, label: t.name }))
          : nationalTournaments.map((t) => ({ id: t.id, label: t.name }));

  const activeRound =
    tournament && tournament.rounds.length > 0
      ? tournament.rounds.find((r) => r.id === selectedRoundId) ??
        [...tournament.rounds].reverse().find((r) => r.completed) ??
        tournament.rounds[0]
      : null;

  return (
    <div className="max-w-6xl mx-auto space-y-3.5">
      {/* Kompakter 4-Wege-Umschalter: Liga / Pokale / Turniere / Ausland */}
      <div className="bg-[#12151a] border border-zinc-800 rounded p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {([
            ['liga', 'Liga'],
            ['pokale', 'Pokale'],
            ['turniere', 'Turniere'],
            ['ausland', 'Ausland'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => switchCategory(key)}
              className={`px-3 py-1.5 rounded-sm border font-medium ${
                category === key
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-[#0b0d10] text-zinc-400 border-zinc-800 hover:text-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Trophy className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <select
            value={selectedCompId}
            onChange={(e) => {
              setSelectedCompId(e.target.value);
              setSubTab('tabelle');
              setSelectedRoundId('');
              setTournamentView('groups');
            }}
            className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs font-semibold text-zinc-100"
          >
            {activeOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>

          {isLeague && (
            <div className="flex flex-wrap gap-1">
              {([['tabelle', 'Tabelle'], ['torjaeger', 'Torjäger'], ['assists', 'Assists'], ['zunull', 'Zu-Null'], ['karten', 'Karten']] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setSubTab(key)}
                  className={`px-2.5 py-1 rounded-sm border font-medium text-[11px] ${
                    subTab === key ? 'bg-zinc-200 text-zinc-950 border-zinc-200' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'
                  }`}
                >
                  {label}
                </button>
              ))}
              {category === 'ausland' && (
                <button
                  onClick={() => setSubTab('uefa')}
                  className={`px-2.5 py-1 rounded-sm border font-medium text-[11px] ${
                    subTab === 'uefa' ? 'bg-zinc-200 text-zinc-950 border-zinc-200' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'
                  }`}
                >
                  5-Jahres-Wertung
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* UEFA 5-Jahres-Wertung */}
      {subTab === 'uefa' && (
        <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800 text-xs font-semibold text-zinc-200">
            Europapokal-Setzliste & 5-Jahres-Wertung (Startplätze werden beim Saisonwechsel neu vergeben)
          </div>
          <table className="w-full text-xs">
            <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] border-b border-zinc-800">
              <tr>
                <th className="py-2.5 px-3 text-center">#</th>
                <th className="py-2.5 px-3 text-left">Nation</th>
                <th className="py-2.5 px-2 text-center">Punkte (5 J.)</th>
                <th className="py-2.5 px-2 text-center">CL</th>
                <th className="py-2.5 px-2 text-center">EL</th>
                <th className="py-2.5 px-2 text-center">ECL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {[...(gameState.uefaCoefficients ?? [])].sort((a, b) => b.total - a.total).map((c, idx) => (
                <tr key={c.countryCode} className={c.countryCode === 'DE' ? 'bg-zinc-800/50 font-semibold' : ''}>
                  <td className="py-2 px-3 text-center text-zinc-400">{idx + 1}</td>
                  <td className="py-2 px-3 text-zinc-100 flex items-center gap-2">
                    <CountryFlag code={c.countryCode} size="sm" />
                    <span>{gameState.countries[c.countryCode]?.name ?? c.countryCode}</span>
                  </td>
                  <td className="py-2 px-2 text-center text-zinc-100">{c.total.toFixed(1)}</td>
                  <td className="py-2 px-2 text-center text-blue-400">{c.slots.cl}</td>
                  <td className="py-2 px-2 text-center text-orange-400">{c.slots.el}</td>
                  <td className="py-2 px-2 text-center text-teal-400">{c.slots.ecl}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* League Table (kompakt, ohne doppelte Legende oder Endlos-Scrollen) */}
      {league && subTab === 'tabelle' && (
        <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
          {legendItems.length > 0 && (
            <div className="px-3 py-1.5 bg-[#0b0d10] border-b border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-zinc-300">
              <div className="flex flex-wrap items-center gap-3">
                {legendItems.map((item) => (
                  <span key={item.key} className="inline-flex items-center gap-1.5">
                    <span className="inline-block w-2 h-2.5 shrink-0" style={{ backgroundColor: item.hexColor }} />
                    {item.label}
                  </span>
                ))}
              </div>
              <span className="text-zinc-500 font-mono">Hover = Form/Serie</span>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] border-b border-zinc-800">
                <tr>
                  <th className="py-1.5 px-2 text-center w-20"># / Zone</th>
                  <th className="py-1.5 px-3 text-left">Verein</th>
                  <th className="py-1.5 px-2 text-center">Sp</th>
                  <th className="py-1.5 px-2 text-center">S</th>
                  <th className="py-1.5 px-2 text-center">U</th>
                  <th className="py-1.5 px-2 text-center">N</th>
                  <th className="py-1.5 px-2 text-center">Tore</th>
                  <th className="py-1.5 px-2 text-center">TD</th>
                  <th className="py-1.5 px-3 text-center">Pkt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {league.table.map((row, idx) => {
                  const c = gameState.clubs[row.clubId];
                  if (!c) return null;
                  const rank = idx + 1;
                  const isMine = c.id === userClub?.id;
                  const zone = getTableZoneInfo(league, rank, league.table.length);
                  return (
                    <tr
                      key={row.clubId}
                      title={zone.legendLabel ? `${zone.legendLabel} • ${buildFormTooltip(row.form)}` : buildFormTooltip(row.form)}
                      className={`${isMine ? 'bg-zinc-800/80 font-semibold' : `${zone.rowTintCls} hover:bg-zinc-900/70`}`}
                    >
                      <td
                        className="py-1.5 pl-2 pr-2 text-zinc-300"
                        style={{ borderLeft: `5px solid ${zone.hexColor}` }}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-zinc-300 w-5 text-right">{rank}</span>
                          {zone.code && (
                            <span
                              className="text-[9px] font-mono font-bold px-1 border rounded-sm leading-tight"
                              style={{ borderColor: zone.hexColor, color: zone.hexColor }}
                            >
                              {zone.code}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 px-3">
                        <div className="flex items-center gap-2 text-zinc-100">
                          <ClubBadge shortName={c.shortName} primaryColor={c.primaryColor} secondaryColor={c.secondaryColor} badgeUrl={c.badgeUrl} size="sm" />
                          <span>{c.name}</span>
                          {(league.pointsDeductions?.[c.id] ?? 0) > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-[#0b0d10] border border-rose-800 text-rose-300">
                              -{league.pointsDeductions![c.id]} Pkt
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-center text-zinc-400">{row.played}</td>
                      <td className="py-1.5 px-2 text-center text-emerald-400">{row.won}</td>
                      <td className="py-1.5 px-2 text-center text-zinc-400">{row.drawn}</td>
                      <td className="py-1.5 px-2 text-center text-rose-400">{row.lost}</td>
                      <td className="py-1.5 px-2 text-center text-zinc-400 font-mono">{row.goalsFor}:{row.goalsAgainst}</td>
                      <td className={`py-1.5 px-2 text-center font-mono ${row.goalDifference > 0 ? 'text-emerald-400' : row.goalDifference < 0 ? 'text-rose-400' : 'text-zinc-500'}`}>
                        {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                      </td>
                      <td className="py-1.5 px-3 text-center font-mono font-semibold text-zinc-100">{row.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Player Leaderboards (inkl. Top-3-Karten kompakt oben) */}
      {league && leaderboards && subTab !== 'tabelle' && subTab !== 'uefa' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { title: 'Top-3 Tore', list: leaderboards.scorers.slice(0, 3), val: (p: (typeof leaderboards.scorers)[number]) => p.seasonStats.goals },
              { title: 'Top-3 Assists', list: leaderboards.assists.slice(0, 3), val: (p: (typeof leaderboards.assists)[number]) => p.seasonStats.assists },
              { title: 'Top-3 Karten (G/GR/R)', list: leaderboards.cards.slice(0, 3), val: (p: (typeof leaderboards.cards)[number]) => `${p.seasonStats.yellowCards}/${p.seasonStats.yellowRedCards}/${p.seasonStats.redCards}` },
            ].map((box) => (
              <div key={box.title} className="bg-[#12151a] border border-zinc-800 rounded p-3 space-y-1.5">
                <div className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wide">{box.title}</div>
                <div className="space-y-1">
                  {box.list.map((p, idx) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 truncate">
                        <span className="text-zinc-500 mr-1.5">{idx + 1}.</span>
                        <span className="text-zinc-100 font-medium">{p.firstName} {p.lastName}</span>
                        <span className="text-[10px] text-zinc-500 ml-1">({p.clubId ? gameState.clubs[p.clubId]?.shortName : '-'})</span>
                      </div>
                      <span className="font-mono font-semibold text-zinc-100 shrink-0">{box.val(p)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#0b0d10] text-zinc-500 uppercase text-[10px] border-b border-zinc-800">
              <tr>
                <th className="py-2.5 px-3 text-center w-10">#</th>
                <th className="py-2.5 px-3 text-left">Spieler</th>
                <th className="py-2.5 px-3 text-left">Verein</th>
                <th className="py-2.5 px-2 text-center">Pos</th>
                <th className="py-2.5 px-2 text-center">Sp</th>
                <th className="py-2.5 px-3 text-right">{subTab === 'torjaeger' ? 'Tore' : subTab === 'assists' ? 'Assists' : subTab === 'zunull' ? 'Zu-Null' : 'G / GR / R'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {(subTab === 'torjaeger' ? leaderboards.scorers : subTab === 'assists' ? leaderboards.assists : subTab === 'zunull' ? leaderboards.cleanSheets : leaderboards.cards).map((p, i) => (
                <tr key={p.id} className="hover:bg-zinc-900/60">
                  <td className="py-2 px-3 text-center text-zinc-500">{i + 1}</td>
                  <td className="py-2 px-3 font-medium text-zinc-100 flex items-center gap-1.5">
                    <CountryFlag code={p.nationalityCode} size="xs" />
                    {p.firstName} {p.lastName}
                  </td>
                  <td className="py-2 px-3 text-zinc-400">{p.clubId ? gameState.clubs[p.clubId]?.name : '-'}</td>
                  <td className="py-2 px-2 text-center"><PositionPill position={p.primaryPosition} size="xs" /></td>
                  <td className="py-2 px-2 text-center text-zinc-400">{p.seasonStats.appearances}</td>
                  <td className="py-2 px-3 text-right font-semibold text-zinc-100">
                    {subTab === 'torjaeger' ? p.seasonStats.goals : subTab === 'assists' ? p.seasonStats.assists : subTab === 'zunull' ? p.seasonStats.cleanSheets : `${p.seasonStats.yellowCards} / ${p.seasonStats.yellowRedCards} / ${p.seasonStats.redCards}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      )}

      {/* Automatic Cup / Tournament Results Overview (kompakt mit Runden- bzw. Gruppen/KO-Umschalter) */}
      {tournament && subTab !== 'uefa' && (
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">{tournament.name}</h3>
              <p className="text-[11px] text-zinc-500">
                Automatisch im Kalender simuliert
                {tournament.lowerTierHasHomeRight && ' • Unterklassiges Team hat Heimrecht'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {tournament.groups && tournament.groups.length > 0 && (
                <>
                  <button
                    onClick={() => setTournamentView('groups')}
                    className={`px-2.5 py-1 rounded-sm border ${tournamentView === 'groups' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}
                  >
                    Gruppenphase
                  </button>
                  <button
                    onClick={() => setTournamentView('ko')}
                    className={`px-2.5 py-1 rounded-sm border ${tournamentView === 'ko' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#0b0d10] text-zinc-400 border-zinc-800'}`}
                  >
                    K.O.-Runden ({knockoutRounds.length})
                  </button>
                </>
              )}
              <span className="text-[11px] px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-800 text-zinc-400">
                {tournament.participantIds.length} Teams
              </span>
            </div>
          </div>

          {tournament.winnerId && (
            <div className="p-2.5 rounded-sm bg-[#0b0d10] border border-amber-800 text-amber-200 text-xs font-semibold flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Sieger: {formatTeamName(tournament.winnerId, tournament.isNationalTeam)}
            </div>
          )}

          {tournament.groups && tournament.groups.length > 0 ? (
            tournamentView === 'groups' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {tournament.groups.map((grp) => {
                  const grpFixtures = groupOrLpRounds.flatMap((r) => r.fixtures.filter((f) => f.groupId === grp.id));
                  return (
                    <div key={grp.id} className="bg-[#0b0d10] border border-zinc-800 rounded overflow-hidden">
                      <div className="px-3 py-1.5 bg-[#12151a] border-b border-zinc-800 flex justify-between text-xs">
                        <span className="font-semibold text-zinc-200">{grp.name}</span>
                        <span className="text-zinc-500 text-[10px]">Top 2 → K.O.</span>
                      </div>
                      <table className="w-full text-[11px]">
                        <tbody className="divide-y divide-zinc-800/60">
                          {grp.table.map((r, i) => (
                            <tr key={r.clubId}>
                              <td
                                className="py-1 px-2 text-zinc-200 flex items-center gap-1.5 truncate max-w-[160px]"
                                style={{ borderLeft: `4px solid ${i < 2 ? '#10b981' : 'transparent'}` }}
                              >
                                {tournament.isNationalTeam && <CountryFlag code={r.clubId} size="xs" />}
                                <span className="truncate">{formatTeamName(r.clubId, tournament.isNationalTeam)}</span>
                              </td>
                              <td className="py-1 px-1.5 text-center text-zinc-500">{r.played}</td>
                              <td className="py-1 px-1.5 text-center text-zinc-400 font-mono">{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
                              <td className="py-1 px-2 text-center font-mono font-semibold text-zinc-100">{r.points}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="p-2 border-t border-zinc-800 space-y-0.5 text-[10px] text-zinc-400">
                        {grpFixtures.map((f) => (
                          <div key={f.id} className="flex justify-between gap-1">
                            <span className="truncate flex-1">{formatTeamName(f.homeClubId, tournament.isNationalTeam)}</span>
                            <span className="font-mono font-semibold text-zinc-200">{f.played ? `${f.homeScore}:${f.awayScore}` : '–'}</span>
                            <span className="truncate flex-1 text-right">{formatTeamName(f.awayClubId, tournament.isNationalTeam)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {knockoutRounds.length === 0 ? (
                  <div className="rounded bg-[#0b0d10] border border-zinc-800 p-4 text-xs text-zinc-500">
                    Der K.O.-Baum wird nach Abschluss der Gruppenphase automatisch befüllt.
                  </div>
                ) : (
                  knockoutRounds.map((round) => (
                    <div key={round.id} className="bg-[#0b0d10] border border-zinc-800 rounded p-3 space-y-1.5 text-xs">
                      <div className="font-semibold text-zinc-200 flex justify-between">
                        <span>{round.name}</span>
                        <span className="text-zinc-500 font-normal">{round.date} {round.completed && '✓'}</span>
                      </div>
                      {round.fixtures.map((f) => (
                        <div key={f.id} className="flex justify-between gap-2 text-zinc-300">
                          <span className="truncate flex-1">{formatTeamName(f.homeClubId, tournament.isNationalTeam)}</span>
                          <span className="font-mono font-semibold text-zinc-100">{f.played ? `${f.homeScore}:${f.awayScore}` : 'vs'}</span>
                          <span className="truncate flex-1 text-right">{formatTeamName(f.awayClubId, tournament.isNationalTeam)}</span>
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            )
          ) : (
            <div className="space-y-3">
              {tournament.leaguePhaseTable && tournament.leaguePhaseTable.length > 0 && (
                <div className="bg-[#0b0d10] border border-zinc-800 rounded overflow-hidden">
                  <div className="px-3 py-1.5 bg-[#12151a] border-b border-zinc-800 text-xs font-semibold text-zinc-200 flex justify-between">
                    <span>Ligaphase</span>
                    <span className="text-[10px] text-zinc-500">Top 8 → Viertelfinale</span>
                  </div>
                  <table className="w-full text-[11px]">
                    <tbody className="divide-y divide-zinc-800/60">
                      {tournament.leaguePhaseTable.map((r, i) => (
                        <tr key={r.clubId}>
                          <td
                            className="py-1 px-2 text-center text-zinc-500 font-mono"
                            style={{ borderLeft: `4px solid ${i < 8 ? '#10b981' : 'transparent'}` }}
                          >
                            {i + 1}
                          </td>
                          <td className="py-1 px-2 text-zinc-100 font-medium">{formatTeamName(r.clubId, false)}</td>
                          <td className="py-1 px-2 text-center text-zinc-400">{r.played} Sp</td>
                          <td className="py-1 px-2 text-center text-zinc-400 font-mono">{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
                          <td className="py-1 px-2 text-center font-mono font-semibold text-zinc-100">{r.points} Pkt</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tournament.rounds.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1 text-[11px]">
                    {tournament.rounds.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => setSelectedRoundId(r.id)}
                        className={`px-2.5 py-1 rounded-sm border ${
                          activeRound?.id === r.id
                            ? 'bg-zinc-200 text-zinc-950 border-zinc-200 font-medium'
                            : 'bg-[#0b0d10] text-zinc-400 border-zinc-800 hover:text-zinc-200'
                        }`}
                      >
                        {r.name} {r.completed ? '✓' : ''}
                      </button>
                    ))}
                  </div>

                  {activeRound && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                      {activeRound.fixtures.slice(0, 32).map((f) => (
                        <div key={f.id} className="bg-[#0b0d10] border border-zinc-800 rounded-sm px-3 py-1.5 text-xs flex justify-between gap-2">
                          <span className="text-zinc-200 truncate flex-1">{formatTeamName(f.homeClubId, tournament.isNationalTeam)}</span>
                          <span className="font-mono font-semibold text-zinc-100 whitespace-nowrap">
                            {!f.played ? 'vs' : f.decidedBy === 'PENALTIES' ? `${f.homeScore}:${f.awayScore} (${f.penaltyHome}:${f.penaltyAway} i.E.)` : f.decidedBy === 'EXTRA_TIME' ? `${f.homeScore}:${f.awayScore} n.V.` : `${f.homeScore}:${f.awayScore}`}
                          </span>
                          <span className="text-zinc-200 truncate flex-1 text-right">{formatTeamName(f.awayClubId, tournament.isNationalTeam)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Calendar,
  Cloud,
  CloudRain,
  CloudSun,
  Play,
  ShieldAlert,
  Sun,
  Users,
} from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  buildMatchdaySkipTimeline,
  buildOpponentPreMatchBriefing,
  createDynamicPressConference,
  evaluateWeeklyTrainingPlan,
  generateWeatherForFixture,
  isUserSeasonComplete,
  pickRefereeForFixture,
  replyToInboxMessage,
  triggerManualDismissal,
  triggerRefereeCriticism,
  type SkipDayTimelineStep,
} from '../engine';
import { ClubBadge, formatEuro } from '../components/Shared';
import { CupBackgroundTicker } from '../components/CupBackgroundTicker';

function addDaysIso(baseIso: string, offset: number): string {
  const d = new Date(`${baseIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function getMondayOfIsoWeek(baseIso: string): string {
  const d = new Date(`${baseIso}T12:00:00Z`);
  const day = d.getUTCDay(); // 0=So..6=Sa
  const offsetToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + offsetToMonday);
  return d.toISOString().slice(0, 10);
}

const MINI_CAL_WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;

export const DashboardPage: React.FC = () => {
  const {
    gameState,
    setActiveTab,
    startMatchdayLive,
    completeSeasonAndStartNext,
    skipSummerBreak,
    updateState,
    showToast,
  } = useGame();
  const [skipSteps, setSkipSteps] = useState<SkipDayTimelineStep[] | null>(null);
  const [skipIndex, setSkipIndex] = useState(0);
  const [skipPausedStop, setSkipPausedStop] = useState<SkipDayTimelineStep['stop'] | null>(null);

  useEffect(() => {
    if (!skipSteps || skipPausedStop) return;
    const step = skipSteps[skipIndex];
    if (!step) {
      setSkipSteps(null);
      startMatchdayLive();
      return;
    }
    if (step.stop) {
      setSkipPausedStop(step.stop);
      return;
    }
    const timer = setTimeout(() => {
      if (skipIndex >= skipSteps.length - 1) {
        setSkipSteps(null);
        setSkipIndex(0);
        startMatchdayLive();
      } else {
        setSkipIndex((idx) => idx + 1);
      }
    }, 480);
    return () => clearTimeout(timer);
  }, [skipSteps, skipIndex, skipPausedStop, startMatchdayLive]);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const league = gameState.leagues[club.leagueId];
  const rankIdx = league.table.findIndex((r) => r.clubId === club.id);
  const standing = league.table[rankIdx];
  const seasonComplete = isUserSeasonComplete(gameState);
  const summerBreak = gameState.summerBreak?.active ? gameState.summerBreak : null;

  const beginDaySkipToMatchday = () => {
    if (seasonComplete) {
      void completeSeasonAndStartNext();
      return;
    }
    if (summerBreak) {
      void skipSummerBreak();
      return;
    }
    const timeline = buildMatchdaySkipTimeline(gameState);
    if (timeline.length === 0) {
      startMatchdayLive();
      return;
    }
    setSkipPausedStop(null);
    setSkipIndex(0);
    setSkipSteps(timeline);
  };

  const resumeDaySkip = () => {
    if (!skipSteps) return;
    setSkipPausedStop(null);
    if (skipIndex >= skipSteps.length - 1) {
      setSkipSteps(null);
      setSkipIndex(0);
      startMatchdayLive();
    } else {
      setSkipIndex((idx) => idx + 1);
    }
  };

  const skipActiveIso = skipSteps ? skipSteps[skipIndex]?.iso ?? null : null;

  const upcomingLeague = league.fixtures
    .filter((f) => !f.played && (f.homeClubId === club.id || f.awayClubId === club.id))
    .sort((a, b) => a.matchday - b.matchday);

  const nextFixture = upcomingLeague[0] ?? null;
  const oppClub = nextFixture
    ? gameState.clubs[
        nextFixture.homeClubId === club.id ? nextFixture.awayClubId : nextFixture.homeClubId
      ]
    : null;
  const isHome = nextFixture?.homeClubId === club.id;
  const nextWeather = nextFixture
    ? generateWeatherForFixture(nextFixture.id, nextFixture.date)
    : null;
  const nextRef = nextFixture ? pickRefereeForFixture(nextFixture.id) : null;

  // Build real 3-week Mo–So mini-calendar grid (21 days) starting on current week's Monday
  const mondayIso = getMondayOfIsoWeek(gameState.currentDate);
  const myClubPlayers = club.rosterIds.map((id) => gameState.players[id]).filter(Boolean);
  const miniDays = Array.from({ length: 21 }, (_, i) => {
    const iso = addDaysIso(mondayIso, i);
    const leagueFx = league.fixtures.find(
      (f) => f.date === iso && (f.homeClubId === club.id || f.awayClubId === club.id)
    );
    let cupFx: { tournamentName: string; oppId: string; isHome: boolean; played: boolean; outcome: 'WIN' | 'DRAW' | 'LOSS' | null; score: string | null } | null = null;
    for (const t of Object.values(gameState.tournaments)) {
      if (t.isNationalTeam) continue;
      for (const r of t.rounds) {
        const hit = r.fixtures.find(
          (f) => f.date === iso && (f.homeClubId === club.id || f.awayClubId === club.id)
        );
        if (hit) {
          const h = hit.homeClubId === club.id;
          let outcome: 'WIN' | 'DRAW' | 'LOSS' | null = null;
          let score: string | null = null;
          if (hit.played && hit.homeScore !== null && hit.awayScore !== null) {
            const myG = h ? hit.homeScore : hit.awayScore;
            const opG = h ? hit.awayScore : hit.homeScore;
            outcome = myG > opG ? 'WIN' : myG === opG ? 'DRAW' : 'LOSS';
            score = `${hit.homeScore}:${hit.awayScore}`;
          }
          cupFx = {
            tournamentName: t.name,
            oppId: h ? hit.awayClubId : hit.homeClubId,
            isHome: h,
            played: hit.played,
            outcome,
            score,
          };
          break;
        }
      }
      if (cupFx) break;
    }

    let leagueOutcome: 'WIN' | 'DRAW' | 'LOSS' | 'NEXT' | 'UPCOMING' | null = null;
    let leagueScore: string | null = null;
    if (leagueFx) {
      if (leagueFx.played && leagueFx.homeScore !== null && leagueFx.awayScore !== null) {
        const h = leagueFx.homeClubId === club.id;
        const myG = h ? leagueFx.homeScore : leagueFx.awayScore;
        const opG = h ? leagueFx.awayScore : leagueFx.homeScore;
        leagueOutcome = myG > opG ? 'WIN' : myG === opG ? 'DRAW' : 'LOSS';
        leagueScore = `${leagueFx.homeScore}:${leagueFx.awayScore}`;
      } else if (nextFixture && leagueFx.id === nextFixture.id) {
        leagueOutcome = 'NEXT';
      } else {
        leagueOutcome = 'UPCOMING';
      }
    }

    const opp = leagueFx
      ? gameState.clubs[leagueFx.homeClubId === club.id ? leagueFx.awayClubId : leagueFx.homeClubId]
      : cupFx
        ? gameState.clubs[cupFx.oppId]
        : null;
    const isMatchHome = leagueFx ? leagueFx.homeClubId === club.id : cupFx ? cupFx.isHome : false;
    const isDeadline = iso.endsWith('-08-31') || iso.endsWith('-01-31');
    const loanReturnsCount = myClubPlayers.filter((p) => p.loanReturnDate === iso).length;
    const isToday = iso === gameState.currentDate;
    return {
      iso,
      dayNum: Number(iso.slice(8, 10)),
      monthShort: iso.slice(5, 7),
      leagueFx,
      leagueOutcome,
      leagueScore,
      cupFx,
      opp,
      isMatchHome,
      isDeadline,
      loanReturnsCount,
      isToday,
    };
  });

  const medical = evaluateWeeklyTrainingPlan(club, gameState.players, gameState.staff);
  const avgEnergy = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.freshness ?? 0), 0) /
      Math.max(1, club.rosterIds.length)
  );
  const avgMorale = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.morale ?? 0), 0) /
      Math.max(1, club.rosterIds.length)
  );

  const moodIndex = Math.round(
    (gameState.board.confidence + avgMorale + club.fanApproval + avgEnergy) / 4
  );
  const weather =
    moodIndex >= 76
      ? {
          label: 'Sonnig',
          desc: 'Starke Einheit zwischen Team, Fans und Vorstand.',
          Icon: Sun,
        }
      : moodIndex >= 60
        ? {
            label: 'Heiter',
            desc: 'Ruhiges Umfeld mit guter Basis.',
            Icon: CloudSun,
          }
        : moodIndex >= 42
          ? {
              label: 'Bewölkt',
              desc: 'Erste Unruhe spürbar – Punkte beruhigen die Lage.',
              Icon: Cloud,
            }
          : {
              label: 'Regnerisch',
              desc: 'Angespannte Stimmung. Moral und Vorstand beobachten.',
              Icon: CloudRain,
            };
  const WeatherIcon = weather.Icon;

  const openIncidents = (gameState.inbox ?? []).filter(
    (m) => m.senderType === 'DISZIPLIN_SKANDAL' && !m.resolved
  );
  const att = gameState.attendance;
  const pauseMessage = skipPausedStop?.messageId
    ? (gameState.inbox ?? []).find((m) => m.id === skipPausedStop.messageId)
    : undefined;
  const oppBriefing = oppClub ? buildOpponentPreMatchBriefing(gameState, oppClub.id) : null;
  const latestColumn = gameState.mediaColumns?.[0];

  const openPreMatchPk = () => {
    updateState((prev) => ({
      ...prev,
      activePressConference: createDynamicPressConference(prev, 'PRE_MATCH'),
    }), false);
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      {/* Kritischer Saisonende-Banner */}
      {seasonComplete && (
        <div className="bg-[#12151a] border border-amber-800 rounded p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-amber-200">
              Saisonende erreicht — alle Ligaspiele absolviert
            </div>
            <p className="text-xs text-zinc-400">
              Abschlussplatzierung: <strong className="text-zinc-200">{rankIdx >= 0 ? `${rankIdx + 1}.` : '-'}</strong> in der {league.name}. Archiviere die Saison, führe Auf-/Abstieg & Relegation durch und starte in die Sommerpause.
            </p>
          </div>
          <button
            onClick={() => void completeSeasonAndStartNext()}
            className="px-4 py-2 rounded border border-amber-700 bg-amber-900 hover:bg-amber-800 text-amber-100 text-xs font-semibold shrink-0"
          >
            Saison abschließen & nächste Saison starten
          </button>
        </div>
      )}

      {/* Sommerpause-Panel (direkt überspringbar) */}
      {summerBreak && (
        <div className="bg-[#12151a] border border-zinc-600 rounded p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                Sommerpause {summerBreak.newSeason}
                {summerBreak.userPromoted && (
                  <span className="ml-2 text-xs text-emerald-400 font-normal">Aufstieg!</span>
                )}
                {summerBreak.userRelegated && (
                  <span className="ml-2 text-xs text-rose-400 font-normal">Abstieg</span>
                )}
              </div>
              <p className="text-zinc-400 mt-0.5">
                Neue Liga: <strong className="text-zinc-200">{summerBreak.userNewLeagueName}</strong> • Vorbereitung läuft • Spieltag 1 am {summerBreak.kickoffDate}
              </p>
            </div>
            <button
              onClick={() => void skipSummerBreak()}
              className="px-4 py-2 rounded border border-zinc-500 bg-zinc-200 hover:bg-white text-zinc-950 font-semibold shrink-0"
            >
              Sommerpause überspringen
            </button>
          </div>
          {summerBreak.summaryLines.length > 0 && (
            <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-2.5 space-y-0.5 text-[11px] text-zinc-400">
              {summerBreak.summaryLines.slice(0, 6).map((line, i) => (
                <div key={i}>• {line}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Kompakter Hinweis auf offene Disziplin-/Skandal-Nachrichten im Postfach */}
      {openIncidents.length > 0 && (
        <div className="bg-[#12151a] border border-rose-900 rounded px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-zinc-200">
            <span className="font-semibold text-rose-300">
              {openIncidents.length} offene Disziplin-/Skandal-Meldung{openIncidents.length > 1 ? 'en' : ''} im Postfach:
            </span>{' '}
            {openIncidents[0].subject}
          </div>
          <button
            onClick={() => setActiveTab('postfach')}
            className="px-3 py-1 rounded-sm border border-rose-800 bg-[#0b0d10] hover:bg-zinc-900 text-rose-200 font-medium shrink-0"
          >
            Im Postfach entscheiden
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
          <div className="text-[11px] text-zinc-500">Tabellenplatz ({league.name})</div>
          <div className="text-xl font-semibold text-zinc-100 mt-1">
            {rankIdx >= 0 ? `${rankIdx + 1}.` : '-'}{' '}
            <span className="text-xs font-normal text-zinc-400">
              ({standing?.points ?? 0} Pkt)
            </span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">Ziel: {gameState.board.seasonObjective}</div>
          {gameState.board.tieredObjectives && (
            <div className="flex flex-wrap gap-1 mt-1 text-[9px]">
              {([
                ['P', gameState.board.tieredObjectives.pflicht.status],
                ['W', gameState.board.tieredObjectives.wunsch.status],
                ['B', gameState.board.tieredObjectives.bonus.status],
              ] as const).map(([short, st]) => (
                <span
                  key={short}
                  className={`px-1 py-0.5 rounded-sm border ${
                    st === 'AUF_KURS' || st === 'ERREICHT'
                      ? 'border-emerald-900 text-emerald-400'
                      : st === 'WACKELT'
                        ? 'border-amber-900 text-amber-300'
                        : 'border-rose-900 text-rose-400'
                  }`}
                >
                  {short}: {st === 'AUF_KURS' ? 'OK' : st === 'ERREICHT' ? '✓' : st === 'WACKELT' ? '~' : '!'}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
          <div className="text-[11px] text-zinc-500">Energie / Moral / Chemie</div>
          <div className="text-lg font-semibold text-zinc-100 mt-1">
            {avgEnergy}% / {avgMorale}% / {gameState.dressingRoom?.cohesion ?? 75}%
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">
            Fans: {(att?.totalFans ?? 0).toLocaleString('de-DE')} ({club.fanApproval}% Stimmung)
          </div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5">
          <div className="text-[11px] text-zinc-500">Budget & Zuschauerschnitt</div>
          <div className="text-base font-semibold text-zinc-100 mt-1">
            {formatEuro(club.transferBudget)}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-1">
            <Users className="w-3 h-3" /> Ø {(att?.avgAttendance ?? 0).toLocaleString('de-DE')} ({att?.moodMode ?? 'POSITIV'})
          </div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-[11px] text-zinc-500">Stimmungs-Wetter</span>
            <WeatherIcon className="w-4 h-4" />
          </div>
          <div className="text-base font-semibold text-zinc-100">{weather.label}</div>
          <div className="text-[11px] text-zinc-500 leading-snug">{weather.desc}</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Real 3-Week Mini-Calendar (Mo-So) + Direct Matchday Start + Upcoming 5 */}
        <section className="lg:col-span-7 space-y-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-zinc-400" /> Mini-Kalender (3 Wochen, Mo–So)
                </h2>
                {nextFixture && oppClub && (
                  <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    Nächstes Spiel: <strong className="text-zinc-200">{isHome ? 'H' : 'A'} {oppClub.name}</strong> ({nextFixture.date})
                    {nextWeather && <> • {nextWeather.type}, {nextWeather.temperatureC}°C</>}
                    {nextRef && <> • SR {nextRef.name}</>}
                    {oppBriefing && <> • Gegner: {oppBriefing.formation} ({oppBriefing.style})</>}
                  </p>
                )}
              </div>
              <button
                onClick={() => setActiveTab('kalender')}
                className="text-[11px] text-zinc-400 hover:text-zinc-200"
              >
                Monatsansicht →
              </button>
            </div>

            <div className="border border-zinc-800 rounded overflow-hidden">
              <div className="grid grid-cols-7 bg-[#0b0d10] border-b border-zinc-800">
                {MINI_CAL_WEEKDAYS.map((wd) => (
                  <div key={wd} className="py-1 text-center text-[10px] font-mono text-zinc-500 uppercase">
                    {wd}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-px bg-zinc-800/70">
                {miniDays.map((d) => {
                  const isNextMatch = d.leagueOutcome === 'NEXT';
                  const dotColor =
                    d.leagueOutcome === 'WIN' || (!d.leagueFx && d.cupFx?.outcome === 'WIN')
                      ? '#10b981'
                      : d.leagueOutcome === 'DRAW' || (!d.leagueFx && d.cupFx?.outcome === 'DRAW')
                        ? '#8d6e63'
                        : d.leagueOutcome === 'LOSS' || (!d.leagueFx && d.cupFx?.outcome === 'LOSS')
                          ? '#f43f5e'
                          : isNextMatch
                            ? '#22c55e'
                            : d.cupFx
                              ? '#f59e0b'
                              : d.leagueFx
                                ? '#a1a1aa'
                                : null;
                  const cellTitle = d.leagueFx && d.opp
                    ? `ST ${d.leagueFx.matchday}: ${d.isMatchHome ? 'H' : 'A'} ${d.opp.name}${d.leagueScore ? ` (${d.leagueScore})` : ''}`
                    : d.cupFx && d.opp
                      ? `${d.cupFx.tournamentName}: ${d.isMatchHome ? 'H' : 'A'} ${d.opp.name}${d.cupFx.score ? ` (${d.cupFx.score})` : ''}`
                      : d.isDeadline
                        ? `${d.iso} • Deadline Day`
                        : d.loanReturnsCount > 0
                          ? `${d.iso} • ${d.loanReturnsCount} Leih-Rückkehr`
                          : d.iso;

                  const isSkipCurrent = skipActiveIso === d.iso;
                  return (
                    <div
                      key={d.iso}
                      onClick={() => isNextMatch && beginDaySkipToMatchday()}
                      title={cellTitle}
                      className={`p-1.5 min-h-[64px] flex flex-col justify-between text-[10px] ${
                        isSkipCurrent
                          ? 'bg-zinc-800 border border-zinc-200'
                          : isNextMatch
                            ? 'bg-zinc-900 border border-emerald-700 cursor-pointer hover:bg-zinc-800'
                            : d.isToday
                              ? 'bg-zinc-900 border border-zinc-500'
                              : 'bg-[#0b0d10]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-mono ${d.isToday ? 'text-zinc-100 font-bold' : 'text-zinc-500'}`}>
                          {d.dayNum}.{d.dayNum === 1 ? `${d.monthShort}.` : ''}
                        </span>
                        <div className="flex items-center gap-0.5">
                          {d.isDeadline && (
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500" title="Deadline Day" />
                          )}
                          {d.loanReturnsCount > 0 && (
                            <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-400" title="Leih-Rückkehr" />
                          )}
                          {dotColor && (
                            <span
                              className="inline-block w-2 h-2 rounded-full"
                              style={{ backgroundColor: dotColor }}
                            />
                          )}
                        </div>
                      </div>

                      {d.opp ? (
                        <div className="flex flex-col items-center gap-0.5">
                          <ClubBadge
                            shortName={d.opp.shortName}
                            primaryColor={d.opp.primaryColor}
                            secondaryColor={d.opp.secondaryColor}
                            badgeUrl={d.opp.badgeUrl}
                            size="sm"
                          />
                          <span className="text-[9px] font-mono text-zinc-300 leading-none">
                            {d.leagueScore ?? d.cupFx?.score ?? (d.isMatchHome ? 'H' : 'A')}
                          </span>
                        </div>
                      ) : (
                        <div className="text-center text-[9px] text-zinc-600 font-mono">
                          {d.isToday ? 'Heute' : d.isDeadline ? 'DD' : d.loanReturnsCount > 0 ? 'Leihe' : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-500">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#10b981' }} /> Sieg</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#8d6e63' }} /> Remis</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#f43f5e' }} /> Niederlage</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#22c55e' }} /> Nächstes Spiel (Klick = Start)</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#f59e0b' }} /> Pokal</span>
            </div>

            {/* Tages-Skip-Fortschritt & Postfach-Stopp */}
            {skipSteps && (
              <div className="border border-[#3d4452] bg-[#111317] rounded-[2px] p-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-200">
                    {skipSteps[skipIndex]?.dayLabel} — {skipSteps[skipIndex]?.note}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[10px] text-zinc-500">
                      Tag {skipIndex + 1}/{skipSteps.length}
                    </span>
                    {!skipPausedStop && (
                      <button
                        onClick={() => {
                          setSkipSteps(null);
                          setSkipIndex(0);
                          startMatchdayLive();
                        }}
                        className="px-2 py-0.5 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] text-[10px] text-zinc-200"
                      >
                        Direkt vorrücken
                      </button>
                    )}
                  </div>
                </div>
                <div className="w-full h-1 bg-[#242832] overflow-hidden">
                  <div
                    className="h-full bg-[#5b667a] transition-all duration-300"
                    style={{ width: `${Math.round(((skipIndex + 1) / skipSteps.length) * 100)}%` }}
                  />
                </div>
                {skipPausedStop && (
                  <div className="border-t border-zinc-800 pt-2 space-y-2">
                    <div className="text-[11px] font-semibold text-amber-300">
                      Zwischenstopp: {skipPausedStop.title}
                    </div>
                    <p className="text-[11px] text-zinc-400">{skipPausedStop.detail}</p>
                    {pauseMessage && !pauseMessage.resolved && pauseMessage.options && pauseMessage.options.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pauseMessage.options.map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => {
                              updateState((prev) => replyToInboxMessage(prev, pauseMessage.id, opt.id), false);
                              showToast(`Entscheidung umgesetzt: ${opt.label}`, 'info');
                              resumeDaySkip();
                            }}
                            className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#12151a] hover:bg-zinc-800 text-[11px] text-zinc-200"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {skipPausedStop.kind === 'INBOX' && (
                        <button
                          onClick={() => {
                            setSkipSteps(null);
                            setSkipPausedStop(null);
                            setActiveTab('postfach');
                          }}
                          className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#12151a] hover:bg-zinc-800 text-[11px] text-zinc-200"
                        >
                          Zum Postfach
                        </button>
                      )}
                      {skipPausedStop.kind === 'OFFER' && (
                        <button
                          onClick={() => {
                            setSkipSteps(null);
                            setSkipPausedStop(null);
                            setActiveTab('transfers');
                          }}
                          className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#12151a] hover:bg-zinc-800 text-[11px] text-zinc-200"
                        >
                          Zu Transfers
                        </button>
                      )}
                      {skipPausedStop.kind === 'INJURY' && (
                        <button
                          onClick={() => {
                            setSkipSteps(null);
                            setSkipPausedStop(null);
                            startMatchdayLive();
                          }}
                          className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#12151a] hover:bg-zinc-800 text-[11px] text-zinc-200"
                        >
                          Aufstellung vor Anpfiff prüfen
                        </button>
                      )}
                      <button
                        onClick={resumeDaySkip}
                        className="px-3 py-1 rounded-sm bg-emerald-800 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                      >
                        Weiter zum Spieltag
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {seasonComplete ? (
                <button
                  onClick={() => void completeSeasonAndStartNext()}
                  className="flex-1 py-2 px-4 rounded border border-amber-700 bg-amber-900 hover:bg-amber-800 text-amber-100 font-semibold text-xs flex items-center justify-center gap-2"
                >
                  Saison abschließen & nächste Saison starten
                </button>
              ) : summerBreak ? (
                <button
                  onClick={() => void skipSummerBreak()}
                  className="flex-1 py-2 px-4 rounded border border-zinc-500 bg-zinc-200 hover:bg-white text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2"
                >
                  Sommerpause überspringen
                </button>
              ) : (
                <button
                  onClick={beginDaySkipToMatchday}
                  disabled={!nextFixture || Boolean(skipSteps)}
                  className="flex-1 py-2 px-4 rounded border border-emerald-700 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Direkt zum nächsten Spieltag
                </button>
              )}
              <button
                onClick={openPreMatchPk}
                disabled={!nextFixture}
                className="py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 text-xs font-medium"
              >
                Pre-Match PK
              </button>
              <button
                onClick={() => setActiveTab('taktik')}
                className="py-2 px-3 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 text-xs font-medium"
              >
                Taktik
              </button>
              <button
                onClick={() => {
                  updateState((prev) => triggerRefereeCriticism(prev), false);
                  showToast('Schiedsrichter-Schelte geäußert.', 'info');
                }}
                className="py-2 px-3 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs"
              >
                SR-Schelte
              </button>
            </div>
          </div>

          {/* Upcoming 5 Matches Preview */}
          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2">
            <h3 className="text-xs font-semibold text-zinc-200">Kommende Partien</h3>
            <div className="divide-y divide-zinc-800/80">
              {upcomingLeague.slice(0, 5).map((f) => {
                const home = f.homeClubId === club.id;
                const opp = gameState.clubs[home ? f.awayClubId : f.homeClubId];
                return (
                  <div key={f.id} className="py-2 flex items-center justify-between text-xs gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[11px] text-zinc-500 font-mono w-20 shrink-0">
                        {f.date}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-zinc-900 border border-zinc-800 text-zinc-400 font-mono shrink-0">
                        {home ? 'H' : 'A'}
                      </span>
                      {opp && (
                        <ClubBadge
                          shortName={opp.shortName}
                          primaryColor={opp.primaryColor}
                          secondaryColor={opp.secondaryColor}
                          badgeUrl={opp.badgeUrl}
                          size="sm"
                        />
                      )}
                      <span className="text-zinc-200 truncate">{opp?.name}</span>
                    </div>
                    <span className="text-[11px] text-zinc-500 font-mono shrink-0">ST {f.matchday}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Medical, Auto Cup Overview, Logbook */}
        <section className="lg:col-span-5 space-y-4">
          <div
            className={`rounded p-4 border ${
              medical.status === 'BLOCKED'
                ? 'bg-rose-950/35 border-rose-800/70'
                : medical.status === 'WARNING'
                  ? 'bg-amber-950/35 border-amber-800/70'
                  : 'bg-[#12151a] border-zinc-800'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-xs text-zinc-100 mb-1.5">
              {medical.status === 'OK' ? (
                <Activity className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              Physio & Teamarzt ({medical.status})
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">{medical.physioAdvice}</p>
            <p className="text-xs text-zinc-500 leading-relaxed mt-1">{medical.doctorAdvice}</p>
          </div>

          <CupBackgroundTicker />

          {latestColumn && (
            <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between text-[10px] text-zinc-500">
                <span>{latestColumn.outletName} • ST {latestColumn.matchday}</span>
                <span className="uppercase">{latestColumn.tone}</span>
              </div>
              <div className="font-semibold text-zinc-100">{latestColumn.headline}</div>
              <p className="text-[11px] text-zinc-400 leading-snug">{latestColumn.body}</p>
            </div>
          )}

          <div className="bg-[#12151a] border border-zinc-800 rounded p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-zinc-200">
                <Award className="w-3.5 h-3.5 text-zinc-400" /> Logbuch
              </div>
              <button onClick={() => setActiveTab('logbuch')} className="text-[11px] text-zinc-400 hover:text-zinc-200">
                Alle
              </button>
            </div>
            <div className="space-y-1.5">
              {gameState.logbook.slice(0, 3).map((entry) => (
                <div key={entry.id} className="text-xs bg-[#0b0d10] rounded p-2 border border-zinc-800">
                  <div className="font-medium text-zinc-200">{entry.title}</div>
                  <div className="text-zinc-500 truncate">{entry.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
        <span>Fokus: Deutschland (1. BL bis 5 Regionalligen) • Version 0.5.2</span>
        <button
          onClick={() => updateState((prev) => triggerManualDismissal(prev, 'Vorstands-Demo-Entlassung'), false)}
          className="text-zinc-500 hover:text-rose-400 flex items-center gap-1"
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Jobbörse testen
        </button>
      </div>
    </div>
  );
};

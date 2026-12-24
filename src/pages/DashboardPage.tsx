import React from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Calendar,
  Cloud,
  CloudRain,
  CloudSun,
  MessageSquare,
  Play,
  ShieldAlert,
  Sun,
  Users,
} from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  answerMediaScandalEvent,
  createDynamicPressConference,
  evaluateWeeklyTrainingPlan,
  generateWeatherForFixture,
  pickRefereeForFixture,
  resolveDisciplineCase,
  respondPressOptIn,
  triggerManualDismissal,
  triggerRefereeCriticism,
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
  const { gameState, setActiveTab, startMatchdayLive, updateState, showToast } = useGame();

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const league = gameState.leagues[club.leagueId];
  const rankIdx = league.table.findIndex((r) => r.clubId === club.id);
  const standing = league.table[rankIdx];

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

  const pk = gameState.activePressConference;
  const mediaEvent = gameState.activeMediaEvent;
  const discCase = gameState.activeDisciplineCase;
  const att = gameState.attendance;

  const openPreMatchPk = () => {
    updateState((prev) => ({
      ...prev,
      activePressConference: createDynamicPressConference(prev, 'PRE_MATCH'),
    }), false);
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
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

                  return (
                    <div
                      key={d.iso}
                      onClick={() => isNextMatch && startMatchdayLive()}
                      title={cellTitle}
                      className={`p-1.5 min-h-[64px] flex flex-col justify-between text-[10px] ${
                        isNextMatch
                          ? 'bg-zinc-900 border border-emerald-600 cursor-pointer hover:bg-zinc-800'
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

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={startMatchdayLive}
                disabled={!nextFixture}
                className="flex-1 py-2 px-4 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Direkt zum nächsten Spieltag
              </button>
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

      {/* Discipline / Scandal / Doping Case (keine Spoiler/Risikoprozente auf Buttons) */}
      {discCase && !discCase.resolved && (
        <section className="bg-[#12151a] border border-zinc-700 rounded p-4 space-y-3">
          <div className="text-[11px] font-semibold text-rose-400">
            Disziplin & Skandal • {discCase.severity}
          </div>
          <h3 className="text-sm font-semibold text-zinc-100">{discCase.headline}</h3>
          <p className="text-xs text-zinc-400">{discCase.description}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => {
                const res = resolveDisciplineCase(gameState, 'FINE');
                updateState(() => res.state, false);
                showToast('Entscheidung umgesetzt: Geldstrafe verhängt.', 'info');
              }}
              className="px-3 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 hover:bg-zinc-800 text-zinc-200"
            >
              Geldstrafe verhängen
            </button>
            <button
              onClick={() => {
                const res = resolveDisciplineCase(gameState, 'SUSPEND');
                updateState(() => res.state, false);
                showToast('Entscheidung umgesetzt: Spieler suspendiert.', 'info');
              }}
              className="px-3 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 hover:bg-zinc-800 text-zinc-200"
            >
              Intern suspendieren
            </button>
            {discCase.severity === 'DOPING_VERSTOSS' && (
              <button
                onClick={() => {
                  const res = resolveDisciplineCase(gameState, 'REPORT_OFFICIAL');
                  updateState(() => res.state, false);
                  showToast('Vorfall offiziell an den Verband gemeldet.', 'info');
                }}
                className="px-3 py-1.5 rounded bg-[#0b0d10] border border-zinc-600 hover:bg-zinc-800 text-zinc-100"
              >
                Offiziell melden
              </button>
            )}
            <button
              onClick={() => {
                const res = resolveDisciplineCase(gameState, 'COVER_UP');
                updateState(() => res.state, false);
                showToast(
                  res.exposed ? 'Vertuschung ist aufgeflogen.' : 'Vorfall wurde intern gehalten.',
                  res.exposed ? 'error' : 'info'
                );
              }}
              className="px-3 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 hover:bg-zinc-800 text-zinc-300"
            >
              Intern vertuschen
            </button>
          </div>
        </section>
      )}

      {/* Media Leak Event */}
      {mediaEvent && !mediaEvent.resolved && mediaEvent.options.length > 0 && (
        <section className="bg-[#12151a] border border-zinc-700 rounded p-4 space-y-3">
          <div className="text-[11px] font-semibold text-amber-300">Medien & Umfeld • {mediaEvent.type}</div>
          <h3 className="text-sm font-semibold text-zinc-100">{mediaEvent.headline}</h3>
          <p className="text-xs text-zinc-400">{mediaEvent.description}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {mediaEvent.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  updateState((prev) => answerMediaScandalEvent(prev, opt.id), false);
                  showToast(`Statement abgegeben: „${opt.label}“.`, 'info');
                }}
                className="text-left p-3 rounded bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-800 text-xs space-y-1"
              >
                <div className="font-semibold text-zinc-100">{opt.label}</div>
                <p className="text-zinc-400 leading-snug">„{opt.quote}“</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Press Conference Opt-In Prompt (full-screen PK overlay opens in AppShell after clicking Ja) */}
      {pk && !pk.answered && pk.optInPending && (
        <section className="bg-[#12151a] border border-zinc-700 rounded p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-zinc-200 font-semibold">
              <MessageSquare className="w-4 h-4 text-zinc-400" />
              Pressekonferenz • {pk.occasion}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0d10] border border-zinc-800 rounded p-4">
            <div className="text-xs text-zinc-200">
              <strong>Der Pressesprecher möchte mit Ihnen sprechen.</strong> Möchten Sie an der Pressekonferenz teilnehmen?
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => updateState((prev) => respondPressOptIn(prev, true), false)}
                className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold"
              >
                Ja, teilnehmen
              </button>
              <button
                onClick={() => {
                  updateState((prev) => respondPressOptIn(prev, false), false);
                  showToast('Pressekonferenz abgesagt.', 'info');
                }}
                className="px-4 py-1.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs"
              >
                Nein, ablehnen
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
        <span>Fokus: Deutschland (1. BL bis 5 Regionalligen) • Version 0.4.1</span>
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

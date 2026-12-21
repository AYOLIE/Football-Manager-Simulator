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
  Trophy,
  Users,
} from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  answerMediaScandalEvent,
  answerPressConference,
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

function addDaysIso(baseIso: string, offset: number): string {
  const d = new Date(`${baseIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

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

  // Build 14-day compact mini-calendar strip
  const miniDays = Array.from({ length: 14 }, (_, i) => {
    const iso = addDaysIso(gameState.currentDate, i);
    const fx = league.fixtures.find(
      (f) => f.date === iso && (f.homeClubId === club.id || f.awayClubId === club.id)
    );
    const opp = fx
      ? gameState.clubs[fx.homeClubId === club.id ? fx.awayClubId : fx.homeClubId]
      : null;
    const isMatchHome = fx ? fx.homeClubId === club.id : false;
    return { iso, dayNum: Number(iso.slice(8, 10)), fx, opp, isMatchHome, isToday: i === 0 };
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
          cls: 'bg-amber-950/35 border-amber-800/60 text-amber-200',
        }
      : moodIndex >= 60
        ? {
            label: 'Heiter',
            desc: 'Ruhiges Umfeld mit guter Basis.',
            Icon: CloudSun,
            cls: 'bg-sky-950/35 border-sky-800/60 text-sky-200',
          }
        : moodIndex >= 42
          ? {
              label: 'Bewölkt',
              desc: 'Erste Unruhe spürbar – Punkte beruhigen die Lage.',
              Icon: Cloud,
              cls: 'bg-zinc-900 border-zinc-700 text-zinc-200',
            }
          : {
              label: 'Regnerisch',
              desc: 'Angespannte Stimmung. Moral und Vorstand beobachten.',
              Icon: CloudRain,
              cls: 'bg-rose-950/35 border-rose-800/60 text-rose-200',
            };
  const WeatherIcon = weather.Icon;

  const pk = gameState.activePressConference;
  const mediaEvent = gameState.activeMediaEvent;
  const discCase = gameState.activeDisciplineCase;
  const att = gameState.attendance;
  const cupSummaries = (gameState.recentCupResults ?? []).slice(0, 4);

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
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-500">Tabellenplatz ({league.name})</div>
          <div className="text-xl font-semibold text-zinc-100 mt-1">
            {rankIdx >= 0 ? `${rankIdx + 1}.` : '-'}{' '}
            <span className="text-xs font-normal text-zinc-400">
              ({standing?.points ?? 0} Pkt)
            </span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">Ziel: {gameState.board.seasonObjective}</div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-500">Energie / Moral / Chemie</div>
          <div className="text-lg font-semibold text-zinc-100 mt-1">
            {avgEnergy}% / {avgMorale}% / {gameState.dressingRoom?.cohesion ?? 75}%
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5">Fans: {club.fanApproval}%</div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-3.5">
          <div className="text-[11px] text-zinc-500">Budget & Zuschauer-Schnitt</div>
          <div className="text-base font-semibold text-zinc-100 mt-1">
            {formatEuro(club.transferBudget)}
          </div>
          <div className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-1">
            <Users className="w-3 h-3" /> Ø {(att?.avgAttendance ?? 0).toLocaleString('de-DE')} ({att?.moodMode ?? 'POSITIV'})
          </div>
        </div>

        <div className={`border rounded-xl p-3.5 flex flex-col justify-between ${weather.cls}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] opacity-80">Stimmungs-Wetter</span>
            <WeatherIcon className="w-4 h-4" />
          </div>
          <div className="text-base font-semibold">{weather.label}</div>
          <div className="text-[11px] opacity-80 leading-snug">{weather.desc}</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Compact 14-Day Mini-Calendar + Direct Matchday Start + Upcoming 5 */}
        <section className="lg:col-span-7 space-y-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-zinc-400" /> Mini-Kalender (nächste 14 Tage)
                </h2>
                {nextFixture && oppClub && (
                  <p className="text-[11px] text-zinc-400 mt-0.5 flex items-center gap-1.5">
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

            <div className="grid grid-cols-7 gap-1.5">
              {miniDays.map((d) => (
                <div
                  key={d.iso}
                  onClick={() => d.fx && startMatchdayLive()}
                  className={`rounded-lg border p-1.5 min-h-[58px] flex flex-col items-center justify-between text-[10px] ${
                    d.fx
                      ? 'bg-emerald-950/35 border-emerald-800/80 cursor-pointer hover:bg-emerald-950/60'
                      : d.isToday
                        ? 'bg-zinc-900 border-zinc-500'
                        : 'bg-[#0b0d10] border-zinc-800/80'
                  }`}
                  title={d.fx && d.opp ? `ST ${d.fx.matchday}: ${d.isMatchHome ? 'H' : 'A'} ${d.opp.name}` : d.iso}
                >
                  <span className={d.isToday ? 'text-zinc-100 font-bold' : 'text-zinc-500'}>
                    {d.dayNum}.
                  </span>
                  {d.opp ? (
                    <div className="flex flex-col items-center gap-0.5">
                      <ClubBadge
                        shortName={d.opp.shortName}
                        primaryColor={d.opp.primaryColor}
                        secondaryColor={d.opp.secondaryColor}
                        badgeUrl={d.opp.badgeUrl}
                        size="sm"
                      />
                      <span className="text-[9px] text-emerald-300 font-medium">
                        {d.isMatchHome ? 'H' : 'A'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[9px] text-zinc-600">{d.isToday ? 'Heute' : '–'}</span>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={startMatchdayLive}
                disabled={!nextFixture}
                className="flex-1 py-2 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Direkt zum nächsten Spieltag
              </button>
              <button
                onClick={openPreMatchPk}
                disabled={!nextFixture}
                className="py-2 px-3 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 text-xs font-medium"
              >
                Pre-Match PK
              </button>
              <button
                onClick={() => setActiveTab('taktik')}
                className="py-2 px-3 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 text-xs font-medium"
              >
                Taktik
              </button>
              <button
                onClick={() => {
                  updateState((prev) => triggerRefereeCriticism(prev), false);
                  showToast('Schiedsrichter-Schelte geäußert.', 'info');
                }}
                className="py-2 px-3 rounded-lg border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs"
              >
                SR-Schelte
              </button>
            </div>
          </div>

          {/* Upcoming 5 Matches Preview */}
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2">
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
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400 shrink-0">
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
                    <span className="text-[11px] text-zinc-500 shrink-0">ST {f.matchday}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Medical, Auto Cup Overview, Logbook */}
        <section className="lg:col-span-5 space-y-4">
          <div
            className={`rounded-xl p-4 border ${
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

          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-zinc-200">
                <Trophy className="w-3.5 h-3.5 text-zinc-400" /> Automatische Pokal-Ergebnisse
              </div>
              <button onClick={() => setActiveTab('tabellen')} className="text-[11px] text-zinc-400 hover:text-zinc-200">
                Übersicht
              </button>
            </div>
            {cupSummaries.length === 0 ? (
              <p className="text-[11px] text-zinc-500">
                Pokal- und Europapokalrunden laufen automatisch im Kalender zwischen den Spieltagen.
              </p>
            ) : (
              <div className="space-y-1.5">
                {cupSummaries.map((cs) => (
                  <div key={cs.id} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-2 text-[11px]">
                    <div className="flex justify-between font-medium text-zinc-200">
                      <span>{cs.tournamentName} – {cs.roundName}</span>
                      <span className="text-zinc-500">{cs.date}</span>
                    </div>
                    {cs.userMatchLine && <div className="text-emerald-400 font-medium">{cs.userMatchLine}</div>}
                    <div className="text-zinc-500 truncate">{cs.headlines.join(' • ')}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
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
                <div key={entry.id} className="text-xs bg-[#0b0d10] rounded-lg p-2 border border-zinc-800">
                  <div className="font-medium text-zinc-200">{entry.title}</div>
                  <div className="text-zinc-500 truncate">{entry.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Discipline / Scandal / Doping Case */}
      {discCase && !discCase.resolved && (
        <section className="bg-[#12151a] border border-rose-800/80 rounded-xl p-4 space-y-3">
          <div className="text-[11px] font-semibold text-rose-300">
            Disziplin & Skandal • {discCase.severity}
          </div>
          <h3 className="text-sm font-semibold text-zinc-100">{discCase.headline}</h3>
          <p className="text-xs text-zinc-400">{discCase.description}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => {
                const res = resolveDisciplineCase(gameState, 'FINE');
                updateState(() => res.state, false);
                showToast(res.summary, 'info');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0b0d10] border border-zinc-700 hover:bg-zinc-800 text-zinc-200"
            >
              Geldstrafe (+Budget)
            </button>
            <button
              onClick={() => {
                const res = resolveDisciplineCase(gameState, 'SUSPEND');
                updateState(() => res.state, false);
                showToast(res.summary, 'info');
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0b0d10] border border-zinc-700 hover:bg-zinc-800 text-zinc-200"
            >
              2 Spiele suspendieren
            </button>
            {discCase.severity === 'DOPING_VERSTOSS' && (
              <button
                onClick={() => {
                  const res = resolveDisciplineCase(gameState, 'REPORT_OFFICIAL');
                  updateState(() => res.state, false);
                  showToast(res.summary, 'success');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white"
              >
                Offiziell melden (5 Sp. Sperre, sicher)
              </button>
            )}
            <button
              onClick={() => {
                const res = resolveDisciplineCase(gameState, 'COVER_UP');
                updateState(() => res.state, false);
                showToast(res.summary, res.exposed ? 'error' : 'info');
              }}
              className="px-3 py-1.5 rounded-lg bg-rose-950/60 border border-rose-800 hover:bg-rose-900 text-rose-200"
            >
              Vertuschen (45% Skandal-Risiko!)
            </button>
          </div>
        </section>
      )}

      {/* Media Leak Event */}
      {mediaEvent && !mediaEvent.resolved && mediaEvent.options.length > 0 && (
        <section className="bg-[#12151a] border border-amber-800/70 rounded-xl p-4 space-y-3">
          <div className="text-[11px] font-semibold text-amber-300">Medien & Umfeld • {mediaEvent.type}</div>
          <h3 className="text-sm font-semibold text-zinc-100">{mediaEvent.headline}</h3>
          <p className="text-xs text-zinc-400">{mediaEvent.description}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {mediaEvent.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  updateState((prev) => answerMediaScandalEvent(prev, opt.id), false);
                  showToast(`Reaktion „${opt.label}“ umgesetzt.`, 'info');
                }}
                className="text-left p-3 rounded-lg bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-800 text-xs space-y-1"
              >
                <div className="font-semibold text-zinc-100">{opt.label}</div>
                <p className="text-zinc-400 leading-snug">„{opt.quote}“</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Opt-In & Multi-Question Press Conference */}
      {pk && !pk.answered && (
        <section className="bg-[#12151a] border border-zinc-800 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-zinc-300 font-medium">
              <MessageSquare className="w-3.5 h-3.5 text-zinc-400" />
              Pressekonferenz • {pk.occasion}
              {pk.lengthLabel && (
                <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-400">
                  {pk.lengthLabel}
                </span>
              )}
            </div>
            {pk.questionsQueue && !pk.optInPending && (
              <span className="text-[11px] text-zinc-500">
                Frage {(pk.currentQuestionIndex ?? 0) + 1} von {pk.questionsQueue.length}
              </span>
            )}
          </div>

          {pk.optInPending ? (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b0d10] border border-zinc-800 rounded-lg p-4">
              <div className="text-xs text-zinc-200">
                <strong>Der Pressesprecher möchte mit Ihnen sprechen</strong> ({pk.questionsQueue?.length ?? 1} Fragen, {pk.lengthLabel ?? 'MITTEL'}). Möchten Sie an der PK teilnehmen?
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => updateState((prev) => respondPressOptIn(prev, true), false)}
                  className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold"
                >
                  Ja, teilnehmen
                </button>
                <button
                  onClick={() => {
                    updateState((prev) => respondPressOptIn(prev, false), false);
                    showToast('PK abgesagt – Fans (-2%) & Vorstand (-1%) reagieren verschnupft.', 'info');
                  }}
                  className="px-4 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs"
                >
                  Nein, ablehnen
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm font-semibold text-zinc-100">„{pk.question}“</p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5">
                {pk.options.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      updateState((prev) => answerPressConference(prev, opt.id), false);
                      showToast(`Antwort „${opt.label}“ gegeben.`, 'success');
                    }}
                    className="text-left p-3 rounded-lg bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-800 transition flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-zinc-100 mb-1">{opt.label}</div>
                      <p className="text-[11px] text-zinc-400 leading-snug">„{opt.quote}“</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px]">
                      <span className={opt.moraleDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                        M {opt.moraleDelta >= 0 ? '+' : ''}{opt.moraleDelta}
                      </span>
                      <span className={opt.fanDelta >= 0 ? 'text-sky-400' : 'text-rose-400'}>
                        F {opt.fanDelta >= 0 ? '+' : ''}{opt.fanDelta}
                      </span>
                      <span className={opt.boardDelta >= 0 ? 'text-amber-300' : 'text-rose-400'}>
                        B {opt.boardDelta >= 0 ? '+' : ''}{opt.boardDelta}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
        <span>Fokus: Deutschland (1. BL bis 5 Regionalligen) • Version 0.4.0</span>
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

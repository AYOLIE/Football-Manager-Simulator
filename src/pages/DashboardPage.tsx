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
} from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  answerMediaScandalEvent,
  answerPressConference,
  evaluateWeeklyTrainingPlan,
  generateWeatherForFixture,
  pickRefereeForFixture,
  triggerManualDismissal,
  triggerRefereeCriticism,
} from '../engine';
import { ClubBadge, formatEuro } from '../components/Shared';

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
  const cupSummaries = (gameState.recentCupResults ?? []).slice(0, 4);

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] text-zinc-500">Tabellenplatz ({league.name})</div>
          <div className="text-2xl font-semibold text-zinc-100 mt-1">
            {rankIdx >= 0 ? `${rankIdx + 1}.` : '-'}{' '}
            <span className="text-sm font-normal text-zinc-400">
              ({standing?.points ?? 0} Pkt)
            </span>
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            Ziel: {gameState.board.seasonObjective}
          </div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] text-zinc-500">Energie / Moral / Kohäsion</div>
          <div className="text-xl font-semibold text-zinc-100 mt-1">
            {avgEnergy}% / {avgMorale}% / {gameState.dressingRoom?.cohesion ?? 75}%
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">Fans: {club.fanApproval}%</div>
        </div>

        <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
          <div className="text-[11px] text-zinc-500">Finanzen & Schulden</div>
          <div className="text-lg font-semibold text-zinc-100 mt-1">
            {formatEuro(club.transferBudget)}
          </div>
          <div className="text-[11px] text-zinc-500 mt-1">
            Risiko:{' '}
            <span
              className={
                gameState.finances?.insolvencyRisk === 'AKUT'
                  ? 'text-rose-400 font-semibold'
                  : gameState.finances?.insolvencyRisk === 'ERHÖHT'
                    ? 'text-amber-300 font-semibold'
                    : 'text-emerald-400'
              }
            >
              {gameState.finances?.insolvencyRisk ?? 'NIEDRIG'}
            </span>
          </div>
        </div>

        <div className={`border rounded-xl p-4 flex flex-col justify-between ${weather.cls}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] opacity-80">Stimmungs-Wetter</span>
            <WeatherIcon className="w-4 h-4" />
          </div>
          <div className="text-lg font-semibold">{weather.label}</div>
          <div className="text-[11px] opacity-80 leading-snug">{weather.desc}</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Direct Next Matchday Start + Upcoming 4 */}
        <section className="lg:col-span-7 space-y-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] text-zinc-500">
                  Nächster Spieltag • ST {gameState.currentMatchday}
                </div>
                <h2 className="text-base font-semibold text-zinc-100">{league.name}</h2>
              </div>
              <span className="text-xs text-zinc-400">{nextFixture?.date ?? 'Saisonende'}</span>
            </div>

            {nextFixture && oppClub ? (
              <div className="bg-[#0b0d10] border border-zinc-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-around">
                  <div className="flex flex-col items-center gap-2 w-36 text-center">
                    <ClubBadge
                      shortName={isHome ? club.shortName : oppClub.shortName}
                      primaryColor={isHome ? club.primaryColor : oppClub.primaryColor}
                      secondaryColor={isHome ? club.secondaryColor : oppClub.secondaryColor}
                      badgeUrl={isHome ? club.badgeUrl : oppClub.badgeUrl}
                      size="lg"
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      {isHome ? club.name : oppClub.name}
                    </span>
                  </div>
                  <div className="text-center">
                    <div className="text-base font-semibold text-zinc-500">vs</div>
                    <div className="text-[11px] text-zinc-500 mt-1">
                      {isHome ? club.stadiumName : oppClub.stadiumName}
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-2 w-36 text-center">
                    <ClubBadge
                      shortName={isHome ? oppClub.shortName : club.shortName}
                      primaryColor={isHome ? oppClub.primaryColor : club.primaryColor}
                      secondaryColor={isHome ? oppClub.secondaryColor : club.secondaryColor}
                      badgeUrl={isHome ? oppClub.badgeUrl : club.badgeUrl}
                      size="lg"
                    />
                    <span className="text-xs font-semibold text-zinc-100">
                      {isHome ? oppClub.name : club.name}
                    </span>
                  </div>
                </div>

                {nextWeather && nextRef && (
                  <div className="pt-2.5 border-t border-zinc-800 flex flex-wrap justify-between gap-2 text-[11px] text-zinc-400">
                    <span>
                      Wetter: <strong className="text-zinc-200">{nextWeather.type}</strong> (
                      {nextWeather.temperatureC}°C, {nextWeather.pitchCondition})
                    </span>
                    <span>
                      SR: <strong className="text-zinc-200">{nextRef.name}</strong> (
                      {nextRef.cardTendency})
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 text-center bg-[#0b0d10] rounded-xl border border-zinc-800 text-zinc-400 text-xs">
                Alle Ligaspiele absolviert. Öffne den Kalender für den Saisonwechsel.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={startMatchdayLive}
                disabled={!nextFixture}
                className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Direkt zum Spieltag starten
              </button>
              <button
                onClick={() => setActiveTab('taktik')}
                className="py-2.5 px-3.5 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium text-xs"
              >
                Taktik
              </button>
              <button
                onClick={() => setActiveTab('training')}
                className="py-2.5 px-3.5 rounded-lg border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium text-xs"
              >
                Training
              </button>
              <button
                onClick={() => {
                  updateState((prev) => triggerRefereeCriticism(prev), false);
                  showToast('Schiedsrichter-Schelte geäußert.', 'info');
                }}
                className="py-2.5 px-3 rounded-lg border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs"
                title="Risiko auf Geldstrafe & Vorstands-Rüge, hebt Team-Trotz"
              >
                SR-Schelte
              </button>
            </div>
          </div>

          {/* Upcoming Matches Preview */}
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" /> Kommende Spiele
              </h3>
              <button
                onClick={() => setActiveTab('kalender')}
                className="text-[11px] text-zinc-400 hover:text-zinc-200"
              >
                Kalender öffnen
              </button>
            </div>
            <div className="divide-y divide-zinc-800/80">
              {upcomingLeague.slice(0, 4).map((f) => {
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

          {/* Automatic Cup / European Results Overview */}
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-zinc-200">
                <Trophy className="w-3.5 h-3.5 text-zinc-400" /> Aktuelle Pokal- & Turnierergebnisse
              </div>
              <button
                onClick={() => setActiveTab('tabellen')}
                className="text-[11px] text-zinc-400 hover:text-zinc-200"
              >
                Übersicht
              </button>
            </div>
            {cupSummaries.length === 0 ? (
              <p className="text-[11px] text-zinc-500">
                Pokal- und Europapokalrunden werden automatisch zwischen den Spieltagen simuliert.
              </p>
            ) : (
              <div className="space-y-2">
                {cupSummaries.map((cs) => (
                  <div
                    key={cs.id}
                    className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-2.5 text-[11px]"
                  >
                    <div className="flex justify-between font-medium text-zinc-200">
                      <span>
                        {cs.tournamentName} – {cs.roundName}
                      </span>
                      <span className="text-zinc-500">{cs.date}</span>
                    </div>
                    {cs.userMatchLine && (
                      <div className="text-emerald-400 mt-0.5 font-medium">
                        Eigenes Spiel: {cs.userMatchLine}
                      </div>
                    )}
                    <div className="text-zinc-500 truncate mt-0.5">
                      {cs.headlines.join(' • ')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-zinc-200">
                <Award className="w-3.5 h-3.5 text-zinc-400" /> Letzte Logbuch-Einträge
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <button
                  onClick={() => setActiveTab('trophaeen')}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  Trophäen ({gameState.trophies?.length ?? 0})
                </button>
                <button
                  onClick={() => setActiveTab('logbuch')}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  Alle
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              {gameState.logbook.slice(0, 3).map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs bg-[#0b0d10] rounded-lg p-2.5 border border-zinc-800"
                >
                  <div className="font-medium text-zinc-200">{entry.title}</div>
                  <div className="text-zinc-500 truncate">{entry.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Media Scandal / Kabinen-Leak Event */}
      {mediaEvent && !mediaEvent.resolved && mediaEvent.options.length > 0 && (
        <section className="bg-[#12151a] border border-amber-800/70 rounded-xl p-5 space-y-3">
          <div className="text-[11px] font-semibold text-amber-300">
            Medien & Umfeld • {mediaEvent.type}
          </div>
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
                <div className="flex flex-wrap gap-2 text-[10px] pt-1">
                  <span className={opt.cohesionDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    Kohäsion {opt.cohesionDelta >= 0 ? '+' : ''}
                    {opt.cohesionDelta}
                  </span>
                  <span className={opt.boardDelta >= 0 ? 'text-sky-400' : 'text-rose-400'}>
                    Vorstand {opt.boardDelta >= 0 ? '+' : ''}
                    {opt.boardDelta}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Press Conference */}
      {pk && !pk.answered && (
        <section className="bg-[#12151a] border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center gap-1.5 text-zinc-400 text-xs font-medium mb-1">
            <MessageSquare className="w-3.5 h-3.5" /> Pressekonferenz • {pk.occasion}
          </div>
          <p className="text-sm font-semibold text-zinc-100 mb-3">„{pk.question}“</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {pk.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  updateState((prev) => answerPressConference(prev, opt.id), false);
                  showToast(`Antwort „${opt.label}“ wirkt auf Moral, Fans & Vorstand.`, 'success');
                }}
                className="text-left p-3 rounded-lg bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-800 transition flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-semibold text-zinc-100 mb-1">{opt.label}</div>
                  <p className="text-xs text-zinc-400 leading-snug">„{opt.quote}“</p>
                </div>
                <div className="flex flex-wrap gap-2 text-[10px]">
                  <span className={opt.moraleDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    Moral {opt.moraleDelta >= 0 ? '+' : ''}
                    {opt.moraleDelta}
                  </span>
                  <span className={opt.fanDelta >= 0 ? 'text-sky-400' : 'text-rose-400'}>
                    Fans {opt.fanDelta >= 0 ? '+' : ''}
                    {opt.fanDelta}
                  </span>
                  <span className={opt.boardDelta >= 0 ? 'text-amber-300' : 'text-rose-400'}>
                    Board {opt.boardDelta >= 0 ? '+' : ''}
                    {opt.boardDelta}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
        <span>Fokus: Deutschland (1. BL bis 5 Regionalligen) • Ausland im Hintergrund</span>
        <button
          onClick={() =>
            updateState((prev) => triggerManualDismissal(prev, 'Vorstands-Demo-Entlassung'), false)
          }
          className="text-zinc-500 hover:text-rose-400 flex items-center gap-1"
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Jobbörse testen
        </button>
      </div>
    </div>
  );
};

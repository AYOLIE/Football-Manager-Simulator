import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Cloud,
  CloudRain,
  CloudSun,
  Flag,
  MessageSquare,
  Play,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  answerPressConference,
  evaluateWeeklyTrainingPlan,
  nominateNationalSquad,
  triggerManualDismissal,
} from '../engine';
import { ClubBadge, formatEuro } from '../components/Shared';
import { COUNTRIES_LIST } from '../data/countries';

export const DashboardPage: React.FC = () => {
  const { gameState, setActiveTab, startMatchdayLive, updateState, showToast } = useGame();
  const [natModalOpen, setNatModalOpen] = useState(false);
  const [selectedNatCode, setSelectedNatCode] = useState('DE');
  const [selectedNatTemp, setSelectedNatTemp] = useState(true);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const league = gameState.leagues[club.leagueId];
  const rankIdx = league.table.findIndex((r) => r.clubId === club.id);
  const standing = league.table[rankIdx];

  const nextFixture = league.fixtures.find(
    (f) =>
      f.matchday === gameState.currentMatchday &&
      !f.played &&
      (f.homeClubId === club.id || f.awayClubId === club.id)
  );
  const oppClub = nextFixture
    ? gameState.clubs[
        nextFixture.homeClubId === club.id ? nextFixture.awayClubId : nextFixture.homeClubId
      ]
    : null;
  const isHome = nextFixture?.homeClubId === club.id;

  const medical = evaluateWeeklyTrainingPlan(club, gameState.players, gameState.staff);
  const avgEnergy = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.freshness ?? 0), 0) /
      Math.max(1, club.rosterIds.length)
  );
  const avgMorale = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.morale ?? 0), 0) /
      Math.max(1, club.rosterIds.length)
  );

  // Kompaktes Stimmungs-Wetter (ohne Ex-Club-Badge / Rivalität)
  const moodIndex = Math.round(
    (gameState.board.confidence + avgMorale + club.fanApproval + avgEnergy) / 4
  );
  const weather =
    moodIndex >= 76
      ? {
          label: 'Sonnig',
          desc: 'Starke Einheit zwischen Mannschaft, Fans und Vorstand.',
          Icon: Sun,
          cls: 'bg-amber-50 border-amber-200 text-amber-900',
          iconCls: 'text-amber-600',
        }
      : moodIndex >= 60
        ? {
            label: 'Heiter',
            desc: 'Ruhiges Umfeld mit guter Grundlage für die nächsten Spieltage.',
            Icon: CloudSun,
            cls: 'bg-sky-50 border-sky-200 text-sky-900',
            iconCls: 'text-sky-600',
          }
        : moodIndex >= 42
          ? {
              label: 'Bewölkt',
              desc: 'Erste Unruhe spürbar – konstante Punkte helfen sofort.',
              Icon: Cloud,
              cls: 'bg-slate-100 border-slate-300 text-slate-800',
              iconCls: 'text-slate-600',
            }
          : {
              label: 'Regnerisch',
              desc: 'Angespannte Stimmung. Energie, Moral und Vorstand im Blick behalten.',
              Icon: CloudRain,
              cls: 'bg-rose-50 border-rose-200 text-rose-900',
              iconCls: 'text-rose-600',
            };
  const WeatherIcon = weather.Icon;

  const pk = gameState.activePressConference;
  const natUnlocked = gameState.manager.reputation >= 75;

  const handleNominate = () => {
    const candidates = Object.values(gameState.players)
      .filter((p) => p.nationalityCode === selectedNatCode)
      .sort((a, b) => b.attributes.overall - a.attributes.overall)
      .slice(0, 23)
      .map((p) => p.id);
    updateState((prev) => nominateNationalSquad(prev, selectedNatCode, candidates, selectedNatTemp));
    setNatModalOpen(false);
    showToast(
      `Kader (${candidates.length} Spieler) für ${gameState.countries[selectedNatCode]?.name} nominiert!`,
      'success'
    );
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Tabellenplatz ({league.name})</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1">
            {rankIdx >= 0 ? `${rankIdx + 1}.` : '-'}{' '}
            <span className="text-sm font-normal text-slate-500">
              ({standing?.points ?? 0} Pkt)
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Ziel: {gameState.board.seasonObjective}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Energie & Moral</div>
          <div className="text-2xl font-semibold text-slate-900 mt-1">
            {avgEnergy}%{' '}
            <span className="text-sm font-normal text-slate-500">/ {avgMorale}%</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Fan-Zustimmung: {club.fanApproval}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Finanzen (Jahr)</div>
          <div className="text-lg font-semibold text-slate-900 mt-1">
            {formatEuro(club.transferBudget)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Gehaltsrahmen: {formatEuro(club.salaryBudgetYearly)}
          </div>
        </div>

        {/* Kompaktes Stimmungs-Wetter */}
        <div className={`border rounded-xl p-4 flex flex-col justify-between ${weather.cls}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium opacity-80">Stimmungs-Wetter</span>
            <WeatherIcon className={`w-5 h-5 ${weather.iconCls}`} />
          </div>
          <div className="text-lg font-semibold mt-0.5">{weather.label}</div>
          <div className="text-[11px] opacity-80 leading-snug mt-0.5">{weather.desc}</div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Matchday-Hub Card (OHNE Ex-Club-Badge / Rivalität) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Matchday-Hub • Spieltag {gameState.currentMatchday}
              </div>
              <h2 className="text-base font-semibold text-slate-900">{league.name}</h2>
            </div>
            <span className="text-xs text-slate-500">{nextFixture?.date ?? 'Saisonende'}</span>
          </div>

          {nextFixture && oppClub ? (
            <div className="flex items-center justify-around py-5 bg-[#f8f9fa] rounded-xl border border-slate-200">
              <div className="flex flex-col items-center gap-2 w-40 text-center">
                <ClubBadge
                  shortName={isHome ? club.shortName : oppClub.shortName}
                  primaryColor={isHome ? club.primaryColor : oppClub.primaryColor}
                  secondaryColor={isHome ? club.secondaryColor : oppClub.secondaryColor}
                  badgeUrl={isHome ? club.badgeUrl : oppClub.badgeUrl}
                  size="lg"
                />
                <span className="text-xs font-semibold text-slate-900">
                  {isHome ? club.name : oppClub.name}
                </span>
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold text-slate-400">vs</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {isHome ? club.stadiumName : oppClub.stadiumName}
                </div>
              </div>
              <div className="flex flex-col items-center gap-2 w-40 text-center">
                <ClubBadge
                  shortName={isHome ? oppClub.shortName : club.shortName}
                  primaryColor={isHome ? oppClub.primaryColor : club.primaryColor}
                  secondaryColor={isHome ? oppClub.secondaryColor : club.secondaryColor}
                  badgeUrl={isHome ? oppClub.badgeUrl : club.badgeUrl}
                  size="lg"
                />
                <span className="text-xs font-semibold text-slate-900">
                  {isHome ? oppClub.name : club.name}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center bg-[#f8f9fa] rounded-xl border border-slate-200 text-slate-500 text-sm">
              Alle Ligaspiele absolviert. Öffne den Kalender für den Saisonwechsel.
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={startMatchdayLive}
              disabled={!nextFixture}
              className="flex-1 py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-medium text-xs flex items-center justify-center gap-2"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Live-Ticker starten
            </button>
            <button
              onClick={() => setActiveTab('taktik')}
              className="py-2.5 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs"
            >
              Aufstellung
            </button>
            <button
              onClick={() => setActiveTab('training')}
              className="py-2.5 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs"
            >
              Training
            </button>
          </div>
        </section>

        {/* Right column: Medical, National Team, Logbook */}
        <section className="lg:col-span-5 space-y-4">
          <div
            className={`rounded-2xl p-4 border ${
              medical.status === 'BLOCKED'
                ? 'bg-rose-50 border-rose-200'
                : medical.status === 'WARNING'
                  ? 'bg-amber-50 border-amber-200'
                  : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-xs text-slate-900 mb-1.5">
              {medical.status === 'OK' ? (
                <Activity className="w-4 h-4 text-emerald-700" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-700" />
              )}
              Physio & Teamarzt ({medical.status})
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{medical.physioAdvice}</p>
            <p className="text-xs text-slate-500 leading-relaxed mt-1">{medical.doctorAdvice}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 font-semibold text-xs text-slate-900">
                <Award className="w-4 h-4 text-slate-600" /> Letzte Logbuch-Einträge
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <button
                  onClick={() => setActiveTab('trophaeen')}
                  className="text-slate-600 hover:text-slate-900 hover:underline"
                >
                  Trophäen ({gameState.trophies?.length ?? 0})
                </button>
                <button
                  onClick={() => setActiveTab('logbuch')}
                  className="text-slate-600 hover:text-slate-900 hover:underline"
                >
                  Alle
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              {gameState.logbook.slice(0, 3).map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs bg-[#f8f9fa] rounded-lg p-2.5 border border-slate-200"
                >
                  <div className="font-medium text-slate-900">{entry.title}</div>
                  <div className="text-slate-500 truncate">{entry.description}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-slate-500" /> Nationalmannschaft
              </div>
              {gameState.manager.nationalTeamCode ? (
                <div className="text-xs text-slate-600 mt-0.5 truncate">
                  {gameState.countries[gameState.manager.nationalTeamCode]?.flagEmoji}{' '}
                  {gameState.countries[gameState.manager.nationalTeamCode]?.name} •{' '}
                  {gameState.manager.nationalSquadPlayerIds.length} Nominierte
                </div>
              ) : (
                <div className="text-xs text-slate-500 mt-0.5">
                  {natUnlocked
                    ? 'Mandat verfügbar'
                    : `Freischaltung ab Reputation 75 (${gameState.manager.reputation}/75)`}
                </div>
              )}
            </div>
            {natUnlocked && !gameState.manager.nationalTeamCode && (
              <button
                onClick={() => setNatModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-[11px] font-medium text-white shrink-0"
              >
                Übernehmen
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Interactive Press Conference */}
      {pk && !pk.answered && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-medium mb-1">
            <MessageSquare className="w-3.5 h-3.5" /> Pressekonferenz • {pk.occasion}
          </div>
          <p className="text-sm font-semibold text-slate-900 mb-4">„{pk.question}“</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {pk.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  updateState((prev) => answerPressConference(prev, opt.id), false);
                  showToast(`Antwort „${opt.label}“ wirkt auf Moral, Fans und Vorstand.`, 'success');
                }}
                className="text-left p-3.5 rounded-xl bg-[#f8f9fa] hover:bg-slate-100 border border-slate-200 transition flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 mb-1">{opt.label}</div>
                  <p className="text-xs text-slate-600 leading-snug">„{opt.quote}“</p>
                </div>
                <div className="flex flex-wrap gap-2 text-[10px] font-medium">
                  <span className={opt.moraleDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    Moral {opt.moraleDelta >= 0 ? '+' : ''}
                    {opt.moraleDelta}
                  </span>
                  <span className={opt.fanDelta >= 0 ? 'text-sky-700' : 'text-rose-700'}>
                    Fans {opt.fanDelta >= 0 ? '+' : ''}
                    {opt.fanDelta}
                  </span>
                  <span className={opt.boardDelta >= 0 ? 'text-amber-700' : 'text-rose-700'}>
                    Vorstand {opt.boardDelta >= 0 ? '+' : ''}
                    {opt.boardDelta}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Subtle footer helper */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
        <span>Fokus: Deutschland (1. BL bis 5 Regionalligen) • Ausland im Hintergrund</span>
        <button
          onClick={() =>
            updateState((prev) => triggerManualDismissal(prev, 'Vorstands-Demo-Entlassung'), false)
          }
          className="text-slate-500 hover:text-rose-700 flex items-center gap-1 transition"
          title="Testet den Wechsel in die ausschließlich deutsche Jobbörse"
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Jobbörse testen
        </button>
      </div>

      {/* National Team Modal */}
      {natModalOpen && (
        <div className="fixed inset-0 bg-slate-900/35 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-lg">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Flag className="w-4 h-4 text-slate-700" /> Nationalmannschaft übernehmen
            </h3>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Nation wählen (echter Länder-Pool)
              </label>
              <select
                value={selectedNatCode}
                onChange={(e) => setSelectedNatCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#f8f9fa] border border-slate-200 text-sm text-slate-900"
              >
                {COUNTRIES_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flagEmoji} {c.name} (Stärke {c.fifaStrength})
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={selectedNatTemp}
                onChange={(e) => setSelectedNatTemp(e.target.checked)}
              />
              Temporär vor dem nächsten Turnier (sonst parallel)
            </label>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setNatModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700"
              >
                Abbrechen
              </button>
              <button
                onClick={handleNominate}
                className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white"
              >
                Top-23 Kader nominieren
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

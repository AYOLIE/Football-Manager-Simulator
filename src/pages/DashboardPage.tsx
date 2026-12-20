import React, { useState } from 'react';
import { Activity, AlertTriangle, Award, Flag, MessageSquare, Play, ShieldAlert, TrendingUp } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { answerPressConference, evaluateWeeklyTrainingPlan, nominateNationalSquad, triggerManualDismissal } from '../engine';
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
    (f) => f.matchday === gameState.currentMatchday && !f.played && (f.homeClubId === club.id || f.awayClubId === club.id)
  );
  const oppClub = nextFixture
    ? gameState.clubs[nextFixture.homeClubId === club.id ? nextFixture.awayClubId : nextFixture.homeClubId]
    : null;
  const isHome = nextFixture?.homeClubId === club.id;

  const medical = evaluateWeeklyTrainingPlan(club, gameState.players, gameState.staff);
  const avgFreshness = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.freshness ?? 0), 0) / Math.max(1, club.rosterIds.length)
  );
  const avgMorale = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.morale ?? 0), 0) / Math.max(1, club.rosterIds.length)
  );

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
    showToast(`Kader (${candidates.length} Spieler) für ${gameState.countries[selectedNatCode]?.name} nominiert!`, 'success');
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Tabellenplatz ({league.name})</div>
          <div className="text-2xl font-extrabold text-white mt-1">
            {rankIdx >= 0 ? `${rankIdx + 1}.` : '-'} <span className="text-sm font-semibold text-slate-400">({standing?.points ?? 0} Pkt)</span>
          </div>
          <div className="text-[11px] text-amber-300 mt-1">Ziel: {gameState.board.seasonObjective}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Kader-Frische & Moral</div>
          <div className="text-2xl font-extrabold text-emerald-400 mt-1">
            {avgFreshness}% <span className="text-sm font-semibold text-sky-400">/ {avgMorale}%</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Fan-Zustimmung: {club.fanApproval}%</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Finanzen (Jahr)</div>
          <div className="text-lg font-extrabold text-white mt-1">{formatEuro(club.transferBudget)}</div>
          <div className="text-[11px] text-slate-400 mt-1">Gehaltsrahmen: {formatEuro(club.salaryBudgetYearly)}</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Nationalmannschaft</div>
          {gameState.manager.nationalTeamCode ? (
            <>
              <div className="text-lg font-extrabold text-amber-300 mt-1">
                {gameState.countries[gameState.manager.nationalTeamCode]?.flagEmoji}{' '}
                {gameState.countries[gameState.manager.nationalTeamCode]?.name}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {gameState.manager.nationalSquadPlayerIds.length} nominierte Spieler
              </div>
            </>
          ) : (
            <>
              <div className="text-sm font-bold text-slate-300 mt-1">
                {natUnlocked ? 'Freigeschaltet!' : `Ab Reputation 75 (${gameState.manager.reputation}/75)`}
              </div>
              {natUnlocked && (
                <button
                  onClick={() => setNatModalOpen(true)}
                  className="mt-1.5 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-[11px] font-bold text-white"
                >
                  Mandat übernehmen
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Next Match Card */}
        <section className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                Nächstes Ligaspiel • Spieltag {gameState.currentMatchday}
              </div>
              <h2 className="text-lg font-bold text-white">{league.name}</h2>
            </div>
            <span className="text-xs text-slate-400">{nextFixture?.date ?? 'Saisonende'}</span>
          </div>

          {nextFixture && oppClub ? (
            <div className="flex items-center justify-around py-4 bg-slate-950/70 rounded-xl border border-slate-800">
              <div className="flex flex-col items-center gap-2 w-40 text-center">
                <ClubBadge
                  shortName={isHome ? club.shortName : oppClub.shortName}
                  primaryColor={isHome ? club.primaryColor : oppClub.primaryColor}
                  secondaryColor={isHome ? club.secondaryColor : oppClub.secondaryColor}
                  size="lg"
                />
                <span className="text-sm font-bold text-white">{isHome ? club.name : oppClub.name}</span>
              </div>
              <div className="text-center">
                <div className="text-2xl font-black text-slate-500">VS</div>
                <div className="text-[11px] text-slate-400 mt-1">{isHome ? club.stadiumName : oppClub.stadiumName}</div>
              </div>
              <div className="flex flex-col items-center gap-2 w-40 text-center">
                <ClubBadge
                  shortName={isHome ? oppClub.shortName : club.shortName}
                  primaryColor={isHome ? oppClub.primaryColor : club.primaryColor}
                  secondaryColor={isHome ? oppClub.secondaryColor : club.secondaryColor}
                  size="lg"
                />
                <span className="text-sm font-bold text-white">{isHome ? oppClub.name : club.name}</span>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center bg-slate-950/70 rounded-xl border border-slate-800 text-slate-400 text-sm">
              Alle Ligaspiele absolviert! Öffne den Kalender für den Saisonwechsel (Auf-/Abstieg).
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              onClick={startMatchdayLive}
              disabled={!nextFixture}
              className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" /> Live-Ticker starten
            </button>
            <button
              onClick={() => setActiveTab('taktik')}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm"
            >
              Taktik anpassen
            </button>
            <button
              onClick={() => setActiveTab('training')}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm"
            >
              Trainingsplan
            </button>
          </div>
        </section>

        {/* Medical & Board Alerts */}
        <section className="lg:col-span-5 space-y-4">
          <div className={`rounded-2xl p-4 border ${
            medical.status === 'BLOCKED'
              ? 'bg-rose-950/40 border-rose-500/40'
              : medical.status === 'WARNING'
                ? 'bg-amber-950/40 border-amber-500/40'
                : 'bg-slate-900 border-slate-800'
          }`}>
            <div className="flex items-center gap-2 font-bold text-sm mb-2">
              {medical.status === 'OK' ? (
                <Activity className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              )}
              Physio & Teamarzt ({medical.status})
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{medical.physioAdvice}</p>
            <p className="text-xs text-slate-400 leading-relaxed mt-1">{medical.doctorAdvice}</p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Award className="w-4 h-4 text-amber-400" /> Letzte Logbuch-Einträge
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button onClick={() => setActiveTab('trophaeen')} className="text-amber-400 hover:underline">
                  Vitrine ({gameState.trophies?.length ?? 0})
                </button>
                <button onClick={() => setActiveTab('logbuch')} className="text-emerald-400 hover:underline">
                  Alle
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {gameState.logbook.slice(0, 3).map((entry) => (
                <div key={entry.id} className="text-xs bg-slate-950/70 rounded-lg p-2.5 border border-slate-800">
                  <div className="font-semibold text-white">{entry.title}</div>
                  <div className="text-slate-400 truncate">{entry.description}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Interactive Press Conference */}
      {pk && !pk.answered && (
        <section className="bg-slate-900 border border-sky-500/30 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
            <MessageSquare className="w-4 h-4" /> Pressekonferenz • {pk.occasion}
          </div>
          <p className="text-base font-bold text-white mb-4">„{pk.question}“</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {pk.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  updateState((prev) => answerPressConference(prev, opt.id), false);
                  showToast(`Antwort "${opt.label}" wirkt auf Moral, Fans und Board.`, 'success');
                }}
                className="text-left p-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-sky-500/50 transition flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-sky-300 mb-1">{opt.label}</div>
                  <p className="text-xs text-slate-300 leading-snug">„{opt.quote}“</p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  <span className={opt.moraleDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    Moral {opt.moraleDelta >= 0 ? '+' : ''}{opt.moraleDelta}
                  </span>
                  <span className={opt.fanDelta >= 0 ? 'text-sky-400' : 'text-rose-400'}>
                    Fans {opt.fanDelta >= 0 ? '+' : ''}{opt.fanDelta}
                  </span>
                  <span className={opt.boardDelta >= 0 ? 'text-amber-300' : 'text-rose-400'}>
                    Board {opt.boardDelta >= 0 ? '+' : ''}{opt.boardDelta}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Subtle footer helper for testing dismissal/job market flow */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2">
        <span className="flex items-center gap-1">
          <TrendingUp className="w-3.5 h-3.5" /> Fokus: Deutschland (1. BL bis 5 Regionalligen) • Ausland läuft im Hintergrund
        </span>
        <button
          onClick={() => updateState((prev) => triggerManualDismissal(prev, 'Vorstands-Demo-Entlassung'), false)}
          className="text-slate-500 hover:text-rose-400 flex items-center gap-1 transition"
          title="Testet den Wechsel in die ausschließlich deutsche Jobbörse (kein Game Over)"
        >
          <ShieldAlert className="w-3.5 h-3.5" /> Jobbörse-Demo testen
        </button>
      </div>

      {/* National Team Modal */}
      {natModalOpen && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Flag className="w-5 h-5 text-amber-400" /> Nationalmannschaft übernehmen
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Nation wählen (echter Länder-Pool)</label>
              <select
                value={selectedNatCode}
                onChange={(e) => setSelectedNatCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              >
                {COUNTRIES_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flagEmoji} {c.name} (Stärke {c.fifaStrength})
                  </option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={selectedNatTemp} onChange={(e) => setSelectedNatTemp(e.target.checked)} />
              Temporär vor dem nächsten Turnier (sonst parallel)
            </label>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setNatModalOpen(false)} className="px-3 py-2 rounded-lg bg-slate-800 text-xs text-slate-300">
                Abbrechen
              </button>
              <button onClick={handleNominate} className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white">
                Top-23 Kader nominieren
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

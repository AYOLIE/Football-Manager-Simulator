import React from 'react';
import { Calendar as CalendarIcon, FastForward } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { resolveSeasonPromotionAndRelegation } from '../engine';

export const CalendarPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const league = gameState.leagues[club.leagueId];

  const myFixtures = league.fixtures
    .filter((f) => f.homeClubId === club.id || f.awayClubId === club.id)
    .sort((a, b) => a.matchday - b.matchday);

  const dfbCup = gameState.tournaments['dfb-pokal'];
  const myCupFixtures = dfbCup
    ? dfbCup.rounds.flatMap((r) =>
        r.fixtures.filter((f) => f.homeClubId === club.id || f.awayClubId === club.id).map((f) => ({ roundName: r.name, f }))
      )
    : [];

  const allLeagueDone = myFixtures.length > 0 && myFixtures.every((f) => f.played);

  const handleSeasonTransition = () => {
    const res = resolveSeasonPromotionAndRelegation(gameState);
    updateState(() => res.nextState, false);
    showToast('Saisonwechsel mit Auf-/Abstieg durchgeführt!', 'success');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-emerald-400" /> Spielplan & Termine
          </h2>
          <p className="text-xs text-slate-400">
            Aktuelles Datum: {gameState.currentDate} • {league.name}
          </p>
        </div>
        {allLeagueDone && (
          <button
            onClick={handleSeasonTransition}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <FastForward className="w-4 h-4" /> Saisonwechsel (Auf-/Abstieg)
          </button>
        )}
      </div>

      {myCupFixtures.length > 0 && (
        <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-amber-300">DFB-Pokal</h3>
          {myCupFixtures.map(({ roundName, f }) => {
            const isHome = f.homeClubId === club.id;
            const opp = gameState.clubs[isHome ? f.awayClubId : f.homeClubId];
            return (
              <div key={f.id} className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 flex items-center justify-between text-xs">
                <div>
                  <span className="text-amber-400 font-bold mr-2">{roundName}</span>
                  <span className="text-slate-400 mr-2">{f.date}</span>
                  <span className="font-bold text-white">
                    {isHome ? `${club.name} vs. ${opp?.name}` : `${opp?.name} vs. ${club.name}`}
                  </span>
                  {f.isLowerTierHomeRightApplied && (
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      Unterklassiges Heimrecht
                    </span>
                  )}
                </div>
                <span className="font-bold text-slate-300">{f.played ? `${f.homeScore}:${f.awayScore}` : 'Ausstehend'}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
            <tr>
              <th className="py-2.5 px-3 text-center">ST</th>
              <th className="py-2.5 px-3 text-left">Datum</th>
              <th className="py-2.5 px-3 text-center">H/A</th>
              <th className="py-2.5 px-3 text-left">Gegner</th>
              <th className="py-2.5 px-3 text-right">Ergebnis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {myFixtures.map((f) => {
              const isHome = f.homeClubId === club.id;
              const opp = gameState.clubs[isHome ? f.awayClubId : f.homeClubId];
              const current = f.matchday === gameState.currentMatchday;
              return (
                <tr key={f.id} className={current ? 'bg-emerald-950/40' : 'hover:bg-slate-800/30'}>
                  <td className="py-2 px-3 text-center font-bold text-slate-300">{f.matchday}</td>
                  <td className="py-2 px-3 text-slate-400">{f.date}</td>
                  <td className="py-2 px-3 text-center">
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isHome ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
                      {isHome ? 'H' : 'A'}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-semibold text-white">{opp?.name}</td>
                  <td className="py-2 px-3 text-right font-bold text-amber-300">
                    {f.played ? `${f.homeScore}:${f.awayScore}` : current ? 'Nächstes Spiel' : '–'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

import React from 'react';
import { Trophy, X } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { dismissCupTickerSummary } from '../engine';

interface CupBackgroundTickerProps {
  compact?: boolean;
}

export const CupBackgroundTicker: React.FC<CupBackgroundTickerProps> = ({ compact = false }) => {
  const { gameState, updateState, setActiveTab } = useGame();
  if (!gameState) return null;

  const visible = (gameState.recentCupResults ?? []).filter((c) => !c.dismissed).slice(0, 4);

  return (
    <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-xs text-zinc-200">
          <Trophy className="w-3.5 h-3.5 text-zinc-400" /> Pokal-Hintergrund-Ticker
        </div>
        <div className="flex items-center gap-2.5 text-[11px]">
          {visible.length > 0 && (
            <button
              onClick={() => updateState((prev) => dismissCupTickerSummary(prev), false)}
              className="text-zinc-500 hover:text-zinc-300"
            >
              Alle ausblenden
            </button>
          )}
          <button
            onClick={() => setActiveTab('tabellen')}
            className="text-zinc-400 hover:text-zinc-200"
          >
            Alle Pokale →
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-[11px] text-zinc-500">
          Keine neuen Pokal- oder Turnierergebnisse. Runden laufen automatisch im Hintergrund zwischen den Ligaspielen.
        </p>
      ) : (
        <div className={compact ? 'grid grid-cols-1 md:grid-cols-2 gap-2' : 'space-y-2'}>
          {visible.map((cs) => (
            <div
              key={cs.id}
              className="rounded bg-[#0b0d10] border border-zinc-800 p-2.5 text-[11px] space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-200 truncate">
                    {cs.tournamentName} — {cs.roundName}
                  </div>
                  <div className="text-[10px] text-zinc-500 font-mono">
                    {cs.date}
                    {cs.matchday ? ` • nach ST ${cs.matchday}` : ''}
                  </div>
                </div>
                <button
                  onClick={() => updateState((prev) => dismissCupTickerSummary(prev, cs.id), false)}
                  className="text-zinc-600 hover:text-zinc-300 p-0.5 shrink-0"
                  title="Karte ausblenden"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {cs.winnerName && (
                <div className="text-[10px] font-medium text-amber-300 border border-amber-900/70 bg-amber-950/30 rounded-sm px-1.5 py-0.5">
                  Turniersieger: {cs.winnerName}
                </div>
              )}

              {cs.results && cs.results.length > 0 ? (
                <div className="space-y-1">
                  {cs.results.slice(0, compact ? 3 : 4).map((r) => (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between gap-2 px-1.5 py-0.5 rounded-sm border ${
                        r.involvesUser
                          ? r.userAdvanced === false
                            ? 'border-rose-900/80 bg-rose-950/25 text-rose-200'
                            : 'border-emerald-900/80 bg-emerald-950/25 text-emerald-200'
                          : 'border-transparent text-zinc-300'
                      }`}
                    >
                      <span className="truncate flex-1">
                        {r.homeName}
                        {r.isUpset && !r.involvesUser && (
                          <span className="ml-1 text-[9px] text-zinc-500 font-mono">[Überraschung]</span>
                        )}
                      </span>
                      <span className="font-mono font-semibold shrink-0">{r.scoreLabel}</span>
                      <span className="truncate flex-1 text-right">{r.awayName}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {cs.userMatchLine && (
                    <div className="text-emerald-400 font-medium">{cs.userMatchLine}</div>
                  )}
                  <div className="text-zinc-500 truncate">{cs.headlines.join(' • ')}</div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

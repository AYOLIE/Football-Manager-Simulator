import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, FastForward } from 'lucide-react';
import { useGame } from '../store/gameStore';
import { resolveSeasonPromotionAndRelegation } from '../engine';

const MONTH_NAMES = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

interface DayEvent {
  id: string;
  date: string;
  label: string;
  sublabel?: string;
  kind: 'MATCH' | 'CUP' | 'LOAN_RETURN' | 'CONTRACT_END';
  outcome?: 'WIN' | 'DRAW' | 'LOSS' | 'NEXT' | 'UPCOMING';
  score?: string;
}

export const CalendarPage: React.FC = () => {
  const { gameState, updateState, startMatchdayLive, showToast } = useGame();
  const initialDate = gameState ? new Date(`${gameState.currentDate}T12:00:00Z`) : new Date();
  const [viewYear, setViewYear] = useState(initialDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getUTCMonth()); // 0..11

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const league = gameState.leagues[club.leagueId];

  const myFixtures = useMemo(
    () =>
      league.fixtures
        .filter((f) => f.homeClubId === club.id || f.awayClubId === club.id)
        .sort((a, b) => a.matchday - b.matchday),
    [league.fixtures, club.id]
  );

  const allLeagueDone = myFixtures.length > 0 && myFixtures.every((f) => f.played);

  const eventsByDate = useMemo(() => {
    const map: Record<string, DayEvent[]> = {};
    const push = (ev: DayEvent) => {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    };

    for (const f of myFixtures) {
      const isHome = f.homeClubId === club.id;
      const opp = gameState.clubs[isHome ? f.awayClubId : f.homeClubId];
      let outcome: DayEvent['outcome'] = 'UPCOMING';
      let score: string | undefined;
      if (f.played && f.homeScore !== null && f.awayScore !== null) {
        score = `${f.homeScore}:${f.awayScore}`;
        const myGoals = isHome ? f.homeScore : f.awayScore;
        const oppGoals = isHome ? f.awayScore : f.homeScore;
        outcome = myGoals > oppGoals ? 'WIN' : myGoals === oppGoals ? 'DRAW' : 'LOSS';
      } else if (f.matchday === gameState.currentMatchday) {
        outcome = 'NEXT';
      }
      push({
        id: f.id,
        date: f.date,
        label: `ST ${f.matchday}: ${isHome ? 'H' : 'A'} ${opp?.shortName ?? '?'}`,
        sublabel: opp?.name,
        kind: 'MATCH',
        outcome,
        score,
      });
    }

    const dfbCup = gameState.tournaments['dfb-pokal'];
    if (dfbCup) {
      for (const r of dfbCup.rounds) {
        for (const f of r.fixtures) {
          if (f.homeClubId !== club.id && f.awayClubId !== club.id) continue;
          const isHome = f.homeClubId === club.id;
          const opp = gameState.clubs[isHome ? f.awayClubId : f.homeClubId];
          let outcome: DayEvent['outcome'] = 'UPCOMING';
          let score: string | undefined;
          if (f.played && f.homeScore !== null && f.awayScore !== null) {
            score = `${f.homeScore}:${f.awayScore}`;
            const myGoals = isHome ? f.homeScore : f.awayScore;
            const oppGoals = isHome ? f.awayScore : f.homeScore;
            outcome = myGoals > oppGoals ? 'WIN' : myGoals === oppGoals ? 'DRAW' : 'LOSS';
          }
          push({
            id: f.id,
            date: f.date,
            label: `Pokal: ${opp?.shortName ?? '?'}`,
            sublabel: `${r.name}${f.isLowerTierHomeRightApplied ? ' • Heimrecht' : ''}`,
            kind: 'CUP',
            outcome,
            score,
          });
        }
      }
    }

    // Leih-Rückkehr & Vertragsende Marker
    for (const pid of club.rosterIds) {
      const p = gameState.players[pid];
      if (!p) continue;
      if (p.loanReturnDate) {
        push({
          id: `loan-${p.id}`,
          date: p.loanReturnDate,
          label: `Leih-Rückkehr: ${p.lastName}`,
          kind: 'LOAN_RETURN',
        });
      }
      if (p.contractUntil === gameState.seasonStartYear + 1) {
        push({
          id: `ctr-${p.id}`,
          date: `${gameState.seasonStartYear + 1}-06-30`,
          label: `Vertragsende: ${p.lastName}`,
          kind: 'CONTRACT_END',
        });
      }
    }

    return map;
  }, [myFixtures, gameState.tournaments, gameState.clubs, gameState.players, gameState.currentMatchday, gameState.seasonStartYear, club.id, club.rosterIds]);

  const monthGrid = useMemo(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth, 1));
    const startWeekday = (first.getUTCDay() + 6) % 7; // Mo=0..So=6
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ iso: null, dayNum: null });
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const handleSeasonTransition = () => {
    const res = resolveSeasonPromotionAndRelegation(gameState);
    updateState(() => res.nextState, false);
    showToast('Saisonwechsel mit Auf-/Abstieg durchgeführt.', 'success');
  };

  const getEventStyle = (ev: DayEvent) => {
    if (ev.kind === 'LOAN_RETURN') return 'bg-sky-50 border-sky-200 text-sky-900';
    if (ev.kind === 'CONTRACT_END') return 'bg-slate-100 border-slate-300 text-slate-700';
    // Ergebnis-Farben für vergangene eigene Spiele: Grün = Sieg, Braun = Unentschieden, Rot = Niederlage
    if (ev.outcome === 'WIN') return 'bg-emerald-600 border-emerald-700 text-white';
    if (ev.outcome === 'DRAW') return 'bg-[#8d6e63] border-[#6d4c41] text-white';
    if (ev.outcome === 'LOSS') return 'bg-rose-600 border-rose-700 text-white';
    if (ev.outcome === 'NEXT') return 'bg-slate-900 border-slate-900 text-white cursor-pointer hover:bg-slate-800';
    return 'bg-[#f8f9fa] border-slate-200 text-slate-800';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-slate-700" /> Kalender & Termine
          </h2>
          <p className="text-xs text-slate-500">
            Aktuelles Datum: {gameState.currentDate} • {league.name}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => shiftMonth(-1)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-[140px] text-center text-sm font-semibold text-slate-900">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </div>
          <button
            onClick={() => shiftMonth(1)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {allLeagueDone && (
            <button
              onClick={handleSeasonTransition}
              className="ml-2 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <FastForward className="w-3.5 h-3.5" /> Saisonwechsel
            </button>
          )}
        </div>
      </div>

      {/* Month Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-7 bg-[#f8f9fa] border-b border-slate-200">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-2 text-center text-[11px] font-semibold text-slate-500">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {monthGrid.map((cell, idx) => {
            const evs = cell.iso ? eventsByDate[cell.iso] ?? [] : [];
            const isToday = cell.iso === gameState.currentDate;
            return (
              <div
                key={idx}
                className={`min-h-[96px] p-1.5 flex flex-col gap-1 ${
                  cell.iso ? (isToday ? 'bg-slate-50 ring-1 ring-inset ring-slate-900' : 'bg-white') : 'bg-[#f8f9fa]/60'
                }`}
              >
                {cell.dayNum !== null && (
                  <div
                    className={`text-[11px] font-medium px-1 ${
                      isToday ? 'text-slate-900 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {cell.dayNum}
                  </div>
                )}
                <div className="space-y-1">
                  {evs.slice(0, 3).map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => ev.outcome === 'NEXT' && startMatchdayLive()}
                      title={`${ev.label}${ev.sublabel ? ` (${ev.sublabel})` : ''}${ev.score ? ` – ${ev.score}` : ''}`}
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-medium leading-tight truncate ${getEventStyle(ev)}`}
                    >
                      {ev.label} {ev.score ? `(${ev.score})` : ''}
                    </div>
                  ))}
                  {evs.length > 3 && (
                    <div className="text-[10px] text-slate-400 px-1">+{evs.length - 3} weitere</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="px-4 py-2.5 bg-[#f8f9fa] border-t border-slate-200 flex flex-wrap gap-4 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" /> Sieg
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#8d6e63]" /> Unentschieden
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-600" /> Niederlage
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-900" /> Nächstes Spiel (klickbar)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-100 border border-sky-300" /> Leih-Rückkehr
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 border border-slate-300" /> Vertragsende
          </span>
        </div>
      </div>
    </div>
  );
};

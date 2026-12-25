import React, { useEffect, useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, FastForward } from 'lucide-react';
import { useGame } from '../store/gameStore';
import {
  getPreseasonEventWindowStatus,
  hostSeasonOpeningFestival,
  isUserSeasonComplete,
  playPreseasonFriendly,
} from '../engine';
import { ClubBadge } from '../components/Shared';
import { CupBackgroundTicker } from '../components/CupBackgroundTicker';

const MONTH_NAMES = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
];
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

interface DayEvent {
  id: string;
  date: string;
  label: string;
  sublabel?: string;
  kind: 'MATCH' | 'CUP' | 'LOAN_RETURN' | 'CONTRACT_END' | 'DEADLINE_DAY';
  outcome?: 'WIN' | 'DRAW' | 'LOSS' | 'NEXT' | 'UPCOMING';
  score?: string;
  opponentClubId?: string;
  isHome?: boolean;
}

export const CalendarPage: React.FC = () => {
  const { gameState, updateState, showToast, startMatchdayLive, completeSeasonAndStartNext, skipSummerBreak } = useGame();
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(7);

  useEffect(() => {
    if (!gameState?.currentDate) return;
    const d = new Date(`${gameState.currentDate}T12:00:00Z`);
    if (!Number.isNaN(d.getTime())) {
      setViewYear(d.getUTCFullYear());
      setViewMonth(d.getUTCMonth());
    }
  }, [gameState?.currentDate]);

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

  const allLeagueDone = isUserSeasonComplete(gameState);
  const summerBreakActive = Boolean(gameState.summerBreak?.active);
  const prepWin = getPreseasonEventWindowStatus(gameState);

  const eventsByDate = useMemo(() => {
    const map: Record<string, DayEvent[]> = {};
    const push = (ev: DayEvent) => {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    };

    for (const f of myFixtures) {
      const isHome = f.homeClubId === club.id;
      const oppId = isHome ? f.awayClubId : f.homeClubId;
      const opp = gameState.clubs[oppId];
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
        label: opp?.shortName ?? '?',
        sublabel: `ST ${f.matchday} • ${opp?.name ?? ''}`,
        kind: 'MATCH',
        outcome,
        score,
        opponentClubId: oppId,
        isHome,
      });
    }

    // DFB-Pokal & Europapokal Termine
    for (const t of Object.values(gameState.tournaments)) {
      if (t.isNationalTeam) continue;
      for (const r of t.rounds) {
        for (const f of r.fixtures) {
          if (f.homeClubId !== club.id && f.awayClubId !== club.id) continue;
          const isHome = f.homeClubId === club.id;
          const oppId = isHome ? f.awayClubId : f.homeClubId;
          const opp = gameState.clubs[oppId];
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
            label: `${t.id === 'dfb-pokal' ? 'Pokal' : t.id.toUpperCase()}`,
            sublabel: `${r.name} • ${opp?.name ?? ''}${f.isLowerTierHomeRightApplied ? ' • Heimrecht' : ''}`,
            kind: 'CUP',
            outcome,
            score,
            opponentClubId: oppId,
            isHome,
          });
        }
      }
    }

    // Deadline Days
    push({
      id: `dd-sum-${gameState.seasonStartYear}`,
      date: `${gameState.seasonStartYear}-08-31`,
      label: 'Deadline Day (Sommer)',
      kind: 'DEADLINE_DAY',
    });
    push({
      id: `dd-win-${gameState.seasonStartYear + 1}`,
      date: `${gameState.seasonStartYear + 1}-01-31`,
      label: 'Deadline Day (Winter)',
      kind: 'DEADLINE_DAY',
    });

    // Leih-Rückkehrer & Vertragsenden / Bosman
    for (const p of Object.values(gameState.players)) {
      const isMine = p.clubId === club.id;
      const isLoanedOutByMe = p.loanedFromClubId === club.id;
      if ((isMine || isLoanedOutByMe) && p.loanReturnDate) {
        push({
          id: `loan-${p.id}`,
          date: p.loanReturnDate,
          label: `${isLoanedOutByMe ? 'Rückkehr' : 'Leihende'}: ${p.lastName}`,
          kind: 'LOAN_RETURN',
        });
      }
      if (isMine && p.contractUntil === gameState.seasonStartYear + 1) {
        push({
          id: `ctr-${p.id}`,
          date: `${gameState.seasonStartYear + 1}-06-30`,
          label: `Vertrag: ${p.lastName}`,
          kind: 'CONTRACT_END',
        });
      }
    }

    return map;
  }, [myFixtures, gameState.tournaments, gameState.clubs, gameState.players, gameState.currentMatchday, gameState.seasonStartYear, club.id]);

  const monthGrid = useMemo(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth, 1));
    const startWeekday = (first.getUTCDay() + 6) % 7;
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

  const jumpToCurrent = () => {
    const d = new Date(`${gameState.currentDate}T12:00:00Z`);
    setViewYear(d.getUTCFullYear());
    setViewMonth(d.getUTCMonth());
  };

  const handleSeasonTransition = () => {
    void completeSeasonAndStartNext();
  };

  const getEventStyle = (ev: DayEvent) => {
    if (ev.kind === 'DEADLINE_DAY') return 'bg-rose-950 border-rose-800 text-rose-200';
    if (ev.kind === 'LOAN_RETURN') return 'bg-sky-950 border-sky-800 text-sky-200';
    if (ev.kind === 'CONTRACT_END') return 'bg-zinc-900 border-zinc-700 text-zinc-300';
    if (ev.outcome === 'WIN') return 'bg-emerald-700 border-emerald-600 text-white';
    if (ev.outcome === 'DRAW') return 'bg-[#795548] border-[#5d4037] text-white';
    if (ev.outcome === 'LOSS') return 'bg-rose-700 border-rose-600 text-white';
    if (ev.outcome === 'NEXT') return 'bg-zinc-100 border-white text-zinc-950 cursor-pointer hover:bg-white font-semibold';
    return 'bg-[#0b0d10] border-zinc-800 text-zinc-300';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-zinc-400" /> Kalender & Termine
          </h2>
          <p className="text-xs text-zinc-500">
            Aktuelles Datum: <strong className="text-zinc-300">{gameState.currentDate}</strong> •{' '}
            {league.name}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={jumpToCurrent} className="px-2.5 py-1.5 rounded-sm border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-[11px] text-zinc-300">
            Aktueller Monat
          </button>
          <button onClick={() => shiftMonth(-1)} className="p-1.5 rounded-sm border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-zinc-300">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="min-w-[130px] text-center text-xs font-semibold text-zinc-100">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </div>
          <button onClick={() => shiftMonth(1)} className="p-1.5 rounded-sm border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-zinc-300">
            <ChevronRight className="w-4 h-4" />
          </button>
          {allLeagueDone && (
            <button onClick={handleSeasonTransition} className="ml-2 px-3.5 py-1.5 rounded border border-amber-700 bg-amber-900 hover:bg-amber-800 text-amber-100 text-xs font-semibold flex items-center gap-1.5">
              <FastForward className="w-3.5 h-3.5" /> Saison abschließen & nächste Saison starten
            </button>
          )}
          {summerBreakActive && (
            <button onClick={() => void skipSummerBreak()} className="ml-2 px-3.5 py-1.5 rounded border border-zinc-600 bg-zinc-200 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5">
              <FastForward className="w-3.5 h-3.5" /> Sommerpause überspringen
            </button>
          )}
        </div>
      </div>

      {allLeagueDone && (
        <div className="bg-[#12151a] border border-amber-800 rounded p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-semibold text-amber-200">Alle Ligaspiele dieser Saison sind abgeschlossen.</div>
            <div className="text-zinc-400">Archivieren, Auf-/Abstieg inkl. Relegation durchführen und in die Sommerpause starten.</div>
          </div>
          <button onClick={handleSeasonTransition} className="px-4 py-2 rounded border border-amber-700 bg-amber-900 hover:bg-amber-800 text-amber-100 font-semibold">
            Saison abschließen & nächste Saison starten
          </button>
        </div>
      )}

      {summerBreakActive && gameState.summerBreak && (
        <div className="bg-[#12151a] border border-zinc-600 rounded p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-semibold text-zinc-100">Sommerpause {gameState.summerBreak.newSeason}</div>
            <div className="text-zinc-400">
              Neue Liga: <strong className="text-zinc-200">{gameState.summerBreak.userNewLeagueName}</strong> • Saisonstart am {gameState.summerBreak.kickoffDate}
            </div>
          </div>
          <button onClick={() => void skipSummerBreak()} className="px-4 py-2 rounded border border-zinc-500 bg-zinc-200 hover:bg-white text-zinc-950 font-semibold">
            Sommerpause überspringen
          </button>
        </div>
      )}

      <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
        <div className="grid grid-cols-7 bg-[#0b0d10] border-b border-zinc-800">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-2 text-center text-[11px] font-semibold text-zinc-500">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-zinc-800/80">
          {monthGrid.map((cell, idx) => {
            const evs = cell.iso ? eventsByDate[cell.iso] ?? [] : [];
            const isToday = cell.iso === gameState.currentDate;
            return (
              <div
                key={idx}
                className={`min-h-[96px] p-1.5 flex flex-col gap-1 ${
                  cell.iso
                    ? isToday
                      ? 'bg-zinc-900/90 border border-zinc-400'
                      : 'bg-[#12151a]'
                    : 'bg-[#0b0d10]/70'
                }`}
              >
                {cell.dayNum !== null && (
                  <div className={`text-[11px] px-1 ${isToday ? 'text-zinc-100 font-bold' : 'text-zinc-500'}`}>
                    {cell.dayNum}
                  </div>
                )}
                <div className="space-y-1">
                  {evs.slice(0, 3).map((ev) => {
                    const opp = ev.opponentClubId ? gameState.clubs[ev.opponentClubId] : null;
                    return (
                      <div
                        key={ev.id}
                        onClick={() => ev.outcome === 'NEXT' && startMatchdayLive()}
                        title={`${ev.label}${ev.sublabel ? ` (${ev.sublabel})` : ''}${ev.score ? ` – ${ev.score}` : ''}`}
                        className={`px-1.5 py-1 rounded border text-[10px] font-medium leading-tight flex items-center gap-1.5 ${getEventStyle(ev)}`}
                      >
                        {opp && (
                          <ClubBadge
                            shortName={opp.shortName}
                            primaryColor={opp.primaryColor}
                            secondaryColor={opp.secondaryColor}
                            badgeUrl={opp.badgeUrl}
                            size="sm"
                          />
                        )}
                        <div className="min-w-0 flex-1 truncate">
                          <div className="truncate">
                            {opp ? `${ev.isHome ? 'H' : 'A'} ` : ''}{ev.label}
                          </div>
                          {ev.score && <div className="text-[9px] font-semibold opacity-95">{ev.score}</div>}
                        </div>
                      </div>
                    );
                  })}
                  {evs.length > 3 && (
                    <div className="text-[10px] text-zinc-500 px-1">+{evs.length - 3} weitere</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-4 py-2.5 bg-[#0b0d10] border-t border-zinc-800 flex flex-wrap gap-4 text-[11px] text-zinc-400">
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-700" /> Sieg</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-[#795548]" /> Unentschieden</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-rose-700" /> Niederlage</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-zinc-100" /> Nächstes Spiel</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-sky-900 border border-sky-700" /> Leih-Rückkehr</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-rose-950 border border-rose-800" /> Deadline Day</span>
        </div>
      </div>

      {(gameState.recentCupResults ?? []).some((c) => !c.dismissed) && (
        <CupBackgroundTicker compact />
      )}

      {/* Vorbereitung: Testspiele, Sommer-Cup & Saison-Eröffnungsfest */}
      <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">Vorbereitung & Vereins-Events</h3>
            <p className="text-[11px] text-zinc-500">
              Testspiele (Match-Rost senken & Eingespieltheit steigern), 4er-Sommer-Cup und Saison-Eröffnungsfest.
            </p>
          </div>
          <span className={`text-[11px] ${prepWin.windowKey ? 'text-emerald-400' : 'text-zinc-500'}`}>
            {prepWin.windowLabel} ({prepWin.friendliesPlayed}/{prepWin.maxFriendlies} Testspiele)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          {([
            ['REGIONAL_TEST', 'Test: Regionalteam'],
            ['GLEICHWERTIG', 'Test: Gleichwertig'],
            ['TOP_GAST', 'Test: Top-Gast'],
          ] as const).map(([tier, label]) => (
            <button
              key={tier}
              disabled={!prepWin.canPlayFriendly}
              onClick={() => {
                const res = playPreseasonFriendly(gameState, tier);
                if (res.error) return showToast(res.error, 'error');
                updateState(() => res.state, false);
                showToast(res.headline ?? 'Testspiel absolviert.', 'success');
              }}
              className="px-3 py-2 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-40 text-zinc-200 font-medium"
            >
              {label}
            </button>
          ))}
          <button
            disabled={!prepWin.canHostSummerEvents || prepWin.summerCupDone}
            onClick={() => {
              const res = playPreseasonFriendly(gameState, 'SOMMER_CUP');
              if (res.error) return showToast(res.error, 'error');
              updateState(() => res.state, false);
              showToast(res.headline ?? 'Sommer-Cup abgeschlossen.', 'success');
            }}
            className="px-3 py-2 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-40 text-zinc-200 font-medium"
          >
            {prepWin.summerCupDone ? 'Sommer-Cup erledigt' : '4er-Sommer-Cup'}
          </button>
          <button
            disabled={!prepWin.canHostSummerEvents || prepWin.openingFestivalDone}
            onClick={() => {
              const res = hostSeasonOpeningFestival(gameState);
              if (res.error) return showToast(res.error, 'error');
              updateState(() => res.state, false);
              showToast(res.headline ?? 'Eröffnungsfest gefeiert.', 'success');
            }}
            className="px-3 py-2 rounded-sm border border-emerald-800 bg-emerald-950/30 hover:bg-emerald-900/50 disabled:opacity-40 text-emerald-200 font-medium"
          >
            {prepWin.openingFestivalDone ? 'Eröffnungsfest erledigt' : 'Eröffnungsfest'}
          </button>
        </div>

        {(gameState.preseasonEvents?.history ?? []).length > 0 && (
          <div className="space-y-1 pt-1 border-t border-zinc-800">
            {gameState.preseasonEvents!.history.slice(0, 4).map((h) => (
              <div key={h.id} className="text-[11px] text-zinc-400 flex flex-wrap justify-between gap-2">
                <span><strong className="text-zinc-200">{h.headline}</strong> ({h.season}) — {h.detail}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

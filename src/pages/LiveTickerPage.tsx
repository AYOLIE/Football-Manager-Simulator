import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  FastForward,
  Flag,
  Flame,
  HeartPulse,
  Megaphone,
  OctagonAlert,
  Play,
  Radio,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { MatchEvent, MatchEventType, MatchSpeed } from '../types';
import { useGame } from '../store/gameStore';
import { applyLiveIntervention, stepLiveMatchMinute } from '../engine';
import { ClubBadge } from '../components/Shared';

const SPEEDS: readonly MatchSpeed[] = ['1x', '2x', '5x', 'Sofort'];

interface EventVisual {
  rowCls: string;
  badgeLabel: string;
  badgeCls: string;
  Icon: React.ComponentType<{ className?: string }>;
  iconCls: string;
}

function getEventVisual(type: MatchEventType): EventVisual {
  switch (type) {
    case 'GOAL':
      return {
        rowCls: 'bg-emerald-950/90 border-emerald-500/70 border-l-4 border-l-emerald-400 text-emerald-50 font-bold ring-1 ring-emerald-400/25 shadow-md',
        badgeLabel: 'TOR',
        badgeCls: 'bg-emerald-400 text-slate-950',
        Icon: Flame,
        iconCls: 'text-emerald-300',
      };
    case 'RED_CARD':
      return {
        rowCls: 'bg-rose-950/90 border-rose-500/70 border-l-4 border-l-rose-500 text-rose-50 font-bold ring-1 ring-rose-500/25 shadow-md',
        badgeLabel: 'ROT',
        badgeCls: 'bg-rose-600 text-white',
        Icon: OctagonAlert,
        iconCls: 'text-rose-400',
      };
    case 'YELLOW_RED_CARD':
      return {
        rowCls: 'bg-rose-950/90 border-rose-500/70 border-l-4 border-l-amber-400 text-rose-50 font-bold ring-1 ring-rose-500/25 shadow-md',
        badgeLabel: 'GELB-ROT',
        badgeCls: 'bg-gradient-to-r from-amber-400 to-rose-600 text-slate-950',
        Icon: OctagonAlert,
        iconCls: 'text-amber-300',
      };
    case 'INJURY':
      return {
        rowCls: 'bg-orange-950/90 border-orange-500/70 border-l-4 border-l-orange-400 text-orange-50 font-bold ring-1 ring-orange-400/20 shadow',
        badgeLabel: 'VERLETZUNG',
        badgeCls: 'bg-orange-400 text-slate-950',
        Icon: HeartPulse,
        iconCls: 'text-orange-300',
      };
    case 'YELLOW_CARD':
      return {
        rowCls: 'bg-amber-950/40 border-amber-500/40 border-l-4 border-l-amber-400 text-amber-100',
        badgeLabel: 'GELB',
        badgeCls: 'bg-amber-400/90 text-slate-950',
        Icon: Flag,
        iconCls: 'text-amber-300',
      };
    case 'WOODWORK':
      return {
        rowCls: 'bg-sky-950/50 border-sky-500/40 border-l-4 border-l-sky-400 text-sky-100',
        badgeLabel: 'ALUMINIUM',
        badgeCls: 'bg-sky-500/30 text-sky-200 border border-sky-400/40',
        Icon: Sparkles,
        iconCls: 'text-sky-300',
      };
    case 'SUBSTITUTION':
      return {
        rowCls: 'bg-indigo-950/40 border-indigo-500/40 text-indigo-100',
        badgeLabel: 'WECHSEL',
        badgeCls: 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/40',
        Icon: ArrowLeftRight,
        iconCls: 'text-indigo-300',
      };
    case 'HALFTIME':
    case 'FULLTIME':
      return {
        rowCls: 'bg-slate-800/90 border-slate-600 text-white font-bold',
        badgeLabel: type === 'HALFTIME' ? 'HALBZEIT' : 'ABPFIFF',
        badgeCls: 'bg-slate-600 text-white',
        Icon: Clock,
        iconCls: 'text-slate-200',
      };
    default:
      return {
        rowCls: 'bg-slate-950/70 border-slate-800 text-slate-300',
        badgeLabel: type === 'OFFSIDE' ? 'ABSEITS' : type === 'KICKOFF' ? 'ANSTOSS' : 'AKTION',
        badgeCls: 'bg-slate-800 text-slate-400',
        Icon: Radio,
        iconCls: 'text-slate-500',
      };
  }
}

export const LiveTickerPage: React.FC = () => {
  const { gameState, updateState, startMatchdayLive, finishMatchdayAndAdvance } = useGame();
  const [speed, setSpeed] = useState<MatchSpeed>('2x');
  const [subOpen, setSubOpen] = useState(false);
  const [subOut, setSubOut] = useState('');
  const [subIn, setSubIn] = useState('');

  const session = gameState?.activeLiveMatch;
  const userClubId = gameState?.manager.currentClubId;

  useEffect(() => {
    if (!session || session.isFinished || !gameState) return;
    if (speed === 'Sofort') {
      let cur = session;
      while (!cur.isFinished) {
        cur = stepLiveMatchMinute(gameState, cur);
      }
      updateState((prev) => ({ ...prev, activeLiveMatch: cur }), false);
      return;
    }
    const delay = speed === '1x' ? 900 : speed === '2x' ? 420 : 150;
    const timer = setTimeout(() => {
      updateState((prev) => {
        if (!prev.activeLiveMatch || prev.activeLiveMatch.isFinished) return prev;
        return { ...prev, activeLiveMatch: stepLiveMatchMinute(prev, prev.activeLiveMatch) };
      }, false);
    }, delay);
    return () => clearTimeout(timer);
  }, [session?.minute, session?.isFinished, speed, gameState, updateState]);

  if (!gameState || !userClubId) return null;

  if (!session) {
    return (
      <div className="max-w-xl mx-auto mt-16 bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <Radio className="w-10 h-10 text-emerald-400 mx-auto" />
        <h2 className="text-xl font-extrabold text-white">Live-Match-Ticker</h2>
        <p className="text-sm text-slate-400">
          Starte Spieltag {gameState.currentMatchday}, um das Spiel mit Geschwindigkeiten (1x, 2x, 5x, Sofort) und Live-Eingriffen zu verfolgen.
        </p>
        <button
          onClick={startMatchdayLive}
          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-2"
        >
          <Play className="w-4 h-4 fill-current" /> Spieltag {gameState.currentMatchday} anpfeifen
        </button>
      </div>
    );
  }

  const homeClub = gameState.clubs[session.homeClubId];
  const awayClub = gameState.clubs[session.awayClubId];
  const isHome = userClubId === session.homeClubId;
  const myActiveLineup = isHome ? session.activeHomeLineup : session.activeAwayLineup;
  const myClub = gameState.clubs[userClubId];
  const myBench = myClub.rosterIds.filter((id) => !myActiveLineup.includes(id));

  const keyEvents: MatchEvent[] = session.events.filter(
    (e) => e.type === 'GOAL' || e.type === 'RED_CARD' || e.type === 'YELLOW_RED_CARD' || e.type === 'INJURY'
  );

  const intervene = (type: 'TIME_WASTING' | 'ALL_OUT_ATTACK' | 'PARK_THE_BUS' | 'CAPTAIN_SPEECH') => {
    updateState(
      (prev) =>
        prev.activeLiveMatch
          ? {
              ...prev,
              activeLiveMatch: applyLiveIntervention(prev.activeLiveMatch, userClubId, type, prev.players),
            }
          : prev,
      false
    );
  };

  const confirmSub = () => {
    if (!subOut || !subIn) return;
    updateState(
      (prev) =>
        prev.activeLiveMatch
          ? {
              ...prev,
              activeLiveMatch: applyLiveIntervention(prev.activeLiveMatch, userClubId, 'SUBSTITUTE', prev.players, {
                outPlayerId: subOut,
                inPlayerId: subIn,
              }),
            }
          : prev,
      false
    );
    setSubOpen(false);
    setSubOut('');
    setSubIn('');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Scoreboard */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
          <span>{session.competitionName} • Spieltag {gameState.currentMatchday}</span>
          <div className="flex items-center gap-1.5">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                onClick={() => setSpeed(sp)}
                disabled={session.isFinished}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                  speed === sp ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-around">
          <div className="flex items-center gap-3 w-56">
            <ClubBadge shortName={homeClub.shortName} primaryColor={homeClub.primaryColor} secondaryColor={homeClub.secondaryColor} size="lg" />
            <div className="font-extrabold text-white text-base truncate">{homeClub.name}</div>
          </div>

          <div className="text-center">
            <div className="text-4xl font-black text-white tracking-wider">
              {session.homeScore} : {session.awayScore}
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-slate-950 border border-emerald-500/40 text-xs font-bold text-emerald-400">
              {session.isFinished ? 'Abpfiff (90’)' : `${session.minute}’`}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Schüsse {session.homeShots}:{session.awayShots} • Ballbesitz {session.homePossession}%:{100 - session.homePossession}%
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 w-56 text-right">
            <div className="font-extrabold text-white text-base truncate">{awayClub.name}</div>
            <ClubBadge shortName={awayClub.shortName} primaryColor={awayClub.primaryColor} secondaryColor={awayClub.secondaryColor} size="lg" />
          </div>
        </div>

        {/* Highlighted Key Events Summary (instant glance at 5x / Sofort) */}
        {keyEvents.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-800 flex flex-wrap gap-2">
            {keyEvents.map((ev) => {
              const pName = ev.primaryPlayerId ? gameState.players[ev.primaryPlayerId]?.lastName : '';
              const chipCls =
                ev.type === 'GOAL'
                  ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
                  : ev.type === 'INJURY'
                    ? 'bg-orange-950/90 border-orange-400/60 text-orange-200'
                    : 'bg-rose-950/90 border-rose-500/70 text-rose-200';
              const tag =
                ev.type === 'GOAL'
                  ? 'TOR'
                  : ev.type === 'INJURY'
                    ? 'VERL.'
                    : ev.type === 'YELLOW_RED_CARD'
                      ? 'G/R'
                      : 'ROT';
              return (
                <span key={`sum-${ev.id}`} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${chipCls}`}>
                  <span className="font-mono opacity-80">{ev.minute}’</span>
                  <span>{tag}</span>
                  {pName && <span className="text-white">{pName}</span>}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Interventions Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSubOpen((v) => !v)}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-white flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" /> Auswechseln ({isHome ? session.modifiers.homeSubsUsed : session.modifiers.awaySubsUsed}/5)
          </button>
          <button
            onClick={() => intervene('TIME_WASTING')}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-amber-700 disabled:opacity-40 text-xs font-bold text-amber-200 flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5" /> Zeitspiel
          </button>
          <button
            onClick={() => intervene('ALL_OUT_ATTACK')}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-700 disabled:opacity-40 text-xs font-bold text-rose-200 flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" /> Vollgas
          </button>
          <button
            onClick={() => intervene('PARK_THE_BUS')}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-sky-700 disabled:opacity-40 text-xs font-bold text-sky-200 flex items-center gap-1.5"
          >
            <Shield className="w-3.5 h-3.5" /> Block dichtmachen
          </button>
          <button
            onClick={() => intervene('CAPTAIN_SPEECH')}
            disabled={session.isFinished || (isHome ? session.modifiers.homeMoraleBoostUsed : session.modifiers.awayMoraleBoostUsed)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-700 disabled:opacity-40 text-xs font-bold text-emerald-200 flex items-center gap-1.5"
          >
            <Megaphone className="w-3.5 h-3.5" /> Kapitäns-Ansprache
          </button>
        </div>

        {session.isFinished && (
          <button
            onClick={() => void finishMatchdayAndAdvance(session)}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5"
          >
            <FastForward className="w-4 h-4" /> Spieltag abschließen & weiter
          </button>
        )}
      </div>

      {/* Sub Selector */}
      {subOpen && !session.isFinished && (
        <div className="bg-slate-900 border border-emerald-500/40 rounded-xl p-3 flex flex-wrap items-center gap-3 text-xs">
          <select value={subOut} onChange={(e) => setSubOut(e.target.value)} className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white">
            <option value="">Raus (Startelf)…</option>
            {myActiveLineup.map((id) => (
              <option key={id} value={id}>{gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName}</option>
            ))}
          </select>
          <select value={subIn} onChange={(e) => setSubIn(e.target.value)} className="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-white">
            <option value="">Rein (Bank/Kader)…</option>
            {myBench.map((id) => (
              <option key={id} value={id}>{gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} ({gameState.players[id]?.attributes.overall})</option>
            ))}
          </select>
          <button onClick={confirmSub} className="px-3 py-1.5 rounded bg-emerald-600 text-white font-bold">
            Wechsel durchführen
          </button>
        </div>
      )}

      {/* Event Stream */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 max-h-[440px] overflow-y-auto space-y-2">
        {[...session.events].reverse().map((ev) => {
          const vis = getEventVisual(ev.type);
          const Icon = vis.Icon;
          return (
            <div key={ev.id} className={`px-3 py-2.5 rounded-xl border text-xs flex items-center gap-3 transition ${vis.rowCls}`}>
              <span className="font-mono font-black text-slate-300 w-9 shrink-0">{ev.minute}’</span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide shrink-0 ${vis.badgeCls}`}>
                <Icon className="w-3 h-3" />
                {vis.badgeLabel}
              </span>
              <span className="leading-snug">{ev.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

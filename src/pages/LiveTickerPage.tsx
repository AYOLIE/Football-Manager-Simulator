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
import type { FormationName, MatchEvent, MatchEventType, MatchSpeed, TacticalStyle } from '../types';
import { useGame } from '../store/gameStore';
import {
  ALL_FORMATIONS,
  ALL_TACTICAL_STYLES,
  applyLiveIntervention,
  autoPickLineup,
  stepLiveMatchMinute,
} from '../engine';
import { ClubBadge } from '../components/Shared';

const SPEEDS: readonly MatchSpeed[] = ['1x', '2x', '5x', 'Sofort'];

interface EventVisual {
  cardCls: string;
  badgeLabel: string;
  badgeCls: string;
  Icon: React.ComponentType<{ className?: string }>;
}

function getEventVisual(type: MatchEventType): EventVisual {
  switch (type) {
    case 'GOAL':
    case 'OWN_GOAL':
      return {
        cardCls:
          type === 'OWN_GOAL'
            ? 'bg-rose-950/45 border-rose-700/80 text-rose-100 font-semibold'
            : 'bg-emerald-950/60 border-emerald-700/80 text-emerald-100 font-semibold',
        badgeLabel: type === 'OWN_GOAL' ? 'EIGENTOR' : 'TOR',
        badgeCls: type === 'OWN_GOAL' ? 'bg-rose-700 text-white' : 'bg-emerald-600 text-white',
        Icon: Flame,
      };
    case 'RED_CARD':
      return {
        cardCls: 'bg-rose-950/60 border-rose-700/80 text-rose-100 font-semibold',
        badgeLabel: 'ROT',
        badgeCls: 'bg-rose-600 text-white',
        Icon: OctagonAlert,
      };
    case 'YELLOW_RED_CARD':
      return {
        cardCls: 'bg-rose-950/60 border-rose-700/80 text-rose-100 font-semibold',
        badgeLabel: 'G/R',
        badgeCls: 'bg-rose-600 text-white',
        Icon: OctagonAlert,
      };
    case 'INJURY':
      return {
        cardCls: 'bg-amber-950/50 border-amber-700/70 text-amber-100 font-semibold',
        badgeLabel: 'VERL.',
        badgeCls: 'bg-amber-600 text-white',
        Icon: HeartPulse,
      };
    case 'YELLOW_CARD':
      return {
        cardCls: 'bg-yellow-950/35 border-yellow-800/70 text-yellow-100',
        badgeLabel: 'GELB',
        badgeCls: 'bg-yellow-500 text-zinc-950',
        Icon: Flag,
      };
    case 'WOODWORK':
      return {
        cardCls: 'bg-sky-950/40 border-sky-800/70 text-sky-100',
        badgeLabel: 'ALU',
        badgeCls: 'bg-sky-600 text-white',
        Icon: Sparkles,
      };
    case 'SUBSTITUTION':
      return {
        cardCls: 'bg-zinc-900 border-zinc-700 text-zinc-200',
        badgeLabel: 'WECHSEL',
        badgeCls: 'bg-zinc-700 text-zinc-100',
        Icon: ArrowLeftRight,
      };
    case 'HALFTIME':
    case 'FULLTIME':
      return {
        cardCls: 'bg-zinc-900 border-zinc-700 text-zinc-100 font-semibold',
        badgeLabel: type === 'HALFTIME' ? 'HZ' : 'ENDE',
        badgeCls: 'bg-zinc-200 text-zinc-950',
        Icon: Clock,
      };
    default:
      return {
        cardCls: 'bg-[#0b0d10] border-zinc-800 text-zinc-300',
        badgeLabel: type === 'OFFSIDE' ? 'ABSEITS' : type === 'KICKOFF' ? 'ANSTOSS' : 'AKTION',
        badgeCls: 'bg-zinc-800 text-zinc-300',
        Icon: Radio,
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
      <div className="max-w-lg mx-auto mt-16 bg-[#12151a] border border-zinc-800 rounded-xl p-8 text-center space-y-4">
        <Radio className="w-8 h-8 text-zinc-400 mx-auto" />
        <h2 className="text-lg font-semibold text-zinc-100">Matchday Live-Ticker</h2>
        <p className="text-xs text-zinc-400">
          Starte Spieltag {gameState.currentMatchday}, um die Partie live zu verfolgen.
        </p>
        <button
          onClick={startMatchdayLive}
          className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-2"
        >
          <Play className="w-3.5 h-3.5 fill-current" /> Spieltag {gameState.currentMatchday}{' '}
          anpfeifen
        </button>
      </div>
    );
  }

  const homeClub = gameState.clubs[session.homeClubId];
  const awayClub = gameState.clubs[session.awayClubId];
  const isHome = userClubId === session.homeClubId;
  const myClub = gameState.clubs[userClubId];
  const myActiveLineup = isHome ? session.activeHomeLineup : session.activeAwayLineup;
  const myBench = myClub.rosterIds.filter((id) => !myActiveLineup.includes(id));

  const intervene = (
    type: 'TIME_WASTING' | 'ALL_OUT_ATTACK' | 'PARK_THE_BUS' | 'CAPTAIN_SPEECH'
  ) => {
    updateState(
      (prev) =>
        prev.activeLiveMatch
          ? {
              ...prev,
              activeLiveMatch: applyLiveIntervention(
                prev.activeLiveMatch,
                userClubId,
                type,
                prev.players
              ),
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
              activeLiveMatch: applyLiveIntervention(
                prev.activeLiveMatch,
                userClubId,
                'SUBSTITUTE',
                prev.players,
                { outPlayerId: subOut, inPlayerId: subIn }
              ),
            }
          : prev,
      false
    );
    setSubOpen(false);
    setSubOut('');
    setSubIn('');
  };

  const switchFormation = (formation: FormationName) => {
    updateState((prev) => {
      const c = prev.clubs[userClubId];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [userClubId]: { ...c, tactics: autoPickLineup(c, prev.players, formation) },
        },
      };
    }, false);
  };

  const switchStyle = (style: TacticalStyle) => {
    updateState((prev) => {
      const c = prev.clubs[userClubId];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [userClubId]: { ...c, tactics: { ...c.tactics, style } },
        },
      };
    }, false);
  };

  const renderEventRow = (ev: MatchEvent) => {
    const vis = getEventVisual(ev.type);
    const Icon = vis.Icon;
    const isNeutral =
      !ev.clubId || ev.type === 'KICKOFF' || ev.type === 'HALFTIME' || ev.type === 'FULLTIME';
    const isHomeEv = ev.clubId === session.homeClubId;

    const pill = (
      <div className={`px-3 py-2 rounded-lg border text-xs flex items-center gap-2 ${vis.cardCls}`}>
        <span className="font-mono font-semibold text-zinc-400 shrink-0">{ev.minute}’</span>
        <span
          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${vis.badgeCls}`}
        >
          <Icon className="w-3 h-3" /> {vis.badgeLabel}
        </span>
        <span className="leading-snug">{ev.text}</span>
      </div>
    );

    if (isNeutral) {
      return (
        <div key={ev.id} className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-start-3 md:col-span-8">{pill}</div>
        </div>
      );
    }

    return (
      <div key={ev.id} className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>{isHomeEv ? pill : null}</div>
        <div>{!isHomeEv ? pill : null}</div>
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* EINZIGER Kopfblock: Links Heim | Mitte große Spieluhr + umschaltbare Taktik + Eingriffe | Rechts Gast — OHNE Zwischen-Bar! */}
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4">
          {/* Home */}
          <div className="md:col-span-3 flex items-center gap-3">
            <ClubBadge
              shortName={homeClub.shortName}
              primaryColor={homeClub.primaryColor}
              secondaryColor={homeClub.secondaryColor}
              badgeUrl={homeClub.badgeUrl}
              size="lg"
            />
            <div className="min-w-0">
              <div className="font-semibold text-zinc-100 text-sm truncate">{homeClub.name}</div>
              <div className="text-[11px] text-zinc-500">
                Schüsse {session.homeShots} • Ball {session.homePossession}%
              </div>
            </div>
          </div>

          {/* Center: Große Spieluhr + Spielstand + Speed + integrierte Taktik & Aktionen */}
          <div className="md:col-span-6 text-center bg-[#0b0d10] border border-zinc-800 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-center gap-4">
              <span className="text-3xl font-semibold text-zinc-100 tracking-wide">
                {session.homeScore} : {session.awayScore}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#12151a] border border-zinc-700 text-lg font-mono font-bold text-emerald-400">
                <Clock className="w-4 h-4 text-zinc-400" />
                {session.isFinished ? '90’' : `${String(session.minute).padStart(2, '0')}’`}
              </span>
            </div>

            <div className="text-[10px] text-zinc-500">
              {session.competitionName}
              {session.weather ? ` • ${session.weather.type} (${session.weather.temperatureC}°C)` : ''}
              {session.referee ? ` • SR: ${session.referee.name}` : ''}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeed(sp)}
                  disabled={session.isFinished}
                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                    speed === sp
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#12151a] text-zinc-400 border-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  {sp}
                </button>
              ))}
              <select
                value={myClub.tactics.formation}
                onChange={(e) => switchFormation(e.target.value as FormationName)}
                disabled={session.isFinished}
                className="px-2 py-0.5 rounded bg-[#12151a] border border-zinc-700 text-[10px] font-medium text-zinc-200"
              >
                {ALL_FORMATIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <select
                value={myClub.tactics.style}
                onChange={(e) => switchStyle(e.target.value as TacticalStyle)}
                disabled={session.isFinished}
                className="px-2 py-0.5 rounded bg-[#12151a] border border-zinc-700 text-[10px] font-medium text-zinc-200"
              >
                {ALL_TACTICAL_STYLES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
              {!session.isFinished ? (
                <>
                  <button
                    onClick={() => setSubOpen((v) => !v)}
                    className="px-2 py-1 rounded border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-[10px] text-zinc-200 inline-flex items-center gap-1"
                  >
                    <ArrowLeftRight className="w-3 h-3" /> Wechsel (
                    {isHome ? session.modifiers.homeSubsUsed : session.modifiers.awaySubsUsed}/5)
                  </button>
                  <button
                    onClick={() => intervene('ALL_OUT_ATTACK')}
                    className="px-2 py-1 rounded border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-[10px] text-rose-300 inline-flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3" /> Vollgas
                  </button>
                  <button
                    onClick={() => intervene('PARK_THE_BUS')}
                    className="px-2 py-1 rounded border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-[10px] text-sky-300 inline-flex items-center gap-1"
                  >
                    <Shield className="w-3 h-3" /> Block
                  </button>
                  <button
                    onClick={() => intervene('TIME_WASTING')}
                    className="px-2 py-1 rounded border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 text-[10px] text-amber-300 inline-flex items-center gap-1"
                  >
                    <Clock className="w-3 h-3" /> Zeitspiel
                  </button>
                  <button
                    onClick={() => intervene('CAPTAIN_SPEECH')}
                    disabled={
                      isHome
                        ? session.modifiers.homeMoraleBoostUsed
                        : session.modifiers.awayMoraleBoostUsed
                    }
                    className="px-2 py-1 rounded border border-zinc-800 bg-[#12151a] hover:bg-zinc-800 disabled:opacity-35 text-[10px] text-emerald-300 inline-flex items-center gap-1"
                  >
                    <Megaphone className="w-3 h-3" /> Ansprache
                  </button>
                </>
              ) : (
                <button
                  onClick={() => void finishMatchdayAndAdvance(session)}
                  className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <FastForward className="w-3.5 h-3.5" /> Spieltag abschließen & weiter
                </button>
              )}
            </div>

            {subOpen && !session.isFinished && (
              <div className="pt-2 border-t border-zinc-800 flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
                <select
                  value={subOut}
                  onChange={(e) => setSubOut(e.target.value)}
                  className="px-2 py-1 rounded bg-[#12151a] border border-zinc-700 text-zinc-100"
                >
                  <option value="">Raus…</option>
                  {myActiveLineup.map((id) => (
                    <option key={id} value={id}>
                      {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName}
                    </option>
                  ))}
                </select>
                <select
                  value={subIn}
                  onChange={(e) => setSubIn(e.target.value)}
                  className="px-2 py-1 rounded bg-[#12151a] border border-zinc-700 text-zinc-100"
                >
                  <option value="">Rein…</option>
                  {myBench.map((id) => (
                    <option key={id} value={id}>
                      {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} (
                      {gameState.players[id]?.attributes.overall})
                    </option>
                  ))}
                </select>
                <button
                  onClick={confirmSub}
                  className="px-2.5 py-1 rounded bg-emerald-700 text-white font-semibold"
                >
                  OK
                </button>
              </div>
            )}
          </div>

          {/* Away */}
          <div className="md:col-span-3 flex items-center justify-end gap-3 text-right">
            <div className="min-w-0">
              <div className="font-semibold text-zinc-100 text-sm truncate">{awayClub.name}</div>
              <div className="text-[11px] text-zinc-500">
                Schüsse {session.awayShots} • Ball {100 - session.homePossession}%
              </div>
            </div>
            <ClubBadge
              shortName={awayClub.shortName}
              primaryColor={awayClub.primaryColor}
              secondaryColor={awayClub.secondaryColor}
              badgeUrl={awayClub.badgeUrl}
              size="lg"
            />
          </div>
        </div>
      </div>

      {/* Direkt darunter: zweispaltiger Ereignis-Feed (OHNE Zwischen-Bar!) */}
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
        <div className="max-h-[480px] overflow-y-auto space-y-2 pr-1">
          {[...session.events].reverse().map(renderEventRow)}
        </div>
      </div>
    </div>
  );
};

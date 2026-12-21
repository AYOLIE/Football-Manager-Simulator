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
import { ALL_FORMATIONS, applyLiveIntervention, autoPickLineup, stepLiveMatchMinute } from '../engine';
import { ClubBadge } from '../components/Shared';

const SPEEDS: readonly MatchSpeed[] = ['1x', '2x', '5x', 'Sofort'];
const STYLES: readonly TacticalStyle[] = [
  'Ausgewogen',
  'Gegenpressing',
  'Ballbesitz',
  'Konter',
  'Abwehrriegel',
];

interface EventVisual {
  cardCls: string;
  badgeLabel: string;
  badgeCls: string;
  Icon: React.ComponentType<{ className?: string }>;
}

function getEventVisual(type: MatchEventType): EventVisual {
  switch (type) {
    case 'GOAL':
      return {
        cardCls: 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold',
        badgeLabel: 'TOR',
        badgeCls: 'bg-emerald-600 text-white',
        Icon: Flame,
      };
    case 'RED_CARD':
      return {
        cardCls: 'bg-rose-50 border-rose-300 text-rose-950 font-semibold',
        badgeLabel: 'ROT',
        badgeCls: 'bg-rose-600 text-white',
        Icon: OctagonAlert,
      };
    case 'YELLOW_RED_CARD':
      return {
        cardCls: 'bg-rose-50 border-rose-300 text-rose-950 font-semibold',
        badgeLabel: 'GELB-ROT',
        badgeCls: 'bg-rose-600 text-white',
        Icon: OctagonAlert,
      };
    case 'INJURY':
      return {
        cardCls: 'bg-amber-50 border-amber-300 text-amber-950 font-semibold',
        badgeLabel: 'VERLETZUNG',
        badgeCls: 'bg-amber-500 text-white',
        Icon: HeartPulse,
      };
    case 'YELLOW_CARD':
      return {
        cardCls: 'bg-yellow-50/70 border-yellow-200 text-yellow-950',
        badgeLabel: 'GELB',
        badgeCls: 'bg-yellow-400 text-slate-900',
        Icon: Flag,
      };
    case 'WOODWORK':
      return {
        cardCls: 'bg-sky-50 border-sky-200 text-sky-950',
        badgeLabel: 'ALU',
        badgeCls: 'bg-sky-600 text-white',
        Icon: Sparkles,
      };
    case 'SUBSTITUTION':
      return {
        cardCls: 'bg-slate-50 border-slate-200 text-slate-800',
        badgeLabel: 'WECHSEL',
        badgeCls: 'bg-slate-700 text-white',
        Icon: ArrowLeftRight,
      };
    case 'HALFTIME':
    case 'FULLTIME':
      return {
        cardCls: 'bg-slate-100 border-slate-300 text-slate-900 font-semibold',
        badgeLabel: type === 'HALFTIME' ? 'HALBZEIT' : 'ABPFIFF',
        badgeCls: 'bg-slate-900 text-white',
        Icon: Clock,
      };
    default:
      return {
        cardCls: 'bg-white border-slate-200 text-slate-700',
        badgeLabel: type === 'OFFSIDE' ? 'ABSEITS' : type === 'KICKOFF' ? 'ANSTOSS' : 'AKTION',
        badgeCls: 'bg-slate-200 text-slate-700',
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
      <div className="max-w-lg mx-auto mt-16 bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
        <Radio className="w-8 h-8 text-slate-500 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900">Matchday Live-Ticker</h2>
        <p className="text-xs text-slate-500">
          Starte Spieltag {gameState.currentMatchday}, um das Spiel mit Geschwindigkeiten (1x, 2x,
          5x, Sofort) und direkten Taktik-Eingriffen zu verfolgen.
        </p>
        <button
          onClick={startMatchdayLive}
          className="px-5 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-2"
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

  const keyEvents: MatchEvent[] = session.events.filter(
    (e) =>
      e.type === 'GOAL' ||
      e.type === 'RED_CARD' ||
      e.type === 'YELLOW_RED_CARD' ||
      e.type === 'INJURY'
  );

  const renderEventRow = (ev: MatchEvent) => {
    const vis = getEventVisual(ev.type);
    const Icon = vis.Icon;
    const isNeutral = !ev.clubId || ev.type === 'KICKOFF' || ev.type === 'HALFTIME' || ev.type === 'FULLTIME';
    const isHomeEv = ev.clubId === session.homeClubId;

    const pill = (
      <div className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 ${vis.cardCls}`}>
        <span className="font-mono font-semibold text-slate-600 shrink-0">{ev.minute}’</span>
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
      {/* Top Scoreboard: Both clubs left/right, large Spieluhr + switchable Tactics center */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {session.competitionName} • Spieltag {gameState.currentMatchday}
          </span>
          <div className="flex items-center gap-1">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                onClick={() => setSpeed(sp)}
                disabled={session.isFinished}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition ${
                  speed === sp
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {sp}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4">
          {/* Home Club */}
          <div className="md:col-span-4 flex items-center gap-3">
            <ClubBadge
              shortName={homeClub.shortName}
              primaryColor={homeClub.primaryColor}
              secondaryColor={homeClub.secondaryColor}
              badgeUrl={homeClub.badgeUrl}
              size="lg"
            />
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 text-base truncate">
                {homeClub.name}
              </div>
              <div className="text-[11px] text-slate-500">
                Schüsse {session.homeShots} • Ballbesitz {session.homePossession}%
              </div>
            </div>
          </div>

          {/* Center Large Clock + Score + Tactics */}
          <div className="md:col-span-4 text-center bg-[#f8f9fa] border border-slate-200 rounded-xl p-3 space-y-2">
            <div className="text-3xl font-semibold text-slate-900 tracking-wide">
              {session.homeScore} : {session.awayScore}
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-300 text-sm font-mono font-semibold text-slate-900">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              {session.isFinished ? '90’ Abpfiff' : `${String(session.minute).padStart(2, '0')}’`}
            </div>
            <div className="flex items-center justify-center gap-1.5 pt-1">
              <select
                value={myClub.tactics.formation}
                onChange={(e) => switchFormation(e.target.value as FormationName)}
                disabled={session.isFinished}
                className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-800"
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
                className="px-2 py-1 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-800"
              >
                {STYLES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Away Club */}
          <div className="md:col-span-4 flex items-center justify-end gap-3 text-right">
            <div className="min-w-0">
              <div className="font-semibold text-slate-900 text-base truncate">
                {awayClub.name}
              </div>
              <div className="text-[11px] text-slate-500">
                Schüsse {session.awayShots} • Ballbesitz {100 - session.homePossession}%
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

        {/* Key Events Summary */}
        {keyEvents.length > 0 && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-1.5 justify-center">
            {keyEvents.map((ev) => {
              const pName = ev.primaryPlayerId
                ? gameState.players[ev.primaryPlayerId]?.lastName
                : '';
              const chipCls =
                ev.type === 'GOAL'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : ev.type === 'INJURY'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900';
              const tag =
                ev.type === 'GOAL'
                  ? 'TOR'
                  : ev.type === 'INJURY'
                    ? 'VERL.'
                    : ev.type === 'YELLOW_RED_CARD'
                      ? 'G/R'
                      : 'ROT';
              return (
                <span
                  key={`sum-${ev.id}`}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium ${chipCls}`}
                >
                  <span className="font-mono">{ev.minute}’</span>
                  <strong>{tag}</strong>
                  {pName && <span>{pName}</span>}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Interventions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setSubOpen((v) => !v)}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#f8f9fa] hover:bg-slate-100 disabled:opacity-40 text-xs font-medium text-slate-800 flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Wechsel (
            {isHome ? session.modifiers.homeSubsUsed : session.modifiers.awaySubsUsed}/5)
          </button>
          <button
            onClick={() => intervene('TIME_WASTING')}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#f8f9fa] hover:bg-slate-100 disabled:opacity-40 text-xs font-medium text-slate-800 flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5" /> Zeitspiel
          </button>
          <button
            onClick={() => intervene('ALL_OUT_ATTACK')}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#f8f9fa] hover:bg-slate-100 disabled:opacity-40 text-xs font-medium text-slate-800 flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" /> Vollgas
          </button>
          <button
            onClick={() => intervene('PARK_THE_BUS')}
            disabled={session.isFinished}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#f8f9fa] hover:bg-slate-100 disabled:opacity-40 text-xs font-medium text-slate-800 flex items-center gap-1.5"
          >
            <Shield className="w-3.5 h-3.5" /> Block dichtmachen
          </button>
          <button
            onClick={() => intervene('CAPTAIN_SPEECH')}
            disabled={
              session.isFinished ||
              (isHome
                ? session.modifiers.homeMoraleBoostUsed
                : session.modifiers.awayMoraleBoostUsed)
            }
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-[#f8f9fa] hover:bg-slate-100 disabled:opacity-40 text-xs font-medium text-slate-800 flex items-center gap-1.5"
          >
            <Megaphone className="w-3.5 h-3.5" /> Kapitäns-Ansprache
          </button>
        </div>

        {session.isFinished && (
          <button
            onClick={() => void finishMatchdayAndAdvance(session)}
            className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5"
          >
            <FastForward className="w-3.5 h-3.5" /> Spieltag abschließen & weiter
          </button>
        )}
      </div>

      {/* Sub Selector */}
      {subOpen && !session.isFinished && (
        <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={subOut}
            onChange={(e) => setSubOut(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
          >
            <option value="">Raus (Startelf)…</option>
            {myActiveLineup.map((id) => (
              <option key={id} value={id}>
                {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName}
              </option>
            ))}
          </select>
          <select
            value={subIn}
            onChange={(e) => setSubIn(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg bg-[#f8f9fa] border border-slate-200 text-slate-900"
          >
            <option value="">Rein (Bank/Kader)…</option>
            {myBench.map((id) => (
              <option key={id} value={id}>
                {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} (
                {gameState.players[id]?.attributes.overall})
              </option>
            ))}
          </select>
          <button
            onClick={confirmSub}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium"
          >
            Wechsel durchführen
          </button>
        </div>
      )}

      {/* Split Left / Right Event Stream */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid grid-cols-2 gap-3 pb-2.5 mb-3 border-b border-slate-100 text-[11px] font-semibold text-slate-500">
          <div>{homeClub.name} (Heim)</div>
          <div className="text-right">{awayClub.name} (Auswärts)</div>
        </div>
        <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">
          {[...session.events].reverse().map(renderEventRow)}
        </div>
      </div>
    </div>
  );
};

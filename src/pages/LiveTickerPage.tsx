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
import type { FormationName, MatchEvent, MatchEventType, MatchSpeed, PlayerPosition, TacticalStyle } from '../types';
import { useGame } from '../store/gameStore';
import {
  ALL_FORMATIONS,
  ALL_TACTICAL_STYLES,
  applyLiveIntervention,
  autoPickLineup,
  inspectSubstitutionQuota,
  stepLiveMatchMinute,
  validateAndRepairMatchdayState,
} from '../engine';
import { ClubBadge, PositionPill } from '../components/Shared';
import { SubstitutionCompareModal } from '../components/SubstitutionCompareModal';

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
            ? 'bg-rose-950/45 border-rose-800 text-rose-100 font-semibold'
            : 'bg-emerald-950/55 border-emerald-800 text-emerald-100 font-semibold',
        badgeLabel: type === 'OWN_GOAL' ? 'EIGENTOR' : 'TOR',
        badgeCls: type === 'OWN_GOAL' ? 'bg-rose-800 text-white' : 'bg-emerald-700 text-white',
        Icon: Flame,
      };
    case 'RED_CARD':
    case 'YELLOW_RED_CARD':
      return {
        cardCls: 'bg-rose-950/55 border-rose-800 text-rose-100 font-semibold',
        badgeLabel: type === 'RED_CARD' ? 'ROT' : 'G/R',
        badgeCls: 'bg-rose-700 text-white',
        Icon: OctagonAlert,
      };
    case 'INJURY':
      return {
        cardCls: 'bg-amber-950/45 border-amber-800 text-amber-100 font-semibold',
        badgeLabel: 'VERL.',
        badgeCls: 'bg-amber-700 text-white',
        Icon: HeartPulse,
      };
    case 'YELLOW_CARD':
      return {
        cardCls: 'bg-yellow-950/30 border-yellow-800 text-yellow-100',
        badgeLabel: 'GELB',
        badgeCls: 'bg-yellow-600 text-zinc-950',
        Icon: Flag,
      };
    case 'WOODWORK':
      return {
        cardCls: 'bg-sky-950/35 border-sky-800 text-sky-100',
        badgeLabel: 'ALU',
        badgeCls: 'bg-sky-700 text-white',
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
  const [isFinishing, setIsFinishing] = useState(false);
  const [introSecondsLeft, setIntroSecondsLeft] = useState(6);
  const [introPaused, setIntroPaused] = useState(false);
  const [pendingCompare, setPendingCompare] = useState<{
    outId: string;
    inId: string;
    targetPos: PlayerPosition;
    mode: 'INTRO' | 'LIVE';
  } | null>(null);

  const session = gameState?.activeLiveMatch;
  const userClubId = gameState?.manager.currentClubId;
  const introDone = session ? session.introConfirmed !== false : true;

  // Intro-Countdown zurücksetzen, wenn eine neue Match-Session im Intro startet
  useEffect(() => {
    if (!session || introDone) return;
    setIntroSecondsLeft(6);
    setIntroPaused(false);
  }, [session?.fixtureId, introDone]);

  // Intro-Countdown herunterzählen (pausiert automatisch bei Wechsel-Auswahl / Vergleichs-Dialog)
  useEffect(() => {
    if (!session || introDone || introPaused || pendingCompare || subOut) return;
    if (introSecondsLeft <= 0) {
      updateState(
        (prev) =>
          prev.activeLiveMatch
            ? { ...prev, activeLiveMatch: { ...prev.activeLiveMatch, introConfirmed: true } }
            : prev,
        false
      );
      return;
    }
    const timer = setTimeout(() => {
      setIntroSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [session?.fixtureId, introDone, introPaused, pendingCompare, subOut, introSecondsLeft, updateState]);

  useEffect(() => {
    if (!session || session.isFinished || !introDone || !gameState) return;
    if (speed === 'Sofort') {
      updateState((prev) => {
        if (!prev.activeLiveMatch || prev.activeLiveMatch.isFinished) return prev;
        let cur = prev.activeLiveMatch;
        let guard = 0;
        while (!cur.isFinished && guard < 130) {
          cur = stepLiveMatchMinute(prev, cur);
          guard++;
        }
        return { ...prev, activeLiveMatch: { ...cur, isFinished: true } };
      }, false);
      return;
    }
    const delay = speed === '1x' ? 900 : speed === '2x' ? 420 : 150;
    const timer = setTimeout(() => {
      updateState((prev) => {
        if (!prev.activeLiveMatch || prev.activeLiveMatch.isFinished || prev.activeLiveMatch.introConfirmed === false) {
          return prev;
        }
        return { ...prev, activeLiveMatch: stepLiveMatchMinute(prev, prev.activeLiveMatch) };
      }, false);
    }, delay);
    return () => clearTimeout(timer);
  }, [session?.fixtureId, session?.minute, session?.isFinished, introDone, speed, updateState]);

  if (!gameState || !userClubId) return null;

  if (!session) {
    return (
      <div className="max-w-lg mx-auto mt-16 bg-[#12151a] border border-zinc-800 rounded p-8 text-center space-y-4">
        <Radio className="w-7 h-7 text-zinc-400 mx-auto" />
        <h2 className="text-base font-semibold text-zinc-100">Matchday Live-Ticker</h2>
        <p className="text-xs text-zinc-400">
          Starte Spieltag {gameState.currentMatchday}, um die Partie live zu verfolgen.
        </p>
        <button
          onClick={startMatchdayLive}
          className="px-5 py-2 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-2"
        >
          <Play className="w-3.5 h-3.5 fill-current" /> Spieltag {gameState.currentMatchday} starten
        </button>
      </div>
    );
  }

  const homeClub = gameState.clubs[session.homeClubId];
  const awayClub = gameState.clubs[session.awayClubId];
  const isHome = userClubId === session.homeClubId;
  const myClub = gameState.clubs[userClubId];
  const myActiveLineup = isHome ? session.activeHomeLineup : session.activeAwayLineup;
  const myBench = myClub.rosterIds.filter((id) => !myActiveLineup.includes(id)).slice(0, 7);
  const myBenchPlayers = myBench.map((id) => gameState.players[id]).filter(Boolean);
  const quotaInfo = inspectSubstitutionQuota(session, userClubId, subOut || undefined, gameState.players);
  const oppClub = isHome ? awayClub : homeClub;
  const myUnavailable = myClub.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && (p.suspensionMatches > 0 || p.injuryDaysRemaining > 0));
  const oppSuspended = oppClub.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && p.suspensionMatches > 0);
  const guardNotice = session.isFinished
    ? validateAndRepairMatchdayState(gameState, session).autoRepaired
    : [];

  const handleFinishMatchday = async () => {
    if (isFinishing) return;
    setIsFinishing(true);
    try {
      await finishMatchdayAndAdvance(session);
    } finally {
      setIsFinishing(false);
    }
  };

  const openIntroSwap = (outId: string, inId: string) => {
    const outP = gameState.players[outId];
    if (!outP) return;
    setPendingCompare({
      outId,
      inId,
      targetPos: outP.primaryPosition,
      mode: 'INTRO',
    });
  };

  const openLiveSwapCompare = () => {
    if (!subOut || !subIn) return;
    const outP = gameState.players[subOut];
    if (!outP) return;
    setPendingCompare({
      outId: subOut,
      inId: subIn,
      targetPos: outP.primaryPosition,
      mode: 'LIVE',
    });
  };

  const confirmPendingSub = () => {
    if (!pendingCompare) return;
    const { outId, inId, mode } = pendingCompare;
    if (mode === 'INTRO') {
      updateState((prev) => {
        if (!prev.activeLiveMatch) return prev;
        const m = prev.activeLiveMatch;
        const lineup = [...(isHome ? m.activeHomeLineup : m.activeAwayLineup)];
        const idx = lineup.indexOf(outId);
        if (idx !== -1 && !lineup.includes(inId)) {
          lineup[idx] = inId;
        }
        return {
          ...prev,
          activeLiveMatch: {
            ...m,
            activeHomeLineup: isHome ? lineup : m.activeHomeLineup,
            activeAwayLineup: !isHome ? lineup : m.activeAwayLineup,
          },
        };
      }, false);
    } else {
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
                  { outPlayerId: outId, inPlayerId: inId }
                ),
              }
            : prev,
        false
      );
      setSubOpen(false);
      setSubOut('');
      setSubIn('');
    }
    setPendingCompare(null);
  };

  // =========================================================================
  // PRE-KICKOFF LINEUP INTRO (Startelf + Bank + Sperren mit Timer / Skip)
  // =========================================================================
  if (!introDone) {
    const confirmIntroNow = () =>
      updateState(
        (prev) =>
          prev.activeLiveMatch
            ? { ...prev, activeLiveMatch: { ...prev.activeLiveMatch, introConfirmed: true } }
            : prev,
        false
      );
    const timerEffectivelyPaused = introPaused || Boolean(pendingCompare) || Boolean(subOut);

    return (
      <div className="max-w-5xl mx-auto space-y-4">
        <div className="bg-[#12151a] border border-zinc-800 rounded p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ClubBadge shortName={homeClub.shortName} primaryColor={homeClub.primaryColor} secondaryColor={homeClub.secondaryColor} badgeUrl={homeClub.badgeUrl} size="md" />
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                {homeClub.name} <span className="text-zinc-500 mx-1">vs</span> {awayClub.name}
              </div>
              <div className="text-[11px] text-zinc-400">
                {session.competitionName}
                {session.weather ? ` • ${session.weather.type} (${session.weather.temperatureC}°C)` : ''}
                {session.referee ? ` • SR ${session.referee.name}` : ''}
              </div>
            </div>
            <ClubBadge shortName={awayClub.shortName} primaryColor={awayClub.primaryColor} secondaryColor={awayClub.secondaryColor} badgeUrl={awayClub.badgeUrl} size="md" />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] font-mono text-zinc-300">
              {timerEffectivelyPaused ? 'Timer pausiert' : `Auto-Anpfiff in ${introSecondsLeft}s`}
            </span>
            <button
              onClick={() => setIntroPaused((v) => !v)}
              className="px-2.5 py-1 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200"
            >
              {introPaused ? 'Weiter' : 'Pause'}
            </button>
            <button
              onClick={confirmIntroNow}
              className="px-3 py-1 rounded-sm border border-zinc-600 bg-zinc-200 hover:bg-white text-zinc-950 font-semibold"
            >
              Überspringen (Sofort-Anpfiff)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
          <section className="md:col-span-7 bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
            <div className="px-4 py-2.5 bg-[#0b0d10] border-b border-zinc-800 font-semibold text-zinc-200">
              Startelf – {myClub.name} ({myClub.tactics.formation}, {myClub.tactics.style})
            </div>
            <div className="divide-y divide-zinc-800/80">
              {myActiveLineup.map((id) => {
                const p = gameState.players[id];
                if (!p) return null;
                const isSelected = subOut === id;
                return (
                  <div
                    key={id}
                    onClick={() => setSubOut(isSelected ? '' : id)}
                    className={`px-4 py-2 flex items-center justify-between cursor-pointer ${
                      isSelected ? 'bg-zinc-800 text-zinc-100' : 'hover:bg-zinc-900/70'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <PositionPill position={p.primaryPosition} size="xs" />
                      <span className="font-medium text-zinc-100">{p.firstName} {p.lastName}</span>
                      {myClub.tactics.captainId === p.id && <span className="text-[10px] text-amber-400 font-mono">[K]</span>}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-mono">
                      <span className={p.freshness < 55 ? 'text-rose-400' : 'text-zinc-400'}>{p.freshness}% En.</span>
                      <span className="text-zinc-100 font-semibold w-6 text-right">{p.attributes.overall}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="md:col-span-5 space-y-4">
            <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-4 py-2.5 bg-[#0b0d10] border-b border-zinc-800 font-semibold text-zinc-200">
                  Bank ({myBench.length}) – {subOut ? 'Ersatzspieler wählen zum Vergleichen' : 'Zum Tauschen zuerst Startelf wählen'}
                </div>
                <div className="divide-y divide-zinc-800/80">
                  {myBench.map((id) => {
                    const p = gameState.players[id];
                    if (!p) return null;
                    return (
                      <div
                        key={id}
                        onClick={() => subOut && openIntroSwap(subOut, id)}
                        className={`px-4 py-2 flex items-center justify-between ${
                          subOut ? 'cursor-pointer hover:bg-zinc-800' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <PositionPill position={p.primaryPosition} size="xs" />
                          <span className="text-zinc-200">{p.firstName} {p.lastName}</span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] font-mono">
                          <span className="text-zinc-400">{p.freshness}% En.</span>
                          <span className="text-zinc-200 font-semibold w-6 text-right">{p.attributes.overall}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 border-t border-zinc-800 bg-[#0b0d10]">
                <button
                  onClick={confirmIntroNow}
                  className="w-full py-2.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Aufstellung bestätigen & Anpfiff
                </button>
              </div>
            </div>

            <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
              <div className="px-4 py-2 bg-[#0b0d10] border-b border-zinc-800 font-semibold text-zinc-200">
                Sperren & Ausfälle
              </div>
              <div className="p-3 space-y-2 text-[11px]">
                {myUnavailable.length === 0 ? (
                  <div className="text-zinc-500">Keine Sperren oder Verletzungen im Kader.</div>
                ) : (
                  <div className="space-y-1.5">
                    {myUnavailable.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <PositionPill position={p.primaryPosition} size="xs" />
                          <span className="text-zinc-200 truncate">{p.firstName} {p.lastName}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0 font-mono">
                          {p.suspensionMatches > 0 && (
                            <span className="px-1.5 py-0.5 rounded-sm border border-rose-800 bg-rose-950/50 text-rose-200 text-[10px]">
                              Gesperrt ({p.suspensionMatches} Sp.)
                            </span>
                          )}
                          {p.injuryDaysRemaining > 0 && (
                            <span className="px-1.5 py-0.5 rounded-sm border border-amber-800 bg-amber-950/40 text-amber-200 text-[10px]">
                              Verletzt ({p.injuryDaysRemaining} T.)
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {oppSuspended.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800 text-zinc-400">
                    <span className="text-zinc-500">Gegner gesperrt ({oppClub.shortName}): </span>
                    {oppSuspended.map((p) => `${p.lastName} (${p.suspensionMatches} Sp.)`).join(', ')}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        <SubstitutionCompareModal
          open={Boolean(pendingCompare)}
          outPlayer={pendingCompare ? gameState.players[pendingCompare.outId] : null}
          inPlayer={pendingCompare ? gameState.players[pendingCompare.inId] : null}
          targetPosition={pendingCompare?.targetPos ?? 'ZM'}
          benchCandidates={myBenchPlayers}
          onSelectInPlayer={(id) =>
            setPendingCompare((prev) => (prev ? { ...prev, inId: id } : prev))
          }
          title="Startelf-Tausch bestätigen & vergleichen"
          confirmLabel="Tausch bestätigen"
          onConfirm={confirmPendingSub}
          onCancel={() => setPendingCompare(null)}
        />
      </div>
    );
  }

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

  const renderSideEvent = (ev: MatchEvent) => {
    const vis = getEventVisual(ev.type);
    const Icon = vis.Icon;
    return (
      <div key={ev.id} className={`px-2.5 py-1.5 rounded-sm border text-[11px] flex items-start gap-2 ${vis.cardCls}`}>
        <span className="font-mono font-semibold text-zinc-400 shrink-0 mt-0.5">{ev.minute}’</span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <span className={`inline-flex items-center gap-1 px-1 py-0.5 rounded-sm text-[9px] font-semibold ${vis.badgeCls}`}>
            <Icon className="w-2.5 h-2.5" /> {vis.badgeLabel}
          </span>
          <div className="leading-snug">{ev.text}</div>
        </div>
      </div>
    );
  };

  const reversedEvents = [...session.events].reverse();
  const homeEvents = reversedEvents.filter((ev) => ev.clubId === session.homeClubId);
  const awayEvents = reversedEvents.filter((ev) => ev.clubId === session.awayClubId);
  const neutralEvents = reversedEvents.filter(
    (ev) => !ev.clubId || ev.type === 'KICKOFF' || ev.type === 'HALFTIME' || ev.type === 'FULLTIME'
  );

  return (
    <div className="max-w-[1400px] mx-auto">
      {/* Dreisäulen-Layout OHNE Zwischen-Bar: Links Heim-Events | Mitte Uhr & Taktik | Rechts Gast-Events */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Linke Säule: Heim-Verein & Heim-Events */}
        <section className="lg:col-span-4 bg-[#12151a] border border-zinc-800 rounded overflow-hidden flex flex-col">
          <div className="p-3.5 bg-[#0b0d10] border-b border-zinc-800 flex items-center gap-3">
            <ClubBadge
              shortName={homeClub.shortName}
              primaryColor={homeClub.primaryColor}
              secondaryColor={homeClub.secondaryColor}
              badgeUrl={homeClub.badgeUrl}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-zinc-100 text-sm truncate">{homeClub.name}</div>
              <div className="text-[11px] font-mono text-zinc-500">
                Heim • Schüsse {session.homeShots} • Ball {session.homePossession}%
              </div>
            </div>
            <div className="text-xl font-mono font-semibold text-zinc-100">{session.homeScore}</div>
          </div>
          <div className="p-2.5 space-y-1.5 max-h-[540px] min-h-[260px] overflow-y-auto">
            {homeEvents.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-zinc-600">
                Noch keine Ereignisse für {homeClub.shortName}.
              </div>
            ) : (
              homeEvents.map(renderSideEvent)
            )}
          </div>
        </section>

        {/* Mittlere Säule: Große Uhr, Spielstand, Taktik-Umschalter & Live-Eingriffe */}
        <section className="lg:col-span-4 bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3 text-center">
          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500">
              {session.competitionName}
            </div>
            <div className="flex items-center justify-center gap-3 py-1">
              <span className="text-3xl font-mono font-semibold text-zinc-100 tracking-wide">
                {session.homeScore} : {session.awayScore}
              </span>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] text-2xl font-mono font-bold text-emerald-400">
              <Clock className="w-4 h-4 text-zinc-500" />
              {session.isFinished ? '90’' : `${String(session.minute).padStart(2, '0')}’`}
            </div>
            <div className="text-[10px] text-zinc-500 pt-0.5">
              {session.weather ? `${session.weather.type} (${session.weather.temperatureC}°C)` : ''}
              {session.referee ? ` • SR: ${session.referee.name}` : ''}
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-800 space-y-2">
            <div className="flex items-center justify-center gap-1">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeed(sp)}
                  disabled={session.isFinished}
                  className={`px-2.5 py-1 rounded-sm border text-[10px] font-mono font-semibold ${
                    speed === sp
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                      : 'bg-[#0b0d10] text-zinc-400 border-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={myClub.tactics.formation}
                onChange={(e) => switchFormation(e.target.value as FormationName)}
                disabled={session.isFinished}
                className="px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-[11px] font-medium text-zinc-200"
              >
                {ALL_FORMATIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <select
                value={myClub.tactics.style}
                onChange={(e) => switchStyle(e.target.value as TacticalStyle)}
                disabled={session.isFinished}
                className="px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-[11px] font-medium text-zinc-200"
              >
                {ALL_TACTICAL_STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-800 space-y-2">
            {!session.isFinished ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={() => setSubOpen((v) => !v)} className="px-2 py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-[10px] text-zinc-200 inline-flex items-center justify-center gap-1">
                    <ArrowLeftRight className="w-3 h-3" /> Wechsel {quotaInfo.subsUsed}/{quotaInfo.maxSubs} • Slots {quotaInfo.slotsUsed}/{quotaInfo.maxSlots}
                  </button>
                  <button onClick={() => intervene('CAPTAIN_SPEECH')} disabled={isHome ? session.modifiers.homeMoraleBoostUsed : session.modifiers.awayMoraleBoostUsed} className="px-2 py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 disabled:opacity-35 text-[10px] text-emerald-300 inline-flex items-center justify-center gap-1">
                    <Megaphone className="w-3 h-3" /> Ansprache
                  </button>
                  <button onClick={() => intervene('ALL_OUT_ATTACK')} className="px-2 py-1.5 rounded-sm border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-[10px] text-rose-300 inline-flex items-center justify-center gap-1">
                    <Zap className="w-3 h-3" /> Vollgas
                  </button>
                  <button onClick={() => intervene('PARK_THE_BUS')} className="px-2 py-1.5 rounded-sm border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-[10px] text-sky-300 inline-flex items-center justify-center gap-1">
                    <Shield className="w-3 h-3" /> Block
                  </button>
                  <button onClick={() => intervene('TIME_WASTING')} className="px-2 py-1.5 rounded-sm border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-[10px] text-amber-300 inline-flex items-center justify-center gap-1">
                    <Clock className="w-3 h-3" /> Zeitspiel
                  </button>
                  <button onClick={() => void handleFinishMatchday()} disabled={isFinishing} className="px-2 py-1.5 rounded-sm border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-200 inline-flex items-center justify-center gap-1">
                    <FastForward className="w-3 h-3" /> Abschließen
                  </button>
                </div>

                {subOpen && (
                  <div className="pt-2 border-t border-zinc-800 space-y-1.5 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-zinc-400">
                      <span>
                        Kontingent: {quotaInfo.subsUsed}/{quotaInfo.maxSubs} Wechsel • Slots {quotaInfo.slotsUsed}/{quotaInfo.maxSlots}
                      </span>
                      <span>
                        {session.minute === 45
                          ? 'HZ: slotfrei'
                          : quotaInfo.isInjuryException
                            ? 'Verletzungs-Ausnahme aktiv'
                            : quotaInfo.isStoppageTimeSub
                              ? 'Nachspielzeit-Wechsel'
                              : quotaInfo.consumesSlot
                                ? 'Kostet 1 Slot'
                                : 'Mehrfachwechsel (0 Slots)'}
                      </span>
                    </div>
                    {!quotaInfo.allowed && quotaInfo.reason && (
                      <div className="text-[10px] text-rose-300 bg-rose-950/35 border border-rose-800/70 rounded-sm px-2 py-1">
                        {quotaInfo.reason}
                      </div>
                    )}
                    <select value={subOut} onChange={(e) => setSubOut(e.target.value)} className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                      <option value="">Spieler raus…</option>
                      {myActiveLineup.map((id) => (
                        <option key={id} value={id}>
                          {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} ({gameState.players[id]?.freshness}%)
                        </option>
                      ))}
                    </select>
                    <select value={subIn} onChange={(e) => setSubIn(e.target.value)} className="w-full px-2 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                      <option value="">Spieler rein…</option>
                      {myBench.map((id) => (
                        <option key={id} value={id}>
                          {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} ({gameState.players[id]?.attributes.overall})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={openLiveSwapCompare}
                      disabled={!subOut || !subIn || !quotaInfo.allowed}
                      className="w-full py-1.5 rounded-sm bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white font-semibold"
                    >
                      Split-Sheet öffnen & vergleichen
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-1.5">
                <button
                  onClick={() => void handleFinishMatchday()}
                  disabled={isFinishing}
                  className="w-full py-2.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <FastForward className="w-3.5 h-3.5" /> {isFinishing ? 'Wird abgeschlossen…' : 'Spieltag abschließen & weiter'}
                </button>
                {guardNotice.length > 0 && (
                  <div className="text-[10px] text-zinc-500">
                    Hinweis (Auto-Prüfung): {guardNotice.join(' • ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {neutralEvents.length > 0 && (
            <div className="pt-2 border-t border-zinc-800 space-y-1 text-left max-h-40 overflow-y-auto">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
                Spielphasen
              </div>
              {neutralEvents.map((ev) => (
                <div key={ev.id} className="text-[10px] text-zinc-400 bg-[#0b0d10] border border-zinc-800 rounded-sm px-2 py-1 flex items-start gap-1.5">
                  <span className="font-mono text-zinc-500 shrink-0">{ev.minute}’</span>
                  <span>{ev.text}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Rechte Säule: Gast-Verein & Gast-Events */}
        <section className="lg:col-span-4 bg-[#12151a] border border-zinc-800 rounded overflow-hidden flex flex-col">
          <div className="p-3.5 bg-[#0b0d10] border-b border-zinc-800 flex items-center gap-3 text-right">
            <div className="text-xl font-mono font-semibold text-zinc-100">{session.awayScore}</div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-zinc-100 text-sm truncate">{awayClub.name}</div>
              <div className="text-[11px] font-mono text-zinc-500">
                Gast • Schüsse {session.awayShots} • Ball {100 - session.homePossession}%
              </div>
            </div>
            <ClubBadge
              shortName={awayClub.shortName}
              primaryColor={awayClub.primaryColor}
              secondaryColor={awayClub.secondaryColor}
              badgeUrl={awayClub.badgeUrl}
              size="md"
            />
          </div>
          <div className="p-2.5 space-y-1.5 max-h-[540px] min-h-[260px] overflow-y-auto">
            {awayEvents.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-zinc-600">
                Noch keine Ereignisse für {awayClub.shortName}.
              </div>
            ) : (
              awayEvents.map(renderSideEvent)
            )}
          </div>
        </section>
      </div>

      <SubstitutionCompareModal
        open={Boolean(pendingCompare)}
        outPlayer={pendingCompare ? gameState.players[pendingCompare.outId] : null}
        inPlayer={pendingCompare ? gameState.players[pendingCompare.inId] : null}
        targetPosition={pendingCompare?.targetPos ?? 'ZM'}
        benchCandidates={myBenchPlayers}
        onSelectInPlayer={(id) =>
          setPendingCompare((prev) => (prev ? { ...prev, inId: id } : prev))
        }
        onConfirm={confirmPendingSub}
        onCancel={() => setPendingCompare(null)}
      />
    </div>
  );
};

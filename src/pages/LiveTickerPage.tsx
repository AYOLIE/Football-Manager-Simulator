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
import type {
  DefensiveLine,
  FormationName,
  MatchEvent,
  MatchEventType,
  MatchSpeed,
  PlayerPosition,
  PressingIntensity,
  TacklingIntensity,
  TacticalStyle,
  TempoSetting,
} from '../types';
import { useGame } from '../store/gameStore';
import {
  ALL_FORMATIONS,
  ALL_TACTICAL_STYLES,
  applyHalftimeTalk,
  applyLiveIntervention,
  autoPickLineup,
  buildOpponentPreMatchBriefing,
  FORMATIONS,
  formatMatchMinuteLabel,
  getFormationFamiliarity,
  inspectSubstitutionQuota,
  stepLiveMatchMinute,
  validateAndRepairMatchdayState,
} from '../engine';
import { ClubBadge, PositionPill } from '../components/Shared';
import { SubstitutionCompareModal } from '../components/SubstitutionCompareModal';
import { TacticalPitchMap } from '../components/TacticalPitchMap';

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
            ? 'bg-[#1a1718] border-[#2b303b] border-l-2 border-l-[#9a4b4b] text-[#f0dede] font-semibold'
            : 'bg-[#151c18] border-[#2b303b] border-l-2 border-l-[#4f8665] text-[#e1efe6] font-semibold',
        badgeLabel: type === 'OWN_GOAL' ? '[EIGENTOR]' : '[TOR]',
        badgeCls: type === 'OWN_GOAL' ? 'text-[#c97c7c]' : 'text-[#7db090]',
        Icon: Flame,
      };
    case 'RED_CARD':
    case 'YELLOW_RED_CARD':
      return {
        cardCls: 'bg-[#1a1617] border-[#2b303b] border-l-2 border-l-[#9a4b4b] text-[#f0dede] font-semibold',
        badgeLabel: type === 'RED_CARD' ? '[ROT]' : '[G/R]',
        badgeCls: 'text-[#d17f7f]',
        Icon: OctagonAlert,
      };
    case 'INJURY':
      return {
        cardCls: 'bg-[#1b1a16] border-[#2b303b] border-l-2 border-l-[#a48a46] text-[#ebe3ce] font-medium',
        badgeLabel: '[VERL.]',
        badgeCls: 'text-[#cbb068]',
        Icon: HeartPulse,
      };
    case 'YELLOW_CARD':
      return {
        cardCls: 'bg-[#171a20] border-[#2b303b] border-l-2 border-l-[#9c8a47] text-[#d6dae3]',
        badgeLabel: '[GELB]',
        badgeCls: 'text-[#ccb96c]',
        Icon: Flag,
      };
    case 'WOODWORK':
      return {
        cardCls: 'bg-[#171a20] border-[#2b303b] border-l-2 border-l-[#5d7b99] text-[#d6dae3]',
        badgeLabel: '[ALU]',
        badgeCls: 'text-[#89a9c7]',
        Icon: Sparkles,
      };
    case 'SUBSTITUTION':
      return {
        cardCls: 'bg-[#171a20] border-[#2b303b] border-l-2 border-l-[#556070] text-[#cfd4df]',
        badgeLabel: '[WECHSEL]',
        badgeCls: 'text-[#9aa4b6]',
        Icon: ArrowLeftRight,
      };
    case 'HALFTIME':
    case 'FULLTIME':
      return {
        cardCls: 'bg-[#1e222a] border-[#3d4452] text-[#e6e9ef] font-semibold',
        badgeLabel: type === 'HALFTIME' ? '[HZ]' : '[ENDE]',
        badgeCls: 'text-[#d3d8e2]',
        Icon: Clock,
      };
    default:
      return {
        cardCls: 'bg-[#14171d] border-[#242832] text-[#a5aebf]',
        badgeLabel: type === 'OFFSIDE' ? '[ABSEITS]' : type === 'KICKOFF' ? '[ANSTOSS]' : '[AKTION]',
        badgeCls: 'text-[#7f8899]',
        Icon: Radio,
      };
  }
}

export const LiveTickerPage: React.FC = () => {
  const { gameState, updateState, startMatchdayLive, finishMatchdayAndAdvance, showToast } = useGame();
  const [speed, setSpeed] = useState<MatchSpeed>('2x');
  const [subOpen, setSubOpen] = useState(false);
  const [subOut, setSubOut] = useState('');
  const [subIn, setSubIn] = useState('');
  const [isFinishing, setIsFinishing] = useState(false);
  const [selectedIntroSlotId, setSelectedIntroSlotId] = useState<string | null>(null);
  const [pendingCompare, setPendingCompare] = useState<{
    outId: string;
    inId: string;
    targetPos: PlayerPosition;
    slotId?: string;
    mode: 'INTRO' | 'LIVE';
  } | null>(null);

  const session = gameState?.activeLiveMatch;
  const userClubId = gameState?.manager.currentClubId;
  const introDone = session ? session.introConfirmed !== false : true;

  useEffect(() => {
    if (!session || session.isFinished || !introDone || !gameState) return;
    if (session.halftimeTalkPending && speed !== 'Sofort') return;
    if (speed === 'Sofort') {
      updateState((prev) => {
        if (!prev.activeLiveMatch || prev.activeLiveMatch.isFinished) return prev;
        let cur = prev.activeLiveMatch;
        let guard = 0;
        while (!cur.isFinished && guard < 130) {
          cur = stepLiveMatchMinute(prev, cur, { autoSim: true });
          guard++;
        }
        return { ...prev, activeLiveMatch: { ...cur, isFinished: true, halftimeTalkPending: false } };
      }, false);
      return;
    }
    const delay = speed === '1x' ? 900 : speed === '2x' ? 420 : 150;
    const timer = setTimeout(() => {
      updateState((prev) => {
        if (
          !prev.activeLiveMatch ||
          prev.activeLiveMatch.isFinished ||
          prev.activeLiveMatch.introConfirmed === false ||
          prev.activeLiveMatch.halftimeTalkPending
        ) {
          return prev;
        }
        return { ...prev, activeLiveMatch: stepLiveMatchMinute(prev, prev.activeLiveMatch) };
      }, false);
    }, delay);
    return () => clearTimeout(timer);
  }, [session?.fixtureId, session?.minute, session?.isFinished, session?.halftimeTalkPending, introDone, speed, updateState]);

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

  const openIntroSwap = (outId: string, inId: string, slotId?: string, targetPosOverride?: PlayerPosition) => {
    const outP = gameState.players[outId];
    if (!outP) return;
    setPendingCompare({
      outId,
      inId,
      slotId,
      targetPos: targetPosOverride ?? outP.primaryPosition,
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
    const { outId, inId, mode, slotId } = pendingCompare;
    if (mode === 'INTRO') {
      updateState((prev) => {
        if (!prev.activeLiveMatch) return prev;
        const c = prev.clubs[userClubId];
        const nextLineup = { ...c.tactics.lineup };
        const targetSlot =
          slotId ?? Object.keys(nextLineup).find((k) => nextLineup[k] === outId) ?? null;
        if (targetSlot) {
          for (const k of Object.keys(nextLineup)) {
            if (nextLineup[k] === inId) nextLineup[k] = outId;
          }
          nextLineup[targetSlot] = inId;
        }
        const usedIds = new Set(Object.values(nextLineup).filter((id): id is string => Boolean(id)));
        const nextBench = c.tactics.bench.filter((id) => !usedIds.has(id));
        if (!usedIds.has(outId) && nextBench.length < 7 && !nextBench.includes(outId)) {
          nextBench.unshift(outId);
        }
        const syncedLineupIds = Object.values(nextLineup).filter((id): id is string => Boolean(id));
        const m = prev.activeLiveMatch;
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [userClubId]: {
              ...c,
              tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench },
            },
          },
          activeLiveMatch: {
            ...m,
            activeHomeLineup: isHome ? syncedLineupIds : m.activeHomeLineup,
            activeAwayLineup: !isHome ? syncedLineupIds : m.activeAwayLineup,
          },
        };
      }, false);
      setSubOut('');
      setSelectedIntroSlotId(null);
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
  // PRE-KICKOFF MATCHDAY-VORBEREITUNG (Komplette Aufstellung, Bank & Taktik)
  // =========================================================================
  if (!introDone) {
    const startMatchNow = (instant = false) => {
      if (instant) setSpeed('Sofort');
      updateState(
        (prev) =>
          prev.activeLiveMatch
            ? { ...prev, activeLiveMatch: { ...prev.activeLiveMatch, introConfirmed: true } }
            : prev,
        false
      );
    };

    const currentFormation: FormationName = FORMATIONS[myClub.tactics.formation]
      ? myClub.tactics.formation
      : '4-4-2';
    const slots = FORMATIONS[currentFormation];
    const reserveTeamSet = new Set(gameState.reserveTeam?.playerIds ?? []);
    const starterSet = new Set(
      Object.values(myClub.tactics.lineup).filter((id): id is string => Boolean(id))
    );
    const introBenchPlayers = myClub.tactics.bench
      .map((id) => gameState.players[id])
      .filter((p) => p && !starterSet.has(p.id) && !reserveTeamSet.has(p.id));
    const introBenchSet = new Set(introBenchPlayers.map((p) => p.id));
    const introReservePlayers = myClub.rosterIds
      .map((id) => gameState.players[id])
      .filter(
        (p) =>
          p &&
          !starterSet.has(p.id) &&
          !introBenchSet.has(p.id) &&
          !reserveTeamSet.has(p.id) &&
          p.injuryDaysRemaining === 0 &&
          p.suspensionMatches === 0
      )
      .sort((a, b) => b.attributes.overall - a.attributes.overall);
    const introSwapPool = [...introBenchPlayers, ...introReservePlayers];

    const applyIntroFormation = (formation: FormationName) => {
      updateState((prev) => {
        if (!prev.activeLiveMatch) return prev;
        const c = prev.clubs[userClubId];
        const eligible = {
          ...c,
          rosterIds: c.rosterIds.filter((id) => !(prev.reserveTeam?.playerIds ?? []).includes(id)),
        };
        const nextTactics = autoPickLineup(eligible, prev.players, formation);
        const synced = Object.values(nextTactics.lineup).filter((id): id is string => Boolean(id));
        const m = prev.activeLiveMatch;
        return {
          ...prev,
          clubs: { ...prev.clubs, [userClubId]: { ...c, tactics: nextTactics } },
          activeLiveMatch: {
            ...m,
            activeHomeLineup: isHome ? synced : m.activeHomeLineup,
            activeAwayLineup: !isHome ? synced : m.activeAwayLineup,
          },
        };
      }, false);
      setSubOut('');
      setSelectedIntroSlotId(null);
    };

    const updateIntroTactic = <K extends keyof typeof myClub.tactics>(
      field: K,
      value: (typeof myClub.tactics)[K]
    ) => {
      updateState((prev) => {
        const c = prev.clubs[userClubId];
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [userClubId]: { ...c, tactics: { ...c.tactics, [field]: value } },
          },
        };
      }, false);
    };

    const toggleIntroBench = (playerId: string) => {
      updateState((prev) => {
        const c = prev.clubs[userClubId];
        if (c.tactics.bench.includes(playerId)) {
          return {
            ...prev,
            clubs: {
              ...prev.clubs,
              [userClubId]: {
                ...c,
                tactics: { ...c.tactics, bench: c.tactics.bench.filter((id) => id !== playerId) },
              },
            },
          };
        }
        if (c.tactics.bench.length >= 7) {
          showToast('Maximal 7 Spieler auf der Bank erlaubt.', 'error');
          return prev;
        }
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [userClubId]: { ...c, tactics: { ...c.tactics, bench: [...c.tactics.bench, playerId] } },
          },
        };
      }, false);
    };

    const introOppBriefing = buildOpponentPreMatchBriefing(gameState, oppClub.id);
    const activeFam = getFormationFamiliarity(myClub, currentFormation);

    return (
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Kopfzeile + Direktstart */}
        <div className="bg-[#12151a] border border-zinc-800 rounded p-4 flex flex-wrap items-center justify-between gap-4">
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
            <button
              onClick={() => startMatchNow(true)}
              className="px-3 py-2 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium"
            >
              Sofort simulieren
            </button>
            <button
              onClick={() => startMatchNow(false)}
              className="px-4 py-2 rounded-sm border border-emerald-700 bg-emerald-800 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Spiel starten
            </button>
          </div>
        </div>

        {/* Taktik-Zeile direkt vor Anpfiff */}
        <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 flex flex-wrap items-end justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Formation</label>
              <select
                value={currentFormation}
                onChange={(e) => applyIntroFormation(e.target.value as FormationName)}
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
              >
                {ALL_FORMATIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Spielstil</label>
              <select
                value={myClub.tactics.style}
                onChange={(e) => updateIntroTactic('style', e.target.value as TacticalStyle)}
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
              >
                {ALL_TACTICAL_STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Pressing</label>
              <select
                value={myClub.tactics.pressing ?? 'Normal'}
                onChange={(e) => updateIntroTactic('pressing', e.target.value as PressingIntensity)}
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
              >
                {(['Niedrig', 'Normal', 'Hoch', 'Extrem'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Tempo</label>
              <select
                value={myClub.tactics.tempo ?? 'Normal'}
                onChange={(e) => updateIntroTactic('tempo', e.target.value as TempoSetting)}
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
              >
                {(['Geduldig', 'Normal', 'Schnell'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Abwehrlinie</label>
              <select
                value={myClub.tactics.defensiveLine ?? 'Normal'}
                onChange={(e) => updateIntroTactic('defensiveLine', e.target.value as DefensiveLine)}
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
              >
                {(['Tief', 'Normal', 'Hoch'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Zweikampf</label>
              <select
                value={myClub.tactics.tackling ?? 'Normal'}
                onChange={(e) => updateIntroTactic('tackling', e.target.value as TacklingIntensity)}
                className="px-2 py-1 rounded-sm bg-[#0b0d10] border border-zinc-700 text-zinc-100"
              >
                {(['Vorsichtig', 'Normal', 'Hart'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono px-2 py-1 rounded-sm border border-zinc-800 bg-[#0b0d10] text-zinc-400">
              Eingespieltheit {activeFam}%
            </span>
            <button
              onClick={() => applyIntroFormation(currentFormation)}
              className="px-3 py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium"
            >
              Beste Elf
            </button>
          </div>
        </div>

        {/* Gegner-Kurzbriefing */}
        {introOppBriefing && (
          <div className="bg-[#12151a] border border-zinc-800 rounded p-3.5 text-xs grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-0.5">
              <div className="text-[10px] text-zinc-500 uppercase">Gegner-Kurzbriefing ({oppClub.shortName})</div>
              <div className="font-semibold text-zinc-100">
                {introOppBriefing.formation} • {introOppBriefing.style}
                {introOppBriefing.tableRank ? ` • Platz ${introOppBriefing.tableRank}` : ''}
              </div>
              <div className="text-[11px] text-zinc-400">
                Form: <span className="font-mono text-zinc-200">{introOppBriefing.recentFormLabel}</span>
              </div>
            </div>
            <div className="space-y-0.5">
              <div className="text-[10px] text-zinc-500 uppercase">Schlüsselspieler & Profil</div>
              <div className="text-zinc-200 font-medium">{introOppBriefing.keyPlayerName} ({introOppBriefing.keyPlayerInfo})</div>
              <div className="text-[11px] text-zinc-400">Stärke: {introOppBriefing.strengthHint}</div>
            </div>
            <div className="space-y-0.5">
              <div className="text-[10px] text-zinc-500 uppercase">Schwachstelle & Hinweis</div>
              <div className="text-[11px] text-zinc-400">{introOppBriefing.vulnerabilityHint}</div>
              <div className="text-[11px] text-emerald-300">Tipp: {introOppBriefing.tacticalTip}</div>
            </div>
          </div>
        )}

        {/* Spielfeld-Karte & Startelf | Bank & Restlicher Kader + Sperren */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
          <section className="md:col-span-6 space-y-3">
            <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-200">
                  Spielfeld — {myClub.name} ({currentFormation})
                </span>
                <span className="text-[10px] text-zinc-500">
                  {subOut ? 'Jetzt rechts Ersatzspieler anklicken' : 'Position klicken zum Tauschen'}
                </span>
              </div>
              <TacticalPitchMap
                formation={currentFormation}
                lineupBySlot={myClub.tactics.lineup}
                players={gameState.players}
                selectedSlotId={selectedIntroSlotId}
                captainId={myClub.tactics.captainId}
                onSelectSlot={(slotId, p) => {
                  if (!p) return;
                  if (selectedIntroSlotId === slotId) {
                    setSelectedIntroSlotId(null);
                    setSubOut('');
                  } else {
                    setSelectedIntroSlotId(slotId);
                    setSubOut(p.id);
                  }
                }}
              />
            </div>

            <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden">
              <div className="px-3.5 py-2 bg-[#111317] border-b border-[#2b303b] flex items-center justify-between">
                <span className="font-semibold text-zinc-200">
                  Startelf-Liste ({currentFormation})
                </span>
                <span className="text-[10px] text-zinc-500">11 Spieler</span>
              </div>
              <div className="divide-y divide-[#242832] max-h-56 overflow-y-auto">
              {slots.map((slot) => {
                const id = myClub.tactics.lineup[slot.slotId];
                const p = id ? gameState.players[id] : null;
                const isSelected = Boolean(selectedIntroSlotId === slot.slotId && id);
                return (
                  <div
                    key={slot.slotId}
                    onClick={() => {
                      if (!id) return;
                      if (isSelected) {
                        setSelectedIntroSlotId(null);
                        setSubOut('');
                      } else {
                        setSelectedIntroSlotId(slot.slotId);
                        setSubOut(id);
                      }
                    }}
                    className={`px-3.5 py-1.5 flex items-center justify-between cursor-pointer ${
                      isSelected ? 'bg-[#2a313c] text-zinc-100' : 'hover:bg-[#1e222a]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 font-mono text-[10px] text-zinc-400 shrink-0">{slot.label}</span>
                      {p ? (
                        <>
                          <PositionPill position={p.primaryPosition} size="xs" />
                          <span className="font-medium text-zinc-100 truncate">
                            {p.firstName} {p.lastName}
                          </span>
                          {myClub.tactics.captainId === p.id && (
                            <span className="text-[10px] text-zinc-400 font-mono">[K]</span>
                          )}
                        </>
                      ) : (
                        <span className="text-[#c97c7c]">Unbesetzt</span>
                      )}
                    </div>
                    {p && (
                      <div className="flex items-center gap-2.5 text-[11px] font-mono shrink-0">
                        <span className={p.freshness < 55 ? 'text-[#c97c7c]' : 'text-zinc-400'}>{p.freshness}%</span>
                        <span className="text-zinc-500 hidden sm:inline">F {p.form}</span>
                        <span className="text-zinc-100 font-semibold w-6 text-right">{p.attributes.overall}</span>
                      </div>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          </section>

          <section className="md:col-span-6 space-y-4">
            <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
              <div className="px-4 py-2 bg-[#0b0d10] border-b border-zinc-800 flex items-center justify-between">
                <span className="font-semibold text-zinc-200">Bank ({introBenchPlayers.length}/7)</span>
                <span className="text-[10px] text-zinc-500">
                  {subOut ? 'Klick = Vergleichs-Dialog öffnen' : 'Zum Tauschen links Startelf wählen'}
                </span>
              </div>
              <div className="divide-y divide-zinc-800/80">
                {introBenchPlayers.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (!subOut) return;
                      const slotPos = selectedIntroSlotId
                        ? slots.find((s) => s.slotId === selectedIntroSlotId)?.requiredPosition
                        : undefined;
                      openIntroSwap(subOut, p.id, selectedIntroSlotId ?? undefined, slotPos);
                    }}
                    className={`px-3.5 py-2 flex items-center justify-between ${
                      subOut ? 'cursor-pointer hover:bg-zinc-800' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PositionPill position={p.primaryPosition} size="xs" />
                      <span className="text-zinc-200 truncate">{p.firstName} {p.lastName}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono shrink-0">
                      <span className="text-zinc-400">{p.freshness}%</span>
                      <span className="text-zinc-200 font-semibold w-6 text-right">{p.attributes.overall}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleIntroBench(p.id);
                        }}
                        className="px-1.5 py-0.5 rounded-sm border border-zinc-700 bg-[#0b0d10] text-[10px] text-zinc-400 hover:text-zinc-100"
                      >
                        Kader
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
              <div className="px-4 py-2 bg-[#0b0d10] border-b border-zinc-800 font-semibold text-zinc-200">
                Restlicher Kader ({introReservePlayers.length})
              </div>
              <div className="divide-y divide-zinc-800/80 max-h-40 overflow-y-auto">
                {introReservePlayers.length === 0 ? (
                  <div className="px-4 py-3 text-[11px] text-zinc-500">Keine weiteren fitten Spieler.</div>
                ) : (
                  introReservePlayers.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        if (!subOut) return;
                        const slotPos = selectedIntroSlotId
                          ? slots.find((s) => s.slotId === selectedIntroSlotId)?.requiredPosition
                          : undefined;
                        openIntroSwap(subOut, p.id, selectedIntroSlotId ?? undefined, slotPos);
                      }}
                      className={`px-3.5 py-1.5 flex items-center justify-between ${
                        subOut ? 'cursor-pointer hover:bg-zinc-800' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <PositionPill position={p.primaryPosition} size="xs" />
                        <span className="text-zinc-300 truncate">{p.firstName} {p.lastName}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono shrink-0">
                        <span className="text-zinc-400">{p.freshness}%</span>
                        <span className="text-zinc-200 font-semibold w-6 text-right">{p.attributes.overall}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleIntroBench(p.id);
                          }}
                          className="px-1.5 py-0.5 rounded-sm border border-zinc-700 bg-[#0b0d10] text-[10px] text-zinc-200 hover:bg-zinc-800"
                        >
                          + Bank
                        </button>
                      </div>
                    </div>
                  ))
                )}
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
                            <span className="px-1.5 py-0.5 rounded-sm border border-rose-900 bg-[#0b0d10] text-rose-300 text-[10px]">
                              Gesperrt ({p.suspensionMatches} Sp.)
                            </span>
                          )}
                          {p.injuryDaysRemaining > 0 && (
                            <span className="px-1.5 py-0.5 rounded-sm border border-amber-900 bg-[#0b0d10] text-amber-300 text-[10px]">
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
          benchCandidates={introSwapPool}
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
    return (
      <div key={ev.id} className={`px-2 py-1.5 rounded-[2px] border text-[11px] flex items-start gap-2 ${vis.cardCls}`}>
        <span className="font-mono font-semibold text-zinc-500 shrink-0 w-9">
          {formatMatchMinuteLabel(ev.minute, session.inExtraTime)}
        </span>
        <div className="min-w-0 flex-1 leading-snug">
          <span className={`font-mono text-[10px] font-semibold mr-1.5 ${vis.badgeCls}`}>
            {vis.badgeLabel}
          </span>
          <span>{ev.text}</span>
        </div>
      </div>
    );
  };

  const redCardedIds = new Set<string>(
    session.events
      .filter((ev) => (ev.type === 'RED_CARD' || ev.type === 'YELLOW_RED_CARD') && ev.primaryPlayerId)
      .map((ev) => ev.primaryPlayerId as string)
  );
  const liveLineupBySlot: Record<string, string | null> = {};
  const liveFormation: FormationName = FORMATIONS[myClub.tactics.formation]
    ? myClub.tactics.formation
    : '4-4-2';
  const liveSlots = FORMATIONS[liveFormation];
  liveSlots.forEach((slot, idx) => {
    liveLineupBySlot[slot.slotId] =
      myActiveLineup.find((id) => myClub.tactics.lineup[slot.slotId] === id) ??
      myActiveLineup[idx] ??
      null;
  });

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
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[2px] border border-[#3d4452] bg-[#111317] text-2xl font-mono font-semibold text-[#e6e9ef]">
              <Clock className="w-4 h-4 text-zinc-500" />
              {formatMatchMinuteLabel(session.minute, session.inExtraTime)}
            </div>
            {session.minute >= 80 && !session.isFinished && Math.abs(session.homeScore - session.awayScore) <= 1 && (
              <div className="text-[10px] text-amber-300 font-mono">
                Schlussphase & Nerven: {homeClub.shortName} {session.homeNerveRating ?? 64} vs {session.awayNerveRating ?? 64} {awayClub.shortName}
              </div>
            )}
            <div className="text-[10px] text-zinc-500 pt-0.5">
              {session.weather ? `${session.weather.type} (${session.weather.temperatureC}°C)` : ''}
              {session.referee ? ` • SR: ${session.referee.name}` : ''}
            </div>
          </div>

          {session.halftimeTalkPending && !session.isFinished && (
            <div className="border border-amber-800/70 bg-[#0b0d10] rounded-sm p-3 space-y-2 text-left">
              <div className="text-xs font-semibold text-amber-200">
                Halbzeit-Kabinenansprache ({session.homeScore}:{session.awayScore})
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {([
                  ['AUFBAUEN', 'Aufbauen'],
                  ['WACHRUETTELN', 'Wachrütteln'],
                  ['RUHE_BEWAHREN', 'Ruhe bewahren'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() =>
                      updateState(
                        (prev) =>
                          prev.activeLiveMatch
                            ? {
                                ...prev,
                                activeLiveMatch: applyHalftimeTalk(
                                  prev,
                                  prev.activeLiveMatch,
                                  userClubId,
                                  key
                                ),
                              }
                            : prev,
                        false
                      )
                    }
                    className="w-full px-3 py-1.5 rounded-sm border border-zinc-700 bg-[#12151a] hover:bg-zinc-800 text-xs text-zinc-100 text-left font-medium"
                  >
                    {label}
                  </button>
                ))}
                <button
                  onClick={() =>
                    updateState(
                      (prev) =>
                        prev.activeLiveMatch
                          ? {
                              ...prev,
                              activeLiveMatch: applyHalftimeTalk(
                                prev,
                                prev.activeLiveMatch,
                                userClubId,
                                'SKIP'
                              ),
                            }
                          : prev,
                      false
                    )
                  }
                  className="w-full px-3 py-1 rounded-sm border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200"
                >
                  Ohne Ansprache weiter
                </button>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-[#2b303b] space-y-2">
            <div className="inline-flex w-full border border-[#2b303b] bg-[#111317]">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  onClick={() => setSpeed(sp)}
                  disabled={session.isFinished}
                  className={`flex-1 py-1 text-[10px] font-mono font-semibold border-r border-[#2b303b] last:border-r-0 ${
                    speed === sp
                      ? 'bg-[#2a313c] text-white'
                      : 'bg-[#111317] text-zinc-400 hover:bg-[#1e222a] hover:text-zinc-100'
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
                  <div className="pt-2 border-t border-[#2b303b] space-y-2 text-[11px] text-left">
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
                      <div className="text-[10px] text-[#e6b3b3] bg-[#251818] border border-[#7a3a3a] rounded-[2px] px-2 py-1">
                        {quotaInfo.reason}
                      </div>
                    )}
                    <TacticalPitchMap
                      compact
                      formation={liveFormation}
                      lineupBySlot={liveLineupBySlot}
                      players={gameState.players}
                      selectedPlayerId={subOut || null}
                      captainId={myClub.tactics.captainId}
                      redCardedIds={redCardedIds}
                      onSelectSlot={(_slotId, p) => {
                        if (!p || redCardedIds.has(p.id)) return;
                        setSubOut(p.id);
                      }}
                    />
                    <select value={subOut} onChange={(e) => setSubOut(e.target.value)} className="w-full px-2 py-1.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100">
                      <option value="">Spieler raus…</option>
                      {myActiveLineup.map((id) => (
                        <option key={id} value={id}>
                          {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} ({gameState.players[id]?.freshness}%)
                        </option>
                      ))}
                    </select>
                    <select value={subIn} onChange={(e) => setSubIn(e.target.value)} className="w-full px-2 py-1.5 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100">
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
                      className="w-full py-1.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] disabled:opacity-40 text-zinc-100 font-semibold"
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

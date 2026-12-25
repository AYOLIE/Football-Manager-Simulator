import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  FastForward,
  Megaphone,
  Pause,
  Play,
  Radio,
  Shield,
  Zap,
} from 'lucide-react';
import type {
  DefensiveLine,
  FormationName,
  MatchEvent,
  MatchEventType,
  MatchSpeed,
  Player,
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
  getDisplayedPlayerCard,
  getFormationFamiliarity,
  getLiveMatchTeamLineupSnapshot,
  inspectSubstitutionQuota,
  stepLiveMatchMinute,
  validateAndRepairMatchdayState,
  type LiveTeamLineupSnapshot,
} from '../engine';
import { ClubBadge, PositionPill } from '../components/Shared';
import { SubstitutionCompareModal } from '../components/SubstitutionCompareModal';
import { TacticalPitchMap } from '../components/TacticalPitchMap';

const SPEEDS: ReadonlyArray<{ key: MatchSpeed; label: string }> = [
  { key: 'Pause', label: 'Pause' },
  { key: 'Langsam', label: 'Langsam' },
  { key: 'Normal', label: 'Normal' },
  { key: 'Schnell', label: 'Schnell' },
  { key: 'Max', label: 'Max' },
];

type LiveTab = 'ereignisse' | 'statistiken' | 'aufstellungen';

function getEventBadge(type: MatchEventType): {
  title: string;
  markerCls: string;
  markerType: 'dot' | 'yellow' | 'red' | 'yr' | 'swap' | 'injury' | 'flag';
  rowBorder: string;
} {
  switch (type) {
    case 'GOAL':
      return {
        title: 'Tor',
        markerCls: 'bg-[#d8eadf]',
        markerType: 'dot',
        rowBorder: 'border-l-2 border-l-[#4f8665]',
      };
    case 'OWN_GOAL':
      return {
        title: 'Eigentor',
        markerCls: 'bg-[#c97c7c]',
        markerType: 'dot',
        rowBorder: 'border-l-2 border-l-[#9a4b4b]',
      };
    case 'YELLOW_CARD':
      return {
        title: 'Gelbe Karte',
        markerCls: 'bg-[#ccb96c]',
        markerType: 'yellow',
        rowBorder: 'border-l-2 border-l-[#9c8a47]',
      };
    case 'YELLOW_RED_CARD':
      return {
        title: 'Gelb-Rote Karte',
        markerCls: 'bg-[#c97c7c]',
        markerType: 'yr',
        rowBorder: 'border-l-2 border-l-[#9a4b4b]',
      };
    case 'RED_CARD':
      return {
        title: 'Rote Karte',
        markerCls: 'bg-[#b54848]',
        markerType: 'red',
        rowBorder: 'border-l-2 border-l-[#9a4b4b]',
      };
    case 'INJURY':
      return {
        title: 'Verletzung',
        markerCls: 'text-[#cbb068]',
        markerType: 'injury',
        rowBorder: 'border-l-2 border-l-[#a48a46]',
      };
    case 'SUBSTITUTION':
      return {
        title: 'Wechsel',
        markerCls: 'text-[#8ea396]',
        markerType: 'swap',
        rowBorder: 'border-l-2 border-l-[#556070]',
      };
    case 'WOODWORK':
      return {
        title: 'Aluminium',
        markerCls: 'bg-[#89a9c7]',
        markerType: 'dot',
        rowBorder: 'border-l-2 border-l-[#5d7b99]',
      };
    case 'HALFTIME':
      return {
        title: 'Halbzeit',
        markerCls: 'bg-[#8a93a6]',
        markerType: 'flag',
        rowBorder: 'border-l-2 border-l-[#4c5567]',
      };
    case 'FULLTIME':
      return {
        title: 'Abpfiff',
        markerCls: 'bg-[#d3d8e2]',
        markerType: 'flag',
        rowBorder: 'border-l-2 border-l-[#7b869c]',
      };
    case 'KICKOFF':
      return {
        title: 'Anstoß',
        markerCls: 'bg-[#7db090]',
        markerType: 'flag',
        rowBorder: 'border-l-2 border-l-[#3d6b52]',
      };
    case 'OFFSIDE':
      return {
        title: 'Abseits',
        markerCls: 'bg-[#6c7587]',
        markerType: 'flag',
        rowBorder: 'border-l-2 border-l-[#2b303b]',
      };
    default:
      return {
        title: 'Szene',
        markerCls: 'bg-[#5c6576]',
        markerType: 'dot',
        rowBorder: 'border-l-2 border-l-[#2b303b]',
      };
  }
}

const EventMarker: React.FC<{ type: MatchEventType }> = ({ type }) => {
  const meta = getEventBadge(type);
  if (meta.markerType === 'yellow') {
    return <span className="inline-block w-2.5 h-3.5 rounded-[1px] bg-[#ccb96c] shrink-0" />;
  }
  if (meta.markerType === 'red') {
    return <span className="inline-block w-2.5 h-3.5 rounded-[1px] bg-[#b54848] shrink-0" />;
  }
  if (meta.markerType === 'yr') {
    return (
      <span className="inline-flex items-center shrink-0">
        <span className="w-2 h-3 rounded-[1px] bg-[#ccb96c]" />
        <span className="w-2 h-3 rounded-[1px] bg-[#b54848] -ml-1" />
      </span>
    );
  }
  if (meta.markerType === 'swap') {
    return <ArrowLeftRight className="w-3.5 h-3.5 text-[#8ea396] shrink-0" />;
  }
  if (meta.markerType === 'injury') {
    return <span className="font-mono text-xs font-bold text-[#cbb068] shrink-0 leading-none">+</span>;
  }
  if (meta.markerType === 'flag') {
    return <span className={`inline-block w-2 h-2 rounded-[1px] shrink-0 ${meta.markerCls}`} />;
  }
  return <span className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${meta.markerCls}`} />;
};

const StatCompareBar: React.FC<{
  label: string;
  homeVal: number;
  awayVal: number;
  homeText: string;
  awayText: string;
}> = ({ label, homeVal, awayVal, homeText, awayText }) => {
  const total = homeVal + awayVal;
  const homePct = total <= 0 ? 50 : Math.round((homeVal / total) * 100);
  const awayPct = 100 - homePct;
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-3 items-center text-xs font-mono">
        <span className="text-left font-semibold text-[#d8eadf]">{homeText}</span>
        <span className="text-center text-[10px] tracking-wider uppercase text-[#8a93a6] font-sans font-semibold">
          {label}
        </span>
        <span className="text-right font-semibold text-[#d3dceb]">{awayText}</span>
      </div>
      <div className="flex h-2 w-full bg-[#111317] border border-[#2b303b] overflow-hidden gap-[1px]">
        <div className="h-full bg-[#4f8665] transition-all duration-200" style={{ width: `${homePct}%` }} />
        <div className="h-full bg-[#52658a] transition-all duration-200" style={{ width: `${awayPct}%` }} />
      </div>
    </div>
  );
};

export const LiveTickerPage: React.FC = () => {
  const { gameState, updateState, startMatchdayLive, finishMatchdayAndAdvance, showToast } = useGame();
  const [speed, setSpeed] = useState<MatchSpeed>('Normal');
  const [liveTab, setLiveTab] = useState<LiveTab>('ereignisse');
  const [showMiniLineup, setShowMiniLineup] = useState(false);
  const [lineupViewMode, setLineupViewMode] = useState<'beide' | 'spielfeld'>('beide');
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
    if (speed === 'Pause') return;
    if (session.halftimeTalkPending && speed !== 'Max') return;
    if (speed === 'Max') {
      updateState((prev) => {
        if (!prev.activeLiveMatch || prev.activeLiveMatch.isFinished) return prev;
        let cur = prev.activeLiveMatch;
        let guard = 0;
        while (!cur.isFinished && guard < 130) {
          cur = stepLiveMatchMinute(prev, cur, { autoSim: true, enableAiSubs: true });
          guard++;
        }
        return { ...prev, activeLiveMatch: { ...cur, isFinished: true, halftimeTalkPending: false } };
      }, false);
      return;
    }
    const delay = speed === 'Langsam' ? 900 : speed === 'Normal' ? 420 : 140;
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
    // Deliberately exclude liveTab/showMiniLineup/subOpen so tab switches never interrupt the live tick
  }, [session?.fixtureId, session?.minute, session?.isFinished, session?.halftimeTalkPending, introDone, speed, updateState]);

  if (!gameState || !userClubId) return null;

  if (!session) {
    return (
      <div className="max-w-lg mx-auto mt-16 bg-[#171a20] border border-[#2b303b] rounded-[2px] p-8 text-center space-y-4">
        <Radio className="w-7 h-7 text-zinc-400 mx-auto" />
        <h2 className="text-base font-semibold text-zinc-100">Matchday Live-Ansicht</h2>
        <p className="text-xs text-zinc-400">
          Starte Spieltag {gameState.currentMatchday}, um die Partie live zu verfolgen.
        </p>
        <button
          onClick={startMatchdayLive}
          className="px-5 py-2 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] text-zinc-100 text-xs font-semibold inline-flex items-center gap-2"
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
  const oppClub = isHome ? awayClub : homeClub;
  const myActiveLineup = isHome ? session.activeHomeLineup : session.activeAwayLineup;

  const homeSnapshot = getLiveMatchTeamLineupSnapshot(gameState, session, session.homeClubId);
  const awaySnapshot = getLiveMatchTeamLineupSnapshot(gameState, session, session.awayClubId);
  const mySnapshot = isHome ? homeSnapshot : awaySnapshot;
  const myBenchPlayers = mySnapshot.bench;
  const quotaInfo = inspectSubstitutionQuota(session, userClubId, subOut || undefined, gameState.players);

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

  const openLiveSwapCompare = (overrideOutId?: string, overrideInId?: string) => {
    const outCandidate = overrideOutId ?? subOut;
    const inCandidate = overrideInId ?? subIn;
    if (!outCandidate || !inCandidate) return;
    const outP = gameState.players[outCandidate];
    if (!outP) return;
    setPendingCompare({
      outId: outCandidate,
      inId: inCandidate,
      targetPos: outP.primaryPosition,
      mode: 'LIVE',
    });
  };

  const handleBenchQuickClick = (benchPlayer: Player) => {
    if (session.isFinished) return;
    let outId = subOut;
    if (!outId || !myActiveLineup.includes(outId) || session.sentOffPlayerIds.includes(outId)) {
      const samePos = myActiveLineup.find(
        (id) =>
          !session.sentOffPlayerIds.includes(id) &&
          gameState.players[id]?.primaryPosition === benchPlayer.primaryPosition
      );
      const lowestEnergy = myActiveLineup
        .filter((id) => !session.sentOffPlayerIds.includes(id) && gameState.players[id]?.primaryPosition !== 'TW')
        .sort(
          (a, b) =>
            (session.livePlayerEnergy?.[a] ?? gameState.players[a]?.freshness ?? 80) -
            (session.livePlayerEnergy?.[b] ?? gameState.players[b]?.freshness ?? 80)
        )[0];
      outId = samePos ?? lowestEnergy ?? myActiveLineup.find((id) => !session.sentOffPlayerIds.includes(id)) ?? '';
    }
    if (!outId) return;
    const check = inspectSubstitutionQuota(session, userClubId, outId, gameState.players);
    if (!check.allowed) {
      showToast(check.reason ?? 'Kein weiterer Wechsel erlaubt.', 'error');
      return;
    }
    openLiveSwapCompare(outId, benchPlayer.id);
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
  // PRE-KICKOFF MATCHDAY-VORBEREITUNG (Komplette Aufstellung, Spielfeld & Taktik)
  // =========================================================================
  if (!introDone) {
    const startMatchNow = (instant = false) => {
      if (instant) setSpeed('Max');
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
        <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4 flex flex-wrap items-center justify-between gap-4">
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
              className="px-3 py-2 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] text-zinc-200 font-medium"
            >
              Sofort simulieren
            </button>
            <button
              onClick={() => startMatchNow(false)}
              className="px-4 py-2 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] text-zinc-100 font-semibold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Spiel starten
            </button>
          </div>
        </div>

        <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3.5 flex flex-wrap items-end justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Formation</label>
              <select
                value={currentFormation}
                onChange={(e) => applyIntroFormation(e.target.value as FormationName)}
                className="px-2 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100"
              >
                {ALL_FORMATIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Spielstil</label>
              <select
                value={myClub.tactics.style}
                onChange={(e) => updateIntroTactic('style', e.target.value as TacticalStyle)}
                className="px-2 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100"
              >
                {ALL_TACTICAL_STYLES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Pressing</label>
              <select
                value={myClub.tactics.pressing ?? 'Normal'}
                onChange={(e) => updateIntroTactic('pressing', e.target.value as PressingIntensity)}
                className="px-2 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100"
              >
                {(['Niedrig', 'Normal', 'Hoch', 'Extrem'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Tempo</label>
              <select
                value={myClub.tactics.tempo ?? 'Normal'}
                onChange={(e) => updateIntroTactic('tempo', e.target.value as TempoSetting)}
                className="px-2 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100"
              >
                {(['Geduldig', 'Normal', 'Schnell'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Abwehrlinie</label>
              <select
                value={myClub.tactics.defensiveLine ?? 'Normal'}
                onChange={(e) => updateIntroTactic('defensiveLine', e.target.value as DefensiveLine)}
                className="px-2 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100"
              >
                {(['Tief', 'Normal', 'Hoch'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Zweikampf</label>
              <select
                value={myClub.tactics.tackling ?? 'Normal'}
                onChange={(e) => updateIntroTactic('tackling', e.target.value as TacklingIntensity)}
                className="px-2 py-1 rounded-[2px] bg-[#111317] border border-[#2b303b] text-zinc-100"
              >
                {(['Vorsichtig', 'Normal', 'Hart'] as const).map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono px-2 py-1 rounded-[2px] border border-[#2b303b] bg-[#111317] text-zinc-400">
              Eingespieltheit {activeFam}%
            </span>
            <button
              onClick={() => applyIntroFormation(currentFormation)}
              className="px-3 py-1.5 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] text-zinc-200 font-medium"
            >
              Beste Elf
            </button>
          </div>
        </div>

        {introOppBriefing && (
          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3.5 text-xs grid grid-cols-1 md:grid-cols-3 gap-3">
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
              <div className="text-[11px] text-[#7db090]">Tipp: {introOppBriefing.tacticalTip}</div>
            </div>
          </div>
        )}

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
                <span className="font-semibold text-zinc-200">Startelf-Liste ({currentFormation})</span>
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
            <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden">
              <div className="px-4 py-2 bg-[#111317] border-b border-[#2b303b] flex items-center justify-between">
                <span className="font-semibold text-zinc-200">Bank ({introBenchPlayers.length}/7)</span>
                <span className="text-[10px] text-zinc-500">
                  {subOut ? 'Klick = Vergleichs-Dialog öffnen' : 'Zum Tauschen links Startelf wählen'}
                </span>
              </div>
              <div className="divide-y divide-[#242832]">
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
                      subOut ? 'cursor-pointer hover:bg-[#1e222a]' : ''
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
                        className="px-1.5 py-0.5 rounded-[2px] border border-[#2b303b] bg-[#111317] text-[10px] text-zinc-400 hover:text-zinc-100"
                      >
                        Kader
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden">
              <div className="px-4 py-2 bg-[#111317] border-b border-[#2b303b] font-semibold text-zinc-200">
                Restlicher Kader ({introReservePlayers.length})
              </div>
              <div className="divide-y divide-[#242832] max-h-40 overflow-y-auto">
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
                        subOut ? 'cursor-pointer hover:bg-[#1e222a]' : ''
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
                          className="px-1.5 py-0.5 rounded-[2px] border border-[#2b303b] bg-[#111317] text-[10px] text-zinc-200 hover:bg-[#1e222a]"
                        >
                          + Bank
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden">
              <div className="px-4 py-2 bg-[#111317] border-b border-[#2b303b] font-semibold text-zinc-200">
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
                            <span className="px-1.5 py-0.5 rounded-[2px] border border-[#7a3a3a] bg-[#111317] text-[#d9a6a6] text-[10px]">
                              Gesperrt ({p.suspensionMatches} Sp.)
                            </span>
                          )}
                          {p.injuryDaysRemaining > 0 && (
                            <span className="px-1.5 py-0.5 rounded-[2px] border border-[#806b34] bg-[#111317] text-[#d6c289] text-[10px]">
                              Verletzt ({p.injuryDaysRemaining} T.)
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {oppSuspended.length > 0 && (
                  <div className="pt-2 border-t border-[#2b303b] text-zinc-400">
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

  // =========================================================================
  // LIVE-SPIELANSICHT (Scoreboard + Tabs + Rechte Sticky-Steuerungsspalte)
  // =========================================================================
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

  const liveFormation: FormationName = FORMATIONS[myClub.tactics.formation]
    ? myClub.tactics.formation
    : '4-4-2';
  const liveSlots = FORMATIONS[liveFormation];
  const liveLineupBySlot: Record<string, string | null> = {};
  liveSlots.forEach((slot, idx) => {
    liveLineupBySlot[slot.slotId] =
      myActiveLineup.find((id) => myClub.tactics.lineup[slot.slotId] === id) ??
      myActiveLineup[idx] ??
      null;
  });

  const redCardedIds = new Set(session.sentOffPlayerIds);
  const reversedEvents = [...session.events].reverse();
  const keyEvents = reversedEvents.filter((ev) =>
    ['GOAL', 'OWN_GOAL', 'YELLOW_CARD', 'YELLOW_RED_CARD', 'RED_CARD', 'INJURY', 'SUBSTITUTION'].includes(
      ev.type
    )
  );

  const phaseLabel = session.isFinished
    ? 'ABPFIFF'
    : session.halftimeTalkPending
      ? 'HALBZEIT'
      : session.inExtraTime
        ? 'VERLÄNGERUNG'
        : session.minute <= 45
          ? '1. HALBZEIT'
          : '2. HALBZEIT';

  const statusBadge = session.isFinished
    ? { label: 'ENDE', dot: 'bg-[#8a93a6]' }
    : speed === 'Pause'
      ? { label: 'PAUSE', dot: 'bg-[#a48a46]' }
      : { label: 'LIVE', dot: 'bg-[#b54848]' };

  const renderEventRow = (ev: MatchEvent) => {
    const meta = getEventBadge(ev.type);
    const club = ev.clubId ? gameState.clubs[ev.clubId] : null;
    const isHomeEv = ev.clubId === session.homeClubId;
    return (
      <div
        key={ev.id}
        className={`flex items-start gap-3 px-3 py-2 bg-[#14171d] border border-[#242832] rounded-[2px] text-xs ${meta.rowBorder}`}
      >
        <span className="w-10 shrink-0 font-mono font-semibold text-zinc-400 text-[11px] pt-0.5">
          {formatMatchMinuteLabel(ev.minute, session.inExtraTime)}
        </span>
        <div className="pt-1 w-4 flex justify-center shrink-0">
          <EventMarker type={ev.type} />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {club && (
              <span
                className={`font-semibold uppercase tracking-wide ${
                  isHomeEv ? 'text-[#7db090]' : 'text-[#8ea6d1]'
                }`}
              >
                {club.name}
              </span>
            )}
            <span className="text-zinc-400">{meta.title}</span>
          </div>
          <div className="text-zinc-100 leading-snug">{ev.text}</div>
        </div>
      </div>
    );
  };

  const renderTeamLineupCard = (snapshot: LiveTeamLineupSnapshot, isUserTeam: boolean) => {
    const teamClub = gameState.clubs[snapshot.clubId];
    if (!teamClub) return null;
    const groupOrder: Array<{ key: keyof LiveTeamLineupSnapshot['groups']; label: string }> = [
      { key: 'TOR', label: 'TOR' },
      { key: 'ABWEHR', label: 'ABWEHR' },
      { key: 'MITTELFELD', label: 'MITTELFELD' },
      { key: 'STURM', label: 'STURM' },
    ];

    const renderPlayerRow = (p: Player, isBenchRow: boolean) => {
      const st = snapshot.playerStatus[p.id];
      const cond = st?.condition ?? Math.round(session.livePlayerEnergy?.[p.id] ?? p.freshness);
      const condColor = cond < 45 ? 'bg-[#a04c4c]' : cond < 65 ? 'bg-[#a48a46]' : 'bg-[#4f8665]';
      const isSelectedOut = isUserTeam && !isBenchRow && subOut === p.id;
      const canClickStarter = isUserTeam && !isBenchRow && !session.isFinished && !st?.isSentOff;
      const canClickBench = isUserTeam && isBenchRow && !session.isFinished;
      const ovrLabel = isUserTeam
        ? String(p.attributes.overall)
        : getDisplayedPlayerCard(p, userClubId).overall.label;
      const isCaptain = teamClub.tactics.captainId === p.id;

      return (
        <div
          key={p.id}
          onClick={() => {
            if (canClickStarter) setSubOut(subOut === p.id ? '' : p.id);
            else if (canClickBench) handleBenchQuickClick(p);
          }}
          className={`px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] border-b border-[#20242d] last:border-b-0 ${
            isSelectedOut
              ? 'bg-[#2a313c] text-white border-l-2 border-l-[#d3d8e2]'
              : st?.isSentOff
                ? 'bg-[#1f1717] text-zinc-400'
                : canClickStarter || canClickBench
                  ? 'hover:bg-[#1e222a] cursor-pointer'
                  : ''
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <PositionPill position={p.primaryPosition} size="xs" />
            <span className="truncate font-medium text-zinc-100">
              {p.firstName[0]}. {p.lastName}
            </span>
            {isCaptain && <span className="text-[9px] font-mono text-zinc-400">[K]</span>}
            {st && st.subInMinute !== undefined && (
              <span className="text-[9px] font-mono text-[#7db090]">↑{st.subInMinute}’</span>
            )}
            {st && st.goals > 0 && (
              <span className="text-[9px] font-mono text-[#d8eadf]">⚽{st.goals > 1 ? st.goals : ''}</span>
            )}
            {st && st.assists > 0 && (
              <span className="text-[9px] font-mono text-zinc-400">V{st.assists > 1 ? st.assists : ''}</span>
            )}
            {st && st.yellowCards === 1 && !st.isSentOff && (
              <span className="inline-block w-2 h-2.5 bg-[#ccb96c] rounded-[1px]" title="Gelbe Karte" />
            )}
            {st && st.isSentOff && (
              <span className="px-1 py-0 bg-[#3a1f1f] border border-[#7a3a3a] text-[#e6b3b3] text-[9px] font-mono rounded-[1px]">
                ROT
              </span>
            )}
            {st && st.isInjured && (
              <span className="px-1 py-0 bg-[#2c2618] border border-[#806b34] text-[#d6c289] text-[9px] font-mono rounded-[1px]">
                +
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0 font-mono">
            {!st?.isSentOff && (
              <div className="flex items-center gap-1">
                <div className="w-8 h-1 bg-[#111317] border border-[#2b303b] overflow-hidden">
                  <div className={`h-full ${condColor}`} style={{ width: `${Math.max(0, Math.min(100, cond))}%` }} />
                </div>
                <span className="w-7 text-right text-[10px] text-zinc-400">{cond}%</span>
              </div>
            )}
            <span className="w-8 text-right font-semibold text-zinc-200">{ovrLabel}</span>
          </div>
        </div>
      );
    };

    return (
      <div className="bg-[#14171d] border border-[#2b303b] rounded-[2px] overflow-hidden">
        <div className="px-3 py-2 bg-[#1e222a] border-b border-[#2b303b] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClubBadge
              shortName={teamClub.shortName}
              primaryColor={teamClub.primaryColor}
              secondaryColor={teamClub.secondaryColor}
              badgeUrl={teamClub.badgeUrl}
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-100 truncate">{teamClub.name}</div>
              <div className="text-[10px] font-mono text-zinc-400">
                {teamClub.tactics.formation} • {teamClub.tactics.style}
              </div>
            </div>
          </div>
          {isUserTeam && (
            <span className="text-[10px] font-mono text-[#7db090]">Eigenes Team</span>
          )}
        </div>

        <div>
          {groupOrder.map(({ key, label }) => {
            const playersInGroup = snapshot.groups[key];
            if (playersInGroup.length === 0) return null;
            return (
              <div key={key}>
                <div className="px-3 py-1 bg-[#111317] border-b border-[#242832] text-[10px] font-mono font-semibold text-zinc-500">
                  {label}
                </div>
                {playersInGroup.map((p) => renderPlayerRow(p, false))}
              </div>
            );
          })}

          <div className="px-3 py-1 bg-[#111317] border-y border-[#2b303b] flex items-center justify-between text-[10px] font-mono font-semibold text-zinc-400">
            <span>BANK ({snapshot.bench.length})</span>
            {isUserTeam && !session.isFinished && (
              <span className="text-[#8ea396] font-normal">
                {subOut ? 'Bankspieler klicken → Vergleich' : 'Klick = Einwechseln'}
              </span>
            )}
          </div>
          {snapshot.bench.length === 0 ? (
            <div className="px-3 py-2 text-[11px] text-zinc-500">Keine weiteren Bankspieler verfügbar.</div>
          ) : (
            snapshot.bench.map((p) => renderPlayerRow(p, true))
          )}

          {snapshot.subbedOut.length > 0 && (
            <>
              <div className="px-3 py-1 bg-[#111317] border-y border-[#2b303b] text-[10px] font-mono font-semibold text-zinc-500">
                AUSGEWECHSELT ({snapshot.subbedOut.length})
              </div>
              {snapshot.subbedOut.map((item) => (
                <div
                  key={`${item.player.id}-${item.minute}`}
                  className="px-3 py-1.5 flex items-center justify-between text-[11px] text-zinc-500 border-b border-[#20242d] last:border-b-0"
                >
                  <span className="truncate">
                    ↓ {item.player.lastName} ({item.minute}’)
                  </span>
                  <span className="font-mono text-[10px]">für {item.replacedByName}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    );
  };

  const renderCompactMiniPanel = () => (
    <div className="space-y-2.5">
      <TacticalPitchMap
        compact
        formation={liveFormation}
        lineupBySlot={liveLineupBySlot}
        players={gameState.players}
        selectedPlayerId={subOut || null}
        captainId={myClub.tactics.captainId}
        redCardedIds={redCardedIds}
        onSelectSlot={(_slotId, p) => {
          if (!p || redCardedIds.has(p.id) || session.isFinished) return;
          setSubOut(subOut === p.id ? '' : p.id);
        }}
      />
      <div className="bg-[#14171d] border border-[#2b303b] rounded-[2px] overflow-hidden">
        <div className="px-2.5 py-1.5 bg-[#111317] border-b border-[#2b303b] text-[10px] font-mono text-zinc-400 flex justify-between">
          <span>BANK ({myBenchPlayers.length})</span>
          <span>{subOut ? 'Ersatz wählen' : 'Klick = Wechsel'}</span>
        </div>
        <div className="divide-y divide-[#20242d] max-h-40 overflow-y-auto">
          {myBenchPlayers.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleBenchQuickClick(p)}
              disabled={session.isFinished}
              className="w-full px-2.5 py-1.5 flex items-center justify-between text-[11px] hover:bg-[#1e222a] disabled:opacity-50 text-left"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <PositionPill position={p.primaryPosition} size="xs" />
                <span className="truncate text-zinc-200">{p.lastName}</span>
              </span>
              <span className="font-mono text-zinc-400 shrink-0">{p.attributes.overall}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto space-y-3">
      {/* Scoreboard-Header oben (stabil über alle Tabs) */}
      <header className="bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden">
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Links: Status & Wettbewerb */}
          <div className="min-w-[170px] space-y-0.5">
            <div className="flex items-center gap-2 text-[11px] font-mono font-semibold text-zinc-200">
              <span className={`w-2 h-2 rounded-full ${statusBadge.dot}`} />
              <span>{statusBadge.label}</span>
              <span className="text-zinc-500">•</span>
              <span className="text-zinc-400 font-normal truncate">{session.competitionName}</span>
            </div>
            <div className="text-[10px] text-zinc-500 truncate">
              {session.weather ? `${session.weather.type} (${session.weather.temperatureC}°C)` : ''}
              {session.referee ? ` • SR ${session.referee.name}` : ''}
            </div>
          </div>

          {/* Mitte: Teams, Spielstand, Minute, Halbzeit */}
          <div className="flex items-center justify-center gap-3 md:gap-5 flex-1 min-w-[280px]">
            <div className="flex items-center gap-2.5 text-right min-w-0">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-100 truncate">{homeClub.name}</div>
                <div className="text-[10px] font-mono text-zinc-400">{homeClub.tactics.formation}</div>
              </div>
              <div className="hidden sm:flex items-center justify-center w-10 h-8 border border-[#3d6b52] bg-[#141c17] font-mono text-[11px] font-semibold text-[#d8eadf] rounded-[2px] shrink-0">
                {homeClub.shortName}
              </div>
            </div>

            <div className="flex items-center gap-3 px-3 py-1 bg-[#111317] border border-[#2b303b] rounded-[2px] shrink-0">
              <span className="text-2xl font-mono font-bold text-zinc-100 w-7 text-center">
                {session.homeScore}
              </span>
              <div className="text-center min-w-[74px]">
                <div className="text-[9px] font-mono uppercase tracking-wider text-zinc-400">
                  {phaseLabel}
                </div>
                <div className="text-base font-mono font-semibold text-zinc-100 leading-tight">
                  {formatMatchMinuteLabel(session.minute, session.inExtraTime)}
                </div>
              </div>
              <span className="text-2xl font-mono font-bold text-zinc-100 w-7 text-center">
                {session.awayScore}
              </span>
            </div>

            <div className="flex items-center gap-2.5 text-left min-w-0">
              <div className="hidden sm:flex items-center justify-center w-10 h-8 border border-[#4d5f82] bg-[#141821] font-mono text-[11px] font-semibold text-[#d3dceb] rounded-[2px] shrink-0">
                {awayClub.shortName}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-zinc-100 truncate">{awayClub.name}</div>
                <div className="text-[10px] font-mono text-zinc-400">{awayClub.tactics.formation}</div>
              </div>
            </div>
          </div>

          {/* Rechts: Uhr & Nerven-Hinweis */}
          <div className="min-w-[140px] flex flex-col items-end text-right text-[11px] font-mono text-zinc-400">
            <div className="inline-flex items-center gap-1.5 text-zinc-200">
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              <span>{formatMatchMinuteLabel(session.minute, session.inExtraTime)}</span>
            </div>
            {session.minute >= 80 && !session.isFinished && Math.abs(session.homeScore - session.awayScore) <= 1 ? (
              <span className="text-[10px] text-[#cbb068]">
                Nerven: {session.homeNerveRating ?? 64} / {session.awayNerveRating ?? 64}
              </span>
            ) : (
              <span className="text-[10px] text-zinc-500">
                xG {(session.homeXg ?? 0).toFixed(2)} : {(session.awayXg ?? 0).toFixed(2)}
              </span>
            )}
          </div>
        </div>

        {/* Ballbesitz-Leiste (flach, ohne Glow) */}
        <div className="px-4 pb-2.5 flex items-center gap-3 text-[11px] font-mono">
          <span className="w-9 text-left font-semibold text-[#7db090]">{session.homePossession}%</span>
          <div className="flex-1 h-1.5 bg-[#111317] border border-[#2b303b] flex overflow-hidden">
            <div className="h-full bg-[#4f8665] transition-all duration-200" style={{ width: `${session.homePossession}%` }} />
            <div className="h-full bg-[#52658a] transition-all duration-200" style={{ width: `${100 - session.homePossession}%` }} />
          </div>
          <span className="w-9 text-right font-semibold text-[#8ea6d1]">{100 - session.homePossession}%</span>
        </div>

        {/* Tab-Leiste (ohne Layout-Sprung) */}
        <div className="px-4 border-t border-[#2b303b] bg-[#14171d] flex flex-wrap items-center justify-between gap-2">
          <nav className="flex items-center gap-1">
            {([
              { id: 'ereignisse', label: `Ereignisse (${session.events.length})` },
              { id: 'statistiken', label: 'Statistiken' },
              { id: 'aufstellungen', label: 'Aufstellungen' },
            ] as const).map((t) => {
              const active = liveTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLiveTab(t.id)}
                  className={`px-3.5 py-2 text-xs font-semibold uppercase tracking-wide border-b-2 transition-colors ${
                    active
                      ? 'border-[#4f8665] text-zinc-100 bg-[#171a20]'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>

          {liveTab !== 'aufstellungen' && (
            <button
              type="button"
              onClick={() => setShowMiniLineup((v) => !v)}
              className={`px-2.5 py-1 text-[11px] font-medium border rounded-[2px] ${
                showMiniLineup
                  ? 'border-[#3d6b52] bg-[#1e3528] text-zinc-100'
                  : 'border-[#2b303b] bg-[#171a20] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {showMiniLineup ? 'Mini-Aufstellung ausblenden' : 'Mini-Aufstellung neben Ticker'}
            </button>
          )}
        </div>
      </header>

      {/* Halbzeit-Kabinenansprache (ohne Spoiler) */}
      {session.halftimeTalkPending && !session.isFinished && (
        <div className="bg-[#171a20] border border-[#806b34] rounded-[2px] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="font-semibold text-[#e6d6a8]">
            Halbzeit-Kabinenansprache ({session.homeScore}:{session.awayScore})
          </div>
          <div className="flex flex-wrap gap-1.5">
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
                        ? { ...prev, activeLiveMatch: applyHalftimeTalk(prev, prev.activeLiveMatch, userClubId, key) }
                        : prev,
                    false
                  )
                }
                className="px-3 py-1 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] text-zinc-100 font-medium"
              >
                {label}
              </button>
            ))}
            <button
              onClick={() =>
                updateState(
                  (prev) =>
                    prev.activeLiveMatch
                      ? { ...prev, activeLiveMatch: applyHalftimeTalk(prev, prev.activeLiveMatch, userClubId, 'SKIP') }
                      : prev,
                  false
                )
              }
              className="px-3 py-1 rounded-[2px] border border-[#2b303b] bg-[#111317] text-zinc-400 hover:text-zinc-200"
            >
              Ohne Ansprache weiter
            </button>
          </div>
        </div>
      )}

      {/* 2-Spalten-Hauptlayout: Links Tab-Inhalt | Rechts Sticky-Steuerungsspalte */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        <section className="lg:col-span-8 xl:col-span-9 bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3.5 min-h-[560px]">
          {liveTab === 'ereignisse' && (
            <div className={showMiniLineup ? 'grid grid-cols-1 xl:grid-cols-12 gap-3' : 'grid grid-cols-1'}>
              <div className={`${showMiniLineup ? 'xl:col-span-7' : ''} h-[532px] overflow-y-auto space-y-1.5 pr-1`}>
                {reversedEvents.map(renderEventRow)}
              </div>
              {showMiniLineup && (
                <div className="xl:col-span-5 h-[532px] overflow-y-auto pr-0.5">
                  {renderCompactMiniPanel()}
                </div>
              )}
            </div>
          )}

          {liveTab === 'statistiken' && (
            <div className="h-[532px] overflow-y-auto flex flex-col justify-between">
              <div className="max-w-2xl w-full mx-auto space-y-4 py-3">
                <div className="flex items-center justify-between border-b border-[#2b303b] pb-2 text-xs font-semibold">
                  <span className="text-[#7db090]">{homeClub.name}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Live-Spielstatistiken
                  </span>
                  <span className="text-[#8ea6d1]">{awayClub.name}</span>
                </div>

                <StatCompareBar
                  label="Ballbesitz"
                  homeVal={session.homePossession}
                  awayVal={100 - session.homePossession}
                  homeText={`${session.homePossession}%`}
                  awayText={`${100 - session.homePossession}%`}
                />
                <StatCompareBar
                  label="Expected Goals (xG)"
                  homeVal={session.homeXg ?? 0}
                  awayVal={session.awayXg ?? 0}
                  homeText={(session.homeXg ?? 0).toFixed(2)}
                  awayText={(session.awayXg ?? 0).toFixed(2)}
                />
                <StatCompareBar
                  label="Schüsse"
                  homeVal={session.homeShots}
                  awayVal={session.awayShots}
                  homeText={String(session.homeShots)}
                  awayText={String(session.awayShots)}
                />
                <StatCompareBar
                  label="Schüsse aufs Tor"
                  homeVal={session.homeShotsOnTarget ?? 0}
                  awayVal={session.awayShotsOnTarget ?? 0}
                  homeText={String(session.homeShotsOnTarget ?? 0)}
                  awayText={String(session.awayShotsOnTarget ?? 0)}
                />
                <StatCompareBar
                  label="Fouls"
                  homeVal={session.homeFouls ?? 0}
                  awayVal={session.awayFouls ?? 0}
                  homeText={String(session.homeFouls ?? 0)}
                  awayText={String(session.awayFouls ?? 0)}
                />
                <StatCompareBar
                  label="Ecken"
                  homeVal={session.homeCorners ?? 0}
                  awayVal={session.awayCorners ?? 0}
                  homeText={String(session.homeCorners ?? 0)}
                  awayText={String(session.awayCorners ?? 0)}
                />
                <StatCompareBar
                  label="Gelbe Karten"
                  homeVal={session.homeYellowCards ?? 0}
                  awayVal={session.awayYellowCards ?? 0}
                  homeText={String(session.homeYellowCards ?? 0)}
                  awayText={String(session.awayYellowCards ?? 0)}
                />
                <StatCompareBar
                  label="Rote Karten"
                  homeVal={session.homeRedCards ?? 0}
                  awayVal={session.awayRedCards ?? 0}
                  homeText={String(session.homeRedCards ?? 0)}
                  awayText={String(session.awayRedCards ?? 0)}
                />
              </div>

              {showMiniLineup && (
                <div className="pt-3 border-t border-[#2b303b] text-xs text-zinc-400">
                  Mini-Aufstellung aktiv — schnelle Übersicht & Wechsel findest du im Tab <strong>Ereignisse</strong> oder <strong>Aufstellungen</strong>.
                </div>
              )}
            </div>
          )}

          {liveTab === 'aufstellungen' && (
            <div className="space-y-3 h-[532px] overflow-y-auto pr-1">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2b303b] text-xs">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setLineupViewMode('beide')}
                    className={`px-2.5 py-1 rounded-[2px] border font-medium ${
                      lineupViewMode === 'beide'
                        ? 'bg-[#2a313c] border-[#4c5567] text-white'
                        : 'bg-[#111317] border-[#2b303b] text-zinc-400'
                    }`}
                  >
                    Beide Teams (Gruppiert)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLineupViewMode('spielfeld')}
                    className={`px-2.5 py-1 rounded-[2px] border font-medium ${
                      lineupViewMode === 'spielfeld'
                        ? 'bg-[#2a313c] border-[#4c5567] text-white'
                        : 'bg-[#111317] border-[#2b303b] text-zinc-400'
                    }`}
                  >
                    Spielfeld-Map & Direktwechsel
                  </button>
                </div>
                <span className="text-[11px] text-zinc-400">
                  {session.isFinished
                    ? 'Endstand-Aufstellungen'
                    : 'Eigenen Spieler anklicken → Bankspieler wählen für Vergleich & Wechsel'}
                </span>
              </div>

              {lineupViewMode === 'beide' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {renderTeamLineupCard(homeSnapshot, session.homeClubId === userClubId)}
                  {renderTeamLineupCard(awaySnapshot, session.awayClubId === userClubId)}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-7">
                    <TacticalPitchMap
                      formation={liveFormation}
                      lineupBySlot={liveLineupBySlot}
                      players={gameState.players}
                      selectedPlayerId={subOut || null}
                      captainId={myClub.tactics.captainId}
                      redCardedIds={redCardedIds}
                      onSelectSlot={(_slotId, p) => {
                        if (!p || redCardedIds.has(p.id) || session.isFinished) return;
                        setSubOut(subOut === p.id ? '' : p.id);
                      }}
                    />
                  </div>
                  <div className="md:col-span-5 bg-[#14171d] border border-[#2b303b] rounded-[2px] overflow-hidden">
                    <div className="px-3 py-2 bg-[#111317] border-b border-[#2b303b] flex items-center justify-between text-xs font-semibold text-zinc-200">
                      <span>Bank ({myBenchPlayers.length})</span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        {quotaInfo.subsUsed}/{quotaInfo.maxSubs} Wechsel
                      </span>
                    </div>
                    <div className="divide-y divide-[#20242d]">
                      {myBenchPlayers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleBenchQuickClick(p)}
                          disabled={session.isFinished}
                          className="w-full px-3 py-2 flex items-center justify-between text-xs hover:bg-[#1e222a] disabled:opacity-50 text-left"
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <PositionPill position={p.primaryPosition} size="xs" />
                            <span className="truncate text-zinc-100">{p.firstName} {p.lastName}</span>
                          </span>
                          <span className="font-mono text-zinc-300 shrink-0">{p.attributes.overall}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Rechte sticky Steuerungs-Spalte */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-2 space-y-3">
          {/* 1. Simulationsgeschwindigkeit */}
          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3 space-y-2">
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Simulationsgeschwindigkeit
            </div>
            <div className="grid grid-cols-5 border border-[#2b303b] bg-[#111317]">
              {SPEEDS.map((sp) => {
                const active = speed === sp.key;
                return (
                  <button
                    key={sp.key}
                    type="button"
                    onClick={() => setSpeed(sp.key)}
                    disabled={session.isFinished && sp.key !== 'Pause'}
                    className={`py-1.5 text-[10px] font-medium border-r border-[#2b303b] last:border-r-0 disabled:opacity-40 flex flex-col items-center justify-center gap-0.5 ${
                      active
                        ? 'bg-[#1e3528] text-zinc-100 border-b-2 border-b-[#4f8665]'
                        : 'text-zinc-400 hover:bg-[#1e222a] hover:text-zinc-100'
                    }`}
                  >
                    {sp.key === 'Pause' ? <Pause className="w-3 h-3" /> : null}
                    <span className="leading-none">{sp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Teamsteuerung */}
          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3 space-y-3">
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Teamsteuerung
            </div>

            {!session.isFinished ? (
              <>
                <button
                  type="button"
                  onClick={() => setSubOpen((v) => !v)}
                  className="w-full py-2 px-3 rounded-[2px] border border-[#3d4452] bg-[#1e222a] hover:bg-[#2a313c] text-xs font-semibold text-zinc-100 flex items-center justify-between"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-zinc-400" />
                    Wechsel ({quotaInfo.subsUsed}/{quotaInfo.maxSubs})
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    Slots {quotaInfo.slotsUsed}/{quotaInfo.maxSlots}
                  </span>
                </button>

                {subOpen && (
                  <div className="p-2.5 bg-[#111317] border border-[#2b303b] rounded-[2px] space-y-2 text-[11px]">
                    {!quotaInfo.allowed && quotaInfo.reason && (
                      <div className="text-[10px] text-[#e6b3b3] bg-[#251818] border border-[#7a3a3a] px-2 py-1 rounded-[2px]">
                        {quotaInfo.reason}
                      </div>
                    )}
                    <select
                      value={subOut}
                      onChange={(e) => setSubOut(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-[2px] bg-[#171a20] border border-[#2b303b] text-zinc-100"
                    >
                      <option value="">Spieler raus…</option>
                      {myActiveLineup.map((id) => (
                        <option key={id} value={id}>
                          {gameState.players[id]?.primaryPosition} – {gameState.players[id]?.lastName} ({Math.round(session.livePlayerEnergy?.[id] ?? gameState.players[id]?.freshness ?? 80)}%)
                        </option>
                      ))}
                    </select>
                    <select
                      value={subIn}
                      onChange={(e) => setSubIn(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-[2px] bg-[#171a20] border border-[#2b303b] text-zinc-100"
                    >
                      <option value="">Spieler rein…</option>
                      {myBenchPlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.primaryPosition} – {p.lastName} (OVR {p.attributes.overall})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openLiveSwapCompare()}
                      disabled={!subOut || !subIn || !quotaInfo.allowed}
                      className="w-full py-1.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] disabled:opacity-40 text-zinc-100 font-semibold"
                    >
                      Vergleichen & bestätigen
                    </button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Formation</div>
                  <div className="grid grid-cols-5 gap-1">
                    {ALL_FORMATIONS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => switchFormation(f)}
                        className={`py-1 px-0.5 text-[10px] font-mono rounded-[2px] border ${
                          myClub.tactics.formation === f
                            ? 'bg-[#1e3528] border-[#3d6b52] text-zinc-100 font-semibold'
                            : 'bg-[#111317] border-[#2b303b] text-zinc-400 hover:bg-[#1e222a] hover:text-zinc-100'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-zinc-500">Spielstil</div>
                  <div className="grid grid-cols-2 gap-1">
                    {ALL_TACTICAL_STYLES.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => switchStyle(st)}
                        className={`py-1 px-1.5 text-[10px] rounded-[2px] border truncate ${
                          myClub.tactics.style === st
                            ? 'bg-[#1e3528] border-[#3d6b52] text-zinc-100 font-semibold'
                            : 'bg-[#111317] border-[#2b303b] text-zinc-400 hover:bg-[#1e222a] hover:text-zinc-100'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-[#2b303b]">
                  <button
                    type="button"
                    onClick={() => intervene('CAPTAIN_SPEECH')}
                    disabled={isHome ? session.modifiers.homeMoraleBoostUsed : session.modifiers.awayMoraleBoostUsed}
                    className="py-1.5 px-2 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] disabled:opacity-35 text-[10px] text-zinc-200 inline-flex items-center justify-center gap-1"
                  >
                    <Megaphone className="w-3 h-3 text-zinc-400" /> Ansprache
                  </button>
                  <button
                    type="button"
                    onClick={() => intervene('ALL_OUT_ATTACK')}
                    className="py-1.5 px-2 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] text-[10px] text-zinc-200 inline-flex items-center justify-center gap-1"
                  >
                    <Zap className="w-3 h-3 text-zinc-400" /> Vollgas
                  </button>
                  <button
                    type="button"
                    onClick={() => intervene('PARK_THE_BUS')}
                    className="py-1.5 px-2 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] text-[10px] text-zinc-200 inline-flex items-center justify-center gap-1"
                  >
                    <Shield className="w-3 h-3 text-zinc-400" /> Block
                  </button>
                  <button
                    type="button"
                    onClick={() => intervene('TIME_WASTING')}
                    className="py-1.5 px-2 rounded-[2px] border border-[#2b303b] bg-[#111317] hover:bg-[#1e222a] text-[10px] text-zinc-200 inline-flex items-center justify-center gap-1"
                  >
                    <Clock className="w-3 h-3 text-zinc-400" /> Zeitspiel
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleFinishMatchday()}
                  disabled={isFinishing}
                  className="w-full py-1.5 rounded-[2px] border border-[#2b303b] bg-[#14171d] hover:bg-[#1e222a] text-[11px] text-zinc-300 inline-flex items-center justify-center gap-1.5"
                >
                  <FastForward className="w-3 h-3" /> Rest überspringen & abschließen
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => void handleFinishMatchday()}
                  disabled={isFinishing}
                  className="w-full py-2.5 rounded-[2px] border border-[#3d6b52] bg-[#1e3528] hover:bg-[#274634] disabled:opacity-50 text-zinc-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  {isFinishing ? 'Wird abgeschlossen…' : 'Spieltag abschließen & weiter'}
                </button>
                {guardNotice.length > 0 && (
                  <div className="text-[10px] text-zinc-500">
                    Hinweis (Auto-Prüfung): {guardNotice.join(' • ')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Wichtige Ereignisse */}
          <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3 space-y-2">
            <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Wichtige Ereignisse
            </div>
            {keyEvents.length === 0 ? (
              <div className="text-[11px] text-zinc-500 py-2">Bisher keine Tore, Karten oder Wechsel.</div>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                {keyEvents.map((ev) => {
                  const evClub = ev.clubId ? gameState.clubs[ev.clubId] : null;
                  const primaryP = ev.primaryPlayerId ? gameState.players[ev.primaryPlayerId] : null;
                  const isHomeEv = ev.clubId === session.homeClubId;
                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 px-2 py-1 bg-[#14171d] border border-[#242832] rounded-[2px] text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[10px] text-zinc-500 w-7 shrink-0">
                          {formatMatchMinuteLabel(ev.minute, session.inExtraTime)}
                        </span>
                        <EventMarker type={ev.type} />
                        <span className="truncate text-zinc-200">
                          {primaryP ? primaryP.lastName : getEventBadge(ev.type).title}
                        </span>
                      </div>
                      {evClub && (
                        <span
                          className={`px-1 py-0 text-[9px] font-mono rounded-[1px] border shrink-0 ${
                            isHomeEv
                              ? 'border-[#3d6b52] text-[#7db090] bg-[#141c17]'
                              : 'border-[#4d5f82] text-[#8ea6d1] bg-[#141821]'
                          }`}
                        >
                          {evClub.shortName}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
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

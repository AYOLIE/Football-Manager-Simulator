import React, { useMemo, useState } from 'react';
import { Award, Crown, HeartPulse, Shield, Trash2, Users, X } from 'lucide-react';
import type { Player, PlayingTimePromise, RelegationClauseType } from '../types';
import { useGame } from '../store/gameStore';
import {
  assignLanguageBuddy,
  calculateDetailedPlayerSeverance,
  calculatePlayerSeverance,
  canConvertPlayerToStaff,
  convertRetiringPlayerToStaff,
  evaluateCaptainCompatibility,
  exerciseLoanBuyOption,
  FORMATIONS,
  freezeLongTermInjuredContract,
  getDisplayedPlayerCard,
  getQualitativePotentialHint,
  getTeamDinnerCost,
  holdTeamDinner,
  movePlayerToReserve,
  negotiateContractExtension,
  previewContractBudgetImpact,
  setClubCaptains,
  talkToPlayerRole,
  terminatePlayerWithSeverance,
  unfreezePlayerContract,
  type PlayerStaffTrack,
} from '../engine';
import { CountryFlag, PositionPill, formatEuro } from '../components/Shared';
import { SubstitutionCompareModal } from '../components/SubstitutionCompareModal';
import { SeveranceCalculatorModal } from '../components/SeveranceCalculatorModal';
import { TacticalPitchMap } from '../components/TacticalPitchMap';

export const SquadPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [subTab, setSubTab] = useState<'kader' | 'kabine'>('kader');
  const [sortBy, setSortBy] = useState<'overall' | 'age' | 'value' | 'freshness' | 'position'>('overall');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pitchSlotId, setPitchSlotId] = useState<string | null>(null);
  const [pokerPlayerId, setPokerPlayerId] = useState<string | null>(null);
  const [extSalary, setExtSalary] = useState(50000);
  const [extYears, setExtYears] = useState(3);
  const [extSignBonus, setExtSignBonus] = useState(10000);
  const [extAgentFee, setExtAgentFee] = useState(5000);
  const [extAppBonus, setExtAppBonus] = useState(1500);
  const [extGoalBonus, setExtGoalBonus] = useState(1000);
  const [extCleanSheetBonus, setExtCleanSheetBonus] = useState(0);
  const [extRelegationClause, setExtRelegationClause] = useState<RelegationClauseType>('KEINE');
  const [extRelegationFee, setExtRelegationFee] = useState(0);
  const [extClause, setExtClause] = useState(0);
  const [extRole, setExtRole] = useState<PlayingTimePromise>('Stammspieler');
  const [extStarter, setExtStarter] = useState(true);
  const [staffTrack, setStaffTrack] = useState<PlayerStaffTrack>('CO_TRAINER');
  const [buddyChoice, setBuddyChoice] = useState<Record<string, string>>({});
  const [severanceTargetId, setSeveranceTargetId] = useState<string | null>(null);
  const [pendingSwap, setPendingSwap] = useState<{
    outPlayerId: string;
    inPlayerId: string;
    replaceSlot: string;
    targetPosition: Player['primaryPosition'];
  } | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const reserveSet = useMemo(
    () => new Set(gameState.reserveTeam?.playerIds ?? []),
    [gameState.reserveTeam?.playerIds]
  );
  const starterSet = useMemo(
    () => new Set(Object.values(club.tactics.lineup).filter((id): id is string => Boolean(id))),
    [club.tactics.lineup]
  );
  const benchSet = useMemo(() => new Set(club.tactics.bench), [club.tactics.bench]);

  const sortPlayers = (list: Player[]) =>
    [...list].sort((a, b) => {
      if (sortBy === 'overall') return b.attributes.overall - a.attributes.overall;
      if (sortBy === 'age') return a.age - b.age;
      if (sortBy === 'value') return b.marketValue - a.marketValue;
      if (sortBy === 'freshness') return a.freshness - b.freshness;
      return a.primaryPosition.localeCompare(b.primaryPosition);
    });

  const roster = useMemo(
    () =>
      club.rosterIds
        .map((id) => gameState.players[id])
        .filter((p): p is Player => Boolean(p && !reserveSet.has(p.id))),
    [club.rosterIds, gameState.players, reserveSet]
  );

  const starters = useMemo(() => sortPlayers(roster.filter((p) => starterSet.has(p.id))), [roster, starterSet, sortBy]);
  const bench = useMemo(() => sortPlayers(roster.filter((p) => !starterSet.has(p.id) && benchSet.has(p.id))), [roster, starterSet, benchSet, sortBy]);
  const reserve = useMemo(() => sortPlayers(roster.filter((p) => !starterSet.has(p.id) && !benchSet.has(p.id))), [roster, starterSet, benchSet, sortBy]);

  const selected = (selectedId && gameState.players[selectedId]) || starters[0] || roster[0];
  const card = selected ? getDisplayedPlayerCard(selected, club.id) : null;
  const potHint = selected
    ? getQualitativePotentialHint(selected, club.id, gameState.staff, gameState.clubs)
    : null;

  const moveToBench = (playerId: string) => {
    if (club.tactics.bench.length >= 7 && !club.tactics.bench.includes(playerId)) {
      showToast('Die Bank ist voll (max. 7 Spieler).', 'error');
      return;
    }
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) nextLineup[k] = null;
      }
      const nextBench = c.tactics.bench.includes(playerId)
        ? c.tactics.bench
        : [...c.tactics.bench, playerId].slice(0, 7);
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } } },
      };
    });
  };

  const moveToReserveSlot = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) nextLineup[k] = null;
      }
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: c.tactics.bench.filter((id) => id !== playerId) } },
        },
      };
    });
  };

  const commitStartelfSwap = (playerId: string, replaceSlot: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      const displaced = nextLineup[replaceSlot];
      nextLineup[replaceSlot] = playerId;
      const nextBench = c.tactics.bench.filter((id) => id !== playerId);
      if (displaced && nextBench.length < 7 && !nextBench.includes(displaced)) nextBench.push(displaced);
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } } },
      };
    });
  };

  const moveToStartelf = (playerId: string) => {
    const nextLineup = { ...club.tactics.lineup };
    const formationSlots = FORMATIONS[club.tactics.formation] ?? [];
    if (pitchSlotId && pitchSlotId in nextLineup) {
      const displaced = nextLineup[pitchSlotId];
      const slotPos = formationSlots.find((s) => s.slotId === pitchSlotId)?.requiredPosition;
      if (displaced && displaced !== playerId) {
        setPendingSwap({
          outPlayerId: displaced,
          inPlayerId: playerId,
          replaceSlot: pitchSlotId,
          targetPosition: slotPos ?? gameState.players[displaced]?.primaryPosition ?? 'ZM',
        });
        return;
      }
      commitStartelfSwap(playerId, pitchSlotId);
      setPitchSlotId(null);
      return;
    }
    const emptyKey = Object.keys(nextLineup).find((k) => !nextLineup[k]);
    if (emptyKey) {
      updateState((prev) => {
        const c = prev.clubs[club.id];
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [club.id]: {
              ...c,
              tactics: {
                ...c.tactics,
                lineup: { ...c.tactics.lineup, [emptyKey]: playerId },
                bench: c.tactics.bench.filter((id) => id !== playerId),
              },
            },
          },
        };
      });
      return;
    }
    const targetPlayer = gameState.players[playerId];
    if (!targetPlayer) return;
    const targetPos = targetPlayer.primaryPosition;
    const slots = Object.keys(nextLineup);
    const replaceSlot =
      slots.find((k) => gameState.players[nextLineup[k] ?? '']?.primaryPosition === targetPos) ??
      slots[slots.length - 1];
    const displaced = nextLineup[replaceSlot];
    if (displaced && displaced !== playerId) {
      setPendingSwap({
        outPlayerId: displaced,
        inPlayerId: playerId,
        replaceSlot,
        targetPosition: gameState.players[displaced]?.primaryPosition ?? targetPos,
      });
      return;
    }
    commitStartelfSwap(playerId, replaceSlot);
  };

  const openPoker = (p: Player) => {
    setPokerPlayerId(p.id);
    setExtSalary(Math.round(p.salary * 1.1 / 500) * 500);
    setExtYears(3);
    setExtSignBonus(Math.round(p.salary * 0.1 / 500) * 500);
    setExtAgentFee(Math.round(p.salary * 0.05 / 500) * 500);
    setExtAppBonus(Math.round(p.salary * 0.015 / 100) * 100);
    setExtGoalBonus(Math.round(p.salary * 0.01 / 100) * 100);
    setExtCleanSheetBonus(
      p.cleanSheetBonus ?? (['TW', 'IV', 'LV', 'RV', 'ZDM'].includes(p.primaryPosition) ? Math.round(p.salary * 0.012 / 100) * 100 : 0)
    );
    setExtRelegationClause(p.relegationClause ?? 'KEINE');
    setExtRelegationFee(p.relegationReleaseFee ?? Math.round(p.marketValue * 0.65 / 5000) * 5000);
    setExtClause(Math.round(p.marketValue * 1.5 / 5000) * 5000);
    setExtRole(p.attributes.overall >= 60 ? 'Stammspieler' : 'Rotationsspieler');
    setExtStarter(p.attributes.overall >= 62);
  };

  const submitPoker = () => {
    if (!pokerPlayerId) return;
    const res = negotiateContractExtension(gameState, pokerPlayerId, {
      salaryYearly: extSalary,
      contractYears: extYears,
      signingBonus: extSignBonus,
      agentFee: extAgentFee,
      appearanceBonus: extAppBonus,
      goalBonus: extGoalBonus,
      cleanSheetBonus: extCleanSheetBonus,
      relegationClause: extRelegationClause,
      relegationReleaseFee: extRelegationClause === 'FIXE_AUSSTIEGSKLAUSEL' ? extRelegationFee : undefined,
      releaseClause: extClause > 0 ? extClause : null,
      playingTime: extRole,
      guaranteedStarter: extStarter,
    });
    if (res.accepted) {
      updateState(() => res.state, false);
      showToast('Vertragsverlängerung abgeschlossen.', 'success');
      setPokerPlayerId(null);
    } else {
      showToast(`Abgelehnt: ${res.reasons.join(', ')}`, 'error');
    }
  };

  const renderGroup = (title: string, subtitle: string, players: Player[], group: 'start' | 'bench' | 'reserve') => (
    <div className="border-b border-zinc-800/80 last:border-b-0">
      <div className="px-4 py-2 bg-[#0b0d10] border-y border-zinc-800 flex items-center justify-between">
        <div className="text-xs font-semibold text-zinc-200">
          {title} <span className="font-normal text-zinc-500">• {subtitle}</span>
        </div>
        <span className="text-[11px] text-zinc-500">{players.length}</span>
      </div>
      {players.length === 0 ? (
        <div className="px-4 py-3 text-xs text-zinc-500">Keine Spieler.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-zinc-500 uppercase text-[10px] border-b border-zinc-800/60">
              <tr>
                <th className="py-2 px-3 text-left">Spieler</th>
                <th className="py-2 px-2 text-center">Pos</th>
                <th className="py-2 px-2 text-center">Alt</th>
                <th className="py-2 px-2 text-center">OVR</th>
                <th className="py-2 px-2 text-center">Energie</th>
                <th className="py-2 px-2 text-right">Marktwert</th>
                <th className="py-2 px-3 text-right">Zuordnung</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {players.map((p) => {
                const c = getDisplayedPlayerCard(p, club.id);
                const isActive = selected?.id === p.id;
                const isCap = club.tactics.captainId === p.id;
                const isVice = club.tactics.viceCaptainId === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer transition ${isActive ? 'bg-zinc-800/70' : 'hover:bg-zinc-900/70'}`}
                  >
                    <td className="py-2 px-3">
                      <div className="font-medium text-zinc-100 flex items-center gap-1.5">
                        <CountryFlag code={p.nationalityCode} size="xs" title={gameState.countries[p.nationalityCode]?.name} />
                        <span>{p.firstName} {p.lastName}</span>
                        {isCap && <span className="text-[9px] px-1 rounded bg-amber-950 border border-amber-700 text-amber-300 font-bold">K</span>}
                        {isVice && <span className="text-[9px] px-1 rounded bg-zinc-800 border border-zinc-600 text-zinc-300 font-bold">VK</span>}
                        {p.injuryDaysRemaining > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                            Verl. {p.injuryDaysRemaining}T
                          </span>
                        )}
                        {(p.acclimationWeeksRemaining ?? 0) > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-sky-950 text-sky-300 border border-sky-800">
                            Eingew. {p.acclimationWeeksRemaining}W
                          </span>
                        )}
                        {p.contractFrozen && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-zinc-900 text-sky-300 border border-sky-900">
                            Eingefroren
                          </span>
                        )}
                        {(p.consecutiveTribuneMatches ?? 0) >= 3 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-rose-950/60 text-rose-300 border border-rose-900">
                            Tribüne {p.consecutiveTribuneMatches}×
                          </span>
                        )}
                        {(p.consecutiveBenchMatches ?? 0) >= 4 && (p.consecutiveTribuneMatches ?? 0) < 3 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-amber-950/50 text-amber-300 border border-amber-900">
                            Bank {p.consecutiveBenchMatches}×
                          </span>
                        )}
                        {p.contractUltimatum && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-sm bg-amber-950/60 text-amber-200 border border-amber-800">
                            Ultimatum ST {p.contractUltimatum.deadlineMatchday}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center"><PositionPill position={p.primaryPosition} size="xs" /></td>
                    <td className="py-2 px-2 text-center text-zinc-400">{p.age}</td>
                    <td className="py-2 px-2 text-center font-semibold text-zinc-100">{c.overall.label}</td>
                    <td className="py-2 px-2 text-center">
                      <span className={p.freshness < 55 ? 'text-rose-400 font-semibold' : 'text-zinc-300'}>
                        {p.freshness}%
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-zinc-300">{formatEuro(p.marketValue)}</td>
                    <td className="py-2 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex gap-1">
                        {group !== 'start' && (
                          <button onClick={() => moveToStartelf(p.id)} className="px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-emerald-700 text-[10px] text-zinc-200">
                            Startelf
                          </button>
                        )}
                        {group !== 'bench' && (
                          <button onClick={() => moveToBench(p.id)} className="px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-[10px] text-zinc-300">
                            Bank
                          </button>
                        )}
                        {group !== 'reserve' && (
                          <button onClick={() => moveToReserveSlot(p.id)} className="px-1.5 py-0.5 rounded border border-zinc-800 bg-[#0b0d10] hover:bg-zinc-800 text-[10px] text-zinc-500">
                            Kader
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const pokerPlayer = pokerPlayerId ? gameState.players[pokerPlayerId] : null;
  const dr = gameState.dressingRoom;
  const dinnerStdCost = getTeamDinnerCost(club, 'STANDARD');
  const dinnerGalaCost = getTeamDinnerCost(club, 'GALA');
  const acclimating = roster.filter((p) => (p.acclimationWeeksRemaining ?? 0) > 0);
  const pokerBudgetPreview = pokerPlayer
    ? previewContractBudgetImpact(gameState, club.id, extSalary, {
        replacingPlayerId: pokerPlayer.id,
        appearanceBonus: extAppBonus,
        goalBonus: extGoalBonus,
        cleanSheetBonus: extCleanSheetBonus,
        immediateCashCost: extSignBonus + extAgentFee,
        position: pokerPlayer.primaryPosition,
      })
    : null;
  const captainReports = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateCaptainCompatibility>>();
    for (const p of roster) {
      map.set(p.id, evaluateCaptainCompatibility(p, club, gameState));
    }
    return map;
  }, [roster, club, gameState]);
  const currentCaptainReport = club.tactics.captainId ? captainReports.get(club.tactics.captainId) ?? null : null;
  const currentViceReport = club.tactics.viceCaptainId ? captainReports.get(club.tactics.viceCaptainId) ?? null : null;
  const topCaptainCandidates = useMemo(
    () =>
      [...roster]
        .sort((a, b) => (captainReports.get(b.id)?.totalScore ?? 0) - (captainReports.get(a.id)?.totalScore ?? 0))
        .slice(0, 5),
    [roster, captainReports]
  );

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button
            onClick={() => setSubTab('kader')}
            className={`px-3 py-1.5 rounded border text-xs font-medium ${subTab === 'kader' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}
          >
            Kader-Aufgebot ({roster.length})
          </button>
          <button
            onClick={() => setSubTab('kabine')}
            className={`px-3 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 ${subTab === 'kabine' ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[#12151a] text-zinc-400 border-zinc-800'}`}
          >
            <Crown className="w-3.5 h-3.5" /> Kapitäne & Teamabend (Chemie {dr?.cohesion ?? 75}%)
          </button>
        </div>
      </div>

      {subTab === 'kabine' && dr ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-4 text-xs">
            <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-amber-400" /> Kapitänswahl & Kompatibilität
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-zinc-400 mb-1">Mannschaftskapitän (K)</label>
                <select
                  value={club.tactics.captainId ?? ''}
                  onChange={(e) => {
                    updateState((prev) => setClubCaptains(prev, e.target.value || null, club.tactics.viceCaptainId ?? null), false);
                    showToast('Kapitän aktualisiert.', 'info');
                  }}
                  className="w-full px-2.5 py-2 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                >
                  {roster.map((p) => {
                    const rep = captainReports.get(p.id);
                    return (
                      <option key={p.id} value={p.id}>
                        {p.firstName} {p.lastName} ({p.primaryPosition}, {p.age} J., OVR {p.attributes.overall}) — Kompatibilität {rep?.totalScore ?? 0}% ({rep?.ratingLabel ?? '-'})
                      </option>
                    );
                  })}
                </select>
                {currentCaptainReport && (
                  <div className="mt-2 p-2.5 rounded bg-[#0b0d10] border border-zinc-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-200">{currentCaptainReport.ratingLabel}</span>
                      <span className={`font-mono font-semibold ${currentCaptainReport.totalScore >= 80 ? 'text-emerald-400' : currentCaptainReport.totalScore >= 65 ? 'text-zinc-200' : currentCaptainReport.totalScore >= 50 ? 'text-amber-300' : 'text-rose-400'}`}>
                        {currentCaptainReport.totalScore}/100
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-400">
                      <div>Führung: <strong className="text-zinc-200">{currentCaptainReport.leadershipScore}</strong></div>
                      <div>Rolle: <strong className="text-zinc-200">{currentCaptainReport.roleFitScore}</strong></div>
                      <div>Kabine: <strong className="text-zinc-200">{currentCaptainReport.lockerFitScore}</strong></div>
                    </div>
                    <div className="text-[11px] text-zinc-500">{currentCaptainReport.summary}</div>
                    {currentCaptainReport.reasons.length > 0 && (
                      <div className="pt-1 border-t border-zinc-800 space-y-1">
                        {currentCaptainReport.reasons.map((r, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 text-[10px]">
                            <span
                              className={`px-1 py-0.5 rounded-sm font-mono font-semibold ${
                                r.impact === 'PRO'
                                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-900'
                                  : r.impact === 'CONTRA'
                                    ? 'bg-rose-950/60 text-rose-300 border border-rose-900'
                                    : 'bg-zinc-900 text-zinc-400 border border-zinc-700'
                              }`}
                            >
                              {r.impact}
                            </span>
                            <span className="text-zinc-300">{r.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Vize-Kapitän (VK)</label>
                <select
                  value={club.tactics.viceCaptainId ?? ''}
                  onChange={(e) => {
                    updateState((prev) => setClubCaptains(prev, club.tactics.captainId, e.target.value || null), false);
                    showToast('Vize-Kapitän aktualisiert.', 'info');
                  }}
                  className="w-full px-2.5 py-2 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100"
                >
                  <option value="">— keiner —</option>
                  {roster
                    .filter((p) => p.id !== club.tactics.captainId)
                    .map((p) => {
                      const rep = captainReports.get(p.id);
                      return (
                        <option key={p.id} value={p.id}>
                          {p.firstName} {p.lastName} ({p.primaryPosition}, {p.age} J., OVR {p.attributes.overall}) — {rep?.totalScore ?? 0}%
                        </option>
                      );
                    })}
                </select>
                {currentViceReport && (
                  <div className="mt-1.5 text-[11px] text-zinc-400 flex items-center justify-between px-1">
                    <span>Kompatibilität Vize: {currentViceReport.ratingLabel}</span>
                    <span className="font-mono text-zinc-200">{currentViceReport.totalScore}/100</span>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-300">Geeignetste Kandidaten</div>
              <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded bg-[#0b0d10]">
                {topCaptainCandidates.map((p) => {
                  const rep = captainReports.get(p.id);
                  if (!rep) return null;
                  return (
                    <div key={p.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <div className="truncate">
                        <span className="text-zinc-200 font-medium">{p.firstName} {p.lastName}</span>
                        <span className="text-zinc-500 ml-1">({p.primaryPosition}, {p.age} J.)</span>
                      </div>
                      <span className="font-mono text-zinc-300 shrink-0">{rep.totalScore}/100</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-zinc-800 space-y-2">
              <div className="text-[11px] font-semibold text-zinc-300">Unzufriedene Spieler</div>
              {dr.troublemakerIds.length === 0 ? (
                <div className="text-zinc-500">Alle Spieler ziehen ruhig mit.</div>
              ) : (
                dr.troublemakerIds.map((pid) => {
                  const p = gameState.players[pid];
                  if (!p) return null;
                  return (
                    <div key={pid} className="px-3 py-2 rounded bg-rose-950/30 border border-rose-800/70 flex items-center justify-between">
                      <span className="text-rose-200">{p.firstName} {p.lastName} (Moral {p.morale}%)</span>
                      <button
                        onClick={() => {
                          updateState((prev) => talkToPlayerRole(prev, pid), false);
                          showToast(`Einzelgespräch mit ${p.lastName} geführt.`, 'success');
                        }}
                        className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px] text-zinc-200"
                      >
                        Gespräch
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-400" /> Teamabend (budgetpflichtig)
              </h3>
              <p className="text-zinc-400">
                Stärkt Teamchemie und Moral – Cooldown: alle 4 Spieltage. Kosten gehen direkt aus dem Budget.
                Je nach Kabinen-Disziplin und Spielführer kann der Abend als <strong>Durchbruch</strong>, <strong>neutral</strong> oder mit leichtem <strong>Kater</strong> enden.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    const res = holdTeamDinner(gameState, 'STANDARD');
                    if (res.error) return showToast(res.error, 'error');
                    updateState(() => res.state, false);
                    showToast(
                      `${res.headline ?? 'Teamabend beendet'} (${formatEuro(res.cost ?? 0)})`,
                      res.outcome === 'KATER' ? 'info' : 'success'
                    );
                  }}
                  className="p-3 rounded bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-700 text-left space-y-1"
                >
                  <div className="font-semibold text-zinc-100">Standard-Abend</div>
                  <div className="text-amber-300 font-medium">{formatEuro(dinnerStdCost)}</div>
                  <div className="text-[10px] text-zinc-500">Risiko-Spektrum: Durchbruch / Neutral / Kater</div>
                </button>
                <button
                  onClick={() => {
                    const res = holdTeamDinner(gameState, 'GALA');
                    if (res.error) return showToast(res.error, 'error');
                    updateState(() => res.state, false);
                    showToast(
                      `${res.headline ?? 'Gala-Teamabend beendet'} (${formatEuro(res.cost ?? 0)})`,
                      res.outcome === 'KATER' ? 'info' : 'success'
                    );
                  }}
                  className="p-3 rounded bg-[#0b0d10] hover:bg-zinc-900 border border-zinc-700 text-left space-y-1"
                >
                  <div className="font-semibold text-zinc-100">Große Team-Gala</div>
                  <div className="text-amber-300 font-medium">{formatEuro(dinnerGalaCost)}</div>
                  <div className="text-[10px] text-zinc-500">Höheres Potenzial & höheres Kater-Risiko</div>
                </button>
              </div>
            </div>

            <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-zinc-100">Eingewöhnungsphase & Sprach-Buddies</h3>
              {acclimating.length === 0 ? (
                <div className="text-zinc-500">Alle aktuellen Kader-Spieler sind vollständig integriert.</div>
              ) : (
                acclimating.map((p) => {
                  const buddyOptions = roster.filter((cand) => cand.id !== p.id && (cand.acclimationWeeksRemaining ?? 0) === 0);
                  return (
                    <div key={p.id} className="rounded bg-[#0b0d10] border border-zinc-800 p-2.5 space-y-1.5">
                      <div className="flex justify-between font-medium text-zinc-200">
                        <span>{p.firstName} {p.lastName}</span>
                        <span className="text-sky-400">noch {p.acclimationWeeksRemaining} W.</span>
                      </div>
                      <div className="text-[11px] text-zinc-500">{p.acclimationNote}</div>
                      {p.acclimationFactors && p.acclimationFactors.length > 0 && (
                        <ul className="text-[10px] text-zinc-400 space-y-0.5 pl-3 list-disc">
                          {p.acclimationFactors.map((f, idx) => (
                            <li key={idx}>{f}</li>
                          ))}
                        </ul>
                      )}
                      {!p.languageBuddyAssigned && buddyOptions.length > 0 && (
                        <div className="flex gap-1.5 pt-1">
                          <select
                            value={buddyChoice[p.id] ?? ''}
                            onChange={(e) => setBuddyChoice((prev) => ({ ...prev, [p.id]: e.target.value }))}
                            className="flex-1 px-2 py-1 rounded-sm bg-[#12151a] border border-zinc-700 text-[10px] text-zinc-200"
                          >
                            <option value="">Sprach-Buddy wählen…</option>
                            {buddyOptions.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.firstName} {b.lastName} ({b.nationalityCode})
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => {
                              const bid = buddyChoice[p.id];
                              if (!bid) return;
                              const res = assignLanguageBuddy(gameState, p.id, bid);
                              if (res.error) return showToast(res.error, 'error');
                              updateState(() => res.state, false);
                              showToast(`Sprach-Buddy zugewiesen (-${res.weeksReduced} W.).`, 'success');
                            }}
                            className="px-2 py-1 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white text-[10px]"
                          >
                            Zuweisen
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <section className="xl:col-span-8 bg-[#171a20] border border-[#2b303b] rounded-[2px] overflow-hidden flex flex-col">
            <div className="p-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#2b303b]">
              <div className="text-sm font-semibold text-zinc-100">{club.name}</div>
              <div className="flex flex-wrap gap-1 text-xs">
                {([['overall', 'OVR'], ['position', 'Pos'], ['age', 'Alter'], ['freshness', 'Energie'], ['value', 'Marktwert']] as const).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setSortBy(key)}
                    className={`px-2 py-1 rounded-[2px] border font-medium text-[11px] ${sortBy === key ? 'bg-[#2a313c] text-white border-[#4c5567]' : 'bg-[#111317] text-zinc-400 border-[#2b303b]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {renderGroup('Startelf', 'Auf dem Platz (11)', starters, 'start')}
            {renderGroup('Bank', 'Spieltagsbank (max. 7)', bench, 'bench')}
            {renderGroup('Restlicher Kader', 'Nicht im Spieltagskader', reserve, 'reserve')}
          </section>

          <aside className="xl:col-span-4 space-y-4">
            <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-200">Spielfeld-Aufstellung ({club.tactics.formation})</span>
                <span className="text-zinc-500">
                  {pitchSlotId ? 'Jetzt Bank/Kader-Wechsel wählen' : 'Spieler klicken'}
                </span>
              </div>
              <TacticalPitchMap
                compact
                formation={club.tactics.formation}
                lineupBySlot={club.tactics.lineup}
                players={gameState.players}
                selectedSlotId={pitchSlotId}
                captainId={club.tactics.captainId}
                onSelectSlot={(slotId, p) => {
                  setPitchSlotId(pitchSlotId === slotId ? null : slotId);
                  if (p) setSelectedId(p.id);
                }}
              />
            </div>

          {selected && card && (
            <>
              <div className="bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-4xl font-semibold text-zinc-100 leading-none">{card.overall.label}</div>
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      <PositionPill position={selected.primaryPosition} />
                      {selected.positions.filter((pos) => pos !== selected.primaryPosition).map((pos) => (
                        <PositionPill key={pos} position={pos} size="xs" />
                      ))}
                    </div>
                    <div className="text-xs text-zinc-400 mt-2 flex items-center gap-1.5">
                      <CountryFlag code={selected.nationalityCode} size="sm" />
                      <span>{gameState.countries[selected.nationalityCode]?.name}</span>
                    </div>
                  </div>
                  {potHint && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-800 text-[10px] font-medium text-emerald-300">
                      <Award className="w-3 h-3" /> {potHint}
                    </div>
                  )}
                </div>

                <div className="mt-4 pb-3 border-b border-zinc-800">
                  <h3 className="text-base font-semibold text-zinc-100">{selected.firstName} {selected.lastName}</h3>
                  <p className="text-xs text-zinc-500">
                    {selected.age} J. • Vertrag bis {selected.contractUntil}
                    {selected.loanReturnDate ? ` • Leihe bis ${selected.loanReturnDate}` : ''}
                    {selected.personality ? ` • Typ: ${selected.personality}` : ''}
                  </p>
                  {selected.retiringAtSeasonEnd && (
                    <p className="text-[11px] text-amber-300 mt-0.5">Beendet Karriere zum Saisonende.</p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  {([['PAC', card.pace.label], ['SHO', card.shooting.label], ['PAS', card.passing.label], ['DRI', card.dribbling.label], ['DEF', card.defending.label], ['PHY', card.physical.label]] as const).map(([lbl, val]) => (
                    <div key={lbl} className="bg-[#0b0d10] rounded-sm py-2 border border-zinc-800">
                      <div className="text-base font-semibold text-zinc-100">{val}</div>
                      <div className="text-[10px] text-zinc-500">{lbl}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-zinc-500">Marktwert</span><span className="font-semibold text-zinc-100">{formatEuro(selected.marketValue)}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Jahresgehalt</span><span className="font-semibold text-zinc-100">{formatEuro(selected.salary)}{selected.contractFrozen ? ' (40% aktiv)' : ''}</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Form / Moral / Energie</span><span className="font-semibold text-zinc-100">{selected.form}% / {selected.morale}% / {selected.freshness}%</span></div>
                <div className="flex justify-between"><span className="text-zinc-500">Saison (Sp / T / A)</span><span className="font-semibold text-zinc-100">{selected.seasonStats.appearances} / {selected.seasonStats.goals} / {selected.seasonStats.assists}</span></div>
                {selected.contractUltimatum && (
                  <div className="text-[11px] text-amber-200 bg-amber-950/40 border border-amber-800 p-2 rounded-sm">
                    Vertrags-Ultimatum bis ST {selected.contractUltimatum.deadlineMatchday}: mind. {formatEuro(selected.contractUltimatum.minSalaryDemand)} / Jahr ({selected.contractUltimatum.status})
                  </div>
                )}
                {selected.injuryDaysRemaining > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-rose-200 bg-rose-950/60 border border-rose-800 p-2 rounded-sm">
                      <HeartPulse className="w-4 h-4" /> Verletzt – noch {selected.injuryDaysRemaining} Tage
                    </div>
                    {selected.injuryDaysRemaining >= 28 && !selected.contractFrozen && (
                      <button
                        onClick={() => {
                          const res = freezeLongTermInjuredContract(gameState, selected.id);
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          showToast(`Vertrag eingefroren (Ersparnis ~${formatEuro(res.monthlySavings ?? 0)}/Monat).`, 'info');
                        }}
                        className="w-full py-1.5 rounded-sm border border-sky-800 bg-sky-950/40 hover:bg-sky-950 text-sky-200 text-[11px]"
                      >
                        Vertrag einfrieren (Langzeitverletzt)
                      </button>
                    )}
                    {selected.contractFrozen && (
                      <button
                        onClick={() => {
                          updateState((prev) => unfreezePlayerContract(prev, selected.id), false);
                          showToast('Vertrag wieder aktiviert.', 'info');
                        }}
                        className="w-full py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 text-[11px]"
                      >
                        Vertrag auftauen
                      </button>
                    )}
                  </div>
                )}
                {selected.loanedFromClubId && (selected.loanBuyOption ?? 0) > 0 && (
                  <button
                    onClick={() => {
                      const res = exerciseLoanBuyOption(gameState, selected.id);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`Kaufoption gezogen (${formatEuro(res.fee ?? 0)}).`, 'success');
                    }}
                    className="w-full py-1.5 rounded-sm border border-emerald-800 bg-emerald-950/40 hover:bg-emerald-900 text-emerald-200 text-[11px] font-medium"
                  >
                    Leih-Kaufoption ziehen ({formatEuro(selected.loanBuyOption ?? 0)})
                  </button>
                )}
                {canConvertPlayerToStaff(selected) && (
                  <div className="p-2.5 rounded-sm border border-zinc-800 bg-[#0b0d10] space-y-1.5">
                    <div className="text-[11px] font-semibold text-zinc-200">Karriereende & Staff-Umschulung</div>
                    <div className="flex gap-1.5">
                      <select
                        value={staffTrack}
                        onChange={(e) => setStaffTrack(e.target.value as PlayerStaffTrack)}
                        className="flex-1 px-2 py-1 rounded-sm bg-[#12151a] border border-zinc-700 text-[10px] text-zinc-200"
                      >
                        <option value="CO_TRAINER">Co-Trainer (Trainer)</option>
                        <option value="SCOUT">Scout</option>
                        <option value="JUGENDCOACH">Jugendcoach</option>
                      </select>
                      <button
                        onClick={() => {
                          const res = convertRetiringPlayerToStaff(gameState, selected.id, staffTrack, false);
                          if (res.error) return showToast(res.error, 'error');
                          updateState(() => res.state, false);
                          setSelectedId(null);
                          showToast(`${selected.lastName} umgeschult als ${res.createdStaff?.role}.`, 'success');
                        }}
                        className="px-2.5 py-1 rounded-sm bg-zinc-200 hover:bg-white text-zinc-950 text-[10px] font-semibold"
                      >
                        Umschulen
                      </button>
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1.5 pt-2">
                  <button onClick={() => openPoker(selected)} className="py-2 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white font-medium flex items-center justify-center gap-1">
                    <Shield className="w-3.5 h-3.5" /> Gehalt & Vertrag
                  </button>
                  <button
                    onClick={() => {
                      const res = movePlayerToReserve(gameState, selected.id);
                      if (res.error) return showToast(res.error, 'error');
                      updateState(() => res.state, false);
                      showToast(`${selected.lastName} in die U23 verschoben.`, 'info');
                    }}
                    className="py-2 rounded-sm border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium"
                  >
                    In U23 parken
                  </button>
                </div>
                <button
                  onClick={() => setSeveranceTargetId(selected.id)}
                  className="w-full py-1.5 rounded-sm border border-rose-900/70 bg-rose-950/25 hover:bg-rose-950 text-rose-300 text-[11px] flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Vertrag auflösen (Abfindungs-Rechner)
                </button>
              </div>
            </>
          )}
          </aside>
        </div>
      )}

      {/* Vertrags-Poker Modal mit feiner Gehaltsanpassung & Budget-Impact */}
      {pokerPlayer && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#12151a] border border-zinc-700 rounded max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-zinc-100">
                Gehalt & Vertrag: {pokerPlayer.firstName} {pokerPlayer.lastName}
              </h3>
              <button onClick={() => setPokerPlayerId(null)} className="text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="text-zinc-400">Jahresgehalt (€)</label>
                  <span className="text-zinc-200 font-semibold">{formatEuro(extSalary)}</span>
                </div>
                <input
                  type="range"
                  min={Math.max(10000, Math.round(pokerPlayer.salary * 0.6))}
                  max={Math.round(pokerPlayer.salary * 2.2)}
                  step={500}
                  value={extSalary}
                  onChange={(e) => setExtSalary(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {[-5000, -1000, -500, 500, 1000, 5000].map((delta) => (
                    <button
                      key={delta}
                      onClick={() => setExtSalary((v) => Math.max(10000, v + delta))}
                      className="px-2 py-0.5 rounded bg-[#0b0d10] border border-zinc-800 hover:bg-zinc-800 text-[10px] text-zinc-300"
                    >
                      {delta > 0 ? `+${delta}` : delta} €
                    </button>
                  ))}
                </div>
                {pokerBudgetPreview && (
                  <div className="mt-1.5 text-[11px] bg-[#0b0d10] border border-zinc-800 rounded p-2 text-zinc-400 space-y-0.5">
                    <div>
                      Budget-Impact: Gehaltssumme neu{' '}
                      <strong className={pokerBudgetPreview.overWageBudget ? 'text-rose-400' : 'text-emerald-400'}>
                        {formatEuro(pokerBudgetPreview.newEffectiveWageBill)}
                      </strong>{' '}
                      / {formatEuro(pokerBudgetPreview.salaryBudgetYearly)} (
                      {pokerBudgetPreview.yearlySalaryDelta >= 0 ? '+' : ''}
                      {formatEuro(pokerBudgetPreview.yearlySalaryDelta)} / Jahr)
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      Gesch. Prämien: {formatEuro(pokerBudgetPreview.estimatedYearlyBonuses)} / Jahr • Sofortkosten:{' '}
                      <span className={pokerBudgetPreview.overTransferBudget ? 'text-rose-400' : 'text-zinc-300'}>
                        {formatEuro(pokerBudgetPreview.immediateCashCost)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">Laufzeit (Jahre)</label>
                  <input type="number" min={1} max={5} value={extYears} onChange={(e) => setExtYears(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Handgeld (€)</label>
                  <input type="number" step={500} value={extSignBonus} onChange={(e) => setExtSignBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Berater-Gebühr (€)</label>
                  <input type="number" step={500} value={extAgentFee} onChange={(e) => setExtAgentFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Einsatzprämie (€)</label>
                  <input type="number" step={100} value={extAppBonus} onChange={(e) => setExtAppBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Torprämie (€)</label>
                  <input type="number" step={100} value={extGoalBonus} onChange={(e) => setExtGoalBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Zu-Null-Prämie (€)</label>
                  <input type="number" step={100} value={extCleanSheetBonus} onChange={(e) => setExtCleanSheetBonus(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Ausstiegsklausel (€)</label>
                  <input type="number" step={5000} value={extClause} onChange={(e) => setExtClause(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Abstiegsklausel</label>
                  <select value={extRelegationClause} onChange={(e) => setExtRelegationClause(e.target.value as RelegationClauseType)} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                    <option value="KEINE">Keine</option>
                    <option value="GEHALTSREDUKTION_25">Gehalt -25%</option>
                    <option value="FIXE_AUSSTIEGSKLAUSEL">Fixe Ablöse</option>
                    <option value="FREIGABE_ABLOESEFREI">Ablösefrei bei Abstieg</option>
                  </select>
                </div>
                {extRelegationClause === 'FIXE_AUSSTIEGSKLAUSEL' && (
                  <div className="col-span-2">
                    <label className="block text-zinc-400 mb-1">Abstiegs-Ausstiegsklausel (€)</label>
                    <input type="number" step={5000} value={extRelegationFee} onChange={(e) => setExtRelegationFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100" />
                  </div>
                )}
                <div className="col-span-2">
                  <label className="block text-zinc-400 mb-1">Rolle</label>
                  <select value={extRole} onChange={(e) => setExtRole(e.target.value as PlayingTimePromise)} className="w-full px-2.5 py-1.5 rounded bg-[#0b0d10] border border-zinc-700 text-zinc-100">
                    <option value="Schlüsselspieler">Schlüsselspieler</option>
                    <option value="Stammspieler">Stammspieler</option>
                    <option value="Rotationsspieler">Rotationsspieler</option>
                    <option value="Ergänzungsspieler">Ergänzungsspieler</option>
                  </select>
                </div>
                <label className="col-span-2 flex items-center gap-2 text-zinc-300">
                  <input type="checkbox" checked={extStarter} onChange={(e) => setExtStarter(e.target.checked)} />
                  Stammplatz-Garantie gewähren
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPokerPlayerId(null)} className="px-3 py-1.5 rounded border border-zinc-700 text-xs text-zinc-300">Abbrechen</button>
              <button onClick={submitPoker} className="px-4 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white">Angebot vorlegen</button>
            </div>
          </div>
        </div>
      )}

      <SubstitutionCompareModal
        open={Boolean(pendingSwap)}
        outPlayer={pendingSwap ? gameState.players[pendingSwap.outPlayerId] ?? null : null}
        inPlayer={pendingSwap ? gameState.players[pendingSwap.inPlayerId] ?? null : null}
        targetPosition={pendingSwap?.targetPosition ?? 'ZM'}
        title="Startelf-Wechsel bestätigen & vergleichen"
        confirmLabel="Auswechslung bestätigen"
        onCancel={() => setPendingSwap(null)}
        onConfirm={() => {
          if (pendingSwap) {
            commitStartelfSwap(pendingSwap.inPlayerId, pendingSwap.replaceSlot);
            setPitchSlotId(null);
            showToast('Aufstellung aktualisiert.', 'info');
          }
          setPendingSwap(null);
        }}
      />
      <SeveranceCalculatorModal
        breakdown={severanceTargetId ? calculateDetailedPlayerSeverance(gameState, severanceTargetId) : null}
        onCancel={() => setSeveranceTargetId(null)}
        onConfirm={() => {
          if (!severanceTargetId) return;
          const res = terminatePlayerWithSeverance(gameState, severanceTargetId);
          if (res.error) {
            showToast(res.error, 'error');
            return;
          }
          updateState(() => res.state, false);
          setSelectedId(null);
          setSeveranceTargetId(null);
          showToast(
            `Vertrag aufgelöst (${formatEuro(res.severance ?? calculatePlayerSeverance(selected!, gameState.seasonStartYear))} Abfindung).`,
            'info'
          );
        }}
      />
    </div>
  );
};

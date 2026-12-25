import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type {
  ClubPhilosophy,
  DefensiveLine,
  FormationName,
  PassingRisk,
  PressingIntensity,
  TacklingIntensity,
  TacticalStyle,
  TempoSetting,
} from '../types';
import { useGame } from '../store/gameStore';
import {
  ALL_FORMATIONS,
  ALL_TACTICAL_STYLES,
  autoPickLineup,
  calculateTeamMatchRatings,
  FORMATIONS,
  getFormationFamiliarity,
  getTacticsImpactSummary,
} from '../engine';
import { PositionPill } from '../components/Shared';
import { SubstitutionCompareModal } from '../components/SubstitutionCompareModal';
import { TacticalPitchMap } from '../components/TacticalPitchMap';
import type { PlayerPosition } from '../types';

const PRESSING_OPTS: readonly PressingIntensity[] = ['Niedrig', 'Normal', 'Hoch', 'Extrem'];
const TEMPO_OPTS: readonly TempoSetting[] = ['Geduldig', 'Normal', 'Schnell'];
const PASS_OPTS: readonly PassingRisk[] = ['Sicher', 'Ausgewogen', 'Direkt'];
const LINE_OPTS: readonly DefensiveLine[] = ['Tief', 'Normal', 'Hoch'];
const TACKLE_OPTS: readonly TacklingIntensity[] = ['Vorsichtig', 'Normal', 'Hart'];
const DNA_OPTS: readonly ClubPhilosophy[] = [
  'Keine Vorgabe',
  'Gegenpressing',
  'Ballbesitz',
  'Konter',
  'Jugendforderung',
  'Defensivkultur',
];

export const TacticsPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [pendingSub, setPendingSub] = useState<{
    slotId: string;
    outId: string;
    inId: string;
    targetPos: PlayerPosition;
  } | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const currentFormation: FormationName = FORMATIONS[club.tactics.formation]
    ? club.tactics.formation
    : '4-4-2';
  const slots = FORMATIONS[currentFormation];
  const ratings = calculateTeamMatchRatings(club, gameState.players, gameState.staff);
  const impact = getTacticsImpactSummary(club.tactics, club.philosophy);

  const reserveSet = new Set(gameState.reserveTeam?.playerIds ?? []);
  const starterIds = new Set(Object.values(club.tactics.lineup).filter(Boolean));
  const benchIds = new Set(club.tactics.bench);

  const benchPlayers = club.tactics.bench
    .map((id) => gameState.players[id])
    .filter((p) => p && !starterIds.has(p.id) && !reserveSet.has(p.id));
  const reservePlayers = club.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && !starterIds.has(p.id) && !benchIds.has(p.id) && !reserveSet.has(p.id))
    .sort((a, b) => b.attributes.overall - a.attributes.overall);

  const updateTacticField = <K extends keyof typeof club.tactics>(
    field: K,
    value: (typeof club.tactics)[K]
  ) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, [field]: value } },
        },
      };
    });
  };

  const changeFormation = (formation: FormationName) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const eligible = {
        ...c,
        rosterIds: c.rosterIds.filter((id) => !(prev.reserveTeam?.playerIds ?? []).includes(id)),
      };
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: autoPickLineup(eligible, prev.players, formation) },
        },
      };
    });
    setActiveSlotId(null);
    showToast(`Formation auf ${formation} umgestellt.`, 'info');
  };

  const changePhilosophy = (philosophy: ClubPhilosophy) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: { ...prev.clubs, [club.id]: { ...c, philosophy } },
      };
    });
  };

  const commitAssignPlayerToSlot = (slotId: string, playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      const prevPlayer = nextLineup[slotId];
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) nextLineup[k] = prevPlayer ?? null;
      }
      nextLineup[slotId] = playerId;
      const used = new Set(Object.values(nextLineup).filter(Boolean));
      const nextBench = c.tactics.bench.filter((id) => !used.has(id));
      if (prevPlayer && !used.has(prevPlayer) && nextBench.length < 7) {
        nextBench.unshift(prevPlayer);
      }
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } },
        },
      };
    });
    setActiveSlotId(null);
  };

  const assignPlayerToSlot = (playerId: string) => {
    if (!activeSlotId) return;
    const prevPlayerId = club.tactics.lineup[activeSlotId];
    if (prevPlayerId && prevPlayerId !== playerId) {
      const slot = slots.find((s) => s.slotId === activeSlotId);
      setPendingSub({
        slotId: activeSlotId,
        outId: prevPlayerId,
        inId: playerId,
        targetPos: slot?.requiredPosition ?? 'ZM',
      });
      return;
    }
    commitAssignPlayerToSlot(activeSlotId, playerId);
  };

  const toggleBenchPlayer = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      if (c.tactics.bench.includes(playerId)) {
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [club.id]: {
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
          [club.id]: { ...c, tactics: { ...c.tactics, bench: [...c.tactics.bench, playerId] } },
        },
      };
    });
  };

  const autoFill = () => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const eligible = {
        ...c,
        rosterIds: c.rosterIds.filter((id) => !(prev.reserveTeam?.playerIds ?? []).includes(id)),
      };
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: autoPickLineup(eligible, prev.players, currentFormation) },
        },
      };
    });
    showToast('Beste Elf und Bank automatisch aufgestellt.', 'success');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Main Tactics Controls */}
      <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Formation</label>
              <select
                value={currentFormation}
                onChange={(e) => changeFormation(e.target.value as FormationName)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs font-semibold text-zinc-100"
              >
                {ALL_FORMATIONS.map((f) => (
                  <option key={f} value={f}>
                    {f} ({getFormationFamiliarity(club, f)}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Spielstil</label>
              <select
                value={club.tactics.style}
                onChange={(e) => updateTacticField('style', e.target.value as TacticalStyle)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs font-semibold text-zinc-100"
              >
                {ALL_TACTICAL_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Pressing</label>
              <select
                value={club.tactics.pressing ?? 'Normal'}
                onChange={(e) => updateTacticField('pressing', e.target.value as PressingIntensity)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                {PRESSING_OPTS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Tempo</label>
              <select
                value={club.tactics.tempo ?? 'Normal'}
                onChange={(e) => updateTacticField('tempo', e.target.value as TempoSetting)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                {TEMPO_OPTS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Passrisiko</label>
              <select
                value={club.tactics.passingRisk ?? 'Ausgewogen'}
                onChange={(e) => updateTacticField('passingRisk', e.target.value as PassingRisk)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                {PASS_OPTS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Abwehrlinie</label>
              <select
                value={club.tactics.defensiveLine ?? 'Normal'}
                onChange={(e) => updateTacticField('defensiveLine', e.target.value as DefensiveLine)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                {LINE_OPTS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Zweikampf</label>
              <select
                value={club.tactics.tackling ?? 'Normal'}
                onChange={(e) => updateTacticField('tackling', e.target.value as TacklingIntensity)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                {TACKLE_OPTS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-500 uppercase mb-1">Taktik-DNA</label>
              <select
                value={club.philosophy ?? 'Keine Vorgabe'}
                onChange={(e) => changePhilosophy(e.target.value as ClubPhilosophy)}
                className="px-2.5 py-1.5 rounded-sm bg-[#0b0d10] border border-zinc-700 text-xs text-zinc-100"
              >
                {DNA_OPTS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={autoFill}
            className="px-3.5 py-1.5 rounded-sm bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Beste Elf
          </button>
        </div>

        {/* Impact Summary + Ratings */}
        <div className="pt-3 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <div className="text-xs text-zinc-300">{impact.summary}</div>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              {impact.chips.map((ch) => (
                <span
                  key={ch.label}
                  className={`px-2 py-0.5 rounded border font-medium ${
                    ch.tone === 'positive'
                      ? 'bg-emerald-950/60 border-emerald-800 text-emerald-300'
                      : ch.tone === 'warning'
                        ? 'bg-amber-950/60 border-amber-800 text-amber-300'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                  }`}
                >
                  {ch.label}
                </span>
              ))}
              <span className="px-2 py-0.5 rounded-sm border border-zinc-800 bg-[#0b0d10] text-zinc-300">
                Eingespieltheit ({currentFormation}): {getFormationFamiliarity(club, currentFormation)}%
              </span>
              <span className="px-2 py-0.5 rounded-sm border border-zinc-800 bg-[#0b0d10] text-zinc-400">
                Energie ×{impact.energyDrainMult} • Karten ×{impact.cardRiskMult}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs shrink-0">
            <div className="text-center">
              <div className="text-zinc-500">ANG</div>
              <div className="font-semibold text-zinc-100 text-sm">{ratings.attack}</div>
            </div>
            <div className="text-center">
              <div className="text-zinc-500">MIT</div>
              <div className="font-semibold text-zinc-100 text-sm">{ratings.midfield}</div>
            </div>
            <div className="text-center">
              <div className="text-zinc-500">ABW</div>
              <div className="font-semibold text-zinc-100 text-sm">{ratings.defense}</div>
            </div>
            <div className="text-center">
              <div className="text-zinc-500">TOR</div>
              <div className="font-semibold text-zinc-100 text-sm">{ratings.goalkeeper}</div>
            </div>
            <div className="text-center border-l border-zinc-800 pl-4">
              <div className="text-zinc-500">GES</div>
              <div className="font-semibold text-emerald-400 text-base">{ratings.overall}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Pitch + Bench/Reserve */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7">
          <TacticalPitchMap
            formation={currentFormation}
            lineupBySlot={club.tactics.lineup}
            players={gameState.players}
            selectedSlotId={activeSlotId}
            captainId={club.tactics.captainId}
            onSelectSlot={(slotId) => setActiveSlotId(activeSlotId === slotId ? null : slotId)}
          />
        </section>

        <section className="lg:col-span-5 bg-[#171a20] border border-[#2b303b] rounded-[2px] p-4 flex flex-col gap-4 max-h-[580px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                {activeSlotId
                  ? `Position ${slots.find((s) => s.slotId === activeSlotId)?.label} besetzen`
                  : 'Bank & Restlicher Kader'}
              </h3>
              <p className="text-[11px] text-zinc-500">
                {activeSlotId
                  ? 'Spieler anklicken, um ihn in die Startelf zu setzen.'
                  : 'Kreis links anklicken zum Wechseln. Bank fasst max. 7 Spieler.'}
              </p>
            </div>
            {activeSlotId && (
              <button
                onClick={() => setActiveSlotId(null)}
                className="text-xs text-zinc-300 hover:text-white font-medium"
              >
                Fertig
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-300 flex justify-between">
              <span>Bank</span>
              <span className="text-zinc-500">{benchPlayers.length} / 7</span>
            </div>
            {benchPlayers.map((p) => (
              <div
                key={p.id}
                onClick={() => activeSlotId && assignPlayerToSlot(p.id)}
                className={`px-3 py-2 rounded-sm border flex items-center justify-between text-xs ${
                  activeSlotId
                    ? 'bg-emerald-950/30 border-emerald-800 hover:border-emerald-500 cursor-pointer'
                    : 'bg-[#0b0d10] border-zinc-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <span className="font-medium text-zinc-100 truncate">
                    {p.firstName} {p.lastName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={p.freshness < 55 ? 'text-rose-400' : 'text-zinc-500'}>
                    {p.freshness}%
                  </span>
                  <span className="font-semibold text-zinc-100 w-5 text-right">
                    {p.attributes.overall}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBenchPlayer(p.id);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-100"
                  >
                    Kader
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-300 flex justify-between">
              <span>Restlicher Kader</span>
              <span className="text-zinc-500">{reservePlayers.length}</span>
            </div>
            {reservePlayers.map((p) => (
              <div
                key={p.id}
                onClick={() => activeSlotId && assignPlayerToSlot(p.id)}
                className={`px-3 py-2 rounded-sm border flex items-center justify-between text-xs ${
                  activeSlotId
                    ? 'bg-[#0b0d10] border-zinc-700 hover:border-emerald-500 cursor-pointer'
                    : 'bg-[#0b0d10] border-zinc-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <span className="font-medium text-zinc-300 truncate">
                    {p.firstName} {p.lastName}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span className={p.freshness < 55 ? 'text-rose-400' : 'text-zinc-500'}>
                    {p.freshness}%
                  </span>
                  <span className="font-semibold text-zinc-100 w-5 text-right">
                    {p.attributes.overall}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBenchPlayer(p.id);
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-emerald-700 hover:border-emerald-600"
                  >
                    + Bank
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <SubstitutionCompareModal
        open={Boolean(pendingSub)}
        outPlayer={pendingSub ? gameState.players[pendingSub.outId] : null}
        inPlayer={pendingSub ? gameState.players[pendingSub.inId] : null}
        targetPosition={pendingSub?.targetPos ?? 'ZM'}
        title="Positionswechsel bestätigen & vergleichen"
        confirmLabel="Auswechslung bestätigen"
        onConfirm={() => {
          if (pendingSub) commitAssignPlayerToSlot(pendingSub.slotId, pendingSub.inId);
          setPendingSub(null);
        }}
        onCancel={() => setPendingSub(null)}
      />
    </div>
  );
};

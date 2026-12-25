import React from 'react';
import type { FormationName, Player } from '../types';
import { FORMATIONS } from '../engine';

export interface TacticalPitchMapProps {
  formation: FormationName;
  lineupBySlot: Record<string, string | null | undefined>;
  players: Record<string, Player>;
  selectedSlotId?: string | null;
  selectedPlayerId?: string | null;
  captainId?: string | null;
  onSelectSlot?: (slotId: string, player: Player | null) => void;
  redCardedIds?: Set<string>;
  compact?: boolean;
  className?: string;
}

/**
 * Nüchterne, flache Desktop-Spielfeld-Karte (wiederverwendbar in Taktik, Kader & Spieltag/Live-Ticker).
 * Stürmer (y: 25..26) sitzen sauber vor dem oberen Strafraum (h: 16%).
 */
export const TacticalPitchMap: React.FC<TacticalPitchMapProps> = ({
  formation,
  lineupBySlot,
  players,
  selectedSlotId = null,
  selectedPlayerId = null,
  captainId = null,
  onSelectSlot,
  redCardedIds,
  compact = false,
  className = '',
}) => {
  const safeFormation: FormationName = FORMATIONS[formation] ? formation : '4-4-2';
  const slots = FORMATIONS[safeFormation];

  return (
    <div
      className={`relative w-full select-none overflow-hidden rounded-[2px] border border-[#2b352e] bg-[#141c17] ${
        compact ? 'aspect-[4/4.35]' : 'aspect-[4/4.2]'
      } ${className}`}
    >
      {/* Dezente Spielfeld-Linien (flach, ohne Glow) */}
      <div className="pointer-events-none absolute inset-[3.5%] border border-[#3a4a3f]" />
      {/* Mittellinie & Mittelkreis */}
      <div className="pointer-events-none absolute left-[3.5%] right-[3.5%] top-1/2 h-px bg-[#3a4a3f]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[22%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#3a4a3f]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4c6153]" />
      {/* Oberer Strafraum (Gegner, h=16% -> ST bei y=25..26 steht klar davor) */}
      <div className="pointer-events-none absolute left-1/2 top-[3.5%] h-[16%] w-[48%] -translate-x-1/2 border border-t-0 border-[#3a4a3f]" />
      <div className="pointer-events-none absolute left-1/2 top-[3.5%] h-[6.5%] w-[22%] -translate-x-1/2 border border-t-0 border-[#3a4a3f]" />
      {/* Unterer Strafraum (eigenes Tor) */}
      <div className="pointer-events-none absolute bottom-[3.5%] left-1/2 h-[16%] w-[48%] -translate-x-1/2 border border-b-0 border-[#3a4a3f]" />
      <div className="pointer-events-none absolute bottom-[3.5%] left-1/2 h-[6.5%] w-[22%] -translate-x-1/2 border border-b-0 border-[#3a4a3f]" />

      {/* Formations-Kennung dezent oben links */}
      <div className="pointer-events-none absolute left-[5%] top-[5%] border border-[#2b352e] bg-[#111317]/90 px-1.5 py-0.5 font-mono text-[10px] text-[#9aa59d]">
        {safeFormation}
      </div>

      {/* Spieler-Karten */}
      {slots.map((slot) => {
        const pid = lineupBySlot[slot.slotId] ?? null;
        const player = pid ? players[pid] ?? null : null;
        const isSelected = Boolean(
          (selectedSlotId && selectedSlotId === slot.slotId) ||
            (selectedPlayerId && pid && selectedPlayerId === pid)
        );
        const isRedCarded = Boolean(pid && redCardedIds?.has(pid));
        const isCaptain = Boolean(pid && captainId === pid);
        const energy = player ? Math.max(0, Math.min(100, player.freshness)) : 0;
        const energyColor =
          energy < 45 ? 'bg-[#a04c4c]' : energy < 65 ? 'bg-[#a48a46]' : 'bg-[#4f8665]';

        return (
          <button
            key={slot.slotId}
            type="button"
            onClick={() => onSelectSlot?.(slot.slotId, player)}
            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center focus:outline-none ${
              isSelected ? 'z-20' : 'z-10'
            } ${onSelectSlot ? 'cursor-pointer' : 'cursor-default'}`}
          >
            <div
              className={`min-w-[66px] max-w-[92px] border px-1.5 py-1 text-left transition-colors rounded-[2px] ${
                isSelected
                  ? 'border-[#d3d8e2] bg-[#2a313c] text-white'
                  : isRedCarded
                    ? 'border-[#7a3a3a] bg-[#251818] text-[#d9b3b3]'
                    : player
                      ? 'border-[#3d4452] bg-[#171a20]/95 text-[#e6e9ef] hover:border-[#687387]'
                      : 'border-dashed border-[#4f596b] bg-[#111317]/90 text-[#8a93a6]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 font-mono text-[9px] leading-none">
                <span className={isSelected ? 'text-[#e6e9ef]' : 'text-[#8ea396]'}>
                  {slot.label}
                  {isCaptain ? ' (K)' : ''}
                </span>
                <span className="font-semibold text-[#e6e9ef]">
                  {isRedCarded ? 'ROT' : player ? player.attributes.overall : '--'}
                </span>
              </div>
              <div className="mt-0.5 truncate text-[10px] font-medium leading-tight">
                {player ? player.lastName : 'Unbesetzt'}
              </div>
              {player && !isRedCarded && (
                <div className="mt-1 h-[3px] w-full bg-[#242832]">
                  <div className={`h-full ${energyColor}`} style={{ width: `${energy}%` }} />
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};

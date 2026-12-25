import React from 'react';
import type { Player, PlayerPosition } from '../types';
import { buildBenchSubstitutionMatrix, comparePlayersForPosition } from '../engine';
import { PositionPill } from './Shared';

interface SubstitutionCompareModalProps {
  open: boolean;
  outPlayer: Player | null;
  inPlayer: Player | null;
  targetPosition: PlayerPosition;
  benchCandidates?: Player[];
  onSelectInPlayer?: (playerId: string) => void;
  title?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const BidirectionalDeltaBar: React.FC<{ delta: number; maxScale?: number }> = ({
  delta,
  maxScale = 25,
}) => {
  const halfPct = Math.min(50, Math.round((Math.abs(delta) / maxScale) * 50));
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 bg-zinc-950 border border-zinc-800 relative overflow-hidden">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-zinc-600" />
        {delta < 0 && (
          <div
            className="absolute top-0 bottom-0"
            style={{ right: '50%', width: `${halfPct}%`, backgroundColor: '#dc2626' }}
          />
        )}
        {delta > 0 && (
          <div
            className="absolute top-0 bottom-0"
            style={{ left: '50%', width: `${halfPct}%`, backgroundColor: '#16a34a' }}
          />
        )}
      </div>
      <span
        className={`w-8 text-right font-mono text-[11px] font-semibold shrink-0 ${
          delta > 0 ? 'text-emerald-400' : delta < 0 ? 'text-rose-400' : 'text-zinc-500'
        }`}
      >
        {delta > 0 ? `+${delta}` : delta}
      </span>
    </div>
  );
};

export const SubstitutionCompareModal: React.FC<SubstitutionCompareModalProps> = ({
  open,
  outPlayer,
  inPlayer,
  targetPosition,
  benchCandidates,
  onSelectInPlayer,
  title = 'Auswechslung — Split-Sheet Vergleich',
  confirmLabel = 'Auswechslung bestätigen',
  onConfirm,
  onCancel,
}) => {
  if (!open || !outPlayer || !inPlayer) return null;

  const cmp = comparePlayersForPosition(outPlayer, inPlayer, targetPosition);
  const matrix =
    benchCandidates && benchCandidates.length > 0 && onSelectInPlayer
      ? buildBenchSubstitutionMatrix(outPlayer, benchCandidates, targetPosition)
      : [];

  const verdictCls =
    cmp.verdictTone === 'positive'
      ? 'border-emerald-800 bg-emerald-950/30 text-emerald-200'
      : cmp.verdictTone === 'negative'
        ? 'border-rose-800 bg-rose-950/30 text-rose-200'
        : 'border-zinc-700 bg-[#0b0d10] text-zinc-200';

  const compareMetrics: Array<{
    key: string;
    label: string;
    sublabel?: string;
    outVal: string;
    inVal: string;
    delta: number;
    maxScale: number;
    highlight?: boolean;
  }> = [
    ...cmp.rows.map((r) => ({
      key: r.key,
      label: r.label,
      sublabel: `${r.weightPercent}%`,
      outVal: String(r.outVal),
      inVal: String(r.inVal),
      delta: r.delta,
      maxScale: 25,
      highlight: r.isKeyStat,
    })),
    {
      key: 'energy',
      label: 'Energie',
      outVal: `${cmp.energyOut}%`,
      inVal: `${cmp.energyIn}%`,
      delta: cmp.energyDelta,
      maxScale: 50,
    },
    {
      key: 'form',
      label: 'Form',
      outVal: `${cmp.formOut}%`,
      inVal: `${cmp.formIn}%`,
      delta: cmp.formDelta,
      maxScale: 30,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-[#171a20] border border-[#3d4452] rounded-[2px] max-w-4xl w-full p-5 space-y-4 text-xs">
        {/* Kopfzeile */}
        <div className="flex items-center justify-between border-b border-[#2b303b] pb-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
            <p className="text-[11px] text-zinc-500">
              Links Raus • Mitte Deltabalken (Rot / Grün) • Rechts Rein — Zielposition{' '}
              <strong className="text-zinc-200">{targetPosition}</strong>
            </p>
          </div>
          <PositionPill position={targetPosition} />
        </div>

        {/* 3-Spalten-Split-Sheet */}
        <div className="grid grid-cols-1 md:grid-cols-12 border border-[#2b303b] rounded-[2px] overflow-hidden">
          {/* Kopfzeile: Links Raus | Mitte Vergleich | Rechts Rein */}
          <div className="md:col-span-4 bg-[#111317] p-3.5 border-b md:border-r border-[#2b303b] space-y-1">
            <div className="text-[10px] uppercase tracking-wider text-rose-400 font-semibold">
              Raus
            </div>
            <div className="text-sm font-semibold text-zinc-100 truncate">
              {outPlayer.firstName} {outPlayer.lastName}
            </div>
            <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-1.5">
              <PositionPill position={outPlayer.primaryPosition} size="xs" />
              <span className="font-mono">OVR {outPlayer.attributes.overall}</span>
              <span>•</span>
              <span>{cmp.outFitLabel}</span>
            </div>
            <div className="pt-1 text-[10px] font-mono text-zinc-500">
              Positionswert {cmp.outWeightedScore.toFixed(1)} • Einsatzwert {cmp.outEffectiveScore.toFixed(1)}
            </div>
          </div>

          <div className="md:col-span-4 bg-[#0b0d10] p-3.5 border-b md:border-r border-zinc-800 flex flex-col items-center justify-center text-center gap-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
              Delta-Vergleich ({targetPosition})
            </div>
            <div className="text-sm font-mono font-semibold text-zinc-100">
              Pos{' '}
              <span className={cmp.weightedDelta > 0 ? 'text-emerald-400' : cmp.weightedDelta < 0 ? 'text-rose-400' : 'text-zinc-400'}>
                {cmp.weightedDelta > 0 ? `+${cmp.weightedDelta.toFixed(1)}` : cmp.weightedDelta.toFixed(1)}
              </span>
              <span className="text-zinc-600 mx-1.5">|</span>
              Eff{' '}
              <span className={cmp.effectiveDelta > 0 ? 'text-emerald-400' : cmp.effectiveDelta < 0 ? 'text-rose-400' : 'text-zinc-400'}>
                {cmp.effectiveDelta > 0 ? `+${cmp.effectiveDelta.toFixed(1)}` : cmp.effectiveDelta.toFixed(1)}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-zinc-500 font-mono">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 inline-block" style={{ backgroundColor: '#dc2626' }} /> schlechter
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 inline-block" style={{ backgroundColor: '#16a34a' }} /> besser
              </span>
            </div>
          </div>

          <div className="md:col-span-4 bg-[#0b0d10] p-3.5 border-b border-zinc-800 space-y-1 text-right">
            <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
              Rein
            </div>
            <div className="text-sm font-semibold text-zinc-100 truncate">
              {inPlayer.firstName} {inPlayer.lastName}
            </div>
            <div className="text-[11px] text-zinc-400 flex flex-wrap items-center justify-end gap-1.5">
              <span>{cmp.inFitLabel}</span>
              <span>•</span>
              <span className="font-mono">OVR {inPlayer.attributes.overall}</span>
              <PositionPill position={inPlayer.primaryPosition} size="xs" />
            </div>
            <div className="pt-1 text-[10px] font-mono text-zinc-500">
              Positionswert {cmp.inWeightedScore.toFixed(1)} • Einsatzwert {cmp.inEffectiveScore.toFixed(1)}
            </div>
          </div>

          {/* Vergleichs-Zeilen im Split-Sheet */}
          <div className="md:col-span-12 divide-y divide-zinc-800/80">
            {compareMetrics.map((m) => (
              <div
                key={m.key}
                className={`grid grid-cols-12 items-center ${
                  m.highlight ? 'bg-zinc-900/50' : 'bg-[#12151a]'
                }`}
              >
                <div className="col-span-3 md:col-span-4 px-3.5 py-2 border-r border-zinc-800/80 font-mono text-zinc-300 flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 hidden sm:inline">
                    {m.highlight ? 'Schlüsselwert' : ''}
                  </span>
                  <span className="font-semibold text-zinc-200">{m.outVal}</span>
                </div>
                <div className="col-span-6 md:col-span-4 px-3 py-2 border-r border-zinc-800/80 space-y-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className={m.highlight ? 'font-semibold text-zinc-100' : 'text-zinc-400'}>
                      {m.label}
                    </span>
                    {m.sublabel && <span className="font-mono text-zinc-500">{m.sublabel}</span>}
                  </div>
                  <BidirectionalDeltaBar delta={m.delta} maxScale={m.maxScale} />
                </div>
                <div className="col-span-3 md:col-span-4 px-3.5 py-2 font-mono text-zinc-100 font-semibold flex items-center justify-between">
                  <span>{m.inVal}</span>
                  <span className="text-[10px] text-zinc-500 hidden sm:inline">
                    {m.delta > 0 ? 'Vorteil' : m.delta < 0 ? 'Nachteil' : 'Gleich'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Positionsgewichtete Wechsel-Matrix (alternative Bankspieler) */}
        {matrix.length > 1 && onSelectInPlayer && (
          <div className="border border-zinc-800 rounded bg-[#0b0d10] p-2.5 space-y-1.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">
              Positionsgewichtete Wechsel-Matrix ({targetPosition}) — Alternative wählen
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-28 overflow-y-auto">
              {matrix.map((entry) => {
                const isSelected = entry.player.id === inPlayer.id;
                const d = entry.comparison.effectiveDelta;
                return (
                  <button
                    key={entry.player.id}
                    type="button"
                    onClick={() => onSelectInPlayer(entry.player.id)}
                    className={`px-2 py-1.5 rounded-sm border text-left flex items-center justify-between gap-2 text-[11px] ${
                      isSelected
                        ? 'border-zinc-400 bg-zinc-800 text-zinc-100'
                        : 'border-zinc-800 bg-[#12151a] text-zinc-300 hover:bg-zinc-900'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-[10px] text-zinc-500">#{entry.rank}</span>
                      <PositionPill position={entry.player.primaryPosition} size="xs" />
                      <span className="truncate">{entry.player.lastName}</span>
                    </div>
                    <span
                      className={`font-mono text-[10px] shrink-0 ${
                        d > 0 ? 'text-emerald-400' : d < 0 ? 'text-rose-400' : 'text-zinc-400'
                      }`}
                    >
                      {d > 0 ? `+${d.toFixed(1)}` : d.toFixed(1)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Fazit + Aktionen */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className={`flex-1 min-w-[240px] border rounded px-3 py-2 text-xs font-medium ${verdictCls}`}>
            Fazit: {cmp.verdictText}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onCancel}
              className="px-4 py-2 rounded border border-zinc-700 bg-[#0b0d10] hover:bg-zinc-800 text-zinc-200 font-medium"
            >
              Abbrechen
            </button>
            <button
              onClick={onConfirm}
              className="px-4 py-2 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold"
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

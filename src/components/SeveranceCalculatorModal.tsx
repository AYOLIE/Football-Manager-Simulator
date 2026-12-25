import React from 'react';
import { AlertTriangle, Calculator, X } from 'lucide-react';
import type { SeveranceBreakdown } from '../types';
import { formatEuro } from './Shared';

interface SeveranceCalculatorModalProps {
  breakdown: SeveranceBreakdown | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const SeveranceCalculatorModal: React.FC<SeveranceCalculatorModalProps> = ({
  breakdown,
  onCancel,
  onConfirm,
}) => {
  if (!breakdown) return null;

  return (
    <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
      <div className="bg-[#12151a] border border-zinc-700 rounded max-w-md w-full p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-100">Abfindungs-Rechner</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-zinc-400 hover:text-zinc-100"
            aria-label="Schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-[#0b0d10] border border-zinc-800 rounded-sm p-3 space-y-0.5">
          <div className="text-sm font-semibold text-zinc-100">{breakdown.name}</div>
          <div className="text-[11px] text-zinc-400">
            {breakdown.roleLabel} • {breakdown.remainingYears} Jahr(e) Restlaufzeit • {formatEuro(breakdown.annualSalary)} / Jahr
          </div>
        </div>

        <div className="space-y-1.5 bg-[#0b0d10] border border-zinc-800 rounded-sm p-3">
          <div className="flex justify-between text-zinc-400">
            <span>Basis-Abfindung ({Math.round(breakdown.baseFactor * 100)}%)</span>
            <span className="font-mono text-zinc-200">{formatEuro(breakdown.baseSeverance)}</span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>Klausel-/Status-Faktor ({breakdown.clauseAdjustmentFactor >= 0 ? '+' : ''}{Math.round(breakdown.clauseAdjustmentFactor * 100)}%)</span>
            <span className={`font-mono ${breakdown.clauseAdjustmentEuro > 0 ? 'text-rose-400' : breakdown.clauseAdjustmentEuro < 0 ? 'text-emerald-400' : 'text-zinc-400'}`}>
              {breakdown.clauseAdjustmentEuro > 0 ? '+' : ''}{formatEuro(breakdown.clauseAdjustmentEuro)}
            </span>
          </div>
          <div className="text-[10px] text-zinc-500">{breakdown.clauseNote}</div>
          <div className="flex justify-between text-zinc-400 pt-1">
            <span>Verbands-/Verwaltungsgebühr (2%)</span>
            <span className="font-mono text-zinc-300">+{formatEuro(breakdown.adminFeeEuro)}</span>
          </div>
          <div className="flex justify-between border-t border-zinc-800 pt-2 text-sm font-semibold">
            <span className="text-zinc-200">Gesamt-Abfindung</span>
            <span className="font-mono text-rose-400">{formatEuro(breakdown.totalSeverance)}</span>
          </div>
        </div>

        <div className="space-y-1 text-[11px] bg-[#0b0d10] border border-zinc-800 rounded-sm p-3">
          <div className="flex justify-between text-zinc-400">
            <span>Eingespartes Jahresgehalt</span>
            <span className="font-mono text-emerald-400">+{formatEuro(breakdown.annualSalarySaved)}</span>
          </div>
          <div className="flex justify-between text-zinc-400">
            <span>Netto-Effekt im 1. Jahr</span>
            <span className={`font-mono font-semibold ${breakdown.netFirstYearEffect >= 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
              {breakdown.netFirstYearEffect >= 0 ? '+' : ''}{formatEuro(breakdown.netFirstYearEffect)}
            </span>
          </div>
          <div className="flex justify-between text-zinc-400 pt-1 border-t border-zinc-800">
            <span>Transferbudget danach</span>
            <span className={`font-mono ${breakdown.budgetAfter < 0 ? 'text-rose-400' : 'text-zinc-100'}`}>
              {formatEuro(breakdown.budgetBefore)} → {formatEuro(breakdown.budgetAfter)}
            </span>
          </div>
        </div>

        {!breakdown.canTerminate && breakdown.blockerReason && (
          <div className="bg-rose-950/40 border border-rose-800 rounded-sm p-2.5 text-rose-200 flex items-center gap-2 text-[11px]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{breakdown.blockerReason}</span>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-sm border border-zinc-700 bg-[#0b0d10] text-zinc-300 hover:bg-zinc-800"
          >
            Abbrechen
          </button>
          <button
            type="button"
            disabled={!breakdown.canTerminate}
            onClick={onConfirm}
            className="px-3.5 py-1.5 rounded-sm border border-rose-800 bg-rose-900 hover:bg-rose-800 disabled:opacity-40 text-rose-100 font-semibold"
          >
            Vertrag kostenpflichtig auflösen
          </button>
        </div>
      </div>
    </div>
  );
};

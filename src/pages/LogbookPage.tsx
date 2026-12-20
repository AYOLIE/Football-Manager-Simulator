import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { LogbookCategory } from '../types';
import { useGame } from '../store/gameStore';

const CATEGORIES: { id: LogbookCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Alle' },
  { id: 'KARRIERE', label: 'Karriere' },
  { id: 'TRANSFER', label: 'Transfers' },
  { id: 'BOARD', label: 'Board & Ultimaten' },
  { id: 'TITEL', label: 'Titel' },
  { id: 'REKORD', label: 'Rekorde' },
  { id: 'POKALE_TURNIERE', label: 'Turniere' },
];

export const LogbookPage: React.FC = () => {
  const { gameState } = useGame();
  const [filter, setFilter] = useState<LogbookCategory | 'ALL'>('ALL');
  if (!gameState) return null;

  const entries = gameState.logbook.filter((e) => filter === 'ALL' || e.category === filter);

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-400" /> Save-Logbuch & Chronik
          </h2>
          <p className="text-xs text-slate-400">
            Alle Verpflichtungen, Verkäufe, Beförderungen, Verwarnungen, Ultimaten, Entlassungen, Titel und Rekorde.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                filter === c.id ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {entries.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
            Keine Einträge in dieser Kategorie.
          </div>
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {entry.category}
                  </span>
                  <span className="text-xs text-slate-400">{entry.date} • Saison {entry.season}</span>
                </div>
                <h3 className="text-sm font-bold text-white mt-1.5">{entry.title}</h3>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{entry.description}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

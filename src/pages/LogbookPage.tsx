import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { LogbookCategory } from '../types';
import { useGame } from '../store/gameStore';

const CATEGORIES: { id: LogbookCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Alle' },
  { id: 'KARRIERE', label: 'Karriere' },
  { id: 'TRANSFER', label: 'Transfers' },
  { id: 'BOARD', label: 'Vorstand & Ultimaten' },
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
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-zinc-400" /> Save-Logbuch & Chronik
          </h2>
          <p className="text-xs text-zinc-500">
            Alle Verpflichtungen, Verkäufe, Beförderungen, Sanktionen, Ultimaten, Titel und Rekorde.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`px-2.5 py-1 rounded border text-xs font-medium ${
                filter === c.id
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-[#12151a] text-zinc-400 border-zinc-800 hover:text-zinc-100'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {entries.length === 0 ? (
          <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-8 text-center text-xs text-zinc-500">
            Keine Einträge in dieser Kategorie.
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className="bg-[#12151a] border border-zinc-800 rounded-xl p-4"
            >
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#0b0d10] text-zinc-300 border border-zinc-800">
                  {entry.category}
                </span>
                <span className="text-xs text-zinc-500">
                  {entry.date} • Saison {entry.season}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-zinc-100 mt-1.5">{entry.title}</h3>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{entry.description}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

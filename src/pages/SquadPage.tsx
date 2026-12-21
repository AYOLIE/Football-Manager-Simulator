import React, { useMemo, useState } from 'react';
import { Award, HeartPulse, Shield } from 'lucide-react';
import type { Player } from '../types';
import { useGame } from '../store/gameStore';
import { getDisplayedPlayerCard, getQualitativePotentialHint } from '../engine';
import { PositionPill, formatEuro } from '../components/Shared';

export const SquadPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  const [sortBy, setSortBy] = useState<'overall' | 'age' | 'value' | 'freshness' | 'position'>(
    'overall'
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];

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
    () => club.rosterIds.map((id) => gameState.players[id]).filter(Boolean),
    [club.rosterIds, gameState.players]
  );

  const starters = useMemo(
    () => sortPlayers(roster.filter((p) => starterSet.has(p.id))),
    [roster, starterSet, sortBy]
  );
  const bench = useMemo(
    () => sortPlayers(roster.filter((p) => !starterSet.has(p.id) && benchSet.has(p.id))),
    [roster, starterSet, benchSet, sortBy]
  );
  const reserve = useMemo(
    () => sortPlayers(roster.filter((p) => !starterSet.has(p.id) && !benchSet.has(p.id))),
    [roster, starterSet, benchSet, sortBy]
  );

  const selected = (selectedId && gameState.players[selectedId]) || starters[0] || roster[0];
  const card = selected ? getDisplayedPlayerCard(selected, club.id) : null;
  const potHint = selected
    ? getQualitativePotentialHint(selected, club.id, gameState.staff, gameState.clubs)
    : null;

  const moveToBench = (playerId: string) => {
    if (club.tactics.bench.length >= 7 && !club.tactics.bench.includes(playerId)) {
      showToast('Die Bank ist bereits voll (max. 7 Spieler).', 'error');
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
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } },
        },
      };
    });
  };

  const moveToReserve = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      for (const k of Object.keys(nextLineup)) {
        if (nextLineup[k] === playerId) nextLineup[k] = null;
      }
      const nextBench = c.tactics.bench.filter((id) => id !== playerId);
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } },
        },
      };
    });
  };

  const moveToStartelf = (playerId: string) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const nextLineup = { ...c.tactics.lineup };
      const emptyKey = Object.keys(nextLineup).find((k) => !nextLineup[k]);
      if (emptyKey) {
        nextLineup[emptyKey] = playerId;
      } else {
        // Ersetze den schwächsten Startelf-Spieler derselben oder beliebigen Position
        const targetPos = prev.players[playerId]?.primaryPosition;
        const slots = Object.keys(nextLineup);
        const samePosSlot = slots.find(
          (k) => prev.players[nextLineup[k] ?? '']?.primaryPosition === targetPos
        );
        const replaceSlot = samePosSlot ?? slots[slots.length - 1];
        const displaced = nextLineup[replaceSlot];
        nextLineup[replaceSlot] = playerId;
        const nextBench = c.tactics.bench.filter((id) => id !== playerId);
        if (displaced && nextBench.length < 7 && !nextBench.includes(displaced)) {
          nextBench.push(displaced);
        }
        return {
          ...prev,
          clubs: {
            ...prev.clubs,
            [club.id]: { ...c, tactics: { ...c.tactics, lineup: nextLineup, bench: nextBench } },
          },
        };
      }
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: {
            ...c,
            tactics: {
              ...c.tactics,
              lineup: nextLineup,
              bench: c.tactics.bench.filter((id) => id !== playerId),
            },
          },
        },
      };
    });
  };

  const extendContract = (playerId: string) => {
    const p = gameState.players[playerId];
    if (!p) return;
    const newSalary = Math.round(p.salary * 1.12);
    updateState((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [playerId]: {
          ...p,
          contractUntil: prev.seasonStartYear + 3,
          salary: newSalary,
          morale: Math.min(100, p.morale + 8),
        },
      },
    }));
    showToast(
      `Vertrag von ${p.firstName} ${p.lastName} verlängert bis ${gameState.seasonStartYear + 3}.`,
      'success'
    );
  };

  const renderGroup = (
    title: string,
    subtitle: string,
    players: Player[],
    group: 'start' | 'bench' | 'reserve'
  ) => (
    <div className="border-b border-slate-100 last:border-b-0">
      <div className="px-4 py-2 bg-[#f8f9fa] border-y border-slate-200 flex items-center justify-between">
        <div className="text-xs font-semibold text-slate-900">
          {title}{' '}
          <span className="font-normal text-slate-500">• {subtitle}</span>
        </div>
        <span className="text-[11px] font-medium text-slate-500">{players.length}</span>
      </div>
      {players.length === 0 ? (
        <div className="px-4 py-3 text-xs text-slate-400">Keine Spieler in dieser Gruppe.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="text-slate-500 uppercase text-[10px] border-b border-slate-100">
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
            <tbody className="divide-y divide-slate-100">
              {players.map((p) => {
                const c = getDisplayedPlayerCard(p, club.id);
                const country = gameState.countries[p.nationalityCode];
                const isActive = selected?.id === p.id;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer transition ${
                      isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3">
                      <div className="font-medium text-slate-900 flex items-center gap-1.5">
                        <span>{country?.flagEmoji}</span>
                        <span>
                          {p.firstName} {p.lastName}
                        </span>
                        {p.injuryDaysRemaining > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                            Verl. {p.injuryDaysRemaining}T
                          </span>
                        )}
                        {p.suspensionMatches > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                            Gesp.
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-2 text-center">
                      <PositionPill position={p.primaryPosition} size="xs" />
                    </td>
                    <td className="py-2 px-2 text-center text-slate-600">{p.age}</td>
                    <td className="py-2 px-2 text-center font-semibold text-slate-900">
                      {c.overall.label}
                    </td>
                    <td className="py-2 px-2 text-center">
                      <span
                        className={
                          p.freshness < 55
                            ? 'text-rose-700 font-semibold'
                            : 'text-slate-700'
                        }
                      >
                        {p.freshness}%
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right text-slate-700">
                      {formatEuro(p.marketValue)}
                    </td>
                    <td
                      className="py-2 px-3 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex gap-1">
                        {group !== 'start' && (
                          <button
                            onClick={() => moveToStartelf(p.id)}
                            className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-900 hover:text-white hover:border-slate-900 text-[10px] font-medium text-slate-700"
                          >
                            Startelf
                          </button>
                        )}
                        {group !== 'bench' && (
                          <button
                            onClick={() => moveToBench(p.id)}
                            className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-medium text-slate-700"
                          >
                            Bank
                          </button>
                        )}
                        {group !== 'reserve' && (
                          <button
                            onClick={() => moveToReserve(p.id)}
                            className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-medium text-slate-500"
                          >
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

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 max-w-6xl mx-auto">
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
        <div className="p-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Kader – {club.name} ({roster.length} Spieler)
            </h2>
            <p className="text-xs text-slate-500">
              Klare Aufteilung in Startelf (11), Bank (max. 7) und restlichen Kader.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 text-xs">
            {(
              [
                ['overall', 'OVR'],
                ['position', 'Pos'],
                ['age', 'Alter'],
                ['freshness', 'Energie'],
                ['value', 'Marktwert'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSortBy(key)}
                className={`px-2.5 py-1 rounded-md border font-medium ${
                  sortBy === key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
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

      {/* Player Card Detail Panel (Potenzial NIE numerisch anzeigen!) */}
      {selected && card && (
        <aside className="xl:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-4xl font-semibold text-slate-900 leading-none">
                  {card.overall.label}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <PositionPill position={selected.primaryPosition} />
                  {selected.positions
                    .filter((pos) => pos !== selected.primaryPosition)
                    .map((pos) => (
                      <PositionPill key={pos} position={pos} size="xs" />
                    ))}
                </div>
                <div className="text-xs text-slate-500 mt-2">
                  {gameState.countries[selected.nationalityCode]?.flagEmoji}{' '}
                  {gameState.countries[selected.nationalityCode]?.name}
                </div>
              </div>
              {potHint && (
                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-medium text-emerald-800">
                  <Award className="w-3 h-3" /> {potHint}
                </div>
              )}
            </div>

            <div className="mt-4 pb-3 border-b border-slate-100">
              <h3 className="text-lg font-semibold text-slate-900">
                {selected.firstName} {selected.lastName}
              </h3>
              <p className="text-xs text-slate-500">
                Alter: {selected.age} • Vertrag bis {selected.contractUntil}
                {selected.loanReturnDate ? ` • Leihe bis ${selected.loanReturnDate}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 mt-4 text-center">
              {(
                [
                  ['PAC', card.pace.label],
                  ['SHO', card.shooting.label],
                  ['PAS', card.passing.label],
                  ['DRI', card.dribbling.label],
                  ['DEF', card.defending.label],
                  ['PHY', card.physical.label],
                ] as const
              ).map(([lbl, val]) => (
                <div
                  key={lbl}
                  className="bg-[#f8f9fa] rounded-lg py-2.5 border border-slate-200"
                >
                  <div className="text-lg font-semibold text-slate-900">{val}</div>
                  <div className="text-[10px] font-medium text-slate-500">{lbl}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Marktwert</span>
              <span className="font-semibold text-slate-900">
                {formatEuro(selected.marketValue)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Jahresgehalt</span>
              <span className="font-semibold text-slate-900">{formatEuro(selected.salary)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Form / Moral / Energie</span>
              <span className="font-semibold text-slate-900">
                {selected.form}% / {selected.morale}% / {selected.freshness}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Saison (Sp. / Tore / Ass.)</span>
              <span className="font-semibold text-slate-900">
                {selected.seasonStats.appearances} / {selected.seasonStats.goals} /{' '}
                {selected.seasonStats.assists}
              </span>
            </div>
            {selected.injuryDaysRemaining > 0 && (
              <div className="flex items-center gap-1.5 text-rose-800 bg-rose-50 border border-rose-200 p-2 rounded-lg">
                <HeartPulse className="w-4 h-4" /> Verletzt – noch {selected.injuryDaysRemaining}{' '}
                Tage
              </div>
            )}
            <button
              onClick={() => extendContract(selected.id)}
              className="w-full mt-2 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium flex items-center justify-center gap-1.5"
            >
              <Shield className="w-3.5 h-3.5" /> Vertrag verlängern (bis{' '}
              {gameState.seasonStartYear + 3})
            </button>
          </div>
        </aside>
      )}
    </div>
  );
};

import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, HeartPulse, ShieldAlert } from 'lucide-react';
import {
  ALL_TRAINING_FOCUSES,
  TRAINING_DAYS,
  type DayTrainingSchedule,
  type TrainingDay,
  type TrainingFocus,
  type WeeklyTrainingTimetable,
} from '../types';
import { useGame } from '../store/gameStore';
import {
  buildTimetableFromPlan,
  evaluateWeeklyTrainingPlan,
  getWeeklyTrainingHours,
  syncPlanFromTimetable,
  TRAINING_LOAD_IMPACT,
} from '../engine';
import { PositionPill } from '../components/Shared';

export const TrainingPage: React.FC = () => {
  const { gameState, updateState } = useGame();
  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const timetable: WeeklyTrainingTimetable =
    club.trainingTimetable ?? buildTimetableFromPlan(club.trainingPlan);
  const report = evaluateWeeklyTrainingPlan(club, gameState.players, gameState.staff);
  const weeklyHours = getWeeklyTrainingHours(timetable);

  const setBlockFocus = (day: TrainingDay, slotIdx: 0 | 1, focus: TrainingFocus) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const baseTt = c.trainingTimetable ?? buildTimetableFromPlan(c.trainingPlan);
      const daySched: DayTrainingSchedule = [{ ...baseTt[day][0] }, { ...baseTt[day][1] }];
      daySched[slotIdx] = { ...daySched[slotIdx], focus };
      const nextTt: WeeklyTrainingTimetable = { ...baseTt, [day]: daySched };
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, trainingTimetable: nextTt, trainingPlan: syncPlanFromTimetable(nextTt) },
        },
      };
    });
  };

  const setFullDayFree = (day: TrainingDay) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const baseTt = c.trainingTimetable ?? buildTimetableFromPlan(c.trainingPlan);
      const daySched: DayTrainingSchedule = [
        { ...baseTt[day][0], focus: 'Frei' },
        { ...baseTt[day][1], focus: 'Frei' },
      ];
      const nextTt: WeeklyTrainingTimetable = { ...baseTt, [day]: daySched };
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, trainingTimetable: nextTt, trainingPlan: syncPlanFromTimetable(nextTt) },
        },
      };
    });
  };

  const setRehabIntensity = (playerId: string, intensity: 'Konservativ' | 'Standard' | 'Forciert') => {
    updateState((prev) => ({
      ...prev,
      players: {
        ...prev.players,
        [playerId]: { ...prev.players[playerId], rehabIntensity: intensity },
      },
    }), false);
  };

  const avgEnergy = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.freshness ?? 0), 0) /
      Math.max(1, club.rosterIds.length)
  );

  const injuredOrRusty = club.rosterIds
    .map((id) => gameState.players[id])
    .filter((p) => p && (p.injuryDaysRemaining > 0 || (p.matchRust ?? 0) >= 20));

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-400" /> Wochen-Stundenplan (Mo–Fr) & Reha
          </h2>
          <p className="text-xs text-zinc-500">
            Plane Stundenblöcke oder setze Tage auf <strong>Frei</strong>. Physio & Teamarzt überwachen Energie & Fitness.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs">
          <div className="bg-[#12151a] border border-zinc-800 rounded-lg px-3 py-1.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-zinc-500">Woche:</span>
            <span className="font-semibold text-zinc-100">{weeklyHours} h</span>
          </div>
          <div className="bg-[#12151a] border border-zinc-800 rounded-lg px-3 py-1.5">
            <span className="text-zinc-500 mr-1.5">Ø Energie:</span>
            <span className="font-semibold text-zinc-100">{avgEnergy}%</span>
          </div>
        </div>
      </div>

      {/* Medical Banner */}
      <div
        className={`rounded-xl p-4 border flex items-start gap-3 ${
          report.status === 'BLOCKED'
            ? 'bg-rose-950/40 border-rose-800 text-rose-200'
            : report.status === 'WARNING'
              ? 'bg-amber-950/40 border-amber-800 text-amber-200'
              : 'bg-[#12151a] border-zinc-800 text-zinc-200'
        }`}
      >
        {report.status === 'BLOCKED' ? (
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
        ) : report.status === 'WARNING' ? (
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5 text-xs">
          <div className="font-semibold">
            {report.status === 'BLOCKED'
              ? 'Überlastung – Einheiten gesperrt'
              : report.status === 'WARNING'
                ? 'Erhöhte Belastung'
                : 'Medizinisch grünes Licht'}
            <span className="ml-2 font-normal text-zinc-400">
              • Verletzungsrisiko {report.injuryRiskPercent}% • Energie-Trend{' '}
              {report.weeklyFreshnessDelta >= 0 ? '+' : ''}
              {report.weeklyFreshnessDelta}
            </span>
          </div>
          <p className="text-zinc-300">{report.physioAdvice}</p>
          <p className="text-zinc-500">{report.doctorAdvice}</p>
        </div>
      </div>

      {/* Mon-Fri Timetable */}
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-zinc-800">
          {TRAINING_DAYS.map((day) => {
            const blocks = timetable[day];
            const isFullFree = blocks[0].focus === 'Frei' && blocks[1].focus === 'Frei';
            const dayHours =
              (blocks[0].focus !== 'Frei' ? blocks[0].hours : 0) +
              (blocks[1].focus !== 'Frei' ? blocks[1].hours : 0);
            const blocked = report.blockedDays.includes(day);

            return (
              <div key={day} className={`p-3 flex flex-col gap-2.5 ${blocked ? 'bg-rose-950/20' : ''}`}>
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <div>
                    <div className="text-sm font-semibold text-zinc-100">{day}</div>
                    <div className="text-[10px] text-zinc-500">
                      {isFullFree ? 'Frei' : `${dayHours}h`}
                    </div>
                  </div>
                  <button
                    onClick={() => setFullDayFree(day)}
                    className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                      isFullFree
                        ? 'bg-emerald-950 border-emerald-800 text-emerald-300'
                        : 'bg-[#0b0d10] border-zinc-800 text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    Tag Frei
                  </button>
                </div>

                {([0, 1] as const).map((idx) => {
                  const block = blocks[idx];
                  const impact = TRAINING_LOAD_IMPACT[block.focus] ?? TRAINING_LOAD_IMPACT.Frei;
                  const isFree = block.focus === 'Frei';
                  return (
                    <div
                      key={block.slot}
                      className={`rounded-lg border p-2.5 space-y-2 ${
                        isFree
                          ? 'bg-emerald-950/25 border-emerald-800/60'
                          : 'bg-[#0b0d10] border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-zinc-300">{block.slot}</span>
                        <span className="text-zinc-500 font-mono">{block.timeLabel}</span>
                      </div>
                      <select
                        value={block.focus}
                        onChange={(e) => setBlockFocus(day, idx, e.target.value as TrainingFocus)}
                        className="w-full px-2 py-1 rounded bg-[#12151a] border border-zinc-700 text-xs text-zinc-100"
                      >
                        {ALL_TRAINING_FOCUSES.map((f) => (
                          <option key={f} value={f}>
                            {f === 'Frei' ? 'Frei' : `${block.hours}h ${f}`}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center justify-between text-[10px] text-zinc-500">
                        <span>{isFree ? 'Erholung' : impact.attrBoost}</span>
                        <span className={impact.freshness > 0 ? 'text-emerald-400' : impact.freshness <= -7 ? 'text-rose-400' : 'text-zinc-400'}>
                          {impact.freshness > 0 ? `+${impact.freshness}` : impact.freshness} En.
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Verletzungs-Reha & Rückfall-Steuerung */}
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4 space-y-3">
        <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
          <HeartPulse className="w-4 h-4 text-rose-400" /> Verletzungs-Reha & Match-Rost
        </div>
        {injuredOrRusty.length === 0 ? (
          <div className="text-xs text-zinc-500">Aktuell keine verletzten oder rostigen Spieler.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {injuredOrRusty.map((p) => (
              <div key={p.id} className="rounded-lg bg-[#0b0d10] border border-zinc-800 p-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <div className="min-w-0">
                    <div className="font-medium text-zinc-100 truncate">{p.firstName} {p.lastName}</div>
                    <div className="text-[11px] text-zinc-500">
                      {p.injuryDaysRemaining > 0 ? `${p.injuryDaysRemaining} Tage verletzt` : 'Spielfähig'} • Rost {p.matchRust ?? 0}%
                    </div>
                  </div>
                </div>
                <select
                  value={p.rehabIntensity ?? 'Standard'}
                  onChange={(e) => setRehabIntensity(p.id, e.target.value as 'Konservativ' | 'Standard' | 'Forciert')}
                  className="px-2 py-1 rounded bg-[#12151a] border border-zinc-700 text-[11px] text-zinc-200"
                >
                  <option value="Konservativ">Konservativ (sicher)</option>
                  <option value="Standard">Standard</option>
                  <option value="Forciert">Forciert (+Rückfallrisiko)</option>
                </select>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fitness overview */}
      <div className="bg-[#12151a] border border-zinc-800 rounded-xl p-4">
        <h3 className="text-xs font-semibold text-zinc-200 mb-3">Fitness & Energie (niedrigste zuerst)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {club.rosterIds
            .map((id) => gameState.players[id])
            .filter(Boolean)
            .sort((a, b) => a.freshness - b.freshness)
            .slice(0, 9)
            .map((p) => (
              <div key={p.id} className="bg-[#0b0d10] border border-zinc-800 rounded-lg p-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <span className="font-medium text-zinc-200 truncate">{p.firstName} {p.lastName}</span>
                </div>
                <span className={`font-semibold shrink-0 ${p.freshness < 55 ? 'text-rose-400' : p.freshness < 72 ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {p.freshness}%
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

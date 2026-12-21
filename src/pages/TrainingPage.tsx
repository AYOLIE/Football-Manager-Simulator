import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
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
      const daySched: DayTrainingSchedule = [
        { ...baseTt[day][0] },
        { ...baseTt[day][1] },
      ];
      daySched[slotIdx] = { ...daySched[slotIdx], focus };
      const nextTt: WeeklyTrainingTimetable = { ...baseTt, [day]: daySched };
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: {
            ...c,
            trainingTimetable: nextTt,
            trainingPlan: syncPlanFromTimetable(nextTt),
          },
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
          [club.id]: {
            ...c,
            trainingTimetable: nextTt,
            trainingPlan: syncPlanFromTimetable(nextTt),
          },
        },
      };
    });
  };

  const avgEnergy = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.freshness ?? 0), 0) /
      Math.max(1, club.rosterIds.length)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-slate-700" /> Wochen-Stundenplan (Mo–Fr)
          </h2>
          <p className="text-xs text-slate-500">
            Plane Einheiten in Stundenblöcken (z. B. 2h Dribbling) oder setze Tage auf{' '}
            <strong>Frei</strong>. Physio und Teamarzt überwachen Energie & Fitness.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs">
          <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500">Wochenumfang:</span>
            <span className="font-semibold text-slate-900">{weeklyHours} h</span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2">
            <span className="text-slate-500 mr-1.5">Ø Energie:</span>
            <span className="font-semibold text-slate-900">{avgEnergy}%</span>
          </div>
        </div>
      </div>

      {/* Medical Banner */}
      <div
        className={`rounded-2xl p-4 border flex items-start gap-3 ${
          report.status === 'BLOCKED'
            ? 'bg-rose-50 border-rose-200 text-rose-900'
            : report.status === 'WARNING'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        {report.status === 'BLOCKED' ? (
          <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        ) : report.status === 'WARNING' ? (
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5 text-xs">
          <div className="font-semibold">
            Medizinische Einschätzung:{' '}
            {report.status === 'BLOCKED'
              ? 'Überlastung – Einheiten gesperrt'
              : report.status === 'WARNING'
                ? 'Erhöhte Belastung'
                : 'Grünes Licht'}
            <span className="ml-2 font-normal text-slate-500">
              • Verletzungsrisiko {report.injuryRiskPercent}% • Energie-Trend{' '}
              {report.weeklyFreshnessDelta >= 0 ? '+' : ''}
              {report.weeklyFreshnessDelta}
            </span>
          </div>
          <p>{report.physioAdvice}</p>
          <p className="opacity-80">{report.doctorAdvice}</p>
        </div>
      </div>

      {/* Mon - Fri Timetable Grid */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {TRAINING_DAYS.map((day) => {
            const blocks = timetable[day];
            const isFullFree = blocks[0].focus === 'Frei' && blocks[1].focus === 'Frei';
            const dayHours =
              (blocks[0].focus !== 'Frei' ? blocks[0].hours : 0) +
              (blocks[1].focus !== 'Frei' ? blocks[1].hours : 0);
            const blocked = report.blockedDays.includes(day);

            return (
              <div
                key={day}
                className={`p-3.5 flex flex-col gap-3 ${blocked ? 'bg-rose-50/40' : ''}`}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{day}</div>
                    <div className="text-[10px] text-slate-500">
                      {isFullFree ? 'Freier Tag' : `${dayHours}h Training`}
                    </div>
                  </div>
                  <button
                    onClick={() => setFullDayFree(day)}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-medium ${
                      isFullFree
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Ganzer Tag Frei
                  </button>
                </div>

                {([0, 1] as const).map((idx) => {
                  const block = blocks[idx];
                  const impact = TRAINING_LOAD_IMPACT[block.focus] ?? TRAINING_LOAD_IMPACT.Frei;
                  const isFree = block.focus === 'Frei';
                  return (
                    <div
                      key={block.slot}
                      className={`rounded-xl border p-2.5 space-y-2 ${
                        isFree
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-[#f8f9fa] border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-semibold text-slate-700">
                          {block.slot}
                        </span>
                        <span className="text-slate-500 font-mono">
                          {block.timeLabel}
                        </span>
                      </div>

                      <select
                        value={block.focus}
                        onChange={(e) => setBlockFocus(day, idx, e.target.value as TrainingFocus)}
                        className="w-full px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-900"
                      >
                        {ALL_TRAINING_FOCUSES.map((f) => (
                          <option key={f} value={f}>
                            {f === 'Frei' ? 'Frei' : `${block.hours}h ${f}`}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span>{isFree ? 'Erholung' : impact.attrBoost}</span>
                        <span
                          className={
                            impact.freshness > 0
                              ? 'text-emerald-700 font-semibold'
                              : impact.freshness <= -7
                                ? 'text-rose-700 font-semibold'
                                : 'text-slate-600'
                          }
                        >
                          {impact.freshness > 0 ? `+${impact.freshness}` : impact.freshness}{' '}
                          Energie
                        </span>
                      </div>
                    </div>
                  );
                })}

                {blocked && (
                  <div className="text-[10px] font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md px-2 py-1">
                    Durch Teamarzt auf Frei gesetzt
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Lowest Energy Players */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <h3 className="text-xs font-semibold text-slate-900 mb-3">
          Fitness- & Energie-Status (niedrigste Werte zuerst)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {club.rosterIds
            .map((id) => gameState.players[id])
            .filter(Boolean)
            .sort((a, b) => a.freshness - b.freshness)
            .slice(0, 9)
            .map((p) => (
              <div
                key={p.id}
                className="bg-[#f8f9fa] border border-slate-200 rounded-lg p-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PositionPill position={p.primaryPosition} size="xs" />
                  <span className="font-medium text-slate-900 truncate">
                    {p.firstName} {p.lastName}
                  </span>
                </div>
                <span
                  className={`font-semibold shrink-0 ${
                    p.freshness < 55
                      ? 'text-rose-700'
                      : p.freshness < 72
                        ? 'text-amber-700'
                        : 'text-emerald-700'
                  }`}
                >
                  {p.freshness}%
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

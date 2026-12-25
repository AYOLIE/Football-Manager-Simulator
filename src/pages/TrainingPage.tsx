import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, HeartPulse, ShieldAlert, Tent } from 'lucide-react';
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
  AVAILABLE_TRAINING_CAMPS,
  bookTrainingCamp,
  buildTimetableFromPlan,
  computeEveningFatigueCurve,
  ensureThreeSlotDay,
  evaluateDayTrainingSynergies,
  evaluateWeeklyTrainingPlan,
  getTrainingCampWindowStatus,
  getWeeklyTrainingHours,
  syncPlanFromTimetable,
  TRAINING_LOAD_IMPACT,
} from '../engine';
import { PositionPill, formatEuro } from '../components/Shared';

export const TrainingPage: React.FC = () => {
  const { gameState, updateState, showToast } = useGame();
  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const baseTimetable = club.trainingTimetable ?? buildTimetableFromPlan(club.trainingPlan);
  const timetable: WeeklyTrainingTimetable = {
    Mo: ensureThreeSlotDay(baseTimetable.Mo, club.trainingPlan.Mo),
    Di: ensureThreeSlotDay(baseTimetable.Di, club.trainingPlan.Di),
    Mi: ensureThreeSlotDay(baseTimetable.Mi, club.trainingPlan.Mi),
    Do: ensureThreeSlotDay(baseTimetable.Do, club.trainingPlan.Do),
    Fr: ensureThreeSlotDay(baseTimetable.Fr, club.trainingPlan.Fr),
  };
  const report = evaluateWeeklyTrainingPlan(club, gameState.players, gameState.staff);
  const weeklyHours = getWeeklyTrainingHours(timetable);
  const eveningCurve = computeEveningFatigueCurve(timetable);

  const setBlockFocus = (day: TrainingDay, slotIdx: number, focus: TrainingFocus) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      const rawTt = c.trainingTimetable ?? buildTimetableFromPlan(c.trainingPlan);
      const daySched: DayTrainingSchedule = ensureThreeSlotDay(rawTt[day], c.trainingPlan[day]).map((b) => ({ ...b }));
      daySched[slotIdx] = { ...daySched[slotIdx], focus };
      const nextTt: WeeklyTrainingTimetable = { ...rawTt, [day]: daySched };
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
      const rawTt = c.trainingTimetable ?? buildTimetableFromPlan(c.trainingPlan);
      const daySched: DayTrainingSchedule = ensureThreeSlotDay(rawTt[day], c.trainingPlan[day]).map((b) => ({ ...b, focus: 'Frei' }));
      const nextTt: WeeklyTrainingTimetable = { ...rawTt, [day]: daySched };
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

  const campWindow = getTrainingCampWindowStatus(gameState);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-400" /> Wochen-Stundenplan (Mo–Fr) & Trainingslager
          </h2>
          <p className="text-xs text-zinc-500">
            Vormittag, Nachmittag & <strong>Abendtraining</strong> planbar. Setze Blöcke oder ganze Tage auf <strong>Frei</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2.5 text-xs">
          <div className="bg-[#12151a] border border-zinc-800 rounded-sm px-3 py-1.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
            <span className="text-zinc-500">Woche:</span>
            <span className="font-semibold text-zinc-100">{weeklyHours} h</span>
          </div>
          <div className="bg-[#12151a] border border-zinc-800 rounded-sm px-3 py-1.5">
            <span className="text-zinc-500 mr-1.5">Ø Energie:</span>
            <span className="font-semibold text-zinc-100">{avgEnergy}%</span>
          </div>
        </div>
      </div>

      {/* Medical Banner */}
      <div
        className={`rounded p-4 border flex items-start gap-3 ${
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

      {/* Abendtraining-Müdigkeitskurve (18:00–19:30) */}
      <div className="bg-[#12151a] border border-zinc-800 rounded px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-zinc-200">Abendtraining-Kurve (18:00–19:30):</span>
          <span
            className={`px-1.5 py-0.5 rounded-sm border text-[10px] font-mono ${
              eveningCurve.curveLevel === 'KRITISCH'
                ? 'border-rose-800 bg-rose-950/40 text-rose-300'
                : eveningCurve.curveLevel === 'HOCH'
                  ? 'border-amber-800 bg-amber-950/40 text-amber-300'
                  : eveningCurve.curveLevel === 'MODERAT'
                    ? 'border-sky-800 bg-sky-950/35 text-sky-300'
                    : 'border-zinc-700 bg-[#0b0d10] text-zinc-400'
            }`}
          >
            {eveningCurve.curveLevel}
          </span>
          <span className="text-zinc-400">{eveningCurve.summary}</span>
        </div>
        <span className="font-mono text-[11px] text-zinc-300">
          {eveningCurve.eveningSessionsCount}× Abend • Zusatz-Abzug -{eveningCurve.extraEnergyDrain} En.
        </span>
      </div>

      {/* Mon-Fri 3-Slot Timetable (Vormittag, Nachmittag, Abend) */}
      <div className="bg-[#12151a] border border-zinc-800 rounded overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-zinc-800">
          {TRAINING_DAYS.map((day) => {
            const blocks = timetable[day];
            const isFullFree = blocks.every((b) => b.focus === 'Frei');
            const dayHours = blocks.reduce((sum, b) => sum + (b.focus !== 'Frei' ? b.hours : 0), 0);
            const blocked = report.blockedDays.includes(day);
            const daySynergies = evaluateDayTrainingSynergies(blocks, day);

            return (
              <div key={day} className={`p-3 flex flex-col gap-2 ${blocked ? 'bg-rose-950/20' : ''}`}>
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <div>
                    <div className="text-sm font-semibold text-zinc-100">{day}</div>
                    <div className="text-[10px] text-zinc-500">
                      {isFullFree ? 'Frei' : `${dayHours} h`}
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

                {blocks.map((block, idx) => {
                  const impact = TRAINING_LOAD_IMPACT[block.focus] ?? TRAINING_LOAD_IMPACT.Frei;
                  const isFree = block.focus === 'Frei';
                  const isEvening = block.slot === 'Abend';
                  return (
                    <div
                      key={block.slot}
                      className={`rounded-sm border p-2 space-y-1.5 ${
                        isFree
                          ? 'bg-emerald-950/20 border-emerald-800/50'
                          : isEvening
                            ? 'bg-indigo-950/25 border-indigo-800/60'
                            : 'bg-[#0b0d10] border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`font-semibold ${isEvening ? 'text-indigo-300' : 'text-zinc-300'}`}>
                          {block.slot}
                        </span>
                        <span className="text-zinc-500 font-mono">{block.timeLabel}</span>
                      </div>
                      <select
                        value={block.focus}
                        onChange={(e) => setBlockFocus(day, idx, e.target.value as TrainingFocus)}
                        className="w-full px-1.5 py-1 rounded bg-[#12151a] border border-zinc-700 text-[11px] text-zinc-100"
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

                {daySynergies.length > 0 && (
                  <div className="pt-1 space-y-1">
                    {daySynergies.map((syn) => (
                      <div
                        key={syn.pairLabel}
                        className="rounded-sm border border-emerald-900 bg-emerald-950/30 px-2 py-1 text-[10px] text-emerald-300"
                        title={`${syn.bonusAttrs} (+${syn.growthBonusPercent}% Entwicklung)`}
                      >
                        <div className="font-semibold">Synergie: {syn.title}</div>
                        <div className="text-[9px] text-emerald-400/80">
                          {syn.pairLabel} • +{syn.growthBonusPercent}%
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Trainingslager (streng zeitgebunden: Sommervorbereitung / Winterpause) */}
      <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
            <Tent className="w-4 h-4 text-zinc-400" /> Trainingslager (nur Sommervorbereitung & Winterpause)
          </div>
          <span className={`text-[11px] ${campWindow.openWindow ? 'text-emerald-400' : 'text-zinc-500'}`}>
            {campWindow.nextWindowHint}
            {!campWindow.openWindow && campWindow.matchdaysUntilNextWindow > 0 && ` (in ${campWindow.matchdaysUntilNextWindow} ST)`}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] text-zinc-400">
          <span className="px-2 py-0.5 rounded-sm bg-[#0b0d10] border border-zinc-800">
            Sommerfenster: {campWindow.summerWindowLabel}
          </span>
          <span className="px-2 py-0.5 rounded-sm bg-[#0b0d10] border border-zinc-800">
            Winterfenster: {campWindow.winterWindowLabel}
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {AVAILABLE_TRAINING_CAMPS.map((camp) => {
            const windowOpen = campWindow.openWindow === camp.window;
            const alreadyDone =
              camp.window === 'SOMMER'
                ? gameState.trainingCamps?.lastSummerSeason === gameState.seasonStartYear
                : gameState.trainingCamps?.lastWinterSeason === gameState.seasonStartYear;
            return (
              <div key={camp.id} className="rounded bg-[#0b0d10] border border-zinc-800 p-3 flex flex-col justify-between gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
                      {camp.window}
                    </span>
                    <span className="text-[10px] text-amber-300">Risiko {camp.injuryRiskPercent}%</span>
                  </div>
                  <div className="font-semibold text-zinc-100">{camp.name}</div>
                  <div className="text-[11px] text-zinc-500">{camp.location} • {formatEuro(camp.cost)}</div>
                  <p className="text-[11px] text-zinc-400 leading-snug">{camp.summary}</p>
                  <div className="text-[10px] text-emerald-400">
                    +{camp.freshnessDelta} Fit. • +{camp.formDelta} Form • +{camp.cohesionDelta} Chemie
                  </div>
                </div>
                <button
                  disabled={!windowOpen || alreadyDone}
                  onClick={() => {
                    const res = bookTrainingCamp(gameState, camp.id);
                    if (res.error) return showToast(res.error, 'error');
                    updateState(() => res.state, false);
                    showToast(
                      res.injuredPlayerName
                        ? `Trainingslager absolviert (Blessur: ${res.injuredPlayerName}).`
                        : `Trainingslager ${camp.name} erfolgreich abgeschlossen!`,
                      res.injuredPlayerName ? 'info' : 'success'
                    );
                  }}
                  className="w-full py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-[11px] font-medium"
                >
                  {alreadyDone ? 'Bereits absolviert' : windowOpen ? 'Camp buchen' : 'Außerhalb des Zeitraums'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Verletzungs-Reha & Rückfall-Steuerung */}
      <div className="bg-[#12151a] border border-zinc-800 rounded p-4 space-y-3">
        <div className="text-xs font-semibold text-zinc-200 flex items-center gap-1.5">
          <HeartPulse className="w-4 h-4 text-rose-400" /> Verletzungs-Reha & Match-Rost
        </div>
        {injuredOrRusty.length === 0 ? (
          <div className="text-xs text-zinc-500">Aktuell keine verletzten oder rostigen Spieler.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {injuredOrRusty.map((p) => (
              <div key={p.id} className="rounded-sm bg-[#0b0d10] border border-zinc-800 p-3 flex items-center justify-between gap-2 text-xs">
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
    </div>
  );
};

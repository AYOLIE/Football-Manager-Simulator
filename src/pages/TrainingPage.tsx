import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ALL_TRAINING_FOCUSES, TRAINING_DAYS, type TrainingDay, type TrainingFocus } from '../types';
import { useGame } from '../store/gameStore';
import { evaluateWeeklyTrainingPlan, TRAINING_LOAD_IMPACT } from '../engine';

export const TrainingPage: React.FC = () => {
  const { gameState, updateState } = useGame();
  if (!gameState || !gameState.manager.currentClubId) return null;
  const club = gameState.clubs[gameState.manager.currentClubId];
  const report = evaluateWeeklyTrainingPlan(club, gameState.players, gameState.staff);

  const setDayFocus = (day: TrainingDay, focus: TrainingFocus) => {
    updateState((prev) => {
      const c = prev.clubs[club.id];
      return {
        ...prev,
        clubs: {
          ...prev.clubs,
          [club.id]: { ...c, trainingPlan: { ...c.trainingPlan, [day]: focus } },
        },
      };
    });
  };

  const avgFreshness = Math.round(
    club.rosterIds.reduce((s, id) => s + (gameState.players[id]?.freshness ?? 0), 0) / Math.max(1, club.rosterIds.length)
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" /> Wochen-Trainingsplan (Mo–Fr)
          </h2>
          <p className="text-xs text-slate-400">
            Steuere Fokusblöcke und Belastung. Physio und Teamarzt warnen oder blockieren bei akuter Überlastung.
          </p>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-xs">
          <span className="text-slate-400 mr-2">Team-Frische:</span>
          <span className="font-black text-emerald-400 text-base">{avgFreshness}%</span>
        </div>
      </div>

      {/* Medical Banner */}
      <div className={`rounded-2xl p-5 border flex items-start gap-4 ${
        report.status === 'BLOCKED'
          ? 'bg-rose-950/50 border-rose-500/50 text-rose-100'
          : report.status === 'WARNING'
            ? 'bg-amber-950/50 border-amber-500/50 text-amber-100'
            : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-100'
      }`}>
        {report.status === 'BLOCKED' ? (
          <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
        ) : report.status === 'WARNING' ? (
          <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1 text-xs">
          <div className="text-sm font-bold">
            Medizinische Freigabe: {report.status === 'BLOCKED' ? 'BLOCKIERT (Überlastung!)' : report.status === 'WARNING' ? 'Warnung' : 'Alles im grünen Bereich'}
            <span className="ml-3 font-normal opacity-80">Verletzungsrisiko: {report.injuryRiskPercent}% • Wochen-Frische: {report.weeklyFreshnessDelta >= 0 ? '+' : ''}{report.weeklyFreshnessDelta}</span>
          </div>
          <p>{report.physioAdvice}</p>
          <p className="opacity-90">{report.doctorAdvice}</p>
        </div>
      </div>

      {/* Mon - Fri Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {TRAINING_DAYS.map((day) => {
          const focus = club.trainingPlan[day];
          const impact = TRAINING_LOAD_IMPACT[focus];
          const blocked = report.blockedDays.includes(day);
          return (
            <div
              key={day}
              className={`bg-slate-900 rounded-2xl p-4 border flex flex-col gap-3 ${
                blocked ? 'border-rose-500/70' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-black text-white">{day}</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded ${
                  impact.freshness > 0
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : impact.freshness <= -7
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-slate-800 text-slate-300'
                }`}>
                  {impact.freshness > 0 ? `+${impact.freshness}` : impact.freshness} Frische
                </span>
              </div>

              <select
                value={focus}
                onChange={(e) => setDayFocus(day, e.target.value as TrainingFocus)}
                className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white"
              >
                {ALL_TRAINING_FOCUSES.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>

              <div className="text-[11px] text-slate-400">
                Schwerpunkt: <span className="text-emerald-300 font-semibold">{impact.attrBoost}</span>
              </div>
              {blocked && (
                <div className="text-[10px] font-bold text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded px-2 py-1">
                  Durch Teamarzt auf Regeneration gesetzt
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Low Freshness Warning List */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-3">Belastungsstatus (niedrigste Frischewerte zuerst)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {club.rosterIds
            .map((id) => gameState.players[id])
            .filter(Boolean)
            .sort((a, b) => a.freshness - b.freshness)
            .slice(0, 9)
            .map((p) => (
              <div key={p.id} className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-emerald-300 mr-1.5">{p.primaryPosition}</span>
                  <span className="font-semibold text-white">{p.firstName} {p.lastName}</span>
                </div>
                <span className={`font-black ${p.freshness < 55 ? 'text-rose-400' : p.freshness < 72 ? 'text-amber-300' : 'text-emerald-400'}`}>
                  {p.freshness}%
                </span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

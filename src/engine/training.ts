import type {
  Club,
  DayTrainingSchedule,
  GameState,
  MedicalReport,
  Player,
  StaffMember,
  TrainingDay,
  TrainingFocus,
  WeeklyTrainingPlan,
  WeeklyTrainingTimetable,
} from '../types';
import { TRAINING_DAYS } from '../types';

export const TRAINING_LOAD_IMPACT: Record<TrainingFocus, { freshness: number; attrBoost: string; injuryFactor: number }> = {
  Dribbling: { freshness: -4, attrBoost: 'DRI', injuryFactor: 1.0 },
  Passen: { freshness: -3, attrBoost: 'PAS', injuryFactor: 0.8 },
  Schuss: { freshness: -4, attrBoost: 'SHO', injuryFactor: 1.1 },
  Pressing: { freshness: -7, attrBoost: 'PAC / PHY', injuryFactor: 1.8 },
  Defensivarbeit: { freshness: -5, attrBoost: 'DEF', injuryFactor: 1.2 },
  Athletik: { freshness: -8, attrBoost: 'PAC / PHY', injuryFactor: 2.0 },
  Standards: { freshness: -2, attrBoost: 'PAS / SHO', injuryFactor: 0.5 },
  Frei: { freshness: +9, attrBoost: 'Energie +', injuryFactor: 0.2 },
};

function getSafeImpact(focus: string): { freshness: number; attrBoost: string; injuryFactor: number } {
  if (focus === 'Regeneration') return TRAINING_LOAD_IMPACT.Frei;
  return TRAINING_LOAD_IMPACT[focus as TrainingFocus] ?? TRAINING_LOAD_IMPACT.Frei;
}

export function buildTimetableFromPlan(plan: WeeklyTrainingPlan): WeeklyTrainingTimetable {
  const out = {} as WeeklyTrainingTimetable;
  for (const day of TRAINING_DAYS) {
    const raw = (plan[day] as string) === 'Regeneration' ? 'Frei' : plan[day];
    const focus = (TRAINING_LOAD_IMPACT[raw] ? raw : 'Frei') as TrainingFocus;
    const afternoon: TrainingFocus = focus === 'Frei' ? 'Frei' : focus === 'Athletik' || focus === 'Pressing' ? 'Passen' : 'Standards';
    const sched: DayTrainingSchedule = [
      { slot: 'Vormittag', timeLabel: '10:00–12:00', hours: 2, focus },
      { slot: 'Nachmittag', timeLabel: '15:00–17:00', hours: 2, focus: afternoon },
    ];
    out[day] = sched;
  }
  return out;
}

export function syncPlanFromTimetable(timetable: WeeklyTrainingTimetable): WeeklyTrainingPlan {
  const plan = {} as WeeklyTrainingPlan;
  for (const day of TRAINING_DAYS) {
    const [am, pm] = timetable[day];
    if (am.focus === 'Frei' && pm.focus === 'Frei') {
      plan[day] = 'Frei';
    } else if (am.focus === 'Frei') {
      plan[day] = pm.focus;
    } else {
      plan[day] = am.focus;
    }
  }
  return plan;
}

export function getWeeklyTrainingHours(timetable: WeeklyTrainingTimetable): number {
  let total = 0;
  for (const day of TRAINING_DAYS) {
    for (const block of timetable[day]) {
      if (block.focus !== 'Frei') total += block.hours;
    }
  }
  return total;
}

function findStaffByRole(club: Club, staffMap: Record<string, StaffMember>, role: StaffMember['role']): StaffMember | undefined {
  return club.staffIds.map((id) => staffMap[id]).find((s) => s?.role === role);
}

/**
 * Bewertet den Wochen-Trainingsplan (Mo–Fr) durch Physio & Teamarzt.
 * Warnt bzw. blockiert bei Überlastung!
 */
export function evaluateWeeklyTrainingPlan(
  club: Club,
  playersMap: Record<string, Player>,
  staffMap: Record<string, StaffMember>
): MedicalReport {
  const physio = findStaffByRole(club, staffMap, 'Physio');
  const doctor = findStaffByRole(club, staffMap, 'Teamarzt');
  const athletik = findStaffByRole(club, staffMap, 'Athletiktrainer');

  const physioSkill = physio?.attributes?.fitness ?? physio?.skill ?? 45;
  const doctorSkill = doctor?.attributes?.fitness ?? doctor?.skill ?? 45;
  const athletikSkill = athletik?.attributes?.fitness ?? athletik?.skill ?? 45;

  const physioMitigation = physio ? (physioSkill - 45) * 0.08 : -2;
  const doctorMitigation = doctor ? (doctorSkill - 45) * 0.07 : -2;
  const athletikMitigation = athletik ? (athletikSkill - 45) * 0.05 : -1;

  let rawFreshnessDelta = 0;
  let highIntensityDays = 0;
  let freeDays = 0;
  const blockedDays: TrainingDay[] = [];

  for (const day of TRAINING_DAYS) {
    const tt = club.trainingTimetable?.[day];
    if (tt) {
      const amImp = getSafeImpact(tt[0].focus);
      const pmImp = getSafeImpact(tt[1].focus);
      const dayDelta = (amImp.freshness + pmImp.freshness) * 0.55;
      rawFreshnessDelta += dayDelta;
      if (dayDelta <= -6.5) highIntensityDays++;
      if (tt[0].focus === 'Frei' && tt[1].focus === 'Frei') freeDays++;
    } else {
      const focus = club.trainingPlan[day];
      const impact = getSafeImpact(focus);
      rawFreshnessDelta += impact.freshness;
      if (impact.freshness <= -7) {
        highIntensityDays++;
      }
      if ((focus as string) === 'Frei' || (focus as string) === 'Regeneration') {
        freeDays++;
      }
    }
  }

  const adjustedFreshnessDelta = Math.round(
    rawFreshnessDelta + Math.max(-2, (physioMitigation + athletikMitigation) * 0.7)
  );

  const squadPlayers = club.rosterIds
    .map((id) => playersMap[id])
    .filter((p): p is Player => Boolean(p));

  const avgFreshness =
    squadPlayers.length > 0
      ? squadPlayers.reduce((sum, p) => sum + p.freshness, 0) / squadPlayers.length
      : 80;

  const criticalPlayerIds = squadPlayers.filter((p) => p.freshness < 55).map((p) => p.id);
  const severelyFatiguedCount = squadPlayers.filter((p) => p.freshness < 42).length;

  const injuryRiskPercent = Math.max(
    2,
    Math.min(
      75,
      Math.round(
        8 +
          highIntensityDays * 9 -
          freeDays * 5 +
          Math.max(0, 75 - avgFreshness) * 0.45 -
          doctorMitigation * 1.1
      )
    )
  );

  if ((severelyFatiguedCount >= 3 || avgFreshness < 48) && highIntensityDays >= 2 && freeDays === 0) {
    for (const day of TRAINING_DAYS) {
      if (getSafeImpact(club.trainingPlan[day]).freshness <= -7) {
        blockedDays.push(day);
      }
    }
    return {
      status: 'BLOCKED',
      weeklyFreshnessDelta: adjustedFreshnessDelta,
      injuryRiskPercent,
      physioAdvice: `${physio ? `${physio.firstName} ${physio.lastName}` : 'Physio-Team'}: STOP! Akute Überlastung bei ${severelyFatiguedCount} Spielern. Mindestens einen freien Tag (Frei) einplanen.`,
      doctorAdvice: `${doctor ? `Dr. ${doctor.lastName}` : 'Teamarzt'}: Intensive Einheiten (${blockedDays.join(', ')}) medizinisch gesperrt – hohes Muskelverletzungs-Risiko (${injuryRiskPercent}%).`,
      criticalPlayerIds,
      blockedDays,
    };
  }

  if (highIntensityDays >= 3 || adjustedFreshnessDelta <= -16 || criticalPlayerIds.length >= 4) {
    return {
      status: 'WARNING',
      weeklyFreshnessDelta: adjustedFreshnessDelta,
      injuryRiskPercent,
      physioAdvice: `${physio ? `${physio.firstName} ${physio.lastName}` : 'Physio-Team'}: Hohe Belastung erkannt. Ein zusätzlicher freier Tag (Frei) schützt die Energie.`,
      doctorAdvice: `${doctor ? `Dr. ${doctor.lastName}` : 'Teamarzt'}: Verletzungsrisiko liegt bei ${injuryRiskPercent}%. Bitte Fitnesswerte unter 55% beobachten.`,
      criticalPlayerIds,
      blockedDays: [],
    };
  }

  return {
    status: 'OK',
    weeklyFreshnessDelta: adjustedFreshnessDelta,
    injuryRiskPercent,
    physioAdvice: `${physio ? `${physio.firstName} ${physio.lastName}` : 'Physio-Team'}: Gute Belastungssteuerung. Mannschaft behält hohe Energie.`,
    doctorAdvice: `${doctor ? `Dr. ${doctor.lastName}` : 'Teamarzt'}: Medizinisch grünes Licht (${injuryRiskPercent}% Verletzungsrisiko).`,
    criticalPlayerIds,
    blockedDays: [],
  };
}

/**
 * Wendet den Wochen-Trainingsplan an:
 * - Aktualisiert Frische, Form und Verletzungsrekonvaleszenz
 * - Entwickelt Spieler behutsam in Richtung ihres unsichtbaren Potenzials!
 */
export function applyWeeklyTraining(state: GameState, clubId: string): GameState {
  const club = state.clubs[clubId];
  if (!club) return state;

  const report = evaluateWeeklyTrainingPlan(club, state.players, state.staff);
  const trainer = findStaffByRole(club, state.staff, 'Trainer');
  const youthCoach = findStaffByRole(club, state.staff, 'Jugendcoach');
  const doctor = findStaffByRole(club, state.staff, 'Teamarzt');

  const players = { ...state.players };

  // Deterministic pseudo-random per week
  let seed = state.currentMatchday * 997 + club.name.length * 37;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p) continue;

    // Heal injuries based on rehabIntensity (Konservativ / Standard / Forciert)
    const rehab = p.rehabIntensity ?? 'Standard';
    const baseHeal = doctor && (doctor.attributes?.fitness ?? doctor.skill) >= 65 ? 8 : 7;
    const healDays =
      rehab === 'Forciert'
        ? Math.round(baseHeal * 1.4)
        : rehab === 'Konservativ'
          ? Math.max(4, baseHeal - 2)
          : baseHeal;

    let injuryDays = p.injuryDaysRemaining;
    let matchRust = p.matchRust ?? 0;
    let injuryProneUntil = p.recentInjuryProneUntilMatchday;

    if (injuryDays > 0) {
      injuryDays = Math.max(0, injuryDays - healDays);
      matchRust = Math.min(100, matchRust + (rehab === 'Konservativ' ? 5 : 9));
      if (injuryDays === 0 && rehab === 'Forciert') {
        injuryProneUntil = state.currentMatchday + 4;
        if (nextRand() < 0.18) {
          injuryDays = 10; // Rückfall!
        }
      }
    } else {
      matchRust = Math.max(0, matchRust - 10);
    }
    let suspension = p.suspensionMatches;

    // Apply energy delta (blocked days count as Frei!)
    let weeklyDelta = 0;
    for (const day of TRAINING_DAYS) {
      if (report.blockedDays.includes(day)) {
        weeklyDelta += TRAINING_LOAD_IMPACT.Frei.freshness * 0.45;
      } else if (club.trainingTimetable?.[day]) {
        const [am, pm] = club.trainingTimetable[day];
        weeklyDelta += ((getSafeImpact(am.focus).freshness + getSafeImpact(pm.focus).freshness) * 0.5) * 0.45;
      } else {
        weeklyDelta += getSafeImpact(club.trainingPlan[day]).freshness * 0.45;
      }
    }
    const freshness = Math.max(28, Math.min(100, Math.round(p.freshness + weeklyDelta + 5))); // weekend recovery included

    // Rare training injury if warning/blocked
    if (injuryDays === 0 && nextRand() * 100 < report.injuryRiskPercent * 0.08) {
      injuryDays = 7 + Math.floor(nextRand() * 14);
    }

    // Attribute growth towards hidden potential
    const attrs = { ...p.attributes };
    if (p.attributes.overall < p.potential && injuryDays === 0) {
      const coachSkill =
        p.age <= 21
          ? (youthCoach?.attributes?.jugend ?? youthCoach?.skill ?? trainer?.attributes?.jugend ?? trainer?.skill ?? 50)
          : (trainer?.attributes?.taktik ?? trainer?.skill ?? 50);
      const ageFactor = p.age <= 20 ? 1.5 : p.age <= 23 ? 1.0 : p.age <= 26 ? 0.45 : 0.1;
      const growthChance = (0.04 + coachSkill / 1200) * ageFactor * (p.isWonderkid ? 1.5 : 1.0);
      if (nextRand() < growthChance) {
        attrs.overall = Math.min(p.potential, attrs.overall + 1);
        const focusList = Object.values(club.trainingPlan);
        const picked = focusList[Math.floor(nextRand() * focusList.length)];
        if (picked === 'Dribbling') attrs.dribbling = Math.min(99, attrs.dribbling + 1);
        else if (picked === 'Passen') attrs.passing = Math.min(99, attrs.passing + 1);
        else if (picked === 'Schuss') attrs.shooting = Math.min(99, attrs.shooting + 1);
        else if (picked === 'Defensivarbeit') attrs.defending = Math.min(99, attrs.defending + 1);
        else if (picked === 'Pressing' || picked === 'Athletik') {
          attrs.pace = Math.min(99, attrs.pace + 1);
          attrs.physical = Math.min(99, attrs.physical + 1);
        }
      }
    }

    players[pid] = {
      ...p,
      attributes: attrs,
      freshness,
      matchRust,
      recentInjuryProneUntilMatchday: injuryProneUntil,
      injuryDaysRemaining: injuryDays,
      suspensionMatches: suspension,
      form: Math.max(40, Math.min(95, Math.round(p.form + (nextRand() - 0.48) * 3))),
    };
  }

  return {
    ...state,
    players,
  };
}

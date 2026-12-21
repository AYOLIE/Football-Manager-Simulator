import type {
  Club,
  DayTrainingSchedule,
  GameState,
  MedicalReport,
  Player,
  StaffMember,
  TrainingCampOption,
  TrainingDay,
  TrainingFocus,
  WeeklyTrainingPlan,
  WeeklyTrainingTimetable,
} from '../types';
import { TRAINING_DAYS } from '../types';

export const AVAILABLE_TRAINING_CAMPS: readonly TrainingCampOption[] = [
  {
    id: 'camp-sum-local',
    name: 'Sportschule Grünwald',
    location: 'Süddeutschland',
    window: 'SOMMER',
    cost: 45000,
    freshnessDelta: 8,
    formDelta: 5,
    cohesionDelta: 7,
    injuryRiskPercent: 5,
    summary: 'Ruhiges Sommer-Camp für Grundlagen, Teamgeist & schnelle Eingewöhnung.',
  },
  {
    id: 'camp-sum-alps',
    name: 'Höhentraining Zillertal',
    location: 'Österreich',
    window: 'SOMMER',
    cost: 120000,
    freshnessDelta: 12,
    formDelta: 8,
    cohesionDelta: 10,
    injuryRiskPercent: 11,
    summary: 'Maximale Fitness & Teamchemie, aber spürbares Muskelverletzungs-Risiko.',
  },
  {
    id: 'camp-win-mallorca',
    name: 'Winter-Camp Sonnenküste',
    location: 'Spanien',
    window: 'WINTER',
    cost: 95000,
    freshnessDelta: 10,
    formDelta: 7,
    cohesionDelta: 8,
    injuryRiskPercent: 7,
    summary: 'Perfekte Rasenbedingungen im Januar – ideal nach der Winterpause.',
  },
  {
    id: 'camp-win-short',
    name: 'Intensivwoche Halle & Platz',
    location: 'Inland',
    window: 'WINTER',
    cost: 38000,
    freshnessDelta: 6,
    formDelta: 5,
    cohesionDelta: 5,
    injuryRiskPercent: 12,
    summary: 'Günstige Winter-Vorbereitung mit erhöhter Belastung auf Kunstrasen.',
  },
];

export function bookTrainingCamp(
  state: GameState,
  campId: string
): { state: GameState; error?: string; injuredPlayerName?: string } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const camp = AVAILABLE_TRAINING_CAMPS.find((c) => c.id === campId);
  if (!camp) return { state, error: 'Trainingslager nicht gefunden.' };

  const inSummerWindow = state.currentMatchday >= 1 && state.currentMatchday <= 4;
  const inWinterWindow = state.currentMatchday >= 17 && state.currentMatchday <= 20;
  if (camp.window === 'SOMMER' && !inSummerWindow) {
    return { state, error: 'Sommer-Trainingslager nur an Spieltag 1–4 buchbar.' };
  }
  if (camp.window === 'WINTER' && !inWinterWindow) {
    return { state, error: 'Winter-Trainingslager nur an Spieltag 17–20 buchbar.' };
  }

  const tc = state.trainingCamps ?? { history: [] };
  if (camp.window === 'SOMMER' && tc.lastSummerSeason === state.seasonStartYear) {
    return { state, error: 'Sommer-Trainingslager wurde diese Saison bereits absolviert.' };
  }
  if (camp.window === 'WINTER' && tc.lastWinterSeason === state.seasonStartYear) {
    return { state, error: 'Winter-Trainingslager wurde diese Saison bereits absolviert.' };
  }
  if (club.transferBudget < camp.cost) {
    return { state, error: `Nicht genug Budget (benötigt ${camp.cost.toLocaleString('de-DE')} €).` };
  }

  const players = { ...state.players };
  for (const pid of club.rosterIds) {
    const p = players[pid];
    if (!p) continue;
    players[pid] = {
      ...p,
      freshness: Math.min(100, p.freshness + camp.freshnessDelta),
      form: Math.min(96, p.form + camp.formDelta),
      morale: Math.min(100, p.morale + 4),
      acclimationWeeksRemaining: Math.max(0, (p.acclimationWeeksRemaining ?? 0) - 3),
    };
  }

  // Deterministic injury roll
  const roll = ((state.currentMatchday * 37 + club.name.length * 13 + camp.cost) % 100);
  let injuredPlayerName: string | undefined;
  if (roll < camp.injuryRiskPercent && club.rosterIds.length > 0) {
    const victimId = club.rosterIds[roll % club.rosterIds.length];
    const victim = players[victimId];
    if (victim && victim.injuryDaysRemaining === 0) {
      players[victimId] = { ...victim, injuryDaysRemaining: 9 };
      injuredPlayerName = `${victim.firstName} ${victim.lastName}`;
    }
  }

  const season = `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`;
  return {
    injuredPlayerName,
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: { ...club, transferBudget: club.transferBudget - camp.cost } },
      players,
      dressingRoom: {
        ...state.dressingRoom,
        cohesion: Math.min(100, (state.dressingRoom?.cohesion ?? 75) + camp.cohesionDelta),
      },
      trainingCamps: {
        activeCampName: camp.name,
        lastSummerSeason: camp.window === 'SOMMER' ? state.seasonStartYear : tc.lastSummerSeason,
        lastWinterSeason: camp.window === 'WINTER' ? state.seasonStartYear : tc.lastWinterSeason,
        history: [
          {
            season,
            window: camp.window,
            name: camp.name,
            cost: camp.cost,
            effectSummary: `Fitness +${camp.freshnessDelta}, Form +${camp.formDelta}, Chemie +${camp.cohesionDelta}${injuredPlayerName ? ` (Blessur: ${injuredPlayerName})` : ''}`,
          },
          ...tc.history,
        ].slice(0, 12),
      },
      logbook: [
        {
          id: `log-camp-${Date.now()}`,
          date: state.currentDate,
          season,
          category: 'KARRIERE',
          title: `Trainingslager: ${camp.name}`,
          description: `${camp.window}-Camp (${camp.location}) für ${camp.cost.toLocaleString('de-DE')} €. Effekte: Fitness +${camp.freshnessDelta}, Form +${camp.formDelta}, Chemie +${camp.cohesionDelta}.${injuredPlayerName ? ` Leichte Verletzung bei ${injuredPlayerName}.` : ''}`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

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

export function ensureThreeSlotDay(sched: DayTrainingSchedule | undefined, fallbackFocus: TrainingFocus = 'Frei'): DayTrainingSchedule {
  if (!sched || sched.length === 0) {
    return [
      { slot: 'Vormittag', timeLabel: '09:30–11:30', hours: 2, focus: fallbackFocus },
      { slot: 'Nachmittag', timeLabel: '14:30–16:30', hours: 2, focus: fallbackFocus },
      { slot: 'Abend', timeLabel: '18:30–20:00', hours: 1.5, focus: 'Frei' },
    ];
  }
  const hasEvening = sched.some((b) => b.slot === 'Abend');
  if (hasEvening) return sched;
  return [
    ...sched,
    { slot: 'Abend', timeLabel: '18:30–20:00', hours: 1.5, focus: 'Frei' },
  ];
}

export function buildTimetableFromPlan(plan: WeeklyTrainingPlan): WeeklyTrainingTimetable {
  const out = {} as WeeklyTrainingTimetable;
  for (const day of TRAINING_DAYS) {
    const raw = (plan[day] as string) === 'Regeneration' ? 'Frei' : plan[day];
    const focus = (TRAINING_LOAD_IMPACT[raw] ? raw : 'Frei') as TrainingFocus;
    const afternoon: TrainingFocus = focus === 'Frei' ? 'Frei' : focus === 'Athletik' || focus === 'Pressing' ? 'Passen' : 'Standards';
    const sched: DayTrainingSchedule = [
      { slot: 'Vormittag', timeLabel: '09:30–11:30', hours: 2, focus },
      { slot: 'Nachmittag', timeLabel: '14:30–16:30', hours: 2, focus: afternoon },
      { slot: 'Abend', timeLabel: '18:30–20:00', hours: 1.5, focus: 'Frei' },
    ];
    out[day] = sched;
  }
  return out;
}

export function syncPlanFromTimetable(timetable: WeeklyTrainingTimetable): WeeklyTrainingPlan {
  const plan = {} as WeeklyTrainingPlan;
  for (const day of TRAINING_DAYS) {
    const blocks = timetable[day] ?? [];
    const active = blocks.find((b) => b.focus !== 'Frei');
    plan[day] = active ? active.focus : 'Frei';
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
    if (tt && tt.length > 0) {
      let sum = 0;
      let intenseBlocks = 0;
      let allFree = true;
      for (const b of tt) {
        const imp = getSafeImpact(b.focus);
        sum += imp.freshness * (b.slot === 'Abend' ? 0.85 : 1);
        if (b.focus !== 'Frei') {
          allFree = false;
          if (imp.freshness <= -6) intenseBlocks++;
        }
      }
      const dayDelta = (sum / Math.max(2, tt.length)) * 1.1;
      rawFreshnessDelta += dayDelta;
      if (dayDelta <= -6.5 || intenseBlocks >= 2) highIntensityDays++;
      if (allFree) freeDays++;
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
      } else if (club.trainingTimetable?.[day]?.length) {
        const blocks = club.trainingTimetable[day];
        const avgImp = blocks.reduce((acc, b) => acc + getSafeImpact(b.focus).freshness, 0) / blocks.length;
        weeklyDelta += avgImp * 0.45;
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

    const trainerComm = trainer?.attributes?.kommunikation ?? 50;
    const acclimDecay = trainerComm >= 72 ? 2 : 1;
    const nextAcclimation = Math.max(0, (p.acclimationWeeksRemaining ?? 0) - acclimDecay);

    players[pid] = {
      ...p,
      attributes: attrs,
      freshness,
      matchRust,
      recentInjuryProneUntilMatchday: injuryProneUntil,
      injuryDaysRemaining: injuryDays,
      suspensionMatches: suspension,
      acclimationWeeksRemaining: nextAcclimation,
      form: Math.max(40, Math.min(95, Math.round(p.form + (nextRand() - 0.48) * 3))),
    };
  }

  return {
    ...state,
    players,
  };
}

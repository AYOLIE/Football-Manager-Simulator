export type TrainingDay = 'Mo' | 'Di' | 'Mi' | 'Do' | 'Fr';

export const TRAINING_DAYS: readonly TrainingDay[] = ['Mo', 'Di', 'Mi', 'Do', 'Fr'] as const;

export type TrainingFocus =
  | 'Dribbling'
  | 'Passen'
  | 'Schuss'
  | 'Pressing'
  | 'Defensivarbeit'
  | 'Athletik'
  | 'Positionsspiel'
  | 'Frei';

export const ALL_TRAINING_FOCUSES: readonly TrainingFocus[] = [
  'Dribbling',
  'Passen',
  'Schuss',
  'Pressing',
  'Defensivarbeit',
  'Athletik',
  'Positionsspiel',
  'Frei',
] as const;

export type WeeklyTrainingPlan = Record<TrainingDay, TrainingFocus>;

export type TrainingSlotName = 'Vormittag' | 'Nachmittag' | 'Abend';

export interface TrainingSessionBlock {
  slot: TrainingSlotName;
  timeLabel: string;
  hours: number;
  focus: TrainingFocus;
}

export type DayTrainingSchedule = TrainingSessionBlock[];

export type WeeklyTrainingTimetable = Record<TrainingDay, DayTrainingSchedule>;

export interface MedicalReport {
  status: 'OK' | 'WARNING' | 'BLOCKED';
  weeklyFreshnessDelta: number;
  injuryRiskPercent: number;
  physioAdvice: string;
  doctorAdvice: string;
  criticalPlayerIds: string[];
  blockedDays: TrainingDay[];
}

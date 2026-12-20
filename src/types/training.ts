export type TrainingDay = 'Mo' | 'Di' | 'Mi' | 'Do' | 'Fr';

export const TRAINING_DAYS: readonly TrainingDay[] = ['Mo', 'Di', 'Mi', 'Do', 'Fr'] as const;

export type TrainingFocus =
  | 'Dribbling'
  | 'Passen'
  | 'Schuss'
  | 'Pressing'
  | 'Defensivarbeit'
  | 'Athletik'
  | 'Standards'
  | 'Regeneration';

export const ALL_TRAINING_FOCUSES: readonly TrainingFocus[] = [
  'Dribbling',
  'Passen',
  'Schuss',
  'Pressing',
  'Defensivarbeit',
  'Athletik',
  'Standards',
  'Regeneration',
] as const;

export type WeeklyTrainingPlan = Record<TrainingDay, TrainingFocus>;

export interface MedicalReport {
  status: 'OK' | 'WARNING' | 'BLOCKED';
  weeklyFreshnessDelta: number;
  injuryRiskPercent: number;
  physioAdvice: string;
  doctorAdvice: string;
  criticalPlayerIds: string[];
  blockedDays: TrainingDay[];
}

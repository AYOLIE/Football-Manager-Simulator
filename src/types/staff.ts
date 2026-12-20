export type StaffRole =
  | 'Trainer'
  | 'Athletiktrainer'
  | 'Physio'
  | 'Teamarzt'
  | 'Scout'
  | 'Sportdirektor'
  | 'Jugendleiter'
  | 'Jugendcoach'
  | 'Jugendscout';

export const ALL_STAFF_ROLES: readonly StaffRole[] = [
  'Trainer',
  'Athletiktrainer',
  'Physio',
  'Teamarzt',
  'Scout',
  'Sportdirektor',
  'Jugendleiter',
  'Jugendcoach',
  'Jugendscout',
] as const;

export interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  nationalityCode: string;
  role: StaffRole;
  clubId: string | null;
  skill: number;
  tacticalOrMedicalSkill: number;
  salary: number;
  contractUntil: number;
  specialty: string;
}

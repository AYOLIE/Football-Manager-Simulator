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

export const STAFF_ROLE_STAT_LABELS: Record<StaffRole, readonly [string, string, string]> = {
  Trainer: ['Taktik & System', 'Spielerentwicklung', 'Kabinenführung'],
  Athletiktrainer: ['Ausdauer & Kraft', 'Belastungssteuerung', 'Schnelligkeit'],
  Physio: ['Physiotherapie', 'Regenerationstempo', 'Verletzungsprävention'],
  Teamarzt: ['Diagnostik', 'Sportmedizin', 'Reha-Sicherheit'],
  Scout: ['Spielerbewertung', 'Marktnetzwerk', 'Potenzialblick'],
  Sportdirektor: ['Verhandlungsgeschick', 'Transfermarkt', 'Vertragsplanung'],
  Jugendleiter: ['Akademie-Konzept', 'Talentsichtung', 'Strukturführung'],
  Jugendcoach: ['Technikschulung', 'Jugendtraining', 'Persönlichkeitsentwicklung'],
  Jugendscout: ['Nachwuchssichtung', 'Entwicklungsprognose', 'Regionalkontakte'],
};

export interface StaffSubAttributes {
  taktik: number;
  jugend: number;
  fitness: number;
  kommunikation: number;
}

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
  attributes: StaffSubAttributes;
  roleAttributes?: Record<string, number>;
  salary: number;
  contractUntil: number;
  specialty: string;
  qualificationLabel?: string;
  experienceYears?: number;
  minClubReputation?: number;
}

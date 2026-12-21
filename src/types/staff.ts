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
  Trainer: ['Taktik', 'Spielentwicklung', 'Menschenführung'],
  Athletiktrainer: ['Kondition', 'Belastungssteuerung', 'Schnelligkeit'],
  Physio: ['Physiotherapie', 'Reha-Tempo', 'Prävention'],
  Teamarzt: ['Diagnostik', 'Sportmedizin', 'Rückfall-Schutz'],
  Scout: ['Spielerbewertung', 'Netzwerk', 'Potenzialblick'],
  Sportdirektor: ['Verhandlung', 'Marktkenntnis', 'Vertragsgeschick'],
  Jugendleiter: ['Nachwuchskonzept', 'Talenterkennung', 'Akademie-Leitung'],
  Jugendcoach: ['Jugendtraining', 'Technikschulung', 'Charakterformung'],
  Jugendscout: ['U19-Sichtung', 'Potenzialprognose', 'Regionale Kontakte'],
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
}

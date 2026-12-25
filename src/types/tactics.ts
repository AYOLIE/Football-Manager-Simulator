import type { PlayerPosition } from './player';

export type FormationName =
  | '4-3-3'
  | '4-2-3-1'
  | '3-5-2'
  | '5-3-2'
  | '4-4-2'
  | '4-1-4-1'
  | '3-4-2-1'
  | '4-3-2-1'
  | '5-4-1'
  | '4-2-2-2';

export interface FormationSlot {
  slotId: string;
  label: string;
  requiredPosition: PlayerPosition;
  x: number;
  y: number;
}

export type TacticalStyle =
  | 'Ausgewogen'
  | 'Gegenpressing'
  | 'Ballbesitz'
  | 'Konter'
  | 'Abwehrriegel'
  | 'Flügelspiel';

export type PressingIntensity = 'Niedrig' | 'Normal' | 'Hoch' | 'Extrem';
export type TempoSetting = 'Geduldig' | 'Normal' | 'Schnell';
export type PassingRisk = 'Sicher' | 'Ausgewogen' | 'Direkt';
export type DefensiveLine = 'Tief' | 'Normal' | 'Hoch';
export type TacklingIntensity = 'Vorsichtig' | 'Normal' | 'Hart';

export type ClubPhilosophy =
  | 'Keine Vorgabe'
  | 'Gegenpressing'
  | 'Ballbesitz'
  | 'Konter'
  | 'Jugendforderung'
  | 'Defensivkultur';

export interface TacticsSetup {
  formation: FormationName;
  style: TacticalStyle;
  pressing?: PressingIntensity;
  tempo?: TempoSetting;
  passingRisk?: PassingRisk;
  defensiveLine?: DefensiveLine;
  tackling?: TacklingIntensity;
  lineup: Record<string, string | null>;
  bench: string[];
  captainId: string | null;
  viceCaptainId?: string | null;
  formationFamiliarity?: Partial<Record<FormationName, number>>;
}

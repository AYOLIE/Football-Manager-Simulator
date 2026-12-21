export type PlayerPosition =
  | 'TW'
  | 'LV'
  | 'IV'
  | 'RV'
  | 'ZDM'
  | 'ZM'
  | 'ZOM'
  | 'LM'
  | 'RM'
  | 'LF'
  | 'RF'
  | 'ST';

export interface PlayerAttributes {
  overall: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
}

export type AttributeKey = keyof PlayerAttributes;

export type AttributeRange = [number, number];

export type ScoutingStatus = 'UNSCOUTED' | 'IN_PROGRESS' | 'SCOUTED';

export type PotentialAssessment =
  | 'Solider Profi'
  | 'Gutes Entwicklungspotenzial'
  | 'Top-Talent'
  | 'Wunderkind';

export interface ScoutingIntel {
  status: ScoutingStatus;
  progress: number;
  assignedScoutId: string | null;
  estimatedRanges: Record<AttributeKey, AttributeRange>;
  potentialAssessment?: PotentialAssessment;
  lastUpdatedDate?: string;
}

export interface DisplayedAttribute {
  exact?: number;
  range?: AttributeRange;
  label: string;
  isFogged: boolean;
}

export type DisplayedPlayerCard = Record<AttributeKey, DisplayedAttribute>;

export interface PlayerSeasonStats {
  appearances: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  yellowCards: number;
  yellowRedCards: number;
  redCards: number;
  minutesPlayed: number;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  nationalityCode: string;
  clubId: string | null;
  primaryPosition: PlayerPosition;
  positions: PlayerPosition[];
  attributes: PlayerAttributes;
  /** Verstecktes maximales Overall — darf NIEMALS numerisch im UI angezeigt werden! */
  potential: number;
  isWonderkid: boolean;
  marketValue: number;
  salary: number;
  contractUntil: number;
  releaseClause?: number;
  loanedFromClubId?: string;
  loanReturnDate?: string;
  transferListed?: boolean;
  loanListed?: boolean;
  matchRust?: number;
  rehabIntensity?: 'Konservativ' | 'Standard' | 'Forciert';
  recentInjuryProneUntilMatchday?: number;
  guaranteedStarter?: boolean;
  acclimationWeeksRemaining?: number;
  acclimationNote?: string;
  preContract?: {
    targetClubId: string;
    salaryYearly: number;
    contractYears: number;
    signedDate: string;
  };
  form: number;
  freshness: number;
  morale: number;
  injuryDaysRemaining: number;
  suspensionMatches: number;
  seasonStats: PlayerSeasonStats;
  scoutingByClub: Record<string, ScoutingIntel>;
}

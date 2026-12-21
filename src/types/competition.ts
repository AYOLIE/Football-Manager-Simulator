export type RegionalligaGroup = 'Nord' | 'Nordost' | 'West' | 'Südwest' | 'Bayern';

export interface PromotionRelegationRule {
  leagueId: string;
  directPromotionCount: number;
  promotionPlayoffRanks: number[];
  promotionTargetLeagueId: string | null;
  directRelegationCount: number;
  relegationPlayoffRanks: number[];
  relegationTargetLeagueIds: string[];
  disallowReserveTeams: boolean;
  regionalligaChampionMode?: 'DIRECT' | 'PLAYOFF_ROTATION';
}

export interface DfbPokalQualificationRule {
  includeAllTier1: boolean;
  includeAllTier2: boolean;
  liga3DirectSlots: number;
  regionalligaDirectSlotsPerGroup: Record<RegionalligaGroup, number>;
  verbandspokalExtraSlots: number;
  disallowReserveTeams: boolean;
}

export interface TournamentGroup {
  id: string;
  name: string;
  teamIds: string[];
  table: LeagueStandingRow[];
}

export interface LeagueStandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  form: ('W' | 'D' | 'L')[];
}

export interface Fixture {
  id: string;
  competitionId: string;
  matchday: number;
  date: string;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeScore: number | null;
  awayScore: number | null;
  isLowerTierHomeRightApplied?: boolean;
  decidedBy?: 'REGULAR' | 'EXTRA_TIME' | 'PENALTIES';
  penaltyHome?: number;
  penaltyAway?: number;
  groupId?: string;
}

export interface League {
  id: string;
  name: string;
  countryCode: string;
  tier: number;
  regionalligaGroup?: RegionalligaGroup;
  isPlayable: boolean;
  isBackgroundSimulated: boolean;
  clubIds: string[];
  rules: PromotionRelegationRule;
  table: LeagueStandingRow[];
  fixtures: Fixture[];
  pointsDeductions?: Record<string, number>;
  euroSlots: {
    cl: number;
    el: number;
    ecl: number;
  };
}

export type TournamentType =
  | 'DFB_POKAL'
  | 'CHAMPIONS_LEAGUE'
  | 'EUROPA_LEAGUE'
  | 'CONFERENCE_LEAGUE'
  | 'DFL_SUPERCUP'
  | 'UEFA_SUPERCUP'
  | 'CLUB_WORLD_CUP'
  | 'WM_QUALI'
  | 'WM'
  | 'EM'
  | 'COPA_AMERICA'
  | 'AFRIKA_CUP'
  | 'ASIEN_CUP';

export interface TournamentRound {
  id: string;
  name: string;
  date: string;
  fixtures: Fixture[];
  completed: boolean;
}

export interface Tournament {
  id: string;
  name: string;
  type: TournamentType;
  isNationalTeam: boolean;
  lowerTierHasHomeRight: boolean;
  participantIds: string[];
  stage?: 'GROUP_OR_LEAGUE' | 'KNOCKOUT' | 'COMPLETED';
  groups?: TournamentGroup[];
  leaguePhaseTable?: LeagueStandingRow[];
  rounds: TournamentRound[];
  currentRoundIndex?: number;
  winnerId: string | null;
}

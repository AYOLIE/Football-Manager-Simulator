import type { MatchWeatherInfo, RefereeProfile } from './features';

export type MatchSpeed = '1x' | '2x' | '5x' | 'Sofort';

export type MatchEventType =
  | 'KICKOFF'
  | 'GOAL'
  | 'OWN_GOAL'
  | 'ASSIST'
  | 'OFFSIDE'
  | 'YELLOW_CARD'
  | 'YELLOW_RED_CARD'
  | 'RED_CARD'
  | 'WOODWORK'
  | 'INJURY'
  | 'SUBSTITUTION'
  | 'HALFTIME'
  | 'FULLTIME'
  | 'INTERVENTION';

export type LiveInterventionType =
  | 'SUBSTITUTE'
  | 'TIME_WASTING'
  | 'ALL_OUT_ATTACK'
  | 'PARK_THE_BUS'
  | 'CAPTAIN_SPEECH';

export interface MatchEvent {
  id: string;
  minute: number;
  type: MatchEventType;
  clubId?: string;
  primaryPlayerId?: string;
  secondaryPlayerId?: string;
  text: string;
}

export type LiveMatchMode = 'NORMAL' | 'TIME_WASTING' | 'ALL_OUT_ATTACK' | 'PARK_THE_BUS';
export type HalftimeTalkType = 'AUFBAUEN' | 'WACHRUETTELN' | 'RUHE_BEWAHREN';

export interface LiveMatchModifier {
  homeMode: LiveMatchMode;
  awayMode: LiveMatchMode;
  homeMoraleBoostUsed: boolean;
  awayMoraleBoostUsed: boolean;
  homeSubsUsed: number;
  awaySubsUsed: number;
  homeSubSlotsUsed?: number;
  awaySubSlotsUsed?: number;
  homeLastSubMinute?: number;
  awayLastSubMinute?: number;
  homeInjuryExceptionUsed?: boolean;
  awayInjuryExceptionUsed?: boolean;
  homeHalftimeTalk?: HalftimeTalkType;
  awayHalftimeTalk?: HalftimeTalkType;
}

export interface LiveMatchSession {
  fixtureId: string;
  competitionId: string;
  competitionName: string;
  minute: number;
  isFinished: boolean;
  homeClubId: string;
  awayClubId: string;
  homeScore: number;
  awayScore: number;
  homeShots: number;
  awayShots: number;
  homePossession: number;
  events: MatchEvent[];
  modifiers: LiveMatchModifier;
  activeHomeLineup: string[];
  activeAwayLineup: string[];
  sentOffPlayerIds: string[];
  yellowCardedPlayerIds: string[];
  injuredPlayerIds?: string[];
  weather?: MatchWeatherInfo;
  referee?: RefereeProfile;
  introConfirmed?: boolean;
  firstHalfStoppageMinutes?: number;
  secondHalfStoppageMinutes?: number;
  inExtraTime?: boolean;
  halftimeTalkPending?: boolean;
  homeNerveRating?: number;
  awayNerveRating?: number;
}

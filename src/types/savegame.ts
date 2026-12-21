import type { Country } from './country';
import type { Club } from './club';
import type { Player } from './player';
import type { StaffMember } from './staff';
import type { League, Tournament } from './competition';
import type { LiveMatchSession } from './match';
import type { IncomingTransferOffer, NegotiationSession } from './transfer';
import type {
  BoardState,
  JobOffer,
  LogbookEntry,
  ManagerProfile,
  PressConference,
  TrophyEntry,
} from './career';
import type {
  ClubFinanceState,
  ClubHistoryRecords,
  ClubPartnership,
  CupRoundSummary,
  DressingRoomState,
  HallOfFameEntry,
  MediaScandalEvent,
  ProactiveCareerOffer,
  ReserveTeamState,
  RivalryEntry,
  SeasonAwardSummary,
  SponsorState,
  TransferRumor,
  UefaCountryCoefficient,
  YouthAcademyState,
} from './features';

export interface GameSettings {
  autosaveAfterMatchday: boolean;
}

export interface SaveMetadata {
  saveId: string;
  saveName: string;
  managerName: string;
  clubName: string;
  leagueName: string;
  currentDate: string;
  seasonLabel: string;
  matchday: number;
  updatedAt: string;
}

export interface GameState {
  version: string;
  saveId: string;
  saveName: string;
  createdAt: string;
  updatedAt: string;
  currentDate: string;
  seasonStartYear: number;
  currentMatchday: number;
  settings: GameSettings;
  manager: ManagerProfile;
  board: BoardState;
  countries: Record<string, Country>;
  leagues: Record<string, League>;
  tournaments: Record<string, Tournament>;
  clubs: Record<string, Club>;
  players: Record<string, Player>;
  staff: Record<string, StaffMember>;
  freeAgentStaffIds: string[];
  activeLiveMatch: LiveMatchSession | null;
  activeNegotiation: NegotiationSession | null;
  incomingTransferOffers: IncomingTransferOffer[];
  activePressConference: PressConference | null;
  germanJobOffers: JobOffer[];
  logbook: LogbookEntry[];
  trophies: TrophyEntry[];
  watchlistPlayerIds: string[];
  recentCupResults: CupRoundSummary[];
  reserveTeam: ReserveTeamState;
  youthAcademy: YouthAcademyState;
  partnerships: ClubPartnership[];
  rivalries: Record<string, RivalryEntry>;
  clubRecords: ClubHistoryRecords;
  dressingRoom: DressingRoomState;
  activeMediaEvent: MediaScandalEvent | null;
  finances: ClubFinanceState;
  sponsors: SponsorState;
  transferRumors: TransferRumor[];
  uefaCoefficients: UefaCountryCoefficient[];
  careerOffers: ProactiveCareerOffer[];
  seasonAwards: SeasonAwardSummary[];
  hallOfFame: HallOfFameEntry[];
}

export type NavigationTab =
  | 'dashboard'
  | 'kader'
  | 'taktik'
  | 'nachwuchs'
  | 'training'
  | 'transfers'
  | 'finanzen'
  | 'staff'
  | 'tabellen'
  | 'kalender'
  | 'liveticker'
  | 'trophaeen'
  | 'logbuch';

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
  AllTimeClubRow,
  AttendanceFanState,
  ClubFinanceState,
  ClubGovernanceState,
  ClubHistoryRecords,
  ClubPartnership,
  CupRoundSummary,
  DisciplineCase,
  DressingRoomState,
  EngineErrorLogEntry,
  HallOfFameEntry,
  HistoricalMilestoneEntry,
  InboxMessage,
  JerseyDesignConfig,
  MatchPkContext,
  MediaColumnEntry,
  MediaScandalEvent,
  MerchandisingState,
  PreseasonEventsState,
  ProactiveCareerOffer,
  ReserveTeamState,
  RivalryEntry,
  ScoutingRegionIntel,
  SeasonArchiveSnapshot,
  SeasonAwardSummary,
  SponsorState,
  SummerBreakState,
  TrainingCampState,
  TransferRumor,
  UefaCountryCoefficient,
  WishlistProfile,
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
  merchandising?: MerchandisingState;
  trainingCamps?: TrainingCampState;
  attendance?: AttendanceFanState;
  activeDisciplineCase?: DisciplineCase | null;
  scoutingNetwork?: ScoutingRegionIntel[];
  allTimeTable?: AllTimeClubRow[];
  inbox?: InboxMessage[];
  wishlistProfile?: WishlistProfile;
  lastMatchContextForPk?: MatchPkContext | null;
  recentPressQuestionIds?: string[];
  seasonArchive?: SeasonArchiveSnapshot[];
  engineErrorLog?: EngineErrorLogEntry[];
  summerBreak?: SummerBreakState | null;
  jerseyDesign?: JerseyDesignConfig;
  governance?: ClubGovernanceState;
  preseasonEvents?: PreseasonEventsState;
  mediaColumns?: MediaColumnEntry[];
  milestones?: HistoricalMilestoneEntry[];
}

export type NavigationTab =
  | 'dashboard'
  | 'postfach'
  | 'kader'
  | 'taktik'
  | 'nachwuchs'
  | 'training'
  | 'transfers'
  | 'vereine'
  | 'finanzen'
  | 'staff'
  | 'tabellen'
  | 'rekorde'
  | 'kalender'
  | 'liveticker'
  | 'trophaeen'
  | 'logbuch';

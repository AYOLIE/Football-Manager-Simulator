export type SeasonObjective =
  | 'Aufstieg'
  | 'Oberes Drittel'
  | 'Gesichertes Mittelfeld'
  | 'Klassenerhalt';

export interface ManagerProfile {
  name: string;
  age: number;
  nationalityCode: string;
  roleTitle: 'Manager';
  reputation: number;
  currentClubId: string | null;
  nationalTeamCode: string | null;
  isNationalTeamTemporary: boolean;
  nationalSquadPlayerIds: string[];
  exClubCooldownUntilSeason: Record<string, number>;
  careerTitles: string[];
}

export interface BoardUltimatum {
  issuedDate: string;
  reason: string;
  requiredPoints: number;
  matchesRemaining: number;
  pointsCollected: number;
}

export type ObjectiveProgressStatus =
  | 'AUF_KURS'
  | 'WACKELT'
  | 'GEFAEHRDET'
  | 'ERREICHT'
  | 'VERFEHLT';

export interface TieredObjectiveItem {
  tier: 'PFLICHT' | 'WUNSCH' | 'BONUS';
  label: string;
  targetMaxRank?: number;
  targetMinGoalDiff?: number;
  rewardBudget: number;
  rewardConfidence: number;
  rewardReputation: number;
  status: ObjectiveProgressStatus;
}

export interface TieredSeasonObjectives {
  season: string;
  pflicht: TieredObjectiveItem;
  wunsch: TieredObjectiveItem;
  bonus: TieredObjectiveItem;
}

export interface BoardState {
  confidence: number;
  seasonObjective: SeasonObjective;
  activeUltimatum: BoardUltimatum | null;
  budgetWarningIssued: boolean;
  consecutiveWinless: number;
  tieredObjectives?: TieredSeasonObjectives;
}

export interface JobOffer {
  id: string;
  clubId: string;
  leagueId: string;
  offeredTransferBudget: number;
  offeredSalaryBudget: number;
  expectation: SeasonObjective;
  message: string;
}

export type PressPkPhase = 'PRE_MATCH' | 'POST_MATCH' | 'INTRO';
export type PressPkLength = 'KURZ' | 'MITTEL' | 'LANG';
export type PressTriggerTag =
  | 'GENERAL'
  | 'GOALS_3_PLUS'
  | 'GOALS_10_PLUS'
  | 'STOPPAGE_TIME_COMEBACK'
  | 'TRANSFER_RECORD'
  | 'OWN_GOAL'
  | 'RED_CARD'
  | 'WIN_STREAK'
  | 'CRISIS';

export interface PressConferenceQuestionItem {
  id: string;
  question: string;
  triggerTag?: PressTriggerTag;
  options: PressConferenceOption[];
}

export interface PressConferenceOption {
  id: string;
  label: string;
  quote: string;
  moraleDelta: number;
  fanDelta: number;
  boardDelta: number;
}

export interface PressConference {
  id: string;
  occasion: string;
  question: string;
  options: PressConferenceOption[];
  answered: boolean;
  phase?: PressPkPhase;
  optInPending?: boolean;
  declined?: boolean;
  lengthLabel?: PressPkLength;
  questionsQueue?: PressConferenceQuestionItem[];
  currentQuestionIndex?: number;
  totalDeltas?: { morale: number; fans: number; board: number };
}

export type LogbookCategory =
  | 'KARRIERE'
  | 'TRANSFER'
  | 'BOARD'
  | 'TITEL'
  | 'REKORD'
  | 'POKALE_TURNIERE';

export type TrophyIconType = 'SCHALE' | 'POKAL' | 'EUROPA' | 'WELT';

export interface TrophyEntry {
  id: string;
  competitionId: string;
  competitionName: string;
  season: string;
  year: number;
  wonDate: string;
  clubId: string | null;
  clubName: string;
  icon: TrophyIconType;
  customName: string;
  plaqueNote?: string;
}

export interface LogbookEntry {
  id: string;
  date: string;
  season: string;
  category: LogbookCategory;
  title: string;
  description: string;
  clubId?: string;
}

import type { PlayerPosition } from './player';
import type { SeasonObjective } from './career';

export type MatchWeatherType =
  | 'Trocken & Ideal'
  | 'Regen'
  | 'Starkregen & Schlamm'
  | 'Windig'
  | 'Schnee & Frost';

export interface MatchWeatherInfo {
  type: MatchWeatherType;
  temperatureC: number;
  pitchCondition: 'Optimal' | 'Nass' | 'Tief & Schwer' | 'Rutschig';
  summary: string;
}

export interface RefereeProfile {
  id: string;
  name: string;
  strictness: number; // 1..10
  cardTendency: 'Kleinlich' | 'Ausgewogen' | 'Großzügig';
  homeBias: number; // -0.5..+1.1
}

export interface ReserveTeamState {
  unlocked: boolean;
  playerIds: string[];
  played: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  lastResult?: string;
  focus: 'Spielpraxis' | 'Taktik' | 'Physis';
}

export interface YouthProspect {
  id: string;
  firstName: string;
  lastName: string;
  age: number; // 15..19
  team: 'U16' | 'U17' | 'U19';
  nationalityCode: string;
  position: PlayerPosition;
  overall: number;
  potential: number; // Versteckt – im UI nur qualitativ zeigen
  talentLabel: 'Solid' | 'Talentiert' | 'Top-Talent' | 'Goldenes Talent';
  developmentTier?: 'Basis' | 'Förderkader' | 'Elite-Förderung';
  prognosis?: string;
  form: number;
}

export interface YouthAcademyState {
  u17Rank: number;
  u19Rank: number;
  youthCupStage: string;
  isGoldenGeneration: boolean;
  goldenGenSeason?: string;
  scoutingFocus: 'Ausgewogen' | 'Defensiv' | 'Mittelfeld' | 'Offensiv';
  academyLevel?: number; // 1..5 Förderintensität
  weeklyFunding?: number;
  prospects: YouthProspect[];
}

export interface ClubPartnership {
  id: string;
  partnerClubId: string;
  type: 'FARMTEAM_INLAND' | 'KOOPERATION_AUSLAND';
  annualFee: number;
  maxLoans: number;
  loanedPlayerIds: string[];
}

export interface RivalryEntry {
  opponentClubId: string;
  intensity: number; // 0..100
  label: string;
  wins: number;
  draws: number;
  losses: number;
  notes: string[];
}

export interface ClubHistoryRecords {
  biggestWin: { score: string; opponentName: string; date: string } | null;
  biggestLoss: { score: string; opponentName: string; date: string } | null;
  topScorerAllTime: { playerName: string; goals: number; season: string } | null;
  longestUnbeaten: number;
  currentUnbeaten: number;
  recordSigning: { playerName: string; fee: number; date: string } | null;
  recordSale: { playerName: string; fee: number; date: string } | null;
}

export interface LockerClique {
  id: string;
  label: string;
  playerIds: string[];
  mood: number; // 0..100
}

export interface DressingRoomState {
  cohesion: number; // 0..100
  leaderIds: string[];
  troublemakerIds: string[];
  cliques: LockerClique[];
  lastActionMatchday?: number;
  lastTeamDinnerMatchday?: number;
}

export interface MediaScandalOption {
  id: string;
  label: string;
  quote: string;
  moraleDelta: number;
  cohesionDelta: number;
  fanDelta: number;
  boardDelta: number;
  budgetDelta?: number;
}

export interface MediaScandalEvent {
  id: string;
  date: string;
  type: 'KABINEN_LEAK' | 'GERUECHT' | 'TRAINER_DRUCK' | 'SCHIEDSRICHTER_SCHELTE';
  headline: string;
  description: string;
  options: MediaScandalOption[];
  resolved: boolean;
}

export interface InvestorOffer {
  id: string;
  name: string;
  kind: 'Regionaler Mäzen' | 'Strategischer Partner' | 'Rendite-Investor';
  cashInjection: number;
  conditionLabel: string;
  targetObjective?: SeasonObjective;
  boardUltimatumFloor: number;
}

export interface ActiveInvestor {
  name: string;
  kind: InvestorOffer['kind'];
  investedAmount: number;
  conditionLabel: string;
  boardUltimatumFloor: number;
  joinedSeason: string;
}

export interface ClubFinanceState {
  debt: number;
  insolvencyRisk: 'NIEDRIG' | 'ERHÖHT' | 'AKUT';
  transferBanUntilMatchday: number;
  pointsDeductedThisSeason: number;
  activeInvestor: ActiveInvestor | null;
  availableInvestors: InvestorOffer[];
}

export interface SponsorDeal {
  id: string;
  name: string;
  category: 'TRIKOT' | 'STADION' | 'AUSRUESTER';
  tierType?: 'HAUPTSPONSOR' | 'CO_SPONSOR';
  industry?: string;
  annualAmount: number;
  titleBonus: number;
  durationYears?: 1 | 2 | 3;
  promotionBonus?: number;
  relegationPenaltyPercent?: number;
  europeBonus?: number;
  contractUntilSeason: number;
}

export interface SponsorState {
  shirt: SponsorDeal | null;
  stadium: SponsorDeal | null; // Nur Namens-/Bandenvermarktung, KEIN Stadion-Ausbau!
  kit: SponsorDeal | null;
  mainSponsor?: SponsorDeal | null;
  coSponsors?: SponsorDeal[];
  maxCoSponsors?: number;
  availableOffers: SponsorDeal[];
}

export interface TransferRumor {
  id: string;
  date: string;
  playerId: string;
  fromClubId: string | null;
  toClubId: string;
  headline: string;
  isDeadlineDay: boolean;
}

export interface UefaCountryCoefficient {
  countryCode: string;
  seasons: number[];
  total: number;
  slots: {
    cl: number;
    el: number;
    ecl: number;
  };
}

export interface ProactiveCareerOffer {
  id: string;
  kind: 'CLUB' | 'NATIONAL';
  targetId: string;
  title: string;
  buyoutFeeRequired: number;
  salaryBudget: number;
  transferBudget: number;
  expectation: SeasonObjective;
  expiresMatchday: number;
}

export interface CupRoundSummary {
  id: string;
  tournamentId: string;
  tournamentName: string;
  roundName: string;
  date: string;
  headlines: string[];
  userMatchLine?: string;
}

export interface SeasonAwardSummary {
  season: string;
  leagueId: string;
  teamOfTheYearPlayerIds: string[];
  coachOfTheYear: { name: string; clubName: string };
  topTransfer: { playerName: string; clubName: string; note: string };
  flopTransfer: { playerName: string; clubName: string; note: string };
}

export interface HallOfFameEntry {
  id: string;
  season: string;
  title: string;
  subtitle: string;
  category: 'LEGENDE' | 'SAISON' | 'AWARD';
}

export interface MerchItem {
  id: string;
  name: string;
  active: boolean;
  price: number;
  referencePrice: number;
  minPrice: number;
  maxPrice: number;
  isDrop: boolean;
  dropCooldownUntilMatchday?: number;
  unitsSoldSeason: number;
  revenueSeason: number;
}

export interface MerchandisingState {
  brandAwareness: number; // 0..100
  totalRevenueSeason: number;
  lastWeeklyRevenue: number;
  activeCampaignUntilMatchday: number;
  items: MerchItem[];
}

export interface TrainingCampOption {
  id: string;
  name: string;
  location: string;
  window: 'SOMMER' | 'WINTER';
  cost: number;
  freshnessDelta: number;
  formDelta: number;
  cohesionDelta: number;
  injuryRiskPercent: number;
  summary: string;
}

export interface TrainingCampState {
  activeCampName?: string;
  lastSummerSeason?: number;
  lastWinterSeason?: number;
  history: Array<{
    season: string;
    window: 'SOMMER' | 'WINTER';
    name: string;
    cost: number;
    effectSummary: string;
  }>;
}

export interface AttendanceFanState {
  ticketPrice: number;
  avgAttendance: number;
  lastHomeAttendance: number;
  totalTicketRevenueSeason: number;
  moodMode: 'CHOREO' | 'POSITIV' | 'NEUTRAL' | 'UNRUHE' | 'PROTEST';
  lastHeadline: string;
}

export interface DisciplineCase {
  id: string;
  date: string;
  playerId: string;
  severity: 'DISZIPLIN' | 'SKANDAL' | 'DOPING_VERSTOSS';
  headline: string;
  description: string;
  resolved: boolean;
}

export type ScoutingRegion =
  | 'Deutschland'
  | 'Westeuropa'
  | 'Süd- & Osteuropa'
  | 'Südamerika'
  | 'Afrika'
  | 'Asien & Welt';

export interface ScoutingRegionIntel {
  region: ScoutingRegion;
  knowledgeLevel: number; // 0..100
  assignedScoutId: string | null;
  weeklyBudget: number;
}

export interface AllTimeClubRow {
  clubId: string;
  leagueTierSnapshot: number;
  seasons: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  titles: number;
}

export type InboxSenderType = 'VORSTAND' | 'PRESSE' | 'KAPITAEN_SPIELER' | 'BERATER';

export interface InboxReplyOption {
  id: string;
  label: string;
  effectHint?: string;
}

export interface InboxMessage {
  id: string;
  date: string;
  senderType: InboxSenderType;
  senderName: string;
  subject: string;
  body: string;
  read: boolean;
  resolved: boolean;
  relatedPlayerId?: string;
  agentOfferType?: 'FREE_AGENT' | 'UNHAPPY_STAR' | 'LOAN';
  options?: InboxReplyOption[];
}

export interface WishlistProfile {
  desiredPositions: PlayerPosition[];
  maxAge: number;
  focus: 'Soforthilfe' | 'Talente' | 'Ablösefrei';
}

export interface MatchPkContext {
  myGoals: number;
  oppGoals: number;
  opponentName: string;
  score: string;
  hadOwnGoal: boolean;
  hadRedCard: boolean;
  hadStoppageComeback: boolean;
  brokeTransferRecord: boolean;
}

import type { ClubPhilosophy, TacticsSetup } from './tactics';
import type { WeeklyTrainingPlan, WeeklyTrainingTimetable } from './training';

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  countryCode: string;
  leagueId: string;
  tier: number;
  isSelectableStart: boolean;
  primaryColor: string;
  secondaryColor: string;
  badgeUrl?: string;
  stadiumName: string;
  stadiumCapacity: number;
  reputation: number;
  fanApproval: number;
  transferBudget: number;
  salaryBudgetYearly: number;
  rosterIds: string[];
  staffIds: string[];
  tactics: TacticsSetup;
  philosophy?: ClubPhilosophy;
  trainingPlan: WeeklyTrainingPlan;
  trainingTimetable?: WeeklyTrainingTimetable;
}

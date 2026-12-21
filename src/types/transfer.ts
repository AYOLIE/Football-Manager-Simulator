export type PlayingTimePromise =
  | 'Schlüsselspieler'
  | 'Stammspieler'
  | 'Rotationsspieler'
  | 'Ergänzungsspieler'
  | 'Perspektivspieler';

export type TransferDealType = 'BUY' | 'LOAN';

export interface ClubTransferTerms {
  dealType: TransferDealType;
  upfrontFee: number;
  installmentsFee: number;
  installmentsYears: number;
  sellOnPercentage: number;
  loanFee?: number;
  loanBuyOption?: number;
}

export interface AgentContractTerms {
  salaryYearly: number;
  contractYears: number;
  signingBonus: number;
  releaseClause: number | null;
  playingTime: PlayingTimePromise;
  agentFee?: number;
  appearanceBonus?: number;
  goalBonus?: number;
  guaranteedStarter?: boolean;
}

export interface NegotiationDialogueEntry {
  speaker: 'MANAGER' | 'CLUB_REP' | 'AGENT';
  text: string;
  mood: 'POSITIVE' | 'NEUTRAL' | 'ANNOYED' | 'DEAL' | 'WALKOUT';
  reasons?: string[];
}

export interface NegotiationSession {
  id: string;
  playerId: string;
  sellingClubId: string | null;
  buyingClubId: string;
  stage: 'CLUB_FEE' | 'AGENT_CONTRACT' | 'COMPLETED' | 'COLLAPSED';
  patience: number;
  clubTerms: ClubTransferTerms;
  agentTerms: AgentContractTerms;
  dialogue: NegotiationDialogueEntry[];
}

export interface IncomingTransferOffer {
  id: string;
  playerId: string;
  offeringClubId: string;
  sellingClubId: string;
  createdDate: string;
  status: 'PENDING' | 'COUNTERED' | 'ACCEPTED' | 'REJECTED';
  patience: number;
  terms: ClubTransferTerms;
  agentReaction: string;
  dialogue: NegotiationDialogueEntry[];
}

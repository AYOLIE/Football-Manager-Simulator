import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import {
  computeInitialClubBudgets,
  generateWorld,
  getRegionalligaStartClubsPreview,
  validateSquadBalance,
} from '../data/generator';
import { ALL_CLUB_SEEDS } from '../data/clubsSeed';
import { COUNTRIES_LIST } from '../data/countries';
import { PRESS_QUESTIONS_POOL } from '../data/pressQuestions';
import { applyImportPreview, parseImportPreview } from '../data/importer';
import { hasDedicatedSvgFlag, normalizeCountryFlagCode } from '../components/FlagsAndCrests';
import { ALL_STAFF_ROLES, ALL_TRAINING_FOCUSES, type GameState } from '../types';
import {
  acceptIncomingOffer,
  acceptInvestorOffer,
  advanceContractUltimatums,
  advanceMatchdayOrchestrator,
  advanceTournamentNextRound,
  advanceWeeklyYouthAndReserve,
  ALL_FORMATIONS,
  answerDynamicPressConference,
  applyLiveIntervention,
  applySquadPlayingTimeMorale,
  assignLanguageBuddy,
  AVAILABLE_TRAINING_CAMPS,
  bookTrainingCamp,
  buildBenchSubstitutionMatrix,
  buildMatchdaySkipTimeline,
  buildSeasonArchiveSnapshot,
  buildSeasonAwards,
  calculateScoutingCost,
  comparePlayersForPosition,
  computeDressingRoom,
  computeEveningFatigueCurve,
  computeInitialAcclimation,
  computeMatchdayDate,
  convertRetiringPlayerToStaff,
  counterIncomingOffer,
  createDfbPokalFixture,
  createDynamicPressConference,
  createLiveMatchSession,
  createTrophyEntry,
  dismissCupTickerSummary,
  establishPartnership,
  evaluateBoardAndChecks,
  evaluateCaptainCompatibility,
  evaluateHomeMatchAttendance,
  evaluatePoachingResistance,
  evaluateWeeklyFinancesAndDebt,
  evaluateWeeklyTrainingSynergies,
  executeFullSeasonTransition,
  exerciseLoanBuyOption,
  freezeLongTermInjuredContract,
  generateIncomingAiOffers,
  generateWeatherForFixture,
  getAvailablePartnerClubs,
  getDisplayedPlayerCard,
  getLiveMatchTeamLineupSnapshot,
  getMaxCoSponsorsForClub,
  getRegionalTalentReportCost,
  getRoleSpecificStats,
  getStaffRoleOverall,
  getTacticsImpactSummary,
  getTeamDinnerCost,
  getTrainingCampWindowStatus,
  holdTeamDinner,
  inspectPartnershipEligibility,
  inspectSubstitutionQuota,
  isBosmanEligible,
  isDeadlineDayMatchday,
  isUserSeasonComplete,
  issuePlayerContractUltimatum,
  launchMerchDropOrCampaign,
  movePlayerToReserve,
  negotiateContractExtension,
  openBosmanNegotiation,
  openTransferNegotiation,
  pickRefereeForFixture,
  PRESS_QUESTION_COOLDOWN_LIMIT,
  previewContractBudgetImpact,
  promoteYouthProspect,
  reallocateEuroSlotsFromCoefficients,
  recallLoanedPlayer,
  recordMatchForRivalryAndRecords,
  rejectIncomingOffer,
  renameTrophy,
  replyToInboxMessage,
  requestRegionalTalentReport,
  resolveDisciplineCase,
  resolveSeasonPromotionAndRelegation,
  respondPressOptIn,
  sendPlayerToFarmteamLoan,
  serializeSeasonArchiveJson,
  setClubCaptains,
  setClubTicketPrice,
  setMerchItemPrice,
  setYouthTrainingFocus,
  signSponsorDeal,
  simulateFixtureInstant,
  skipSummerBreakToPreseason,
  STANDARD_TROPHIES_CATALOG,
  stepLiveMatchMinute,
  submitAgentContractOffer,
  submitClubOffer,
  syncIncidentMessagesToInbox,
  advanceClubFormationFamiliarity,
  applyHalftimeTalk,
  buildJerseySvgString,
  buildOpponentPreMatchBriefing,
  buildTieredSeasonObjectives,
  calculateDetailedPlayerSeverance,
  calculateDetailedStaffSeverance,
  calculateTeamNerveRating,
  createDefaultJerseyDesign,
  evaluateLicensingAudit,
  evaluateMerchPriceTier,
  evaluateTieredObjectivesProgress,
  evaluateWeeklyGovernanceAndUltras,
  formatMatchMinuteLabel,
  generateSponsorOffers,
  FORMATIONS,
  getCurrentMerchSeasonality,
  getFormationFamiliarity,
  getPreseasonEventWindowStatus,
  getStaffQualityLabel,
  hireStaffCandidate,
  hostSeasonOpeningFestival,
  INVESTOR_POOL,
  maybeGenerateMediaColumn,
  negotiateSponsorOffer,
  parseJerseyDesignJson,
  playPreseasonFriendly,
  recordPostMatchMilestones,
  serializeJerseyDesignJson,
  triggerSponsorExitClauses,
  updateAllTimeTableFromFixtures,
  updateDynamicMarketValues,
  updateYouthSchedule,
  voteInMemberElection,
  terminatePlayerWithSeverance,
  terminateStaffWithSeverance,
  toggleMerchItem,
  toggleWatchlistPlayer,
  triggerManualDismissal,
  unlockReserveTeam,
  updateTrophyDetails,
  validateAndRepairMatchdayState,
} from '../engine';

describe('Architektur- & Domain-Invarianten', () => {
  it('hält /src/engine/ strikt frei von React- oder DOM-Imports', () => {
    const engineDir = path.resolve(process.cwd(), 'src/engine');
    const files = fs.readdirSync(engineDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThanOrEqual(8);

    for (const file of files) {
      const content = fs.readFileSync(path.join(engineDir, file), 'utf-8');
      expect(content).not.toMatch(/from\s+['"]react['"]/);
      expect(content).not.toMatch(/from\s+['"]react-dom['"]/);
      expect(content).not.toMatch(/\bwindow\./);
      expect(content).not.toMatch(/\bdocument\./);
      expect(content).not.toMatch(/\blocalStorage\b/);
    }
  });

  it('enthält KEIN "Rest of the World" und wichtige echte Fußballnationen', () => {
    const names = COUNTRIES_LIST.map((c) => c.name.toLowerCase());
    expect(names.some((n) => n.includes('rest of the world') || n.includes('sonstige'))).toBe(false);

    const codes = new Set(COUNTRIES_LIST.map((c) => c.code));
    expect(codes.has('DE')).toBe(true);
    expect(codes.has('CI')).toBe(true); // Elfenbeinküste
    expect(codes.has('BR')).toBe(true); // Brasilien
    expect(codes.has('JP')).toBe(true); // Japan
    expect(codes.has('TH')).toBe(true); // Thailand
  });

  it('verwendet exakt die 9 geforderten Staff-Rollen (Trainer statt Cheftrainer)', () => {
    expect(ALL_STAFF_ROLES).toEqual([
      'Trainer',
      'Athletiktrainer',
      'Physio',
      'Teamarzt',
      'Scout',
      'Sportdirektor',
      'Jugendleiter',
      'Jugendcoach',
      'Jugendscout',
    ]);
    expect((ALL_STAFF_ROLES as readonly string[]).includes('Cheftrainer')).toBe(false);
  });

  it('stellt alle 10 geforderten Grundordnungen ohne Zusatz "Raute" bereit', () => {
    expect(ALL_FORMATIONS).toEqual([
      '4-3-3',
      '4-2-3-1',
      '3-5-2',
      '5-3-2',
      '4-4-2',
      '4-1-4-1',
      '3-4-2-1',
      '4-3-2-1',
      '5-4-1',
      '4-2-2-2',
    ]);
    expect((ALL_TRAINING_FOCUSES as readonly string[]).includes('Frei')).toBe(true);
    expect((ALL_TRAINING_FOCUSES as readonly string[]).includes('Regeneration')).toBe(false);
  });

  it('enthält generierte App-Icons und Vereinswappen-Ordner', () => {
    expect(fs.existsSync(path.resolve(process.cwd(), 'build/icon.ico'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/logo.png'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/badges/sample-crest.svg'))).toBe(true);
  });
});

describe('World-Generator, Seeds & Spiellogik', () => {
  const preview = getRegionalligaStartClubsPreview();
  const startClubId = preview.West[0].id;
  const world = generateWorld({
    seed: 12345,
    managerName: 'Test Manager',
    managerAge: 34,
    managerNationality: 'DE',
    startingClubId: startClubId,
  });

  it('hat gerade Teamzahlen in ALLEN Ligen (inkl. Eredivisie) und KEINE II/U23-Einträge', () => {
    for (const league of Object.values(world.leagues)) {
      expect(league.clubIds.length % 2).toBe(0);
    }
    expect(world.leagues['nl-ed'].clubIds).toHaveLength(18);
    expect(world.leagues['de-bl1'].clubIds).toHaveLength(18);
    expect(world.leagues['de-bl2'].clubIds).toHaveLength(18);
    expect(world.leagues['de-l3'].clubIds).toHaveLength(20);
    expect(world.leagues['de-rl-nord'].clubIds).toHaveLength(18);
    expect(world.leagues['de-rl-nordost'].clubIds).toHaveLength(18);
    expect(world.leagues['de-rl-west'].clubIds).toHaveLength(18);
    expect(world.leagues['de-rl-suedwest'].clubIds).toHaveLength(18);
    expect(world.leagues['de-rl-bayern'].clubIds).toHaveLength(18);

    for (const seed of ALL_CLUB_SEEDS) {
      expect(seed.name).not.toMatch(/\bU23\b|\bU21\b|\bII\b/i);
    }
  });

  it('bereinigt Städtenamen, Stadien und stellt ausgeglichene Kader & 9 Staff-Rollen überall sicher', () => {
    const moreira = ALL_CLUB_SEEDS.find((c) => c.name.includes('Moreiren'));
    expect(moreira?.city).toBe('Moreira de Cónegos');
    const milan = ALL_CLUB_SEEDS.filter((c) => c.city === 'Mailand');
    expect(milan).toHaveLength(2);
    const rlClubs = ALL_CLUB_SEEDS.filter((c) => c.tier === 4);
    for (const c of rlClubs) {
      expect(c.stadiumCapacity).toBeLessThanOrEqual(20000);
    }

    for (const club of Object.values(world.clubs)) {
      const bal = validateSquadBalance(club, world.players);
      expect(bal.ok).toBe(true);
      expect(bal.goalkeepers).toBeGreaterThanOrEqual(2);
      expect(club.staffIds).toHaveLength(9);
      for (const sid of club.staffIds) {
        const s = world.staff[sid];
        expect(s.attributes.taktik).toBeGreaterThanOrEqual(30);
        expect(s.attributes.jugend).toBeGreaterThanOrEqual(30);
        expect(s.attributes.fitness).toBeGreaterThanOrEqual(30);
        expect(s.attributes.kommunikation).toBeGreaterThanOrEqual(30);
      }
      expect(club.trainingTimetable).toBeDefined();
      expect(club.trainingPlan.Fr).toBe('Frei');
    }
  });

  it('verhindert negative Budgets vor dem Clamp (In- & Ausland sowie Preview)', () => {
    for (const rep of [1, 20, 35, 50, 60, 80]) {
      const de = computeInitialClubBudgets(rep, 4, true, 500000);
      const foreign = computeInitialClubBudgets(rep, 1, false, 15000000);
      expect(de.rawTransferBudget).toBeGreaterThanOrEqual(0);
      expect(foreign.rawTransferBudget).toBeGreaterThanOrEqual(0);
      expect(de.transferBudget).toBeGreaterThan(0);
      expect(foreign.transferBudget).toBeGreaterThan(0);
    }
    for (const group of Object.values(preview)) {
      for (const c of group) {
        expect(c.estimatedTransferBudget).toBeGreaterThanOrEqual(0);
        expect(c.estimatedSalaryBudget).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('baut disjunkte Europapokal-Pools (48 Teams) und 64 DFB-Pokal-Clubs über Engine-Regel', () => {
    const dfb = world.tournaments['dfb-pokal'];
    expect(dfb.participantIds).toHaveLength(64);
    expect(new Set(dfb.participantIds).size).toBe(64);
    expect(dfb.participantIds).toContain(startClubId);

    const cl = world.tournaments['ucl'].participantIds;
    const el = world.tournaments['uel'].participantIds;
    const ecl = world.tournaments['uecl'].participantIds;
    expect(cl).toHaveLength(16);
    expect(el).toHaveLength(16);
    expect(ecl).toHaveLength(16);
    expect(new Set([...cl, ...el, ...ecl]).size).toBe(48);

    const wm = world.tournaments['wm'];
    expect(wm.groups).toHaveLength(4);
    expect(wm.rounds).toHaveLength(3);
  });

  it('erzeugt Scouting-Nebel für fremde Spieler & höhere Kosten im Ausland', () => {
    const userClub = world.clubs[startClubId];
    const ownPlayer = world.players[userClub.rosterIds[0]];
    const ownCard = getDisplayedPlayerCard(ownPlayer, userClub.id);
    expect(ownCard.overall.isFogged).toBe(false);
    expect('potential' in ownCard).toBe(false);

    const domesticOther = Object.values(world.players).find(
      (p) => p.clubId && p.clubId !== userClub.id && world.clubs[p.clubId].countryCode === 'DE'
    )!;
    const foreignPlayer = Object.values(world.players).find(
      (p) => p.clubId && world.clubs[p.clubId].countryCode !== 'DE'
    )!;

    const foggedCard = getDisplayedPlayerCard(domesticOther, userClub.id);
    expect(foggedCard.overall.isFogged).toBe(true);
    expect(foggedCard.overall.label).toMatch(/^\d+-\d+$/);
    expect('potential' in foggedCard).toBe(false);

    const deCost = calculateScoutingCost(domesticOther, userClub, world.clubs, world.countries);
    const foreignCost = calculateScoutingCost(foreignPlayer, userClub, world.clubs, world.countries);
    expect(foreignCost).toBeGreaterThan(deCost * 2);
  });

  it('bildet extreme Spielstärke-Unterschiede (Overall 90 vs. 30) deutlich in der Match-Engine ab', () => {
    const homeId = world.leagues['de-bl1'].clubIds[0];
    const awayId = world.leagues['de-bl1'].clubIds[1];
    const clonedPlayers = { ...world.players };

    for (const pid of world.clubs[homeId].rosterIds) {
      const p = clonedPlayers[pid];
      clonedPlayers[pid] = {
        ...p,
        form: 80,
        freshness: 95,
        morale: 85,
        attributes: { overall: 90, pace: 90, shooting: 90, passing: 90, dribbling: 90, defending: 90, physical: 90 },
      };
    }
    for (const pid of world.clubs[awayId].rosterIds) {
      const p = clonedPlayers[pid];
      clonedPlayers[pid] = {
        ...p,
        form: 50,
        freshness: 85,
        morale: 50,
        attributes: { overall: 30, pace: 30, shooting: 30, passing: 30, dribbling: 30, defending: 30, physical: 30 },
      };
    }

    const customState: GameState = { ...world, players: clonedPlayers };
    let homeWins = 0;
    let totalGoalDiff = 0;

    for (let i = 0; i < 20; i++) {
      const sim = simulateFixtureInstant(customState, {
        id: `test-gap-${i}`,
        competitionId: 'de-bl1',
        matchday: 1,
        date: '2026-08-08',
        homeClubId: homeId,
        awayClubId: awayId,
        played: false,
        homeScore: null,
        awayScore: null,
      });
      if (sim.homeScore > sim.awayScore) homeWins++;
      totalGoalDiff += sim.homeScore - sim.awayScore;
    }

    expect(homeWins).toBeGreaterThanOrEqual(19);
    expect(totalGoalDiff / 20).toBeGreaterThanOrEqual(4.0);
  });

  it('führt automatische K.O.-Runden für DFB-Pokal (mit Heimrecht), UCL und WM bis zum Sieger fort', () => {
    let s = world;
    // DFB-Pokal: 64 -> 32 -> 16 -> 8 -> 4 -> 2 -> Sieger
    for (let step = 0; step < 6; step++) {
      s = advanceTournamentNextRound(s, 'dfb-pokal');
    }
    const dfb = s.tournaments['dfb-pokal'];
    expect(dfb.stage).toBe('COMPLETED');
    expect(dfb.winnerId).toBeTruthy();
    expect(dfb.rounds).toHaveLength(6);

    // Every non-final DFB-Pokal fixture between different tiers must grant home right to lower tier
    for (let r = 0; r < dfb.rounds.length - 1; r++) {
      for (const f of dfb.rounds[r].fixtures) {
        const homeTier = s.clubs[f.homeClubId].tier;
        const awayTier = s.clubs[f.awayClubId].tier;
        if (homeTier !== awayTier) {
          expect(homeTier).toBeGreaterThan(awayTier);
          expect(f.isLowerTierHomeRightApplied).toBe(true);
        }
      }
    }

    // UCL: 3 Ligaphase-Runden -> VF -> HF -> Finale
    for (let step = 0; step < 6; step++) {
      s = advanceTournamentNextRound(s, 'ucl');
    }
    expect(s.tournaments['ucl'].stage).toBe('COMPLETED');
    expect(s.tournaments['ucl'].winnerId).toBeTruthy();

    // WM: 3 Gruppenrunden -> VF -> HF -> Finale
    for (let step = 0; step < 6; step++) {
      s = advanceTournamentNextRound(s, 'wm');
    }
    expect(s.tournaments['wm'].stage).toBe('COMPLETED');
    expect(s.tournaments['wm'].winnerId).toBeTruthy();
    expect(s.countries[s.tournaments['wm'].winnerId!]).toBeDefined();
  });

  it('unterstützt ausgehende KI-Transferangebote inkl. Gegenangebot, Raten, Weiterverkauf und Berater-Reaktion', () => {
    const userClub = world.clubs[startClubId];
    const targetPlayerId = userClub.rosterIds.find((id) => world.players[id].primaryPosition === 'ST')!;
    const player = world.players[targetPlayerId];

    // 1. Generate incoming AI offer
    const withOffer = generateIncomingAiOffers(world, targetPlayerId, 'BUY');
    expect(withOffer.incomingTransferOffers).toHaveLength(1);
    const offer = withOffer.incomingTransferOffers[0];
    expect(offer.agentReaction.length).toBeGreaterThan(10);

    // 2. Counter with moderate demand (should be ACCEPTED or COUNTERED)
    const counterRes = counterIncomingOffer(withOffer, offer.id, {
      dealType: 'BUY',
      upfrontFee: Math.round(player.marketValue * 0.8),
      installmentsFee: Math.round(player.marketValue * 0.2),
      installmentsYears: 2,
      sellOnPercentage: 10,
    });
    expect(['ACCEPTED', 'COUNTERED']).toContain(counterRes.outcome);

    // 3. Rejecting updates morale & dialogue
    const afterReject = rejectIncomingOffer(withOffer, offer.id);
    expect(afterReject.incomingTransferOffers[0].status).toBe('REJECTED');
    expect(afterReject.incomingTransferOffers[0].dialogue.length).toBeGreaterThan(1);

    // 4. Accepting moves player & credits budget
    const budgetBefore = withOffer.clubs[startClubId].transferBudget;
    const afterAccept = acceptIncomingOffer(withOffer, offer.id);
    expect(afterAccept.error).toBeUndefined();
    expect(afterAccept.state.clubs[startClubId].rosterIds).not.toContain(targetPlayerId);
    expect(afterAccept.state.clubs[startClubId].transferBudget).toBeGreaterThan(budgetBefore);
    expect(afterAccept.state.logbook[0].category).toBe('TRANSFER');
  });

  it('gibt im DFB-Pokal dem unterklassigen Verein immer Heimrecht', () => {
    const bl1Club = world.clubs[world.leagues['de-bl1'].clubIds[0]];
    const rlClub = world.clubs[startClubId];
    const fix = createDfbPokalFixture(bl1Club, rlClub, 'test-dfb', '2026-08-15');
    expect(fix.homeClubId).toBe(rlClub.id);
    expect(fix.awayClubId).toBe(bl1Club.id);
    expect(fix.isLowerTierHomeRightApplied).toBe(true);
  });

  it('löst unter 25% Vertrauen ein Ultimatum aus und bietet nach Entlassung nur deutsche Clubs', () => {
    const crisisState = {
      ...world,
      board: { ...world.board, confidence: 26, consecutiveWinless: 5 },
    };
    const afterLoss = evaluateBoardAndChecks(crisisState, { points: 0, goalDiff: -2 });
    expect(afterLoss.board.confidence).toBeLessThan(25);
    expect(afterLoss.board.activeUltimatum).not.toBeNull();

    const dismissed = triggerManualDismissal(afterLoss);
    expect(dismissed.manager.currentClubId).toBeNull();
    expect(dismissed.germanJobOffers.length).toBeGreaterThan(0);
    for (const offer of dismissed.germanJobOffers) {
      expect(dismissed.clubs[offer.clubId].countryCode).toBe('DE');
      expect(offer.clubId).not.toBe(startClubId); // Sperrfrist beim Ex-Verein!
    }
  });

  it('simuliert Live-Match bis Abpfiff und verarbeitet Live-Eingriffe', () => {
    const fixture = world.leagues['de-rl-west'].fixtures[0];
    let session = createLiveMatchSession(world, fixture, 'Regionalliga West');
    session = applyLiveIntervention(session, fixture.homeClubId, 'ALL_OUT_ATTACK', world.players);
    session = applyLiveIntervention(session, fixture.homeClubId, 'CAPTAIN_SPEECH', world.players);
    expect(session.modifiers.homeMode).toBe('ALL_OUT_ATTACK');
    expect(session.modifiers.homeMoraleBoostUsed).toBe(true);

    session = stepLiveMatchMinute(world, session);
    expect(session.minute).toBe(1);

    const finished = simulateFixtureInstant(world, fixture, 'Regionalliga West');
    expect(finished.isFinished).toBe(true);
    expect(finished.minute).toBeGreaterThanOrEqual(90);
    expect(finished.minute).toBeLessThanOrEqual(95);
    expect(finished.events.some((e) => e.type === 'FULLTIME')).toBe(true);
  });

  it('berechnet Rückrunden-Termine sauber inkl. Winterpause für 18er- und 20er-Ligen', () => {
    const md17 = computeMatchdayDate(2026, 17, 17);
    const md18 = computeMatchdayDate(2026, 18, 17);
    const gap18 = (Date.parse(md18) - Date.parse(md17)) / 86400000;
    expect(md17.startsWith('2026-12')).toBe(true);
    expect(md18.startsWith('2027-01')).toBe(true);
    expect(gap18).toBeGreaterThanOrEqual(28);

    const l3Md19 = computeMatchdayDate(2026, 19, 19);
    const l3Md20 = computeMatchdayDate(2026, 20, 19);
    const gap20 = (Date.parse(l3Md20) - Date.parse(l3Md19)) / 86400000;
    expect(l3Md19.startsWith('2026-12')).toBe(true);
    expect(l3Md20.startsWith('2027-01')).toBe(true);
    expect(gap20).toBeGreaterThanOrEqual(21);
  });

  it('liefert konkrete Begründungen bei Transfer-Ablehnungen (Verein & Berater)', () => {
    const nonListed = Object.values(world.players).find(
      (p) => p.clubId && p.clubId !== startClubId && !p.transferListed && !p.loanListed
    )!;
    const nonListedState = openTransferNegotiation(world, nonListed.id, 'BUY');
    expect(nonListedState.activeNegotiation?.dialogue[0].reasons).toContain(
      'Spieler steht nicht auf der Transferliste'
    );

    const target = Object.values(world.players).find(
      (p) => p.clubId && p.clubId !== startClubId && p.transferListed
    )!;
    let s = openTransferNegotiation(world, target.id, 'BUY');
    s = submitClubOffer(s, {
      dealType: 'BUY',
      upfrontFee: Math.round(target.marketValue * 0.2),
      installmentsFee: 0,
      installmentsYears: 2,
      sellOnPercentage: 0,
    });
    const lastClubReply = s.activeNegotiation!.dialogue.at(-1)!;
    expect(lastClubReply.reasons?.length).toBeGreaterThan(0);
    expect(lastClubReply.reasons).toContain('Ablöse unter Forderung');

    // Accept club fee to reach agent stage, then offer low salary & small role
    s = submitClubOffer(s, {
      dealType: 'BUY',
      upfrontFee: Math.round(target.marketValue * 1.1),
      installmentsFee: 0,
      installmentsYears: 2,
      sellOnPercentage: 10,
    });
    s = submitAgentContractOffer(s, {
      salaryYearly: Math.round(target.salary * 0.5),
      contractYears: 3,
      signingBonus: 0,
      releaseClause: null,
      playingTime: 'Ergänzungsspieler',
    });
    const lastAgentReply = s.activeNegotiation!.dialogue.at(-1)!;
    expect(lastAgentReply.reasons).toContain('Gehalt zu niedrig');
    expect(lastAgentReply.reasons).toContain('Rolle im Kader zu klein');
  });

  it('speichert gewonnene Trophäen, bietet Standard-Katalog und editierbare Plaketten', () => {
    expect(STANDARD_TROPHIES_CATALOG.length).toBeGreaterThanOrEqual(12);
    const trophy = createTrophyEntry({
      competitionId: 'de-bl1',
      competitionName: '1. Bundesliga',
      season: '2026/27',
      year: 2027,
      wonDate: '2027-05-22',
      clubId: startClubId,
      clubName: world.clubs[startClubId].name,
      icon: 'SCHALE',
    });
    expect(trophy.customName).toBe('Meister-Schale 2026/27');

    const withTrophy = { ...world, trophies: [trophy] };
    const renamed = renameTrophy(withTrophy, trophy.id, 'Wunder-Schale 26/27');
    expect(renamed.trophies[0].customName).toBe('Wunder-Schale 26/27');

    const updated = updateTrophyDetails(renamed, trophy.id, {
      customName: 'Meister 26/27',
      plaqueNote: 'Final-Held: M. Weber',
    });
    expect(updated.trophies[0].customName).toBe('Meister 26/27');
    expect(updated.trophies[0].plaqueNote).toBe('Final-Held: M. Weber');
  });

  it('unterstützt Excel (.xlsx) und CSV Import-Vorschau inkl. Wappen-Mapping', () => {
    const firstClub = world.clubs[startClubId];
    const wb = XLSX.utils.book_new();
    const clubsSheet = XLSX.utils.json_to_sheet([
      { clubId: firstClub.id, newName: 'SC Test-Import', badgeUrl: 'sample-crest.svg' },
    ]);
    const playersSheet = XLSX.utils.json_to_sheet([
      {
        firstName: 'Lukas',
        lastName: 'Import',
        age: 21,
        nationalityCode: 'DE',
        clubId: firstClub.id,
        position: 'ST',
        overall: 68,
      },
    ]);
    XLSX.utils.book_append_sheet(wb, clubsSheet, 'Clubs');
    XLSX.utils.book_append_sheet(wb, playersSheet, 'Players');
    const b64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }) as string;

    const preview = parseImportPreview(world, { fileName: 'pack.xlsx', base64: b64 });
    expect(preview.format).toBe('xlsx');
    expect(preview.clubRenamesCount).toBe(1);
    expect(preview.badgeMappingsCount).toBe(1);
    expect(preview.players).toHaveLength(1);
    expect(preview.clubUpdates[0].badgeUrl).toBe('./badges/sample-crest.svg');

    const report = applyImportPreview(world, preview);
    expect(report.renamedClubs).toBe(1);
    expect(report.mappedBadges).toBe(1);
    expect(report.importedPlayers).toBe(1);
    expect(report.updatedState.clubs[firstClub.id].name).toBe('SC Test-Import');
    expect(report.updatedState.clubs[firstClub.id].badgeUrl).toBe('./badges/sample-crest.svg');

    const csvPreview = parseImportPreview(world, {
      fileName: 'badges.csv',
      content: `club,badge\n${firstClub.shortName},custom-logo.png`,
    });
    expect(csvPreview.badgeMappingsCount).toBe(1);
    expect(csvPreview.clubUpdates[0].badgeUrl).toBe('./badges/custom-logo.png');
  });

  it('berechnet Taktik-Effekte inkl. DNA sowie Wetter & Schiedsrichter im Live-Match', () => {
    const club = world.clubs[startClubId];
    const wingImpact = getTacticsImpactSummary({
      ...club.tactics,
      style: 'Flügelspiel',
      pressing: 'Normal',
    });
    expect(wingImpact.attackMod).toBeGreaterThan(0);

    const impact = getTacticsImpactSummary(
      {
        ...club.tactics,
        style: 'Gegenpressing',
        pressing: 'Extrem',
      },
      'Gegenpressing'
    );
    expect(impact.attackMod).toBeGreaterThan(0);
    expect(impact.energyDrainMult).toBeGreaterThan(1.0);
    expect(impact.dnaMatchBonus).toBeGreaterThan(0);

    const fixture = world.leagues['de-rl-west'].fixtures[0];
    const ref = pickRefereeForFixture(fixture.id);
    const weather = generateWeatherForFixture(fixture.id, fixture.date);
    expect(ref.name.length).toBeGreaterThan(3);
    expect(weather.type.length).toBeGreaterThan(3);

    const session = createLiveMatchSession(world, fixture, 'Regionalliga West');
    expect(session.weather).toBeDefined();
    expect(session.referee).toBeDefined();
  });

  it('unterstützt Watchlist, Deadline Day und Vertrags-Poker mit Berater-Gebühr', () => {
    const foreignTarget = Object.values(world.players).find((p) => p.clubId && p.clubId !== startClubId)!;
    const watched = toggleWatchlistPlayer(world, foreignTarget.id);
    expect(watched.watchlistPlayerIds).toContain(foreignTarget.id);
    const unwatched = toggleWatchlistPlayer(watched, foreignTarget.id);
    expect(unwatched.watchlistPlayerIds).not.toContain(foreignTarget.id);

    expect(isDeadlineDayMatchday(3)).toBe(true);
    expect(isDeadlineDayMatchday(19)).toBe(true);
    expect(isDeadlineDayMatchday(5)).toBe(false);

    const ownPlayerId = world.clubs[startClubId].rosterIds[0];
    const ownPlayer = world.players[ownPlayerId];
    const richerState: GameState = {
      ...world,
      clubs: {
        ...world.clubs,
        [startClubId]: {
          ...world.clubs[startClubId],
          transferBudget: world.clubs[startClubId].transferBudget + 200000,
        },
      },
    };
    const ext = negotiateContractExtension(richerState, ownPlayerId, {
      salaryYearly: Math.round(ownPlayer.salary * 1.15),
      contractYears: 3,
      signingBonus: Math.round(ownPlayer.salary * 0.25),
      agentFee: Math.round(ownPlayer.salary * 0.12),
      appearanceBonus: Math.round(ownPlayer.salary * 0.02),
      goalBonus: Math.round(ownPlayer.salary * 0.01),
      guaranteedStarter: true,
      releaseClause: null,
      playingTime: 'Stammspieler',
    });
    expect(ext.accepted).toBe(true);
    expect(ext.state.players[ownPlayerId].guaranteedStarter).toBe(true);
  });

  it('verwaltet U23-Reserve, Jugend-Akademie (U17/U19) und Farmteam-Leihen ohne Liga-Blockade', () => {
    const leagueCountsBefore = Object.values(world.leagues).map((l) => l.clubIds.length);
    const fundedState: GameState = {
      ...world,
      clubs: {
        ...world.clubs,
        [startClubId]: {
          ...world.clubs[startClubId],
          transferBudget: Math.max(world.clubs[startClubId].transferBudget, 400000),
        },
      },
    };

    const unlocked = unlockReserveTeam(fundedState);
    expect(unlocked.error).toBeUndefined();
    expect(unlocked.state.reserveTeam.unlocked).toBe(true);

    const movePid = unlocked.state.clubs[startClubId].rosterIds[0];
    const moved = movePlayerToReserve(unlocked.state, movePid);
    expect(moved.error).toBeUndefined();
    expect(moved.state.reserveTeam.playerIds).toContain(movePid);

    const prospect = moved.state.youthAcademy.prospects[0];
    const promotedU23 = promoteYouthProspect(moved.state, prospect.id, 'U23');
    expect(promotedU23.error).toBeUndefined();
    expect(promotedU23.state.reserveTeam.playerIds.length).toBe(2);

    const prospect2 = promotedU23.state.youthAcademy.prospects[0];
    const promotedPro = promoteYouthProspect(promotedU23.state, prospect2.id, 'PROFI');
    expect(promotedPro.error).toBeUndefined();

    // Liga-Teamzahlen bleiben strikt unverändert (keine blockierenden II/U23-Teams!)
    const leagueCountsAfter = Object.values(promotedPro.state.leagues).map((l) => l.clubIds.length);
    expect(leagueCountsAfter).toEqual(leagueCountsBefore);

    const partnerCandidates = getAvailablePartnerClubs(promotedPro.state);
    expect(partnerCandidates.length).toBeGreaterThan(0);
    const withPart = establishPartnership(promotedPro.state, partnerCandidates[0].id);
    expect(withPart.error).toBeUndefined();
    const partnershipId = withPart.state.partnerships[0].id;
    const loanPid = withPart.state.clubs[startClubId].rosterIds[1];
    const loaned = sendPlayerToFarmteamLoan(withPart.state, loanPid, partnershipId);
    expect(loaned.error).toBeUndefined();
    expect(loaned.state.players[loanPid].loanReturnDate).toMatch(/^\d{4}-06-30$/);
  });

  it('steuert Sponsoren, Investoren, Transfersperre und Punktabzug bei Schuldenfalle', () => {
    const sponsorOffer = world.sponsors.availableOffers[0];
    const signed = signSponsorDeal(world, sponsorOffer.id);
    expect(signed.error).toBeUndefined();
    expect(signed.state.clubs[startClubId].transferBudget).toBeGreaterThan(
      world.clubs[startClubId].transferBudget
    );

    const invOffer = world.finances.availableInvestors[0];
    const invested = acceptInvestorOffer(world, invOffer.id);
    expect(invested.error).toBeUndefined();
    expect(invested.state.finances.activeInvestor?.name).toBe(invOffer.name);

    const midDebtState: GameState = {
      ...world,
      clubs: { ...world.clubs, [startClubId]: { ...world.clubs[startClubId], transferBudget: -320000 } },
    };
    const banned = evaluateWeeklyFinancesAndDebt(midDebtState);
    expect(banned.finances.insolvencyRisk).toBe('ERHÖHT');
    expect(banned.finances.transferBanUntilMatchday).toBeGreaterThan(world.currentMatchday);

    const severeDebtState: GameState = {
      ...world,
      clubs: { ...world.clubs, [startClubId]: { ...world.clubs[startClubId], transferBudget: -900000 } },
    };
    const deducted = evaluateWeeklyFinancesAndDebt(severeDebtState);
    expect(deducted.finances.insolvencyRisk).toBe('AKUT');
    expect(deducted.finances.pointsDeductedThisSeason).toBe(3);
    const leagueId = deducted.clubs[startClubId].leagueId;
    expect(deducted.leagues[leagueId].pointsDeductions?.[startClubId]).toBe(3);
  });

  it('hält 5-Jahres-Wertung (16/16/16), Rivalitäten, Kabine, Awards und MD1-Datum konsistent', () => {
    const reallocated = reallocateEuroSlotsFromCoefficients(world.leagues, world.uefaCoefficients);
    const clSum = reallocated.coefficients.reduce((s, c) => s + c.slots.cl, 0);
    const elSum = reallocated.coefficients.reduce((s, c) => s + c.slots.el, 0);
    const eclSum = reallocated.coefficients.reduce((s, c) => s + c.slots.ecl, 0);
    expect(clSum).toBe(16);
    expect(elSum).toBe(16);
    expect(eclSum).toBe(16);

    const oppId = world.leagues[world.clubs[startClubId].leagueId].clubIds.find((id) => id !== startClubId)!;
    const afterCupWin = recordMatchForRivalryAndRecords(world, oppId, 4, 0, true);
    expect(afterCupWin.rivalries[oppId].wins).toBe(1);
    expect(afterCupWin.clubRecords.biggestWin?.score).toBe('4:0');

    const dressing = computeDressingRoom(world.clubs[startClubId], world);
    expect(dressing.cohesion).toBeGreaterThanOrEqual(25);
    expect(dressing.leaderIds.length).toBeGreaterThan(0);

    const { award, hallEntry } = buildSeasonAwards(world, '2026/27');
    expect(award.teamOfTheYearPlayerIds).toHaveLength(11);
    expect(hallEntry.season).toBe('2026/27');

    const userLeague = world.leagues[world.clubs[startClubId].leagueId];
    const md1Date = userLeague.fixtures.find((f) => f.matchday === 1)?.date;
    expect(world.currentDate).toBe(md1Date);
  });

  it('v0.5.2: Version 0.5.2, 105+ PK-Fragen (je >= 5 Optionen), alle 8 Sonder-Trigger & Opt-In', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8'));
    expect(pkg.version).toBe('0.5.2');
    expect(world.version).toBe('0.5.2');

    expect(PRESS_QUESTIONS_POOL.length).toBeGreaterThanOrEqual(100);
    const ids = new Set(PRESS_QUESTIONS_POOL.map((q) => q.id));
    expect(ids.size).toBe(PRESS_QUESTIONS_POOL.length);
    for (const q of PRESS_QUESTIONS_POOL) {
      expect(q.options.length).toBeGreaterThanOrEqual(5);
      expect(new Set(q.options.map((o) => o.quote)).size).toBe(q.options.length);
    }

    const requiredTriggers = [
      'GOALS_3_PLUS',
      'GOALS_10_PLUS',
      'STOPPAGE_TIME_COMEBACK',
      'TRANSFER_RECORD',
      'OWN_GOAL',
      'RED_CARD',
      'WIN_STREAK',
      'CRISIS',
    ];
    for (const trig of requiredTriggers) {
      expect(PRESS_QUESTIONS_POOL.some((q) => q.triggerTag === trig)).toBe(true);
    }

    const pk = createDynamicPressConference(world, 'POST_MATCH', {
      myGoals: 10,
      oppGoals: 0,
      opponentName: 'Test-Gegner',
      score: '10:0',
      hadOwnGoal: true,
      hadRedCard: true,
      hadStoppageComeback: false,
      brokeTransferRecord: false,
    });
    expect(pk.optInPending).toBe(true);
    expect(pk.questionsQueue!.some((q) => q.triggerTag === 'GOALS_10_PLUS')).toBe(true);

    // Declining applies small fan & board penalty
    const withPk = { ...world, activePressConference: pk };
    const declined = respondPressOptIn(withPk, false);
    expect(declined.activePressConference?.declined).toBe(true);
    expect(declined.board.confidence).toBeLessThan(withPk.board.confidence);

    // Accepting walks through multi-question queue
    const joined = respondPressOptIn(withPk, true);
    expect(joined.activePressConference?.optInPending).toBe(false);
    const firstOpt = joined.activePressConference!.options[0].id;
    const afterQ1 = answerDynamicPressConference(joined, firstOpt);
    expect(afterQ1.activePressConference?.currentQuestionIndex).toBe(1);
    expect(afterQ1.activePressConference?.answered).toBe(false);
  });

  it('v0.4.0: Abendtraining, Trainingslager, Kapitän, bezahlter Teamabend & rollenspezifische Staff-Stats', () => {
    const club = world.clubs[startClubId];
    expect(club.trainingTimetable?.Mo.some((b) => b.slot === 'Abend')).toBe(true);
    expect(club.trainingPlan.Fr).toBe('Frei');

    const physio = club.staffIds.map((id) => world.staff[id]).find((s) => s.role === 'Physio')!;
    const physioStats = getRoleSpecificStats(physio);
    expect(physioStats).toHaveLength(3);
    expect(physioStats.some((st) => st.label.toLowerCase().includes('taktik'))).toBe(false);

    const funded: GameState = {
      ...world,
      clubs: { ...world.clubs, [startClubId]: { ...club, transferBudget: 500000 } },
    };
    const campRes = bookTrainingCamp(funded, AVAILABLE_TRAINING_CAMPS[0].id);
    expect(campRes.error).toBeUndefined();
    expect(campRes.state.trainingCamps?.history).toHaveLength(1);

    const p1 = club.rosterIds[0];
    const p2 = club.rosterIds[1];
    const captained = setClubCaptains(campRes.state, p2, p1);
    expect(captained.clubs[startClubId].tactics.captainId).toBe(p2);
    expect(captained.clubs[startClubId].tactics.viceCaptainId).toBe(p1);
    expect(captained.dressingRoom.cliques).toEqual([]);

    const dinnerCost = getTeamDinnerCost(club, 'STANDARD');
    const dinner = holdTeamDinner(captained, 'STANDARD');
    expect(dinner.error).toBeUndefined();
    expect(dinner.state.clubs[startClubId].transferBudget).toBe(
      captained.clubs[startClubId].transferBudget - dinnerCost
    );
  });

  it('v0.4.0: Sponsoren, Merch, Zuschauer, Partner-Ablehnung, Transfer-Dichte, Bosman, Abfindung & Postfach', () => {
    const club = world.clubs[startClubId];
    expect(world.sponsors.mainSponsor).toBeDefined();
    expect(getMaxCoSponsorsForClub(club)).toBe(2);

    const merchRes = toggleMerchItem(world, 'merch-retro');
    const priced = setMerchItemPrice(merchRes, 'merch-jersey', 80);
    expect(priced.merchandising?.items.find((i) => i.id === 'merch-jersey')?.price).toBe(80);
    const funded: GameState = {
      ...priced,
      clubs: { ...priced.clubs, [startClubId]: { ...club, transferBudget: 500000 } },
    };
    const drop = launchMerchDropOrCampaign(funded, 'merch-drop');
    expect(drop.error).toBeUndefined();
    expect((drop.revenue ?? 0)).toBeGreaterThan(0);

    const att = evaluateHomeMatchAttendance(setClubTicketPrice(drop.state, 12), world.leagues['de-bl1'].clubIds[0]);
    expect(att.attendance?.lastHomeAttendance).toBeGreaterThan(0);

    // Big foreign club must reject Regionalliga partnership request
    const topClubId = world.leagues['de-bl1'].clubIds[0];
    const rejectEval = inspectPartnershipEligibility(world, topClubId);
    expect(rejectEval.status).toBe('ABGELEHNT');

    // Realistic transfer market density (< 12% of club players listed)
    const clubPlayers = Object.values(world.players).filter((p) => p.clubId !== null);
    const listedRatio = clubPlayers.filter((p) => p.transferListed).length / clubPlayers.length;
    expect(listedRatio).toBeLessThan(0.12);

    const freeAgents = Object.values(world.players).filter((p) => p.clubId === null);
    expect(freeAgents.length).toBeGreaterThanOrEqual(20);
    expect(isBosmanEligible(world, freeAgents[0])).toBe(true);
    const bosNeg = openBosmanNegotiation(world, freeAgents[0].id);
    expect(bosNeg.activeNegotiation?.stage).toBe('AGENT_CONTRACT');
    expect(bosNeg.activeNegotiation?.clubTerms.upfrontFee).toBe(0);

    // Severance termination (Player & Staff)
    const plTerm = terminatePlayerWithSeverance(funded, club.rosterIds[0]);
    expect(plTerm.error).toBeUndefined();
    expect((plTerm.severance ?? 0)).toBeGreaterThan(0);
    const stTerm = terminateStaffWithSeverance(funded, club.staffIds[0]);
    expect(stTerm.error).toBeUndefined();
    expect((stTerm.severance ?? 0)).toBeGreaterThan(0);

    // Discipline case + Inbox reply + Ewige Tabelle
    const withDisc: GameState = {
      ...world,
      activeDisciplineCase: {
        id: 'disc-t1',
        date: world.currentDate,
        playerId: club.rosterIds[0],
        severity: 'DOPING_VERSTOSS',
        headline: 'Testfall',
        description: 'Testbeschreibung',
        resolved: false,
      },
    };
    const reported = resolveDisciplineCase(withDisc, 'REPORT_OFFICIAL');
    expect(reported.state.activeDisciplineCase?.resolved).toBe(true);
    expect(reported.state.players[club.rosterIds[0]].suspensionMatches).toBeGreaterThanOrEqual(5);

    expect((world.inbox ?? []).length).toBeGreaterThanOrEqual(2);
    const replyMsg = world.inbox!.find((m) => m.options && m.options.length > 0)!;
    const replied = replyToInboxMessage(world, replyMsg.id, replyMsg.options![0].id);
    expect(replied.inbox?.find((m) => m.id === replyMsg.id)?.resolved).toBe(true);

    expect((world.allTimeTable ?? []).length).toBeGreaterThan(0);
  });

  it('v0.4.1: Positionsvergleich, Kapitäns-Kompatibilität, Camp-Zeitfenster, Fans & Spieltags-Abschluss', () => {
    const club = world.clubs[startClubId];
    const basePlayer = world.players[club.rosterIds[0]];

    // 1) Position-weighted comparison favors striker over defender with higher OVR on ST
    const striker = {
      ...basePlayer,
      id: 'cmp-st',
      primaryPosition: 'ST' as const,
      positions: ['ST' as const],
      freshness: 90,
      form: 75,
      attributes: { overall: 74, pace: 84, shooting: 82, passing: 68, dribbling: 79, defending: 32, physical: 72 },
    };
    const defender = {
      ...basePlayer,
      id: 'cmp-cb',
      primaryPosition: 'IV' as const,
      positions: ['IV' as const],
      freshness: 90,
      form: 75,
      attributes: { overall: 76, pace: 64, shooting: 40, passing: 62, dribbling: 52, defending: 84, physical: 82 },
    };
    const cmp = comparePlayersForPosition(defender, striker, 'ST');
    expect(cmp.weightedDelta).toBeGreaterThan(0);
    expect(cmp.effectiveDelta).toBeGreaterThan(0);
    expect(cmp.verdictTone).toBe('positive');

    // 2) Captain compatibility rewards experienced integrated starter over young newcomer
    const veteranStarterId = Object.values(club.tactics.lineup).find((id): id is string => Boolean(id))!;
    const veteran = {
      ...world.players[veteranStarterId],
      age: 30,
      morale: 88,
      acclimationWeeksRemaining: 0,
      nationalityCode: club.countryCode,
      contractUntil: world.seasonStartYear + 3,
      attributes: { ...world.players[veteranStarterId].attributes, overall: 72, physical: 76 },
    };
    const rookie = {
      ...basePlayer,
      id: 'rookie-cap',
      age: 18,
      morale: 60,
      acclimationWeeksRemaining: 6,
      contractUntil: world.seasonStartYear,
      attributes: { ...basePlayer.attributes, overall: 55, physical: 52 },
    };
    const vetRep = evaluateCaptainCompatibility(veteran, club, world);
    const rookieRep = evaluateCaptainCompatibility(rookie, club, world);
    expect(vetRep.totalScore).toBeGreaterThan(rookieRep.totalScore);
    expect(vetRep.ratingLabel).toBe('Idealer Spielführer');

    // 3) Strict training camp windows (open at MD 1 unplayed, blocked at MD 6, winter open at winterStartMd unplayed)
    expect(getTrainingCampWindowStatus(world).openWindow).toBe('SOMMER');
    const midSeason: GameState = { ...world, currentMatchday: 6 };
    expect(getTrainingCampWindowStatus(midSeason).openWindow).toBeNull();
    const blockedSummer = bookTrainingCamp(
      { ...midSeason, clubs: { ...midSeason.clubs, [startClubId]: { ...club, transferBudget: 500000 } } },
      AVAILABLE_TRAINING_CAMPS[0].id
    );
    expect(blockedSummer.error).toBeDefined();
    const winterStartMd = world.leagues[club.leagueId].clubIds.length;
    const winterState: GameState = { ...world, currentMatchday: winterStartMd };
    expect(getTrainingCampWindowStatus(winterState).openWindow).toBe('WINTER');

    // 4) Separate fan base & attendance tracking reacts to PK & match results
    const initialFans = world.attendance?.totalFans ?? 0;
    expect(initialFans).toBeGreaterThan(0);
    expect(world.attendance?.avgAttendance).toBeGreaterThan(0);
    const pkState = respondPressOptIn(
      { ...world, activePressConference: createDynamicPressConference(world, 'PRE_MATCH') },
      false
    );
    expect(pkState.attendance?.totalFans ?? 0).toBeLessThan(initialFans);

    // 5) Reliable matchday advance (1 -> 2, clears activeLiveMatch, updates table)
    const userLeague = world.leagues[club.leagueId];
    const myFx = userLeague.fixtures.find(
      (f) => f.matchday === 1 && (f.homeClubId === startClubId || f.awayClubId === startClubId)
    )!;
    const simResult = simulateFixtureInstant(world, myFx, userLeague.name);
    const advanced = advanceMatchdayOrchestrator(world, simResult);
    expect(advanced.currentMatchday).toBe(2);
    expect(advanced.activeLiveMatch).toBeNull();
    const myRowAfter = advanced.leagues[club.leagueId].table.find((r) => r.clubId === startClubId)!;
    expect(myRowAfter.played).toBe(1);
  });

  it('Phase 1: Matchday-Guard, Sperren-Abbau, Wappen-Status 42/48, Pokal-Ticker & Saison-Archiv', () => {
    const club = world.clubs[startClubId];
    const userLeague = world.leagues[club.leagueId];

    // 1) Matchday guard repairs broken/suspended starting XI and finishes an incomplete live session
    const firstSlot = Object.keys(club.tactics.lineup)[0];
    const suspendedStarterId = club.tactics.lineup[firstSlot]!;
    const brokenState: GameState = {
      ...world,
      players: {
        ...world.players,
        [suspendedStarterId]: {
          ...world.players[suspendedStarterId],
          suspensionMatches: 2,
        },
      },
      clubs: {
        ...world.clubs,
        [startClubId]: {
          ...club,
          tactics: {
            ...club.tactics,
            lineup: { ...club.tactics.lineup, [firstSlot]: null },
          },
        },
      },
    };
    const myFx = userLeague.fixtures.find(
      (f) => f.matchday === 1 && (f.homeClubId === startClubId || f.awayClubId === startClubId)
    )!;
    const unfinishedSession = createLiveMatchSession(world, myFx, userLeague.name);
    const guardReport = validateAndRepairMatchdayState(brokenState, unfinishedSession);
    expect(guardReport.canAdvance).toBe(true);
    expect(guardReport.autoRepaired.length).toBeGreaterThanOrEqual(2);
    expect(guardReport.repairedSession?.isFinished).toBe(true);

    // 2) Existing suspension decrements by exactly 1 after matchday advances
    const advanced = advanceMatchdayOrchestrator(brokenState, guardReport.repairedSession);
    expect(advanced.players[suspendedStarterId].suspensionMatches).toBe(1);
    expect(advanced.engineErrorLog).toEqual([]);

    // 3) Season completion guard blocks advancing empty matchdays once user's league is finished
    const allPlayedFixtures = userLeague.fixtures.map((f) => ({
      ...f,
      played: true,
      homeScore: 1,
      awayScore: 0,
    }));
    const otherLeaguesPlayed = Object.fromEntries(
      Object.entries(world.leagues).map(([lid, lg]) => [
        lid,
        lid === club.leagueId
          ? { ...lg, fixtures: allPlayedFixtures }
          : { ...lg, fixtures: lg.fixtures.map((f) => ({ ...f, played: true, homeScore: 1, awayScore: 1 })) },
      ])
    );
    const finishedSeasonState: GameState = {
      ...world,
      currentMatchday: 35,
      leagues: otherLeaguesPlayed,
    };
    const endGuard = validateAndRepairMatchdayState(finishedSeasonState);
    expect(endGuard.canAdvance).toBe(false);
    expect(endGuard.seasonCompletedForUserLeague).toBe(true);

    // 4) Badge mapping status reports exact hit rate "42/48 Wappen erkannt"
    const validClubs = Object.values(world.clubs).slice(0, 42);
    const csvLines = ['clubId;badgeUrl'];
    for (const c of validClubs) {
      csvLines.push(`${c.id};${c.shortName.toLowerCase()}.png`);
    }
    csvLines.push('unknown-club-1;foo.png');
    csvLines.push('unknown-club-2;bar.png');
    csvLines.push(`${validClubs[0].id};`);
    csvLines.push(`${validClubs[1].id};invalid.txt`);
    csvLines.push('unknown-club-3;baz.svg');
    csvLines.push(`${validClubs[2].id};-`);
    const preview = parseImportPreview(world, {
      fileName: 'badges.csv',
      content: csvLines.join('\n'),
    });
    expect(preview.badgeCandidatesTotal).toBe(48);
    expect(preview.badgeRecognizedCount).toBe(42);
    expect(preview.badgeStatusLabel).toBe('42/48 Wappen erkannt');

    // 5) Background cup ticker produces structured non-blocking results and can be dismissed
    const afterCup = advanceTournamentNextRound(world, 'dfb-pokal');
    const latestCard = afterCup.recentCupResults[0];
    expect(latestCard.results && latestCard.results.length > 0).toBe(true);
    expect(latestCard.dismissed).toBe(false);
    const dismissed = dismissCupTickerSummary(afterCup, latestCard.id);
    expect(dismissed.recentCupResults[0].dismissed).toBe(true);

    // 6) Season archive JSON snapshot captures final tables, top scorers & cup winners
    const bl1Club = world.clubs[world.leagues['de-bl1'].clubIds[0]];
    const scorerId = bl1Club.rosterIds[0];
    const seededEndState: GameState = {
      ...finishedSeasonState,
      players: {
        ...finishedSeasonState.players,
        [scorerId]: {
          ...finishedSeasonState.players[scorerId],
          seasonStats: { ...finishedSeasonState.players[scorerId].seasonStats, goals: 19 },
        },
      },
    };
    const directSnap = buildSeasonArchiveSnapshot(seededEndState);
    expect(directSnap.leagues['de-bl1'].finalTable.length).toBe(18);
    expect(directSnap.leagues['de-bl1'].topScorers[0].goals).toBe(19);
    const { nextState: transitioned } = resolveSeasonPromotionAndRelegation(seededEndState);
    expect((transitioned.seasonArchive ?? []).length).toBe(1);
    const jsonPayload = JSON.parse(serializeSeasonArchiveJson(transitioned.seasonArchive!));
    expect(jsonPayload.count).toBe(1);
    expect(jsonPayload.seasons[0].leagues['de-bl1'].finalTable.length).toBe(18);
    expect(jsonPayload.seasons[0].leagues['de-bl1'].topScorers[0].goals).toBe(19);

    const fullRes = executeFullSeasonTransition(seededEndState);
    expect(fullRes.nextState.recentCupResults).toEqual([]);
    expect((fullRes.nextState.seasonArchive ?? []).length).toBe(1);
    expect(fullRes.nextState.seasonArchive![0].cupWinners.some((c) => Boolean(c.winnerId))).toBe(true);
  });

  it('Phase 2: SVG-Flaggen-Abdeckung (alle 64 Länder + Aliase/Fallback) & PK-Fragen-Deduplizierung/Cooldown', () => {
    // 1) All 64 nations in COUNTRIES_LIST have dedicated SVG flags
    expect(COUNTRIES_LIST.length).toBe(64);
    for (const country of COUNTRIES_LIST) {
      expect(hasDedicatedSvgFlag(country.code), `Fehlende SVG-Flagge für ${country.code}`).toBe(true);
    }

    // 2) ISO-3 aliases resolve cleanly & unknown code falls back without error
    expect(normalizeCountryFlagCode('ENG')).toBe('EN');
    expect(normalizeCountryFlagCode('GER')).toBe('DE');
    expect(normalizeCountryFlagCode('CIV')).toBe('CI');
    expect(normalizeCountryFlagCode('THA')).toBe('TH');
    expect(hasDedicatedSvgFlag('ENG')).toBe(true);
    expect(hasDedicatedSvgFlag('XX')).toBe(false);

    // 3) PK questions are strictly deduplicated within one session and respect cooldown across consecutive PKs
    const pk1 = createDynamicPressConference(world, 'PRE_MATCH');
    const qIds1 = (pk1.questionsQueue ?? []).map((q) => q.id);
    expect(qIds1.length).toBeGreaterThanOrEqual(2);
    expect(new Set(qIds1).size).toBe(qIds1.length);

    const joined = respondPressOptIn({ ...world, activePressConference: pk1 }, true);
    expect((joined.recentPressQuestionIds ?? []).length).toBe(qIds1.length);

    const pk2 = createDynamicPressConference(
      { ...joined, currentMatchday: world.currentMatchday + 1, activePressConference: null },
      'PRE_MATCH'
    );
    const qIds2 = (pk2.questionsQueue ?? []).map((q) => q.id);
    expect(new Set(qIds2).size).toBe(qIds2.length);
    const overlap = qIds2.filter((id) => qIds1.includes(id));
    expect(overlap).toEqual([]);

    // 4) Cooldown history stays bounded at PRESS_QUESTION_COOLDOWN_LIMIT
    let rolling: GameState = { ...world, recentPressQuestionIds: [] };
    for (let i = 0; i < 12; i++) {
      const nextPk = createDynamicPressConference(
        { ...rolling, currentMatchday: world.currentMatchday + i, activePressConference: null },
        i % 2 === 0 ? 'PRE_MATCH' : 'POST_MATCH'
      );
      rolling = respondPressOptIn({ ...rolling, activePressConference: nextPk }, true);
    }
    expect((rolling.recentPressQuestionIds ?? []).length).toBeLessThanOrEqual(
      PRESS_QUESTION_COOLDOWN_LIMIT
    );
  });

  it('Phase 3: Wechsel-Matrix, Wechsel-Slots, Trainings-Synergien, Abendkurve, Kapitäns-Gründe, Kabinen-Moral & Veteranen-Umschulung', () => {
    const club = world.clubs[startClubId];
    const userLeague = world.leagues[club.leagueId];

    // 1) 'Standards' is strictly excluded from ALL_TRAINING_FOCUSES
    expect((ALL_TRAINING_FOCUSES as readonly string[]).includes('Standards')).toBe(false);
    expect((ALL_TRAINING_FOCUSES as readonly string[]).includes('Positionsspiel')).toBe(true);

    // 2) Bench substitution matrix ranks best position-fit higher
    const lineupIds = Object.values(club.tactics.lineup).filter((id): id is string => Boolean(id));
    const outP = world.players[lineupIds[0]];
    const benchCandidates = club.rosterIds
      .filter((id) => !lineupIds.includes(id))
      .slice(0, 5)
      .map((id) => ({
        ...world.players[id],
        injuryDaysRemaining: 0,
        suspensionMatches: 0,
      }));
    const matrix = buildBenchSubstitutionMatrix(outP, benchCandidates, outP.primaryPosition);
    expect(matrix.length).toBe(benchCandidates.length);
    for (let i = 1; i < matrix.length; i++) {
      expect(matrix[i - 1].comparison.effectiveDelta).toBeGreaterThanOrEqual(
        matrix[i].comparison.effectiveDelta
      );
      expect(matrix[i].rank).toBe(i + 1);
    }

    // 3) Substitution quota: HT (45') free, same-minute batch = 1 slot, injury exception grants +1 sub
    const myFx = userLeague.fixtures.find(
      (f) => f.matchday === 1 && (f.homeClubId === startClubId || f.awayClubId === startClubId)
    )!;
    const baseSession = createLiveMatchSession(world, myFx, userLeague.name);
    const isHome = baseSession.homeClubId === startClubId;
    const htSession = { ...baseSession, minute: 45 };
    expect(inspectSubstitutionQuota(htSession, startClubId).consumesSlot).toBe(false);
    const batchSession = {
      ...baseSession,
      minute: 62,
      modifiers: {
        ...baseSession.modifiers,
        homeLastSubMinute: isHome ? 62 : undefined,
        awayLastSubMinute: !isHome ? 62 : undefined,
      },
    };
    expect(inspectSubstitutionQuota(batchSession, startClubId).consumesSlot).toBe(false);
    const injuredOutId = (isHome ? baseSession.activeHomeLineup : baseSession.activeAwayLineup)[0];
    const maxedSession = {
      ...baseSession,
      minute: 75,
      injuredPlayerIds: [injuredOutId],
      modifiers: {
        ...baseSession.modifiers,
        homeSubsUsed: isHome ? 5 : 0,
        awaySubsUsed: !isHome ? 5 : 0,
        homeSubSlotsUsed: isHome ? 3 : 0,
        awaySubSlotsUsed: !isHome ? 3 : 0,
      },
    };
    expect(inspectSubstitutionQuota(maxedSession, startClubId).allowed).toBe(false);
    const injuryEx = inspectSubstitutionQuota(maxedSession, startClubId, injuredOutId, world.players);
    expect(injuryEx.allowed).toBe(true);
    expect(injuryEx.isInjuryException).toBe(true);

    // 4) Training synergies & evening fatigue curve (18:00–19:30)
    const testTimetable = {
      Mo: [
        { slot: 'Vormittag' as const, timeLabel: '09:30–11:30', hours: 2, focus: 'Passen' as const },
        { slot: 'Nachmittag' as const, timeLabel: '14:00–16:00', hours: 2, focus: 'Pressing' as const },
        { slot: 'Abend' as const, timeLabel: '18:00–19:30', hours: 1.5, focus: 'Positionsspiel' as const },
      ],
      Di: [
        { slot: 'Vormittag' as const, timeLabel: '09:30–11:30', hours: 2, focus: 'Dribbling' as const },
        { slot: 'Nachmittag' as const, timeLabel: '14:00–16:00', hours: 2, focus: 'Schuss' as const },
        { slot: 'Abend' as const, timeLabel: '18:00–19:30', hours: 1.5, focus: 'Frei' as const },
      ],
      Mi: [
        { slot: 'Vormittag' as const, timeLabel: '09:30–11:30', hours: 2, focus: 'Athletik' as const },
        { slot: 'Nachmittag' as const, timeLabel: '14:00–16:00', hours: 2, focus: 'Frei' as const },
        { slot: 'Abend' as const, timeLabel: '18:00–19:30', hours: 1.5, focus: 'Frei' as const },
      ],
      Do: [
        { slot: 'Vormittag' as const, timeLabel: '09:30–11:30', hours: 2, focus: 'Positionsspiel' as const },
        { slot: 'Nachmittag' as const, timeLabel: '14:00–16:00', hours: 2, focus: 'Frei' as const },
        { slot: 'Abend' as const, timeLabel: '18:00–19:30', hours: 1.5, focus: 'Pressing' as const },
      ],
      Fr: [
        { slot: 'Vormittag' as const, timeLabel: '09:30–11:30', hours: 2, focus: 'Frei' as const },
        { slot: 'Nachmittag' as const, timeLabel: '14:00–16:00', hours: 2, focus: 'Frei' as const },
        { slot: 'Abend' as const, timeLabel: '18:00–19:30', hours: 1.5, focus: 'Defensivarbeit' as const },
      ],
    };
    const synergies = evaluateWeeklyTrainingSynergies(testTimetable);
    expect(synergies.length).toBeGreaterThanOrEqual(2);
    const curve = computeEveningFatigueCurve(testTimetable);
    expect(curve.eveningSessionsCount).toBe(3);
    expect(curve.tripleShiftDays).toContain('Mo');
    expect(curve.extraEnergyDrain).toBeGreaterThan(0);

    // 5) Captain compatibility includes itemized PRO/CONTRA reasons & personality
    const capCandidate = { ...world.players[lineupIds[0]], age: 29, personality: 'Loyal' as const };
    const capRep = evaluateCaptainCompatibility(capCandidate, club, world);
    expect(capRep.reasons.length).toBeGreaterThanOrEqual(2);
    expect(capRep.reasons.some((r) => r.impact === 'PRO' || r.impact === 'CONTRA')).toBe(true);

    // 6) Team dinner returns structured outcome spectrum without breaking budget check
    const richState: GameState = {
      ...world,
      clubs: { ...world.clubs, [startClubId]: { ...club, transferBudget: 500000 } },
    };
    const dinner = holdTeamDinner(richState, 'STANDARD');
    expect(dinner.error).toBeUndefined();
    expect(['DURCHBRUCH', 'NEUTRAL', 'KATER']).toContain(dinner.outcome);
    expect(dinner.headline).toBeTruthy();

    // 7) Bench/tribune morale streaks drop morale for excluded players
    const tribunePlayerId = club.rosterIds.find((id) => !lineupIds.includes(id) && !club.tactics.bench.includes(id));
    if (tribunePlayerId) {
      const preMorale = world.players[tribunePlayerId].morale;
      const seededMoraleState: GameState = {
        ...world,
        players: {
          ...world.players,
          [tribunePlayerId]: {
            ...world.players[tribunePlayerId],
            consecutiveTribuneMatches: 3,
            personality: 'Hitzkopf',
          },
        },
      };
      const afterMorale = applySquadPlayingTimeMorale(seededMoraleState, startClubId, lineupIds);
      expect(afterMorale.players[tribunePlayerId].consecutiveTribuneMatches).toBe(4);
      expect(afterMorale.players[tribunePlayerId].morale).toBeLessThan(preMorale);
    }

    // 8) Retiring player conversion keeps strictly the 9 valid staff roles & computes role overall
    const vetId = club.rosterIds.find((id) => world.players[id].primaryPosition !== 'TW')!;
    const vetReadyState: GameState = {
      ...world,
      players: {
        ...world.players,
        [vetId]: {
          ...world.players[vetId],
          age: 34,
          retiringAtSeasonEnd: true,
        },
      },
    };
    const conv = convertRetiringPlayerToStaff(vetReadyState, vetId, 'CO_TRAINER', false);
    expect(conv.error).toBeUndefined();
    expect(conv.createdStaff?.role).toBe('Trainer');
    expect(ALL_STAFF_ROLES).toContain(conv.createdStaff!.role);
    expect(getStaffRoleOverall(conv.createdStaff!)).toBeGreaterThan(0);
    expect(conv.state.clubs[startClubId].rosterIds.includes(vetId)).toBe(false);
  });

  it('Phase 4: Budget-Vorschau, Abwerbe-Widerstand, Bosman 6M, Leihe/Kaufoption/Rückruf, Ultimatum, Einfrieren, Scouting-Report, Jugend & Eingewöhnung', () => {
    const club = world.clubs[startClubId];

    // 1) Contract budget preview includes yearly bonuses & flags over-budget
    const preview = previewContractBudgetImpact(world, startClubId, club.salaryBudgetYearly + 50000, {
      appearanceBonus: 2000,
      goalBonus: 1500,
      cleanSheetBonus: 1000,
      immediateCashCost: club.transferBudget + 1000,
      position: 'IV',
    });
    expect(preview.overWageBudget).toBe(true);
    expect(preview.overTransferBudget).toBe(true);
    expect(preview.estimatedYearlyBonuses).toBeGreaterThan(0);

    // 2) Poaching resistance blocks or raises multiplier for key captains at rival clubs
    const rivalClub = Object.values(world.clubs).find((c) => c.id !== startClubId && c.leagueId === 'de-bl1')!;
    const rivalCaptainId = rivalClub.tactics.captainId ?? rivalClub.rosterIds[0];
    const rivalStar = {
      ...world.players[rivalCaptainId],
      transferListed: false,
      loanListed: false,
      contractUntil: world.seasonStartYear + 4,
    };
    const resistance = evaluatePoachingResistance(world, rivalStar);
    expect(['HOCH', 'UNVERKÄUFLICH']).toContain(resistance.level);
    expect(resistance.multiplier).toBeGreaterThan(1.2);

    // 3) Bosman 6-month window: expiring player blocked at MD 5, eligible at MD 20
    const expiringPlayer = {
      ...rivalStar,
      id: 'exp-bosman-test',
      clubId: rivalClub.id,
      contractUntil: world.seasonStartYear + 1,
    };
    expect(isBosmanEligible({ ...world, currentMatchday: 5, currentDate: `${world.seasonStartYear}-09-15` }, expiringPlayer)).toBe(false);
    expect(isBosmanEligible({ ...world, currentMatchday: 20, currentDate: `${world.seasonStartYear + 1}-02-01` }, expiringPlayer)).toBe(true);

    // 4) Loan recall & exercise loan buy option
    const myPlayerId = club.rosterIds.find((id) => world.players[id].primaryPosition !== 'TW')!;
    const loanedOutState: GameState = {
      ...world,
      clubs: {
        ...world.clubs,
        [startClubId]: { ...club, rosterIds: club.rosterIds.filter((id) => id !== myPlayerId) },
        [rivalClub.id]: { ...rivalClub, rosterIds: [...rivalClub.rosterIds, myPlayerId] },
      },
      players: {
        ...world.players,
        [myPlayerId]: {
          ...world.players[myPlayerId],
          clubId: rivalClub.id,
          loanedFromClubId: startClubId,
          loanRecallAllowed: true,
        },
      },
    };
    const recalled = recallLoanedPlayer(loanedOutState, myPlayerId);
    expect(recalled.error).toBeUndefined();
    expect(recalled.state.players[myPlayerId].clubId).toBe(startClubId);

    const buyOptState: GameState = {
      ...world,
      clubs: {
        ...world.clubs,
        [startClubId]: { ...club, transferBudget: 500000 },
      },
      players: {
        ...world.players,
        [myPlayerId]: {
          ...world.players[myPlayerId],
          clubId: startClubId,
          loanedFromClubId: rivalClub.id,
          loanBuyOption: 100000,
        },
      },
    };
    const bought = exerciseLoanBuyOption(buyOptState, myPlayerId);
    expect(bought.error).toBeUndefined();
    expect(bought.state.players[myPlayerId].loanedFromClubId).toBeUndefined();
    expect(bought.state.clubs[startClubId].transferBudget).toBe(400000);

    // 5) Contract ultimatum & expiration ticks morale down
    const withUlt = issuePlayerContractUltimatum(world, myPlayerId);
    expect(withUlt.error).toBeUndefined();
    expect(withUlt.state.players[myPlayerId].contractUltimatum?.status).toBe('ACTIVE');
    const expiredUlt = advanceContractUltimatums({
      ...withUlt.state,
      currentMatchday: withUlt.state.players[myPlayerId].contractUltimatum!.deadlineMatchday + 1,
    });
    expect(expiredUlt.players[myPlayerId].transferListed).toBe(true);
    expect(expiredUlt.players[myPlayerId].contractUltimatum?.status).toBe('EXPIRED');

    // 6) Freeze long-term injured contract saves 60% salary
    const injState: GameState = {
      ...world,
      players: {
        ...world.players,
        [myPlayerId]: { ...world.players[myPlayerId], injuryDaysRemaining: 42 },
      },
    };
    const frozen = freezeLongTermInjuredContract(injState, myPlayerId);
    expect(frozen.error).toBeUndefined();
    expect(frozen.state.players[myPlayerId].contractFrozen).toBe(true);
    expect((frozen.monthlySavings ?? 0)).toBeGreaterThan(0);

    // 7) Regional talent report is band-first (no numeric potential spoiler) & foreign costs > domestic
    expect(getRegionalTalentReportCost('Südamerika')).toBeGreaterThan(getRegionalTalentReportCost('Deutschland'));
    const withScoutBudget: GameState = {
      ...world,
      clubs: { ...world.clubs, [startClubId]: { ...club, transferBudget: 500000 } },
    };
    const rep = requestRegionalTalentReport(withScoutBudget, 'Deutschland', 'HOHES_POTENZIAL');
    expect(rep.error).toBeUndefined();
    expect(rep.reports.length).toBeGreaterThan(0);
    for (const item of rep.reports) {
      expect(item.estimatedOverallLabel).toMatch(/\d+[-–]\d+/);
      expect('potential' in item).toBe(false);
    }

    // 8) Youth academy cohort profile & training focus update
    expect(world.youthAcademy.cohortProfile?.strengths.length).toBeGreaterThan(0);
    const focused = setYouthTrainingFocus(world, 'Technik & Ballbesitz');
    expect(focused.youthAcademy.trainingFocus).toBe('Technik & Ballbesitz');

    // 9) Acclimation factors & language buddy assignment
    const newcomerId = club.rosterIds[0];
    const buddyId = club.rosterIds[1];
    const acc = computeInitialAcclimation(
      world,
      { ...world.players[newcomerId], nationalityCode: 'JP' },
      club.id
    );
    expect(acc.factors.length).toBeGreaterThan(0);
    const accState: GameState = {
      ...world,
      players: {
        ...world.players,
        [newcomerId]: {
          ...world.players[newcomerId],
          acclimationWeeksRemaining: 6,
          acclimationFactors: acc.factors,
        },
        [buddyId]: { ...world.players[buddyId], acclimationWeeksRemaining: 0 },
      },
    };
    const withBuddy = assignLanguageBuddy(accState, newcomerId, buddyId);
    expect(withBuddy.error).toBeUndefined();
    expect(withBuddy.state.players[newcomerId].languageBuddyAssigned).toBe(true);
    expect(withBuddy.state.players[newcomerId].acclimationWeeksRemaining!).toBeLessThan(6);
  });

  it('Zwischen-Fix: Platz 1 steigt garantiert auf (inkl. alle 5 Regionalligen), Sommerpause, Disziplin-Postfach & Skip-Stopp', () => {
    // 1) Force a low-reputation club (41) to finish 1st in Regionalliga Nord & test 1st in West, 3. Liga, 2. BL
    const nordLeague = world.leagues['de-rl-nord'];
    const lowRepNordClub = nordLeague.clubIds
      .map((id) => world.clubs[id])
      .sort((a, b) => a.reputation - b.reputation)[0];
    const westChampId = world.leagues['de-rl-west'].clubIds[0];
    const l3ChampId = world.leagues['de-l3'].clubIds[0];
    const bl2ChampId = world.leagues['de-bl2'].clubIds[0];

    const riggedLeagues = { ...world.leagues };
    for (const lid of Object.keys(riggedLeagues)) {
      const lg = riggedLeagues[lid];
      const topId =
        lid === 'de-rl-nord'
          ? lowRepNordClub.id
          : lid === 'de-rl-west'
            ? westChampId
            : lid === 'de-l3'
              ? l3ChampId
              : lid === 'de-bl2'
                ? bl2ChampId
                : lg.clubIds[0];
      riggedLeagues[lid] = {
        ...lg,
        fixtures: lg.fixtures.map((f) => ({
          ...f,
          played: true,
          homeScore: f.homeClubId === topId ? 2 : f.awayClubId === topId ? 0 : 1,
          awayScore: f.awayClubId === topId ? 2 : f.homeClubId === topId ? 0 : 1,
        })),
      };
    }

    const endState: GameState = { ...world, leagues: riggedLeagues };
    expect(isUserSeasonComplete(endState)).toBe(true);

    const agedPlayerId = world.clubs[startClubId].rosterIds[0];
    const startAge = world.players[agedPlayerId].age;

    const { nextState: afterTransition } = executeFullSeasonTransition(endState);
    // All 1st-place champions promoted directly!
    expect(afterTransition.leagues['de-l3'].clubIds).toContain(lowRepNordClub.id);
    expect(afterTransition.leagues['de-l3'].clubIds).toContain(westChampId);
    expect(afterTransition.leagues['de-bl2'].clubIds).toContain(l3ChampId);
    expect(afterTransition.leagues['de-bl1'].clubIds).toContain(bl2ChampId);

    // Exact league sizes preserved (18 / 18 / 20 / 18×5)
    expect(afterTransition.leagues['de-bl1'].clubIds).toHaveLength(18);
    expect(afterTransition.leagues['de-bl2'].clubIds).toHaveLength(18);
    expect(afterTransition.leagues['de-l3'].clubIds).toHaveLength(20);
    for (const rl of ['de-rl-nord', 'de-rl-nordost', 'de-rl-west', 'de-rl-suedwest', 'de-rl-bayern']) {
      expect(afterTransition.leagues[rl].clubIds).toHaveLength(18);
    }

    // Every club stays balanced (>= 18 players, >= 2 GKs)
    for (const c of Object.values(afterTransition.clubs)) {
      const bal = validateSquadBalance(c, afterTransition.players);
      expect(bal.goalkeepers).toBeGreaterThanOrEqual(2);
      expect(c.rosterIds.length).toBeGreaterThanOrEqual(18);
    }

    // Archive saved, player aged +1, summer break active & skippable to MD 1
    expect((afterTransition.seasonArchive ?? []).length).toBe(1);
    expect(afterTransition.players[agedPlayerId].age).toBe(startAge + 1);
    expect(afterTransition.summerBreak?.active).toBe(true);
    expect(afterTransition.tournaments['ucl'].participantIds).toHaveLength(16);

    const postBreak = skipSummerBreakToPreseason(afterTransition);
    expect(postBreak.summerBreak).toBeNull();
    expect(postBreak.currentMatchday).toBe(1);
    expect(postBreak.currentDate).toBe(afterTransition.summerBreak?.kickoffDate);

    // 2) Discipline case synced into inbox WITHOUT spoiler effectHints & resolved via replyToInboxMessage
    const club = world.clubs[startClubId];
    const discState = syncIncidentMessagesToInbox({
      ...world,
      activeDisciplineCase: {
        id: 'disc-inbox-1',
        date: world.currentDate,
        playerId: club.rosterIds[0],
        severity: 'SKANDAL',
        headline: 'Nachtleben-Vorfall Test',
        description: 'Interner Verstoß vor dem Spieltag.',
        resolved: false,
      },
    });
    const incMsg = discState.inbox!.find((m) => m.senderType === 'DISZIPLIN_SKANDAL');
    expect(incMsg).toBeDefined();
    expect(incMsg!.options!.every((o) => !o.effectHint)).toBe(true);

    // 3) Mini-calendar skip timeline pauses with stop for open incident message
    const timeline = buildMatchdaySkipTimeline(discState);
    expect(timeline.some((step) => step.stop?.kind === 'INBOX')).toBe(true);

    const resolvedInbox = replyToInboxMessage(discState, incMsg!.id, 'disc:FINE');
    expect(resolvedInbox.activeDisciplineCase?.resolved).toBe(true);
    const updatedMsg = resolvedInbox.inbox!.find((m) => m.id === incMsg!.id)!;
    expect(updatedMsg.resolved).toBe(true);
    expect(updatedMsg.outcomeSummary).toBeTruthy();
  });

  it('Zwischen-Fix: 1 komplette Saison simulieren — realistische Tordifferenzen (kein +90 bis +139)', () => {
    let simState: GameState = generateWorld({
      seed: 202608,
      managerName: 'Balance Tester',
      managerAge: 36,
      managerNationality: 'DE',
      startingClubId: startClubId,
    });

    let guard = 0;
    while (!isUserSeasonComplete(simState) && guard < 42) {
      simState = advanceMatchdayOrchestrator(simState);
      guard++;
    }
    expect(isUserSeasonComplete(simState)).toBe(true);

    const checkedLeagues = ['de-bl1', 'de-bl2', 'de-l3', 'de-rl-west'] as const;
    const stats: Record<string, { minGD: number; maxGD: number; champPts: number; champGF: number; champGA: number }> = {};

    for (const lid of checkedLeagues) {
      const table = simState.leagues[lid].table;
      const gds = table.map((r) => r.goalDifference);
      const minGD = Math.min(...gds);
      const maxGD = Math.max(...gds);
      stats[lid] = {
        minGD,
        maxGD,
        champPts: table[0].points,
        champGF: table[0].goalsFor,
        champGA: table[0].goalsAgainst,
      };
      expect(maxGD).toBeLessThanOrEqual(72);
      expect(minGD).toBeGreaterThanOrEqual(-72);
      expect(maxGD).toBeGreaterThanOrEqual(10);
    }

    console.info('[SAISON-BALANCE-CHECK]', JSON.stringify(stats));
  });

  it('Phase 5: Sponsoren-Staffelung, Verhandlung, Ausstiegsklauseln, Merch-Saisonalität & Trikot-Studio', () => {
    const club = world.clubs[startClubId];
    const rlOffers = generateSponsorOffers(club, world.seasonStartYear, 0);
    expect(rlOffers.every((o) => o.brandTier === 'REGIONAL')).toBe(true);

    const bl1Top = world.clubs[world.leagues['de-bl1'].clubIds[0]];
    const bl1Offers = generateSponsorOffers({ ...bl1Top, reputation: 86 }, world.seasonStartYear, 2);
    expect(bl1Offers.some((o) => o.brandTier === 'INTERNATIONAL')).toBe(true);

    // Negotiation: reasonable demand accepted or countered; extreme demand walkout
    const targetOffer = world.sponsors.availableOffers[0];
    const baseAsk = targetOffer.baseAskAmount ?? targetOffer.annualAmount;
    const negReasonable = negotiateSponsorOffer(world, targetOffer.id, {
      desiredAnnualAmount: baseAsk,
      durationYears: 3,
      exitClause: 'ABSTIEG_SOFORT_ENDE',
    });
    expect(['ACCEPTED', 'COUNTER']).toContain(negReasonable.outcome);

    const negWalkout = negotiateSponsorOffer(world, targetOffer.id, {
      desiredAnnualAmount: baseAsk * 3,
      durationYears: 1,
      exitClause: 'KEINE',
    });
    expect(negWalkout.outcome).toBe('WALKOUT');
    expect(negWalkout.state.sponsors.availableOffers.some((o) => o.id === targetOffer.id)).toBe(false);

    // Scandal exit clause terminates matching sponsor
    const withScandalSponsor: GameState = {
      ...world,
      sponsors: {
        ...world.sponsors,
        mainSponsor: { ...world.sponsors.mainSponsor!, exitClause: 'SKANDAL_KUENDIGUNG' },
        shirt: { ...world.sponsors.mainSponsor!, exitClause: 'SKANDAL_KUENDIGUNG' },
      },
    };
    const exitRes = triggerSponsorExitClauses(withScandalSponsor, 'SKANDAL');
    expect(exitRes.terminatedNames.length).toBeGreaterThanOrEqual(1);
    expect(exitRes.state.sponsors.mainSponsor).toBeNull();

    // Merch seasonality & sliding price tiers
    const xmas = getCurrentMerchSeasonality('2026-12-15', 16);
    expect(xmas.phase).toBe('WEIHNACHTSGESCHAEFT');
    expect(xmas.demandMultiplier).toBeGreaterThan(1.25);

    expect(evaluateMerchPriceTier(70, 70).tier).toBe('Fair');
    expect(evaluateMerchPriceTier(88, 70).tier).toBe('Teuer');
    expect(evaluateMerchPriceTier(115, 70).tier).toBe('Überzogen');
    expect(evaluateMerchPriceTier(115, 70).elasticity).toBeLessThan(evaluateMerchPriceTier(88, 70).elasticity);

    // Jersey Studio JSON & SVG round-trip (pure TS, no DOM)
    const defaultDesign = createDefaultJerseyDesign(club);
    const json = serializeJerseyDesignJson({ ...defaultDesign, collar: 'POLO', pattern: 'HALBIERT', previewNumber: 9 });
    const parsed = parseJerseyDesignJson(json);
    expect(parsed.error).toBeUndefined();
    expect(parsed.design?.collar).toBe('POLO');
    expect(parsed.design?.previewNumber).toBe(9);
    const svgFront = buildJerseySvgString(parsed.design!, 'FRONT', 'Stadtwerke', club.shortName);
    const svgBack = buildJerseySvgString(parsed.design!, 'BACK', 'Stadtwerke', club.shortName);
    expect(svgFront.startsWith('<svg')).toBe(true);
    expect(svgBack).toContain('>9</text>');
  });

  it('Phase 5: Partner-Regeln, Abfindungs-Rechner, Lizenz-Audit, Steuern, Saisonziele & Mitglieder-Wahlen', () => {
    const club = world.clubs[startClubId];

    // 1) Same league partner blocked + fee negotiation check
    const sameLeagueClub = world.leagues[club.leagueId].clubIds.find((id) => id !== startClubId)!;
    const sameEval = inspectPartnershipEligibility(world, sameLeagueClub);
    expect(sameEval.sameLeagueBlocked).toBe(true);
    expect(sameEval.status).toBe('ABGELEHNT');

    // 2) Detailed severance breakdown (player & staff)
    const plBreak = calculateDetailedPlayerSeverance(world, club.rosterIds[0]);
    expect(plBreak).not.toBeNull();
    expect(plBreak!.totalSeverance).toBeGreaterThan(0);
    expect(plBreak!.adminFeeEuro).toBeGreaterThan(0);
    const stBreak = calculateDetailedStaffSeverance(world, club.staffIds[0]);
    expect(stBreak).not.toBeNull();
    expect(stBreak!.totalSeverance).toBeGreaterThan(0);

    // 3) Training camp window enriched metadata
    const win = getTrainingCampWindowStatus(world);
    expect(win.openWindow).toBe('SOMMER');
    expect(win.summerWindowLabel.length).toBeGreaterThan(0);
    expect(win.winterWindowLabel.length).toBeGreaterThan(0);

    // 4) Licensing audit & corporate tax only on positive surplus
    const heavilyInDebt: GameState = {
      ...world,
      clubs: { ...world.clubs, [startClubId]: { ...club, transferBudget: -450000 } },
      finances: { ...world.finances, debt: 600000 },
    };
    const badAudit = evaluateLicensingAudit(heavilyInDebt);
    expect(badAudit.status).toBe('GEFAEHRDET');
    expect(badAudit.conditions.length).toBeGreaterThan(0);

    const deficitWeek = evaluateWeeklyFinancesAndDebt(heavilyInDebt);
    expect(deficitWeek.finances.taxLedger?.lastWeeklyTaxAndLevy).toBe(0);

    // 5) Tiered season objectives (Pflicht / Wunsch / Bonus)
    const tiered = buildTieredSeasonObjectives(club, world.leagues[club.leagueId], world.seasonStartYear, 'Klassenerhalt');
    expect(tiered.pflicht.tier).toBe('PFLICHT');
    expect(tiered.wunsch.tier).toBe('WUNSCH');
    expect(tiered.bonus.tier).toBe('BONUS');
    const prog = evaluateTieredObjectivesProgress(world, false);
    expect(prog?.pflicht.status).toBeDefined();

    // 6) Member election at matchday 6 enforces strict 50+1 without spoilers
    const md6State: GameState = { ...world, currentMatchday: 6 };
    const withElection = evaluateWeeklyGovernanceAndUltras(md6State);
    expect(withElection.governance?.activeElection).not.toBeNull();
    const firstChoice = withElection.governance!.activeElection!.options[0].id;
    const voted = voteInMemberElection(withElection, firstChoice);
    expect(voted.error).toBeUndefined();
    expect(voted.state.governance?.activeElection).toBeNull();
    expect(voted.state.governance?.electionHistory.length).toBe(1);

    // Verify strict 50+1 blocks Rendite-Investor
    const roiTemplate = INVESTOR_POOL.find((i) => i.id === 'inv-roi')!;
    const locked501: GameState = {
      ...world,
      governance: { ...world.governance!, strict50Plus1Enforced: true },
      finances: {
        ...world.finances,
        availableInvestors: world.finances.availableInvestors.some((i) => i.id === 'inv-roi')
          ? world.finances.availableInvestors
          : [
              {
                id: roiTemplate.id,
                name: roiTemplate.name,
                kind: roiTemplate.kind,
                cashInjection: 1500000,
                conditionLabel: roiTemplate.conditionLabel,
                targetObjective: roiTemplate.targetObjective,
                boardUltimatumFloor: roiTemplate.boardUltimatumFloor,
              },
              ...world.finances.availableInvestors,
            ],
      },
    };
    const roiBlocked = acceptInvestorOffer(locked501, 'inv-roi');
    expect(roiBlocked.error).toContain('50+1');
  });

  it('Phase 6: Nachspielzeit, Nerven-Faktor, Halbzeit-Ansprache, Eingespieltheit, Testspiele, Rekorde & Meilensteine', () => {
    const club = world.clubs[startClubId];
    const userLeague = world.leagues[club.leagueId];
    const fx = userLeague.fixtures.find(
      (f) => f.matchday === 1 && (f.homeClubId === startClubId || f.awayClubId === startClubId)
    )!;
    const oppId = fx.homeClubId === startClubId ? fx.awayClubId : fx.homeClubId;

    // 1) Interactive match pauses on halftimeTalkPending at minute 45 & formats stoppage time
    let session = createLiveMatchSession(world, fx, userLeague.name);
    expect(session.homeNerveRating).toBeGreaterThanOrEqual(25);
    expect(calculateTeamNerveRating(world, startClubId, session.activeHomeLineup)).toBeGreaterThanOrEqual(25);
    while (session.minute < 45) {
      session = stepLiveMatchMinute(world, session);
    }
    expect(session.halftimeTalkPending).toBe(true);
    session = applyHalftimeTalk(world, session, startClubId, 'WACHRUETTELN');
    expect(session.halftimeTalkPending).toBe(false);
    while (!session.isFinished && session.minute < 100) {
      session = stepLiveMatchMinute(world, session);
    }
    expect(session.isFinished).toBe(true);
    expect(session.secondHalfStoppageMinutes ?? 0).toBeGreaterThanOrEqual(2);
    expect(formatMatchMinuteLabel(93, false)).toBe('90+3’');
    expect(formatMatchMinuteLabel(105, true)).toBe('105’');

    // Instant sim completes cleanly without halftime pause
    const instant = simulateFixtureInstant(world, fx, userLeague.name);
    expect(instant.isFinished).toBe(true);
    expect(instant.halftimeTalkPending).toBe(false);

    // 2) Formation familiarity & opponent briefing
    const famBefore = getFormationFamiliarity(club, club.tactics.formation);
    const otherForm = ALL_FORMATIONS.find((f) => f !== club.tactics.formation)!;
    expect(famBefore).toBeGreaterThan(getFormationFamiliarity(club, otherForm));
    const raised = advanceClubFormationFamiliarity(club, 5, 0);
    expect(raised.formationFamiliarity![club.tactics.formation]).toBe(Math.min(100, famBefore + 5));

    const briefing = buildOpponentPreMatchBriefing(world, oppId);
    expect(briefing).not.toBeNull();
    expect(briefing!.keyPlayerName.length).toBeGreaterThan(0);
    expect(briefing!.tacticalTip.length).toBeGreaterThan(0);

    // 3) Preseason friendlies, Summer Cup & Opening Festival (open at MD 1, blocked at MD 8)
    expect(getPreseasonEventWindowStatus(world).canPlayFriendly).toBe(true);
    const friendly = playPreseasonFriendly(world, 'REGIONAL_TEST');
    expect(friendly.error).toBeUndefined();
    expect(friendly.state.preseasonEvents?.history.length).toBe(1);

    const cup = playPreseasonFriendly(friendly.state, 'SOMMER_CUP');
    expect(cup.error).toBeUndefined();

    const funded: GameState = {
      ...cup.state,
      clubs: { ...cup.state.clubs, [startClubId]: { ...cup.state.clubs[startClubId], transferBudget: 250000 } },
    };
    const fest = hostSeasonOpeningFestival(funded);
    expect(fest.error).toBeUndefined();
    expect(fest.state.clubs[startClubId].fanApproval).toBeGreaterThan(club.fanApproval);

    const blockedFriendly = playPreseasonFriendly({ ...world, currentMatchday: 8 }, 'REGIONAL_TEST');
    expect(blockedFriendly.error).toBeDefined();

    // 4) Dynamic market value & media column
    const hotPlayerId = club.rosterIds[0];
    const hotState: GameState = {
      ...world,
      currentMatchday: 3,
      players: {
        ...world.players,
        [hotPlayerId]: { ...world.players[hotPlayerId], form: 88 },
      },
      clubRecords: { ...world.clubRecords, currentWinStreak: 4 },
    };
    const mvUp = updateDynamicMarketValues(hotState, 'WEEKLY_STREAK', [startClubId]);
    expect(mvUp.players[hotPlayerId].marketValue).toBeGreaterThanOrEqual(hotState.players[hotPlayerId].marketValue);
    const withCol = maybeGenerateMediaColumn(mvUp);
    expect((withCol.mediaColumns ?? []).length).toBeGreaterThanOrEqual(1);

    // 5) Contextual records, Home/Away + Season Ewige Tabelle & Milestones
    const rec = recordMatchForRivalryAndRecords(world, oppId, 5, 0, false, {
      isHome: true,
      competitionName: userLeague.name,
      matchday: 1,
      attendance: 4200,
    });
    expect(rec.clubRecords.biggestWin?.competitionName).toBe(userLeague.name);
    expect(rec.clubRecords.biggestWin?.venue).toBe('Heim');
    expect(rec.clubRecords.recordAttendance?.attendance).toBe(4200);

    const sampleFx = [
      { ...fx, played: true, homeScore: 2, awayScore: 0 },
    ];
    const updatedAllTime = updateAllTimeTableFromFixtures(
      world.allTimeTable ?? [],
      sampleFx,
      world.clubs,
      '2026/27'
    );
    const homeRow = updatedAllTime.find((r) => r.clubId === fx.homeClubId)!;
    const awayRow = updatedAllTime.find((r) => r.clubId === fx.awayClubId)!;
    expect(homeRow.home!.points + homeRow.away!.points).toBe(homeRow.points);
    expect(homeRow.bySeason?.['2026/27']?.home.points).toBe(3);
    expect(awayRow.bySeason?.['2026/27']?.away.points).toBe(0);

    const teenId = session.activeHomeLineup[0];
    const vetId = session.activeHomeLineup[1];
    const milestonePrep: GameState = {
      ...world,
      players: {
        ...world.players,
        [teenId]: { ...world.players[teenId], age: 17, careerClubAppearances: 0, debutRecordedForClubId: undefined },
        [vetId]: { ...world.players[vetId], age: 29, careerClubAppearances: 99 },
      },
    };
    const afterMs = recordPostMatchMilestones(milestonePrep, session, session.homeClubId);
    expect(afterMs.milestones?.some((m) => m.category === 'DEBUET_JUNG')).toBe(true);
    expect(afterMs.milestones?.some((m) => m.category === 'JUBILAEUM_SPIELE' && m.title.includes('100.'))).toBe(true);
  });

  it('v0.5.2: Spielfeld-Koordinaten, Club-Aliases, knappe Sponsoren, großer Investoren-Pool, Staff, Jugend-Plan & Multi-OS-Release', () => {
    // 1) All 10 formation coordinates cleanly distributed (strikers well off top goal line)
    for (const [name, slots] of Object.entries(FORMATIONS)) {
      expect(slots).toHaveLength(11);
      for (const s of slots) {
        expect(s.x, `${name}.${s.slotId}.x`).toBeGreaterThanOrEqual(10);
        expect(s.x, `${name}.${s.slotId}.x`).toBeLessThanOrEqual(90);
        expect(s.y, `${name}.${s.slotId}.y`).toBeGreaterThanOrEqual(22);
        expect(s.y, `${name}.${s.slotId}.y`).toBeLessThanOrEqual(92);
        if (s.requiredPosition === 'ST') {
          expect(s.y, `${name}.${s.slotId} ST y`).toBeGreaterThanOrEqual(24);
        }
      }
    }

    // 2) Distinct club aliases (no lazy single-letter drops or reserve teams)
    for (const c of ALL_CLUB_SEEDS) {
      expect(c.name).not.toMatch(/Bayrn|Dortmnd|Leverkusn|Manchestr|Barclona|\bU23\b|\bU21\b|\bII\b/i);
    }

    // 3) Scarce/rotating sponsors & larger rotating investor pool
    const club = world.clubs[startClubId];
    const scarceRl = generateSponsorOffers(club, world.seasonStartYear, 0, 1);
    expect(scarceRl.length).toBeLessThanOrEqual(3);
    expect(scarceRl.every((o) => typeof o.expiresMatchday === 'number')).toBe(true);
    expect(INVESTOR_POOL.length).toBeGreaterThanOrEqual(12);
    expect(world.finances.availableInvestors.length).toBeGreaterThanOrEqual(2);

    // 4) Staff market quality labels & reputation willingness check
    expect(getStaffQualityLabel(85)).toBe('Spitzenklasse');
    expect(getStaffQualityLabel(55)).toBe('Solide');
    expect(world.freeAgentStaffIds.length).toBe(45);
    const highRepStaffId = world.freeAgentStaffIds.find((id) => (world.staff[id]?.minClubReputation ?? 0) > club.reputation + 4);
    if (highRepStaffId) {
      const blocked = hireStaffCandidate(world, highRepStaffId);
      expect(blocked.error).toBeDefined();
    }

    // 5) Real Youth Academy training schedule & progression
    const scheduled = updateYouthSchedule(world, {
      sessionsPerWeek: 6,
      intensity: 'Intensiv',
      Mo: 'Athletik & Tempo',
      Di: 'Technik & Ballannahme',
    });
    expect(scheduled.youthAcademy.schedule?.sessionsPerWeek).toBe(6);
    expect(scheduled.youthAcademy.avgLoad).toBeGreaterThan(70);
    const afterYouthWeek = advanceWeeklyYouthAndReserve(scheduled);
    expect(
      afterYouthWeek.youthAcademy.prospects.some((p) => (p.developmentProgress ?? 0) > 0 || (p.lastGrowthDelta ?? 0) > 0)
    ).toBe(true);

    // 6) Multi-OS package.json, icon.png (512x512) & GitHub Actions workflow sanity
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8'));
    expect(pkg.version).toBe('0.5.2');
    expect(pkg.build?.nsis?.oneClick).toBe(false);
    expect(pkg.build?.nsis?.allowToChangeInstallationDirectory).toBe(true);
    expect(pkg.build?.nsis?.deleteAppDataOnUninstall).toBe(false);
    expect(pkg.build?.mac?.target).toBeDefined();
    expect(pkg.build?.linux?.target).toBeDefined();
    const publishEntry = Array.isArray(pkg.build?.publish) ? pkg.build.publish[0] : pkg.build?.publish;
    expect(publishEntry?.provider).toBe('github');
    expect(fs.existsSync(path.resolve(process.cwd(), 'build/icon.png'))).toBe(true);
    const wf = fs.readFileSync(path.resolve(process.cwd(), '.github/workflows/build-windows.yml'), 'utf-8');
    expect(wf).toContain('windows-latest');
    expect(wf).toContain('macos-latest');
    expect(wf).toContain('ubuntu-latest');
    expect(wf).toContain('softprops/action-gh-release@v2');

    // 7) Live match real-time stats, condition drain, lineup snapshot & AI opponent live subs
    const userLeague = world.leagues[club.leagueId];
    const liveFx = userLeague.fixtures.find(
      (f) => f.matchday === 1 && (f.homeClubId === startClubId || f.awayClubId === startClubId)
    )!;
    const isUserHome = liveFx.homeClubId === startClubId;
    const oppId = isUserHome ? liveFx.awayClubId : liveFx.homeClubId;
    let liveSess = createLiveMatchSession(world, liveFx, userLeague.name);
    const startUserStarter = (isUserHome ? liveSess.activeHomeLineup : liveSess.activeAwayLineup)[1];
    const initialUserEnergy = liveSess.livePlayerEnergy?.[startUserStarter] ?? 86;
    const initialUserLineup = [...(isUserHome ? liveSess.activeHomeLineup : liveSess.activeAwayLineup)];

    // Step 85 minutes with AI subs enabled (never auto-subbing the user)
    for (let m = 0; m < 85; m++) {
      liveSess = stepLiveMatchMinute(world, liveSess, { autoSim: false, enableAiSubs: true });
      liveSess = { ...liveSess, halftimeTalkPending: false };
    }
    expect(liveSess.homeShots).toBeGreaterThanOrEqual(liveSess.homeShotsOnTarget ?? 0);
    expect(liveSess.awayShots).toBeGreaterThanOrEqual(liveSess.awayShotsOnTarget ?? 0);
    expect((liveSess.homeFouls ?? 0) + (liveSess.awayFouls ?? 0)).toBeGreaterThan(0);
    expect((liveSess.homeCorners ?? 0) + (liveSess.awayCorners ?? 0)).toBeGreaterThan(0);
    expect((liveSess.homeXg ?? 0) + (liveSess.awayXg ?? 0)).toBeGreaterThan(0);
    expect(liveSess.livePlayerEnergy?.[startUserStarter] ?? 100).toBeLessThan(initialUserEnergy);
    // User lineup untouched by AI auto-subs
    expect(isUserHome ? liveSess.activeHomeLineup : liveSess.activeAwayLineup).toEqual(initialUserLineup);
    // AI opponent made at least 1 substitution automatically
    expect((liveSess.substitutions ?? []).some((s) => s.clubId === oppId)).toBe(true);

    // User manual substitution reflected in snapshot
    const userBenchCandidate = getLiveMatchTeamLineupSnapshot(world, liveSess, startClubId).bench[0];
    expect(userBenchCandidate).toBeDefined();
    const afterUserSub = applyLiveIntervention(liveSess, startClubId, 'SUBSTITUTE', world.players, {
      outPlayerId: startUserStarter,
      inPlayerId: userBenchCandidate.id,
    });
    const userSnap = getLiveMatchTeamLineupSnapshot(world, afterUserSub, startClubId);
    const totalActive =
      userSnap.groups.TOR.length +
      userSnap.groups.ABWEHR.length +
      userSnap.groups.MITTELFELD.length +
      userSnap.groups.STURM.length;
    expect(totalActive).toBe(11);
    expect(userSnap.subbedOut.some((s) => s.player.id === startUserStarter)).toBe(true);
    expect(userSnap.playerStatus[userBenchCandidate.id]?.subInMinute).toBe(afterUserSub.minute);
    expect(userSnap.playerStatus[startUserStarter]?.subOutMinute).toBe(afterUserSub.minute);
  });
});

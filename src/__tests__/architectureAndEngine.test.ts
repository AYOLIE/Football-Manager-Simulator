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
import { ALL_STAFF_ROLES, ALL_TRAINING_FOCUSES, type GameState } from '../types';
import {
  acceptIncomingOffer,
  acceptInvestorOffer,
  advanceTournamentNextRound,
  ALL_FORMATIONS,
  answerDynamicPressConference,
  applyLiveIntervention,
  AVAILABLE_TRAINING_CAMPS,
  bookTrainingCamp,
  buildSeasonAwards,
  calculateScoutingCost,
  computeDressingRoom,
  computeMatchdayDate,
  counterIncomingOffer,
  createDfbPokalFixture,
  createDynamicPressConference,
  createLiveMatchSession,
  createTrophyEntry,
  establishPartnership,
  evaluateBoardAndChecks,
  evaluateHomeMatchAttendance,
  evaluateWeeklyFinancesAndDebt,
  generateIncomingAiOffers,
  generateWeatherForFixture,
  getAvailablePartnerClubs,
  getDisplayedPlayerCard,
  getMaxCoSponsorsForClub,
  getRoleSpecificStats,
  getTacticsImpactSummary,
  getTeamDinnerCost,
  holdTeamDinner,
  inspectPartnershipEligibility,
  isBosmanEligible,
  isDeadlineDayMatchday,
  launchMerchDropOrCampaign,
  movePlayerToReserve,
  negotiateContractExtension,
  openBosmanNegotiation,
  openTransferNegotiation,
  pickRefereeForFixture,
  promoteYouthProspect,
  reallocateEuroSlotsFromCoefficients,
  recordMatchForRivalryAndRecords,
  rejectIncomingOffer,
  renameTrophy,
  replyToInboxMessage,
  resolveDisciplineCase,
  respondPressOptIn,
  sendPlayerToFarmteamLoan,
  setClubCaptains,
  setClubTicketPrice,
  setMerchItemPrice,
  signSponsorDeal,
  simulateFixtureInstant,
  STANDARD_TROPHIES_CATALOG,
  stepLiveMatchMinute,
  submitAgentContractOffer,
  submitClubOffer,
  terminatePlayerWithSeverance,
  terminateStaffWithSeverance,
  toggleMerchItem,
  toggleWatchlistPlayer,
  triggerManualDismissal,
  unlockReserveTeam,
  updateTrophyDetails,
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
    expect(finished.minute).toBe(90);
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

  it('v0.4.0: Version 0.4.0, 105+ PK-Fragen (je >= 5 Optionen), alle 8 Sonder-Trigger & Opt-In', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8'));
    expect(pkg.version).toBe('0.4.0');
    expect(world.version).toBe('0.4.0');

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
});

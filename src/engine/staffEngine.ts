import {
  STAFF_ROLE_STAT_LABELS,
  type GameState,
  type Player,
  type SeveranceBreakdown,
  type StaffMember,
  type StaffRole,
  type StaffSubAttributes,
} from '../types';
import { autoPickLineup } from './tactics';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function formatSeasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`;
}

export function computeRoleSpecificAttributes(
  role: StaffRole,
  base: StaffSubAttributes,
  skill: number
): Record<string, number> {
  const [l1, l2, l3] = STAFF_ROLE_STAT_LABELS[role];
  switch (role) {
    case 'Trainer':
      return {
        [l1]: clamp(base.taktik, 30, 98),
        [l2]: clamp(base.jugend * 0.55 + base.taktik * 0.45, 30, 98),
        [l3]: clamp(base.kommunikation, 30, 98),
      };
    case 'Athletiktrainer':
      return {
        [l1]: clamp(base.fitness, 30, 98),
        [l2]: clamp(base.fitness * 0.65 + base.kommunikation * 0.35, 30, 98),
        [l3]: clamp(base.fitness * 0.7 + skill * 0.3, 30, 98),
      };
    case 'Physio':
      return {
        [l1]: clamp(base.fitness + 2, 30, 98),
        [l2]: clamp(base.fitness * 0.75 + base.kommunikation * 0.25, 30, 98),
        [l3]: clamp(base.fitness * 0.8 + skill * 0.2, 30, 98),
      };
    case 'Teamarzt':
      return {
        [l1]: clamp(base.fitness + 3, 30, 98),
        [l2]: clamp(skill * 0.4 + base.fitness * 0.6, 30, 98),
        [l3]: clamp(base.fitness * 0.75 + base.kommunikation * 0.25, 30, 98),
      };
    case 'Scout':
      return {
        [l1]: clamp(base.taktik * 0.5 + skill * 0.5, 30, 98),
        [l2]: clamp(base.kommunikation * 0.7 + skill * 0.3, 30, 98),
        [l3]: clamp(base.jugend * 0.65 + base.taktik * 0.35, 30, 98),
      };
    case 'Sportdirektor':
      return {
        [l1]: clamp(base.kommunikation + 3, 30, 98),
        [l2]: clamp(base.taktik * 0.4 + base.kommunikation * 0.6, 30, 98),
        [l3]: clamp(skill * 0.5 + base.kommunikation * 0.5, 30, 98),
      };
    case 'Jugendleiter':
      return {
        [l1]: clamp(base.jugend + 2, 30, 98),
        [l2]: clamp(base.jugend * 0.7 + base.taktik * 0.3, 30, 98),
        [l3]: clamp(base.kommunikation * 0.55 + base.jugend * 0.45, 30, 98),
      };
    case 'Jugendcoach':
      return {
        [l1]: clamp(base.jugend + 1, 30, 98),
        [l2]: clamp(base.jugend * 0.55 + base.taktik * 0.45, 30, 98),
        [l3]: clamp(base.kommunikation * 0.6 + base.jugend * 0.4, 30, 98),
      };
    case 'Jugendscout':
      return {
        [l1]: clamp(base.jugend * 0.75 + skill * 0.25, 30, 98),
        [l2]: clamp(base.jugend * 0.65 + base.taktik * 0.35, 30, 98),
        [l3]: clamp(base.kommunikation * 0.7 + base.jugend * 0.3, 30, 98),
      };
  }
}

export function getRoleSpecificStats(member: StaffMember): Array<{ label: string; value: number }> {
  const labels = STAFF_ROLE_STAT_LABELS[member.role];
  const baseAttrs = member.attributes ?? {
    taktik: member.skill,
    jugend: member.skill,
    fitness: member.tacticalOrMedicalSkill ?? member.skill,
    kommunikation: member.skill,
  };
  const map =
    member.roleAttributes && labels.every((l) => typeof member.roleAttributes?.[l] === 'number')
      ? member.roleAttributes
      : computeRoleSpecificAttributes(member.role, baseAttrs, member.skill);
  return labels.map((label) => ({ label, value: map[label] ?? member.skill }));
}

export function getStaffRoleOverall(member: StaffMember): number {
  const stats = getRoleSpecificStats(member);
  if (stats.length === 0) return member.skill;
  return Math.round(stats.reduce((s, st) => s + st.value, 0) / stats.length);
}

export function getStaffQualityLabel(
  overall: number
): 'Basis' | 'Solide' | 'Gut' | 'Stark' | 'Spitzenklasse' {
  if (overall >= 82) return 'Spitzenklasse';
  if (overall >= 72) return 'Stark';
  if (overall >= 61) return 'Gut';
  if (overall >= 50) return 'Solide';
  return 'Basis';
}

export function hireStaffCandidate(
  state: GameState,
  staffId: string
): { state: GameState; error?: string } {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[userClubId];
  const candidate = state.staff[staffId];
  if (!club || !candidate) return { state, error: 'Mitarbeiter nicht gefunden.' };
  if (candidate.clubId === userClubId) return { state, error: 'Bereits unter Vertrag.' };
  if (candidate.clubId !== null) {
    return { state, error: 'Dieser Mitarbeiter steht bei einem anderen Verein unter Vertrag.' };
  }
  const minRep = candidate.minClubReputation ?? 0;
  if (club.reputation + 4 < minRep) {
    return {
      state,
      error: `${candidate.lastName} verlangt höheres Vereinsansehen (mind. ${minRep}, aktuell ${club.reputation}).`,
    };
  }
  const signOn = Math.round(candidate.salary * 0.25);
  if (club.transferBudget < signOn) {
    return { state, error: `Benötigt ${signOn.toLocaleString('de-DE')} € Antritts-/Einarbeitungsbudget.` };
  }

  const replacedId = club.staffIds.find((id) => state.staff[id]?.role === candidate.role);
  const nextStaffIds = replacedId
    ? club.staffIds.map((id) => (id === replacedId ? staffId : id))
    : [...club.staffIds, staffId];
  const nextStaffMap = { ...state.staff };
  const nextFreeAgents = state.freeAgentStaffIds.filter((id) => id !== staffId);
  if (replacedId && nextStaffMap[replacedId]) {
    nextStaffMap[replacedId] = { ...nextStaffMap[replacedId], clubId: null };
    nextFreeAgents.unshift(replacedId);
  }
  nextStaffMap[staffId] = {
    ...candidate,
    clubId: userClubId,
    contractUntil: state.seasonStartYear + 2,
  };

  return {
    state: {
      ...state,
      clubs: {
        ...state.clubs,
        [userClubId]: {
          ...club,
          staffIds: nextStaffIds,
          transferBudget: club.transferBudget - signOn,
        },
      },
      staff: nextStaffMap,
      freeAgentStaffIds: nextFreeAgents,
      logbook: [
        {
          id: `log-staff-hire-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'TRANSFER',
          title: `Mitarbeiter verpflichtet: ${candidate.role} ${candidate.lastName}`,
          description: `${candidate.firstName} ${candidate.lastName} übernimmt als ${candidate.role} (${getStaffQualityLabel(getStaffRoleOverall(candidate))}).`,
          clubId: userClubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function rotateStaffMarketWeekly(state: GameState): GameState {
  if (state.freeAgentStaffIds.length <= 12) return state;
  // Subtle market shuffle every few weeks so availability feels alive
  const nextFree = [...state.freeAgentStaffIds];
  const head = nextFree.shift();
  if (head) nextFree.push(head);
  return { ...state, freeAgentStaffIds: nextFree };
}

export function canConvertPlayerToStaff(player: Player): boolean {
  return player.age >= 32 || Boolean(player.retiringAtSeasonEnd) || (player.age >= 30 && player.injuryDaysRemaining >= 35);
}

export type PlayerStaffTrack = 'CO_TRAINER' | 'SCOUT' | 'JUGENDCOACH';

/**
 * Karriereende & Umschulung eines Veteranen zu Co-Trainer (als Rolle 'Trainer'), Scout oder Jugendcoach.
 * Bewahrt exakt die 9 verbindlichen Staff-Rollen.
 */
export function convertRetiringPlayerToStaff(
  state: GameState,
  playerId: string,
  targetTrack: PlayerStaffTrack,
  assignDirectlyToClub = false
): { state: GameState; error?: string; createdStaff?: StaffMember } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const player = state.players[playerId];
  if (!player || player.clubId !== clubId) {
    return { state, error: 'Spieler nicht im eigenen Kader.' };
  }
  if (!canConvertPlayerToStaff(player)) {
    return { state, error: 'Umschulung erst ab 32 Jahren, bei Karriereende-Ankündigung oder schwerer Verletzung ab 30 J.' };
  }
  if (club.rosterIds.length <= 14) {
    return { state, error: 'Kader würde unter 14 Spieler fallen.' };
  }
  if (player.primaryPosition === 'TW') {
    const otherGk = club.rosterIds.filter((id) => id !== playerId && state.players[id]?.primaryPosition === 'TW').length;
    if (otherGk < 1) {
      return { state, error: 'Mindestens 1 Torwart muss im Kader bleiben.' };
    }
  }

  const mappedRole: StaffRole =
    targetTrack === 'CO_TRAINER'
      ? 'Trainer'
      : targetTrack === 'SCOUT'
        ? 'Scout'
        : 'Jugendcoach';
  const specialty =
    targetTrack === 'CO_TRAINER'
      ? 'Ex-Profi (Co-Trainer & Spielanalyse)'
      : targetTrack === 'SCOUT'
        ? 'Ex-Profi (Spielersichtung & Netzwerk)'
        : 'Ex-Profi (Nachwuchsförderung)';

  const personalityBonus = player.personality === 'Profi' || player.personality === 'Loyal' ? 6 : 0;
  const baseSkill = clamp(
    player.attributes.overall * 0.72 + player.age * 0.45 + personalityBonus,
    42,
    88
  );
  const subAttrs: StaffSubAttributes = {
    taktik: clamp(player.attributes.passing * 0.45 + player.attributes.defending * 0.35 + baseSkill * 0.2, 35, 92),
    jugend: clamp(baseSkill + (targetTrack === 'JUGENDCOACH' ? 8 : 0) + (player.personality === 'Loyal' ? 4 : 0), 35, 92),
    fitness: clamp(player.attributes.physical * 0.55 + baseSkill * 0.45, 35, 92),
    kommunikation: clamp(baseSkill + (player.personality === 'Profi' || player.personality === 'Loyal' ? 6 : -2), 35, 92),
  };
  const roleAttributes = computeRoleSpecificAttributes(mappedRole, subAttrs, baseSkill);
  const staffId = `staff-expro-${Date.now()}-${player.id.slice(-4)}`;
  const createdStaff: StaffMember = {
    id: staffId,
    firstName: player.firstName,
    lastName: player.lastName,
    age: Math.max(32, player.age),
    nationalityCode: player.nationalityCode,
    role: mappedRole,
    clubId: assignDirectlyToClub ? clubId : null,
    skill: baseSkill,
    tacticalOrMedicalSkill: mappedRole === 'Trainer' ? subAttrs.taktik : subAttrs.jugend,
    attributes: subAttrs,
    roleAttributes,
    salary: Math.max(18000, Math.round((player.salary * 0.5) / 1000) * 1000),
    contractUntil: state.seasonStartYear + 2,
    specialty,
  };

  const clubs = { ...state.clubs };
  const staffMap = { ...state.staff, [staffId]: createdStaff };
  let nextFreeAgents = [staffId, ...state.freeAgentStaffIds];
  let nextStaffIds = [...club.staffIds];

  if (assignDirectlyToClub) {
    nextFreeAgents = nextFreeAgents.filter((id) => id !== staffId);
    const existingIdx = nextStaffIds.findIndex((id) => staffMap[id]?.role === mappedRole);
    if (existingIdx >= 0) {
      const oldId = nextStaffIds[existingIdx];
      nextStaffIds[existingIdx] = staffId;
      if (staffMap[oldId]) {
        staffMap[oldId] = { ...staffMap[oldId], clubId: null };
        nextFreeAgents.unshift(oldId);
      }
    } else {
      nextStaffIds.push(staffId);
    }
  }

  const nextPlayers = {
    ...state.players,
    [playerId]: {
      ...player,
      clubId: null,
      retiringAtSeasonEnd: true,
      transferListed: false,
      loanListed: false,
    },
  };
  const updatedClub = {
    ...club,
    rosterIds: club.rosterIds.filter((id) => id !== playerId),
    staffIds: nextStaffIds,
  };
  clubs[clubId] = {
    ...updatedClub,
    tactics: autoPickLineup(updatedClub, nextPlayers, updatedClub.tactics.formation),
  };

  return {
    createdStaff,
    state: {
      ...state,
      clubs,
      players: nextPlayers,
      staff: staffMap,
      freeAgentStaffIds: nextFreeAgents,
      reserveTeam: {
        ...state.reserveTeam,
        playerIds: state.reserveTeam.playerIds.filter((id) => id !== playerId),
      },
      logbook: [
        {
          id: `log-retire-conv-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `Karriereende & Umschulung: ${player.firstName} ${player.lastName}`,
          description: `${player.lastName} beendet seine aktive Laufbahn und wechselt als ${specialty} in den ${assignDirectlyToClub ? 'eigenen Trainerstab' : 'Staff-Markt'}.`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function calculateStaffSeverance(staff: StaffMember, seasonStartYear: number): number {
  const remainingYears = Math.max(1, staff.contractUntil - seasonStartYear);
  return Math.round((remainingYears * staff.salary * 0.5) / 500) * 500;
}

export function calculateDetailedStaffSeverance(
  state: GameState,
  staffId: string
): SeveranceBreakdown | null {
  const clubId = state.manager.currentClubId;
  if (!clubId) return null;
  const club = state.clubs[clubId];
  const member = state.staff[staffId];
  if (!club || !member || member.clubId !== clubId) return null;

  const remainingYears = Math.max(1, member.contractUntil - state.seasonStartYear);
  const isExecutive = member.role === 'Trainer' || member.role === 'Sportdirektor';
  const baseFactor = 0.45;
  const clauseAdjustmentFactor = isExecutive ? 0.05 : -0.05;
  const baseSeverance = Math.round((remainingYears * member.salary * baseFactor) / 500) * 500;
  const clauseAdjustmentEuro = Math.round((remainingYears * member.salary * clauseAdjustmentFactor) / 500) * 500;
  const subtotal = Math.max(2500, baseSeverance + clauseAdjustmentEuro);
  const adminFeeEuro = Math.round((subtotal * 0.02) / 100) * 100;
  const totalSeverance = subtotal + adminFeeEuro;
  const budgetBefore = club.transferBudget;
  const budgetAfter = budgetBefore - totalSeverance;

  return {
    targetType: 'STAFF',
    targetId: member.id,
    name: `${member.firstName} ${member.lastName}`,
    roleLabel: member.role,
    annualSalary: member.salary,
    remainingYears,
    baseFactor,
    clauseAdjustmentFactor,
    clauseNote: isExecutive
      ? 'Leitungsfunktion (Trainer / Sportdirektor, +5%)'
      : 'Fachstab-Standardkondition (-5%)',
    baseSeverance,
    clauseAdjustmentEuro,
    adminFeeEuro,
    totalSeverance,
    annualSalarySaved: member.salary,
    netFirstYearEffect: member.salary - totalSeverance,
    budgetBefore,
    budgetAfter,
    canTerminate: budgetBefore >= totalSeverance,
    blockerReason:
      budgetBefore < totalSeverance
        ? `Budget reicht für die Abfindung nicht aus (${totalSeverance.toLocaleString('de-DE')} € benötigt).`
        : undefined,
  };
}

export function terminateStaffWithSeverance(
  state: GameState,
  staffId: string
): { state: GameState; error?: string; severance?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const member = state.staff[staffId];
  if (!member || member.clubId !== clubId) return { state, error: 'Mitarbeiter nicht im eigenen Staff.' };

  const detailed = calculateDetailedStaffSeverance(state, staffId);
  const severance = detailed?.totalSeverance ?? calculateStaffSeverance(member, state.seasonStartYear);
  return {
    severance,
    state: {
      ...state,
      clubs: {
        ...state.clubs,
        [clubId]: {
          ...club,
          staffIds: club.staffIds.filter((id) => id !== staffId),
          transferBudget: club.transferBudget - severance,
        },
      },
      staff: {
        ...state.staff,
        [staffId]: { ...member, clubId: null },
      },
      freeAgentStaffIds: [staffId, ...state.freeAgentStaffIds.filter((id) => id !== staffId)],
      logbook: [
        {
          id: `log-staff-term-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `Vertrag aufgelöst: ${member.role} ${member.lastName}`,
          description: `${member.firstName} ${member.lastName} verlässt ${club.name}. Abfindung: ${severance.toLocaleString('de-DE')} € (Restlaufzeit bis ${member.contractUntil}).`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function adjustStaffSalaryAndContract(
  state: GameState,
  staffId: string,
  newSalary: number,
  extraYears: number
): { state: GameState; error?: string; accepted?: boolean } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein Verein aktiv.' };
  const club = state.clubs[clubId];
  const member = state.staff[staffId];
  if (!member || member.clubId !== clubId) return { state, error: 'Mitarbeiter nicht gefunden.' };

  const safeSalary = Math.max(8000, Math.round(newSalary / 500) * 500);
  const safeExtra = Math.max(0, Math.min(3, Math.round(extraYears)));
  const minAccepted = Math.round(member.salary * (safeExtra > 0 ? 1.03 : 0.96));

  if (safeSalary < minAccepted) {
    return {
      state,
      accepted: false,
      error: `${member.lastName} lehnt ab (erwartet mindestens ${minAccepted.toLocaleString('de-DE')} €/Jahr).`,
    };
  }

  return {
    accepted: true,
    state: {
      ...state,
      staff: {
        ...state.staff,
        [staffId]: {
          ...member,
          salary: safeSalary,
          contractUntil: Math.min(state.seasonStartYear + 5, member.contractUntil + safeExtra),
        },
      },
      logbook: [
        {
          id: `log-staff-ext-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'KARRIERE',
          title: `Staff-Vertrag angepasst: ${member.lastName}`,
          description: `${member.role} ${member.firstName} ${member.lastName} erhält nun ${safeSalary.toLocaleString('de-DE')} €/Jahr (bis ${Math.min(state.seasonStartYear + 5, member.contractUntil + safeExtra)}).`,
          clubId,
        },
        ...state.logbook,
      ],
    },
  };
}

export function calculateStaffBuyoutFee(staff: StaffMember, seasonStartYear: number): number {
  const remainingYears = Math.max(1, staff.contractUntil - seasonStartYear);
  return Math.round(remainingYears * staff.salary * 0.6 / 1000) * 1000;
}

export function poachStaffFromOtherClub(
  state: GameState,
  staffId: string,
  offeredSalary: number
): { state: GameState; error?: string } {
  const userClubId = state.manager.currentClubId;
  if (!userClubId) return { state, error: 'Kein Verein aktiv.' };
  const userClub = state.clubs[userClubId];
  const target = state.staff[staffId];
  if (!target) return { state, error: 'Mitarbeiter nicht gefunden.' };
  if (target.clubId === userClubId) return { state, error: 'Bereits im eigenen Verein.' };
  const originClub = target.clubId ? state.clubs[target.clubId] : null;

  const buyout = originClub ? calculateStaffBuyoutFee(target, state.seasonStartYear) : 0;
  if (userClub.transferBudget < buyout) {
    return { state, error: `Benötigt ${buyout.toLocaleString('de-DE')} € Ablöse für die Freigabe.` };
  }
  const minSalary = Math.round(target.salary * (originClub ? 1.12 : 1.0));
  if (offeredSalary < minSalary) {
    return { state, error: `${target.lastName} verlangt mindestens ${minSalary.toLocaleString('de-DE')} €/Jahr für einen Wechsel.` };
  }

  const clubs = { ...state.clubs };
  const staffMap = { ...state.staff };
  const freeAgents = [...state.freeAgentStaffIds.filter((id) => id !== staffId)];

  // Remove from origin club
  if (originClub) {
    clubs[originClub.id] = {
      ...originClub,
      staffIds: originClub.staffIds.filter((id) => id !== staffId),
      transferBudget: originClub.transferBudget + buyout,
    };
  }

  // Replace existing staff of same role at user club
  const replacedId = userClub.staffIds.find((id) => staffMap[id]?.role === target.role);
  const nextUserStaffIds = replacedId
    ? userClub.staffIds.map((id) => (id === replacedId ? staffId : id))
    : [...userClub.staffIds, staffId];

  if (replacedId && staffMap[replacedId]) {
    staffMap[replacedId] = { ...staffMap[replacedId], clubId: null };
    freeAgents.unshift(replacedId);
  }

  staffMap[staffId] = {
    ...target,
    clubId: userClubId,
    salary: Math.round(offeredSalary / 500) * 500,
    contractUntil: state.seasonStartYear + 3,
  };
  clubs[userClubId] = {
    ...userClub,
    staffIds: nextUserStaffIds,
    transferBudget: userClub.transferBudget - buyout,
  };

  return {
    state: {
      ...state,
      clubs,
      staff: staffMap,
      freeAgentStaffIds: freeAgents,
      logbook: [
        {
          id: `log-staff-poach-${Date.now()}`,
          date: state.currentDate,
          season: formatSeasonLabel(state.seasonStartYear),
          category: 'TRANSFER',
          title: `Staff abgeworben: ${target.role} ${target.lastName}`,
          description: `${target.firstName} ${target.lastName} wechselt ${originClub ? `von ${originClub.name}` : '(vereinslos)'} zu ${userClub.name}. Ablöse: ${buyout.toLocaleString('de-DE')} €.`,
          clubId: userClubId,
        },
        ...state.logbook,
      ],
    },
  };
}

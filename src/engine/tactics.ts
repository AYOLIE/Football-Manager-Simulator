import type {
  AttributeKey,
  Club,
  ClubPhilosophy,
  FormationName,
  FormationSlot,
  Player,
  PlayerPosition,
  StaffMember,
  TacticalStyle,
  TacticsSetup,
} from '../types';

export const ALL_TACTICAL_STYLES: readonly TacticalStyle[] = [
  'Ausgewogen',
  'Gegenpressing',
  'Ballbesitz',
  'Konter',
  'Abwehrriegel',
  'Flügelspiel',
] as const;

export const DEFAULT_TACTICS_INSTRUCTIONS = {
  pressing: 'Normal' as const,
  tempo: 'Normal' as const,
  passingRisk: 'Ausgewogen' as const,
  defensiveLine: 'Normal' as const,
  tackling: 'Normal' as const,
};

export interface TacticsImpactSummary {
  attackMod: number;
  midfieldMod: number;
  defenseMod: number;
  energyDrainMult: number;
  cardRiskMult: number;
  dnaMatchBonus: number;
  chips: Array<{ label: string; tone: 'positive' | 'warning' | 'neutral' }>;
  summary: string;
}

export function getTacticsImpactSummary(
  tactics: TacticsSetup,
  philosophy: ClubPhilosophy = 'Keine Vorgabe'
): TacticsImpactSummary {
  const pressing = tactics.pressing ?? 'Normal';
  const tempo = tactics.tempo ?? 'Normal';
  const passing = tactics.passingRisk ?? 'Ausgewogen';
  const line = tactics.defensiveLine ?? 'Normal';
  const tackling = tactics.tackling ?? 'Normal';

  let a = 0;
  let m = 0;
  let d = 0;
  let energyDrainMult = 1.0;
  let cardRiskMult = 1.0;
  const chips: TacticsImpactSummary['chips'] = [];

  if (tactics.style === 'Gegenpressing') {
    a += 2.2; m += 1.4; d -= 1.0; energyDrainMult += 0.14;
    chips.push({ label: 'Hohe Ballgewinne', tone: 'positive' });
    chips.push({ label: 'Energieverbrauch +', tone: 'warning' });
  } else if (tactics.style === 'Ballbesitz') {
    a += 0.6; m += 2.4; d += 0.4;
    chips.push({ label: 'Spielkontrolle +', tone: 'positive' });
  } else if (tactics.style === 'Konter') {
    a += 1.8; m -= 0.7; d += 1.6;
    chips.push({ label: 'Stark im Umschalten', tone: 'positive' });
  } else if (tactics.style === 'Abwehrriegel') {
    a -= 2.2; m -= 0.5; d += 3.1;
    chips.push({ label: 'Kompakter Block', tone: 'positive' });
    chips.push({ label: 'Weniger Chancen', tone: 'warning' });
  } else if (tactics.style === 'Flügelspiel') {
    a += 1.7; m += 0.5; d -= 0.3;
    chips.push({ label: 'Viele Flanken / Breite', tone: 'positive' });
  }

  if (pressing === 'Extrem') {
    a += 1.3; m += 1.0; d -= 0.9; energyDrainMult += 0.22; cardRiskMult += 0.18;
    chips.push({ label: 'Extremes Pressing', tone: 'warning' });
  } else if (pressing === 'Hoch') {
    a += 0.7; m += 0.6; d -= 0.4; energyDrainMult += 0.1;
  } else if (pressing === 'Niedrig') {
    d += 0.8; m -= 0.6; energyDrainMult -= 0.12;
    chips.push({ label: 'Energiesparend', tone: 'positive' });
  }

  if (tempo === 'Schnell') {
    a += 1.0; m -= 0.3; energyDrainMult += 0.1;
    chips.push({ label: 'Hohes Tempo', tone: 'neutral' });
  } else if (tempo === 'Geduldig') {
    m += 0.9; a -= 0.4; energyDrainMult -= 0.08;
  }

  if (passing === 'Direkt') {
    a += 0.8; m -= 0.5;
  } else if (passing === 'Sicher') {
    m += 0.9; a -= 0.3;
  }

  if (line === 'Hoch') {
    a += 0.6; m += 0.5; d -= 1.0;
    chips.push({ label: 'Konteranfällig', tone: 'warning' });
  } else if (line === 'Tief') {
    d += 1.2; a -= 0.7;
  }

  if (tackling === 'Hart') {
    d += 1.0; cardRiskMult += 0.35;
    chips.push({ label: 'Kartenrisiko ++', tone: 'warning' });
  } else if (tackling === 'Vorsichtig') {
    d -= 0.7; cardRiskMult -= 0.25;
    chips.push({ label: 'Weniger Fouls', tone: 'positive' });
  }

  const dnaMatchBonus =
    philosophy !== 'Keine Vorgabe' && philosophy === tactics.style ? 1.0 : 0;
  if (dnaMatchBonus > 0) {
    chips.push({ label: `DNA-Bonus (${philosophy})`, tone: 'positive' });
  }

  const summary =
    tactics.style === 'Abwehrriegel'
      ? 'Sehr stabil in der Defensive, setzt auf wenige klare Konterchancen.'
      : tactics.style === 'Gegenpressing'
        ? 'Aggressives Anlaufen erzeugt viele Chancen, belastet aber die Energie stark.'
        : tactics.style === 'Ballbesitz'
          ? 'Maximiert Passkontrolle und Mittelfeldüberlegenheit bei ruhigem Aufbau.'
          : tactics.style === 'Konter'
            ? 'Steht kompakt und schaltet nach Ballgewinn blitzschnell in die Spitze.'
            : tactics.style === 'Flügelspiel'
              ? 'Zieht das Spiel breit über Außenbahnen und Flanken in den Strafraum.'
              : 'Ausbalancierte Grundausrichtung ohne extreme Risiken.';

  return {
    attackMod: Math.round((a + dnaMatchBonus * 0.4) * 10) / 10,
    midfieldMod: Math.round((m + dnaMatchBonus * 0.4) * 10) / 10,
    defenseMod: Math.round((d + dnaMatchBonus * 0.4) * 10) / 10,
    energyDrainMult: Math.max(0.7, Math.round(energyDrainMult * 100) / 100),
    cardRiskMult: Math.max(0.6, Math.round(cardRiskMult * 100) / 100),
    dnaMatchBonus,
    chips,
    summary,
  };
}

export const ALL_FORMATIONS: readonly FormationName[] = [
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
] as const;

export const FORMATIONS: Record<FormationName, FormationSlot[]> = {
  '4-3-3': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 71 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 74 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 74 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 71 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 30, y: 49 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 58 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 70, y: 49 },
    { slotId: 'lw', label: 'LF', requiredPosition: 'LF', x: 20, y: 32 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 25 },
    { slotId: 'rw', label: 'RF', requiredPosition: 'RF', x: 80, y: 32 },
  ],
  '4-2-3-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 71 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 74 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 74 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 71 },
    { slotId: 'ldm', label: 'ZDM', requiredPosition: 'ZDM', x: 36, y: 58 },
    { slotId: 'rdm', label: 'ZDM', requiredPosition: 'ZDM', x: 64, y: 58 },
    { slotId: 'lam', label: 'LM', requiredPosition: 'LM', x: 20, y: 39 },
    { slotId: 'cam', label: 'ZOM', requiredPosition: 'ZOM', x: 50, y: 37 },
    { slotId: 'ram', label: 'RM', requiredPosition: 'RM', x: 80, y: 39 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 25 },
  ],
  '3-5-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 26, y: 74 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 75 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 74, y: 74 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 14, y: 49 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 34, y: 50 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 59 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 66, y: 50 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 86, y: 49 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 26 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 26 },
  ],
  '5-3-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lwb', label: 'LV', requiredPosition: 'LV', x: 14, y: 64 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 30, y: 74 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 75 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 70, y: 74 },
    { slotId: 'rwb', label: 'RV', requiredPosition: 'RV', x: 86, y: 64 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 28, y: 48 },
    { slotId: 'cm', label: 'ZM', requiredPosition: 'ZM', x: 50, y: 53 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 72, y: 48 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 26 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 26 },
  ],
  '4-4-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 71 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 74 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 74 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 71 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 59 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 22, y: 47 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 78, y: 47 },
    { slotId: 'cam', label: 'ZOM', requiredPosition: 'ZOM', x: 50, y: 38 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 26 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 26 },
  ],
  '4-1-4-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 71 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 74 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 74 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 71 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 59 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 16, y: 44 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 38, y: 46 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 62, y: 46 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 84, y: 44 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 25 },
  ],
  '3-4-2-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 26, y: 74 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 75 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 74, y: 74 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 14, y: 53 },
    { slotId: 'lcm', label: 'ZDM', requiredPosition: 'ZDM', x: 38, y: 57 },
    { slotId: 'rcm', label: 'ZDM', requiredPosition: 'ZDM', x: 62, y: 57 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 86, y: 53 },
    { slotId: 'lam', label: 'ZOM', requiredPosition: 'ZOM', x: 34, y: 38 },
    { slotId: 'ram', label: 'ZOM', requiredPosition: 'ZOM', x: 66, y: 38 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 25 },
  ],
  '4-3-2-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 71 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 74 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 74 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 71 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 28, y: 52 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 58 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 72, y: 52 },
    { slotId: 'lam', label: 'ZOM', requiredPosition: 'ZOM', x: 34, y: 38 },
    { slotId: 'ram', label: 'ZOM', requiredPosition: 'ZOM', x: 66, y: 38 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 25 },
  ],
  '5-4-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lwb', label: 'LV', requiredPosition: 'LV', x: 14, y: 64 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 30, y: 74 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 75 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 70, y: 74 },
    { slotId: 'rwb', label: 'RV', requiredPosition: 'RV', x: 86, y: 64 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 18, y: 45 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 40, y: 48 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 60, y: 48 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 82, y: 45 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 25 },
  ],
  '4-2-2-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 88 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 71 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 74 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 74 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 71 },
    { slotId: 'ldm', label: 'ZDM', requiredPosition: 'ZDM', x: 36, y: 58 },
    { slotId: 'rdm', label: 'ZDM', requiredPosition: 'ZDM', x: 64, y: 58 },
    { slotId: 'lam', label: 'ZOM', requiredPosition: 'ZOM', x: 26, y: 39 },
    { slotId: 'ram', label: 'ZOM', requiredPosition: 'ZOM', x: 74, y: 39 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 26 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 26 },
  ],
};

function positionFitScore(player: Player, target: PlayerPosition): number {
  if (player.primaryPosition === target) return 1.0;
  if (player.positions.includes(target)) return 0.92;
  if (target === 'TW') return 0.25;
  if (player.primaryPosition === 'TW') return 0.2;
  const groupOf = (p: PlayerPosition) => {
    if (p === 'LV' || p === 'IV' || p === 'RV') return 'DEF';
    if (p === 'ZDM' || p === 'ZM' || p === 'ZOM' || p === 'LM' || p === 'RM') return 'MID';
    return 'ATT';
  };
  return groupOf(player.primaryPosition) === groupOf(target) ? 0.82 : 0.65;
}

export function autoPickLineup(
  club: Club,
  playersMap: Record<string, Player>,
  formation: FormationName
): TacticsSetup {
  const safeFormation: FormationName = FORMATIONS[formation] ? formation : '4-4-2';
  const slots = FORMATIONS[safeFormation];
  const available = club.rosterIds
    .map((id) => playersMap[id])
    .filter((p): p is Player => Boolean(p && p.injuryDaysRemaining === 0 && p.suspensionMatches === 0));

  const fallbackPool = available.length >= 11 ? available : club.rosterIds.map((id) => playersMap[id]).filter(Boolean);
  const used = new Set<string>();
  const lineup: Record<string, string | null> = {};

  for (const slot of slots) {
    let best: Player | null = null;
    let bestScore = -1;
    for (const p of fallbackPool) {
      if (used.has(p.id)) continue;
      const fit = positionFitScore(p, slot.requiredPosition);
      const effective = p.attributes.overall * fit * (0.75 + p.freshness / 400);
      if (effective > bestScore) {
        bestScore = effective;
        best = p;
      }
    }
    if (best) {
      lineup[slot.slotId] = best.id;
      used.add(best.id);
    } else {
      lineup[slot.slotId] = null;
    }
  }

  const bench = club.rosterIds
    .filter((id) => !used.has(id) && playersMap[id])
    .sort((a, b) => playersMap[b].attributes.overall - playersMap[a].attributes.overall)
    .slice(0, 7);

  const starterIds = Object.values(lineup).filter((id): id is string => Boolean(id));
  const captainId =
    starterIds
      .sort((a, b) => playersMap[b].attributes.overall + playersMap[b].age * 0.5 - (playersMap[a].attributes.overall + playersMap[a].age * 0.5))[0] ??
    null;

  return {
    formation: safeFormation,
    style: club.tactics?.style ?? 'Ausgewogen',
    pressing: club.tactics?.pressing ?? DEFAULT_TACTICS_INSTRUCTIONS.pressing,
    tempo: club.tactics?.tempo ?? DEFAULT_TACTICS_INSTRUCTIONS.tempo,
    passingRisk: club.tactics?.passingRisk ?? DEFAULT_TACTICS_INSTRUCTIONS.passingRisk,
    defensiveLine: club.tactics?.defensiveLine ?? DEFAULT_TACTICS_INSTRUCTIONS.defensiveLine,
    tackling: club.tactics?.tackling ?? DEFAULT_TACTICS_INSTRUCTIONS.tackling,
    lineup,
    bench,
    captainId,
    viceCaptainId: club.tactics?.viceCaptainId ?? null,
    formationFamiliarity:
      club.tactics?.formationFamiliarity ?? createInitialFormationFamiliarity(safeFormation),
  };
}

function getBacklineFamily(formation: FormationName): '4' | '35' {
  return formation.startsWith('4-') ? '4' : '35';
}

export function createInitialFormationFamiliarity(
  primary: FormationName
): Record<FormationName, number> {
  const family = getBacklineFamily(primary);
  const out = {} as Record<FormationName, number>;
  for (const f of ALL_FORMATIONS) {
    if (f === primary) out[f] = 82;
    else if (getBacklineFamily(f) === family) out[f] = 64;
    else out[f] = 46;
  }
  return out;
}

export function getFormationFamiliarity(club: Club, formation?: FormationName): number {
  const target = formation ?? club.tactics.formation;
  const map = club.tactics.formationFamiliarity;
  if (map && typeof map[target] === 'number') {
    return Math.max(35, Math.min(100, Math.round(map[target]!)));
  }
  return target === club.tactics.formation ? 80 : 54;
}

export function advanceClubFormationFamiliarity(
  club: Club,
  activeGain: number,
  passiveDecay = 0
): TacticsSetup {
  const baseMap: Record<FormationName, number> = {
    ...createInitialFormationFamiliarity(club.tactics.formation),
    ...(club.tactics.formationFamiliarity ?? {}),
  };
  for (const f of ALL_FORMATIONS) {
    if (f === club.tactics.formation) {
      baseMap[f] = Math.max(35, Math.min(100, Math.round(baseMap[f] + activeGain)));
    } else if (passiveDecay > 0) {
      baseMap[f] = Math.max(35, Math.round(baseMap[f] - passiveDecay));
    }
  }
  return {
    ...club.tactics,
    formationFamiliarity: baseMap,
  };
}

export function calculateTeamMatchRatings(
  club: Club,
  playersMap: Record<string, Player>,
  staffMap: Record<string, StaffMember>
): { attack: number; midfield: number; defense: number; goalkeeper: number; overall: number; coachBonus: number } {
  const slots = FORMATIONS[club.tactics.formation] ?? FORMATIONS['4-4-2'];
  const atk: number[] = [];
  const mid: number[] = [];
  const def: number[] = [];
  let gk = 50;

  for (const slot of slots) {
    const pid = club.tactics.lineup[slot.slotId];
    const p = pid ? playersMap[pid] : undefined;
    if (!p) continue;
    const fit = positionFitScore(p, slot.requiredPosition);
    const readiness = 0.72 + p.freshness / 360 + (p.morale - 50) / 500 + (p.form - 50) / 450;
    const eff = p.attributes.overall * fit * Math.max(0.65, Math.min(1.12, readiness));

    if (slot.requiredPosition === 'TW') gk = eff;
    else if (['LV', 'IV', 'RV'].includes(slot.requiredPosition)) def.push(eff);
    else if (['ZDM', 'ZM', 'ZOM', 'LM', 'RM'].includes(slot.requiredPosition)) mid.push(eff);
    else atk.push(eff);
  }

  const trainer = club.staffIds.map((id) => staffMap[id]).find((s) => s?.role === 'Trainer');
  const trainerTaktik = trainer?.attributes?.taktik ?? trainer?.skill ?? 50;
  const coachBonus = trainer ? (trainerTaktik - 50) * 0.08 : 0;

  const avg = (arr: number[]) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 50);
  const impact = getTacticsImpactSummary(club.tactics, club.philosophy);

  const attack = Math.round((avg(atk.length ? atk : mid) + coachBonus + impact.attackMod) * 10) / 10;
  const midfield = Math.round((avg(mid) + coachBonus + impact.midfieldMod) * 10) / 10;
  const defense = Math.round((avg(def) + coachBonus + impact.defenseMod) * 10) / 10;
  const goalkeeper = Math.round((gk + coachBonus * 0.5) * 10) / 10;
  const overall = Math.round(((attack + midfield + defense + goalkeeper) / 4) * 10) / 10;

  return { attack, midfield, defense, goalkeeper, overall, coachBonus: Math.round(coachBonus * 10) / 10 };
}

type OutfieldStatKey = Exclude<AttributeKey, 'overall'>;

export const POSITION_ATTRIBUTE_WEIGHTS: Record<PlayerPosition, Record<OutfieldStatKey, number>> = {
  TW: { pace: 0.08, shooting: 0.02, passing: 0.14, dribbling: 0.06, defending: 0.50, physical: 0.20 },
  IV: { pace: 0.12, shooting: 0.01, passing: 0.10, dribbling: 0.03, defending: 0.44, physical: 0.30 },
  LV: { pace: 0.24, shooting: 0.04, passing: 0.18, dribbling: 0.12, defending: 0.28, physical: 0.14 },
  RV: { pace: 0.24, shooting: 0.04, passing: 0.18, dribbling: 0.12, defending: 0.28, physical: 0.14 },
  ZDM: { pace: 0.08, shooting: 0.04, passing: 0.24, dribbling: 0.08, defending: 0.34, physical: 0.22 },
  ZM: { pace: 0.08, shooting: 0.08, passing: 0.32, dribbling: 0.20, defending: 0.18, physical: 0.14 },
  ZOM: { pace: 0.12, shooting: 0.20, passing: 0.30, dribbling: 0.26, defending: 0.04, physical: 0.08 },
  LM: { pace: 0.26, shooting: 0.12, passing: 0.22, dribbling: 0.26, defending: 0.06, physical: 0.08 },
  RM: { pace: 0.26, shooting: 0.12, passing: 0.22, dribbling: 0.26, defending: 0.06, physical: 0.08 },
  LF: { pace: 0.26, shooting: 0.24, passing: 0.14, dribbling: 0.28, defending: 0.02, physical: 0.06 },
  RF: { pace: 0.26, shooting: 0.24, passing: 0.14, dribbling: 0.28, defending: 0.02, physical: 0.06 },
  ST: { pace: 0.20, shooting: 0.34, passing: 0.10, dribbling: 0.20, defending: 0.02, physical: 0.14 },
};

const STAT_LABELS: Record<OutfieldStatKey, string> = {
  pace: 'Tempo',
  shooting: 'Abschluss',
  passing: 'Passen',
  dribbling: 'Dribbling',
  defending: 'Defensiv',
  physical: 'Physis',
};

export interface PlayerComparisonRow {
  key: OutfieldStatKey;
  label: string;
  weightPercent: number;
  isKeyStat: boolean;
  outVal: number;
  inVal: number;
  delta: number;
}

export interface PlayerPositionComparison {
  targetPosition: PlayerPosition;
  outFitLabel: string;
  inFitLabel: string;
  outFitFactor: number;
  inFitFactor: number;
  outWeightedScore: number;
  inWeightedScore: number;
  weightedDelta: number;
  outEffectiveScore: number;
  inEffectiveScore: number;
  effectiveDelta: number;
  energyOut: number;
  energyIn: number;
  energyDelta: number;
  formOut: number;
  formIn: number;
  formDelta: number;
  rows: PlayerComparisonRow[];
  verdictTone: 'positive' | 'neutral' | 'negative';
  verdictText: string;
}

function describeFit(player: Player, target: PlayerPosition): { factor: number; label: string } {
  if (player.primaryPosition === target) return { factor: 1.0, label: 'Optimal (Hauptposition)' };
  if (player.positions.includes(target)) return { factor: 0.94, label: 'Gut (Nebenposition)' };
  if (target === 'TW' || player.primaryPosition === 'TW') return { factor: 0.35, label: 'Fehlbesetzung' };
  const grp = (p: PlayerPosition) =>
    p === 'LV' || p === 'IV' || p === 'RV'
      ? 'DEF'
      : p === 'ZDM' || p === 'ZM' || p === 'ZOM' || p === 'LM' || p === 'RM'
        ? 'MID'
        : 'ATT';
  if (grp(player.primaryPosition) === grp(target)) return { factor: 0.85, label: 'Behelfsmäßig' };
  return { factor: 0.68, label: 'Fehlbesetzung' };
}

export function comparePlayersForPosition(
  outPlayer: Player,
  inPlayer: Player,
  targetPosition: PlayerPosition
): PlayerPositionComparison {
  const weights = POSITION_ATTRIBUTE_WEIGHTS[targetPosition];
  const keys: OutfieldStatKey[] = ['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'];

  const outFit = describeFit(outPlayer, targetPosition);
  const inFit = describeFit(inPlayer, targetPosition);

  let outRaw = 0;
  let inRaw = 0;
  const rows: PlayerComparisonRow[] = keys.map((key) => {
    const w = weights[key];
    const outVal = outPlayer.attributes[key];
    const inVal = inPlayer.attributes[key];
    outRaw += outVal * w;
    inRaw += inVal * w;
    return {
      key,
      label: STAT_LABELS[key],
      weightPercent: Math.round(w * 100),
      isKeyStat: w >= 0.18,
      outVal,
      inVal,
      delta: inVal - outVal,
    };
  });

  const outWeightedScore = Math.round(outRaw * outFit.factor * 10) / 10;
  const inWeightedScore = Math.round(inRaw * inFit.factor * 10) / 10;
  const weightedDelta = Math.round((inWeightedScore - outWeightedScore) * 10) / 10;

  const readiness = (p: Player) => {
    const rust = Math.min(0.07, ((p.matchRust ?? 0) / 100) * 0.07);
    return Math.max(0.7, Math.min(1.12, (0.86 + (p.freshness - 60) / 360 + (p.form - 65) / 480) * (1 - rust)));
  };
  const outEffectiveScore = Math.round(outWeightedScore * readiness(outPlayer) * 10) / 10;
  const inEffectiveScore = Math.round(inWeightedScore * readiness(inPlayer) * 10) / 10;
  const effectiveDelta = Math.round((inEffectiveScore - outEffectiveScore) * 10) / 10;

  const energyDelta = inPlayer.freshness - outPlayer.freshness;
  const formDelta = inPlayer.form - outPlayer.form;

  const keyDiffs = rows.filter((r) => r.isKeyStat).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const bestUp = keyDiffs.find((r) => r.delta > 0);
  const worstDown = keyDiffs.find((r) => r.delta < 0);

  let verdictTone: 'positive' | 'neutral' | 'negative' = 'neutral';
  let verdictText = '';

  if (inFit.factor < 0.85) {
    verdictTone = 'negative';
    verdictText = `Positions-Warnung: ${inPlayer.lastName} (${inPlayer.primaryPosition}) ist auf ${targetPosition} eine Fehlbesetzung (${effectiveDelta >= 0 ? '+' : ''}${effectiveDelta.toFixed(1)} Pkt.).`;
  } else if (effectiveDelta >= 2.0) {
    verdictTone = 'positive';
    verdictText = `Klare Verstärkung für ${targetPosition} (+${effectiveDelta.toFixed(1)} Einsatzwert)${bestUp ? `, vor allem bei ${bestUp.label} (+${bestUp.delta})` : ''}.`;
  } else if (effectiveDelta >= 0.4) {
    verdictTone = 'positive';
    verdictText = `Leichte Verbesserung auf ${targetPosition} (+${effectiveDelta.toFixed(1)})${energyDelta >= 8 ? ' dank deutlich mehr Energie' : ''}.`;
  } else if (effectiveDelta <= -2.0) {
    verdictTone = 'negative';
    verdictText = `Spürbarer Qualitätsverlust auf ${targetPosition} (${effectiveDelta.toFixed(1)})${worstDown ? `, vor allem bei ${worstDown.label} (${worstDown.delta})` : ''}.`;
  } else if (effectiveDelta <= -0.4) {
    verdictTone = 'negative';
    verdictText = `Leichter Rückschritt auf ${targetPosition} (${effectiveDelta.toFixed(1)})${worstDown ? ` (${worstDown.label} ${worstDown.delta})` : ''}.`;
  } else {
    verdictTone = 'neutral';
    verdictText = `Ausgeglichener Wechsel auf ${targetPosition} (${effectiveDelta >= 0 ? '+' : ''}${effectiveDelta.toFixed(1)})${energyDelta >= 8 ? ' – bringt frische Beine.' : '.'}`;
  }

  return {
    targetPosition,
    outFitLabel: outFit.label,
    inFitLabel: inFit.label,
    outFitFactor: outFit.factor,
    inFitFactor: inFit.factor,
    outWeightedScore,
    inWeightedScore,
    weightedDelta,
    outEffectiveScore,
    inEffectiveScore,
    effectiveDelta,
    energyOut: outPlayer.freshness,
    energyIn: inPlayer.freshness,
    energyDelta,
    formOut: outPlayer.form,
    formIn: inPlayer.form,
    formDelta,
    rows,
    verdictTone,
    verdictText,
  };
}

export interface BenchMatrixEntry {
  player: Player;
  comparison: PlayerPositionComparison;
  rank: number;
}

/**
 * Positionsgewichtete Wechsel-Matrix für alle fitten, verfügbaren Bankspieler.
 */
export function buildBenchSubstitutionMatrix(
  outPlayer: Player,
  benchPlayers: Player[],
  targetPosition: PlayerPosition
): BenchMatrixEntry[] {
  const eligible = benchPlayers.filter(
    (p) => p && p.id !== outPlayer.id && p.injuryDaysRemaining === 0 && p.suspensionMatches === 0
  );
  const scored = eligible.map((player) => ({
    player,
    comparison: comparePlayersForPosition(outPlayer, player, targetPosition),
  }));
  scored.sort(
    (a, b) =>
      b.comparison.effectiveDelta - a.comparison.effectiveDelta ||
      b.comparison.inWeightedScore - a.comparison.inWeightedScore
  );
  return scored.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

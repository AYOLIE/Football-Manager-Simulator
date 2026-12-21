import type {
  Club,
  FormationName,
  FormationSlot,
  Player,
  PlayerPosition,
  StaffMember,
  TacticsSetup,
} from '../types';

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
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 74 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 76 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 76 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 74 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 30, y: 50 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 56 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 70, y: 50 },
    { slotId: 'lw', label: 'LF', requiredPosition: 'LF', x: 18, y: 24 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 18 },
    { slotId: 'rw', label: 'RF', requiredPosition: 'RF', x: 82, y: 24 },
  ],
  '4-2-3-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 74 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 76 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 76 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 74 },
    { slotId: 'ldm', label: 'ZDM', requiredPosition: 'ZDM', x: 36, y: 58 },
    { slotId: 'rdm', label: 'ZDM', requiredPosition: 'ZDM', x: 64, y: 58 },
    { slotId: 'lam', label: 'LM', requiredPosition: 'LM', x: 20, y: 36 },
    { slotId: 'cam', label: 'ZOM', requiredPosition: 'ZOM', x: 50, y: 36 },
    { slotId: 'ram', label: 'RM', requiredPosition: 'RM', x: 80, y: 36 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 17 },
  ],
  '3-5-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 26, y: 76 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 78 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 74, y: 76 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 12, y: 50 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 34, y: 52 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 58 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 66, y: 52 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 88, y: 50 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 20 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 20 },
  ],
  '5-3-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lwb', label: 'LV', requiredPosition: 'LV', x: 12, y: 66 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 30, y: 76 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 78 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 70, y: 76 },
    { slotId: 'rwb', label: 'RV', requiredPosition: 'RV', x: 88, y: 66 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 28, y: 48 },
    { slotId: 'cm', label: 'ZM', requiredPosition: 'ZM', x: 50, y: 52 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 72, y: 48 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 20 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 20 },
  ],
  '4-4-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 74 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 76 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 76 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 74 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 60 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 24, y: 46 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 76, y: 46 },
    { slotId: 'cam', label: 'ZOM', requiredPosition: 'ZOM', x: 50, y: 34 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 18 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 18 },
  ],
  '4-1-4-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 74 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 76 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 76 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 74 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 60 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 14, y: 40 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 38, y: 42 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 62, y: 42 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 86, y: 40 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 18 },
  ],
  '3-4-2-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 26, y: 76 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 78 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 74, y: 76 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 14, y: 54 },
    { slotId: 'lcm', label: 'ZDM', requiredPosition: 'ZDM', x: 38, y: 56 },
    { slotId: 'rcm', label: 'ZDM', requiredPosition: 'ZDM', x: 62, y: 56 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 86, y: 54 },
    { slotId: 'lam', label: 'ZOM', requiredPosition: 'ZOM', x: 34, y: 34 },
    { slotId: 'ram', label: 'ZOM', requiredPosition: 'ZOM', x: 66, y: 34 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 17 },
  ],
  '4-3-2-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 74 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 76 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 76 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 74 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 28, y: 54 },
    { slotId: 'cdm', label: 'ZDM', requiredPosition: 'ZDM', x: 50, y: 58 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 72, y: 54 },
    { slotId: 'lam', label: 'ZOM', requiredPosition: 'ZOM', x: 34, y: 34 },
    { slotId: 'ram', label: 'ZOM', requiredPosition: 'ZOM', x: 66, y: 34 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 17 },
  ],
  '5-4-1': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lwb', label: 'LV', requiredPosition: 'LV', x: 12, y: 66 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 30, y: 76 },
    { slotId: 'cb', label: 'IV', requiredPosition: 'IV', x: 50, y: 78 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 70, y: 76 },
    { slotId: 'rwb', label: 'RV', requiredPosition: 'RV', x: 88, y: 66 },
    { slotId: 'lm', label: 'LM', requiredPosition: 'LM', x: 16, y: 42 },
    { slotId: 'lcm', label: 'ZM', requiredPosition: 'ZM', x: 40, y: 46 },
    { slotId: 'rcm', label: 'ZM', requiredPosition: 'ZM', x: 60, y: 46 },
    { slotId: 'rm', label: 'RM', requiredPosition: 'RM', x: 84, y: 42 },
    { slotId: 'st', label: 'ST', requiredPosition: 'ST', x: 50, y: 18 },
  ],
  '4-2-2-2': [
    { slotId: 'gk', label: 'TW', requiredPosition: 'TW', x: 50, y: 90 },
    { slotId: 'lb', label: 'LV', requiredPosition: 'LV', x: 16, y: 74 },
    { slotId: 'lcb', label: 'IV', requiredPosition: 'IV', x: 38, y: 76 },
    { slotId: 'rcb', label: 'IV', requiredPosition: 'IV', x: 62, y: 76 },
    { slotId: 'rb', label: 'RV', requiredPosition: 'RV', x: 84, y: 74 },
    { slotId: 'ldm', label: 'ZDM', requiredPosition: 'ZDM', x: 36, y: 58 },
    { slotId: 'rdm', label: 'ZDM', requiredPosition: 'ZDM', x: 64, y: 58 },
    { slotId: 'lam', label: 'ZOM', requiredPosition: 'ZOM', x: 26, y: 36 },
    { slotId: 'ram', label: 'ZOM', requiredPosition: 'ZOM', x: 74, y: 36 },
    { slotId: 'lst', label: 'ST', requiredPosition: 'ST', x: 36, y: 18 },
    { slotId: 'rst', label: 'ST', requiredPosition: 'ST', x: 64, y: 18 },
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
    lineup,
    bench,
    captainId,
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
  const styleBonus =
    club.tactics.style === 'Gegenpressing'
      ? { a: 2.0, m: 1.5, d: -1.2 }
      : club.tactics.style === 'Ballbesitz'
        ? { a: 0.5, m: 2.2, d: 0.2 }
        : club.tactics.style === 'Konter'
          ? { a: 1.8, m: -0.8, d: 1.5 }
          : club.tactics.style === 'Abwehrriegel'
            ? { a: -2.2, m: -0.4, d: 3.0 }
            : { a: 0, m: 0, d: 0 };

  const attack = Math.round((avg(atk.length ? atk : mid) + coachBonus + styleBonus.a) * 10) / 10;
  const midfield = Math.round((avg(mid) + coachBonus + styleBonus.m) * 10) / 10;
  const defense = Math.round((avg(def) + coachBonus + styleBonus.d) * 10) / 10;
  const goalkeeper = Math.round((gk + coachBonus * 0.5) * 10) / 10;
  const overall = Math.round(((attack + midfield + defense + goalkeeper) / 4) * 10) / 10;

  return { attack, midfield, defense, goalkeeper, overall, coachBonus: Math.round(coachBonus * 10) / 10 };
}

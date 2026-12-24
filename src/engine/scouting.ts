import type {
  AttributeKey,
  AttributeRange,
  Club,
  Country,
  DevelopmentArchetype,
  DisplayedPlayerCard,
  GameState,
  Player,
  PotentialAssessment,
  ScoutingIntel,
  ScoutingRegion,
  ScoutingRegionIntel,
  StaffMember,
  TalentReportFocus,
} from '../types';

export const SCOUTING_REGIONS: readonly ScoutingRegion[] = [
  'Deutschland',
  'Westeuropa',
  'Süd- & Osteuropa',
  'Südamerika',
  'Afrika',
  'Asien & Welt',
] as const;

export function createInitialScoutingNetwork(): ScoutingRegionIntel[] {
  return [
    { region: 'Deutschland', knowledgeLevel: 48, assignedScoutId: null, weeklyBudget: 2500 },
    { region: 'Westeuropa', knowledgeLevel: 18, assignedScoutId: null, weeklyBudget: 0 },
    { region: 'Süd- & Osteuropa', knowledgeLevel: 12, assignedScoutId: null, weeklyBudget: 0 },
    { region: 'Südamerika', knowledgeLevel: 6, assignedScoutId: null, weeklyBudget: 0 },
    { region: 'Afrika', knowledgeLevel: 5, assignedScoutId: null, weeklyBudget: 0 },
    { region: 'Asien & Welt', knowledgeLevel: 5, assignedScoutId: null, weeklyBudget: 0 },
  ];
}

export function getCountryScoutingRegion(countryCode: string): ScoutingRegion {
  if (countryCode === 'DE' || countryCode === 'AT' || countryCode === 'CH') return 'Deutschland';
  if (['EN', 'SC', 'WA', 'FR', 'ES', 'PT', 'NL', 'BE', 'IT', 'DK', 'NO', 'SE'].includes(countryCode)) return 'Westeuropa';
  if (['PL', 'HR', 'RS', 'CZ', 'TR', 'GR', 'UK', 'RO', 'HU', 'SK'].includes(countryCode)) return 'Süd- & Osteuropa';
  if (['BR', 'AR', 'UY', 'CO', 'CL', 'EC', 'PE', 'PY'].includes(countryCode)) return 'Südamerika';
  if (['CI', 'SN', 'NG', 'MA', 'GH', 'CM', 'EG', 'DZ', 'TN', 'ML'].includes(countryCode)) return 'Afrika';
  return 'Asien & Welt';
}

export function assignScoutToRegion(
  state: GameState,
  region: ScoutingRegion,
  scoutId: string | null,
  weeklyBudget: number
): GameState {
  const network = state.scoutingNetwork ?? createInitialScoutingNetwork();
  return {
    ...state,
    scoutingNetwork: network.map((r) =>
      r.region === region
        ? { ...r, assignedScoutId: scoutId, weeklyBudget: Math.max(0, Math.round(weeklyBudget / 500) * 500) }
        : scoutId && r.assignedScoutId === scoutId
          ? { ...r, assignedScoutId: null }
          : r
    ),
  };
}

const ATTR_KEYS: readonly AttributeKey[] = [
  'overall',
  'pace',
  'shooting',
  'passing',
  'dribbling',
  'defending',
  'physical',
];

export function classifyPlayerDevelopmentArchetype(player: Player): DevelopmentArchetype {
  const gap = player.potential - player.attributes.overall;
  if (player.age <= 20 && (player.isWonderkid || player.attributes.overall >= 60)) {
    return 'Naturtalent';
  }
  if (player.age >= 21 && player.age <= 25 && gap >= 8) {
    return 'Spätstarter';
  }
  if (gap >= 12 || player.isWonderkid) {
    return 'Hohes Potenzial';
  }
  return 'Standard';
}

export function getRegionalTalentReportCost(region: ScoutingRegion): number {
  switch (region) {
    case 'Deutschland':
      return 4500;
    case 'Westeuropa':
      return 11500;
    case 'Süd- & Osteuropa':
      return 12500;
    case 'Südamerika':
      return 16500;
    case 'Afrika':
      return 15500;
    case 'Asien & Welt':
      return 17500;
  }
}

/**
 * Liefert die sichtbaren Spielerwerte für einen bestimmten Verein.
 * Unbekannte / ungescoutete Spieler zeigen nur Schätzbereiche (z. B. "70-84"),
 * skaliert über das regionale Scouting-Netzwerk.
 * Das versteckte numerische `potential` wird hier NIEMALS zurückgegeben!
 */
export function getDisplayedPlayerCard(
  player: Player,
  viewerClubId: string | null,
  regionKnowledgeLevel?: number
): DisplayedPlayerCard {
  const isOwnPlayer = viewerClubId !== null && player.clubId === viewerClubId;
  const intel: ScoutingIntel | undefined = viewerClubId
    ? player.scoutingByClub[viewerClubId]
    : undefined;
  const isScouted = isOwnPlayer || intel?.status === 'SCOUTED';
  const defaultHalfWidth =
    regionKnowledgeLevel !== undefined
      ? Math.max(5, Math.min(11, Math.round(11 - regionKnowledgeLevel * 0.06)))
      : 8;

  const result = {} as DisplayedPlayerCard;
  for (const key of ATTR_KEYS) {
    const exactVal = player.attributes[key];
    if (isScouted) {
      result[key] = {
        exact: exactVal,
        label: String(exactVal),
        isFogged: false,
      };
    } else {
      const range: AttributeRange = intel?.estimatedRanges?.[key] ?? [
        Math.max(20, exactVal - defaultHalfWidth),
        Math.min(99, exactVal + defaultHalfWidth),
      ];
      result[key] = {
        range,
        label: `${range[0]}-${range[1]}`,
        isFogged: true,
      };
    }
  }
  return result;
}

/**
 * Fordert einen regionalen Talent-Report an (Bandbreiten zuerst, kein numerischer Potenzial-Spoiler!).
 */
export function requestRegionalTalentReport(
  state: GameState,
  region: ScoutingRegion,
  focus: TalentReportFocus
): {
  state: GameState;
  reports: NonNullable<ScoutingRegionIntel['lastReports']>;
  cost: number;
  error?: string;
} {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, reports: [], cost: 0, error: 'Kein aktiver Verein.' };
  const club = state.clubs[clubId];
  const hasScout = club.staffIds.some((id) => {
    const s = state.staff[id];
    return s && (s.role === 'Scout' || s.role === 'Jugendscout');
  });
  if (!hasScout) {
    return { state, reports: [], cost: 0, error: 'Bitte zuerst einen Scout oder Jugendscout einstellen.' };
  }

  const cost = getRegionalTalentReportCost(region);
  if (club.transferBudget < cost) {
    return { state, reports: [], cost, error: `Budget reicht nicht (${cost.toLocaleString('de-DE')} € benötigt).` };
  }

  const network = state.scoutingNetwork ?? createInitialScoutingNetwork();
  const regionEntry = network.find((r) => r.region === region);
  const knowledge = regionEntry?.knowledgeLevel ?? 15;
  const halfWidth = Math.max(3, Math.min(7, Math.round(7 - knowledge * 0.04)));

  const targetArchetype: DevelopmentArchetype =
    focus === 'NATURTALENTE'
      ? 'Naturtalent'
      : focus === 'SPAETSTARTER'
        ? 'Spätstarter'
        : 'Hohes Potenzial';

  const pool = Object.values(state.players).filter((p) => {
    if (p.clubId === clubId) return false;
    const pCountry = (p.clubId && state.clubs[p.clubId]?.countryCode) || p.nationalityCode;
    return getCountryScoutingRegion(pCountry) === region && p.age <= 26;
  });

  const prioritized = [...pool].sort((a, b) => {
    const aMatch = classifyPlayerDevelopmentArchetype(a) === targetArchetype ? 1 : 0;
    const bMatch = classifyPlayerDevelopmentArchetype(b) === targetArchetype ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    const aScore = focus === 'NATURTALENTE' ? a.attributes.overall - a.age : a.potential - a.attributes.overall;
    const bScore = focus === 'NATURTALENTE' ? b.attributes.overall - b.age : b.potential - b.attributes.overall;
    return bScore - aScore;
  });

  const picks = prioritized.slice(0, 4);
  const players = { ...state.players };
  const reports: NonNullable<ScoutingRegionIntel['lastReports']> = [];

  for (const p of picks) {
    const arch = classifyPlayerDevelopmentArchetype(p);
    const narrowedRanges = {} as Record<AttributeKey, AttributeRange>;
    for (const key of ATTR_KEYS) {
      const exact = p.attributes[key];
      narrowedRanges[key] = [Math.max(20, exact - halfWidth), Math.min(99, exact + halfWidth)];
    }
    const existing = p.scoutingByClub[clubId];
    if (existing?.status !== 'SCOUTED') {
      players[p.id] = {
        ...p,
        scoutingByClub: {
          ...p.scoutingByClub,
          [clubId]: {
            status: 'IN_PROGRESS',
            progress: Math.max(50, existing?.progress ?? 0),
            assignedScoutId: regionEntry?.assignedScoutId ?? null,
            estimatedRanges: narrowedRanges,
            developmentArchetype: arch,
            lastUpdatedDate: state.currentDate,
          },
        },
      };
    }
    const ovrRange = existing?.status === 'SCOUTED' ? `${p.attributes.overall}` : `${narrowedRanges.overall[0]}-${narrowedRanges.overall[1]}`;
    const summary =
      arch === 'Naturtalent'
        ? 'Reift sehr früh – bringt bereits jetzt auffällige Grundqualität mit.'
        : arch === 'Spätstarter'
          ? 'Spätentwickler mit interessanter Entwicklungskurve in den nächsten Jahren.'
          : arch === 'Hohes Potenzial'
            ? 'Klar überdurchschnittliches Entwicklungspotenzial im Scouting-Eindruck.'
            : 'Solider Perspektivspieler für die Kaderbreite.';
    reports.push({
      playerId: p.id,
      archetype: arch,
      estimatedOverallLabel: ovrRange,
      summary,
    });
  }

  const nextNetwork = network.map((r) =>
    r.region === region
      ? {
          ...r,
          knowledgeLevel: Math.min(100, r.knowledgeLevel + 4),
          reportFocus: focus,
          lastReports: reports,
        }
      : r
  );

  return {
    cost,
    reports,
    state: {
      ...state,
      players,
      scoutingNetwork: nextNetwork,
      clubs: {
        ...state.clubs,
        [clubId]: { ...club, transferBudget: club.transferBudget - cost },
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Berechnet eine rein qualitative Einschätzung des versteckten Potenzials.
 * Wunderkinder werden nur von hochqualifizierten Scouts / Jugendscouts zuverlässig erkannt.
 */
export function getQualitativePotentialHint(
  player: Player,
  viewerClubId: string | null,
  staffMap: Record<string, StaffMember>,
  clubsMap: Record<string, Club>
): PotentialAssessment | null {
  if (!viewerClubId) return null;
  const isOwnPlayer = player.clubId === viewerClubId;
  const intel = player.scoutingByClub[viewerClubId];
  if (!isOwnPlayer && intel?.status !== 'SCOUTED') return null;

  const club = clubsMap[viewerClubId];
  const scoutSkill = club
    ? club.staffIds
        .map((id) => staffMap[id])
        .filter((s): s is StaffMember => Boolean(s && (s.role === 'Scout' || s.role === 'Jugendscout')))
        .reduce((best, s) => Math.max(best, s.skill), 40)
    : 40;

  const isYouth = player.age <= 21;
  const gap = player.potential - player.attributes.overall;

  if (player.isWonderkid && scoutSkill >= (isYouth ? 58 : 70)) {
    return 'Wunderkind';
  }
  if ((player.potential >= 82 || gap >= 12) && scoutSkill >= 50) {
    return 'Top-Talent';
  }
  if (gap >= 6 || player.potential >= 73) {
    return 'Gutes Entwicklungspotenzial';
  }
  return 'Solider Profi';
}

/**
 * Scouting-Kosten: Im Ausland deutlich teurer als in Deutschland!
 */
export function calculateScoutingCost(
  player: Player,
  viewerClub: Club,
  clubsMap: Record<string, Club>,
  countriesMap: Record<string, Country>
): number {
  const playerClub = player.clubId ? clubsMap[player.clubId] : null;
  const locationCountryCode = playerClub?.countryCode ?? player.nationalityCode;
  const isDomestic = locationCountryCode === viewerClub.countryCode;
  const countryMult = countriesMap[locationCountryCode]?.scoutingCostMultiplier ?? 2.8;
  const baseDomesticCost = 1800 + Math.max(0, player.attributes.overall - 50) * 90;

  if (isDomestic) {
    return Math.round(baseDomesticCost / 100) * 100;
  }
  // Ausland kostet mindestens das 2.6-Fache (bzw. Länder-Multiplikator)
  const foreignMult = Math.max(2.6, countryMult) * 1.15;
  return Math.round((baseDomesticCost * foreignMult) / 100) * 100;
}

export function startPlayerScouting(
  state: GameState,
  playerId: string,
  scoutStaffId?: string
): { state: GameState; error?: string; cost?: number } {
  const clubId = state.manager.currentClubId;
  if (!clubId) return { state, error: 'Kein aktiver Verein.' };
  const club = state.clubs[clubId];
  const player = state.players[playerId];
  if (!club || !player) return { state, error: 'Spieler nicht gefunden.' };
  if (player.clubId === clubId) return { state, error: 'Eigener Spieler ist bereits bekannt.' };

  const existing = player.scoutingByClub[clubId];
  if (existing?.status === 'SCOUTED') return { state, error: 'Spieler ist bereits vollständig gescoutet.' };
  if (existing?.status === 'IN_PROGRESS') return { state, error: 'Scouting läuft bereits.' };

  const preferredRole = player.age <= 20 ? 'Jugendscout' : 'Scout';
  const availableScout =
    (scoutStaffId && state.staff[scoutStaffId]) ||
    club.staffIds
      .map((id) => state.staff[id])
      .find((s) => s && s.role === preferredRole) ||
    club.staffIds
      .map((id) => state.staff[id])
      .find((s) => s && (s.role === 'Scout' || s.role === 'Jugendscout'));

  if (!availableScout) {
    return { state, error: 'Bitte zuerst einen Scout oder Jugendscout einstellen.' };
  }

  const cost = calculateScoutingCost(player, club, state.clubs, state.countries);
  if (club.transferBudget < cost) {
    return { state, error: `Nicht genug Budget (benötigt ${cost.toLocaleString('de-DE')} €).` };
  }

  const updatedClub: Club = {
    ...club,
    transferBudget: club.transferBudget - cost,
  };

  const baseRanges = existing?.estimatedRanges ?? ({} as Record<AttributeKey, AttributeRange>);
  for (const key of ATTR_KEYS) {
    if (!baseRanges[key]) {
      const val = player.attributes[key];
      baseRanges[key] = [Math.max(20, val - 8), Math.min(99, val + 8)];
    }
  }

  const updatedPlayer: Player = {
    ...player,
    scoutingByClub: {
      ...player.scoutingByClub,
      [clubId]: {
        status: 'IN_PROGRESS',
        progress: Math.max(15, existing?.progress ?? 0),
        assignedScoutId: availableScout.id,
        estimatedRanges: baseRanges,
        lastUpdatedDate: state.currentDate,
      },
    },
  };

  return {
    cost,
    state: {
      ...state,
      clubs: { ...state.clubs, [clubId]: updatedClub },
      players: { ...state.players, [playerId]: updatedPlayer },
      updatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Treibt alle laufenden Scouting-Aufträge des Manager-Vereins um eine Woche voran.
 * Schätzbereiche werden mit steigendem Fortschritt enger, bis der Spieler SCOUTED ist.
 */
export function advanceScoutingProgress(state: GameState): GameState {
  const clubId = state.manager.currentClubId;
  if (!clubId) return state;

  // Regional scouting network progression
  const network = (state.scoutingNetwork ?? createInitialScoutingNetwork()).map((r) => {
    if (!r.assignedScoutId && r.weeklyBudget <= 0) return r;
    const scout = r.assignedScoutId ? state.staff[r.assignedScoutId] : null;
    const gain = Math.round(
      (r.assignedScoutId ? 2.5 + ((scout?.skill ?? 50) - 40) * 0.06 : 0.8) +
        Math.min(3.0, r.weeklyBudget / 5000)
    );
    return {
      ...r,
      knowledgeLevel: Math.min(100, r.knowledgeLevel + Math.max(1, gain)),
    };
  });

  // Deduct weekly regional scouting budget
  const totalWeeklyCost = network.reduce((s, r) => s + r.weeklyBudget, 0);
  const clubs = { ...state.clubs };
  if (totalWeeklyCost > 0 && clubs[clubId]) {
    clubs[clubId] = {
      ...clubs[clubId],
      transferBudget: clubs[clubId].transferBudget - totalWeeklyCost,
    };
  }

  let changed = false;
  const players = { ...state.players };

  for (const playerId of Object.keys(players)) {
    const player = players[playerId];
    const intel = player.scoutingByClub[clubId];
    if (!intel || intel.status !== 'IN_PROGRESS') continue;

    const scout = intel.assignedScoutId ? state.staff[intel.assignedScoutId] : null;
    const region = getCountryScoutingRegion(
      (player.clubId && state.clubs[player.clubId]?.countryCode) || player.nationalityCode
    );
    const regionKnowledge = network.find((n) => n.region === region)?.knowledgeLevel ?? 10;
    const step = 28 + Math.round(((scout?.skill ?? 50) - 40) * 0.45) + Math.round(regionKnowledge * 0.12);
    const nextProgress = Math.min(100, intel.progress + Math.max(18, step));
    const finished = nextProgress >= 100;

    const halfWidth = finished ? 0 : Math.max(2, Math.round((100 - nextProgress) / 14));
    const narrowedRanges = {} as Record<AttributeKey, AttributeRange>;
    for (const key of ATTR_KEYS) {
      const exact = player.attributes[key];
      narrowedRanges[key] = [
        Math.max(20, exact - halfWidth),
        Math.min(99, exact + halfWidth),
      ];
    }

    const updatedPlayer: Player = {
      ...player,
      scoutingByClub: {
        ...player.scoutingByClub,
        [clubId]: {
          ...intel,
          status: finished ? 'SCOUTED' : 'IN_PROGRESS',
          progress: nextProgress,
          estimatedRanges: narrowedRanges,
          lastUpdatedDate: state.currentDate,
        },
      },
    };

    if (finished) {
      const hint = getQualitativePotentialHint(updatedPlayer, clubId, state.staff, state.clubs);
      if (hint) {
        updatedPlayer.scoutingByClub[clubId].potentialAssessment = hint;
      }
    }

    players[playerId] = updatedPlayer;
    changed = true;
  }

  return {
    ...state,
    clubs,
    scoutingNetwork: network,
    players: changed ? players : state.players,
  };
}

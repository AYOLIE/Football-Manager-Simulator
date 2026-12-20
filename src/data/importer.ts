import type { GameState, Player, PlayerPosition } from '../types';
import { COUNTRIES_MAP } from './countries';

export interface ImportReport {
  updatedState: GameState;
  importedPlayers: number;
  renamedClubs: number;
  rejectedEntries: string[];
}

function isValidCountryCode(code: string): boolean {
  const clean = code.trim().toUpperCase();
  if (!clean || clean.includes('REST') || clean === 'ROW' || clean === 'WORLD') return false;
  return Boolean(COUNTRIES_MAP[clean]);
}

const VALID_POSITIONS = new Set<PlayerPosition>([
  'TW', 'LV', 'IV', 'RV', 'ZDM', 'ZM', 'ZOM', 'LM', 'RM', 'LF', 'RF', 'ST',
]);

/**
 * Importiert benutzerdefinierte Vereinsnamen oder Spieler aus JSON.
 * Verhindert strikt "Rest of the World" / ungültige Länder-Codes.
 */
export function importCustomDataFromJSON(state: GameState, rawJson: string): ImportReport {
  const rejectedEntries: string[] = [];
  let renamedClubs = 0;
  let importedPlayers = 0;

  const parsed = JSON.parse(rawJson) as {
    clubNames?: Record<string, string>;
    players?: Array<{
      firstName: string;
      lastName: string;
      age: number;
      nationalityCode: string;
      clubId: string;
      position: string;
      overall: number;
      pace?: number;
      shooting?: number;
      passing?: number;
      dribbling?: number;
      defending?: number;
      physical?: number;
    }>;
  };

  const clubs = { ...state.clubs };
  const players = { ...state.players };

  if (parsed.clubNames) {
    for (const [clubId, newName] of Object.entries(parsed.clubNames)) {
      if (clubs[clubId] && typeof newName === 'string' && newName.trim().length > 1) {
        clubs[clubId] = { ...clubs[clubId], name: newName.trim() };
        renamedClubs++;
      } else {
        rejectedEntries.push(`Verein ${clubId} ungültig`);
      }
    }
  }

  if (Array.isArray(parsed.players)) {
    const userClubId = state.manager.currentClubId;
    for (let i = 0; i < parsed.players.length; i++) {
      const p = parsed.players[i];
      if (!isValidCountryCode(p.nationalityCode)) {
        rejectedEntries.push(`${p.firstName} ${p.lastName}: Ungültiges Land "${p.nationalityCode}"`);
        continue;
      }
      if (!clubs[p.clubId]) {
        rejectedEntries.push(`${p.firstName} ${p.lastName}: Verein "${p.clubId}" nicht gefunden`);
        continue;
      }
      const pos = (VALID_POSITIONS.has(p.position as PlayerPosition) ? p.position : 'ZM') as PlayerPosition;
      const ovr = Math.max(40, Math.min(95, Math.round(p.overall || 60)));
      const id = `p-imp-${Date.now()}-${i}`;
      const newPlayer: Player = {
        id,
        firstName: p.firstName.trim(),
        lastName: p.lastName.trim(),
        age: Math.max(16, Math.min(42, Math.round(p.age || 22))),
        nationalityCode: p.nationalityCode.trim().toUpperCase(),
        clubId: p.clubId,
        primaryPosition: pos,
        positions: [pos],
        attributes: {
          overall: ovr,
          pace: Math.max(30, Math.min(99, Math.round(p.pace ?? ovr))),
          shooting: Math.max(25, Math.min(99, Math.round(p.shooting ?? ovr))),
          passing: Math.max(30, Math.min(99, Math.round(p.passing ?? ovr))),
          dribbling: Math.max(30, Math.min(99, Math.round(p.dribbling ?? ovr))),
          defending: Math.max(20, Math.min(99, Math.round(p.defending ?? ovr))),
          physical: Math.max(35, Math.min(99, Math.round(p.physical ?? ovr))),
        },
        potential: Math.min(94, ovr + 6),
        isWonderkid: false,
        marketValue: Math.max(25000, Math.round((ovr - 40) * 15000)),
        salary: Math.max(20000, Math.round((ovr - 40) * 4000)),
        contractUntil: state.seasonStartYear + 2,
        form: 70,
        freshness: 92,
        morale: 75,
        injuryDaysRemaining: 0,
        suspensionMatches: 0,
        seasonStats: {
          appearances: 0,
          goals: 0,
          assists: 0,
          cleanSheets: 0,
          yellowCards: 0,
          yellowRedCards: 0,
          redCards: 0,
          minutesPlayed: 0,
        },
        scoutingByClub: userClubId
          ? {
              [userClubId]: {
                status: p.clubId === userClubId ? 'SCOUTED' : 'UNSCOUTED',
                progress: p.clubId === userClubId ? 100 : 0,
                assignedScoutId: null,
                estimatedRanges: {
                  overall: [Math.max(30, ovr - 7), Math.min(99, ovr + 7)],
                  pace: [Math.max(30, ovr - 8), Math.min(99, ovr + 8)],
                  shooting: [Math.max(30, ovr - 8), Math.min(99, ovr + 8)],
                  passing: [Math.max(30, ovr - 8), Math.min(99, ovr + 8)],
                  dribbling: [Math.max(30, ovr - 8), Math.min(99, ovr + 8)],
                  defending: [Math.max(30, ovr - 8), Math.min(99, ovr + 8)],
                  physical: [Math.max(30, ovr - 8), Math.min(99, ovr + 8)],
                },
              },
            }
          : {},
      };
      players[id] = newPlayer;
      clubs[p.clubId] = {
        ...clubs[p.clubId],
        rosterIds: [...clubs[p.clubId].rosterIds, id],
      };
      importedPlayers++;
    }
  }

  return {
    updatedState: { ...state, clubs, players, updatedAt: new Date().toISOString() },
    importedPlayers,
    renamedClubs,
    rejectedEntries,
  };
}

/**
 * CSV-Format:
 * firstName,lastName,age,nationalityCode,clubId,position,overall
 */
export function importPlayersFromCSV(state: GameState, csvText: string): ImportReport {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) {
    return { updatedState: state, importedPlayers: 0, renamedClubs: 0, rejectedEntries: ['Leere CSV-Datei'] };
  }
  const hasHeader = lines[0].toLowerCase().includes('firstname') || lines[0].toLowerCase().includes('vorname');
  const dataLines = hasHeader ? lines.slice(1) : lines;
  const playersPayload = dataLines.map((line) => {
    const parts = line.split(/[;,]/).map((s) => s.trim());
    return {
      firstName: parts[0] || 'Spieler',
      lastName: parts[1] || 'Neu',
      age: Number(parts[2] || 22),
      nationalityCode: parts[3] || 'DE',
      clubId: parts[4] || '',
      position: parts[5] || 'ZM',
      overall: Number(parts[6] || 60),
    };
  });
  return importCustomDataFromJSON(state, JSON.stringify({ players: playersPayload }));
}

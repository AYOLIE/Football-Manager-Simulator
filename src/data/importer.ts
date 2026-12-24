import * as XLSX from 'xlsx';
import type { GameState, Player, PlayerPosition } from '../types';
import { COUNTRIES_MAP } from './countries';

export interface ImportReport {
  updatedState: GameState;
  importedPlayers: number;
  renamedClubs: number;
  mappedBadges: number;
  rejectedEntries: string[];
}

export interface ClubRenamePreview {
  clubId: string;
  currentName: string;
  newName?: string;
  badgeUrl?: string;
}

export interface PlayerImportPreview {
  firstName: string;
  lastName: string;
  age: number;
  nationalityCode: string;
  clubId: string;
  clubName: string;
  position: PlayerPosition;
  overall: number;
  pace?: number;
  shooting?: number;
  passing?: number;
  dribbling?: number;
  defending?: number;
  physical?: number;
}

export interface BadgeMappingStatusItem {
  rawClubKey: string;
  rawBadgeValue: string;
  resolvedClubId: string | null;
  resolvedClubName: string | null;
  normalizedBadgeUrl: string | null;
  recognized: boolean;
  reason?: string;
}

export interface ImportPreview {
  fileName: string;
  format: 'json' | 'csv' | 'xlsx';
  clubUpdates: ClubRenamePreview[];
  players: PlayerImportPreview[];
  badgeMappingsCount: number;
  badgeCandidatesTotal: number;
  badgeRecognizedCount: number;
  badgeStatusLabel: string;
  badgeMappingItems: BadgeMappingStatusItem[];
  clubRenamesCount: number;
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

function normalizeBadgeUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('badges/')) {
    return `./${trimmed}`;
  }
  return `./badges/${trimmed}`;
}

function resolveClubId(state: GameState, identifier: string | undefined): string | null {
  if (!identifier) return null;
  const raw = identifier.trim();
  if (!raw) return null;
  if (state.clubs[raw]) return raw;
  const lower = raw.toLowerCase();
  const byExact = Object.values(state.clubs).find(
    (c) =>
      c.id.toLowerCase() === lower ||
      c.name.toLowerCase() === lower ||
      c.shortName.toLowerCase() === lower
  );
  if (byExact) return byExact.id;
  const byPartial = Object.values(state.clubs).find((c) => c.name.toLowerCase().includes(lower));
  return byPartial ? byPartial.id : null;
}

function getField(row: Record<string, unknown>, keys: string[]): string {
  const entries = Object.entries(row);
  for (const key of keys) {
    const found = entries.find(([k]) => k.trim().toLowerCase() === key.toLowerCase());
    if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
      return String(found[1]).trim();
    }
  }
  return '';
}

function parseNumberField(raw: string, fallback: number): number {
  const n = Number(String(raw).replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
}

function base64ToUint8Array(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function collectClubUpdate(
  clubUpdatesMap: Map<string, ClubRenamePreview>,
  state: GameState,
  clubId: string,
  newName?: string,
  badgeUrl?: string
) {
  const club = state.clubs[clubId];
  if (!club) return;
  const existing = clubUpdatesMap.get(clubId) ?? {
    clubId,
    currentName: club.name,
  };
  if (newName && newName.trim().length > 1) {
    existing.newName = newName.trim();
  }
  const normalized = normalizeBadgeUrl(badgeUrl);
  if (normalized) {
    existing.badgeUrl = normalized;
  }
  if (existing.newName || existing.badgeUrl) {
    clubUpdatesMap.set(clubId, existing);
  }
}

function isValidBadgeAssetPath(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower === '-' || lower === 'none' || lower === 'null' || lower === 'n/a' || lower === 'leer') {
    return false;
  }
  if (lower.startsWith('data:image/')) return true;
  const withoutQuery = lower.split(/[?#]/)[0];
  return /\.(svg|png|webp|jpg|jpeg|gif|avif|ico)$/.test(withoutQuery);
}

function formatBadgeStatusLabel(recognized: number, total: number): string {
  return `${recognized}/${total} Wappen erkannt`;
}

function recordBadgeStatus(
  items: BadgeMappingStatusItem[],
  state: GameState,
  rawClubKey: string,
  rawBadgeValue: string,
  resolvedClubId: string | null
): { recognized: boolean; normalized: string | null } {
  if (!resolvedClubId) {
    items.push({
      rawClubKey: rawClubKey || '?',
      rawBadgeValue,
      resolvedClubId: null,
      resolvedClubName: null,
      normalizedBadgeUrl: null,
      recognized: false,
      reason: 'Verein nicht zugeordnet',
    });
    return { recognized: false, normalized: null };
  }
  if (!rawBadgeValue.trim()) {
    items.push({
      rawClubKey,
      rawBadgeValue,
      resolvedClubId,
      resolvedClubName: state.clubs[resolvedClubId]?.name ?? resolvedClubId,
      normalizedBadgeUrl: null,
      recognized: false,
      reason: 'Kein Wappen angegeben',
    });
    return { recognized: false, normalized: null };
  }
  if (!isValidBadgeAssetPath(rawBadgeValue)) {
    items.push({
      rawClubKey,
      rawBadgeValue,
      resolvedClubId,
      resolvedClubName: state.clubs[resolvedClubId]?.name ?? resolvedClubId,
      normalizedBadgeUrl: null,
      recognized: false,
      reason: 'Ungültiges Dateiformat',
    });
    return { recognized: false, normalized: null };
  }
  const normalized = normalizeBadgeUrl(rawBadgeValue) ?? null;
  items.push({
    rawClubKey,
    rawBadgeValue,
    resolvedClubId,
    resolvedClubName: state.clubs[resolvedClubId]?.name ?? resolvedClubId,
    normalizedBadgeUrl: normalized,
    recognized: true,
  });
  return { recognized: true, normalized };
}

function parseRowRecords(
  state: GameState,
  rows: Record<string, unknown>[],
  clubUpdatesMap: Map<string, ClubRenamePreview>,
  playersOut: PlayerImportPreview[],
  badgeMappingItems: BadgeMappingStatusItem[],
  rejectedEntries: string[],
  hint: 'auto' | 'clubs' | 'players' | 'badges' = 'auto'
) {
  const BADGE_COLUMN_KEYS = ['badgeurl', 'badge', 'wappen', 'logo', 'crest', 'icon'];
  const tableHasBadgeColumn = rows.some((r) =>
    Object.keys(r).some((k) => BADGE_COLUMN_KEYS.includes(k.trim().toLowerCase()))
  );

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const firstName = getField(row, ['firstName', 'vorname', 'first_name']);
    const lastName = getField(row, ['lastName', 'nachname', 'last_name']);
    const fullName = getField(row, ['playerName', 'spielername', 'spieler']);
    const rawPos = getField(row, ['position', 'pos']);
    const rawNat = getField(row, ['nationalityCode', 'nationality', 'nation', 'land', 'country']);
    const rawOvr = getField(row, ['overall', 'ovr', 'stärke', 'staerke', 'rating']);

    const clubIdent = getField(row, [
      'clubId',
      'club_id',
      'club',
      'verein',
      'vereinsname',
      'team',
      'shortName',
    ]);
    const newClubName = getField(row, ['newName', 'neuerName', 'new_name', 'displayName', 'name']);
    const rawBadge = getField(row, ['badgeUrl', 'badge', 'wappen', 'logo', 'crest', 'icon']);

    const looksLikePlayer =
      hint === 'players' ||
      Boolean(firstName || lastName || fullName || (rawPos && rawOvr));

    const looksLikeClubOrBadge =
      hint === 'clubs' ||
      hint === 'badges' ||
      (!looksLikePlayer && Boolean(rawBadge || (clubIdent && newClubName) || (tableHasBadgeColumn && clubIdent)));

    if (looksLikePlayer) {
      let fn = firstName;
      let ln = lastName;
      if (!fn && !ln && fullName) {
        const parts = fullName.split(/\s+/);
        fn = parts[0] || 'Spieler';
        ln = parts.slice(1).join(' ') || 'Neu';
      }
      const label = `${fn || '?'} ${ln || '?'}`.trim();
      const natCode = (rawNat || 'DE').toUpperCase();
      if (!isValidCountryCode(natCode)) {
        rejectedEntries.push(`Zeile ${i + 1} (${label}): Ungültiges Land "${rawNat}"`);
        continue;
      }
      const resolvedClubId = resolveClubId(state, clubIdent);
      if (!resolvedClubId) {
        rejectedEntries.push(`Zeile ${i + 1} (${label}): Verein "${clubIdent}" nicht gefunden`);
        continue;
      }
      const upperPos = rawPos.toUpperCase() as PlayerPosition;
      const position = (VALID_POSITIONS.has(upperPos) ? upperPos : 'ZM') as PlayerPosition;
      const overall = Math.max(40, Math.min(95, Math.round(parseNumberField(rawOvr, 60))));
      const age = Math.max(
        16,
        Math.min(42, Math.round(parseNumberField(getField(row, ['age', 'alter']), 22)))
      );

      playersOut.push({
        firstName: (fn || 'Spieler').trim(),
        lastName: (ln || 'Neu').trim(),
        age,
        nationalityCode: natCode,
        clubId: resolvedClubId,
        clubName: state.clubs[resolvedClubId].name,
        position,
        overall,
        pace: getField(row, ['pace', 'tempo'])
          ? Math.max(30, Math.min(99, Math.round(parseNumberField(getField(row, ['pace', 'tempo']), overall))))
          : undefined,
        shooting: getField(row, ['shooting', 'schuss'])
          ? Math.max(25, Math.min(99, Math.round(parseNumberField(getField(row, ['shooting', 'schuss']), overall))))
          : undefined,
        passing: getField(row, ['passing', 'pass', 'passen'])
          ? Math.max(30, Math.min(99, Math.round(parseNumberField(getField(row, ['passing', 'pass', 'passen']), overall))))
          : undefined,
        dribbling: getField(row, ['dribbling'])
          ? Math.max(30, Math.min(99, Math.round(parseNumberField(getField(row, ['dribbling']), overall))))
          : undefined,
        defending: getField(row, ['defending', 'defensive', 'abwehr'])
          ? Math.max(20, Math.min(99, Math.round(parseNumberField(getField(row, ['defending', 'defensive', 'abwehr']), overall))))
          : undefined,
        physical: getField(row, ['physical', 'physis'])
          ? Math.max(35, Math.min(99, Math.round(parseNumberField(getField(row, ['physical', 'physis']), overall))))
          : undefined,
      });
      continue;
    }

    if (looksLikeClubOrBadge) {
      const effectiveClubKey = clubIdent || getField(row, ['id']);
      const targetId = resolveClubId(state, effectiveClubKey);
      const isBadgeCandidate = hint === 'badges' || tableHasBadgeColumn || Boolean(rawBadge);
      if (isBadgeCandidate) {
        const badgeStatus = recordBadgeStatus(
          badgeMappingItems,
          state,
          effectiveClubKey,
          rawBadge,
          targetId
        );
        if (!targetId) {
          rejectedEntries.push(`Zeile ${i + 1}: Verein "${effectiveClubKey || '?'}" nicht gefunden`);
          continue;
        }
        const renameValue =
          newClubName && newClubName !== clubIdent && newClubName !== state.clubs[targetId].name
            ? newClubName
            : hint === 'clubs' && newClubName
              ? newClubName
              : undefined;
        collectClubUpdate(
          clubUpdatesMap,
          state,
          targetId,
          renameValue,
          badgeStatus.recognized ? badgeStatus.normalized ?? undefined : undefined
        );
        if (!renameValue && !badgeStatus.recognized) {
          rejectedEntries.push(
            `Zeile ${i + 1}: Wappen für "${effectiveClubKey}" ungültig oder fehlt`
          );
        }
        continue;
      }

      if (!targetId) {
        rejectedEntries.push(`Zeile ${i + 1}: Verein "${effectiveClubKey || '?'}" nicht gefunden`);
        continue;
      }
      const renameValue =
        newClubName && newClubName !== clubIdent && newClubName !== state.clubs[targetId].name
          ? newClubName
          : hint === 'clubs' && newClubName
            ? newClubName
            : undefined;
      collectClubUpdate(clubUpdatesMap, state, targetId, renameValue, rawBadge);
      if (!renameValue && !rawBadge) {
        rejectedEntries.push(`Zeile ${i + 1}: Keine Änderung (Name/Wappen) für "${effectiveClubKey}"`);
      }
    }
  }
}

export function parseImportPreview(
  state: GameState,
  input: { fileName: string; content?: string; base64?: string }
): ImportPreview {
  const lower = input.fileName.toLowerCase();
  const clubUpdatesMap = new Map<string, ClubRenamePreview>();
  const players: PlayerImportPreview[] = [];
  const badgeMappingItems: BadgeMappingStatusItem[] = [];
  const rejectedEntries: string[] = [];

  const finalizePreview = (format: 'json' | 'csv' | 'xlsx'): ImportPreview => {
    const clubUpdates = Array.from(clubUpdatesMap.values());
    const badgeCandidatesTotal = badgeMappingItems.length;
    const badgeRecognizedCount = badgeMappingItems.filter((b) => b.recognized).length;
    return {
      fileName: input.fileName,
      format,
      clubUpdates,
      players,
      badgeMappingsCount: clubUpdates.filter((c) => Boolean(c.badgeUrl)).length,
      badgeCandidatesTotal,
      badgeRecognizedCount,
      badgeStatusLabel: formatBadgeStatusLabel(badgeRecognizedCount, badgeCandidatesTotal),
      badgeMappingItems,
      clubRenamesCount: clubUpdates.filter((c) => Boolean(c.newName)).length,
      rejectedEntries,
    };
  };

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    if (!input.base64) {
      rejectedEntries.push('Excel-Datei enthält keine Binärdaten.');
      return finalizePreview('xlsx');
    }
    const workbook = XLSX.read(base64ToUint8Array(input.base64), { type: 'array' });
    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      const sLow = sheetName.toLowerCase();
      const hint =
        sLow.includes('player') || sLow.includes('spieler')
          ? 'players'
          : sLow.includes('badge') || sLow.includes('wappen') || sLow.includes('logo')
            ? 'badges'
            : sLow.includes('club') || sLow.includes('verein')
              ? 'clubs'
              : 'auto';
      parseRowRecords(state, rows, clubUpdatesMap, players, badgeMappingItems, rejectedEntries, hint);
    }
    return finalizePreview('xlsx');
  }

  if (lower.endsWith('.csv')) {
    const csvText = input.content || '';
    const trimmed = csvText.trim();
    if (!trimmed) {
      rejectedEntries.push('Leere CSV-Datei');
      return finalizePreview('csv');
    }
    const firstLine = trimmed.split(/\r?\n/)[0] || '';
    const sep = firstLine.includes(';') ? ';' : ',';
    const workbook = XLSX.read(trimmed, { type: 'string', FS: sep });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const headerCheck = firstLine.toLowerCase();
    const hasHeader =
      headerCheck.includes('firstname') ||
      headerCheck.includes('vorname') ||
      headerCheck.includes('club') ||
      headerCheck.includes('verein') ||
      headerCheck.includes('badge') ||
      headerCheck.includes('wappen') ||
      headerCheck.includes('logo') ||
      headerCheck.includes('crest');

    if (hasHeader && firstSheet) {
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
      parseRowRecords(state, rows, clubUpdatesMap, players, badgeMappingItems, rejectedEntries, 'auto');
    } else {
      const lines = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
      const fallbackRows: Record<string, unknown>[] = lines.map((line) => {
        const parts = line.split(/[;,]/).map((s) => s.trim());
        return {
          firstName: parts[0] || 'Spieler',
          lastName: parts[1] || 'Neu',
          age: parts[2] || '22',
          nationalityCode: parts[3] || 'DE',
          clubId: parts[4] || '',
          position: parts[5] || 'ZM',
          overall: parts[6] || '60',
        };
      });
      parseRowRecords(state, fallbackRows, clubUpdatesMap, players, badgeMappingItems, rejectedEntries, 'players');
    }

    return finalizePreview('csv');
  }

  // JSON
  const parsed = JSON.parse(input.content || '{}') as {
    clubNames?: Record<string, string>;
    badgeMappings?: Record<string, string>;
    clubs?: Array<{ id?: string; clubId?: string; name?: string; newName?: string; badgeUrl?: string; badge?: string }>;
    players?: Array<{
      firstName: string;
      lastName: string;
      age?: number;
      nationalityCode: string;
      clubId: string;
      position?: string;
      overall?: number;
      pace?: number;
      shooting?: number;
      passing?: number;
      dribbling?: number;
      defending?: number;
      physical?: number;
    }>;
  };

  if (parsed.clubNames) {
    for (const [clubKey, newName] of Object.entries(parsed.clubNames)) {
      const targetId = resolveClubId(state, clubKey);
      if (targetId && typeof newName === 'string' && newName.trim().length > 1) {
        collectClubUpdate(clubUpdatesMap, state, targetId, newName.trim());
      } else {
        rejectedEntries.push(`Verein "${clubKey}" ungültig`);
      }
    }
  }

  if (parsed.badgeMappings) {
    for (const [clubKey, badgeVal] of Object.entries(parsed.badgeMappings)) {
      const targetId = resolveClubId(state, clubKey);
      const rawBadgeStr = typeof badgeVal === 'string' ? badgeVal : '';
      const status = recordBadgeStatus(badgeMappingItems, state, clubKey, rawBadgeStr, targetId);
      if (targetId && status.recognized && status.normalized) {
        collectClubUpdate(clubUpdatesMap, state, targetId, undefined, status.normalized);
      } else {
        rejectedEntries.push(`Wappen-Zuordnung für "${clubKey}" ungültig`);
      }
    }
  }

  if (Array.isArray(parsed.clubs)) {
    parseRowRecords(state, parsed.clubs as Record<string, unknown>[], clubUpdatesMap, players, badgeMappingItems, rejectedEntries, 'clubs');
  }

  if (Array.isArray(parsed.players)) {
    parseRowRecords(state, parsed.players as Record<string, unknown>[], clubUpdatesMap, players, badgeMappingItems, rejectedEntries, 'players');
  }

  return finalizePreview('json');
}

export function applyImportPreview(state: GameState, preview: ImportPreview): ImportReport {
  const clubs = { ...state.clubs };
  const players = { ...state.players };
  let renamedClubs = 0;
  let mappedBadges = 0;
  let importedPlayers = 0;

  for (const update of preview.clubUpdates) {
    const existing = clubs[update.clubId];
    if (!existing) continue;
    const nextClub = { ...existing };
    if (update.newName && update.newName.trim().length > 1) {
      nextClub.name = update.newName.trim();
      renamedClubs++;
    }
    if (update.badgeUrl) {
      nextClub.badgeUrl = update.badgeUrl;
      mappedBadges++;
    }
    clubs[update.clubId] = nextClub;
  }

  const userClubId = state.manager.currentClubId;
  for (let i = 0; i < preview.players.length; i++) {
    const p = preview.players[i];
    if (!clubs[p.clubId]) continue;
    const ovr = Math.max(40, Math.min(95, Math.round(p.overall || 60)));
    const id = `p-imp-${Date.now()}-${i}`;
    const newPlayer: Player = {
      id,
      firstName: p.firstName,
      lastName: p.lastName,
      age: p.age,
      nationalityCode: p.nationalityCode,
      clubId: p.clubId,
      primaryPosition: p.position,
      positions: [p.position],
      attributes: {
        overall: ovr,
        pace: p.pace ?? ovr,
        shooting: p.shooting ?? ovr,
        passing: p.passing ?? ovr,
        dribbling: p.dribbling ?? ovr,
        defending: p.defending ?? ovr,
        physical: p.physical ?? ovr,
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

  return {
    updatedState: { ...state, clubs, players, updatedAt: new Date().toISOString() },
    importedPlayers,
    renamedClubs,
    mappedBadges,
    rejectedEntries: preview.rejectedEntries,
  };
}

/**
 * Rückwärtskompatibler JSON-Import (Vereinsnamen, Wappen, Spieler).
 */
export function importCustomDataFromJSON(state: GameState, rawJson: string): ImportReport {
  const preview = parseImportPreview(state, { fileName: 'import.json', content: rawJson });
  return applyImportPreview(state, preview);
}

/**
 * Rückwärtskompatibler CSV-Import.
 */
export function importPlayersFromCSV(state: GameState, csvText: string): ImportReport {
  const preview = parseImportPreview(state, { fileName: 'import.csv', content: csvText });
  return applyImportPreview(state, preview);
}

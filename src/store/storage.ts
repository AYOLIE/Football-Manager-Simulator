import type { GameState, SaveMetadata } from '../types';

const LS_PREFIX = 'fmd_save_';
const LS_INDEX = 'fmd_save_index';

function buildMetadata(state: GameState): SaveMetadata {
  const club = state.manager.currentClubId ? state.clubs[state.manager.currentClubId] : null;
  const league = club ? state.leagues[club.leagueId] : null;
  return {
    saveId: state.saveId,
    saveName: state.saveName,
    managerName: state.manager.name,
    clubName: club ? club.name : 'Vereinslos (Jobbörse)',
    leagueName: league ? league.name : 'Deutschland',
    currentDate: state.currentDate,
    seasonLabel: `${state.seasonStartYear}/${String((state.seasonStartYear + 1) % 100).padStart(2, '0')}`,
    matchday: state.currentMatchday,
    updatedAt: state.updatedAt,
  };
}

export async function listSavedGames(): Promise<SaveMetadata[]> {
  if (typeof window !== 'undefined' && window.electronAPI) {
    return window.electronAPI.listSaves();
  }
  try {
    const indexRaw = localStorage.getItem(LS_INDEX);
    const ids: string[] = indexRaw ? JSON.parse(indexRaw) : [];
    const list: SaveMetadata[] = [];
    for (const id of ids) {
      const raw = localStorage.getItem(`${LS_PREFIX}${id}`);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as GameState;
      list.push(buildMetadata(parsed));
    }
    return list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

export async function saveGameToStorage(state: GameState): Promise<void> {
  const stamped: GameState = { ...state, updatedAt: new Date().toISOString() };
  const serialized = JSON.stringify(stamped);

  if (typeof window !== 'undefined' && window.electronAPI) {
    await window.electronAPI.writeSave(stamped.saveId, serialized);
    return;
  }

  try {
    localStorage.setItem(`${LS_PREFIX}${stamped.saveId}`, serialized);
    const indexRaw = localStorage.getItem(LS_INDEX);
    const ids: string[] = indexRaw ? JSON.parse(indexRaw) : [];
    if (!ids.includes(stamped.saveId)) {
      localStorage.setItem(LS_INDEX, JSON.stringify([stamped.saveId, ...ids]));
    }
  } catch (err) {
    console.warn('[saveGameToStorage] localStorage konnte nicht schreiben:', err);
    throw new Error('Lokaler Browser-Speicher voll. Bitte Savegame als JSON exportieren.');
  }
}

export async function loadGameFromStorage(saveId: string): Promise<GameState | null> {
  if (typeof window !== 'undefined' && window.electronAPI) {
    const raw = await window.electronAPI.readSave(saveId);
    return raw ? (JSON.parse(raw) as GameState) : null;
  }
  const raw = localStorage.getItem(`${LS_PREFIX}${saveId}`);
  return raw ? (JSON.parse(raw) as GameState) : null;
}

export async function deleteSaveFromStorage(saveId: string): Promise<void> {
  if (typeof window !== 'undefined' && window.electronAPI) {
    await window.electronAPI.deleteSave(saveId);
    return;
  }
  localStorage.removeItem(`${LS_PREFIX}${saveId}`);
  const indexRaw = localStorage.getItem(LS_INDEX);
  const ids: string[] = indexRaw ? JSON.parse(indexRaw) : [];
  localStorage.setItem(LS_INDEX, JSON.stringify(ids.filter((id) => id !== saveId)));
}

export async function exportJsonSnapshotFile(
  fileName: string,
  jsonContent: string
): Promise<boolean> {
  const safeName = fileName.toLowerCase().endsWith('.json') ? fileName : `${fileName}.json`;
  if (typeof window !== 'undefined' && window.electronAPI) {
    const res = await window.electronAPI.exportSaveDialog(safeName, jsonContent);
    return !res.canceled;
  }
  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export async function exportSaveFile(state: GameState): Promise<boolean> {
  const serialized = JSON.stringify(state, null, 2);
  const fileName = `${state.saveName.replace(/[^a-zA-Z0-9_-]/g, '_')}.save.json`;
  return exportJsonSnapshotFile(fileName, serialized);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function openImportFile(): Promise<{
  fileName: string;
  content: string;
  base64?: string;
} | null> {
  if (typeof window !== 'undefined' && window.electronAPI) {
    return window.electronAPI.importFileDialog();
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.csv,.xlsx,.xls';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        const buf = await file.arrayBuffer();
        resolve({
          fileName: file.name,
          content: '',
          base64: arrayBufferToBase64(buf),
        });
      } else {
        const content = await file.text();
        resolve({ fileName: file.name, content });
      }
    };
    input.click();
  });
}

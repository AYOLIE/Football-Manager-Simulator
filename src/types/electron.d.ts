import type { SaveMetadata } from './savegame';

export type UpdaterStatusKind =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'offline'
  | 'dev';

export interface UpdaterState {
  status: UpdaterStatusKind;
  currentVersion: string;
  availableVersion: string | null;
  progressPercent: number;
  message: string;
}

export interface ElectronAPI {
  isElectron: boolean;
  listSaves: () => Promise<SaveMetadata[]>;
  writeSave: (saveId: string, jsonString: string) => Promise<{ ok: boolean; path: string }>;
  readSave: (saveId: string) => Promise<string | null>;
  deleteSave: (saveId: string) => Promise<{ ok: boolean }>;
  exportSaveDialog: (
    defaultFileName: string,
    jsonString: string
  ) => Promise<{ canceled: boolean; filePath?: string }>;
  importFileDialog: () => Promise<{ fileName: string; content: string; base64?: string } | null>;
  getUpdateStatus?: () => Promise<UpdaterState>;
  checkForUpdates?: () => Promise<UpdaterState>;
  downloadUpdate?: () => Promise<UpdaterState>;
  installUpdate?: () => Promise<{ ok: boolean }>;
  onUpdateStatus?: (callback: (state: UpdaterState) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};

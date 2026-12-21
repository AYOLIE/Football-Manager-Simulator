import type { SaveMetadata } from './savegame';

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
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};

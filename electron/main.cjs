const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

function getSavesDir() {
  const dir = path.join(app.getPath('userData'), 'saves');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function sanitizeSaveId(saveId) {
  return String(saveId || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function extractMetadata(parsed, fallbackId) {
  const club = parsed.manager && parsed.manager.currentClubId && parsed.clubs
    ? parsed.clubs[parsed.manager.currentClubId]
    : null;
  const league = club && parsed.leagues ? parsed.leagues[club.leagueId] : null;
  const seasonStart = parsed.seasonStartYear || 2026;
  const seasonShort = String((seasonStart + 1) % 100).padStart(2, '0');
  return {
    saveId: parsed.saveId || fallbackId,
    saveName: parsed.saveName || `${(parsed.manager && parsed.manager.name) || 'Manager'} – Karriere`,
    managerName: (parsed.manager && parsed.manager.name) || 'Unbekannt',
    clubName: club ? club.name : 'Vereinslos (Jobbörse)',
    leagueName: league ? league.name : 'Deutschland',
    currentDate: parsed.currentDate || `${seasonStart}-07-15`,
    seasonLabel: `${seasonStart}/${seasonShort}`,
    matchday: parsed.currentMatchday || 1,
    updatedAt: parsed.updatedAt || new Date().toISOString(),
  };
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 740,
    backgroundColor: '#f8f9fa',
    title: 'Football Manager Simulator',
    icon: path.join(__dirname, '../build/icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const isDev = process.argv.includes('--dev');
  if (isDev) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

ipcMain.handle('save:list', async () => {
  const dir = getSavesDir();
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  const results = [];
  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf-8');
      const parsed = JSON.parse(raw);
      results.push(extractMetadata(parsed, file.replace(/\.json$/i, '')));
    } catch {
      // Skip malformed files
    }
  }
  results.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return results;
});

ipcMain.handle('save:write', async (_event, saveId, jsonString) => {
  const safeId = sanitizeSaveId(saveId);
  if (!safeId) throw new Error('Ungültige Savegame-ID');
  const dir = getSavesDir();
  const target = path.join(dir, `${safeId}.json`);
  const tmp = path.join(dir, `${safeId}.json.tmp`);
  fs.writeFileSync(tmp, jsonString, 'utf-8');
  fs.renameSync(tmp, target);
  return { ok: true, path: target };
});

ipcMain.handle('save:read', async (_event, saveId) => {
  const safeId = sanitizeSaveId(saveId);
  if (!safeId) throw new Error('Ungültige Savegame-ID');
  const target = path.join(getSavesDir(), `${safeId}.json`);
  if (!fs.existsSync(target)) return null;
  return fs.readFileSync(target, 'utf-8');
});

ipcMain.handle('save:delete', async (_event, saveId) => {
  const safeId = sanitizeSaveId(saveId);
  if (!safeId) return { ok: false };
  const target = path.join(getSavesDir(), `${safeId}.json`);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
  return { ok: true };
});

ipcMain.handle('save:exportDialog', async (_event, defaultFileName, jsonString) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Savegame exportieren',
    defaultPath: defaultFileName || 'fm-savegame.json',
    filters: [{ name: 'FM Savegame JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return { canceled: true };
  fs.writeFileSync(filePath, jsonString, 'utf-8');
  return { canceled: false, filePath };
});

ipcMain.handle('save:importDialog', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'Datei importieren (JSON / CSV / Excel)',
    properties: ['openFile'],
    filters: [
      { name: 'Daten-Import (Excel, CSV, JSON)', extensions: ['json', 'csv', 'xlsx', 'xls'] },
    ],
  });
  if (canceled || !filePaths || filePaths.length === 0) return null;
  const chosen = filePaths[0];
  const ext = path.extname(chosen).toLowerCase();
  const isBinary = ext === '.xlsx' || ext === '.xls';
  if (isBinary) {
    const buf = fs.readFileSync(chosen);
    return {
      fileName: path.basename(chosen),
      content: '',
      base64: buf.toString('base64'),
    };
  }
  return {
    fileName: path.basename(chosen),
    content: fs.readFileSync(chosen, 'utf-8'),
  };
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

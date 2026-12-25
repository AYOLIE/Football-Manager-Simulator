const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

const isDev = process.argv.includes('--dev');
let mainWindow = null;

let updaterState = {
  status: !app.isPackaged || isDev ? 'dev' : 'idle',
  currentVersion: app.getVersion(),
  availableVersion: null,
  progressPercent: 0,
  message:
    !app.isPackaged || isDev
      ? 'Entwicklungs-/lokaler Modus (Auto-Update nur in installierter Version aktiv).'
      : 'Bereit für Update-Prüfung.',
};

function broadcastUpdaterState(patch) {
  updaterState = {
    ...updaterState,
    ...patch,
    currentVersion: app.getVersion(),
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.webContents.send('updater:status', updaterState);
    } catch {
      // Ignore send errors while window is closing
    }
  }
  return updaterState;
}

function setupAutoUpdater() {
  if (!autoUpdater || !app.isPackaged || isDev) return;

  try {
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.logger = null;

    autoUpdater.on('checking-for-update', () => {
      broadcastUpdaterState({
        status: 'checking',
        progressPercent: 0,
        message: 'Suche nach neuer Version auf GitHub…',
      });
    });

    autoUpdater.on('update-available', (info) => {
      broadcastUpdaterState({
        status: 'available',
        availableVersion: info && info.version ? info.version : null,
        progressPercent: 0,
        message: `Version ${info && info.version ? info.version : 'neu'} verfügbar.`,
      });
    });

    autoUpdater.on('update-not-available', () => {
      broadcastUpdaterState({
        status: 'not-available',
        availableVersion: null,
        progressPercent: 0,
        message: `Installierte Version ${app.getVersion()} ist aktuell.`,
      });
    });

    autoUpdater.on('download-progress', (progress) => {
      const pct = progress && typeof progress.percent === 'number'
        ? Math.max(0, Math.min(100, Math.round(progress.percent)))
        : 0;
      broadcastUpdaterState({
        status: 'downloading',
        progressPercent: pct,
        message: `Update wird geladen (${pct}%)…`,
      });
    });

    autoUpdater.on('update-downloaded', (info) => {
      broadcastUpdaterState({
        status: 'downloaded',
        availableVersion: info && info.version ? info.version : updaterState.availableVersion,
        progressPercent: 100,
        message: 'Update geladen. Neustart zur Installation bereit.',
      });
    });

    autoUpdater.on('error', () => {
      // Offline / DNS / missing release / unsigned macOS errors are handled silently
      broadcastUpdaterState({
        status: 'offline',
        progressPercent: 0,
        message: 'Update-Dienst derzeit nicht erreichbar (Offline-Modus aktiv).',
      });
    });
  } catch {
    broadcastUpdaterState({
      status: 'offline',
      progressPercent: 0,
      message: 'Auto-Update lokal nicht verfügbar (Offline-Modus aktiv).',
    });
  }
}

async function runUpdateCheck() {
  if (!autoUpdater || !app.isPackaged || isDev) {
    return broadcastUpdaterState({
      status: 'dev',
      progressPercent: 0,
      message: 'Entwicklungs-/lokaler Modus (Auto-Update nur in installierter Version aktiv).',
    });
  }
  try {
    broadcastUpdaterState({
      status: 'checking',
      progressPercent: 0,
      message: 'Suche nach neuer Version auf GitHub…',
    });
    await autoUpdater.checkForUpdates();
  } catch {
    broadcastUpdaterState({
      status: 'offline',
      progressPercent: 0,
      message: 'Update-Dienst derzeit nicht erreichbar (Offline-Modus aktiv).',
    });
  }
  return updaterState;
}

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
  const iconFile =
    process.platform === 'win32'
      ? path.join(__dirname, '../build/icon.ico')
      : path.join(__dirname, '../build/icon.png');

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 740,
    backgroundColor: '#111317',
    title: 'Football Manager Simulator',
    icon: iconFile,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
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

ipcMain.handle('updater:getStatus', async () => updaterState);
ipcMain.handle('updater:check', async () => runUpdateCheck());
ipcMain.handle('updater:download', async () => {
  if (!autoUpdater || !app.isPackaged || isDev || updaterState.status !== 'available') {
    return updaterState;
  }
  try {
    broadcastUpdaterState({
      status: 'downloading',
      progressPercent: 0,
      message: 'Download gestartet…',
    });
    await autoUpdater.downloadUpdate();
  } catch {
    broadcastUpdaterState({
      status: 'offline',
      progressPercent: 0,
      message: 'Download fehlgeschlagen (Offline oder keine Signatur).',
    });
  }
  return updaterState;
});
ipcMain.handle('updater:install', async () => {
  if (autoUpdater && app.isPackaged && !isDev && updaterState.status === 'downloaded') {
    try {
      autoUpdater.quitAndInstall(false, true);
    } catch {
      // Ignore quietly
    }
  }
  return { ok: true };
});

app.whenReady().then(() => {
  setupAutoUpdater();
  createWindow();

  // Single silent background check after startup (packaged builds only)
  if (app.isPackaged && !isDev) {
    setTimeout(() => {
      void runUpdateCheck();
    }, 6000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

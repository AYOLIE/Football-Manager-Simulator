const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  listSaves: () => ipcRenderer.invoke('save:list'),
  writeSave: (saveId, jsonString) => ipcRenderer.invoke('save:write', saveId, jsonString),
  readSave: (saveId) => ipcRenderer.invoke('save:read', saveId),
  deleteSave: (saveId) => ipcRenderer.invoke('save:delete', saveId),
  exportSaveDialog: (defaultFileName, jsonString) =>
    ipcRenderer.invoke('save:exportDialog', defaultFileName, jsonString),
  importFileDialog: () => ipcRenderer.invoke('save:importDialog'),
  getUpdateStatus: () => ipcRenderer.invoke('updater:getStatus'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('updater:status', listener);
    return () => ipcRenderer.removeListener('updater:status', listener);
  },
});

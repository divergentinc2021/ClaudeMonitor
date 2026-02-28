const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('claude', {
  onUsageUpdate: (callback) => {
    ipcRenderer.on('usage-update', (_event, data) => callback(data));
  },

  getUsage: () => ipcRenderer.invoke('get-usage'),

  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSettings: (settings) => ipcRenderer.invoke('set-settings', settings),

  adjustClaudeAi: (delta) => ipcRenderer.invoke('claude-ai-adjust', delta),
  resetClaudeAi: () => ipcRenderer.invoke('claude-ai-reset'),

  forceRescan: () => ipcRenderer.invoke('force-rescan'),

  platform: process.platform,
});

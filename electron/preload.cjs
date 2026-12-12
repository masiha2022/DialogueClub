const { contextBridge } = require('electron');

// Minimal bridge. Can be extended later if needed.
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true,
});

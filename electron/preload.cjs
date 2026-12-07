'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('folioDesktop', {
  isDesktop: true,
  platform: process.platform,
});

contextBridge.exposeInMainWorld('electronUpdaterBridge', {
  checkForUpdates: () => ipcRenderer.invoke('foliodesk:check-updates'),
});

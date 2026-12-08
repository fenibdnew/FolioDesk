'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('folioDesktop', {
  isDesktop: true,
  platform: process.platform,
  fetchJobPage: (url) => ipcRenderer.invoke('foliodesk:fetch-job-page', url),
  fetchManifest: (url) => ipcRenderer.invoke('foliodesk:fetch-manifest', url),
});

contextBridge.exposeInMainWorld('electronUpdaterBridge', {
  checkForUpdates: () => ipcRenderer.invoke('foliodesk:check-updates'),
});

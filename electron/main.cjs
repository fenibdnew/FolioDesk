'use strict';

const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    );
  } catch {
    return false;
  }
}

function getAutoUpdater() {
  try {
    const { autoUpdater } = require('electron-updater');
    return autoUpdater || null;
  } catch {
    return null;
  }
}

function runSilentUpdateCheck() {
  if (!app.isPackaged) return;
  try {
    const autoUpdater = getAutoUpdater();
    if (!autoUpdater) return;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  } catch {
    // Silent fallback when offline or updater unavailable
  }
}

function createMainWindow() {
  Menu.setApplicationMenu(null);

  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 840,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#F8FAFC',
    title: 'FolioDesk — Document & Career Suite',
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(indexPath).catch(() => {});

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://') && isSafeExternalUrl(url)) {
      event.preventDefault();
      shell.openExternal(url).catch(() => {});
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('foliodesk:check-updates', async () => {
  const currentVersion = app.getVersion();
  if (!app.isPackaged) {
    return { updateAvailable: false, latestVersion: currentVersion };
  }
  try {
    const autoUpdater = getAutoUpdater();
    if (!autoUpdater) {
      return { updateAvailable: false, latestVersion: currentVersion };
    }
    const result = await autoUpdater.checkForUpdates();
    const latestVersion = result?.updateInfo?.version || currentVersion;
    const releaseNotes =
      typeof result?.updateInfo?.releaseNotes === 'string'
        ? result.updateInfo.releaseNotes
        : undefined;
    return {
      updateAvailable: latestVersion !== currentVersion,
      latestVersion,
      releaseNotes,
    };
  } catch {
    return { updateAvailable: false, latestVersion: currentVersion };
  }
});

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createMainWindow();
    runSilentUpdateCheck();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

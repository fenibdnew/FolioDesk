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

ipcMain.handle('foliodesk:fetch-job-page', async (_event, rawUrl) => {
  try {
    if (typeof rawUrl !== 'string') return { ok: false };
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return { ok: false };
    const host = parsed.hostname.toLowerCase();
    // Block localhost and private IP ranges
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      /^10\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return { ok: false };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(parsed.toString(), {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) FolioDesk/1.0',
          Accept: 'text/html,text/plain;q=0.9',
        },
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false };
      const html = await res.text();
      const plain = html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<(li|p|div|h1|h2|h3|h4|br)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 28000);
      return { ok: plain.length >= 180, text: plain };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ok: false };
  }
});

ipcMain.handle('foliodesk:fetch-manifest', async (_event, rawUrl) => {
  try {
    if (typeof rawUrl !== 'string') return { ok: false };
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return { ok: false };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(parsed.toString(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) return { ok: false };
      const data = await res.json();
      return data && typeof data === 'object' ? { ok: true, data } : { ok: false };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ok: false };
  }
});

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

import type { LiveSyncManifest, LiveSyncStatus } from '../types/document';

export const APP_VERSION = '1.5.0';

// Empty by default so the web studio never triggers a 404 console error on startup.
// Configure a real HTTPS release manifest URL or attach window.electronUpdaterBridge in desktop builds.
export const DEFAULT_MANIFEST_URL = '';

const LEGACY_PLACEHOLDER_URL =
  'https://raw.githubusercontent.com/foliodesk-release/manifest/main/latest.json';

export interface ElectronUpdaterBridge {
  checkForUpdates: () => Promise<{
    updateAvailable: boolean;
    latestVersion: string;
    releaseNotes?: string;
  }>;
  installUpdate?: () => void;
}

declare global {
  interface Window {
    electronUpdaterBridge?: ElectronUpdaterBridge;
  }
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function compareSemver(current: string, latest: string): boolean {
  const c = current.split('.').map((n) => Number(n) || 0);
  const l = latest.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < 3; i++) {
    if ((l[i] ?? 0) > (c[i] ?? 0)) return true;
    if ((l[i] ?? 0) < (c[i] ?? 0)) return false;
  }
  return false;
}

export async function runLiveCloudSync(manifestUrl: string): Promise<LiveSyncStatus> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      state: 'offline',
      lastSyncedAt: null,
      currentVersion: APP_VERSION,
      latestVersion: APP_VERSION,
      updateAvailable: false,
      standardTips: {},
    };
  }

  // Priority 1: Native Electron auto-updater bridge when packaged as Windows .exe
  if (typeof window !== 'undefined' && window.electronUpdaterBridge) {
    try {
      const info = await window.electronUpdaterBridge.checkForUpdates();
      return {
        state: 'synced',
        lastSyncedAt: Date.now(),
        currentVersion: APP_VERSION,
        latestVersion: info.latestVersion || APP_VERSION,
        updateAvailable: Boolean(info.updateAvailable),
        releaseNotes: info.releaseNotes,
        standardTips: {},
      };
    } catch {
      // Fall through cleanly
    }
  }

  // Priority 2: Configured real HTTPS manifest URL (skip empty or legacy placeholder to guarantee zero 404s)
  const targetUrl = manifestUrl?.trim() || DEFAULT_MANIFEST_URL;
  if (targetUrl && targetUrl !== LEGACY_PLACEHOLDER_URL && isSafeHttpsUrl(targetUrl)) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(targetUrl, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as Partial<LiveSyncManifest>;
        const latestVersion =
          typeof data.latestVersion === 'string' && data.latestVersion.trim()
            ? data.latestVersion.trim()
            : APP_VERSION;
        return {
          state: 'synced',
          lastSyncedAt: Date.now(),
          currentVersion: APP_VERSION,
          latestVersion,
          updateAvailable: compareSemver(APP_VERSION, latestVersion),
          releaseNotes: typeof data.releaseNotes === 'string' ? data.releaseNotes : undefined,
          standardTips:
            data.standardTips && typeof data.standardTips === 'object' ? data.standardTips : {},
        };
      }
    } catch {
      // Silently stay synced on built-in standards
    } finally {
      window.clearTimeout(timer);
    }
  }

  return {
    state: 'synced',
    lastSyncedAt: Date.now(),
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    updateAvailable: false,
    standardTips: {},
  };
}

import type {
  ExchangeRatesMap,
  LiveSyncManifest,
  LiveSyncStatus,
  PaperSize,
  TargetStandardId,
} from '../types/document';

export const APP_VERSION = '1.6.0';

export const DEFAULT_LIVE_MANIFEST_URL =
  'https://raw.githubusercontent.com/fenibdnew/FolioDesk/main/live-updates/manifest.json';

const EXCHANGE_RATES_URL = 'https://open.er-api.com/v6/latest/USD';
const PULSE_CACHE_KEY = 'foliodesk_live_pulse_cache_v1';

export const FALLBACK_EXCHANGE_RATES: ExchangeRatesMap = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  BDT: 119.5,
  AED: 3.67,
  INR: 84.2,
  CAD: 1.38,
  AUD: 1.53,
  JPY: 151.0,
  SGD: 1.34,
};

export const BUILTIN_TRENDING_ATS_KEYWORDS: string[] = [
  'Cross-Functional Leadership',
  'Workflow Automation',
  'KPI Governance',
  'Stakeholder Alignment',
  'Process Optimization',
  'Budget Forecasting',
  'Risk Mitigation',
  'SLA Compliance',
];

export interface ElectronUpdaterBridge {
  checkForUpdates: () => Promise<{
    updateAvailable: boolean;
    latestVersion: string;
    releaseNotes?: string;
  }>;
  downloadUpdate?: () => Promise<void>;
  installUpdate?: () => void;
}

declare global {
  interface Window {
    electronUpdaterBridge?: ElectronUpdaterBridge;
    folioDesktop?: {
      isDesktop: boolean;
      platform: string;
      fetchJobPage?: (url: string) => Promise<{ ok: boolean; text?: string }>;
      fetchManifest?: (
        url: string
      ) => Promise<{ ok: boolean; data?: Partial<LiveSyncManifest> }>;
    };
  }
}

interface CachedPulseData {
  lastSyncedAt: number;
  latestVersion: string;
  releaseNotes?: string;
  standardTips: Partial<Record<TargetStandardId, string>>;
  trendingKeywords: string[];
  exchangeRates: ExchangeRatesMap;
  ratesUpdatedAt: number | null;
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

export function loadCachedLivePulse(): LiveSyncStatus {
  const base: LiveSyncStatus = {
    state: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'idle',
    lastSyncedAt: null,
    currentVersion: APP_VERSION,
    latestVersion: APP_VERSION,
    updateAvailable: false,
    standardTips: {},
    trendingKeywords: BUILTIN_TRENDING_ATS_KEYWORDS,
    exchangeRates: { ...FALLBACK_EXCHANGE_RATES },
    ratesUpdatedAt: null,
    ratesSource: 'cached',
  };

  if (typeof window === 'undefined' || !window.localStorage) return base;
  try {
    const raw = window.localStorage.getItem(PULSE_CACHE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<CachedPulseData>;
    return {
      ...base,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
      latestVersion:
        typeof parsed.latestVersion === 'string' && parsed.latestVersion.trim()
          ? parsed.latestVersion.trim()
          : APP_VERSION,
      updateAvailable:
        typeof parsed.latestVersion === 'string'
          ? compareSemver(APP_VERSION, parsed.latestVersion)
          : false,
      releaseNotes: typeof parsed.releaseNotes === 'string' ? parsed.releaseNotes : undefined,
      standardTips:
        parsed.standardTips && typeof parsed.standardTips === 'object' ? parsed.standardTips : {},
      trendingKeywords:
        Array.isArray(parsed.trendingKeywords) && parsed.trendingKeywords.length > 0
          ? parsed.trendingKeywords.filter((k): k is string => typeof k === 'string')
          : BUILTIN_TRENDING_ATS_KEYWORDS,
      exchangeRates:
        parsed.exchangeRates && typeof parsed.exchangeRates === 'object'
          ? { ...FALLBACK_EXCHANGE_RATES, ...parsed.exchangeRates }
          : { ...FALLBACK_EXCHANGE_RATES },
      ratesUpdatedAt: typeof parsed.ratesUpdatedAt === 'number' ? parsed.ratesUpdatedAt : null,
    };
  } catch {
    return base;
  }
}

function saveCachedLivePulse(status: LiveSyncStatus): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload: CachedPulseData = {
      lastSyncedAt: status.lastSyncedAt ?? Date.now(),
      latestVersion: status.latestVersion,
      releaseNotes: status.releaseNotes,
      standardTips: status.standardTips,
      trendingKeywords: status.trendingKeywords ?? BUILTIN_TRENDING_ATS_KEYWORDS,
      exchangeRates: status.exchangeRates ?? FALLBACK_EXCHANGE_RATES,
      ratesUpdatedAt: status.ratesUpdatedAt ?? null,
    };
    window.localStorage.setItem(PULSE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-browsing or quota storage errors cleanly
  }
}

async function fetchLiveExchangeRates(): Promise<{
  rates: ExchangeRatesMap;
  live: boolean;
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(EXCHANGE_RATES_URL, {
      method: 'GET',
      signal: controller.signal,
    });
    if (res.ok) {
      const data = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
      };
      if (data?.rates && typeof data.rates === 'object' && typeof data.rates.EUR === 'number') {
        const picked: ExchangeRatesMap = { ...FALLBACK_EXCHANGE_RATES };
        for (const code of Object.keys(FALLBACK_EXCHANGE_RATES)) {
          const val = data.rates[code];
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            picked[code] = val;
          }
        }
        return { rates: picked, live: true };
      }
    }
  } catch {
    // Silent fallback to cached/built-in rates
  } finally {
    window.clearTimeout(timer);
  }
  return { rates: { ...FALLBACK_EXCHANGE_RATES }, live: false };
}

const MANIFEST_BACKOFF_KEY = 'foliodesk_manifest_backoff_v1';

function isManifestBackedOff(url: string): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const raw = window.localStorage.getItem(MANIFEST_BACKOFF_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { url?: string; until?: number };
    return parsed.url === url && typeof parsed.until === 'number' && Date.now() < parsed.until;
  } catch {
    return false;
  }
}

function recordManifestBackoff(url: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      MANIFEST_BACKOFF_KEY,
      JSON.stringify({ url, until: Date.now() + 24 * 60 * 60 * 1000 })
    );
  } catch {
    // Ignore storage errors
  }
}

async function fetchRemoteManifest(manifestUrl: string): Promise<Partial<LiveSyncManifest> | null> {
  const url = manifestUrl.trim();
  if (!url || !isSafeHttpsUrl(url)) return null;

  // Priority A: In Electron desktop builds, fetch via Node main process so unpublished 404s never pollute DevTools
  if (typeof window !== 'undefined' && window.folioDesktop?.fetchManifest) {
    try {
      const res = await window.folioDesktop.fetchManifest(url);
      if (res?.ok && res.data && typeof res.data === 'object') {
        return res.data;
      }
    } catch {
      return null;
    }
    return null;
  }

  // Priority B: In browser preview, skip fetching the unpublished default GitHub raw manifest to keep console strictly free of 404 logs
  if (url === DEFAULT_LIVE_MANIFEST_URL || isManifestBackedOff(url)) {
    return null;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      recordManifestBackoff(url);
      return null;
    }
    const data = (await res.json()) as Partial<LiveSyncManifest>;
    return data && typeof data === 'object' ? data : null;
  } catch {
    recordManifestBackoff(url);
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Runs Real-Time Digital Live Sync:
 * 1. Checks native Electron auto-updater bridge when packaged as a Windows .exe
 * 2. Syncs live global exchange rates from open.er-api.com with cached fallback
 * 3. Fetches configurable GitHub raw manifest when explicitly configured or refreshed
 */
export async function runLivePulseSync(
  manifestUrl: string,
  options?: { includeRemoteManifest?: boolean }
): Promise<LiveSyncStatus> {
  const cached = loadCachedLivePulse();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ...cached,
      state: 'offline',
    };
  }

  let latestVersion = cached.latestVersion || APP_VERSION;
  let updateAvailable = compareSemver(APP_VERSION, latestVersion);
  let releaseNotes = cached.releaseNotes;
  let standardTips: Partial<Record<TargetStandardId, string>> = { ...cached.standardTips };
  let trendingKeywords = cached.trendingKeywords ?? BUILTIN_TRENDING_ATS_KEYWORDS;

  // Priority 1: Native electron-updater bridge in Windows .exe builds
  if (typeof window !== 'undefined' && window.electronUpdaterBridge) {
    try {
      const info = await window.electronUpdaterBridge.checkForUpdates();
      if (info.latestVersion) {
        latestVersion = info.latestVersion;
        updateAvailable = Boolean(info.updateAvailable);
        releaseNotes = info.releaseNotes;
      }
    } catch {
      // Continue silently
    }
  }

  // Priority 2: Live global currency rates (always keyless & CORS-enabled)
  const ratesResult = await fetchLiveExchangeRates();
  const nextRates = ratesResult.live
    ? ratesResult.rates
    : cached.exchangeRates ?? { ...FALLBACK_EXCHANGE_RATES };

  // Priority 3: Optional remote live manifest (only fetched when explicitly triggered or non-default custom URL so default startup never triggers console 404s)
  const trimmedUrl = manifestUrl.trim();
  const shouldFetchManifest =
    Boolean(trimmedUrl) &&
    (options?.includeRemoteManifest === true || trimmedUrl !== DEFAULT_LIVE_MANIFEST_URL);

  if (shouldFetchManifest) {
    const manifest = await fetchRemoteManifest(trimmedUrl);
    if (manifest) {
      if (typeof manifest.latestVersion === 'string' && manifest.latestVersion.trim()) {
        latestVersion = manifest.latestVersion.trim();
        updateAvailable = compareSemver(APP_VERSION, latestVersion);
      }
      if (typeof manifest.releaseNotes === 'string') {
        releaseNotes = manifest.releaseNotes;
      }
      if (manifest.standardTips && typeof manifest.standardTips === 'object') {
        standardTips = { ...standardTips, ...manifest.standardTips };
      }
      if (Array.isArray(manifest.trendingKeywords) && manifest.trendingKeywords.length > 0) {
        trendingKeywords = manifest.trendingKeywords.filter(
          (k): k is string => typeof k === 'string' && k.trim().length > 0
        );
      }
    }
  }

  const now = Date.now();
  const nextStatus: LiveSyncStatus = {
    state: 'synced',
    lastSyncedAt: now,
    currentVersion: APP_VERSION,
    latestVersion,
    updateAvailable,
    releaseNotes,
    standardTips,
    trendingKeywords,
    exchangeRates: nextRates,
    ratesUpdatedAt: ratesResult.live ? now : cached.ratesUpdatedAt ?? now,
    ratesSource: ratesResult.live ? 'live' : 'cached',
  };

  saveCachedLivePulse(nextStatus);
  return nextStatus;
}

export function extractCurrencyCode(currencyLabel: string): string {
  const code = (currencyLabel || 'USD $').trim().split(/\s+/)[0].toUpperCase();
  return code || 'USD';
}

export function convertCurrencyAmount(
  amount: number,
  fromCurrencyLabel: string,
  toCurrencyLabel: string,
  rates: ExchangeRatesMap
): number {
  const fromCode = extractCurrencyCode(fromCurrencyLabel);
  const toCode = extractCurrencyCode(toCurrencyLabel);
  if (fromCode === toCode) return amount;
  const fromRate = rates[fromCode] ?? FALLBACK_EXCHANGE_RATES[fromCode] ?? 1;
  const toRate = rates[toCode] ?? FALLBACK_EXCHANGE_RATES[toCode] ?? 1;
  const usdValue = amount / fromRate;
  return Number((usdValue * toRate).toFixed(2));
}

export interface RegionalFiscalDefaults {
  locale: string;
  paperSize: PaperSize;
  currency: string;
}

export function getRegionalFiscalDefaults(
  languageCode: string,
  standardId?: TargetStandardId
): RegionalFiscalDefaults {
  if (languageCode === 'bn') {
    return { locale: 'bn-BD', paperSize: 'a4', currency: 'BDT ৳' };
  }
  if (languageCode === 'ar') {
    return { locale: 'ar-SA', paperSize: 'a4', currency: 'AED د.إ' };
  }
  if (languageCode === 'de' || languageCode === 'fr' || languageCode === 'es') {
    return { locale: `${languageCode}-${languageCode.toUpperCase()}`, paperSize: 'a4', currency: 'EUR €' };
  }
  if (languageCode === 'hi') {
    return { locale: 'en-IN', paperSize: 'a4', currency: 'INR ₹' };
  }
  if (standardId === 'europe-uk') {
    return { locale: 'en-GB', paperSize: 'a4', currency: 'GBP £' };
  }
  if (standardId === 'mea-asia') {
    return { locale: 'en-AE', paperSize: 'a4', currency: 'AED د.إ' };
  }
  return { locale: 'en-US', paperSize: 'a4', currency: 'USD $' };
}

export function formatRelativeSyncTime(timestamp: number | null): string {
  if (!timestamp) return 'Ready';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return 'Updated just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Updated ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `Updated ${diffHr}h ago`;
}

import type { AppSettings, MasterProfile, SavedDraft } from '../types/document';
import { DEFAULT_LIVE_MANIFEST_URL } from '../services/livePulse';

const DB_NAME = 'foliodesk_vault_v2';
const DB_VERSION = 1;

export const DEFAULT_PROFILE: MasterProfile = {
  id: 'master',
  fullName: 'Alex Mercer',
  professionalTitle: 'Senior Operations & Systems Manager',
  phone: '+1 (555) 014-8920',
  email: 'alex.mercer@apex-demo.example',
  address: '100 Market Street, Demo City',
  linkedin: 'linkedin.com/in/alex-mercer-demo',
  portfolio: 'alexmercer-demo.example',
  nationality: 'International (Demo)',
  visaStatus: 'Eligible for Work Authorization',
  languages: 'English (Native / C2), Spanish (Professional / B2)',
  referees:
    'Jordan Taylor — VP of Operations, Apex Demo Corporation (j.taylor@apex-demo.example)\nMorgan Lee — Director of Finance, Veridian Demo Group (m.lee@veridian-demo.example)',
  photoDataUrl: '',
  summary:
    'Operations and business systems manager with 8+ years of experience improving enterprise workflows, vendor governance, and multi-region project delivery. Proven record of reducing fulfillment cycle times by 34% while maintaining 99.4% SLA compliance.',
  skills:
    'Operations Strategy, ERP Implementation, Stakeholder Management, Budgeting & Cost Control, Process Automation, Agile Delivery, Vendor Negotiation, KPI Analytics, Excel & SQL, Technical Documentation',
  experience: [
    {
      id: 'exp-1',
      role: 'Senior Operations Manager',
      company: 'Apex Demo Corporation',
      location: 'Metro City (Demo)',
      period: '2022 – Present',
      highlights:
        'Directed a 28-member operations and client delivery division serving 45 enterprise accounts.\nReduced fulfillment turnaround times by 34% through standardized SOPs and automated reporting.\nNegotiated annual vendor contracts generating $185,000 in verified cost savings.',
    },
    {
      id: 'exp-2',
      role: 'Operations & Project Coordinator',
      company: 'Veridian Demo Group',
      location: 'Harbor District (Demo)',
      period: '2018 – 2022',
      highlights:
        'Managed 16 B2B implementation rollouts on schedule with 98% client retention.\nBuilt executive KPI dashboards tracking margin, utilization, and SLA adherence.\nTrained 40+ team members on compliance documentation and quality audit procedures.',
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'Master of Business Administration (MBA) — Operations & Finance',
      institution: 'Northbridge School of Business (Demo University)',
      period: '2016 – 2018',
      details: 'GPA 3.80 / 4.00 · Focus on Supply Chain Analytics & Corporate Strategy',
    },
    {
      id: 'edu-2',
      degree: 'B.Sc. in Industrial & Systems Engineering',
      institution: 'Westfield Institute of Technology (Demo University)',
      period: '2012 – 2016',
      details: 'Graduated with Honors · Operations Research & Systems Modeling',
    },
  ],
  companyName: 'Apex Demo Corporation',
  companyTagline: 'Enterprise Operations, Digital Workflows & Advisory (Demo)',
  companyAddress: '100 Market Street, Demo City',
  companyEmail: 'contact@apex-demo.example',
  companyPhone: '+1 (555) 019-4400',
  companyWebsite: 'www.apex-demo.example',
  logoDataUrl: '',
  signatureDataUrl: '',
  signerName: 'Alex Mercer',
  signerTitle: 'Director of Operations',
  updatedAt: Date.now(),
};

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app-settings',
  languageCode: 'en',
  customLanguageName: '',
  voiceLocale: 'en-US',
  theme: 'light',
  paperSize: 'a4',
  defaultStandard: 'enterprise-mnc',
  defaultStyle: 'modern',
  defaultCurrency: 'USD $',
  autoSave: true,
  autoLiveSync: true,
  manifestUrl: DEFAULT_LIVE_MANIFEST_URL,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('profile')) {
        db.createObjectStore('profile', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('drafts')) {
        const draftStore = db.createObjectStore('drafts', { keyPath: 'id' });
        draftStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function withStore<T>(
  storeName: 'profile' | 'drafts' | 'settings',
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = executor(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB error in ${storeName}`));
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function getMasterProfile(): Promise<MasterProfile> {
  try {
    const existing = await withStore<Partial<MasterProfile> | undefined>(
      'profile',
      'readonly',
      (s) => s.get('master')
    );
    if (existing) return { ...DEFAULT_PROFILE, ...existing, id: 'master' };
    await saveMasterProfile(DEFAULT_PROFILE);
    return DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export async function saveMasterProfile(profile: MasterProfile): Promise<void> {
  const next: MasterProfile = { ...DEFAULT_PROFILE, ...profile, id: 'master', updatedAt: Date.now() };
  await withStore('profile', 'readwrite', (s) => s.put(next));
}

export async function getAppSettings(): Promise<AppSettings> {
  try {
    const existing = await withStore<Partial<AppSettings> | undefined>(
      'settings',
      'readonly',
      (s) => s.get('app-settings')
    );
    if (existing) {
      const merged: AppSettings = { ...DEFAULT_SETTINGS, ...existing, id: 'app-settings' };
      if (
        !merged.manifestUrl ||
        merged.manifestUrl ===
          'https://raw.githubusercontent.com/foliodesk-release/manifest/main/latest.json'
      ) {
        merged.manifestUrl = DEFAULT_LIVE_MANIFEST_URL;
      }
      return merged;
    }
    await saveAppSettings(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  try {
    const next: AppSettings = { ...DEFAULT_SETTINGS, ...settings, id: 'app-settings' };
    await withStore('settings', 'readwrite', (s) => s.put(next));
  } catch {
    // Graceful silent fallback when storage quota or private mode blocks writes
  }
}

export async function listDrafts(): Promise<SavedDraft[]> {
  try {
    const all = await withStore<SavedDraft[]>('drafts', 'readonly', (s) => s.getAll());
    return (all ?? []).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function saveDraft(draft: SavedDraft): Promise<void> {
  await withStore('drafts', 'readwrite', (s) => s.put(draft));
}

export async function deleteDraft(id: string): Promise<void> {
  await withStore('drafts', 'readwrite', (s) => s.delete(id));
}

export interface VaultBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  profile: MasterProfile;
  settings: AppSettings;
  drafts: SavedDraft[];
}

export async function exportFullVaultBackup(): Promise<VaultBackupPayload> {
  const [profile, settings, drafts] = await Promise.all([
    getMasterProfile(),
    getAppSettings(),
    listDrafts(),
  ]);
  return {
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    profile,
    settings,
    drafts,
  };
}

export async function importFullVaultBackup(payload: VaultBackupPayload): Promise<{
  draftCount: number;
}> {
  if (!payload || typeof payload !== 'object' || !payload.profile) {
    throw new Error('Invalid FolioDesk backup file format.');
  }
  await saveMasterProfile({ ...DEFAULT_PROFILE, ...payload.profile, id: 'master' });
  if (payload.settings) {
    await saveAppSettings({ ...DEFAULT_SETTINGS, ...payload.settings, id: 'app-settings' });
  }
  const drafts = Array.isArray(payload.drafts) ? payload.drafts : [];
  for (const draft of drafts) {
    if (draft && typeof draft.id === 'string' && draft.content) {
      await saveDraft(draft);
    }
  }
  return { draftCount: drafts.length };
}

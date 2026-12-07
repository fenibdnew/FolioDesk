import React from 'react';
import {
  CheckCircle2,
  CloudOff,
  FileText,
  Globe2,
  Keyboard,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { LiveSyncStatus } from '../types/document';
import { APP_VERSION, formatRelativeSyncTime } from '../services/livePulse';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  isOnline: boolean;
  liveSync: LiveSyncStatus;
  onCheckUpdates: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  onClose,
  isOnline,
  liveSync,
  onCheckUpdates,
}) => {
  if (!open) return null;

  const syncedRelative = formatRelativeSyncTime(liveSync.lastSyncedAt);
  const ratesLive = liveSync.ratesSource === 'live';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center shrink-0">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                FolioDesk Studio
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                Version {APP_VERSION} · Desktop Document &amp; Career Suite
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Crafted by ARIFUZZAMAN · Free Global Edition
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              Built for executives, candidates, HR teams, and consultants worldwide. Draft ATS-safe
              resumes, corporate letters, commercial proposals, and official protocol documents with
              local-first privacy and global hiring standards.
            </p>
          </div>

          {/* Live Sync & Update Status */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                {isOnline ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                )}
                <span>
                  {!isOnline
                    ? 'Offline Mode · Cached Standards'
                    : liveSync.state === 'syncing'
                    ? 'Syncing live standards & exchange rates...'
                    : liveSync.updateAvailable
                    ? `Update v${liveSync.latestVersion} available`
                    : `Live Sync · ${syncedRelative}`}
                </span>
              </div>
              <button
                type="button"
                onClick={onCheckUpdates}
                disabled={!isOnline || liveSync.state === 'syncing'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 ${liveSync.state === 'syncing' ? 'animate-spin' : ''}`}
                />
                Refresh Sync
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Build v{liveSync.currentVersion} · FX Rates:{' '}
              {ratesLive ? 'Live Global Rates' : 'Local Cached Rates'} · Desktop Updater Ready
            </p>

            {liveSync.updateAvailable && liveSync.releaseNotes && (
              <div className="text-[11px] text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 rounded-lg p-2.5 border border-slate-200 dark:border-slate-700">
                <span className="font-semibold">Release notes:</span> {liveSync.releaseNotes}
              </div>
            )}
          </div>

          {/* Core Capabilities Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <ShieldCheck className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                Zero-Risk Local Privacy
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Master Profile Vault, signatures, verification hashes, and draft history remain
                strictly local in IndexedDB.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Globe2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                Global Standards
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Supports A4 &amp; US Letter, 12+ world languages with RTL layout, live FX rates, and
                6 international protocols.
              </p>
            </div>
          </div>

          {/* Privacy, License & Legal Notice */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            100% Local Data Privacy · MIT Open-Source License · Built by ARIFUZZAMAN. Generated
            documents are provided as drafting assistance; users should verify details prior to
            official submission.
          </div>

          {/* Shortcuts */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Keyboard className="w-3.5 h-3.5 text-slate-500" />
              Command Palette
            </span>
            <kbd className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[10px]">
              Ctrl + K
            </kbd>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Crafted by ARIFUZZAMAN · Free Global Edition
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

import { useEffect, useState } from 'react';
import { Globe2, Loader2, Minus, Plus, RefreshCw } from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { formatLanguageOptionLabel, WORLD_LANGUAGES } from '../lib/languages';
import { formatRelativeSyncTime } from '../services/livePulse';
import type { LiveSyncStatus, PaperSize } from '../types/document';

interface BottomStatusBarProps {
  isOnline: boolean;
  liveSync: LiveSyncStatus;
  onRefreshLiveSync: () => void;
  activeStatusLabel: string | null;
  saveStatusText: string;
  languageCode: string;
  customLanguageName: string;
  onChangeLanguage: (code: string) => void;
  onChangeCustomLanguageName: (name: string) => void;
  paperSize: PaperSize;
  onChangePaperSize: (size: PaperSize) => void;
  wordCount: number;
  charCount: number;
  zoom: number;
  onChangeZoom: (nextZoom: number) => void;
  onFitZoom: () => void;
  onOpenAbout: () => void;
  showDocumentMetrics: boolean;
}

export function BottomStatusBar({
  isOnline,
  liveSync,
  onRefreshLiveSync,
  activeStatusLabel,
  saveStatusText,
  languageCode,
  customLanguageName,
  onChangeLanguage,
  onChangeCustomLanguageName,
  paperSize,
  onChangePaperSize,
  wordCount,
  charCount,
  zoom,
  onChangeZoom,
  onFitZoom,
  onOpenAbout,
  showDocumentMetrics,
}: BottomStatusBarProps) {
  const t = getCopy(languageCode);
  const zoomPct = Math.round(zoom * 100);
  const [, setTimeTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTimeTick((n) => n + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  const syncTimeLabel = formatRelativeSyncTime(liveSync.lastSyncedAt);

  return (
    <footer className="no-print h-7 px-3 bg-[#F8FAFC] dark:bg-slate-950 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums select-none shrink-0 z-30">
      {/* Left: Interactive Live Sync Indicator + Global Language Picker + Subtle Credit */}
      <div className="flex items-center gap-2.5 min-w-0">
        {activeStatusLabel ? (
          <div className="inline-flex items-center gap-1.5 shrink-0">
            <Loader2 className="w-3 h-3 animate-spin text-slate-700 dark:text-slate-300" />
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {activeStatusLabel}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRefreshLiveSync}
            disabled={!isOnline || liveSync.state === 'syncing'}
            title={
              isOnline
                ? `Live Sync · ${syncTimeLabel} — Click to refresh standards & global exchange rates`
                : 'Offline mode · Using local cached standards'
            }
            className="group inline-flex items-center gap-1.5 shrink-0 px-1 -mx-1 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800/80 disabled:opacity-75 transition-colors"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isOnline
                  ? liveSync.state === 'syncing'
                    ? 'bg-sky-500'
                    : 'bg-emerald-600'
                  : 'bg-amber-500'
              }`}
            />
            <span className="font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              {!isOnline
                ? 'Offline · Local Cache'
                : liveSync.state === 'syncing'
                ? t.status.syncing
                : 'Live Sync Active'}
            </span>
            {isOnline && (
              <RefreshCw
                className={`w-2.5 h-2.5 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors ${
                  liveSync.state === 'syncing' ? 'animate-spin opacity-100' : 'opacity-65'
                }`}
              />
            )}
          </button>
        )}

        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
          |
        </span>

        {/* Global Language Picker */}
        <div className="inline-flex items-center gap-1 shrink-0">
          <Globe2 className="w-3 h-3 text-slate-400 shrink-0" />
          <select
            value={languageCode}
            onChange={(e) => onChangeLanguage(e.target.value)}
            aria-label="Global Language"
            className="bg-transparent text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white focus:outline-none cursor-pointer max-w-[165px]"
          >
            {WORLD_LANGUAGES.map((lang) => (
              <option
                key={lang.code}
                value={lang.code}
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {formatLanguageOptionLabel(lang)}
              </option>
            ))}
          </select>

          {languageCode === 'custom' && (
            <input
              type="text"
              value={customLanguageName}
              onChange={(e) => onChangeCustomLanguageName(e.target.value)}
              placeholder="Language..."
              aria-label="Custom Language Name"
              className="w-24 px-1.5 py-0.5 text-[10.5px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:border-slate-900"
            />
          )}
        </div>

        <span
          aria-hidden="true"
          className="hidden xl:inline text-slate-300 dark:text-slate-700"
        >
          ·
        </span>

        <span className="hidden xl:inline text-slate-500 dark:text-slate-400 truncate">
          {saveStatusText}
        </span>

        <span
          aria-hidden="true"
          className="hidden 2xl:inline text-slate-300 dark:text-slate-700"
        >
          ·
        </span>

        <button
          type="button"
          onClick={onOpenAbout}
          className="hidden 2xl:inline text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
          title="About FolioDesk"
        >
          {t.footerCredit}
        </button>
      </div>

      {/* Right: Paper Size Switcher + Word & Char Count + Smooth Zoom Slider (60%–140%) */}
      {showDocumentMetrics && (
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Paper Size Switcher */}
          <div
            className="inline-flex items-center gap-0.5"
            role="group"
            aria-label="Paper Size"
          >
            <button
              type="button"
              onClick={() => onChangePaperSize('a4')}
              className={`px-1.5 py-0.5 rounded text-[10.5px] font-medium transition-colors ${
                paperSize === 'a4'
                  ? 'bg-slate-200/90 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              A4
            </button>
            <button
              type="button"
              onClick={() => onChangePaperSize('letter')}
              className={`px-1.5 py-0.5 rounded text-[10.5px] font-medium transition-colors ${
                paperSize === 'letter'
                  ? 'bg-slate-200/90 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              US Letter
            </button>
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            |
          </span>

          {/* Word & Character Count */}
          <div className="font-mono text-[10.5px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
            {wordCount.toLocaleString()} words · {charCount.toLocaleString()} chars
          </div>

          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
            |
          </span>

          {/* Interactive Zoom Slider (60% to 140%) with -, +, and Fit */}
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeZoom(Math.max(0.6, Number((zoom - 0.1).toFixed(2))))}
              title="Zoom out"
              aria-label="Zoom out"
              className="p-0.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Minus className="w-3 h-3" />
            </button>

            <input
              type="range"
              min={60}
              max={140}
              step={2}
              value={zoomPct}
              onChange={(e) => onChangeZoom(Number(e.target.value) / 100)}
              aria-label="Document Zoom"
              className="w-20 h-1 accent-[#0F172A] dark:accent-slate-200 cursor-pointer"
            />

            <button
              type="button"
              onClick={() => onChangeZoom(Math.min(1.4, Number((zoom + 0.1).toFixed(2))))}
              title="Zoom in"
              aria-label="Zoom in"
              className="p-0.5 rounded hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Plus className="w-3 h-3" />
            </button>

            <span className="font-mono text-[10.5px] w-8 text-right text-slate-700 dark:text-slate-300">
              {zoomPct}%
            </span>

            <button
              type="button"
              onClick={onFitZoom}
              title="Fit page width to stage"
              className="px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-800 rounded transition-colors"
            >
              Fit
            </button>
          </div>
        </div>
      )}
    </footer>
  );
}

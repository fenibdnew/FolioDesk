import { useState } from 'react';
import { Check, Download, Globe2, Moon, Sun, Upload, X } from 'lucide-react';
import { exportFullVaultBackup, importFullVaultBackup } from '../lib/db';
import { getCopy } from '../lib/i18n';
import { formatLanguageOptionLabel, getLanguageOption, WORLD_LANGUAGES } from '../lib/languages';
import { TARGET_STANDARDS } from '../lib/standards';
import type {
  AppSettings,
  PaperSize,
  PaperTemplateStyle,
  TargetStandardId,
} from '../types/document';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onVaultRestored: () => Promise<void>;
  onClose: () => void;
}

const CURRENCIES = ['USD $', 'EUR €', 'GBP £', 'BDT ৳', 'AED د.إ', 'INR ₹', 'CAD $', 'AUD $'];

export function SettingsModal({
  open,
  settings,
  onUpdateSettings,
  onVaultRestored,
  onClose,
}: SettingsModalProps) {
  const t = getCopy(settings.languageCode);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  if (!open) return null;

  const patch = (partial: Partial<AppSettings>) => {
    onUpdateSettings({ ...settings, ...partial });
  };

  const handleLanguageChange = (code: string) => {
    const opt = getLanguageOption(code, settings.customLanguageName);
    patch({
      languageCode: code,
      voiceLocale: opt.voiceLocale,
    });
  };

  const handleExportBackup = async () => {
    try {
      const payload = await exportFullVaultBackup();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `foliodesk-vault-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupNotice('Local vault backup exported.');
    } catch {
      setBackupNotice('Could not export local vault backup.');
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      const { draftCount } = await importFullVaultBackup(parsed);
      await onVaultRestored();
      setBackupNotice(`Restored profile, preferences, and ${draftCount} draft(s).`);
    } catch {
      setBackupNotice('Could not read backup file. Please choose a valid FolioDesk JSON file.');
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Workspace Preferences"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-[15px] font-bold text-slate-900 dark:text-slate-100">
            {t.settings.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
            aria-label="Close preferences"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[76vh] overflow-y-auto">
          {/* Theme */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t.settings.appearance}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => patch({ theme: 'light' })}
                className={`p-3 text-left rounded-lg border transition-colors flex items-center justify-between ${
                  settings.theme === 'light'
                    ? 'border-slate-900 dark:border-slate-200 bg-slate-100/80 dark:bg-slate-800 text-slate-950 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span>{t.settings.lightTheme}</span>
                </span>
                {settings.theme === 'light' && (
                  <Check className="w-4 h-4 text-slate-900 dark:text-slate-100" />
                )}
              </button>

              <button
                type="button"
                onClick={() => patch({ theme: 'dark' })}
                className={`p-3 text-left rounded-lg border transition-colors flex items-center justify-between ${
                  settings.theme === 'dark'
                    ? 'border-slate-900 dark:border-slate-200 bg-slate-100/80 dark:bg-slate-800 text-slate-950 dark:text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold">
                  <Moon className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                  <span>{t.settings.darkTheme}</span>
                </span>
                {settings.theme === 'dark' && (
                  <Check className="w-4 h-4 text-slate-900 dark:text-slate-100" />
                )}
              </button>
            </div>
          </div>

          {/* Paper Size & Target Standard */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.settings.paperSize}
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'a4', label: 'A4 (Intl)', sub: '210 × 297 mm' },
                  { id: 'letter', label: 'US Letter', sub: '8.5 × 11 in' },
                ] as { id: PaperSize; label: string; sub: string }[]).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => patch({ paperSize: p.id })}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors ${
                      settings.paperSize === p.id
                        ? 'border-slate-900 dark:border-slate-200 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{p.label}</div>
                    <div
                      className={`text-[10px] mt-0.5 tabular-nums ${
                        settings.paperSize === p.id
                          ? 'text-slate-300 dark:text-slate-600'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {p.sub}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.settings.defaultStandard}
              </label>
              <select
                value={settings.defaultStandard}
                onChange={(e) => patch({ defaultStandard: e.target.value as TargetStandardId })}
                className="w-full px-3 py-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              >
                {TARGET_STANDARDS.map((std) => (
                  <option key={std.id} value={std.id}>
                    {std.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Global Language & Region */}
          <div className="space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Globe2 className="w-3.5 h-3.5 text-slate-500" />
              <span>{t.settings.language}</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={settings.languageCode}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              >
                {WORLD_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {formatLanguageOptionLabel(lang)}
                  </option>
                ))}
              </select>

              <select
                value={settings.defaultCurrency}
                onChange={(e) => patch({ defaultCurrency: e.target.value })}
                aria-label="Default Currency"
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    Currency: {c}
                  </option>
                ))}
              </select>
            </div>

            {settings.languageCode === 'custom' && (
              <input
                type="text"
                value={settings.customLanguageName}
                onChange={(e) => patch({ customLanguageName: e.target.value })}
                placeholder={t.settings.customLangPlaceholder}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
              />
            )}
          </div>

          {/* Layout Style */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Default Document Style
            </label>
            <select
              value={settings.defaultStyle}
              onChange={(e) => patch({ defaultStyle: e.target.value as PaperTemplateStyle })}
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
            >
              <option value="modern">Modern Executive</option>
              <option value="classic">Classic Corporate</option>
              <option value="minimal">Minimal ATS</option>
              <option value="europass">Europass</option>
            </select>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 pt-1">
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoSave}
                onChange={(e) => patch({ autoSave: e.target.checked })}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-700"
              />
              <span>{t.settings.autoSave}</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoLiveSync}
                onChange={(e) => patch({ autoLiveSync: e.target.checked })}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-700"
              />
              <span>{t.settings.autoLiveSync}</span>
            </label>
          </div>

          {/* Local IndexedDB Backup / Restore */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {t.settings.backupSection}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.settings.exportBackup}</span>
              </button>

              <label className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.settings.importBackup}</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </label>
            </div>
            {backupNotice && (
              <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                {backupNotice}
              </p>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {t.footerCredit}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-lg transition-colors"
          >
            {t.settings.close}
          </button>
        </div>
      </div>
    </div>
  );
}

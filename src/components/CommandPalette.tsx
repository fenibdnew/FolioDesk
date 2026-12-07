import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileDown,
  FileText,
  FolderClock,
  Info,
  Mail,
  Moon,
  Printer,
  RectangleVertical,
  ScanSearch,
  Search,
  Settings,
  SpellCheck2,
  Sun,
  UserSquare2,
} from 'lucide-react';
import { TEMPLATES } from '../lib/templates';
import { getCopy } from '../lib/i18n';
import type { PaperSize, WorkspaceTheme } from '../types/document';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  icon: typeof FileText;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  languageCode: string;
  theme: WorkspaceTheme;
  paperSize: PaperSize;
  onClose: () => void;
  onSelectTemplate: (templateId: string) => void;
  onOpenProfile: () => void;
  onOpenDrafts: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onToggleTheme: () => void;
  onTogglePaperSize: () => void;
  onToggleXray: () => void;
  onRunGrammar: () => void;
  onPrintPdf: () => void;
  onExportWord: () => void;
  onOpenEmailModal: () => void;
}

export function CommandPalette({
  open,
  languageCode,
  theme,
  paperSize,
  onClose,
  onSelectTemplate,
  onOpenProfile,
  onOpenDrafts,
  onOpenSettings,
  onOpenAbout,
  onToggleTheme,
  onTogglePaperSize,
  onToggleXray,
  onRunGrammar,
  onPrintPdf,
  onExportWord,
  onOpenEmailModal,
}: CommandPaletteProps) {
  const t = getCopy(languageCode);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const items: CommandItem[] = useMemo(() => {
    const actions: CommandItem[] = [
      {
        id: 'act-profile',
        group: 'Workspace',
        label: t.nav.masterProfile,
        sublabel: 'Edit personal info, letterhead, headshot, and signature',
        icon: UserSquare2,
        onSelect: onOpenProfile,
      },
      {
        id: 'act-drafts',
        group: 'Workspace',
        label: t.nav.savedDrafts,
        sublabel: 'Browse drafts and restore version history',
        icon: FolderClock,
        onSelect: onOpenDrafts,
      },
      {
        id: 'act-xray',
        group: 'Document Tools',
        label: 'Toggle ATS X-Ray Overlay',
        sublabel: 'Highlight weak phrases vs strong impact verbs on the page',
        icon: ScanSearch,
        onSelect: onToggleXray,
      },
      {
        id: 'act-grammar',
        group: 'Document Tools',
        label: t.enhance.runGrammar,
        sublabel: 'Scan active document for grammar & spelling fixes',
        icon: SpellCheck2,
        onSelect: onRunGrammar,
      },
      {
        id: 'act-pdf',
        group: 'Export',
        label: 'Print / Export Vector ATS PDF',
        sublabel: `Text-selectable ${paperSize === 'letter' ? 'US Letter' : 'A4'} print output`,
        icon: Printer,
        onSelect: onPrintPdf,
      },
      {
        id: 'act-word',
        group: 'Export',
        label: 'Download Editable Microsoft Word (.doc)',
        icon: FileDown,
        onSelect: onExportWord,
      },
      {
        id: 'act-email',
        group: 'Export',
        label: 'Copy Clean Email with Subject Suggestions',
        icon: Mail,
        onSelect: onOpenEmailModal,
      },
      {
        id: 'act-paper',
        group: 'Preferences',
        label:
          paperSize === 'a4'
            ? 'Switch Paper Size to US Letter (8.5 × 11 in)'
            : 'Switch Paper Size to A4 International (210 × 297 mm)',
        icon: RectangleVertical,
        onSelect: onTogglePaperSize,
      },
      {
        id: 'act-theme',
        group: 'Preferences',
        label: theme === 'dark' ? 'Switch to Clean Light Theme' : 'Switch to Soft Slate Dark Theme',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: onToggleTheme,
      },
      {
        id: 'act-settings',
        group: 'Preferences',
        label: t.settings.title,
        icon: Settings,
        onSelect: onOpenSettings,
      },
      {
        id: 'act-about',
        group: 'Application',
        label: t.nav.about,
        sublabel: 'Version info, live sync status, and credits',
        icon: Info,
        onSelect: onOpenAbout,
      },
    ];

    const templateItems: CommandItem[] = TEMPLATES.map((tpl) => ({
      id: `tpl-${tpl.id}`,
      group: t.categories[tpl.category],
      label: languageCode === 'bn' ? tpl.nameBn : tpl.nameEn,
      sublabel: languageCode === 'bn' ? tpl.shortDescBn : tpl.shortDescEn,
      icon: FileText,
      onSelect: () => onSelectTemplate(tpl.id),
    }));

    return [...actions, ...templateItems];
  }, [
    languageCode,
    onExportWord,
    onOpenAbout,
    onOpenDrafts,
    onOpenEmailModal,
    onOpenProfile,
    onOpenSettings,
    onPrintPdf,
    onRunGrammar,
    onSelectTemplate,
    onTogglePaperSize,
    onToggleTheme,
    onToggleXray,
    paperSize,
    t,
    theme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.sublabel?.toLowerCase().includes(q) ?? false)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      filtered[selectedIndex].onSelect();
      onClose();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="px-4 h-12 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to any document template or workspace action..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="text-[11px] font-mono text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No matching templates or commands.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                  className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-slate-200 dark:text-slate-700' : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium truncate">{item.label}</div>
                      {item.sublabel && (
                        <div
                          className={`text-[11px] truncate ${
                            active
                              ? 'text-slate-300 dark:text-slate-600'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {item.sublabel}
                        </div>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] whitespace-nowrap shrink-0 ${
                      active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'
                    }`}
                  >
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Use ↑↓ arrows to navigate · Enter to select</span>
          <span className="font-mono tabular-nums">{filtered.length} items</span>
        </div>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  FileCheck2,
  FolderClock,
  Info,
  Landmark,
  Moon,
  Search,
  Settings,
  Sun,
  UserSquare2,
} from 'lucide-react';
import { TEMPLATES } from '../lib/templates';
import { getCopy } from '../lib/i18n';
import type { DocumentCategory, WorkspaceTheme } from '../types/document';

export type WorkspaceSection = 'studio' | 'profile' | 'drafts';

interface SidebarRailProps {
  open: boolean;
  languageCode: string;
  theme: WorkspaceTheme;
  onToggleTheme: () => void;
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  activeTemplateId: string;
  onSelectTemplate: (templateId: string) => void;
  draftCount: number;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
  onOpenCommandPalette: () => void;
}

const CATEGORY_ORDER: DocumentCategory[] = ['career', 'hr', 'business', 'official'];

const CATEGORY_ICONS: Record<DocumentCategory, typeof Briefcase> = {
  career: Briefcase,
  hr: FileCheck2,
  business: Building2,
  official: Landmark,
};

export function SidebarRail({
  open,
  languageCode,
  theme,
  onToggleTheme,
  activeSection,
  onSelectSection,
  activeTemplateId,
  onSelectTemplate,
  draftCount,
  onOpenSettings,
  onOpenAbout,
  onOpenCommandPalette,
}: SidebarRailProps) {
  const t = getCopy(languageCode);
  const [searchQuery, setSearchQuery] = useState('');
  const [expanded, setExpanded] = useState<Record<DocumentCategory, boolean>>({
    career: true,
    hr: true,
    business: false,
    official: false,
  });

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return TEMPLATES;
    return TEMPLATES.filter(
      (tpl) =>
        tpl.nameEn.toLowerCase().includes(q) ||
        tpl.nameBn.toLowerCase().includes(q) ||
        tpl.shortDescEn.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  if (!open) return null;

  const toggleCategory = (cat: DocumentCategory) => {
    setExpanded((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  return (
    <aside className="no-print w-[230px] shrink-0 h-full bg-[#F8FAFC] dark:bg-slate-950 border-r border-[#E2E8F0] dark:border-slate-800 flex flex-col select-none">
      {/* Single Unified Search Input */}
      <div className="px-2.5 pt-2.5 pb-2 shrink-0">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={languageCode === 'bn' ? 'খুঁজুন বা Ctrl+K...' : 'Search or Ctrl+K...'}
            aria-label="Search templates or jump"
            className="w-full h-8 pl-8 pr-12 text-xs bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-md text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600 transition-colors"
          />
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Quick Command Palette (Ctrl+K)"
            className="absolute right-1.5 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded transition-colors"
          >
            Ctrl K
          </button>
        </div>
      </div>

      {/* Minimalist Category Tree */}
      <nav className="flex-1 overflow-y-auto px-2 pb-3 space-y-1" aria-label="Document Navigator">
        {CATEGORY_ORDER.map((cat) => {
          const items = filteredTemplates.filter((tpl) => tpl.category === cat);
          if (searchQuery.trim() && items.length === 0) return null;
          const Icon = CATEGORY_ICONS[cat];
          const isOpen = searchQuery.trim().length > 0 || expanded[cat];

          return (
            <div key={cat} className="pt-0.5">
              <button
                type="button"
                onClick={() => toggleCategory(cat)}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-md text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/40 dark:hover:bg-slate-800/50 transition-colors"
              >
                <span className="flex items-center gap-1.5 truncate">
                  {isOpen ? (
                    <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                  )}
                  <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{t.categories[cat]}</span>
                </span>
                <span className="text-[10.5px] font-mono tabular-nums text-slate-400 shrink-0">
                  {items.length}
                </span>
              </button>

              {isOpen && (
                <div className="mt-0.5 space-y-0.5 pl-3">
                  {items.map((tpl) => {
                    const isSelected = activeSection === 'studio' && activeTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          onSelectTemplate(tpl.id);
                          onSelectSection('studio');
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#E2E8F0]/60 dark:bg-slate-800 text-slate-950 dark:text-white font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/40 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white font-normal'
                        }`}
                      >
                        <span className="truncate">
                          {languageCode === 'bn' ? tpl.nameBn : tpl.nameEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Utilities */}
      <div className="border-t border-[#E2E8F0] dark:border-slate-800 px-2 py-2 space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onSelectSection('profile')}
          className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors whitespace-nowrap ${
            activeSection === 'profile'
              ? 'bg-[#E2E8F0]/60 dark:bg-slate-800 text-slate-950 dark:text-white font-semibold'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/40 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white font-medium'
          }`}
        >
          <UserSquare2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="truncate">{languageCode === 'bn' ? t.nav.masterProfile : 'Profile Vault'}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectSection('drafts')}
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] transition-colors whitespace-nowrap ${
            activeSection === 'drafts'
              ? 'bg-[#E2E8F0]/60 dark:bg-slate-800 text-slate-950 dark:text-white font-semibold'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/40 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white font-medium'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <FolderClock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="truncate">{t.nav.savedDrafts}</span>
          </span>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
            {draftCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/40 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
        >
          <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="truncate">{t.nav.settings}</span>
        </button>

        <div className="flex items-center justify-between gap-1 pt-0.5">
          <button
            type="button"
            onClick={onOpenAbout}
            className="flex-1 flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12.5px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/40 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap min-w-0"
          >
            <Info className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span className="truncate">{languageCode === 'bn' ? t.nav.about : 'About'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Clean Light' : 'Switch to Soft Slate Dark'}
            aria-label="Toggle workspace theme"
            className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAbout}
          className="w-full text-left px-2.5 pt-1 text-[10px] text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors truncate"
          title="About FolioDesk"
        >
          {t.footerCredit}
        </button>
      </div>
    </aside>
  );
}

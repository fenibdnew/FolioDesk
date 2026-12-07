import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FileText,
  History,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { getStandardById } from '../lib/standards';
import { getTemplateById } from '../lib/templates';
import type { DraftVersion, SavedDraft } from '../types/document';

interface DraftsVaultViewProps {
  drafts: SavedDraft[];
  languageCode: string;
  onOpenDraft: (draft: SavedDraft) => void;
  onDuplicateDraft: (draft: SavedDraft) => void;
  onDeleteDraft: (id: string) => void;
  onRestoreVersion: (draft: SavedDraft, version: DraftVersion) => void;
  onBackToStudio: () => void;
}

export function DraftsVaultView({
  drafts,
  languageCode,
  onOpenDraft,
  onDuplicateDraft,
  onDeleteDraft,
  onRestoreVersion,
  onBackToStudio,
}: DraftsVaultViewProps) {
  const t = getCopy(languageCode);
  const [query, setQuery] = useState('');
  const [expandedVersionsId, setExpandedVersionsId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter((d) => {
      const tpl = getTemplateById(d.templateId);
      return (
        d.title.toLowerCase().includes(q) ||
        tpl.nameEn.toLowerCase().includes(q) ||
        d.content.subjectLine.toLowerCase().includes(q)
      );
    });
  }, [drafts, query]);

  return (
    <div className="flex-1 h-full overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div className="sticky top-0 z-10 h-14 px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t.drafts.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.drafts.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onBackToStudio}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md whitespace-nowrap transition-colors"
        >
          {t.drafts.newDocument}
        </button>
      </div>

      <div className="max-w-5xl mx-auto p-6 space-y-5">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.drafts.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-3">
            <FileText className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.drafts.emptyTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {t.drafts.emptyDesc}
            </p>
            <button
              type="button"
              onClick={onBackToStudio}
              className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md"
            >
              {t.drafts.newDocument}
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((draft) => {
              const tpl = getTemplateById(draft.templateId);
              const std = getStandardById(draft.targetStandard || 'enterprise-mnc');
              const isExpanded = expandedVersionsId === draft.id;

              return (
                <div key={draft.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => onOpenDraft(draft)}
                        className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:underline text-left truncate block max-w-full"
                      >
                        {draft.title}
                      </button>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>{languageCode === 'bn' ? tpl.nameBn : tpl.nameEn}</span>
                        <span aria-hidden="true">·</span>
                        <span>{std.shortName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="uppercase">{draft.paperSize || 'a4'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Updated {new Date(draft.updatedAt).toLocaleString()}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {draft.versions.length} version{draft.versions.length === 1 ? '' : 's'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenDraft(draft)}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md whitespace-nowrap"
                      >
                        {t.drafts.open}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateDraft(draft)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t.drafts.duplicate}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedVersionsId(isExpanded ? null : draft.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>{t.drafts.versions}</span>
                        {isExpanded ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteDraft(draft.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50"
                        aria-label="Delete draft"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="pl-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      {draft.versions.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No snapshots saved yet. Click Save in the studio toolbar to capture checkpoints.
                        </p>
                      ) : (
                        draft.versions
                          .slice()
                          .reverse()
                          .map((ver, idx) => (
                            <div
                              key={ver.id}
                              className="flex items-center justify-between gap-3 py-2 px-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-800 dark:text-slate-200">
                                  v{draft.versions.length - idx} · {ver.note}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                  {new Date(ver.timestamp).toLocaleString()}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRestoreVersion(draft, ver)}
                                className="px-2.5 py-1 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 rounded inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>{t.drafts.restore}</span>
                              </button>
                            </div>
                          ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

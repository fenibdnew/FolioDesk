import { useMemo, useState } from 'react';
import { Clock, History, Plus, RotateCcw, X } from 'lucide-react';
import type { DraftVersion } from '../types/document';

interface VersionHistoryModalProps {
  open: boolean;
  documentTitle: string;
  versions: DraftVersion[];
  onClose: () => void;
  onRestoreVersion: (version: DraftVersion) => void;
  onCreateSnapshot: () => void;
}

export function VersionHistoryModal({
  open,
  documentTitle,
  versions,
  onClose,
  onRestoreVersion,
  onCreateSnapshot,
}: VersionHistoryModalProps) {
  const ordered = useMemo(() => [...versions].reverse(), [versions]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!open) return null;

  const activeVersion =
    ordered.find((v) => v.id === selectedId) ?? ordered[0] ?? null;

  const getWordCount = (body: string) => {
    const trimmed = body.trim();
    return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-950/35 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Version History Drawer"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-[440px] h-full bg-white dark:bg-slate-900 border-l border-[#E2E8F0] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-4 py-3.5 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                Version History
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {documentTitle || 'Active Document'} · Local IndexedDB
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onCreateSnapshot}
              className="h-7 px-2.5 rounded-md text-[11px] font-medium border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Snapshot</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Version History Drawer"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Content */}
        {ordered.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mb-3">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No snapshots yet
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1 leading-relaxed">
              Snapshots are stored locally whenever you regenerate drafts, apply revisions, or click
              Save in the top bar.
            </p>
            <button
              type="button"
              onClick={onCreateSnapshot}
              className="mt-4 h-8 px-3.5 rounded-md text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Snapshot</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {/* Snapshot Timeline List */}
            <div className="max-h-[44%] overflow-y-auto p-2.5 space-y-1 bg-[#F8FAFC] dark:bg-slate-950/60 shrink-0">
              {ordered.map((ver, index) => {
                const isSelected = activeVersion?.id === ver.id;
                const words = getWordCount(ver.content.body);
                return (
                  <button
                    key={ver.id}
                    type="button"
                    onClick={() => setSelectedId(ver.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                      isSelected
                        ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 shadow-xs'
                        : 'border-transparent hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {ver.note}
                      </span>
                      {index === 0 && (
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                          Latest
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      {new Date(ver.timestamp).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {words}w
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Snapshot Preview & 1-Click Restore */}
            {activeVersion && (
              <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-slate-900">
                <div className="px-4 py-2.5 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {activeVersion.content.documentTitle || documentTitle}
                    </div>
                    {activeVersion.content.subjectLine && (
                      <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                        {activeVersion.content.subjectLine}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreVersion(activeVersion);
                      onClose();
                    }}
                    className="h-7 px-2.5 rounded-md text-[11.5px] font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white inline-flex items-center gap-1.5 shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  <pre className="text-[11.5px] font-sans leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {activeVersion.content.body}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

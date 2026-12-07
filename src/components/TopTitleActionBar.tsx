import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  Check,
  ChevronDown,
  Download,
  FileDown,
  FileText,
  History,
  LayoutTemplate,
  Loader2,
  Mail,
  PanelLeft,
  PenTool,
  Printer,
  QrCode,
  Redo2,
  Save,
  Stamp,
  Undo2,
} from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { TARGET_STANDARDS } from '../lib/standards';
import type { PaperSize, PaperTemplateStyle, TargetStandardId } from '../types/document';

interface TopTitleActionBarProps {
  languageCode: string;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onGoToStudio: () => void;
  documentTitle: string;
  onChangeDocumentTitle: (nextTitle: string) => void;
  targetStandard: TargetStandardId;
  standardGuidance: string;
  onSelectTargetStandard: (stdId: TargetStandardId) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  paperStyle: PaperTemplateStyle;
  onChangeStyle: (style: PaperTemplateStyle) => void;
  paperSize: PaperSize;
  showLetterhead: boolean;
  onToggleLetterhead: () => void;
  showSignature: boolean;
  onToggleSignature: () => void;
  supportsVerificationQr: boolean;
  showVerificationQr: boolean;
  onToggleVerificationQr: () => void;
  versionCount: number;
  onOpenHistory: () => void;
  onSaveSnapshot: () => void;
  isBusy: boolean;
  onPrintPdf: () => void;
  onExportWord: () => void;
  onCopyAtsPlainText: () => void;
  onOpenEmailModal: () => void;
  showStudioControls: boolean;
}

interface StyleMeta {
  id: PaperTemplateStyle;
  label: string;
  shortLabel: string;
  subtitle: string;
}

const STYLE_OPTIONS: StyleMeta[] = [
  {
    id: 'modern',
    label: 'Modern Executive',
    shortLabel: 'Modern',
    subtitle: 'Left-aligned corporate hierarchy',
  },
  {
    id: 'classic',
    label: 'Classic Corporate',
    shortLabel: 'Classic',
    subtitle: 'Centered editorial serif formality',
  },
  {
    id: 'minimal',
    label: 'Minimal ATS',
    shortLabel: 'Minimal',
    subtitle: 'Clean high-density scannable grid',
  },
  {
    id: 'europass',
    label: 'Europass',
    shortLabel: 'Europass',
    subtitle: 'Two-column European dossier',
  },
];

const STANDARD_SHORT_LABELS: Record<TargetStandardId, string> = {
  'enterprise-mnc': 'Enterprise & MNC',
  'startup-sme': 'Startup & SME',
  'gov-ngo': 'Government & UN/NGO',
  'europe-uk': 'Europe & UK',
  'mea-asia': 'Middle East & Asia',
  'official-protocol': 'Official & B2B',
};

function StyleWireframeThumb({ id }: { id: PaperTemplateStyle }) {
  if (id === 'classic') {
    return (
      <div className="w-full h-12 rounded border border-slate-200 dark:border-slate-700 bg-white p-1.5 flex flex-col items-center justify-between">
        <div className="w-9 h-1.5 rounded-xs bg-slate-800" />
        <div className="w-14 h-0.5 bg-slate-400" />
        <div className="w-full space-y-1">
          <div className="w-full h-1 bg-slate-200 rounded-xs" />
          <div className="w-4/5 h-1 bg-slate-200 rounded-xs mx-auto" />
        </div>
      </div>
    );
  }
  if (id === 'minimal') {
    return (
      <div className="w-full h-12 rounded border border-slate-200 dark:border-slate-700 bg-white p-1.5 flex flex-col justify-between">
        <div className="w-10 h-1.5 rounded-xs bg-slate-700" />
        <div className="w-full space-y-1">
          <div className="w-full h-1 bg-slate-200 rounded-xs" />
          <div className="w-11/12 h-1 bg-slate-200 rounded-xs" />
          <div className="w-3/4 h-1 bg-slate-200 rounded-xs" />
        </div>
      </div>
    );
  }
  if (id === 'europass') {
    return (
      <div className="w-full h-12 rounded border border-slate-200 dark:border-slate-700 bg-white p-1.5 flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-[#0e4194]/40 pb-1">
          <div className="w-10 h-1.5 rounded-xs bg-[#0e4194]" />
          <div className="w-2.5 h-2.5 rounded-xs bg-slate-200" />
        </div>
        <div className="grid grid-cols-[18px_1fr] gap-1.5">
          <div className="space-y-1">
            <div className="w-full h-1 bg-[#0e4194]/60 rounded-xs" />
            <div className="w-4/5 h-1 bg-[#0e4194]/40 rounded-xs" />
          </div>
          <div className="space-y-1">
            <div className="w-full h-1 bg-slate-200 rounded-xs" />
            <div className="w-4/5 h-1 bg-slate-200 rounded-xs" />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="w-full h-12 rounded border border-slate-200 dark:border-slate-700 bg-white p-1.5 flex flex-col justify-between">
      <div className="flex items-center justify-between border-b border-slate-300 pb-1">
        <div className="w-11 h-1.5 rounded-xs bg-slate-900" />
        <div className="w-4 h-1 rounded-xs bg-slate-300" />
      </div>
      <div className="space-y-1">
        <div className="w-7 h-1 bg-slate-700 rounded-xs" />
        <div className="w-full h-1 bg-slate-200 rounded-xs" />
      </div>
    </div>
  );
}

export function TopTitleActionBar({
  languageCode,
  sidebarOpen,
  onToggleSidebar,
  onGoToStudio,
  documentTitle,
  onChangeDocumentTitle,
  targetStandard,
  standardGuidance,
  onSelectTargetStandard,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  paperStyle,
  onChangeStyle,
  paperSize,
  showLetterhead,
  onToggleLetterhead,
  showSignature,
  onToggleSignature,
  supportsVerificationQr,
  showVerificationQr,
  onToggleVerificationQr,
  versionCount,
  onOpenHistory,
  onSaveSnapshot,
  isBusy,
  onPrintPdf,
  onExportWord,
  onCopyAtsPlainText,
  onOpenEmailModal,
  showStudioControls,
}: TopTitleActionBarProps) {
  const t = getCopy(languageCode);
  const [editingTitle, setEditingTitle] = useState(false);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const styleMenuRef = useRef<HTMLDivElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const activeStyleMeta = useMemo(
    () => STYLE_OPTIONS.find((opt) => opt.id === paperStyle) ?? STYLE_OPTIONS[0],
    [paperStyle]
  );

  useEffect(() => {
    if (!styleMenuOpen && !exportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (styleMenuOpen && styleMenuRef.current && !styleMenuRef.current.contains(target)) {
        setStyleMenuOpen(false);
      }
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStyleMenuOpen(false);
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [styleMenuOpen, exportMenuOpen]);

  return (
    <header className="no-print h-12 px-3 bg-white dark:bg-slate-900 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-3 shrink-0 select-none z-30">
      {/* Left: Sidebar Toggle, Crisp Icon, Inline Editable Document Title, Target Standard Selector */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Collapse Navigator' : 'Expand Navigator'}
          aria-label={sidebarOpen ? 'Collapse Navigator' : 'Expand Navigator'}
          className={`p-1.5 rounded-md transition-colors shrink-0 ${
            sidebarOpen
              ? 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onGoToStudio}
          className="inline-flex items-center gap-2 pr-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-slate-300 shrink-0"
          title="FolioDesk Document Studio"
        >
          <span className="w-6 h-6 rounded-[6px] bg-[#0F172A] dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center shrink-0">
            <FileText className="w-3.5 h-3.5" strokeWidth={2.2} />
          </span>
          <span className="font-bold text-[13.5px] tracking-tight text-slate-900 dark:text-slate-100 hidden sm:inline">
            {t.brand}
          </span>
        </button>

        {showStudioControls && (
          <>
            <span className="text-slate-300 dark:text-slate-700 text-sm shrink-0">/</span>

            {/* Inline Editable Active Document Title */}
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={documentTitle}
                onChange={(e) => onChangeDocumentTitle(e.target.value)}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false);
                }}
                aria-label="Document Title"
                className="min-w-[140px] max-w-[260px] px-2 py-1 text-[13px] font-semibold text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md focus:outline-none focus:border-slate-900 dark:focus:border-slate-300"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                title="Click to rename active document title"
                className="max-w-[240px] px-1.5 py-1 text-[13px] font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md truncate transition-colors text-left"
              >
                {documentTitle || 'Untitled Document'}
              </button>
            )}

            {/* Compact Target Standard Selector */}
            <div className="hidden md:flex items-center pl-1 shrink-0" title={standardGuidance}>
              <select
                value={targetStandard}
                onChange={(e) => onSelectTargetStandard(e.target.value as TargetStandardId)}
                aria-label="Target Standard"
                className="h-7 px-2.5 text-[11.5px] font-medium bg-slate-100/80 dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 rounded-full text-slate-700 dark:text-slate-200 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 cursor-pointer transition-colors"
              >
                {TARGET_STANDARDS.map((std) => (
                  <option
                    key={std.id}
                    value={std.id}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {STANDARD_SHORT_LABELS[std.id] ?? std.shortName}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>

      {/* Right: Undo/Redo, Style Layout, Letterhead, Signature, Save, Export */}
      {showStudioControls && (
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Undo / Redo */}
          <div className="inline-flex items-center gap-0.5 pr-1.5 border-r border-[#E2E8F0] dark:border-slate-800">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Style Layout Popover */}
          <div className="relative" ref={styleMenuRef}>
            <button
              type="button"
              onClick={() => setStyleMenuOpen((v) => !v)}
              aria-expanded={styleMenuOpen}
              aria-haspopup="listbox"
              title="Document Layout Style"
              className="h-8 px-2.5 text-xs font-medium bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <LayoutTemplate className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>{activeStyleMeta.shortLabel}</span>
              <ChevronDown
                className={`w-3 h-3 text-slate-400 transition-transform ${
                  styleMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {styleMenuOpen && (
              <div
                role="listbox"
                aria-label="Document Visual Style"
                className="absolute right-0 mt-1.5 w-[304px] rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 shadow-xl p-2.5 z-50"
              >
                <div className="px-1 pb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Document Layout Style
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STYLE_OPTIONS.map((opt) => {
                    const active = paperStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          onChangeStyle(opt.id);
                          setStyleMenuOpen(false);
                        }}
                        className={`p-2 rounded-lg border text-left transition-all space-y-1.5 ${
                          active
                            ? 'border-slate-900 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 ring-1 ring-slate-900 dark:ring-slate-200'
                            : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-white dark:bg-slate-950'
                        }`}
                      >
                        <StyleWireframeThumb id={opt.id} />
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {opt.label}
                          </span>
                          {active && (
                            <Check className="w-3 h-3 text-slate-900 dark:text-slate-100 shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                          {opt.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Letterhead Toggle */}
          <button
            type="button"
            onClick={onToggleLetterhead}
            aria-pressed={showLetterhead}
            title="Toggle Company Letterhead"
            className={`h-8 px-2.5 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showLetterhead
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Stamp className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t.preview.letterhead}</span>
          </button>

          {/* Signature Toggle */}
          <button
            type="button"
            onClick={onToggleSignature}
            aria-pressed={showSignature}
            title="Toggle Authorized Signature Block"
            className={`h-8 px-2.5 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showSignature
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t.preview.signature}</span>
          </button>

          {/* Verification QR Toggle (Active on Letters, Certificates, Quotations, Invoices) */}
          <button
            type="button"
            onClick={onToggleVerificationQr}
            disabled={!supportsVerificationQr}
            aria-pressed={supportsVerificationQr && showVerificationQr}
            title={
              supportsVerificationQr
                ? 'Toggle Pure-SVG Document Verification QR & Hash'
                : 'Verification QR is available on Letters, Certificates, Quotations & Invoices (omitted on ATS Resumes)'
            }
            className={`h-8 px-2.5 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors disabled:opacity-40 disabled:pointer-events-none ${
              supportsVerificationQr && showVerificationQr
                ? 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white'
                : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">QR</span>
          </button>

          {/* Version History Timeline Button */}
          <button
            type="button"
            onClick={onOpenHistory}
            title="Version History Timeline"
            aria-label="Version History Timeline"
            className="h-8 px-2 rounded-md border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1 transition-colors shrink-0"
          >
            <History className="w-3.5 h-3.5" />
            {versionCount > 0 && (
              <span className="text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {versionCount}
              </span>
            )}
          </button>

          {/* Save Icon Button */}
          <button
            type="button"
            onClick={onSaveSnapshot}
            title="Save Version Snapshot"
            aria-label="Save Version Snapshot"
            className="h-8 w-8 rounded-md border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center transition-colors shrink-0"
          >
            {isBusy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600 dark:text-slate-300" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Primary Export Dropdown (#0F172A) */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setExportMenuOpen((v) => !v)}
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              className="h-8 px-3 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.preview.exportMenu}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${exportMenuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {exportMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-700 shadow-xl py-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onPrintPdf();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Vector ATS PDF</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Text-selectable print vector ({paperSize === 'letter' ? 'US Letter' : 'A4'})
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportWord();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FileDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Editable Word (.docx XML)</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      Word XML document for Word &amp; Docs
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onCopyAtsPlainText();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <AlignLeft className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <div>
                    <div className="font-semibold">ATS Portal Plain Text</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      1-click clean text copy for job portals
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onOpenEmailModal();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Mail className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Ready-to-Send Email</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      3 subject lines &amp; attachment reminder
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

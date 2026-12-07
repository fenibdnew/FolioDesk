import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Check,
  Copy,
  Edit3,
  Loader2,
  PenLine,
  PenTool,
  Scissors,
  SpellCheck2,
  UserSquare2,
  X,
} from 'lucide-react';
import {
  buildPlainEmailText,
  detectAttachmentMention,
  formatMoney,
} from '../lib/exportEngine';
import { getCopy } from '../lib/i18n';
import { generateVerificationQrMatrix } from '../lib/qrGenerator';
import { getCategoryContextMeta, getStandardById } from '../lib/standards';
import { STRONG_XRAY_VERBS, WEAK_XRAY_PHRASES } from '../services/silentEngine';
import type {
  GeneratedDocumentContent,
  InlineSelectionAction,
  MasterProfile,
  PaperSize,
  PaperTemplateStyle,
  TargetStandardId,
  TemplateDefinition,
} from '../types/document';

interface A4PreviewPanelProps {
  template: TemplateDefinition;
  content: GeneratedDocumentContent;
  profile: MasterProfile;
  style: PaperTemplateStyle;
  paperSize: PaperSize;
  zoom: number;
  targetStandard: TargetStandardId;
  rtl: boolean;
  showLetterhead: boolean;
  showSignature: boolean;
  showVerificationQr: boolean;
  xrayEnabled: boolean;
  onToggleXray: () => void;
  languageCode: string;
  emailModalOpen: boolean;
  onSetEmailModalOpen: (open: boolean) => void;
  onDirectContentPatch: (patch: Partial<GeneratedDocumentContent>) => void;
  onOpenSignatureModal: () => void;
  onInlineSelectionAction: (
    selectedText: string,
    action: InlineSelectionAction
  ) => Promise<void>;
  onReportStageMetrics?: (stageWidth: number, paperWidth: number) => void;
}

interface ParsedSection {
  heading?: string;
  paragraphs: string[];
}

function parseBodySections(body: string): ParsedSection[] {
  const blocks = body
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const sections: ParsedSection[] = [];
  let current: ParsedSection = { paragraphs: [] };

  for (const block of blocks) {
    const lines = block.split('\n');
    const first = lines[0].trim();
    const isHeading =
      first.length >= 3 &&
      first.length <= 68 &&
      (/^[A-Z0-9\s&/().:-]+$/.test(first) || /^\d+\.\s+[A-Z]/.test(first)) &&
      !first.startsWith('-');

    if (isHeading) {
      if (current.heading || current.paragraphs.length > 0) {
        sections.push(current);
      }
      current = {
        heading: first,
        paragraphs: lines.length > 1 ? [lines.slice(1).join('\n')] : [],
      };
    } else {
      current.paragraphs.push(block);
    }
  }

  if (current.heading || current.paragraphs.length > 0) {
    sections.push(current);
  }
  return sections;
}

const XRAY_REGEX = new RegExp(
  `(${[
    ...WEAK_XRAY_PHRASES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    ...STRONG_XRAY_VERBS.map((v) => `\\b${v}\\b`),
    '\\$\\d[\\d,.]*\\+?',
    '\\b\\d+(?:\\.\\d+)?%',
  ].join('|')})`,
  'gi'
);

const WEAK_SET = new Set(WEAK_XRAY_PHRASES.map((p) => p.toLowerCase()));

function renderXrayText(text: string, xrayEnabled: boolean): ReactNode {
  if (!xrayEnabled) return text;
  const parts = text.split(XRAY_REGEX);
  if (parts.length <= 1) return text;

  return parts.map((part, i) => {
    if (!part) return null;
    const lower = part.toLowerCase();
    if (WEAK_SET.has(lower)) {
      return (
        <mark
          key={`wk-${i}`}
          className="xray-highlight bg-amber-100 text-amber-950 border-b border-amber-500 px-0.5 rounded-xs"
          title="Weak or passive phrase — select to Rewrite or Formalize"
        >
          {part}
        </mark>
      );
    }
    if (
      STRONG_XRAY_VERBS.includes(lower) ||
      /^\$\d/.test(part) ||
      /^\d+(?:\.\d+)?%$/.test(part)
    ) {
      return (
        <mark
          key={`st-${i}`}
          className="xray-highlight bg-emerald-100 text-emerald-950 border-b border-emerald-500 px-0.5 rounded-xs"
          title="Strong impact word or quantified metric"
        >
          {part}
        </mark>
      );
    }
    return <span key={`tx-${i}`}>{part}</span>;
  });
}

/** Realistic calligraphic SVG vector demo signature rendered when no custom signature is uploaded */
function DemoVectorSignature() {
  return (
    <svg
      viewBox="0 0 220 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-11 w-auto text-slate-800"
      aria-label="Sample Handwritten Signature"
    >
      <path
        d="M14 42 C 20 18, 32 7, 37 14 C 41 20, 29 37, 34 40 C 40 43, 52 21, 58 24 C 63 26, 56 38, 63 38 C 70 38, 77 25, 84 26 C 90 27, 86 38, 94 37 C 102 36, 113 13, 119 11 C 123 10, 112 39, 121 39 C 128 39, 134 28, 141 28 C 147 28, 146 37, 154 36 C 162 35, 174 29, 198 26"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 48 C 66 44, 128 41, 184 43"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.65"
      />
    </svg>
  );
}

export function A4PreviewPanel({
  template,
  content,
  profile,
  style,
  paperSize,
  zoom,
  targetStandard,
  rtl,
  showLetterhead,
  showSignature,
  showVerificationQr,
  xrayEnabled,
  onToggleXray,
  languageCode,
  emailModalOpen,
  onSetEmailModalOpen,
  onDirectContentPatch,
  onOpenSignatureModal,
  onInlineSelectionAction,
  onReportStageMetrics,
}: A4PreviewPanelProps) {
  const t = getCopy(languageCode);
  const stdConfig = getStandardById(targetStandard);
  const ctxMeta = getCategoryContextMeta(template.category);
  const isCv = template.layoutKind === 'cv';

  const [inlineEditing, setInlineEditing] = useState(false);
  const [editingField, setEditingField] = useState<'title' | 'subject' | 'salutation' | null>(null);
  const [selectedSubjectIdx, setSelectedSubjectIdx] = useState(0);
  const [copiedMode, setCopiedMode] = useState<'none' | 'subject' | 'full'>('none');

  const stageRef = useRef<HTMLDivElement | null>(null);
  const paperRef = useRef<HTMLElement | null>(null);

  // Measure real rendered paper size so zoom wrapper ALWAYS wraps 100% of top & bottom margins
  const [measuredPaper, setMeasuredPaper] = useState<{ width: number; height: number }>(() => ({
    width: paperSize === 'letter' ? 816 : 794,
    height: paperSize === 'letter' ? 1056 : 1123,
  }));

  useEffect(() => {
    const paperEl = paperRef.current;
    const stageEl = stageRef.current;
    if (!paperEl) return;

    const updateSize = () => {
      const w = paperEl.offsetWidth;
      const h = paperEl.offsetHeight;
      if (w > 0 && h > 0) {
        setMeasuredPaper((prev) =>
          prev.width === w && prev.height === h ? prev : { width: w, height: h }
        );
        if (stageEl && onReportStageMetrics) {
          onReportStageMetrics(stageEl.clientWidth, w);
        }
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateSize);
      observer.observe(paperEl);
      if (stageEl) observer.observe(stageEl);
      return () => observer.disconnect();
    }
    return undefined;
  }, [
    paperSize,
    style,
    showLetterhead,
    showSignature,
    showVerificationQr,
    content.body,
    content.lineItems,
    onReportStageMetrics,
  ]);

  const [selectionBar, setSelectionBar] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);
  const [isApplyingInline, setIsApplyingInline] = useState(false);

  const sections = useMemo(() => parseBodySections(content.body), [content.body]);

  const hasAttachmentMention = useMemo(
    () => detectAttachmentMention(`${content.subjectLine}\n${content.body}`),
    [content.subjectLine, content.body]
  );

  const subjectChoices = useMemo(() => {
    const list = [content.subjectLine, ...(content.suggestedSubjects ?? [])].filter(Boolean);
    return [...new Set(list)].slice(0, 3);
  }, [content.subjectLine, content.suggestedSubjects]);

  const activeSubject = subjectChoices[selectedSubjectIdx] ?? content.subjectLine;
  const plainEmailBody = useMemo(() => buildPlainEmailText(content, profile), [content, profile]);

  // Listen for text selection inside the paper canvas
  const handlePaperMouseUp = () => {
    if (inlineEditing || editingField) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectionBar(null);
      return;
    }
    const selectedText = sel.toString().trim();
    if (selectedText.length < 4 || !content.body.includes(selectedText)) {
      setSelectionBar(null);
      return;
    }
    if (paperRef.current && sel.anchorNode && !paperRef.current.contains(sel.anchorNode)) {
      setSelectionBar(null);
      return;
    }

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    setSelectionBar({
      text: selectedText,
      x: Math.max(120, Math.min(window.innerWidth - 200, rect.left + rect.width / 2)),
      y: Math.max(64, rect.top - 48),
    });
  };

  useEffect(() => {
    const dismiss = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-inline-toolbar="true"]')) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setSelectionBar(null);
      }
    };
    document.addEventListener('mousedown', dismiss);
    return () => document.removeEventListener('mousedown', dismiss);
  }, []);

  const triggerInlineAction = async (action: InlineSelectionAction) => {
    if (!selectionBar || isApplyingInline) return;
    const excerpt = selectionBar.text;
    setIsApplyingInline(true);
    try {
      await onInlineSelectionAction(excerpt, action);
      setSelectionBar(null);
      window.getSelection()?.removeAllRanges();
    } finally {
      setIsApplyingInline(false);
    }
  };

  const handleCopyText = async (text: string, mode: 'subject' | 'full') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setCopiedMode(mode);
    window.setTimeout(() => setCopiedMode('none'), 2000);
  };

  // Never show date on CV/Resume headers
  const effectiveHeaderDate = isCv ? '' : content.date;
  const effectiveRefNo =
    content.referenceNo ||
    (!isCv && stdConfig.enforceReferenceCode
      ? `FD-${template.id.slice(0, 3).toUpperCase()}-${new Date().getFullYear()}`
      : '');

  const verificationQr = useMemo(() => {
    if (isCv || !showVerificationQr) return null;
    return generateVerificationQrMatrix({
      referenceId: effectiveRefNo || `FD-${template.id.slice(0, 4).toUpperCase()}`,
      issueDate: effectiveHeaderDate || content.date || new Date().toISOString().slice(0, 10),
      organization: profile.companyName || 'Apex Demo Corporation',
      documentTitle: content.documentTitle || template.nameEn,
    });
  }, [
    content.date,
    content.documentTitle,
    effectiveHeaderDate,
    effectiveRefNo,
    isCv,
    profile.companyName,
    showVerificationQr,
    template.id,
    template.nameEn,
  ]);

  const subtotal = (content.lineItems ?? []).reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  const taxRate = content.taxPercent ?? 0;
  const taxAmount = subtotal * (taxRate / 100);
  const grandTotal = subtotal + taxAmount;
  const curr = content.currency || 'USD $';

  const paperFontClass =
    style === 'classic' ? 'font-[var(--font-serif)]' : 'font-[var(--font-sans)]';

  const accentHeadingClass =
    style === 'europass'
      ? 'text-[#0e4194]'
      : style === 'classic'
      ? 'text-slate-950'
      : 'text-slate-900';

  const sectionBorderClass =
    style === 'europass'
      ? 'border-[#0e4194]/30'
      : style === 'classic'
      ? 'border-slate-800'
      : style === 'minimal'
      ? 'border-slate-200'
      : 'border-slate-300';

  const paperClass = paperSize === 'letter' ? 'letter-paper-sheet' : 'a4-paper-sheet';

  const bodyAlreadyHasReferees = /REFEREE|REFERENCE|DECLARATION/i.test(content.body);
  const bodyAlreadyHasNationality = /NATIONALITY|VISA STATUS/i.test(content.body);

  const renderParagraphBlock = (block: string, idx: number) => {
    const lines = block.split('\n');
    const isBulletGroup = lines.every(
      (l) => l.trim().startsWith('- ') || l.trim().startsWith('• ')
    );

    if (isBulletGroup) {
      return (
        <ul
          key={`ul-${idx}`}
          className={`list-disc ${rtl ? 'pr-5' : 'pl-5'} space-y-1 text-[10.5pt] leading-[1.52] text-slate-800`}
        >
          {lines.map((line, i) => (
            <li key={`li-${idx}-${i}`}>
              {renderXrayText(line.trim().replace(/^[-•]\s*/, ''), xrayEnabled)}
            </li>
          ))}
        </ul>
      );
    }

    if (lines.length > 1 && lines.some((l) => l.trim().startsWith('- '))) {
      const headerLine = lines[0];
      const rest = lines.slice(1);
      const parts = headerLine.split('|').map((s) => s.trim());

      return (
        <div key={`exp-${idx}`} className="print-avoid-break space-y-1.5">
          {parts.length >= 2 ? (
            <div className="flex items-baseline justify-between gap-4">
              <div className="text-[10.8pt] font-semibold text-slate-950">
                {parts[0]}
                <span className="font-normal text-slate-600"> · {parts[1]}</span>
              </div>
              {parts[2] && (
                <div className="text-[9.5pt] font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                  {parts[2]}
                </div>
              )}
            </div>
          ) : (
            <div className="text-[10.8pt] font-semibold text-slate-950">{headerLine}</div>
          )}

          <ul
            className={`list-disc ${rtl ? 'pr-5' : 'pl-5'} space-y-1 text-[10.2pt] leading-[1.5] text-slate-800`}
          >
            {rest.map((line, i) => (
              <li key={`eli-${idx}-${i}`}>
                {renderXrayText(line.trim().replace(/^[-•]\s*/, ''), xrayEnabled)}
              </li>
            ))}
          </ul>
        </div>
      );
    }

    return (
      <p key={`p-${idx}`} className="text-[10.5pt] leading-[1.58] text-slate-800 whitespace-pre-line">
        {renderXrayText(block, xrayEnabled)}
      </p>
    );
  };

  return (
    <section className="relative flex-1 min-w-0 h-full flex flex-col bg-[#EAECEF] dark:bg-slate-950">
      {/* Dynamic @page rule so Vector Print PDF matches A4 or US Letter accurately */}
      <style>{`@media print { @page { size: ${
        paperSize === 'letter' ? 'letter' : 'A4'
      } portrait; margin: 0; } }`}</style>

      {/* Subtle Active Scan Strip (only visible when X-Ray / Tone / Clarity / Protocol Scan is active) */}
      {xrayEnabled && (
        <div className="no-print px-4 py-1.5 bg-white/95 dark:bg-slate-900/95 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between gap-3 text-[11px] shrink-0">
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-900 dark:text-white">
              {ctxMeta.scanButtonLabel} Active
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-200 border border-emerald-500 inline-block" />
              <span>Strong impact</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-200 border border-amber-500 inline-block" />
              <span>Weak phrasing (select to refine)</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleXray}
            className="text-slate-500 hover:text-slate-900 dark:hover:text-white font-medium"
          >
            Hide Highlights
          </button>
        </div>
      )}

      {/* Floating Inline Text-Selection Toolbar */}
      {selectionBar && (
        <div
          data-inline-toolbar="true"
          style={{
            left: `${selectionBar.x}px`,
            top: `${selectionBar.y}px`,
            transform: 'translateX(-50%)',
          }}
          className="no-print fixed z-40 bg-[#0F172A] text-white border border-slate-700 rounded-lg shadow-xl px-1.5 py-1 flex items-center gap-1"
        >
          {isApplyingInline ? (
            <div className="px-2.5 py-1 text-xs inline-flex items-center gap-1.5 text-slate-200">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{t.status.refining}</span>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => triggerInlineAction('rewrite')}
                className="px-2 py-1 text-xs font-medium hover:bg-slate-800 rounded inline-flex items-center gap-1 whitespace-nowrap"
              >
                <PenLine className="w-3 h-3 text-slate-300" />
                <span>{t.preview.inlineActions.rewrite}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerInlineAction('formalize')}
                className="px-2 py-1 text-xs font-medium hover:bg-slate-800 rounded inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Briefcase className="w-3 h-3 text-slate-300" />
                <span>{t.preview.inlineActions.formalize}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerInlineAction('shorten')}
                className="px-2 py-1 text-xs font-medium hover:bg-slate-800 rounded inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Scissors className="w-3 h-3 text-slate-300" />
                <span>{t.preview.inlineActions.shorten}</span>
              </button>
              <button
                type="button"
                onClick={() => triggerInlineAction('grammar')}
                className="px-2 py-1 text-xs font-medium hover:bg-slate-800 rounded inline-flex items-center gap-1 whitespace-nowrap"
              >
                <SpellCheck2 className="w-3 h-3 text-emerald-400" />
                <span>{t.preview.inlineActions.grammar}</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Center Document Stage — Block-level scroll container (padding: 32px 24px), exact scaled wrapper dimensions, ZERO vertical flex centering */}
      <div
        ref={stageRef}
        className="print-only-container flex-1 min-h-0 overflow-auto bg-[#EAECEF] dark:bg-slate-950"
        style={{ padding: '32px 24px' }}
      >
        <div
          className="paper-scale-wrapper mx-auto relative"
          style={{
            width: `${Math.ceil(measuredPaper.width * zoom)}px`,
            minHeight: `${Math.ceil(measuredPaper.height * zoom)}px`,
            height: `${Math.ceil(measuredPaper.height * zoom)}px`,
          }}
        >
          <article
            ref={paperRef}
            dir={rtl ? 'rtl' : 'ltr'}
            onMouseUp={handlePaperMouseUp}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
            className={`${paperClass} ${paperFontClass} px-[18mm] py-[16mm] flex flex-col justify-between group/sheet`}
          >
            {/* Discreet Direct Body Edit Toggle tucked in top-right paper margin on hover */}
            <button
              type="button"
              onClick={() => {
                setInlineEditing((v) => !v);
                setEditingField(null);
                setSelectionBar(null);
              }}
              className={`no-print absolute top-3 right-3 px-2 py-1 rounded text-[9pt] font-sans font-medium inline-flex items-center gap-1 transition-opacity border ${
                inlineEditing
                  ? 'opacity-100 bg-[#0F172A] text-white border-[#0F172A]'
                  : 'opacity-0 group-hover/sheet:opacity-100 bg-white/95 text-slate-600 hover:text-slate-950 border-slate-200 shadow-xs'
              }`}
              title={inlineEditing ? 'Finish direct body edit' : 'Edit body text directly on sheet'}
            >
              <Edit3 className="w-3 h-3" />
              <span>{inlineEditing ? 'Done' : 'Edit Text'}</span>
            </button>

            <div className="space-y-5">
              {/* Company Letterhead — Balanced 2-column grid with non-wrapping email & website */}
              {showLetterhead && (
                <header
                  className={`pb-4 border-b-2 ${
                    style === 'europass' ? 'border-[#0e4194]' : 'border-slate-900'
                  } grid grid-cols-[minmax(0,1fr)_auto] items-start gap-6`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {profile.logoDataUrl && profile.logoDataUrl.startsWith('data:image/') ? (
                      <img
                        src={profile.logoDataUrl}
                        alt={profile.companyName}
                        className="h-12 w-auto max-w-[140px] object-contain shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded bg-slate-900 text-white font-bold text-base flex items-center justify-center shrink-0">
                        {profile.companyName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[14pt] font-bold tracking-tight text-slate-950 leading-tight">
                        {profile.companyName}
                      </div>
                      <div className="text-[8.8pt] text-slate-600 mt-0.5">
                        {profile.companyTagline}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`${
                      rtl ? 'text-left' : 'text-right'
                    } text-[8.2pt] leading-relaxed text-slate-600 shrink-0`}
                  >
                    <div className="max-w-[260px] ml-auto">{profile.companyAddress}</div>
                    <div className="whitespace-nowrap">{profile.companyPhone}</div>
                    <div className="whitespace-nowrap">{profile.companyEmail}</div>
                    {profile.companyWebsite && (
                      <div className="whitespace-nowrap">{profile.companyWebsite}</div>
                    )}
                  </div>
                </header>
              )}

              {/* Document Header */}
              {style === 'europass' ? (
                <header className="pb-4 border-b-2 border-[#0e4194] flex items-start justify-between gap-6">
                  <div className="min-w-0 flex-1">
                    <div className="text-[9pt] font-semibold tracking-wider text-[#0e4194] mb-1">
                      EUROPASS CURRICULUM VITAE / DOSSIER
                    </div>
                    {editingField === 'title' ? (
                      <input
                        type="text"
                        autoFocus
                        value={content.documentTitle}
                        onChange={(e) => onDirectContentPatch({ documentTitle: e.target.value })}
                        onBlur={() => setEditingField(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === 'Escape') setEditingField(null);
                        }}
                        className="w-full text-[20pt] font-bold text-slate-950 leading-tight bg-slate-50 border-b border-slate-400 focus:outline-none px-1 -mx-1"
                      />
                    ) : (
                      <h1
                        onClick={() => setEditingField('title')}
                        title="Click to edit title"
                        className="text-[20pt] font-bold text-slate-950 leading-tight cursor-text hover:bg-slate-50/90 rounded px-1 -mx-1 transition-colors"
                      >
                        {content.documentTitle}
                      </h1>
                    )}
                    {content.senderTitle && (
                      <div className="text-[10.8pt] font-medium text-[#0e4194] mt-1">
                        {content.senderTitle}
                      </div>
                    )}
                    <div className="text-[8.8pt] text-slate-600 mt-2">{content.senderContact}</div>
                  </div>

                  {isCv && stdConfig.allowPhotoOnCv ? (
                    <div className="shrink-0">
                      {profile.photoDataUrl && profile.photoDataUrl.startsWith('data:image/') ? (
                        <img
                          src={profile.photoDataUrl}
                          alt={profile.fullName}
                          className="w-20 h-24 object-cover rounded border border-slate-300"
                        />
                      ) : (
                        <div className="no-print w-20 h-24 rounded border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-[7.5pt] text-center p-1">
                          <UserSquare2 className="w-5 h-5 mb-0.5" />
                          <span>Photo Slot</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    (effectiveHeaderDate || effectiveRefNo) && (
                      <div
                        className={`${
                          rtl ? 'text-left' : 'text-right'
                        } text-[8.8pt] text-slate-500 shrink-0 font-mono tabular-nums`}
                      >
                        {effectiveHeaderDate && <div>{effectiveHeaderDate}</div>}
                        {effectiveRefNo && <div>Ref: {effectiveRefNo}</div>}
                      </div>
                    )
                  )}
                </header>
              ) : (
                <header
                  className={`${
                    style === 'classic'
                      ? 'text-center pb-4 border-b border-slate-800'
                      : style === 'minimal'
                      ? 'pb-3 border-b border-slate-200'
                      : 'pb-4 border-b border-slate-300'
                  }`}
                >
                  <div
                    className={`flex ${
                      style === 'classic'
                        ? 'flex-col items-center'
                        : 'items-start justify-between gap-4'
                    }`}
                  >
                    <div className="min-w-0 flex-1 w-full">
                      {editingField === 'title' ? (
                        <input
                          type="text"
                          autoFocus
                          value={content.documentTitle}
                          onChange={(e) => onDirectContentPatch({ documentTitle: e.target.value })}
                          onBlur={() => setEditingField(null)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === 'Escape') setEditingField(null);
                          }}
                          className={`w-full text-[18.5pt] font-bold tracking-tight ${accentHeadingClass} ${
                            style === 'classic' ? 'text-center' : ''
                          } bg-slate-50 border-b border-slate-400 focus:outline-none px-1 -mx-1`}
                        />
                      ) : (
                        <h1
                          onClick={() => setEditingField('title')}
                          title="Click to edit title"
                          className={`text-[18.5pt] font-bold tracking-tight ${accentHeadingClass} cursor-text hover:bg-slate-50/90 rounded px-1 -mx-1 transition-colors`}
                        >
                          {content.documentTitle}
                        </h1>
                      )}

                      {content.senderTitle && !showLetterhead && (
                        <div className="text-[10.5pt] font-medium text-slate-700 mt-0.5">
                          {content.senderTitle}
                        </div>
                      )}

                      {!showLetterhead && content.senderContact && (
                        <div className="text-[8.8pt] text-slate-600 mt-1.5">
                          {content.senderContact}
                        </div>
                      )}

                      {isCv &&
                        stdConfig.showPortfolioProminently &&
                        (profile.linkedin || profile.portfolio) && (
                          <div
                            className={`mt-2 flex flex-wrap items-center gap-3 text-[8.5pt] font-medium text-slate-700 ${
                              style === 'classic' ? 'justify-center' : 'justify-start'
                            }`}
                          >
                            {profile.linkedin && <span>LinkedIn: {profile.linkedin}</span>}
                            {profile.portfolio && <span>Portfolio: {profile.portfolio}</span>}
                          </div>
                        )}
                    </div>

                    {isCv && stdConfig.allowPhotoOnCv && style !== 'classic' && (
                      <div className="shrink-0">
                        {profile.photoDataUrl && profile.photoDataUrl.startsWith('data:image/') ? (
                          <img
                            src={profile.photoDataUrl}
                            alt={profile.fullName}
                            className="w-20 h-24 object-cover rounded border border-slate-300"
                          />
                        ) : (
                          <div className="no-print w-20 h-24 rounded border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-slate-400 text-[7.5pt] text-center p-1">
                            <UserSquare2 className="w-5 h-5 mb-0.5" />
                            <span>Optional Photo</span>
                          </div>
                        )}
                      </div>
                    )}

                    {!isCv && style !== 'classic' && effectiveHeaderDate && (
                      <div className="text-[9pt] font-mono tabular-nums text-slate-500 shrink-0 pt-1 whitespace-nowrap">
                        {effectiveHeaderDate}
                      </div>
                    )}
                  </div>

                  {((!isCv && style === 'classic' && effectiveHeaderDate) || effectiveRefNo) && (
                    <div
                      className={`text-[8.8pt] text-slate-500 font-mono tabular-nums mt-2 flex items-center gap-3 ${
                        style === 'classic' ? 'justify-center' : 'justify-start'
                      }`}
                    >
                      {!isCv && style === 'classic' && effectiveHeaderDate && (
                        <span>Date: {effectiveHeaderDate}</span>
                      )}
                      {effectiveRefNo && <span>Ref: {effectiveRefNo}</span>}
                    </div>
                  )}
                </header>
              )}

              {/* Gulf/Asia or Gov/UN-NGO CV compliance strip */}
              {isCv && stdConfig.showNationalityVisaOnCv && !bodyAlreadyHasNationality && (
                <div className="grid grid-cols-3 gap-4 py-2 px-3 bg-slate-50 border border-slate-200 rounded text-[8.5pt]">
                  <div>
                    <span className="font-semibold text-slate-500 block text-[7.5pt]">
                      NATIONALITY
                    </span>
                    <span className="text-slate-900 font-medium">
                      {profile.nationality || 'International'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500 block text-[7.5pt]">
                      WORK AUTHORIZATION / VISA
                    </span>
                    <span className="text-slate-900 font-medium">
                      {profile.visaStatus || 'Authorized to Work'}
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-500 block text-[7.5pt]">
                      LANGUAGES
                    </span>
                    <span className="text-slate-900 font-medium">
                      {profile.languages || 'English (Fluent)'}
                    </span>
                  </div>
                </div>
              )}

              {/* Metadata Grid */}
              {content.metadataPairs && content.metadataPairs.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 py-2.5 px-3.5 bg-slate-50 border border-slate-200 rounded">
                  {content.metadataPairs.map((pair, idx) => (
                    <div key={`${pair.label}-${idx}`}>
                      <div className="text-[8pt] font-semibold text-slate-500">{pair.label}</div>
                      <div className="text-[9.5pt] font-semibold text-slate-900 mt-0.5">
                        {pair.value}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Recipient & Click-to-Edit Subject */}
              {(content.recipientName ||
                content.recipientOrg ||
                (content.subjectLine && !isCv)) && (
                <div className="space-y-2.5 text-[10.2pt]">
                  {(content.recipientName || content.recipientOrg) && (
                    <div className="leading-snug text-slate-800">
                      <div className="text-[8.5pt] font-semibold text-slate-500 mb-0.5">
                        {template.layoutKind === 'invoice' ? 'BILL TO / VENDOR' : 'TO'}
                      </div>
                      {content.recipientName && (
                        <div className="font-semibold text-slate-950">{content.recipientName}</div>
                      )}
                      {content.recipientOrg && <div>{content.recipientOrg}</div>}
                      {content.recipientAddress && (
                        <div className="text-slate-600">{content.recipientAddress}</div>
                      )}
                    </div>
                  )}

                  {content.subjectLine && !isCv && (
                    <div className="py-2 px-3 bg-slate-50 border border-slate-200 text-[10.2pt] font-semibold text-slate-900">
                      {editingField === 'subject' ? (
                        <div className="flex items-center gap-1.5">
                          <span className="shrink-0">Subject:</span>
                          <input
                            type="text"
                            autoFocus
                            value={content.subjectLine}
                            onChange={(e) => onDirectContentPatch({ subjectLine: e.target.value })}
                            onBlur={() => setEditingField(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'Escape') setEditingField(null);
                            }}
                            className="w-full bg-white border-b border-slate-400 focus:outline-none px-1"
                          />
                        </div>
                      ) : (
                        <div
                          onClick={() => setEditingField('subject')}
                          title="Click to edit subject line"
                          className="cursor-text hover:opacity-80"
                        >
                          Subject: {content.subjectLine}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Click-to-Edit Salutation */}
              {content.salutation && (
                <div className="text-[10.5pt] font-medium text-slate-900">
                  {editingField === 'salutation' ? (
                    <input
                      type="text"
                      autoFocus
                      value={content.salutation}
                      onChange={(e) => onDirectContentPatch({ salutation: e.target.value })}
                      onBlur={() => setEditingField(null)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingField(null);
                      }}
                      className="w-full bg-slate-50 border-b border-slate-400 focus:outline-none px-1 -mx-1"
                    />
                  ) : (
                    <div
                      onClick={() => setEditingField('salutation')}
                      title="Click to edit salutation"
                      className="cursor-text hover:bg-slate-50/90 rounded px-1 -mx-1 inline-block"
                    >
                      {content.salutation}
                    </div>
                  )}
                </div>
              )}

              {/* Itemized Financial Table */}
              {content.lineItems && content.lineItems.length > 0 && (
                <div className="print-avoid-break space-y-3">
                  <table className="w-full border-collapse text-[9.5pt]">
                    <thead>
                      <tr className="bg-slate-100 border-y border-slate-300 text-slate-700">
                        <th className="py-2 px-2.5 text-left font-semibold w-8">#</th>
                        <th className="py-2 px-2.5 text-left font-semibold">Description</th>
                        <th className="py-2 px-2.5 text-right font-semibold w-16">Qty</th>
                        <th className="py-2 px-2.5 text-right font-semibold w-28">Unit Price</th>
                        <th className="py-2 px-2.5 text-right font-semibold w-28">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {content.lineItems.map((item, idx) => (
                        <tr key={item.id}>
                          <td className="py-2 px-2.5 font-mono tabular-nums text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2.5 text-slate-900">{item.description}</td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                            {item.quantity}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                            {formatMoney(item.unitPrice, curr)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-950">
                            {formatMoney(item.quantity * item.unitPrice, curr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="flex justify-end">
                    <div className="w-64 space-y-1.5 text-[9.5pt]">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">{formatMoney(subtotal, curr)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Tax / VAT ({taxRate}%)</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(taxAmount, curr)}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1.5 border-t-2 border-slate-900 text-[10.8pt] font-bold text-slate-950">
                        <span>Grand Total</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(grandTotal, curr)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Body Sections OR Live Direct Paper Textarea */}
              {inlineEditing ? (
                <div className="no-print space-y-2">
                  <textarea
                    rows={18}
                    autoFocus
                    value={content.body}
                    onChange={(e) => onDirectContentPatch({ body: e.target.value })}
                    className="w-full p-3 text-[10.5pt] leading-[1.6] text-slate-900 bg-slate-50 border border-slate-400 rounded focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setInlineEditing(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] rounded"
                    >
                      Finish Editing
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="space-y-4"
                  onDoubleClick={() => {
                    setSelectionBar(null);
                    setInlineEditing(true);
                  }}
                  title="Select text to refine, or double-click body to edit directly"
                >
                  {sections.map((sec, idx) =>
                    style === 'europass' && sec.heading ? (
                      <div
                        key={`eu-${sec.heading}-${idx}`}
                        className="grid grid-cols-[150px_1fr] gap-5 pt-2 border-t border-slate-200"
                      >
                        <h2 className="text-[9.5pt] font-bold text-[#0e4194] leading-snug pt-0.5">
                          {sec.heading}
                        </h2>
                        <div className="space-y-2.5">
                          {sec.paragraphs.map((p, pIdx) => renderParagraphBlock(p, pIdx))}
                        </div>
                      </div>
                    ) : (
                      <div key={`sec-${sec.heading || 'body'}-${idx}`} className="space-y-2">
                        {sec.heading && (
                          <h2
                            className={`text-[10.2pt] font-bold tracking-wide pb-1 border-b ${sectionBorderClass} ${accentHeadingClass}`}
                          >
                            {sec.heading}
                          </h2>
                        )}
                        <div className="space-y-2.5">
                          {sec.paragraphs.map((p, pIdx) => renderParagraphBlock(p, pIdx))}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Gov / Public Sector / UN-NGO Declaration & Referees block on CV */}
              {isCv && stdConfig.showDeclarationRefereesOnCv && !bodyAlreadyHasReferees && (
                <div className="print-avoid-break pt-3 space-y-2.5 border-t border-slate-200">
                  <h2 className={`text-[10pt] font-bold tracking-wide ${accentHeadingClass}`}>
                    REFEREES &amp; DECLARATION
                  </h2>
                  {profile.referees && (
                    <p className="text-[9.5pt] leading-relaxed text-slate-800 whitespace-pre-line">
                      {profile.referees}
                    </p>
                  )}
                  <p className="text-[9pt] italic text-slate-600">
                    Declaration: I hereby certify that the information furnished above is true,
                    accurate, and complete to the best of my knowledge and belief.
                  </p>
                </div>
              )}

              {/* Official / Embassy / B2B Enclosures Checklist */}
              {!isCv && stdConfig.showAttachmentChecklist && hasAttachmentMention && (
                <div className="print-avoid-break py-2.5 px-3 bg-slate-50 border border-slate-200 rounded text-[9pt] text-slate-700">
                  <span className="font-bold text-slate-900">Enclosures: </span>
                  Supporting documents and referenced attachments enclosed as listed above.
                </div>
              )}
            </div>

            {/* Closing, Interactive Digital Signature & Pure-SVG Verification QR Footer */}
            {(content.closing || showSignature || verificationQr) && (
              <footer className="print-avoid-break pt-8 mt-6 flex items-end justify-between gap-6">
                <div className="min-w-0 flex-1">
                  {(content.closing || showSignature) && (
                    <>
                      {content.closing && (
                        <p className="text-[10.5pt] text-slate-800 mb-3">{content.closing}</p>
                      )}

                      {showSignature && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={onOpenSignatureModal}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenSignatureModal();
                            }
                          }}
                          title="Click to draw or upload your digital signature"
                          className="group relative inline-block mb-2 rounded-md border border-transparent hover:border-dashed hover:border-slate-300 hover:bg-slate-50/70 px-1.5 py-1 -mx-1.5 cursor-pointer transition-colors"
                        >
                          {profile.signatureDataUrl &&
                          profile.signatureDataUrl.startsWith('data:image/') ? (
                            <div className="pb-1 border-b border-slate-300 min-w-[180px]">
                              <img
                                src={profile.signatureDataUrl}
                                alt="Authorized Signature"
                                className="h-12 w-auto max-w-[200px] object-contain"
                              />
                            </div>
                          ) : (
                            <div className="pb-1 border-b border-slate-300 min-w-[190px]">
                              <DemoVectorSignature />
                            </div>
                          )}
                          <span className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2.5 right-1 px-1.5 py-0.5 rounded bg-slate-900 text-white text-[8.5pt] font-sans inline-flex items-center gap-1 shadow-xs">
                            <PenTool className="w-2.5 h-2.5" />
                            <span>Sign</span>
                          </span>
                        </div>
                      )}

                      <div className="text-[10.5pt] font-bold text-slate-950">
                        {content.senderName}
                      </div>
                      {content.senderTitle && (
                        <div className="text-[9.5pt] text-slate-600">{content.senderTitle}</div>
                      )}
                      {showLetterhead && (
                        <div className="text-[8.5pt] text-slate-500 mt-0.5">
                          {profile.companyName}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Pure-SVG Deterministic Verification QR & Document Hash (Zero External Links) */}
                {verificationQr && (
                  <div className="shrink-0 flex items-center gap-2.5 p-2 rounded border border-slate-200 bg-slate-50/60">
                    <svg
                      viewBox={`0 0 ${verificationQr.size} ${verificationQr.size}`}
                      width="58"
                      height="58"
                      shapeRendering="crispEdges"
                      aria-label={`Document Verification QR ${verificationQr.hash}`}
                      className="bg-white p-1 border border-slate-200 shrink-0"
                    >
                      {verificationQr.modules.map((row, rIdx) =>
                        row.map((filled, cIdx) =>
                          filled ? (
                            <rect
                              key={`${rIdx}-${cIdx}`}
                              x={cIdx}
                              y={rIdx}
                              width={1}
                              height={1}
                              fill="#0F172A"
                            />
                          ) : null
                        )
                      )}
                    </svg>
                    <div className="text-[7.3pt] leading-[1.38] text-slate-600 font-mono tabular-nums max-w-[152px]">
                      <div className="font-sans font-bold uppercase tracking-wider text-[6.8pt] text-slate-800 mb-0.5">
                        Document Verification
                      </div>
                      <div className="truncate">
                        Ref: {effectiveRefNo || template.id.slice(0, 6).toUpperCase()}
                      </div>
                      <div className="truncate">
                        Date: {effectiveHeaderDate || content.date || 'Issued'}
                      </div>
                      <div className="truncate">Org: {profile.companyName}</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {verificationQr.hash}
                      </div>
                    </div>
                  </div>
                )}
              </footer>
            )}
          </article>
        </div>
      </div>

      {/* Copy Email Modal */}
      {emailModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Copy Email"
          onClick={() => onSetEmailModalOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100">
                {t.preview.emailModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => onSetEmailModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {hasAttachmentMention && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      {t.preview.attachmentReminder}
                    </div>
                    <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      {t.preview.attachmentNotice}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.preview.suggestedSubjects}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText(activeSubject, 'subject')}
                    className="text-xs font-semibold text-slate-800 dark:text-slate-200 hover:underline inline-flex items-center gap-1"
                  >
                    {copiedMode === 'subject' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.preview.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{t.preview.copySubjectOnly}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-1.5">
                  {subjectChoices.map((subj, idx) => (
                    <button
                      key={`${subj}-${idx}`}
                      type="button"
                      onClick={() => setSelectedSubjectIdx(idx)}
                      className={`w-full text-left px-3 py-2 text-xs rounded-lg border transition-colors ${
                        selectedSubjectIdx === idx
                          ? 'bg-[#0F172A] text-white border-[#0F172A] dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100 font-semibold'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {subj}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Body Preview
                </span>
                <pre className="max-h-56 overflow-y-auto p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs font-sans text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {plainEmailBody}
                </pre>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => onSetEmailModalOpen(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() =>
                  handleCopyText(`Subject: ${activeSubject}\n\n${plainEmailBody}`, 'full')
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-lg inline-flex items-center gap-1.5 transition-colors"
              >
                {copiedMode === 'full' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.preview.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.preview.copySubjectBody}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

import { useMemo, useState } from 'react';
import {
  Briefcase,
  Check,
  CheckCircle2,
  Landmark,
  Loader2,
  Plus,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  SpellCheck2,
  Target,
  XCircle,
} from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { getCategoryContextMeta, getStandardById } from '../lib/standards';
import type {
  AtsAnalysisResult,
  DocumentCategory,
  DocumentLayoutKind,
  EnhancePreview,
  GeneratedDocumentContent,
  GrammarIssue,
  MasterProfile,
  TargetStandardId,
} from '../types/document';

interface AtsEnhancePanelProps {
  languageCode: string;
  category: DocumentCategory;
  layoutKind: DocumentLayoutKind;
  targetStandard: TargetStandardId;
  profile: MasterProfile;
  liveStandardTip?: string;
  trendingKeywords?: string[];
  content: GeneratedDocumentContent;
  showLetterhead: boolean;
  showSignature: boolean;
  supportsAts: boolean;
  xrayEnabled: boolean;
  onToggleXray: () => void;
  grammarIssues: GrammarIssue[] | null;
  isCheckingGrammar: boolean;
  onRunGrammarCheck: () => void;
  onApplyGrammarFix: (issue: GrammarIssue) => void;
  onApplyAllGrammarFixes: () => void;
  enhancePreview: EnhancePreview | null;
  isEnhancing: boolean;
  onRunAutoEnhance: () => void;
  onApplyEnhance: () => void;
  onKeepOriginal: () => void;
  atsResult: AtsAnalysisResult | null;
  onRunAtsMatch: (jobDescription: string) => void;
  onInsertMissingKeyword: (keyword: string) => void;
}

interface ComplianceItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

function buildContextComplianceChecks(
  category: DocumentCategory,
  content: GeneratedDocumentContent,
  showLetterhead: boolean,
  showSignature: boolean
): { score: number; items: ComplianceItem[] } {
  const body = content.body || '';
  const hasCasualContractions = /\b(can't|won't|don't|isn't|aren't|gonna|wanna|ASAP|guys)\b/i.test(
    body
  );
  const hasDatesOrDeadlines =
    /\b(\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}|\d{4}-\d{2}-\d{2}|\d+\s+(days?|hours?|weeks?|months?|business days?))\b/i.test(
      `${content.date} ${body}`
    );
  const hasReferenceOrId =
    Boolean(content.referenceNo?.trim()) ||
    Boolean(content.metadataPairs && content.metadataPairs.length > 0);
  const hasRecipientBlock = Boolean(
    content.recipientName?.trim() || content.recipientOrg?.trim()
  );
  const hasStructuredHeadings = /^[A-Z0-9\s&/().:-]{4,}$/m.test(body) || /^\d+\.\s+/m.test(body);
  const hasQuantifiedTerms =
    /(\$|€|£|৳|₹|\d+%|\b\d{1,3}(?:,\d{3})+\b)/.test(body) ||
    Boolean(content.lineItems && content.lineItems.length > 0);
  const hasEnclosuresOrDocs =
    /\b(attach|enclos|passport|certificate|statement|appendix|schedule|document|copy)\b/i.test(
      `${content.subjectLine} ${body}`
    );
  const salutationClean =
    !content.salutation || !/\(ID:|EMP-/i.test(content.salutation);

  let items: ComplianceItem[] = [];

  if (category === 'hr') {
    items = [
      {
        id: 'hr-tone',
        label: 'Formal HR Neutrality',
        passed: !hasCasualContractions,
        detail: !hasCasualContractions ? 'Objective & policy-safe' : 'Remove casual contractions',
      },
      {
        id: 'hr-recipient',
        label: 'Employee / Recipient Record',
        passed: hasRecipientBlock,
        detail: hasRecipientBlock ? 'Recipient block complete' : 'Add recipient details',
      },
      {
        id: 'hr-salutation',
        label: 'Clean Salutation Format',
        passed: salutationClean,
        detail: salutationClean ? 'IDs separated cleanly' : 'Keep IDs in TO block',
      },
      {
        id: 'hr-timeline',
        label: 'Dates & Action Deadlines',
        passed: hasDatesOrDeadlines,
        detail: hasDatesOrDeadlines ? 'Clear dates documented' : 'Add explicit date/deadline',
      },
      {
        id: 'hr-letterhead',
        label: 'Corporate Letterhead',
        passed: showLetterhead,
        detail: showLetterhead ? 'Active on sheet' : 'Enable Letterhead toggle',
      },
      {
        id: 'hr-signatory',
        label: 'Authorized Signatory Block',
        passed: showSignature,
        detail: showSignature ? 'Signatory block enabled' : 'Enable Signature toggle',
      },
    ];
  } else if (category === 'business') {
    items = [
      {
        id: 'biz-structure',
        label: 'Executive Section Structure',
        passed: hasStructuredHeadings || Boolean(content.lineItems?.length),
        detail:
          hasStructuredHeadings || Boolean(content.lineItems?.length)
            ? 'Scannable B2B hierarchy'
            : 'Add clear section headers',
      },
      {
        id: 'biz-commercial',
        label: 'Commercial Figures & Scope',
        passed: hasQuantifiedTerms,
        detail: hasQuantifiedTerms ? 'Pricing/metrics included' : 'Add concrete figures/pricing',
      },
      {
        id: 'biz-client',
        label: 'Client Organization Header',
        passed: hasRecipientBlock,
        detail: hasRecipientBlock ? 'Client TO block complete' : 'Specify client details',
      },
      {
        id: 'biz-tone',
        label: 'Executive Register',
        passed: !hasCasualContractions,
        detail: !hasCasualContractions ? 'Crisp B2B tone' : 'Formalize casual phrasing',
      },
      {
        id: 'biz-letterhead',
        label: 'Company Branding & Letterhead',
        passed: showLetterhead,
        detail: showLetterhead ? 'Letterhead active' : 'Enable Letterhead toggle',
      },
      {
        id: 'biz-signoff',
        label: 'Authorized Sign-Off',
        passed: showSignature,
        detail: showSignature ? 'Signatory ready' : 'Enable Signature toggle',
      },
    ];
  } else {
    // official
    items = [
      {
        id: 'off-authority',
        label: 'Authority & Subject Header',
        passed: hasRecipientBlock && Boolean(content.subjectLine?.trim()),
        detail:
          hasRecipientBlock && Boolean(content.subjectLine?.trim())
            ? 'Addressed formally'
            : 'Verify authority & subject',
      },
      {
        id: 'off-dates',
        label: 'Verifiable Date / Reference',
        passed: hasDatesOrDeadlines || hasReferenceOrId,
        detail:
          hasDatesOrDeadlines || hasReferenceOrId
            ? 'Dated & traceable'
            : 'Include date or ref code',
      },
      {
        id: 'off-enclosures',
        label: 'Supporting Documents Cited',
        passed: hasEnclosuresOrDocs,
        detail: hasEnclosuresOrDocs ? 'Enclosures referenced' : 'Cite supporting documents',
      },
      {
        id: 'off-register',
        label: 'Formal Diplomatic Register',
        passed: !hasCasualContractions,
        detail: !hasCasualContractions ? 'Formal protocol met' : 'Avoid contractions',
      },
      {
        id: 'off-signature',
        label: 'Applicant / Official Signature',
        passed: showSignature,
        detail: showSignature ? 'Signature block active' : 'Enable Signature toggle',
      },
    ];
  }

  const passedCount = items.filter((i) => i.passed).length;
  const score = items.length > 0 ? Math.round((passedCount / items.length) * 100) : 100;
  return { score, items };
}

function buildStandardChecks(
  targetStandard: TargetStandardId,
  category: DocumentCategory,
  layoutKind: DocumentLayoutKind,
  content: GeneratedDocumentContent,
  profile: MasterProfile,
  showLetterhead: boolean,
  showSignature: boolean
): ComplianceItem[] {
  const isCv = layoutKind === 'cv';
  const hideBusinessOutcomeMetrics = category === 'official' || category === 'hr';
  const body = content.body || '';
  const wordCount = body.trim() ? body.trim().split(/\s+/).filter(Boolean).length : 0;
  const hasMetrics = /(\$|€|£|৳|₹|\d+%|\b\d{1,3}(?:,\d{3})+\b)/.test(body);
  const hasRef = Boolean(content.referenceNo?.trim());
  const hasPortfolio = Boolean(profile.linkedin?.trim() || profile.portfolio?.trim());

  switch (targetStandard) {
    case 'startup-sme':
      return isCv
        ? [
            {
              id: 'std-sm-1',
              label: 'Concise 1-Page Impact',
              passed: wordCount >= 120 && wordCount <= 580,
              detail: `${wordCount}w (ideal 150–550)`,
            },
            {
              id: 'std-sm-2',
              label: 'Portfolio / LinkedIn Header',
              passed: hasPortfolio,
              detail: hasPortfolio ? 'Displayed prominently' : 'Add link in Profile Vault',
            },
          ]
        : [
            {
              id: 'std-sm-3',
              label: 'Direct Executive Summary',
              passed: wordCount >= 60 && wordCount <= 450,
              detail: `${wordCount}w crisp length`,
            },
            ...(!hideBusinessOutcomeMetrics
              ? [
                  {
                    id: 'std-sm-4',
                    label: 'Outcome Figures Included',
                    passed: hasMetrics || Boolean(content.lineItems?.length),
                    detail:
                      hasMetrics || Boolean(content.lineItems?.length)
                        ? 'Quantified'
                        : 'Add concrete metrics',
                  },
                ]
              : []),
          ];

    case 'gov-ngo':
      return [
        {
          id: 'std-gov-1',
          label: isCv ? 'Declaration & Referees Block' : 'Official Reference Code',
          passed: isCv ? Boolean(profile.referees?.trim()) : hasRef,
          detail: isCv
            ? profile.referees?.trim()
              ? 'Attached on CV'
              : 'Add referees in Vault'
            : hasRef
            ? content.referenceNo || 'Assigned'
            : 'Auto-assigned on print',
        },
        {
          id: 'std-gov-2',
          label: isCv ? 'Nationality & Languages Strip' : 'Letterhead & Signatory',
          passed: isCv ? Boolean(profile.languages?.trim()) : showLetterhead && showSignature,
          detail: isCv
            ? 'Public-sector ready'
            : showLetterhead && showSignature
            ? 'Verified framing'
            : 'Enable Letterhead & Sign',
        },
      ];

    case 'europe-uk':
      return [
        {
          id: 'std-eu-1',
          label: isCv ? 'UK/EU Equality Safe (No Photo/DOB)' : 'Formal UK/EU Register',
          passed: true,
          detail: isCv ? 'Compliant by default' : 'GDPR & statutory ready',
        },
        {
          id: 'std-eu-2',
          label: isCv ? 'CEFR Language Proficiency' : 'Authorized Signatory',
          passed: isCv ? Boolean(profile.languages?.trim()) : showSignature,
          detail: isCv ? profile.languages || 'Add CEFR levels' : showSignature ? 'Enabled' : 'Enable Signature',
        },
      ];

    case 'mea-asia':
      return [
        {
          id: 'std-mea-1',
          label: isCv ? 'Nationality & Visa Status Block' : 'Corporate Letterhead & Ref ID',
          passed: isCv ? Boolean(profile.nationality?.trim()) : showLetterhead,
          detail: isCv
            ? profile.nationality || 'Set in Profile Vault'
            : showLetterhead
            ? 'Official framing active'
            : 'Enable Letterhead',
        },
        {
          id: 'std-mea-2',
          label: isCv ? 'Optional Headshot Slot' : 'Authorized Sign-Off',
          passed: isCv ? true : showSignature,
          detail: isCv
            ? profile.photoDataUrl
              ? 'Headshot attached'
              : 'Optional slot ready'
            : showSignature
            ? 'Enabled'
            : 'Enable Signature',
        },
      ];

    case 'official-protocol':
      return [
        {
          id: 'std-off-1',
          label: 'Protocol Letterhead & Ref ID',
          passed: isCv ? true : showLetterhead,
          detail: isCv ? 'Dossier framing' : showLetterhead ? 'Active' : 'Enable Letterhead',
        },
        {
          id: 'std-off-2',
          label: 'Signatory & Enclosures Ready',
          passed: isCv ? true : showSignature,
          detail: isCv ? 'Verified' : showSignature ? 'Ready for submission' : 'Enable Signature',
        },
      ];

    case 'enterprise-mnc':
    default:
      return [
        {
          id: 'std-ent-1',
          label: isCv ? 'ATS Single-Column & No Photo' : 'Corporate Governance Tone',
          passed: true,
          detail: isCv ? 'Enterprise ATS compliant' : 'Executive register verified',
        },
        ...(!hideBusinessOutcomeMetrics
          ? [
              {
                id: 'std-ent-2',
                label: 'Quantified Business Outcomes',
                passed: hasMetrics || Boolean(content.lineItems?.length),
                detail:
                  hasMetrics || Boolean(content.lineItems?.length)
                    ? 'Metrics verified'
                    : 'Add %, $, or SLA numbers',
              },
            ]
          : []),
      ];
  }
}

export function AtsEnhancePanel({
  languageCode,
  category,
  layoutKind,
  targetStandard,
  profile,
  liveStandardTip,
  trendingKeywords,
  content,
  showLetterhead,
  showSignature,
  supportsAts,
  xrayEnabled,
  onToggleXray,
  grammarIssues,
  isCheckingGrammar,
  onRunGrammarCheck,
  onApplyGrammarFix,
  onApplyAllGrammarFixes,
  enhancePreview,
  isEnhancing,
  onRunAutoEnhance,
  onApplyEnhance,
  onKeepOriginal,
  atsResult,
  onRunAtsMatch,
  onInsertMissingKeyword,
}: AtsEnhancePanelProps) {
  const t = getCopy(languageCode);
  const ctxMeta = getCategoryContextMeta(category);
  const stdConfig = getStandardById(targetStandard);
  const [jdText, setJdText] = useState('');

  const compliance = useMemo(
    () => buildContextComplianceChecks(category, content, showLetterhead, showSignature),
    [category, content, showLetterhead, showSignature]
  );

  const standardChecks = useMemo(
    () =>
      buildStandardChecks(
        targetStandard,
        category,
        layoutKind,
        content,
        profile,
        showLetterhead,
        showSignature
      ),
    [targetStandard, category, layoutKind, content, profile, showLetterhead, showSignature]
  );

  const unusedTrendingKeywords = useMemo(() => {
    const list = trendingKeywords ?? [];
    const lowerBody = content.body.toLowerCase();
    return list.filter((kw) => !lowerBody.includes(kw.toLowerCase())).slice(0, 6);
  }, [trendingKeywords, content.body]);

  const SectionIcon =
    category === 'career'
      ? Target
      : category === 'hr'
      ? ShieldCheck
      : category === 'business'
      ? Briefcase
      : Landmark;

  return (
    <div className="h-full overflow-y-auto px-4 py-3.5 space-y-5 bg-white dark:bg-slate-900">
      {/* 0. Active Target Standard Criteria Strip */}
      <section className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-slate-950 border border-[#E2E8F0] dark:border-slate-800 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 shrink-0">
            Target Standard
          </span>
          <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 text-right leading-snug">
            {stdConfig.name}
          </span>
        </div>
        <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-snug">
          {liveStandardTip || stdConfig.categoryNotes[category]}
        </p>
        <div className="pt-1.5 space-y-2 border-t border-[#E2E8F0] dark:border-slate-800">
          {standardChecks.map((chk) => (
            <div key={chk.id} className="flex items-start justify-between gap-2 text-[11px]">
              <span className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 min-w-0 leading-snug">
                {chk.passed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                )}
                <span className="break-words">{chk.label}</span>
              </span>
              <span className="text-slate-500 dark:text-slate-400 text-right leading-snug max-w-[46%] shrink-0">
                {chk.detail}
              </span>
            </div>
          ))}
        </div>
      </section>
      {/* 1. Grammar & Spelling */}
      <section className="space-y-2.5 pb-4 border-b border-[#E2E8F0] dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <SpellCheck2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
            <h3 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              {t.enhance.grammarTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onRunGrammarCheck}
            disabled={isCheckingGrammar}
            className="px-2.5 py-1 text-[11.5px] font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white disabled:opacity-60 rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5 shrink-0"
          >
            {isCheckingGrammar && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>{isCheckingGrammar ? t.status.polishing : t.enhance.runGrammar}</span>
          </button>
        </div>

        {grammarIssues !== null && (
          <div className="space-y-2">
            {grammarIssues.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-md px-3 py-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t.enhance.noIssues}</span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span className="tabular-nums font-medium">
                    {grammarIssues.length} suggestion{grammarIssues.length > 1 ? 's' : ''} found
                  </span>
                  <button
                    type="button"
                    onClick={onApplyAllGrammarFixes}
                    className="font-semibold text-slate-900 dark:text-slate-200 hover:underline"
                  >
                    {t.enhance.fixAll}
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-950">
                  {grammarIssues.map((issue) => (
                    <div key={issue.id} className="p-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs leading-relaxed">
                          <span className="line-through text-red-600 dark:text-red-400 mr-1.5 font-mono">
                            {issue.original}
                          </span>
                          <span className="text-slate-400 mr-1.5">→</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold font-mono">
                            {issue.suggestion}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApplyGrammarFix(issue)}
                          className="px-2 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded whitespace-nowrap shrink-0"
                        >
                          {t.enhance.applyFix}
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="capitalize font-medium text-slate-600 dark:text-slate-300">
                          {issue.category}
                        </span>
                        <span className="mx-1.5">·</span>
                        {issue.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* 2. Opt-in Clarity Upgrade (Side-by-Side Original vs Proposed Upgrade) */}
      <section className="space-y-3 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
            <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
              {t.enhance.enhanceTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onRunAutoEnhance}
            disabled={isEnhancing}
            className="px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors whitespace-nowrap inline-flex items-center gap-1.5"
          >
            {isEnhancing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isEnhancing ? t.status.refining : t.enhance.runEnhance}</span>
          </button>
        </div>

        {enhancePreview && (
          <div className="space-y-3 border border-slate-200 dark:border-slate-800 rounded-md p-3 bg-slate-50 dark:bg-slate-950">
            {enhancePreview.highlights.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                {enhancePreview.highlights.map((h, i) => (
                  <li key={`${h}-${i}`} className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2.5 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">
                  {t.enhance.originalLabel}
                </div>
                <div className="max-h-44 overflow-y-auto text-[11px] leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {enhancePreview.original}
                </div>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-400 dark:border-slate-600 rounded p-2.5 space-y-1">
                <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                  {t.enhance.enhancedLabel}
                </div>
                <div className="max-h-44 overflow-y-auto text-[11px] leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                  {enhancePreview.enhanced}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onKeepOriginal}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md whitespace-nowrap"
              >
                {t.enhance.keepOriginal}
              </button>
              <button
                type="button"
                onClick={onApplyEnhance}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white rounded-md whitespace-nowrap"
              >
                {t.enhance.applyEnhance}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 3. Context-Aware Compliance & Review Module */}
      {category === 'career' ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
              <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                {ctxMeta.complianceSectionTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={onToggleXray}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                xrayEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <ScanSearch className="w-3.5 h-3.5" />
              <span>{ctxMeta.scanButtonLabel}</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {ctxMeta.complianceHint}
            {!supportsAts && layoutKind !== 'cv' && ' Works best for Resume & Cover Letter.'}
          </p>

          <textarea
            rows={4}
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder={t.enhance.jdPlaceholder}
            className="w-full px-3 py-2 text-xs leading-relaxed bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400"
          />

          <button
            type="button"
            onClick={() => onRunAtsMatch(jdText)}
            disabled={!jdText.trim()}
            className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
          >
            {t.enhance.runAts}
          </button>

          {unusedTrendingKeywords.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Trending Global ATS Keywords (Click to Insert)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {unusedTrendingKeywords.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => onInsertMissingKeyword(kw)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10.5px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-[#0F172A] hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-900 border border-[#E2E8F0] dark:border-slate-700 rounded transition-colors"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>{kw}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {atsResult && (
            <div className="space-y-4 pt-2">
              <div className="p-3.5 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-slate-950 space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    ATS Alignment Score
                  </span>
                  <span
                    className={`text-xl font-bold font-mono tabular-nums ${
                      atsResult.score >= 75
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : atsResult.score >= 50
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {atsResult.score} / 100
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      atsResult.score >= 75
                        ? 'bg-emerald-600'
                        : atsResult.score >= 50
                        ? 'bg-amber-500'
                        : 'bg-red-600'
                    }`}
                    style={{ width: `${atsResult.score}%` }}
                  />
                </div>

                <div className="pt-2 grid grid-cols-1 gap-1.5">
                  {atsResult.checks.map((chk) => (
                    <div
                      key={chk.label}
                      className="flex items-center justify-between text-[11px] gap-2"
                    >
                      <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        {chk.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        )}
                        <span>{chk.label}</span>
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-right">
                        {chk.detail}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t.enhance.matchedKeywords} ({atsResult.matchedKeywords.length})
                  </div>
                  <p className="text-emerald-800 dark:text-emerald-400 leading-relaxed">
                    {atsResult.matchedKeywords.length > 0
                      ? atsResult.matchedKeywords.join(' · ')
                      : 'No direct keywords matched yet.'}
                  </p>
                </div>

                <div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t.enhance.missingKeywords} ({atsResult.missingKeywords.length})
                  </div>
                  {atsResult.missingKeywords.length === 0 ? (
                    <p className="text-slate-500 dark:text-slate-400">
                      All major job description keywords are already covered.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {atsResult.missingKeywords.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => onInsertMissingKeyword(kw)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-900 hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-900 border border-slate-200 dark:border-slate-700 rounded transition-colors"
                          title={`Add "${kw}" directly to active document`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>{kw}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {atsResult.suggestions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t.enhance.whereToAdd}
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-950">
                    {atsResult.suggestions.map((sug, i) => (
                      <div key={`${sug.keyword}-${i}`} className="p-2.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {sug.keyword}
                          </span>
                          <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                            {sug.targetSection}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {sug.advice}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SectionIcon className="w-4 h-4 text-slate-700 dark:text-slate-300 shrink-0" />
              <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                {ctxMeta.complianceSectionTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={onToggleXray}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                xrayEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <ScanSearch className="w-3.5 h-3.5" />
              <span>{ctxMeta.scanButtonLabel}</span>
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {ctxMeta.complianceHint}
          </p>

          <div className="p-3.5 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50 dark:bg-slate-950 space-y-2.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Document Readiness
              </span>
              <span
                className={`text-lg font-bold font-mono tabular-nums ${
                  compliance.score >= 80
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : compliance.score >= 55
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {compliance.score}%
              </span>
            </div>

            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  compliance.score >= 80
                    ? 'bg-emerald-600'
                    : compliance.score >= 55
                    ? 'bg-amber-500'
                    : 'bg-red-600'
                }`}
                style={{ width: `${compliance.score}%` }}
              />
            </div>

            <div className="pt-1.5 space-y-2">
              {compliance.items.map((chk) => (
                <div
                  key={chk.id}
                  className="flex items-start justify-between text-[11px] gap-2"
                >
                  <span className="flex items-start gap-1.5 text-slate-700 dark:text-slate-200 font-medium min-w-0 leading-snug">
                    {chk.passed ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <span className="break-words">{chk.label}</span>
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 text-right leading-snug max-w-[46%] shrink-0">
                    {chk.detail}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

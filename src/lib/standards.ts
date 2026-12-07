import type {
  DocumentCategory,
  DocumentLayoutKind,
  PaperTemplateStyle,
  TargetStandardId,
} from '../types/document';

export interface TargetStandardConfig {
  id: TargetStandardId;
  name: string;
  shortName: string;
  summary: string;
  recommendedCvStyle: PaperTemplateStyle;
  recommendedLetterStyle: PaperTemplateStyle;
  allowPhotoOnCv: boolean;
  showNationalityVisaOnCv: boolean;
  showDeclarationRefereesOnCv: boolean;
  showPortfolioProminently: boolean;
  enforceReferenceCode: boolean;
  enforceLetterheadOnOfficial: boolean;
  enforceSignatureOnOfficial: boolean;
  showAttachmentChecklist: boolean;
  guidanceNote: string;
  categoryNotes: Record<DocumentCategory, string>;
}

export interface CategoryContextMeta {
  reviewTabLabel: string;
  reviewTabLabelBn: string;
  scanButtonLabel: string;
  complianceSectionTitle: string;
  complianceHint: string;
  topHintDefault: string;
}

export const CATEGORY_CONTEXT_META: Record<DocumentCategory, CategoryContextMeta> = {
  career: {
    reviewTabLabel: 'ATS & Check',
    reviewTabLabelBn: 'এটিএস ও চেক',
    scanButtonLabel: 'ATS X-Ray',
    complianceSectionTitle: 'ATS Score & Keyword Match',
    complianceHint:
      'Paste a job description to score keyword coverage, recruiter scannability, and action-verb strength.',
    topHintDefault: 'ATS & recruiter compliance rules active',
  },
  hr: {
    reviewTabLabel: 'HR & Tone',
    reviewTabLabelBn: 'এইচআর ও টোন',
    scanButtonLabel: 'Tone Scan',
    complianceSectionTitle: 'Policy Compliance & Formal Tone',
    complianceHint:
      'Verifies formal neutrality, employee reference details, deadlines, and authorized signatory structure.',
    topHintDefault: 'Formal HR & policy compliance structure',
  },
  business: {
    reviewTabLabel: 'Client Check',
    reviewTabLabelBn: 'ক্লায়েন্ট চেক',
    scanButtonLabel: 'Clarity Scan',
    complianceSectionTitle: 'Executive Clarity & Deal Readiness',
    complianceHint:
      'Checks commercial clarity, measurable deliverables, payment/scope terms, and executive register.',
    topHintDefault: 'Executive B2B clarity & deal readiness',
  },
  official: {
    reviewTabLabel: 'Protocol',
    reviewTabLabelBn: 'প্রোটোকল',
    scanButtonLabel: 'Protocol Scan',
    complianceSectionTitle: 'Protocol & Attachment Completeness',
    complianceHint:
      'Checks formal salutation, verifiable dates, reference numbers, enclosures, and official signatory formatting.',
    topHintDefault: 'Embassy & formal authority protocol',
  },
};

export const TARGET_STANDARDS: TargetStandardConfig[] = [
  {
    id: 'enterprise-mnc',
    name: 'Enterprise & MNC',
    shortName: 'Enterprise / MNC',
    summary: 'Structured corporate compliance with crisp executive clarity',
    recommendedCvStyle: 'minimal',
    recommendedLetterStyle: 'modern',
    allowPhotoOnCv: false,
    showNationalityVisaOnCv: false,
    showDeclarationRefereesOnCv: false,
    showPortfolioProminently: false,
    enforceReferenceCode: false,
    enforceLetterheadOnOfficial: true,
    enforceSignatureOnOfficial: true,
    showAttachmentChecklist: false,
    guidanceNote: 'ATS-strict single column · No headshot · Quantified metrics',
    categoryNotes: {
      career: 'ATS-strict single column · No headshot · Quantified metrics',
      hr: 'Formal enterprise HR compliance · Policy neutrality · Signatory block',
      business: 'Enterprise B2B executive format · Clear scope, SLAs & pricing',
      official: 'Formal corporate protocol · Verifiable dates & official letterhead',
    },
  },
  {
    id: 'startup-sme',
    name: 'Startup & Modern SME',
    shortName: 'Startup / SME',
    summary: 'Concise, modern formatting built for fast executive reading',
    recommendedCvStyle: 'modern',
    recommendedLetterStyle: 'minimal',
    allowPhotoOnCv: false,
    showNationalityVisaOnCv: false,
    showDeclarationRefereesOnCv: false,
    showPortfolioProminently: true,
    enforceReferenceCode: false,
    enforceLetterheadOnOfficial: false,
    enforceSignatureOnOfficial: false,
    showAttachmentChecklist: false,
    guidanceNote: 'Concise 1-page focus · Portfolio & LinkedIn highlighted',
    categoryNotes: {
      career: 'Concise 1-page focus · Portfolio & LinkedIn highlighted at top',
      hr: 'Direct modern HR tone · Clear terms without unnecessary bureaucracy',
      business: 'Lean client proposal format · High-impact executive summary first',
      official: 'Clear structured application · Direct purpose and supporting list',
    },
  },
  {
    id: 'gov-ngo',
    name: 'Government & Public Sector / UN-NGO',
    shortName: 'Gov / UN-NGO',
    summary: 'Detailed formal structure with reference codes and verification blocks',
    recommendedCvStyle: 'classic',
    recommendedLetterStyle: 'classic',
    allowPhotoOnCv: false,
    showNationalityVisaOnCv: true,
    showDeclarationRefereesOnCv: true,
    showPortfolioProminently: false,
    enforceReferenceCode: true,
    enforceLetterheadOnOfficial: true,
    enforceSignatureOnOfficial: true,
    showAttachmentChecklist: true,
    guidanceNote: 'Detailed formal structure · Reference IDs · Declaration & Referees',
    categoryNotes: {
      career: 'Formal public-sector CV · Detailed history · Declaration & Referees',
      hr: 'Public-sector HR protocol · Reference code · Formal record & enclosures',
      business: 'Institutional tender format · Reference code · Compliance clauses',
      official: 'Public authority & UN-NGO protocol · Reference ID · Enclosures list',
    },
  },
  {
    id: 'europe-uk',
    name: 'Europe & UK Standard',
    shortName: 'Europe / UK',
    summary: 'European & UK regulatory formatting and clean typographic hierarchy',
    recommendedCvStyle: 'europass',
    recommendedLetterStyle: 'classic',
    allowPhotoOnCv: false,
    showNationalityVisaOnCv: false,
    showDeclarationRefereesOnCv: false,
    showPortfolioProminently: true,
    enforceReferenceCode: false,
    enforceLetterheadOnOfficial: false,
    enforceSignatureOnOfficial: true,
    showAttachmentChecklist: false,
    guidanceNote: 'UK/EU compliant · No photo or DOB · CEFR language proficiency',
    categoryNotes: {
      career: 'UK/EU equality compliant · No photo or DOB · CEFR languages ready',
      hr: 'UK/EU statutory HR format · Clear notice, privacy & grievance terms',
      business: 'European B2B correspondence · Structured deliverables & VAT clarity',
      official: 'Schengen / UK consular format · Concise factual itinerary & ties',
    },
  },
  {
    id: 'mea-asia',
    name: 'Middle East & Asia Corporate',
    shortName: 'MEA / Asia Corp',
    summary: 'Regional corporate conventions with full credentials and official sign-off',
    recommendedCvStyle: 'modern',
    recommendedLetterStyle: 'modern',
    allowPhotoOnCv: true,
    showNationalityVisaOnCv: true,
    showDeclarationRefereesOnCv: false,
    showPortfolioProminently: false,
    enforceReferenceCode: true,
    enforceLetterheadOnOfficial: true,
    enforceSignatureOnOfficial: true,
    showAttachmentChecklist: false,
    guidanceNote: 'Optional corporate headshot · Nationality, visa & languages block',
    categoryNotes: {
      career: 'Optional corporate headshot · Nationality, visa & languages header',
      hr: 'Regional corporate HR protocol · Reference code · Authorized stamp/sign',
      business: 'Formal B2B commercial format · Letterhead, ref code & signatory',
      official: 'Embassy & ministry format · Full identification, ref ID & letterhead',
    },
  },
  {
    id: 'official-protocol',
    name: 'Official, Embassy & B2B Protocol',
    shortName: 'Embassy / B2B',
    summary: 'Strict letterhead framing, reference codes, enclosures, and signatory block',
    recommendedCvStyle: 'classic',
    recommendedLetterStyle: 'classic',
    allowPhotoOnCv: false,
    showNationalityVisaOnCv: true,
    showDeclarationRefereesOnCv: false,
    showPortfolioProminently: false,
    enforceReferenceCode: true,
    enforceLetterheadOnOfficial: true,
    enforceSignatureOnOfficial: true,
    showAttachmentChecklist: true,
    guidanceNote: 'Protocol letterhead · Reference code · Enclosures & signatory',
    categoryNotes: {
      career: 'Executive dossier structure · Formal credentials & reference ID',
      hr: 'Formal HR protocol · Letterhead, reference number & enclosure note',
      business: 'B2B protocol layout · Official letterhead, ref code & signatory',
      official: 'Embassy & authority protocol · Letterhead, ref code & enclosures',
    },
  },
];

export function getStandardById(id: TargetStandardId): TargetStandardConfig {
  return TARGET_STANDARDS.find((s) => s.id === id) ?? TARGET_STANDARDS[0];
}

export function getCategoryContextMeta(category: DocumentCategory): CategoryContextMeta {
  return CATEGORY_CONTEXT_META[category] ?? CATEGORY_CONTEXT_META.career;
}

export function getStandardGuidanceForDocument(
  standardId: TargetStandardId,
  category: DocumentCategory,
  layoutKind: DocumentLayoutKind
): string {
  const std = getStandardById(standardId);
  if (category === 'career' && layoutKind !== 'cv') {
    // Non-CV career letters/emails should not claim "single column / no headshot"
    return 'Recruiter-ready structure · Clear value proof · Direct executive tone';
  }
  return std.categoryNotes[category] ?? CATEGORY_CONTEXT_META[category].topHintDefault;
}

export type DocumentCategory = 'career' | 'hr' | 'business' | 'official';

export type PaperTemplateStyle = 'modern' | 'classic' | 'minimal' | 'europass';

export type DocumentLayoutKind = 'cv' | 'letter' | 'email' | 'business' | 'certificate' | 'invoice';

export type PaperSize = 'a4' | 'letter';

export type TargetStandardId =
  | 'enterprise-mnc'
  | 'startup-sme'
  | 'gov-ngo'
  | 'europe-uk'
  | 'mea-asia'
  | 'official-protocol';

export type WorkspaceTheme = 'light' | 'dark';

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  highlights: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  period: string;
  details: string;
}

export interface MasterProfile {
  id: 'master';
  fullName: string;
  professionalTitle: string;
  phone: string;
  email: string;
  address: string;
  linkedin: string;
  portfolio: string;
  nationality: string;
  visaStatus: string;
  languages: string;
  referees: string;
  photoDataUrl: string;
  summary: string;
  skills: string;
  experience: ExperienceItem[];
  education: EducationItem[];
  companyName: string;
  companyTagline: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  companyWebsite: string;
  logoDataUrl: string;
  signatureDataUrl: string;
  signerName: string;
  signerTitle: string;
  updatedAt: number;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface TemplateFieldDef {
  key: string;
  labelEn: string;
  labelBn: string;
  type: 'text' | 'textarea' | 'date' | 'select' | 'number';
  placeholder: string;
  options?: string[];
  required?: boolean;
  rows?: number;
}

export interface GeneratedDocumentContent {
  documentTitle: string;
  referenceNo?: string;
  date: string;
  senderName: string;
  senderTitle?: string;
  senderContact: string;
  recipientName?: string;
  recipientTitle?: string;
  recipientOrg?: string;
  recipientAddress?: string;
  subjectLine: string;
  salutation?: string;
  body: string;
  closing?: string;
  suggestedSubjects: string[];
  lineItems?: InvoiceLineItem[];
  taxPercent?: number;
  currency?: string;
  metadataPairs?: { label: string; value: string }[];
}

export interface TemplateDefinition {
  id: string;
  category: DocumentCategory;
  layoutKind: DocumentLayoutKind;
  nameEn: string;
  nameBn: string;
  shortDescEn: string;
  shortDescBn: string;
  defaultStyle: PaperTemplateStyle;
  supportsLetterhead: boolean;
  supportsSignature: boolean;
  supportsAts: boolean;
  fields: TemplateFieldDef[];
  getInitialValues: (profile: MasterProfile, currency: string) => Record<string, string>;
  getDefaultLineItems?: () => InvoiceLineItem[];
  generateOffline: (
    values: Record<string, string>,
    profile: MasterProfile,
    lineItems?: InvoiceLineItem[],
    currency?: string
  ) => GeneratedDocumentContent;
}

export interface DraftVersion {
  id: string;
  timestamp: number;
  note: string;
  values: Record<string, string>;
  content: GeneratedDocumentContent;
  lineItems?: InvoiceLineItem[];
}

export interface SavedDraft {
  id: string;
  title: string;
  templateId: string;
  category: DocumentCategory;
  style: PaperTemplateStyle;
  targetStandard: TargetStandardId;
  paperSize: PaperSize;
  showLetterhead: boolean;
  showSignature: boolean;
  showVerificationQr?: boolean;
  values: Record<string, string>;
  lineItems?: InvoiceLineItem[];
  content: GeneratedDocumentContent;
  versions: DraftVersion[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  id: 'app-settings';
  languageCode: string;
  customLanguageName: string;
  voiceLocale: string;
  theme: WorkspaceTheme;
  paperSize: PaperSize;
  defaultStandard: TargetStandardId;
  defaultStyle: PaperTemplateStyle;
  defaultCurrency: string;
  autoSave: boolean;
  autoLiveSync: boolean;
  manifestUrl: string;
}

export interface GrammarIssue {
  id: string;
  original: string;
  suggestion: string;
  category: 'grammar' | 'clarity' | 'tone' | 'spelling';
  reason: string;
}

export interface EnhancePreview {
  original: string;
  enhanced: string;
  highlights: string[];
}

export interface AtsSuggestion {
  keyword: string;
  targetSection: string;
  advice: string;
}

export interface AtsAnalysisResult {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  suggestions: AtsSuggestion[];
  checks: { label: string; passed: boolean; detail: string }[];
  weakPhrasesCount: number;
  strongVerbsCount: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  proposedBody?: string;
  proposedSubject?: string;
  applied?: boolean;
}

export type InlineSelectionAction = 'rewrite' | 'formalize' | 'shorten' | 'grammar';

export type ExchangeRatesMap = Record<string, number>;

export interface LiveSyncManifest {
  latestVersion: string;
  releaseNotes?: string;
  updatedAt?: string;
  standardTips?: Partial<Record<TargetStandardId, string>>;
  trendingKeywords?: string[];
  featuredTemplateIds?: string[];
}

export interface LiveSyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'offline';
  lastSyncedAt: number | null;
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseNotes?: string;
  standardTips: Partial<Record<TargetStandardId, string>>;
  trendingKeywords?: string[];
  exchangeRates?: ExchangeRatesMap;
  ratesUpdatedAt?: number | null;
  ratesSource?: 'live' | 'cached';
}

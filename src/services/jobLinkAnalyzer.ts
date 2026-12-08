import { stripAiCliches } from './silentEngine';
import type { MasterProfile, TargetStandardId } from '../types/document';

export interface ExtractedJobBrief {
  sourceUrl: string;
  companyName: string;
  jobTitle: string;
  locationLabel: string;
  recommendedStandard: TargetStandardId;
  extractedKeywords: string[];
  matchedSkills: string[];
  missingSkills: string[];
  responsibilities: string[];
  companyHighlight: string;
  tailoredSummary: string;
  sourceMode: 'live-reader' | 'desktop-bridge' | 'pasted-jd' | 'url-only';
  needsManualPaste: boolean;
  noticeMessage?: string;
}

interface UrlIntelligence {
  normalizedUrl: string;
  hostname: string;
  companyName: string;
  jobTitleHint: string;
  locationLabel: string;
  recommendedStandard: TargetStandardId;
}

const PROTECTED_PORTAL_NOTICE =
  'This portal restricts direct link reading—paste the job description below to tailor instantly';

const GENERIC_SUBDOMAINS = new Set([
  'www',
  'careers',
  'career',
  'jobs',
  'job',
  'apply',
  'boards',
  'hire',
  'hiring',
  'talent',
  'recruiting',
  'recruit',
  'work',
  'join',
  'app',
  'portal',
  'eu',
  'us',
  'uk',
  'global',
]);

const KNOWN_ATS_HOSTS = [
  'greenhouse.io',
  'lever.co',
  'ashbyhq.com',
  'myworkdayjobs.com',
  'smartrecruiters.com',
  'workable.com',
  'bamboohr.com',
  'icims.com',
  'jobvite.com',
  'breezy.hr',
  'recruitee.com',
  'jazzhr.com',
  'linkedin.com',
  'indeed.com',
  'glassdoor.com',
  'wellfound.com',
  'bdjobs.com',
  'bayt.com',
  'gulftalent.com',
  'naukrigulf.com',
  'unjobs.org',
  'reliefweb.int',
];

const SLUG_IGNORE = new Set([
  'job',
  'jobs',
  'career',
  'careers',
  'apply',
  'view',
  'position',
  'positions',
  'opening',
  'openings',
  'opportunity',
  'opportunities',
  'en',
  'en-us',
  'en-gb',
  'us',
  'uk',
  'global',
  'detail',
  'details',
  'posting',
  'postings',
  'requisition',
  'search',
  'listings',
  'boards',
  'external',
  'internal',
  'vacancies',
  'vacancy',
  'roles',
  'role',
  'j',
  'o',
  'p',
]);

const GLOBAL_SKILL_PHRASES: string[] = [
  'Operations Strategy',
  'Project Management',
  'Supply Chain',
  'Stakeholder Management',
  'Process Automation',
  'Process Optimization',
  'Vendor Management',
  'Vendor Negotiation',
  'Data Analysis',
  'Business Intelligence',
  'Power BI',
  'Tableau',
  'Google Analytics',
  'Change Management',
  'Risk Management',
  'Risk Mitigation',
  'Quality Assurance',
  'Budget Management',
  'Budget Forecasting',
  'Cost Control',
  'Agile Delivery',
  'Scrum',
  'ERP Implementation',
  'SAP',
  'Oracle',
  'Salesforce',
  'Microsoft Excel',
  'Financial Modeling',
  'KPI Reporting',
  'KPI Governance',
  'SLA Compliance',
  'ISO 9001',
  'Cross-Functional Leadership',
  'Client Onboarding',
  'Customer Success',
  'Product Strategy',
  'Product Management',
  'Roadmap Planning',
  'Machine Learning',
  'Python',
  'TypeScript',
  'JavaScript',
  'React',
  'Node.js',
  'SQL',
  'PostgreSQL',
  'AWS',
  'Azure',
  'Google Cloud',
  'Docker',
  'Kubernetes',
  'CI/CD',
  'REST API',
  'Figma',
  'UX Research',
  'Digital Marketing',
  'SEO',
  'B2B Sales',
  'Account Management',
  'Contract Negotiation',
  'Regulatory Compliance',
  'Internal Auditing',
  'Financial Reporting',
  'Lean Six Sigma',
  'Continuous Improvement',
  'Technical Documentation',
  'SOP Development',
  'HR Operations',
  'Talent Acquisition',
  'Compensation & Benefits',
  'Payroll Administration',
  'Network Administration',
  'Cybersecurity',
  'IT Governance',
  'Logistics Coordination',
  'Inventory Control',
  'Procurement',
  'Grant Management',
  'Monitoring & Evaluation',
  'Policy Analysis',
];

const BLOCKED_CONTENT_SIGNALS = [
  'sign in to linkedin',
  'join linkedin',
  'authwall',
  'enable javascript',
  'access denied',
  'just a moment',
  'checking your browser',
  'attention required! | cloudflare',
  'verify you are human',
  '403 forbidden',
  '401 unauthorized',
  'captcha',
  'please log in to continue',
  'you need to sign in',
];

function toTitleCase(raw: string): string {
  const acronyms = new Set([
    'AI', 'API', 'AWS', 'B2B', 'BI', 'CEO', 'CFO', 'CI', 'CD', 'CRM', 'CTO',
    'ERP', 'EU', 'FP&A', 'GCP', 'HR', 'IT', 'KPI', 'MBA', 'MNC', 'NGO', 'QA',
    'SAP', 'SEO', 'SLA', 'SME', 'SOP', 'SQL', 'UI', 'UK', 'UN', 'US', 'USA', 'UX', 'VP',
  ]);
  return raw
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const upper = word.toUpperCase();
      if (acronyms.has(upper)) return upper;
      if (/^[a-z]{1,2}$/i.test(word) && ['of', 'in', 'to', 'at', 'by', 'or', 'on', 'and', 'for'].includes(word.toLowerCase())) {
        return word.toLowerCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ')
    .replace(/^./, (c) => c.toUpperCase());
}

export function normalizeCareerUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (!parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function inferStandardFromSignals(hostname: string, combinedText: string): {
  standard: TargetStandardId;
  locationLabel: string;
} {
  const host = hostname.toLowerCase();
  const text = combinedText.toLowerCase();

  if (
    /\.(gov|mil|edu)(\.[a-z]{2})?$/.test(host) ||
    /(un\.org|unjobs|undp|unicef|unhcr|reliefweb|who\.int|worldbank|usajobs|gov\.uk|europa\.eu)/.test(
      host
    ) ||
    /\b(united nations|unicef|undp|ngo|non-profit|nonprofit|public sector|ministry of|government agency|grant compliance)\b/.test(
      text
    )
  ) {
    return { standard: 'gov-ngo', locationLabel: 'Government / Public Sector / UN-NGO' };
  }

  if (
    /\.(uk|de|fr|nl|ie|es|it|se|no|dk|ch|be|at|pl|eu)$/.test(host) ||
    /\b(london|manchester|edinburgh|united kingdom|berlin|munich|paris|amsterdam|dublin|zurich|brussels|stockholm|european union|gdpr|cefr)\b/.test(
      text
    )
  ) {
    return { standard: 'europe-uk', locationLabel: 'Europe / UK' };
  }

  if (
    /\.(ae|sa|qa|kw|om|bh|bd|in|pk|sg|my|hk)$/.test(host) ||
    /(bayt\.com|gulftalent|naukrigulf|bdjobs|naukri\.com)/.test(host) ||
    /\b(dubai|abu dhabi|uae|riyadh|saudi arabia|doha|qatar|dhaka|bangladesh|singapore|bengaluru|mumbai|hyderabad|kuala lumpur|gcc|middle east)\b/.test(
      text
    )
  ) {
    return { standard: 'mea-asia', locationLabel: 'Middle East / Asia' };
  }

  if (
    /(wellfound|ycombinator|angel\.co|ashbyhq|lever\.co|workatastartup)/.test(host) ||
    /\b(seed stage|series a|series b|fast-growing startup|founding team|early-stage startup|equity package|startup)\b/.test(
      text
    )
  ) {
    return { standard: 'startup-sme', locationLabel: 'Startup / Growth Stage' };
  }

  return { standard: 'enterprise-mnc', locationLabel: 'Global / Enterprise' };
}

/**
 * Layer 1: Immediate URL & slug intelligence (works 100% offline & zero-latency)
 */
export function parseUrlIntelligence(rawUrl: string): UrlIntelligence | null {
  const normalizedUrl = normalizeCareerUrl(rawUrl);
  if (!normalizedUrl) return null;

  const parsed = new URL(normalizedUrl);
  const hostname = parsed.hostname.toLowerCase();
  const pathSegments = parsed.pathname
    .split('/')
    .map((s) => decodeURIComponent(s).trim())
    .filter(Boolean);

  let companySlug = '';

  // Detect ATS platforms with company in path or subdomain
  if (hostname.includes('greenhouse.io') || hostname.includes('lever.co') || hostname.includes('ashbyhq.com') || hostname.includes('workable.com') || hostname.includes('smartrecruiters.com')) {
    const first = pathSegments[0] || '';
    if (first && !SLUG_IGNORE.has(first.toLowerCase()) && !/^\d+$/.test(first)) {
      companySlug = first;
    }
  } else if (hostname.includes('myworkdayjobs.com') || hostname.includes('bamboohr.com') || hostname.includes('breezy.hr') || hostname.includes('recruitee.com')) {
    const sub = hostname.split('.')[0];
    if (sub && !GENERIC_SUBDOMAINS.has(sub)) {
      companySlug = sub;
    }
  } else {
    const isAggregator = KNOWN_ATS_HOSTS.some((h) => hostname.endsWith(h));
    if (!isAggregator) {
      const hostParts = hostname.split('.');
      const mainPart =
        hostParts.length >= 3 && ['co', 'com', 'org', 'gov'].includes(hostParts[hostParts.length - 2])
          ? hostParts[hostParts.length - 3]
          : hostParts.length >= 2
          ? hostParts[hostParts.length - 2]
          : hostParts[0];
      if (mainPart && !GENERIC_SUBDOMAINS.has(mainPart)) {
        companySlug = mainPart;
      }
    }
  }

  const companyName = companySlug
    ? toTitleCase(companySlug.replace(/[-_]+/g, ' '))
    : '';

  // Detect probable job title from descriptive URL slug segments
  let jobTitleHint = '';
  for (let i = pathSegments.length - 1; i >= 0; i--) {
    const seg = pathSegments[i];
    const cleanSeg = seg.replace(/\.(html?|php|aspx)$/i, '');
    if (!cleanSeg || SLUG_IGNORE.has(cleanSeg.toLowerCase())) continue;
    if (/^[0-9a-f-]{8,}$/i.test(cleanSeg) || /^\d+$/.test(cleanSeg)) continue;
    if (companySlug && cleanSeg.toLowerCase() === companySlug.toLowerCase()) continue;

    const words = cleanSeg
      .replace(/[-_]+/g, ' ')
      .replace(/\b\d{4,}\b/g, '')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 1 && !SLUG_IGNORE.has(w.toLowerCase()));

    if (words.length >= 2 && words.length <= 9) {
      jobTitleHint = toTitleCase(words.join(' '));
      break;
    }
  }

  const { standard, locationLabel } = inferStandardFromSignals(
    hostname,
    `${hostname} ${parsed.pathname}`
  );

  return {
    normalizedUrl,
    hostname,
    companyName,
    jobTitleHint,
    locationLabel,
    recommendedStandard: standard,
  };
}

function isBlockedOrEmptyPage(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 180) return true;
  const lower = trimmed.toLowerCase();
  const blockedHits = BLOCKED_CONTENT_SIGNALS.filter((sig) => lower.includes(sig)).length;
  if (blockedHits >= 2) return true;
  if (trimmed.length < 900 && blockedHits >= 1) return true;
  return false;
}

/**
 * Layer 2: Silent public page reader with 10-second timeout & zero console errors
 */
async function fetchReadableJobPage(
  normalizedUrl: string
): Promise<{ text: string; mode: 'live-reader' | 'desktop-bridge' } | null> {
  // Prefer native Electron desktop bridge when running as packaged Windows .exe
  if (typeof window !== 'undefined' && window.folioDesktop?.fetchJobPage) {
    try {
      const desktopRes = await window.folioDesktop.fetchJobPage(normalizedUrl);
      if (desktopRes?.ok && typeof desktopRes.text === 'string' && !isBlockedOrEmptyPage(desktopRes.text)) {
        return { text: desktopRes.text, mode: 'desktop-bridge' };
      }
    } catch {
      // Fall through silently to public reader
    }
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const readerUrl = `https://r.jina.ai/${encodeURIComponent(normalizedUrl)}`;
    const res = await fetch(readerUrl, {
      method: 'GET',
      headers: {
        Accept: 'text/plain',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text || isBlockedOrEmptyPage(text)) return null;
    return { text: text.slice(0, 28000), mode: 'live-reader' };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function extractTitleAndCompanyFromText(
  rawText: string,
  urlIntel: UrlIntelligence | null
): { jobTitle: string; companyName: string; locationLabel: string } {
  const lines = rawText
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim())
    .filter(Boolean);

  let title = '';
  let company = urlIntel?.companyName || '';
  let location = '';

  // Check Jina Reader "Title:" header or first H1 line
  for (const line of lines.slice(0, 18)) {
    const titleMatch = line.match(/^(?:Title|Job Title|Role|Position)\s*:\s*(.+)$/i);
    if (titleMatch && !title) {
      const candidate = titleMatch[1].trim();
      if (candidate.length >= 4 && candidate.length <= 120) {
        // Handle "Senior Operations Manager - Acme Corp" or "Senior Operations Manager at Acme Corp"
        const atParts = candidate.split(/\s+(?:at|@)\s+/i);
        if (atParts.length === 2) {
          title = atParts[0].trim();
          if (!company) company = atParts[1].replace(/\s*[|-].*$/, '').trim();
        } else {
          const sepParts = candidate.split(/\s+[|–—-]\s+/);
          title = sepParts[0].trim();
          if (!company && sepParts.length >= 2) {
            const possibleCo = sepParts[1].replace(/\b(careers|jobs|hiring)\b/gi, '').trim();
            if (possibleCo.length >= 2 && possibleCo.length <= 50) {
              company = possibleCo;
            }
          }
        }
      }
    }

    const coMatch = line.match(/^(?:Company|Organization|Employer)\s*:\s*(.+)$/i);
    if (coMatch && !company) {
      company = coMatch[1].trim().slice(0, 60);
    }

    const locMatch = line.match(/^(?:Location|Office|Work Location|City)\s*:\s*(.+)$/i);
    if (locMatch && !location) {
      location = locMatch[1].trim().slice(0, 60);
    }
  }

  // Fallback title scan for role-like lines near top of pasted JD
  if (!title) {
    const rolePattern =
      /\b(manager|engineer|developer|analyst|director|lead|specialist|coordinator|consultant|architect|designer|officer|executive|administrator|head of|vp of|associate|strategist|planner|accountant|scientist)\b/i;
    for (const line of lines.slice(0, 15)) {
      if (
        line.length >= 6 &&
        line.length <= 80 &&
        !line.startsWith('http') &&
        !/^(url source|markdown content|published time)/i.test(line) &&
        rolePattern.test(line)
      ) {
        title = line.split(/\s+[|–—]\s+/)[0].trim();
        break;
      }
    }
  }

  // Fallback company scan in text ("join <Company>", "About <Company>")
  if (!company) {
    const aboutMatch = rawText.match(/\b(?:About|Join)\s+([A-Z][A-Za-z0-9&., ]{2,36})(?:\n|\.|\sis\b)/);
    if (aboutMatch && !/^(Us|The Role|This Role|This Position|You|Our Team)$/i.test(aboutMatch[1].trim())) {
      company = aboutMatch[1].trim();
    }
  }

  return {
    jobTitle: title || urlIntel?.jobTitleHint || 'Target Role',
    companyName: company || 'Target Organization',
    locationLabel: location || urlIntel?.locationLabel || 'Global / Enterprise',
  };
}

function extractKeywordsFromText(rawText: string): string[] {
  const lower = rawText.toLowerCase();
  const found: string[] = [];
  const seen = new Set<string>();

  for (const phrase of GLOBAL_SKILL_PHRASES) {
    const escaped = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i');
    if (regex.test(lower) && !seen.has(phrase.toLowerCase())) {
      seen.add(phrase.toLowerCase());
      found.push(phrase);
    }
  }

  // Also capture capitalized acronyms/tools mentioned in JD (e.g., Jira, HubSpot, ERP, PowerShell)
  const extraTools = [
    'Jira', 'Confluence', 'Asana', 'Monday.com', 'Notion', 'Slack', 'HubSpot', 'Zendesk',
    'NetSuite', 'Workday', 'QuickBooks', 'Xero', 'SAP S/4HANA', 'Power Automate', 'Looker',
    'Snowflake', 'Databricks', 'Terraform', 'Git', 'GraphQL', 'Next.js', 'Tailwind CSS',
    'ISO 27001', 'SOC 2', 'GDPR', 'HIPAA', 'ITIL', 'PMP', 'PRINCE2', 'CFA', 'CPA',
  ];
  for (const tool of extraTools) {
    const escaped = tool.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(lower) && !seen.has(tool.toLowerCase())) {
      seen.add(tool.toLowerCase());
      found.push(tool);
    }
  }

  return found.slice(0, 14);
}

function extractResponsibilities(rawText: string): string[] {
  const lines = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const bullets: string[] = [];
  for (const line of lines) {
    if (!/^[-*•]\s+/.test(line)) continue;
    const clean = line
      .replace(/^[-*•]\s+/, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\*\*/g, '')
      .trim();
    if (clean.length < 24 || clean.length > 210) continue;
    if (/^(cookie|privacy|sign in|log in|share this|follow us|copyright)/i.test(clean)) continue;
    if (/^(lead|manage|oversee|design|develop|build|deliver|coordinate|drive|implement|maintain|collaborate|analyze|support|ensure|own|partner|prepare|monitor|optimize|execute|report|establish)/i.test(clean)) {
      bullets.push(clean.replace(/\.$/, ''));
      if (bullets.length >= 4) break;
    }
  }

  return bullets;
}

function buildBriefFromData(params: {
  sourceUrl: string;
  rawText: string;
  urlIntel: UrlIntelligence | null;
  profile: MasterProfile;
  sourceMode: ExtractedJobBrief['sourceMode'];
  needsManualPaste: boolean;
  noticeMessage?: string;
}): ExtractedJobBrief {
  const { sourceUrl, rawText, urlIntel, profile, sourceMode, needsManualPaste, noticeMessage } =
    params;

  const { jobTitle, companyName, locationLabel } = rawText.trim()
    ? extractTitleAndCompanyFromText(rawText, urlIntel)
    : {
        jobTitle: urlIntel?.jobTitleHint || profile.professionalTitle || 'Target Role',
        companyName: urlIntel?.companyName || 'Target Organization',
        locationLabel: urlIntel?.locationLabel || 'Global / Enterprise',
      };

  const inferred = inferStandardFromSignals(
    urlIntel?.hostname || '',
    `${urlIntel?.hostname || ''} ${locationLabel} ${rawText.slice(0, 4000)}`
  );
  const recommendedStandard =
    urlIntel && !rawText.trim() ? urlIntel.recommendedStandard : inferred.standard;

  const extractedKeywords = rawText.trim()
    ? extractKeywordsFromText(rawText)
    : [];

  const profileCorpus = [
    profile.professionalTitle,
    profile.summary,
    profile.skills,
    ...profile.experience.map((e) => `${e.role} ${e.highlights}`),
    ...profile.education.map((ed) => `${ed.degree} ${ed.details}`),
  ]
    .join(' ')
    .toLowerCase();

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const kw of extractedKeywords) {
    const tokens = kw.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const directHit = profileCorpus.includes(kw.toLowerCase());
    const partialHit =
      tokens.length >= 2 && tokens.every((tok) => profileCorpus.includes(tok));
    if (directHit || partialHit) {
      matchedSkills.push(kw);
    } else {
      missingSkills.push(kw);
    }
  }

  // If no keywords extracted (e.g. URL-only mode), surface top vault skills cleanly
  const vaultSkills = profile.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const finalMatched = matchedSkills.length > 0 ? matchedSkills : vaultSkills.slice(0, 5);

  const responsibilities = rawText.trim() ? extractResponsibilities(rawText) : [];

  const focusPhrase =
    responsibilities[0]
      ? responsibilities[0].charAt(0).toLowerCase() + responsibilities[0].slice(1)
      : finalMatched.length >= 2
      ? `advancing ${finalMatched.slice(0, 3).join(', ')} initiatives`
      : 'delivering reliable operational and cross-functional outcomes';

  const companyHighlight =
    companyName !== 'Target Organization'
      ? `${companyName}'s focus on ${focusPhrase}`
      : `your team's focus on ${focusPhrase}`;

  const topProofSnippet =
    profile.experience[0]?.highlights
      .split('\n')
      .map((l) => l.trim().replace(/^[-•]\s*/, ''))
      .find(Boolean) ||
    'consistently delivering measurable operational and project outcomes';

  const tailoredSummary = stripAiCliches(
    `${jobTitle} candidate aligned to ${companyName}, bringing hands-on expertise in ${finalMatched
      .slice(0, 4)
      .join(', ')}. ${profile.summary.split(/(?<=[.!?])\s+/)[0] || ''} Track record includes ${
      topProofSnippet.charAt(0).toLowerCase() + topProofSnippet.slice(1).replace(/\.$/, '')
    }.`
  );

  return {
    sourceUrl,
    companyName,
    jobTitle,
    locationLabel: locationLabel || inferred.locationLabel,
    recommendedStandard,
    extractedKeywords,
    matchedSkills: finalMatched.slice(0, 8),
    missingSkills: missingSkills.slice(0, 6),
    responsibilities,
    companyHighlight,
    tailoredSummary,
    sourceMode,
    needsManualPaste,
    noticeMessage,
  };
}

/**
 * Full 3-Layer Career Link Research Flow (Zero console errors, guaranteed fallback)
 */
export async function researchJobLink(
  rawUrl: string,
  profile: MasterProfile
): Promise<ExtractedJobBrief | null> {
  const urlIntel = parseUrlIntelligence(rawUrl);
  if (!urlIntel) return null;

  const fetched = await fetchReadableJobPage(urlIntel.normalizedUrl);

  if (fetched) {
    return buildBriefFromData({
      sourceUrl: urlIntel.normalizedUrl,
      rawText: fetched.text,
      urlIntel,
      profile,
      sourceMode: fetched.mode,
      needsManualPaste: false,
    });
  }

  // Layer 3: Graceful protected-site fallback (keeps Layer 1 URL intelligence active!)
  return buildBriefFromData({
    sourceUrl: urlIntel.normalizedUrl,
    rawText: '',
    urlIntel,
    profile,
    sourceMode: 'url-only',
    needsManualPaste: true,
    noticeMessage: PROTECTED_PORTAL_NOTICE,
  });
}

/**
 * Layer 3 Direct Text Tailoring (when user pastes a protected portal's JD text)
 */
export function tailorFromPastedDescription(
  pastedText: string,
  rawUrl: string,
  profile: MasterProfile
): ExtractedJobBrief {
  const urlIntel = rawUrl.trim() ? parseUrlIntelligence(rawUrl) : null;
  return buildBriefFromData({
    sourceUrl: urlIntel?.normalizedUrl || rawUrl.trim(),
    rawText: pastedText,
    urlIntel,
    profile,
    sourceMode: 'pasted-jd',
    needsManualPaste: false,
  });
}

/**
 * Produces synchronized form field overrides across ATS CV, Europass CV, Cover Letter, and Application Email
 */
export function buildTailoredTemplateValues(
  templateId: string,
  brief: ExtractedJobBrief,
  profile: MasterProfile
): Record<string, string> {
  const existingSkills = profile.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const prioritizedSkills: string[] = [];
  const seen = new Set<string>();
  for (const s of [...brief.matchedSkills, ...existingSkills]) {
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      prioritizedSkills.push(s);
    }
  }

  const topExperienceBullet =
    profile.experience[0]?.highlights
      .split('\n')
      .map((l) => l.trim().replace(/^[-•]\s*/, ''))
      .find(Boolean) ||
    'delivering measurable cross-functional performance improvements';

  if (templateId === 'ats-cv') {
    return {
      targetRole: brief.jobTitle,
      summary: brief.tailoredSummary,
      coreSkills: prioritizedSkills.slice(0, 12).join(', '),
      keyAchievement:
        brief.matchedSkills.length > 0
          ? `Aligned expertise in ${brief.matchedSkills.slice(0, 3).join(', ')}: ${topExperienceBullet}`
          : topExperienceBullet,
    };
  }

  if (templateId === 'europass-cv') {
    return {
      targetRole: brief.jobTitle,
      summary: brief.tailoredSummary,
      digitalSkills: prioritizedSkills.slice(0, 12).join(', '),
    };
  }

  if (templateId === 'cover-letter') {
    return {
      recipientName: 'Hiring Manager',
      companyName: brief.companyName,
      jobTitle: brief.jobTitle,
      companyReason: brief.companyHighlight,
      topProof: `${topExperienceBullet.charAt(0).toLowerCase() + topExperienceBullet.slice(1).replace(/\.$/, '')}, supported by core skills in ${brief.matchedSkills.slice(0, 4).join(', ')}`,
    };
  }

  if (templateId === 'application-email') {
    return {
      recipientName: 'Hiring Team',
      companyName: brief.companyName,
      jobTitle: brief.jobTitle,
      sourceRef: brief.sourceUrl || 'Company Careers Portal',
      keyAlignment:
        brief.responsibilities[0]
          ? `${brief.matchedSkills.slice(0, 4).join(', ')}, directly supporting your need to ${brief.responsibilities[0].charAt(0).toLowerCase() + brief.responsibilities[0].slice(1)}`
          : `${brief.matchedSkills.slice(0, 4).join(', ')} and ${topExperienceBullet.charAt(0).toLowerCase() + topExperienceBullet.slice(1).replace(/\.$/, '')}`,
    };
  }

  if (templateId === 'followup-email' || templateId === 'thank-you-email' || templateId === 'salary-negotiation') {
    return {
      companyName: brief.companyName,
      roleName: brief.jobTitle,
    };
  }

  return {};
}

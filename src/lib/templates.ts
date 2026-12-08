import type {
  GeneratedDocumentContent,
  InvoiceLineItem,
  MasterProfile,
  TemplateDefinition,
} from '../types/document';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatReadableDate(iso: string): string {
  if (!iso) return new Date().toLocaleDateString('en-US', { dateStyle: 'long' });
  const parsed = new Date(iso + 'T00:00:00');
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function cleanSalutationName(raw: string, fallback = 'Sir/Madam'): string {
  const cleaned = raw
    .replace(/\s*\([^)]*\b(?:id|emp|ref|code|#)[^)]*\)/gi, '')
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .trim();
  return cleaned || fallback;
}

function contactStrip(profile: MasterProfile): string {
  return [profile.email, profile.phone, profile.address, profile.linkedin]
    .filter(Boolean)
    .join(' · ');
}

function companyContactStrip(profile: MasterProfile): string {
  return [profile.companyEmail, profile.companyPhone, profile.companyWebsite, profile.companyAddress]
    .filter(Boolean)
    .join(' · ');
}

function formatExperienceBlock(profile: MasterProfile): string {
  return profile.experience
    .map((exp) => {
      const bullets = exp.highlights
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => (line.startsWith('-') ? line : `- ${line}`))
        .join('\n');
      return `${exp.role} | ${exp.company} (${exp.location}) | ${exp.period}\n${bullets}`;
    })
    .join('\n\n');
}

function formatEducationBlock(profile: MasterProfile): string {
  return profile.education
    .map(
      (edu) =>
        `${edu.degree}\n${edu.institution} · ${edu.period}${edu.details ? `\n${edu.details}` : ''}`
    )
    .join('\n\n');
}

function mergeSummaryCleanly(summary: string, keyAchievement: string): string {
  const s = summary.trim();
  const a = keyAchievement.trim();
  if (!a) return s;
  const normalizedS = s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normalizedA = a.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!normalizedA || normalizedS.includes(normalizedA.slice(0, Math.min(24, normalizedA.length)))) {
    return s;
  }
  return `${s}\n- Key Highlight: ${a}`;
}

export const TEMPLATES: TemplateDefinition[] = [
  // ======================== CAREER & JOB (8) ========================
  {
    id: 'ats-cv',
    category: 'career',
    layoutKind: 'cv',
    nameEn: 'ATS Resume / CV',
    nameBn: 'এটিএস রেজুমে / সিভি',
    shortDescEn: 'Single-column scanner-friendly resume with measurable impact',
    shortDescBn: 'এটিএস ফ্রেন্ডলি এক-কলাম আধুনিক রেজুমে',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: true,
    fields: [
      { key: 'fullName', labelEn: 'Full Name', labelBn: 'পূর্ণ নাম', type: 'text', placeholder: 'e.g. Alex Mercer', required: true },
      { key: 'targetRole', labelEn: 'Target Job Title', labelBn: 'কাঙ্ক্ষিত পদবি', type: 'text', placeholder: 'e.g. Senior Operations Manager', required: true },
      { key: 'contactLine', labelEn: 'Contact Info (Email · Phone · City)', labelBn: 'যোগাযোগের তথ্য', type: 'text', placeholder: 'email · phone · city' },
      { key: 'summary', labelEn: 'Professional Summary', labelBn: 'পেশাগত সারসংক্ষেপ', type: 'textarea', placeholder: '2–3 clear sentences covering domain expertise and outcomes...', rows: 3 },
      { key: 'coreSkills', labelEn: 'Core Competencies (comma-separated)', labelBn: 'মূল দক্ষতাসমূহ', type: 'textarea', placeholder: 'Operations Strategy, ERP, SQL, Budgeting...', rows: 2 },
      { key: 'keyAchievement', labelEn: 'Additional Headline Achievement (Optional)', labelBn: 'অতিরিক্ত বিশেষ অর্জন', type: 'text', placeholder: 'e.g. Negotiated $185,000 in annual vendor savings' },
    ],
    getInitialValues: (p) => ({
      fullName: p.fullName,
      targetRole: p.professionalTitle,
      contactLine: contactStrip(p),
      summary: p.summary,
      coreSkills: p.skills,
      keyAchievement: 'Negotiated $185,000 in verified annual vendor cost savings across 14 supplier agreements.',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: v.fullName || p.fullName,
      date: '', // CVs never display today's date in header
      senderName: v.fullName || p.fullName,
      senderTitle: v.targetRole || p.professionalTitle,
      senderContact: v.contactLine || contactStrip(p),
      subjectLine: `Curriculum Vitae — ${v.targetRole || p.professionalTitle}`,
      body: `PROFESSIONAL SUMMARY
${mergeSummaryCleanly(v.summary || p.summary, v.keyAchievement || '')}

CORE COMPETENCIES
${v.coreSkills || p.skills}

PROFESSIONAL EXPERIENCE
${formatExperienceBlock(p)}

EDUCATION
${formatEducationBlock(p)}

LANGUAGES & PORTFOLIO
Languages: ${p.languages || 'English (Fluent)'}
Links: ${[p.linkedin, p.portfolio].filter(Boolean).join(' · ')}`,
      suggestedSubjects: [
        `Application for ${v.targetRole || p.professionalTitle} — ${v.fullName || p.fullName}`,
        `Resume Submission: ${v.targetRole || p.professionalTitle} (${v.fullName || p.fullName})`,
        `${v.fullName || p.fullName} — ${v.targetRole || p.professionalTitle} Candidate`,
      ],
    }),
  },
  {
    id: 'europass-cv',
    category: 'career',
    layoutKind: 'cv',
    nameEn: 'Europass CV',
    nameBn: 'ইউরোপাস সিভি',
    shortDescEn: 'European Union structured CV format with CEFR language grid',
    shortDescBn: 'ইউরোপীয় মানদণ্ডের কাঠামোবদ্ধ সিভি ফরম্যাট',
    defaultStyle: 'europass',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: true,
    fields: [
      { key: 'fullName', labelEn: 'Full Name', labelBn: 'পূর্ণ নাম', type: 'text', placeholder: 'Full legal name', required: true },
      { key: 'targetRole', labelEn: 'Position Applied For', labelBn: 'আবেদনের পদ', type: 'text', placeholder: 'e.g. Operations Analyst' },
      { key: 'location', labelEn: 'City & Country', labelBn: 'শহর ও দেশ', type: 'text', placeholder: 'e.g. Metro City (Demo)' },
      { key: 'languages', labelEn: 'Language Proficiency (CEFR)', labelBn: 'ভাষাগত দক্ষতা', type: 'text', placeholder: 'English (C2), Spanish (B2)' },
      { key: 'digitalSkills', labelEn: 'Digital & Technical Skills', labelBn: 'ডিজিটাল ও কারিগরি দক্ষতা', type: 'textarea', placeholder: 'ERP Systems, SQL, Microsoft 365, Power BI...', rows: 2 },
      { key: 'summary', labelEn: 'About Me / Profile', labelBn: 'সংক্ষিপ্ত পরিচিতি', type: 'textarea', placeholder: 'Concise professional overview...', rows: 3 },
    ],
    getInitialValues: (p) => ({
      fullName: p.fullName,
      targetRole: p.professionalTitle,
      location: p.address,
      languages: p.languages || 'English (C2), Spanish (B2)',
      digitalSkills: p.skills,
      summary: p.summary,
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: v.fullName || p.fullName,
      date: '', // CVs never display today's date in header
      senderName: v.fullName || p.fullName,
      senderTitle: v.targetRole || p.professionalTitle,
      senderContact: contactStrip(p),
      subjectLine: `Europass Curriculum Vitae — ${v.fullName || p.fullName}`,
      metadataPairs: [
        { label: 'Location', value: v.location || p.address },
        { label: 'Target Position', value: v.targetRole || p.professionalTitle },
        { label: 'Language Profile (CEFR)', value: v.languages || p.languages },
      ],
      body: `ABOUT ME
${v.summary || p.summary}

WORK EXPERIENCE
${formatExperienceBlock(p)}

EDUCATION AND TRAINING
${formatEducationBlock(p)}

LANGUAGE SKILLS
${v.languages || p.languages}

DIGITAL & ORGANISATIONAL SKILLS
${v.digitalSkills || p.skills}`,
      suggestedSubjects: [
        `Europass CV — ${v.fullName || p.fullName} (${v.targetRole || p.professionalTitle})`,
        `Candidate Dossier: ${v.targetRole || p.professionalTitle}`,
        `${v.fullName || p.fullName} — Europass Curriculum Vitae`,
      ],
    }),
  },
  {
    id: 'cover-letter',
    category: 'career',
    layoutKind: 'letter',
    nameEn: 'Cover Letter',
    nameBn: 'কভার লেটার',
    shortDescEn: 'Targeted job application letter aligned to hiring needs',
    shortDescBn: 'চাকরির আবেদনের জন্য সুসংগঠিত কভার লেটার',
    defaultStyle: 'modern',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: true,
    fields: [
      { key: 'recipientName', labelEn: 'Hiring Manager Name', labelBn: 'নিয়োগকর্তার নাম', type: 'text', placeholder: 'e.g. Jordan Taylor / Hiring Manager' },
      { key: 'companyName', labelEn: 'Target Company', labelBn: 'প্রতিষ্ঠানের নাম', type: 'text', placeholder: 'e.g. Meridian Demo Solutions', required: true },
      { key: 'jobTitle', labelEn: 'Job Title', labelBn: 'পদের নাম', type: 'text', placeholder: 'e.g. Operations Lead', required: true },
      { key: 'companyReason', labelEn: 'Why This Organization?', labelBn: 'কেন এই প্রতিষ্ঠান?', type: 'text', placeholder: 'e.g. your focus on scalable regional logistics' },
      { key: 'topProof', labelEn: 'Strongest Achievement / Metric', labelBn: 'মূল অভিজ্ঞতা ও সাফল্য', type: 'textarea', placeholder: 'e.g. led a 28-person unit and reduced cycle time by 34%', rows: 3 },
      { key: 'date', labelEn: 'Date', labelBn: 'তারিখ', type: 'date', placeholder: '' },
    ],
    getInitialValues: (p) => ({
      recipientName: 'Hiring Manager',
      companyName: 'Meridian Demo Solutions',
      jobTitle: p.professionalTitle,
      companyReason: 'your track record of building reliable, client-first delivery operations',
      topProof:
        'leading a 28-member operations unit, cutting fulfillment cycle times by 34%, and negotiating $185,000 in annual vendor savings',
      date: todayIso(),
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Cover Letter',
      date: formatReadableDate(v.date),
      senderName: p.fullName,
      senderTitle: p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.recipientName || 'Hiring Manager',
      recipientOrg: v.companyName || '[Organization Name]',
      subjectLine: `Application for ${v.jobTitle || p.professionalTitle}`,
      salutation: `Dear ${v.recipientName || 'Hiring Manager'},`,
      body: `I am applying for the ${v.jobTitle || p.professionalTitle} role at ${v.companyName || 'your organization'}. Having followed ${v.companyReason || 'your recent operational initiatives'}, I would welcome the opportunity to bring disciplined execution and measurable accountability to your team.

Across my recent roles, I have focused on turning complex workflows into dependable systems—most notably ${v.topProof || 'delivering sustained operational improvements'}. My core experience covers ${p.skills.split(',').slice(0, 6).join(', ')}, enabling me to connect strategic planning directly with day-to-day performance.

I have attached my resume for your review and would be glad to discuss how my background supports your upcoming priorities at ${v.companyName || 'your organization'}. Thank you for your time and consideration.`,
      closing: 'Sincerely,',
      suggestedSubjects: [
        `Application for ${v.jobTitle || p.professionalTitle} — ${p.fullName}`,
        `${p.fullName} | ${v.jobTitle || p.professionalTitle} Application`,
        `${v.jobTitle || p.professionalTitle} Candidate — ${p.fullName}`,
      ],
    }),
  },
  {
    id: 'application-email',
    category: 'career',
    layoutKind: 'email',
    nameEn: 'Application Email',
    nameBn: 'চাকরির আবেদন ইমেইল',
    shortDescEn: 'Concise, high-response email for submitting CV & cover letter',
    shortDescBn: 'সিভি ও কভার লেটার পাঠানোর জন্য সরাসরি ও পেশাদার ইমেইল',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: true,
    fields: [
      { key: 'recipientName', labelEn: 'Hiring Manager / Team', labelBn: 'নিয়োগকর্তা / টিম', type: 'text', placeholder: 'e.g. Hiring Team' },
      { key: 'companyName', labelEn: 'Target Company', labelBn: 'প্রতিষ্ঠানের নাম', type: 'text', placeholder: 'e.g. Meridian Demo Solutions', required: true },
      { key: 'jobTitle', labelEn: 'Target Role', labelBn: 'পদের নাম', type: 'text', placeholder: 'e.g. Senior Operations Manager', required: true },
      { key: 'sourceRef', labelEn: 'Job Posting Source / Link', labelBn: 'বিজ্ঞপ্তির সূত্র', type: 'text', placeholder: 'e.g. Company Careers Portal' },
      { key: 'keyAlignment', labelEn: 'Core Role Alignment & Skills', labelBn: 'মূল দক্ষতা ও প্রাসঙ্গিকতা', type: 'textarea', placeholder: 'Top matching skills and measurable impact...', rows: 3 },
    ],
    getInitialValues: (p) => ({
      recipientName: 'Hiring Team',
      companyName: 'Meridian Demo Solutions',
      jobTitle: p.professionalTitle,
      sourceRef: 'your careers portal',
      keyAlignment: `${p.skills.split(',').slice(0, 4).join(', ')} and reducing fulfillment cycle times by 34% across enterprise accounts`,
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Job Application Email',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.recipientName || 'Hiring Team',
      recipientOrg: v.companyName || '[Organization Name]',
      subjectLine: `Application for ${v.jobTitle || p.professionalTitle} — ${p.fullName}`,
      salutation: `Dear ${v.recipientName || 'Hiring Team'},`,
      body: `Please accept my application for the ${v.jobTitle || p.professionalTitle} position at ${v.companyName || 'your organization'}, as listed on ${v.sourceRef || 'your careers page'}.

My background closely aligns with this role's priorities, particularly in ${v.keyAlignment || 'structured execution and measurable project delivery'}. I have attached my tailored resume and cover letter for your review.

I would welcome the opportunity to speak with your team about how my experience can contribute to ${v.companyName || 'your goals'}. Thank you for your time and consideration.`,
      closing: 'Best regards,',
      suggestedSubjects: [
        `Application for ${v.jobTitle || p.professionalTitle} — ${p.fullName}`,
        `${v.jobTitle || p.professionalTitle} Candidate | ${p.fullName}`,
        `${p.fullName} — Application for ${v.jobTitle || p.professionalTitle} at ${v.companyName || 'Your Team'}`,
      ],
    }),
  },
  {
    id: 'motivation-sop',
    category: 'career',
    layoutKind: 'letter',
    nameEn: 'Motivation Letter (SOP)',
    nameBn: 'মোটিভেশন লেটার (SOP)',
    shortDescEn: 'Statement of Purpose for university admission or scholarships',
    shortDescBn: 'উচ্চশিক্ষা বা স্কলারশিপের জন্য স্টেটমেন্ট অব পারপাস',
    defaultStyle: 'classic',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'university', labelEn: 'University / Scholarship Body', labelBn: 'বিশ্ববিদ্যালয় / বৃত্তি সংস্থা', type: 'text', placeholder: 'e.g. Northbridge Demo University', required: true },
      { key: 'programName', labelEn: 'Degree / Program Name', labelBn: 'প্রোগ্রামের নাম', type: 'text', placeholder: 'e.g. M.Sc. in Management & Systems', required: true },
      { key: 'academicBackground', labelEn: 'Academic & Work Foundation', labelBn: 'শিক্ষাগত ও পেশাগত ভিত্তি', type: 'textarea', placeholder: 'Briefly highlight degree, research, or applied experience...', rows: 2 },
      { key: 'researchInterest', labelEn: 'Core Academic / Research Focus', labelBn: 'গবেষণার আগ্রহ ও লক্ষ্য', type: 'textarea', placeholder: 'e.g. operational resilience and supply chain modeling', rows: 2 },
      { key: 'careerGoal', labelEn: 'Post-Graduation Goal', labelBn: 'ভবিষ্যৎ ক্যারিয়ার লক্ষ্য', type: 'textarea', placeholder: 'How this program supports your 5-year impact...', rows: 2 },
    ],
    getInitialValues: (p) => ({
      university: 'Northbridge School of Business (Demo University)',
      programName: 'M.Sc. in Operations & Industrial Systems',
      academicBackground: `${p.education[0]?.degree || 'Undergraduate Engineering Degree'} paired with 8 years of applied enterprise operations management`,
      researchInterest: 'data-driven operational resilience, lean workflow modeling, and transparent supply systems',
      careerGoal: 'lead enterprise transformation programs across international markets and publish applied operations case studies',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Statement of Purpose',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: 'Applicant — ' + (v.programName || 'Graduate Program'),
      senderContact: contactStrip(p),
      recipientName: 'Admissions Committee',
      recipientOrg: v.university || '[University Name]',
      subjectLine: `Statement of Purpose — ${v.programName || '[Program Name]'}`,
      salutation: 'Dear Members of the Admissions Committee,',
      body: `I am submitting my application for admission to the ${v.programName || 'graduate program'} at ${v.university || 'your institution'}. My academic and professional work has centered on a practical question: how structured analytical systems help complex organizations operate reliably under real-world constraints.

My preparation builds on ${v.academicBackground || 'a strong quantitative foundation and industry practice'}. Managing multi-team operations showed me both the power of disciplined process design and the limits of conventional forecasting models when operational conditions change quickly.

The curriculum at ${v.university || 'your university'} aligns directly with my interest in ${v.researchInterest || 'applied systems research'}. I am eager to participate in faculty seminars, applied laboratory projects, and collaborative coursework alongside peers from varied institutional backgrounds.

After completing the ${v.programName || 'program'}, I intend to ${v.careerGoal || 'lead high-impact operational programs'}. I have enclosed my transcripts, CV, and supporting documents for your review, and I appreciate your careful consideration.`,
      closing: 'Respectfully yours,',
      suggestedSubjects: [
        `Statement of Purpose — ${p.fullName} (${v.programName || 'Graduate Admission'})`,
        `Admission Dossier: ${p.fullName} — ${v.university || 'University'}`,
        `Motivation Letter for ${v.programName || 'Program'}`,
      ],
    }),
  },
  {
    id: 'followup-email',
    category: 'career',
    layoutKind: 'email',
    nameEn: 'Interview Follow-Up Mail',
    nameBn: 'ফলো-আপ ইমেইল',
    shortDescEn: 'Polite post-interview or post-application check-in',
    shortDescBn: 'ইন্টারভিউ বা আবেদনের পর ভদ্র ফলো-আপ ইমেইল',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: false,
    fields: [
      { key: 'recipientName', labelEn: 'Interviewer / Recruiter Name', labelBn: 'প্রাপকের নাম', type: 'text', placeholder: 'e.g. Taylor Brooks', required: true },
      { key: 'companyName', labelEn: 'Organization Name', labelBn: 'কোম্পানির নাম', type: 'text', placeholder: 'e.g. Meridian Demo Solutions', required: true },
      { key: 'roleName', labelEn: 'Role Discussed', labelBn: 'পদের নাম', type: 'text', placeholder: 'e.g. Operations Manager' },
      { key: 'meetingDate', labelEn: 'Interview Date', labelBn: 'ইন্টারভিউয়ের তারিখ', type: 'date', placeholder: '' },
      { key: 'highlightTopic', labelEn: 'Specific Topic Discussed', labelBn: 'আলোচিত বিশেষ বিষয়', type: 'textarea', placeholder: 'e.g. your Q3 ERP rollout and SLA governance', rows: 2 },
    ],
    getInitialValues: (p) => ({
      recipientName: 'Taylor Brooks',
      companyName: 'Meridian Demo Solutions',
      roleName: p.professionalTitle,
      meetingDate: todayIso(),
      highlightTopic: 'your upcoming workflow automation roadmap and regional delivery goals',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Interview Follow-Up',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.recipientName || 'Hiring Team',
      recipientOrg: v.companyName || '[Organization]',
      subjectLine: `Following up: ${v.roleName || p.professionalTitle} conversation — ${p.fullName}`,
      salutation: `Dear ${v.recipientName || 'Hiring Team'},`,
      body: `Thank you again for speaking with me on ${formatReadableDate(v.meetingDate)} regarding the ${v.roleName || p.professionalTitle} role at ${v.companyName || 'your company'}.

I appreciated our discussion about ${v.highlightTopic || 'your upcoming priorities'}. Hearing how your team structures execution reinforced my interest in contributing my operational background to ${v.companyName || 'your organization'}.

I am writing to check in on the next steps in your hiring timeline. Please let me know if any additional references or project examples would be helpful during your review.`,
      closing: 'Best regards,',
      suggestedSubjects: [
        `Following up: ${v.roleName || p.professionalTitle} interview — ${p.fullName}`,
        `Next steps — ${v.roleName || p.professionalTitle} (${p.fullName})`,
        `Checking in: ${v.roleName || p.professionalTitle} at ${v.companyName || 'Your Team'}`,
      ],
    }),
  },
  {
    id: 'thank-you-email',
    category: 'career',
    layoutKind: 'email',
    nameEn: 'Thank You Mail',
    nameBn: 'ধন্যবাদ জ্ঞাপন ইমেইল',
    shortDescEn: 'Warm, memorable post-interview appreciation email',
    shortDescBn: 'ইন্টারভিউয়ের পর আন্তরিক ও পেশাদার ধন্যবাদ ইমেইল',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: false,
    fields: [
      { key: 'interviewerName', labelEn: 'Interviewer Name', labelBn: 'ইন্টারভিউয়ারের নাম', type: 'text', placeholder: 'e.g. Elena Vance', required: true },
      { key: 'companyName', labelEn: 'Organization Name', labelBn: 'প্রতিষ্ঠানের নাম', type: 'text', placeholder: 'e.g. Apex Demo Corporation', required: true },
      { key: 'roleName', labelEn: 'Role Interviewed For', labelBn: 'পদের নাম', type: 'text', placeholder: 'e.g. Senior Operations Lead' },
      { key: 'keyTakeaway', labelEn: 'Key Insight From Conversation', labelBn: 'আলাপচারিতার মূল দিক', type: 'textarea', placeholder: 'e.g. your focus on zero-defect fulfillment and quarterly ERP automation', rows: 2 },
      { key: 'valueAdd', labelEn: 'Immediate Value Contribution', labelBn: 'আপনার তাৎক্ষণিক অবদান', type: 'textarea', placeholder: 'e.g. streamline vendor reporting in the first 60 days', rows: 2 },
    ],
    getInitialValues: (p) => ({
      interviewerName: 'Elena Vance',
      companyName: 'Meridian Demo Solutions',
      roleName: p.professionalTitle,
      keyTakeaway: 'your focus on operational reliability and tightening regional SLA turnaround times',
      valueAdd: 'apply my 8+ years of structured workflow design to stabilize vendor reporting within the first 60 days',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Post-Interview Thank You Note',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.interviewerName || 'Hiring Panel',
      recipientOrg: v.companyName || '[Organization]',
      subjectLine: `Thank you for the conversation — ${v.roleName || p.professionalTitle}`,
      salutation: `Dear ${v.interviewerName || 'Hiring Team'},`,
      body: `Thank you for taking the time to speak with me today about the ${v.roleName || p.professionalTitle} role at ${v.companyName || 'your organization'}. I enjoyed learning more about your team's objectives and working culture.

I was especially interested in our discussion around ${v.keyTakeaway || 'your upcoming operational priorities'}. Our conversation confirmed how closely my background matches what your team needs, and I would be glad to ${v.valueAdd || 'deliver measurable operational outcomes early on'}.

Please let me know if I can share any additional materials or references as you conclude your evaluation. Thank you again for your time.`,
      closing: 'Warm regards,',
      suggestedSubjects: [
        `Thank you for our conversation — ${v.roleName || p.professionalTitle} (${p.fullName})`,
        `Great speaking with you today — ${p.fullName}`,
        `Appreciation & follow-up: ${v.roleName || p.professionalTitle}`,
      ],
    }),
  },
  {
    id: 'salary-negotiation',
    category: 'career',
    layoutKind: 'email',
    nameEn: 'Salary Negotiation Letter',
    nameBn: 'বেতন আলোচনা ইমেইল',
    shortDescEn: 'Confident, collaborative compensation counter-offer email',
    shortDescBn: 'আত্মবিশ্বাসী ও পেশাদার বেতন আলোচনার ইমেইল',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: false,
    fields: [
      { key: 'recipientName', labelEn: 'HR / Hiring Manager Name', labelBn: 'প্রাপকের নাম', type: 'text', placeholder: 'e.g. Morgan Lee', required: true },
      { key: 'companyName', labelEn: 'Organization Name', labelBn: 'কোম্পানির নাম', type: 'text', placeholder: 'e.g. Crestview Demo Enterprise' },
      { key: 'roleName', labelEn: 'Offered Role', labelBn: 'প্রস্তাবিত পদ', type: 'text', placeholder: 'e.g. Senior Operations Manager' },
      { key: 'offeredAmount', labelEn: 'Current Offer Package', labelBn: 'বর্তমান অফার', type: 'text', placeholder: 'e.g. $88,000 / year' },
      { key: 'targetAmount', labelEn: 'Target Counter-Offer', labelBn: 'কাঙ্ক্ষিত বেতন', type: 'text', placeholder: 'e.g. $96,000 / year' },
      { key: 'valueReason', labelEn: 'Market & Experience Rationale', labelBn: 'যৌক্তিক কারণ', type: 'textarea', placeholder: 'e.g. 8+ years of enterprise operations leadership and verified cost savings', rows: 2 },
    ],
    getInitialValues: (p) => ({
      recipientName: 'Morgan Lee',
      companyName: 'Crestview Demo Enterprise',
      roleName: p.professionalTitle,
      offeredAmount: '$88,000 annually',
      targetAmount: '$96,000 annually',
      valueReason: '8+ years of multi-site operations leadership, ERP rollout experience, and documented cost efficiencies',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Compensation Discussion',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.recipientName || 'Hiring Manager',
      recipientOrg: v.companyName || '[Organization]',
      subjectLine: `${v.roleName || p.professionalTitle} Offer Discussion — ${p.fullName}`,
      salutation: `Dear ${v.recipientName || 'Hiring Manager'},`,
      body: `Thank you for extending the offer to join ${v.companyName || 'your organization'} as ${v.roleName || p.professionalTitle}. I am enthusiastic about the team, the scope of the role, and the outcomes we can achieve together.

After reviewing the compensation details (${v.offeredAmount || '[Offered Package]'}), I would like to discuss the base salary before finalizing my acceptance. Given ${v.valueReason || 'my track record and current market benchmarks for this scope'}, I would like to explore a base salary closer to ${v.targetAmount || '[Target Amount]'}.

${v.companyName || 'Your organization'} remains my first choice, and I am confident I will create measurable value quickly once onboard. Would you be available for a brief call to discuss whether there is room to adjust the base compensation or signing structure?

Thank you again for your time and partnership.`,
      closing: 'Best regards,',
      suggestedSubjects: [
        `${v.roleName || p.professionalTitle} Offer Discussion — ${p.fullName}`,
        `Re: Employment Offer — ${p.fullName}`,
        `Compensation Review — ${v.roleName || p.professionalTitle}`,
      ],
    }),
  },
  {
    id: 'resignation-letter',
    category: 'career',
    layoutKind: 'letter',
    nameEn: 'Resignation Letter',
    nameBn: 'পদত্যাগপত্র',
    shortDescEn: 'Graceful, bridge-preserving formal resignation notice',
    shortDescBn: 'সৌজন্যমূলক ও আনুষ্ঠানিক পদত্যাগপত্র',
    defaultStyle: 'classic',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'managerName', labelEn: 'Manager / HR Name', labelBn: 'ম্যানেজার / এইচআর নাম', type: 'text', placeholder: 'e.g. Jordan Taylor', required: true },
      { key: 'companyName', labelEn: 'Current Organization', labelBn: 'বর্তমান প্রতিষ্ঠান', type: 'text', placeholder: 'e.g. Apex Demo Corporation' },
      { key: 'currentRole', labelEn: 'Your Current Position', labelBn: 'আপনার বর্তমান পদবি', type: 'text', placeholder: 'e.g. Operations Manager' },
      { key: 'lastDay', labelEn: 'Last Working Day', labelBn: 'শেষ কর্মদিবস', type: 'date', placeholder: '' },
      { key: 'handoverPlan', labelEn: 'Transition & Handover Plan', labelBn: 'দায়িত্ব হস্তান্তর পরিকল্পনা', type: 'textarea', placeholder: 'e.g. finalize SOP documentation and brief my replacement', rows: 2 },
    ],
    getInitialValues: (p) => {
      const lastDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      return {
        managerName: 'Jordan Taylor',
        companyName: p.companyName,
        currentRole: p.professionalTitle,
        lastDay: lastDate,
        handoverPlan: 'document all active workflows, reconcile open client trackers, and support a complete handover to the designated lead',
      };
    },
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Formal Letter of Resignation',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: v.currentRole || p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.managerName || 'Reporting Manager',
      recipientOrg: v.companyName || p.companyName,
      subjectLine: `Formal Resignation — ${v.currentRole || p.professionalTitle}`,
      salutation: `Dear ${v.managerName || 'Manager'},`,
      body: `Please accept this letter as formal notice that I am resigning from my position as ${v.currentRole || p.professionalTitle} at ${v.companyName || p.companyName}. In accordance with my notice period, my final working day will be ${formatReadableDate(v.lastDay)}.

I am sincerely grateful for the mentorship, trust, and collaboration I have experienced during my time with the team. Working alongside dedicated colleagues has been a meaningful chapter in my career.

Over the remaining weeks, my priority is to prevent any disruption to ongoing deliverables. I am committed to ${v.handoverPlan || 'completing a thorough handover of all responsibilities'}.

Please let me know what exit formalities or asset clearances are required prior to my departure. I wish ${v.companyName || 'the organization'} continued success.`,
      closing: 'Sincerely,',
      suggestedSubjects: [
        `Formal Resignation — ${p.fullName}`,
        `Resignation Notice (${v.currentRole || p.professionalTitle}) — ${p.fullName}`,
        `Notice of Departure — ${p.fullName}`,
      ],
    }),
  },

  // ======================== HR & OFFICE (8) ========================
  {
    id: 'offer-letter',
    category: 'hr',
    layoutKind: 'letter',
    nameEn: 'Offer Letter',
    nameBn: 'অফার লেটার',
    shortDescEn: 'Official employment offer with compensation & start terms',
    shortDescBn: 'বেতন ও শর্তাবলীসহ আনুষ্ঠানিক চাকরির অফার লেটার',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'candidateName', labelEn: 'Candidate Full Name', labelBn: 'প্রার্থীর পূর্ণ নাম', type: 'text', placeholder: 'e.g. Samira Patel', required: true },
      { key: 'positionTitle', labelEn: 'Offered Position', labelBn: 'প্রস্তাবিত পদবি', type: 'text', placeholder: 'e.g. Operations Analyst', required: true },
      { key: 'department', labelEn: 'Department & Reporting To', labelBn: 'বিভাগ ও রিপোর্টিং', type: 'text', placeholder: 'Operations · Director of Operations' },
      { key: 'compensation', labelEn: 'Compensation Package', labelBn: 'বেতন ও সুবিধাদি', type: 'text', placeholder: 'e.g. $76,000 per year + Benefits' },
      { key: 'startDate', labelEn: 'Proposed Start Date', labelBn: 'যোগদানের তারিখ', type: 'date', placeholder: '' },
      { key: 'acceptanceDeadline', labelEn: 'Offer Valid Until', labelBn: 'অফার গ্রহণের শেষ তারিখ', type: 'date', placeholder: '' },
    ],
    getInitialValues: () => {
      const start = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);
      const valid = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      return {
        candidateName: 'Samira Patel',
        positionTitle: 'Operations Analyst',
        department: 'Enterprise Delivery · Director of Operations',
        compensation: '$76,000 per annum (Gross) + Health Coverage & Annual Performance Bonus',
        startDate: start,
        acceptanceDeadline: valid,
      };
    },
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Letter of Employment Offer',
      referenceNo: `HR/OFF/${new Date().getFullYear()}/104`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Human Resources',
      senderContact: companyContactStrip(p),
      recipientName: v.candidateName || '[Candidate Name]',
      subjectLine: `Offer of Employment — ${v.positionTitle || '[Position]'}`,
      salutation: `Dear ${v.candidateName || 'Candidate'},`,
      metadataPairs: [
        { label: 'Position', value: v.positionTitle || 'Operations Analyst' },
        { label: 'Department', value: v.department || 'Operations' },
        { label: 'Start Date', value: formatReadableDate(v.startDate) },
        { label: 'Compensation', value: v.compensation || 'As agreed' },
      ],
      body: `We are pleased to offer you full-time employment with ${p.companyName} in the position of ${v.positionTitle || '[Position]'}. Following your interviews with our leadership panel, we believe your skills and judgment will strengthen our team.

KEY EMPLOYMENT TERMS
- Role & Department: ${v.positionTitle || '[Position]'} (${v.department || 'Operations'})
- Start Date: ${formatReadableDate(v.startDate)}
- Gross Compensation: ${v.compensation || '[Compensation Package]'}
- Probation Period: Three (3) months from commencement, subject to standard performance review.
- Standard Hours: Monday to Friday, 9:00 AM – 5:30 PM (Hybrid / Office schedule).

NEXT STEPS
A complete Appointment Letter detailing company policies, confidentiality terms, and benefits will be issued on your start date. Please confirm your acceptance by signing and returning a copy of this letter on or before ${formatReadableDate(v.acceptanceDeadline)}.

We look forward to welcoming you to ${p.companyName}.`,
      closing: 'Warm regards,',
      suggestedSubjects: [
        `Offer of Employment — ${v.positionTitle || 'Position'} at ${p.companyName}`,
        `Official Offer Letter — ${p.companyName}`,
        `Employment Offer — ${v.candidateName || 'Candidate'}`,
      ],
    }),
  },
  {
    id: 'appointment-letter',
    category: 'hr',
    layoutKind: 'letter',
    nameEn: 'Appointment Letter',
    nameBn: 'নিয়োগপত্র',
    shortDescEn: 'Binding HR appointment letter with probation and notice terms',
    shortDescBn: 'শর্তাবলী ও প্রোবেশন উল্লেখসহ আনুষ্ঠানিক নিয়োগপত্র',
    defaultStyle: 'classic',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'employeeName', labelEn: 'Employee Name', labelBn: 'কর্মীর নাম', type: 'text', placeholder: 'Full legal name', required: true },
      { key: 'employeeId', labelEn: 'Employee ID / Code', labelBn: 'এমপ্লয়ি আইডি', type: 'text', placeholder: 'e.g. EMP-2026-041' },
      { key: 'designation', labelEn: 'Official Designation', labelBn: 'পদবি', type: 'text', placeholder: 'e.g. Senior Systems Analyst' },
      { key: 'joiningDate', labelEn: 'Effective Joining Date', labelBn: 'যোগদানের তারিখ', type: 'date', placeholder: '' },
      { key: 'salaryTerms', labelEn: 'Salary & Allowances', labelBn: 'বেতন ও ভাতাদি', type: 'text', placeholder: 'e.g. $84,000/year + Retirement Match' },
      { key: 'noticePeriod', labelEn: 'Probation & Notice Policy', labelBn: 'প্রোবেশন ও নোটিশ পিরিয়ড', type: 'text', placeholder: 'e.g. 6 months probation · 30 days notice post-confirmation' },
    ],
    getInitialValues: () => ({
      employeeName: 'Daniel Kim',
      employeeId: 'EMP-2026-041',
      designation: 'Senior Systems Analyst',
      joiningDate: todayIso(),
      salaryTerms: '$84,000 per annum (Gross) + Retirement Plan & Medical Insurance',
      noticePeriod: '6 months probation (15 days notice) · 30 days notice after confirmation',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Letter of Appointment',
      referenceNo: `HR/APT/${v.employeeId || '2026-01'}`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Human Resources',
      senderContact: companyContactStrip(p),
      recipientName: v.employeeId
        ? `${cleanSalutationName(v.employeeName || '[Employee Name]', '[Employee Name]')} (ID: ${v.employeeId})`
        : v.employeeName || '[Employee Name]',
      subjectLine: `Appointment as ${v.designation || '[Designation]'}`,
      salutation: `Dear ${cleanSalutationName(v.employeeName || '', 'Employee')},`,
      body: `Following your acceptance of our employment offer, ${p.companyName} formally appoints you to the position of ${v.designation || '[Designation]'}, effective ${formatReadableDate(v.joiningDate)}.

1. COMPENSATION & BENEFITS
Your remuneration package is set at ${v.salaryTerms || '[Salary Terms]'}. Statutory tax withholdings shall be administered in compliance with applicable labor and tax laws.

2. PROBATION, CONFIRMATION & NOTICE
Your appointment is governed by the following tenure terms: ${v.noticePeriod || '6 months probation followed by written confirmation'}.

3. DUTIES, CONFIDENTIALITY & CODE OF CONDUCT
You shall devote your professional working time to the responsibilities assigned to your role. All proprietary records, client information, and commercial materials accessed during employment must remain strictly confidential during and after your tenure.

4. ACKNOWLEDGMENT
Please sign and return the duplicate copy of this Appointment Letter to Human Resources to acknowledge your agreement to the terms above.

We wish you a productive career with ${p.companyName}.`,
      closing: 'For and on behalf of ' + p.companyName + ',',
      suggestedSubjects: [
        `Formal Appointment Letter — ${cleanSalutationName(v.employeeName || 'Employee', 'Employee')} (${v.designation || 'Role'})`,
        `Onboarding Appointment Documentation — ${p.companyName}`,
        `HR Appointment Confirmation — ${cleanSalutationName(v.employeeName || 'New Hire', 'New Hire')}`,
      ],
    }),
  },
  {
    id: 'joining-letter',
    category: 'hr',
    layoutKind: 'letter',
    nameEn: 'Joining Letter',
    nameBn: 'যোগদানপত্র (Joining Letter)',
    shortDescEn: 'Formal confirmation of reporting for duty on start date',
    shortDescBn: 'চাকরিতে যোগদানের আনুষ্ঠানিক রিপোর্টিং চিঠি',
    defaultStyle: 'modern',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'hrName', labelEn: 'HR Head / Manager Name', labelBn: 'এইচআর প্রধান / ম্যানেজার', type: 'text', placeholder: 'e.g. Head of Human Resources', required: true },
      { key: 'companyName', labelEn: 'Employer Organization', labelBn: 'প্রতিষ্ঠানের নাম', type: 'text', placeholder: 'e.g. Apex Demo Corporation', required: true },
      { key: 'designation', labelEn: 'Position Joined', labelBn: 'যোগদানের পদবি', type: 'text', placeholder: 'e.g. Senior Operations Manager' },
      { key: 'appointmentRef', labelEn: 'Offer / Appointment Ref #', labelBn: 'নিয়োগপত্র রেফারেন্স নম্বর', type: 'text', placeholder: 'e.g. HR/APT/2026-041' },
      { key: 'joiningDate', labelEn: 'Date of Joining', labelBn: 'যোগদানের তারিখ', type: 'date', placeholder: '' },
    ],
    getInitialValues: (p) => ({
      hrName: 'Head of Human Resources',
      companyName: p.companyName,
      designation: p.professionalTitle,
      appointmentRef: `HR/APT/${new Date().getFullYear()}-041`,
      joiningDate: todayIso(),
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Formal Joining Report',
      date: formatReadableDate(v.joiningDate),
      senderName: p.fullName,
      senderTitle: v.designation || p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.hrName || 'Head of Human Resources',
      recipientOrg: v.companyName || p.companyName,
      subjectLine: `Joining Report for the Position of ${v.designation || p.professionalTitle} (Ref: ${v.appointmentRef || 'Offer'})`,
      salutation: `Dear ${v.hrName || 'Sir/Madam'},`,
      body: `With reference to your Appointment Letter (${v.appointmentRef || 'Ref on file'}), I am formally reporting for duty as ${v.designation || p.professionalTitle} at ${v.companyName || p.companyName}, effective ${formatReadableDate(v.joiningDate)}.

I confirm my full acceptance of the employment terms, workplace policies, and confidentiality obligations set forth in my appointment documentation. All required onboarding records, academic credentials, and identification copies are enclosed for my personnel file.

I appreciate the opportunity to join ${v.companyName || 'the organization'} and look forward to contributing to the team's goals.`,
      closing: 'Sincerely,',
      suggestedSubjects: [
        `Joining Report — ${p.fullName} (${v.designation || p.professionalTitle})`,
        `Formal Joining Confirmation — Ref ${v.appointmentRef || 'HR'}`,
        `Onboarding & Joining Letter — ${p.fullName}`,
      ],
    }),
  },
  {
    id: 'experience-cert',
    category: 'hr',
    layoutKind: 'certificate',
    nameEn: 'Experience Certificate',
    nameBn: 'অভিজ্ঞতার সনদপত্র',
    shortDescEn: 'Official employment verification & conduct certificate',
    shortDescBn: 'চাকরির অভিজ্ঞতা ও কর্মদক্ষতার প্রাতিষ্ঠানিক সনদ',
    defaultStyle: 'classic',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'employeeName', labelEn: 'Employee Full Name', labelBn: 'কর্মীর পূর্ণ নাম', type: 'text', placeholder: 'e.g. Clara Bennett', required: true },
      { key: 'designation', labelEn: 'Last Held Designation', labelBn: 'সর্বশেষ পদবি', type: 'text', placeholder: 'e.g. Project Coordinator' },
      { key: 'fromDate', labelEn: 'Employment Start Date', labelBn: 'শুরুর তারিখ', type: 'date', placeholder: '' },
      { key: 'toDate', labelEn: 'Employment End Date', labelBn: 'শেষের তারিখ', type: 'date', placeholder: '' },
      { key: 'responsibilities', labelEn: 'Key Responsibilities & Conduct', labelBn: 'মূল দায়িত্ব ও কর্মদক্ষতা', type: 'textarea', placeholder: 'e.g. managed client onboarding and SLA reporting with consistent professionalism', rows: 3 },
    ],
    getInitialValues: () => ({
      employeeName: 'Clara Bennett',
      designation: 'Project Delivery Coordinator',
      fromDate: '2021-03-01',
      toDate: todayIso(),
      responsibilities:
        'coordinating cross-department delivery schedules, overseeing client SLA documentation, and mentoring junior analysts',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Certificate of Employment & Experience',
      referenceNo: `HR/EXP/${new Date().getFullYear()}/108`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Authorized Signatory',
      senderContact: companyContactStrip(p),
      subjectLine: 'TO WHOM IT MAY CONCERN',
      body: `This is to certify that ${v.employeeName || '[Employee Name]'} was employed with ${p.companyName} in the role of ${v.designation || '[Designation]'} from ${formatReadableDate(v.fromDate)} to ${formatReadableDate(v.toDate)}.

During this period, ${v.employeeName || 'the employee'} oversaw ${v.responsibilities || 'assigned departmental and operational duties'}. They consistently demonstrated technical competence, reliability, and collaborative leadership.

Their conduct and professional standing throughout their tenure with ${p.companyName} were entirely satisfactory. They departed the organization voluntarily and in good standing.

We wish ${v.employeeName || 'them'} continued success in all future endeavors.`,
      closing: 'Issued by,',
      suggestedSubjects: [
        `Experience Certificate — ${v.employeeName || 'Employee'}`,
        `Employment Verification Letter — ${v.employeeName || 'Employee'}`,
        `Official Service Certificate — ${p.companyName}`,
      ],
    }),
  },
  {
    id: 'relieving-letter',
    category: 'hr',
    layoutKind: 'letter',
    nameEn: 'Relieving Letter',
    nameBn: 'অব্যাহতিপত্র (Relieving)',
    shortDescEn: 'Formal HR confirmation of clearance and release from duties',
    shortDescBn: 'দায়িত্ব হস্তান্তর ও চাকরি থেকে অব্যাহতির প্রাতিষ্ঠানিক চিঠি',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'employeeName', labelEn: 'Employee Name', labelBn: 'কর্মীর নাম', type: 'text', placeholder: 'e.g. Marcus Vance', required: true },
      { key: 'employeeId', labelEn: 'Employee ID', labelBn: 'এমপ্লয়ি আইডি', type: 'text', placeholder: 'e.g. EMP-2023-019' },
      { key: 'designation', labelEn: 'Designation', labelBn: 'পদবি', type: 'text', placeholder: 'e.g. Senior Account Executive' },
      { key: 'resignationDate', labelEn: 'Resignation Submission Date', labelBn: 'পদত্যাগ দাখিলের তারিখ', type: 'date', placeholder: '' },
      { key: 'relievingDate', labelEn: 'Official Relieving Date', labelBn: 'অব্যাহতির তারিখ', type: 'date', placeholder: '' },
    ],
    getInitialValues: () => ({
      employeeName: 'Marcus Vance',
      employeeId: 'EMP-2023-019',
      designation: 'Senior Account Executive',
      resignationDate: new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10),
      relievingDate: todayIso(),
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Relieving & Clearance Letter',
      referenceNo: `HR/REL/${v.employeeId || '2026'}`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Human Resources',
      senderContact: companyContactStrip(p),
      recipientName: v.employeeId
        ? `${cleanSalutationName(v.employeeName || '[Employee Name]', '[Employee Name]')} (ID: ${v.employeeId})`
        : v.employeeName || '[Employee Name]',
      subjectLine: `Relieving Confirmation — ${v.designation || '[Designation]'}`,
      salutation: `Dear ${cleanSalutationName(v.employeeName || '', 'Employee')},`,
      body: `With reference to your resignation dated ${formatReadableDate(v.resignationDate)}, we confirm that management has accepted your resignation.

You are formally relieved from your duties and responsibilities as ${v.designation || '[Designation]'} at ${p.companyName}, effective close of business on ${formatReadableDate(v.relievingDate)}.

We acknowledge receipt of all company equipment, credentials, and handover records in good order. Your final settlement and accrued dues are being processed according to company exit policy.

Thank you for your contributions during your tenure, and we wish you every success ahead.`,
      closing: 'Sincerely,',
      suggestedSubjects: [
        `Relieving Letter — ${cleanSalutationName(v.employeeName || 'Employee', 'Employee')}`,
        `Exit Clearance & Relieving Confirmation — ${p.companyName}`,
        `Official Relieving Document — ${cleanSalutationName(v.employeeName || 'Employee', 'Employee')}`,
      ],
    }),
  },
  {
    id: 'noc-letter',
    category: 'hr',
    layoutKind: 'certificate',
    nameEn: 'No Objection Certificate (NOC)',
    nameBn: 'অনাপত্তিপত্র (NOC)',
    shortDescEn: 'Employer NOC for passport, visa, travel, or higher study',
    shortDescBn: 'পাসপোর্ট, ভিসা বা বিদেশ ভ্রমণের জন্য প্রাতিষ্ঠানিক অনাপত্তিপত্র',
    defaultStyle: 'classic',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'employeeName', labelEn: 'Employee Full Name', labelBn: 'কর্মীর পূর্ণ নাম', type: 'text', placeholder: 'As shown on passport', required: true },
      { key: 'passportNo', labelEn: 'Passport / National ID Number', labelBn: 'পাসপোর্ট / এনআইডি নম্বর', type: 'text', placeholder: 'e.g. DEMO-P9084712' },
      { key: 'designation', labelEn: 'Current Designation & Tenure', labelBn: 'বর্তমান পদবি ও কর্মকাল', type: 'text', placeholder: 'e.g. Operations Manager (since Jan 2022)' },
      { key: 'purpose', labelEn: 'Purpose of NOC', labelBn: 'অনাপত্তিপত্রের উদ্দেশ্য', type: 'select', placeholder: '', options: ['International Tourist / Business Visa', 'Passport Renewal / Issuance', 'Part-Time Higher Studies', 'Conference / Official Travel'] },
      { key: 'travelWindow', labelEn: 'Approved Leave / Travel Dates', labelBn: 'অনুমোদিত ছুটি / ভ্রমণকাল', type: 'text', placeholder: 'e.g. 15 Jan 2027 to 28 Jan 2027 (14 days)' },
    ],
    getInitialValues: (p) => ({
      employeeName: p.fullName,
      passportNo: 'DEMO-P9084712',
      designation: `${p.professionalTitle} (Employed since January 2022)`,
      purpose: 'International Tourist / Business Visa',
      travelWindow: '15 January 2027 to 28 January 2027 (14 calendar days)',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'No Objection Certificate (NOC)',
      referenceNo: `HR/NOC/${new Date().getFullYear()}/074`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Authorized Signatory',
      senderContact: companyContactStrip(p),
      subjectLine: `NO OBJECTION CERTIFICATE — ${v.purpose || 'OFFICIAL PURPOSE'}`,
      metadataPairs: [
        { label: 'Employee Name', value: v.employeeName || p.fullName },
        { label: 'Passport / ID', value: v.passportNo || 'On File' },
        { label: 'Designation', value: v.designation || p.professionalTitle },
        { label: 'Approved Window', value: v.travelWindow || 'As Approved' },
      ],
      body: `TO WHOM IT MAY CONCERN

This certifies that ${v.employeeName || p.fullName}, holder of Passport/ID No. ${v.passportNo || '[ID Number]'}, is a permanent full-time employee of ${p.companyName}, serving as ${v.designation || p.professionalTitle}.

Management has approved their leave request for ${v.purpose || 'official/personal travel'} during ${v.travelWindow || '[Approved Dates]'}. ${p.companyName} has no objection to this application and confirms that their position remains active upon their scheduled return to duty.

All personal travel expenses shall be borne by the employee unless separately sponsored. Please contact our Human Resources office at ${p.companyPhone} or ${p.companyEmail} for verification.`,
      closing: 'For ' + p.companyName + ',',
      suggestedSubjects: [
        `No Objection Certificate (NOC) — ${v.employeeName || p.fullName}`,
        `Employer NOC for ${v.purpose || 'Visa Application'}`,
        `Verification & NOC — ${v.employeeName || p.fullName}`,
      ],
    }),
  },
  {
    id: 'leave-application',
    category: 'hr',
    layoutKind: 'letter',
    nameEn: 'Leave Application',
    nameBn: 'ছুটির আবেদনপত্র',
    shortDescEn: 'Clear medical, annual, or emergency leave request',
    shortDescBn: 'বার্ষিক, চিকিৎসা বা জরুরি ছুটির আনুষ্ঠানিক আবেদন',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'managerName', labelEn: 'Reporting Manager', labelBn: 'রিপোর্টিং ম্যানেজার', type: 'text', placeholder: 'e.g. Jordan Taylor', required: true },
      { key: 'leaveType', labelEn: 'Leave Category', labelBn: 'ছুটির ধরন', type: 'select', placeholder: '', options: ['Annual / Earned Leave', 'Medical / Sick Leave', 'Casual / Personal Leave', 'Family Emergency Leave'] },
      { key: 'fromDate', labelEn: 'Leave Start Date', labelBn: 'ছুটি শুরুর তারিখ', type: 'date', placeholder: '' },
      { key: 'toDate', labelEn: 'Leave End Date', labelBn: 'ছুটি শেষের তারিখ', type: 'date', placeholder: '' },
      { key: 'reason', labelEn: 'Brief Reason', labelBn: 'ছুটির কারণ', type: 'textarea', placeholder: 'e.g. scheduled family commitment out of town', rows: 2 },
      { key: 'backupPerson', labelEn: 'Backup / Coverage Contact', labelBn: 'বিকল্প দায়িত্বপ্রাপ্ত ব্যক্তি', type: 'text', placeholder: 'e.g. Samira Patel (Operations Analyst)' },
    ],
    getInitialValues: () => ({
      managerName: 'Jordan Taylor',
      leaveType: 'Annual / Earned Leave',
      fromDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      toDate: new Date(Date.now() + 11 * 86400000).toISOString().slice(0, 10),
      reason: 'a pre-planned family commitment requiring travel',
      backupPerson: 'Samira Patel (Operations Analyst)',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Leave Application',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.managerName || 'Reporting Manager',
      recipientOrg: p.companyName,
      subjectLine: `Request for ${v.leaveType || 'Leave'} (${formatReadableDate(v.fromDate)} – ${formatReadableDate(v.toDate)})`,
      salutation: `Dear ${v.managerName || 'Manager'},`,
      body: `I am writing to formally request ${v.leaveType || 'leave'} from ${formatReadableDate(v.fromDate)} through ${formatReadableDate(v.toDate)}, due to ${v.reason || 'personal commitments'}. I will resume regular duties immediately on the next business day.

To maintain smooth continuity during my absence, I have briefed ${v.backupPerson || 'my designated colleague'} on all priority tasks and upcoming milestones. I will remain reachable by phone for any urgent matters.

I would appreciate your approval of this request. Thank you for your support.`,
      closing: 'Sincerely,',
      suggestedSubjects: [
        `Leave Request: ${v.leaveType || 'Leave'} (${formatReadableDate(v.fromDate)} – ${formatReadableDate(v.toDate)})`,
        `Application for ${v.leaveType || 'Leave'} — ${p.fullName}`,
        `Time-Off Request — ${p.fullName}`,
      ],
    }),
  },
  {
    id: 'warning-show-cause',
    category: 'hr',
    layoutKind: 'letter',
    nameEn: 'Warning / Show Cause Letter',
    nameBn: 'সতর্কীকরণ / কারণ দর্শানো নোটিশ',
    shortDescEn: 'Compliant HR notice documenting misconduct or policy breach',
    shortDescBn: 'শৃঙ্খলা বা নীতিমালা ভঙ্গের আনুষ্ঠানিক কারণ দর্শানো চিঠি',
    defaultStyle: 'classic',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'employeeName', labelEn: 'Employee Full Name & ID', labelBn: 'কর্মীর নাম ও আইডি', type: 'text', placeholder: 'e.g. Devon Ross (ID: EMP-2024-082)', required: true },
      { key: 'designation', labelEn: 'Designation & Department', labelBn: 'পদবি ও বিভাগ', type: 'text', placeholder: 'e.g. Logistics Coordinator · Operations' },
      { key: 'noticeType', labelEn: 'Notice Severity', labelBn: 'নোটিশের ধরন', type: 'select', placeholder: '', options: ['First Written Warning', 'Formal Show Cause Notice', 'Final Written Warning'] },
      { key: 'incidentSummary', labelEn: 'Factual Incident / Policy Breach', labelBn: 'ঘটনা ও নীতিমালা ভঙ্গের বিবরণ', type: 'textarea', placeholder: 'Document specific dates, missed SLA, or policy violation objectively...', rows: 3 },
      { key: 'responseDeadline', labelEn: 'Written Explanation Deadline', labelBn: 'জবাব দাখিলের শেষ তারিখ', type: 'date', placeholder: '' },
    ],
    getInitialValues: () => ({
      employeeName: 'Devon Ross (ID: EMP-2024-082)',
      designation: 'Logistics Coordinator · Operations Department',
      noticeType: 'Formal Show Cause Notice',
      incidentSummary:
        'unapproved absence from scheduled shift duties on three consecutive working days without prior supervisory notice or medical documentation, resulting in delayed dispatch timelines',
      responseDeadline: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: v.noticeType || 'Formal Show Cause Notice',
      referenceNo: `HR/DISC/${new Date().getFullYear()}/031`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Human Resources & Administration',
      senderContact: companyContactStrip(p),
      recipientName: v.employeeName || '[Employee Name]',
      recipientOrg: v.designation || '[Department]',
      subjectLine: `${v.noticeType || 'Show Cause Notice'} — Policy Compliance Review`,
      salutation: `Dear ${cleanSalutationName(v.employeeName || '', 'Employee')},`,
      body: `This ${v.noticeType || 'formal notice'} places on record a compliance concern regarding your adherence to ${p.companyName}'s workplace standards and attendance policy.

STATEMENT OF CONCERN
Management has documented the following matter: ${v.incidentSummary || '[Objective summary of incident and dates]'}. This falls below the accountability expected of all staff members and impacts operational commitments.

REQUIRED ACTION & WRITTEN EXPLANATION
You are instructed to submit a written explanation showing cause as to why further disciplinary measures should not be taken under the Employee Handbook. Your written response must be delivered to Human Resources by close of business on ${formatReadableDate(v.responseDeadline)}.

EXPECTATION GOING FORWARD
Immediate and sustained compliance with company policy is required. A copy of this notice and your written response will be retained in your official personnel record.`,
      closing: 'Issued by Human Resources,',
      suggestedSubjects: [
        `Confidential: ${v.noticeType || 'Show Cause Notice'} — ${cleanSalutationName(v.employeeName || 'Employee', 'Employee')}`,
        `HR Policy Notice — Response Due ${formatReadableDate(v.responseDeadline)}`,
        `Official HR Memorandum — Ref HR/DISC/${new Date().getFullYear()}`,
      ],
    }),
  },

  // ======================== BUSINESS & CLIENT (7) ========================
  {
    id: 'company-profile',
    category: 'business',
    layoutKind: 'business',
    nameEn: 'Company Profile',
    nameBn: 'কোম্পানি প্রোফাইল',
    shortDescEn: 'Executive B2B capability overview for tenders & clients',
    shortDescBn: 'ক্লায়েন্ট ও টেন্ডারের জন্য পেশাদার কোম্পানি প্রোফাইল',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: false,
    supportsAts: false,
    fields: [
      { key: 'companyName', labelEn: 'Company Name', labelBn: 'কোম্পানির নাম', type: 'text', placeholder: 'Your registered company name', required: true },
      { key: 'foundedYear', labelEn: 'Established & Headquarters', labelBn: 'প্রতিষ্ঠাকাল ও সদর দপ্তর', type: 'text', placeholder: 'e.g. Founded 2018 · Metro City (Demo)' },
      { key: 'mission', labelEn: 'Mission & Value Proposition', labelBn: 'লক্ষ্য ও উদ্দেশ্য', type: 'textarea', placeholder: 'What problem you solve and who you serve...', rows: 2 },
      { key: 'services', labelEn: 'Core Services (one per line)', labelBn: 'মূল সেবাসমূহ', type: 'textarea', placeholder: 'Enterprise ERP Deployment\nManaged IT Support\nProcess Audits', rows: 3 },
      { key: 'trackRecord', labelEn: 'Key Metrics & Proof', labelBn: 'অর্জন ও ক্লায়েন্ট তালিকা', type: 'textarea', placeholder: '45+ enterprise clients · 99.4% SLA compliance', rows: 2 },
    ],
    getInitialValues: (p) => ({
      companyName: p.companyName,
      foundedYear: 'Established 2018 · Metro City (Demo)',
      mission:
        'To equip mid-market and enterprise organizations with dependable operational infrastructure, transparent reporting, and accountable managed support.',
      services:
        'Enterprise Workflow & ERP Implementation\nAnnual IT & Systems Maintenance (AMC)\nVendor Governance & Operational Auditing\nExecutive Analytics & KPI Reporting',
      trackRecord:
        '45+ Active Enterprise Accounts · 99.4% Verified SLA Compliance · Over 120 Completed B2B Rollouts Across Logistics, Manufacturing, and Financial Services.',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: `${v.companyName || p.companyName} — Corporate Profile`,
      date: formatReadableDate(todayIso()),
      senderName: v.companyName || p.companyName,
      senderTitle: p.companyTagline,
      senderContact: companyContactStrip(p),
      subjectLine: `Corporate Capability Profile — ${v.companyName || p.companyName}`,
      metadataPairs: [
        { label: 'Organization', value: v.companyName || p.companyName },
        { label: 'Established', value: v.foundedYear || '2018' },
        { label: 'Website', value: p.companyWebsite },
      ],
      body: `EXECUTIVE OVERVIEW
${v.companyName || p.companyName} (${v.foundedYear || 'Established Operations'}) is a specialized B2B partner focused on measurable operational delivery. ${v.mission || ''}

CORE CAPABILITIES & SERVICES
${(v.services || '')
  .split('\n')
  .filter(Boolean)
  .map((s) => `- ${s.replace(/^[-•]\s*/, '')}`)
  .join('\n')}

PROVEN TRACK RECORD & GOVERNANCE
${v.trackRecord || 'Trusted by enterprise leaders for consistent on-time delivery and clear service agreements.'}

WHY PARTNER WITH US
- Dedicated Account Ownership: Single senior lead accountable from scoping through post-launch review.
- Measurable SLAs: Every engagement is governed by written milestones, clear timelines, and audit-ready reporting.
- Responsive Execution: Rapid on-site and remote support aligned with international quality standards.

CONTACT & OFFICE
${p.companyAddress}
Email: ${p.companyEmail} · Phone: ${p.companyPhone} · Web: ${p.companyWebsite}`,
      suggestedSubjects: [
        `Company Profile — ${v.companyName || p.companyName}`,
        `Corporate Capabilities Overview — ${v.companyName || p.companyName}`,
        `Partner Introduction: ${v.companyName || p.companyName}`,
      ],
    }),
  },
  {
    id: 'business-proposal',
    category: 'business',
    layoutKind: 'business',
    nameEn: 'Business Proposal',
    nameBn: 'বিজনেস প্রপোজাল',
    shortDescEn: 'Structured scope, timeline, and investment proposal for clients',
    shortDescBn: 'ক্লায়েন্টের জন্য কাজের পরিধি ও বাজেটসহ বিজনেস প্রপোজাল',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'clientName', labelEn: 'Client Organization & Contact', labelBn: 'ক্লায়েন্টের নাম ও প্রতিষ্ঠান', type: 'text', placeholder: 'e.g. Horizon Demo Holdings — Morgan Lee', required: true },
      { key: 'projectTitle', labelEn: 'Proposal / Project Title', labelBn: 'প্রজেক্টের শিরোনাম', type: 'text', placeholder: 'e.g. Inventory & Order Automation Modernization', required: true },
      { key: 'problemStatement', labelEn: 'Client Challenge / Objective', labelBn: 'ক্লায়েন্টের সমস্যা ও লক্ষ্য', type: 'textarea', placeholder: 'Describe the core bottleneck or goal...', rows: 2 },
      { key: 'deliverables', labelEn: 'Proposed Scope & Deliverables', labelBn: 'কাজের পরিধি ও ডেলিভারেবলস', type: 'textarea', placeholder: 'Phase 1: Audit\nPhase 2: Deployment\nPhase 3: Training', rows: 3 },
      { key: 'timeline', labelEn: 'Delivery Timeline', labelBn: 'সময়সীমা', type: 'text', placeholder: 'e.g. 8 Weeks from Kickoff' },
      { key: 'budget', labelEn: 'Estimated Investment & Payment Terms', labelBn: 'বাজেট ও পেমেন্ট শর্তাবলী', type: 'text', placeholder: 'e.g. $14,500 (40% Kickoff, 40% UAT, 20% Go-Live)' },
    ],
    getInitialValues: () => ({
      clientName: 'Horizon Demo Holdings — Morgan Lee',
      projectTitle: 'Enterprise Workflow & Inventory Automation Rollout',
      problemStatement:
        'Manual spreadsheet reconciliation across four regional sites currently causes 48-hour reporting delays and stock discrepancies.',
      deliverables:
        'Phase 1 (Weeks 1–2): Operational Audit & Architecture Blueprint\nPhase 2 (Weeks 3–6): Core Workflow Deployment & ERP Integration\nPhase 3 (Weeks 7–8): User Acceptance Testing, Staff Training & 90-Day Warranty',
      timeline: '8 Weeks from Project Sign-off',
      budget: '$14,500 USD (40% Mobilization, 40% Milestone Delivery, 20% Final Sign-off)',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: v.projectTitle || 'Business Proposal',
      referenceNo: `PROP/${new Date().getFullYear()}/204`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Managing Partner',
      senderContact: companyContactStrip(p),
      recipientName: v.clientName || '[Client Name]',
      subjectLine: `Project Proposal: ${v.projectTitle || '[Project Title]'}`,
      metadataPairs: [
        { label: 'Prepared For', value: v.clientName || 'Client' },
        { label: 'Timeline', value: v.timeline || '8 Weeks' },
        { label: 'Investment', value: v.budget || 'As specified' },
      ],
      body: `1. EXECUTIVE SUMMARY & OBJECTIVE
${p.companyName} is pleased to present this proposal to ${v.clientName || 'your organization'} for ${v.projectTitle || 'the requested engagement'}. Our objective is to resolve your operational bottleneck directly: ${v.problemStatement || 'improving operational speed and reporting accuracy'}.

2. PROPOSED SCOPE & DELIVERABLES
${(v.deliverables || '')
  .split('\n')
  .filter(Boolean)
  .map((line) => `- ${line.replace(/^[-•]\s*/, '')}`)
  .join('\n')}

3. IMPLEMENTATION TIMELINE
Total estimated engagement duration is ${v.timeline || '8 weeks'}, governed by weekly executive checkpoints and documented milestone sign-offs.

4. COMMERCIAL INVESTMENT & TERMS
Total Project Investment: ${v.budget || '[Commercial Terms]'}.
This proposal remains valid for thirty (30) days from the date of issue. Upon written approval, a formal Statement of Work (SOW) will be executed within 3 business days.

5. NEXT STEPS
We welcome the opportunity to review this roadmap with your leadership team and refine any phase prior to kickoff.`,
      closing: 'Respectfully submitted,',
      suggestedSubjects: [
        `Proposal: ${v.projectTitle || 'Project'} — ${p.companyName}`,
        `${v.projectTitle || 'Business Proposal'} for ${v.clientName || 'Your Team'}`,
        `Scope & Investment Proposal — ${p.companyName}`,
      ],
    }),
  },
  {
    id: 'quotation',
    category: 'business',
    layoutKind: 'invoice',
    nameEn: 'Quotation',
    nameBn: 'প্রাইস কোটেশন',
    shortDescEn: 'Itemized commercial quote with automatic subtotal & tax math',
    shortDescBn: 'স্বয়ংক্রিয় হিসাব ও ভ্যাটসহ বাণিজ্যিক কোটেশন',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'clientName', labelEn: 'Client / Buyer Name', labelBn: 'ক্রেতার নাম / প্রতিষ্ঠান', type: 'text', placeholder: 'e.g. Horizon Demo Textiles', required: true },
      { key: 'clientAddress', labelEn: 'Client Address', labelBn: 'ক্রেতার ঠিকানা', type: 'text', placeholder: 'e.g. 250 Commerce Way (Demo Address)' },
      { key: 'quoteNo', labelEn: 'Quotation Number', labelBn: 'কোটেশন নম্বর', type: 'text', placeholder: 'e.g. QTN-2026-088' },
      { key: 'validUntil', labelEn: 'Valid Until', labelBn: 'মেয়াদ শেষের তারিখ', type: 'date', placeholder: '' },
      { key: 'taxPercent', labelEn: 'VAT / Tax (%)', labelBn: 'ভ্যাট / ট্যাক্স (%)', type: 'number', placeholder: 'e.g. 7.5' },
      { key: 'terms', labelEn: 'Delivery & Payment Terms', labelBn: 'ডেলিভারি ও পেমেন্ট শর্তাবলী', type: 'textarea', placeholder: 'e.g. Delivery within 10 business days of PO. 50% advance.', rows: 2 },
    ],
    getInitialValues: () => ({
      clientName: 'Horizon Demo Holdings Ltd.',
      clientAddress: '250 Commerce Way, Suite 120 (Demo Address)',
      quoteNo: `QTN-${new Date().getFullYear()}-088`,
      validUntil: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
      taxPercent: '7.5',
      terms: 'Delivery within 10 business days of Purchase Order. Payment: 50% upon confirmation, 50% upon installation and acceptance.',
    }),
    getDefaultLineItems: () => [
      { id: 'q-1', description: 'Enterprise Workstation Setup & Security Hardening', quantity: 12, unitPrice: 180 },
      { id: 'q-2', description: 'Centralized NAS Backup & Cloud Sync Configuration', quantity: 1, unitPrice: 950 },
      { id: 'q-3', description: 'Staff Onboarding Workshop & Documentation Pack', quantity: 2, unitPrice: 350 },
    ],
    generateOffline: (v, p, items = [], currency = 'USD $'): GeneratedDocumentContent => ({
      documentTitle: 'Commercial Quotation',
      referenceNo: v.quoteNo || 'QTN-2026-001',
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Commercial Lead',
      senderContact: companyContactStrip(p),
      recipientName: v.clientName || '[Client Name]',
      recipientAddress: v.clientAddress || '',
      subjectLine: `Quotation ${v.quoteNo || ''} — ${v.clientName || 'Client'}`,
      metadataPairs: [
        { label: 'Quotation #', value: v.quoteNo || 'QTN-2026-001' },
        { label: 'Issue Date', value: formatReadableDate(todayIso()) },
        { label: 'Valid Until', value: formatReadableDate(v.validUntil) },
      ],
      lineItems: items,
      taxPercent: Number(v.taxPercent) || 0,
      currency,
      body: `Thank you for inviting ${p.companyName} to submit pricing for your requirements. Below are the terms governing this quotation, valid through ${formatReadableDate(v.validUntil)}.

TERMS & CONDITIONS
${v.terms || 'Standard commercial delivery and payment terms apply.'}
- All items include standard warranty and post-delivery verification.
- To confirm this order, please issue a Purchase Order referencing Quotation #${v.quoteNo || 'QTN-2026-001'}.`,
      closing: 'Prepared and Authorized by,',
      suggestedSubjects: [
        `Quotation #${v.quoteNo || '088'} for ${v.clientName || 'Your Review'} — ${p.companyName}`,
        `Commercial Price Quote — ${p.companyName}`,
        `Requested Quotation Attached — ${v.quoteNo || 'Ref'}`,
      ],
    }),
  },
  {
    id: 'work-order',
    category: 'business',
    layoutKind: 'invoice',
    nameEn: 'Work Order',
    nameBn: 'ওয়ার্ক অর্ডার (Work Order)',
    shortDescEn: 'Binding vendor work authorization with itemized deliverables',
    shortDescBn: 'কাজের অনুমোদন ও ডেলিভারি শর্তসহ বাণিজ্যিক ওয়ার্ক অর্ডার',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'vendorName', labelEn: 'Vendor / Contractor Name', labelBn: 'ভেন্ডর / ঠিকাদারের নাম', type: 'text', placeholder: 'e.g. Prime Demo Infrastructure Ltd.', required: true },
      { key: 'vendorAddress', labelEn: 'Vendor Address', labelBn: 'ভেন্ডরের ঠিকানা', type: 'text', placeholder: 'Commercial Address (Demo)' },
      { key: 'orderNo', labelEn: 'Work Order Number', labelBn: 'ওয়ার্ক অর্ডার নম্বর', type: 'text', placeholder: 'e.g. WO-2026-0114' },
      { key: 'completionDate', labelEn: 'Required Completion Date', labelBn: 'কাজ সম্পন্নের তারিখ', type: 'date', placeholder: '' },
      { key: 'taxPercent', labelEn: 'VAT / Tax (%)', labelBn: 'ভ্যাট / ট্যাক্স (%)', type: 'number', placeholder: 'e.g. 5' },
      { key: 'scopeTerms', labelEn: 'Execution & Payment Conditions', labelBn: 'কাজের ও পেমেন্ট শর্তাবলী', type: 'textarea', placeholder: 'e.g. 30% mobilization, 70% within 15 days of signed completion certificate', rows: 2 },
    ],
    getInitialValues: () => ({
      vendorName: 'Prime Demo Infrastructure Ltd.',
      vendorAddress: '45 Industrial Park Blvd (Demo Address)',
      orderNo: `WO-${new Date().getFullYear()}-0114`,
      completionDate: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
      taxPercent: '5',
      scopeTerms: 'All materials must meet approved technical specifications. Payment: 30% upon kickoff, 70% within 15 business days of signed completion inspection.',
    }),
    getDefaultLineItems: () => [
      { id: 'wo-1', description: 'Structured Cat-6A Office Cabling & Patch Panel Termination (Nodes)', quantity: 40, unitPrice: 45 },
      { id: 'wo-2', description: 'Managed PoE Switch Installation & VLAN Segmentation', quantity: 2, unitPrice: 620 },
      { id: 'wo-3', description: 'Testing, Labeling & As-Built Network Documentation', quantity: 1, unitPrice: 480 },
    ],
    generateOffline: (v, p, items = [], currency = 'USD $'): GeneratedDocumentContent => ({
      documentTitle: 'Official Work Order',
      referenceNo: v.orderNo || 'WO-2026-0114',
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Procurement & Operations',
      senderContact: companyContactStrip(p),
      recipientName: v.vendorName || '[Vendor Name]',
      recipientAddress: v.vendorAddress || '',
      subjectLine: `Work Order Authorization #${v.orderNo || 'WO-2026'} — ${v.vendorName || 'Vendor'}`,
      metadataPairs: [
        { label: 'Work Order #', value: v.orderNo || 'WO-2026-0114' },
        { label: 'Issue Date', value: formatReadableDate(todayIso()) },
        { label: 'Completion Deadline', value: formatReadableDate(v.completionDate) },
      ],
      lineItems: items,
      taxPercent: Number(v.taxPercent) || 0,
      currency,
      body: `This Work Order formally authorizes ${v.vendorName || 'the Contractor'} to execute the itemized deliverables listed above on behalf of ${p.companyName}, to be completed on or before ${formatReadableDate(v.completionDate)}.

EXECUTION & PAYMENT TERMS
${v.scopeTerms || 'Standard vendor execution and quality sign-off terms apply.'}
- Quote Work Order #${v.orderNo || 'WO-2026-0114'} on all delivery receipts and tax invoices.
- Any variation in scope or pricing requires prior written approval from ${p.companyName}.`,
      closing: 'Authorized By,',
      suggestedSubjects: [
        `Work Order #${v.orderNo || '0114'} Issued — ${p.companyName}`,
        `Formal Work Authorization Attached — ${v.orderNo || 'WO'}`,
        `Vendor Work Order & Delivery Schedule — ${v.vendorName || 'Contractor'}`,
      ],
    }),
  },
  {
    id: 'amc-contract',
    category: 'business',
    layoutKind: 'business',
    nameEn: 'AMC Contract',
    nameBn: 'বার্ষিক রক্ষণাবেক্ষণ চুক্তি (AMC)',
    shortDescEn: 'Annual Maintenance Contract with SLA response windows & fee',
    shortDescBn: 'এসএলএ ও সেবার শর্তসহ বার্ষিক রক্ষণাবেক্ষণ চুক্তি',
    defaultStyle: 'classic',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'clientName', labelEn: 'Client Company Name', labelBn: 'ক্লায়েন্ট প্রতিষ্ঠানের নাম', type: 'text', placeholder: 'e.g. Summit Demo Logistics Ltd.', required: true },
      { key: 'coveredAssets', labelEn: 'Equipment / Systems Covered', labelBn: 'আওতাভুক্ত যন্ত্রপাতি / সিস্টেম', type: 'textarea', placeholder: 'e.g. 24 office workstations, 2 domain servers, firewall & ERP database', rows: 2 },
      { key: 'startDate', labelEn: 'Contract Start Date', labelBn: 'চুক্তি শুরুর তারিখ', type: 'date', placeholder: '' },
      { key: 'annualFee', labelEn: 'Annual Contract Value & Billing', labelBn: 'বার্ষিক চুক্তি মূল্য ও বিলিং', type: 'text', placeholder: 'e.g. $6,000/year (billed quarterly)' },
      { key: 'slaTerms', labelEn: 'Response SLA & Preventive Visits', labelBn: 'এসএলএ ও নিয়মিত ভিজিট', type: 'text', placeholder: 'e.g. 4-hour critical response · Monthly preventive audit' },
    ],
    getInitialValues: () => ({
      clientName: 'Summit Demo Logistics Ltd.',
      coveredAssets: '30 corporate workstations, 2 production ERP servers, network firewall infrastructure, and automated backup systems',
      startDate: todayIso(),
      annualFee: '$6,000 USD per annum (payable quarterly in advance)',
      slaTerms: '2-hour remote response, 6-hour on-site critical dispatch, and 1 scheduled preventive maintenance audit per month',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Annual Maintenance Contract (AMC)',
      referenceNo: `AMC/${new Date().getFullYear()}/019`,
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Authorized Representative',
      senderContact: companyContactStrip(p),
      recipientName: v.clientName || '[Client Company]',
      subjectLine: `Annual Maintenance Agreement — ${p.companyName} & ${v.clientName || '[Client]'}`,
      body: `This Annual Maintenance Contract ("Agreement") is entered into on ${formatReadableDate(todayIso())} between ${p.companyName} ("Service Provider") and ${v.clientName || '[Client Company]'} ("Client").

1. CONTRACT PERIOD
This Agreement shall remain in effect for twelve (12) months commencing on ${formatReadableDate(v.startDate)}, with optional annual renewal upon mutual written consent.

2. SCOPE OF COVERED SYSTEMS
The Service Provider shall deliver preventive and corrective maintenance for: ${v.coveredAssets || '[Covered Systems]'}.

3. SERVICE LEVEL AGREEMENT (SLA)
- Support Standards: ${v.slaTerms || 'Prompt remote and on-site technical support'}.
- Reporting: Written monthly health summaries and incident resolution logs shall be submitted to the Client's designated coordinator.

4. COMMERCIAL FEE & PAYMENT
The Annual Contract Value is ${v.annualFee || '[Annual Fee]'}. Replacement hardware components or third-party licenses outside routine servicing shall be quoted separately for prior written approval.

5. CONFIDENTIALITY & TERMINATION
Both parties agree to protect all operational and technical data accessed under this Agreement. Either party may terminate with thirty (30) days' written notice.`,
      closing: 'Agreed and Accepted By,',
      suggestedSubjects: [
        `Annual Maintenance Contract (AMC) — ${v.clientName || 'Client'}`,
        `Draft AMC Agreement for Review — ${p.companyName}`,
        `Service Level & Maintenance Contract — ${new Date().getFullYear()}`,
      ],
    }),
  },
  {
    id: 'invoice',
    category: 'business',
    layoutKind: 'invoice',
    nameEn: 'Commercial Invoice',
    nameBn: 'বাণিজ্যিক ইনভয়েস',
    shortDescEn: 'Tax-ready itemized invoice with bank & payment details',
    shortDescBn: 'আইটেমাইজড হিসাব ও ব্যাংক তথ্যসহ প্রফেশনাল ইনভয়েস',
    defaultStyle: 'modern',
    supportsLetterhead: true,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'clientName', labelEn: 'Bill To (Client Name)', labelBn: 'বিল টু (ক্লায়েন্ট)', type: 'text', placeholder: 'e.g. Pacific Demo Services Ltd.', required: true },
      { key: 'clientAddress', labelEn: 'Client Billing Address', labelBn: 'ক্লায়েন্টের ঠিকানা', type: 'text', placeholder: 'Suite, Street, City (Demo)' },
      { key: 'invoiceNo', labelEn: 'Invoice Number', labelBn: 'ইনভয়েস নম্বর', type: 'text', placeholder: 'e.g. INV-2026-0412' },
      { key: 'dueDate', labelEn: 'Payment Due Date', labelBn: 'পেমেন্টের শেষ তারিখ', type: 'date', placeholder: '' },
      { key: 'taxPercent', labelEn: 'Tax / VAT (%)', labelBn: 'ভ্যাট / ট্যাক্স (%)', type: 'number', placeholder: 'e.g. 5' },
      { key: 'bankDetails', labelEn: 'Payment / Bank Instructions', labelBn: 'ব্যাংক / পেমেন্ট বিবরণ', type: 'textarea', placeholder: 'Bank Name, Account Name, Account No., Routing/SWIFT', rows: 2 },
    ],
    getInitialValues: (p) => ({
      clientName: 'Pacific Demo Services Ltd.',
      clientAddress: 'Suite 402, Harbor Commercial Plaza (Demo Address)',
      invoiceNo: `INV-${new Date().getFullYear()}-0412`,
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      taxPercent: '5',
      bankDetails: `Bank: Metro National Demo Bank · Account Name: ${p.companyName} · A/C: 0000-1122-4892 (Demo) · SWIFT: DEMOBANKXX`,
    }),
    getDefaultLineItems: () => [
      { id: 'inv-1', description: 'Operations Advisory & ERP Audit (Phase 1)', quantity: 1, unitPrice: 2400 },
      { id: 'inv-2', description: 'Custom KPI Reporting Automation Module', quantity: 1, unitPrice: 1250 },
      { id: 'inv-3', description: 'On-Site Team Training & Documentation (Days)', quantity: 2, unitPrice: 400 },
    ],
    generateOffline: (v, p, items = [], currency = 'USD $'): GeneratedDocumentContent => ({
      documentTitle: 'Tax Invoice',
      referenceNo: v.invoiceNo || 'INV-2026-001',
      date: formatReadableDate(todayIso()),
      senderName: p.signerName || p.fullName,
      senderTitle: p.signerTitle || 'Accounts & Finance',
      senderContact: companyContactStrip(p),
      recipientName: v.clientName || '[Client Name]',
      recipientAddress: v.clientAddress || '',
      subjectLine: `Invoice ${v.invoiceNo || ''} — ${v.clientName || 'Client'}`,
      metadataPairs: [
        { label: 'Invoice #', value: v.invoiceNo || 'INV-2026-001' },
        { label: 'Invoice Date', value: formatReadableDate(todayIso()) },
        { label: 'Due Date', value: formatReadableDate(v.dueDate) },
      ],
      lineItems: items,
      taxPercent: Number(v.taxPercent) || 0,
      currency,
      body: `PAYMENT INSTRUCTIONS
${v.bankDetails || 'Please remit payment via bank transfer quoting the invoice number above.'}

NOTES
Please settle this invoice on or before ${formatReadableDate(v.dueDate)}. Kindly email the remittance confirmation to ${p.companyEmail} for immediate receipt issuance. Thank you for your business.`,
      closing: 'Authorized Signatory,',
      suggestedSubjects: [
        `Invoice #${v.invoiceNo || '0412'} from ${p.companyName} (Due ${formatReadableDate(v.dueDate)})`,
        `Billing Invoice Attached — ${v.invoiceNo || 'Ref'}`,
        `Payment Request: Invoice #${v.invoiceNo || '0412'}`,
      ],
    }),
  },
  {
    id: 'payment-reminder',
    category: 'business',
    layoutKind: 'email',
    nameEn: 'Payment Reminder Mail',
    nameBn: 'পেমেন্ট রিমাইন্ডার ইমেইল',
    shortDescEn: 'Firm yet courteous overdue invoice follow-up email',
    shortDescBn: 'বকেয়া ইনভয়েস আদায়ের ভদ্র ও স্পষ্ট রিমাইন্ডার ইমেইল',
    defaultStyle: 'minimal',
    supportsLetterhead: false,
    supportsSignature: false,
    supportsAts: false,
    fields: [
      { key: 'clientContact', labelEn: 'Client Accounts / Contact Name', labelBn: 'ক্লায়েন্টের নাম', type: 'text', placeholder: 'e.g. Morgan Lee', required: true },
      { key: 'invoiceNo', labelEn: 'Invoice Number', labelBn: 'ইনভয়েস নম্বর', type: 'text', placeholder: 'e.g. INV-2026-0389' },
      { key: 'amountDue', labelEn: 'Outstanding Amount', labelBn: 'বকেয়া টাকার পরিমাণ', type: 'text', placeholder: 'e.g. $4,672.50' },
      { key: 'dueDate', labelEn: 'Original Due Date', labelBn: 'নির্ধারিত তারিখ', type: 'date', placeholder: '' },
      { key: 'toneStage', labelEn: 'Reminder Stage', labelBn: 'রিমাইন্ডার ধাপ', type: 'select', placeholder: '', options: ['Friendly First Reminder', 'Second Follow-Up (14+ Days)', 'Final Notice Before Escalation'] },
    ],
    getInitialValues: () => ({
      clientContact: 'Morgan Lee',
      invoiceNo: 'INV-2026-0389',
      amountDue: '$4,672.50',
      dueDate: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10),
      toneStage: 'Friendly First Reminder',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => {
      const stageNote =
        v.toneStage === 'Final Notice Before Escalation'
          ? 'Because this balance remains past due, please prioritize settlement within five (5) business days to avoid any pause in scheduled support services.'
          : v.toneStage === 'Second Follow-Up (14+ Days)'
          ? 'Could you confirm the scheduled disbursement date with your accounts payable team so we can update our ledger?'
          : 'This is a courteous reminder in case the invoice was missed during your recent payment run.';

      return {
        documentTitle: 'Invoice Payment Reminder',
        date: formatReadableDate(todayIso()),
        senderName: p.signerName || p.fullName,
        senderTitle: `${p.signerTitle || 'Accounts'} · ${p.companyName}`,
        senderContact: companyContactStrip(p),
        recipientName: v.clientContact || 'Accounts Payable',
        subjectLine: `Reminder: Invoice ${v.invoiceNo || '[Ref]'} (${v.amountDue || ''}) — ${p.companyName}`,
        salutation: `Dear ${v.clientContact || 'Accounts Team'},`,
        body: `I hope your week is going well.

I am following up on Invoice #${v.invoiceNo || '[Invoice #]'} for ${v.amountDue || '[Amount]'}, which fell due on ${formatReadableDate(v.dueDate)}. ${stageNote}

For convenience, I have attached a copy of the invoice with our remittance details. If payment has already been issued, please disregard this note and reply with the transfer reference so we can reconcile your account promptly.

Thank you for your attention and partnership.`,
        closing: 'Best regards,',
        suggestedSubjects: [
          `Payment Reminder: Invoice #${v.invoiceNo || '0389'} — ${v.amountDue || ''}`,
          `Follow-Up on Invoice #${v.invoiceNo || '0389'} (${p.companyName})`,
          `Accounts Update: Invoice #${v.invoiceNo || '0389'} Due ${formatReadableDate(v.dueDate)}`,
        ],
      };
    },
  },

  // ======================== OFFICIAL & VISA (3) ========================
  {
    id: 'visa-cover-letter',
    category: 'official',
    layoutKind: 'letter',
    nameEn: 'Visa Cover Letter',
    nameBn: 'ভিসা কভার লেটার',
    shortDescEn: 'Embassy-ready travel itinerary, funding & ties statement',
    shortDescBn: 'দূতাবাসের জন্য ভ্রমণ পরিকল্পনা ও আর্থিক বিবরণসহ ভিসা আবেদন',
    defaultStyle: 'classic',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'embassyName', labelEn: 'Embassy / Consulate', labelBn: 'দূতাবাস / কনস্যুলেট', type: 'text', placeholder: 'e.g. Visa Section, Consulate General (Demo)', required: true },
      { key: 'visaType', labelEn: 'Visa Category', labelBn: 'ভিসার ধরন', type: 'select', placeholder: '', options: ['Schengen Short-Stay Visa (Type C)', 'Business / Conference Visa', 'Standard Visitor Visa', 'Student / National Visa (Type D)'] },
      { key: 'passportNo', labelEn: 'Passport Number', labelBn: 'পাসপোর্ট নম্বর', type: 'text', placeholder: 'e.g. DEMO-P9084712' },
      { key: 'travelDates', labelEn: 'Planned Travel Dates & Cities', labelBn: 'ভ্রমণের তারিখ ও শহর', type: 'text', placeholder: 'e.g. 15 Jan – 26 Jan 2027 (Destination Cities)' },
      { key: 'fundingSource', labelEn: 'Financial Sponsorship & Ties', labelBn: 'আর্থিক সংস্থান ও দেশে ফেরার নিশ্চয়তা', type: 'textarea', placeholder: 'e.g. self-funded via personal savings and full-time salary income', rows: 2 },
      { key: 'enclosedDocs', labelEn: 'Enclosed Supporting Documents', labelBn: 'সংযুক্ত কাগজপত্র', type: 'textarea', placeholder: 'Valid Passport, Employer NOC, 6-Month Bank Statement, Flight & Hotel Bookings, Travel Insurance', rows: 2 },
    ],
    getInitialValues: (p) => ({
      embassyName: 'Visa Section, Consulate General (Demo Embassy)',
      visaType: 'Schengen Short-Stay Visa (Type C)',
      passportNo: 'DEMO-P9084712',
      travelDates: '15 January 2027 to 26 January 2027 (Scheduled Business & Leisure Itinerary)',
      fundingSource: `fully self-funded through personal savings and regular salary income from my full-time position as ${p.professionalTitle} at ${p.companyName}`,
      enclosedDocs:
        'Original Valid Passport\nEmployer No Objection Certificate (NOC) & Salary Slips\n6-Month Personal Bank Statement & Solvency Certificate\nConfirmed Return Flight Reservation & Hotel Bookings\nComprehensive Travel Medical Insurance',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Visa Application Cover Letter',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: `Passport No.: ${v.passportNo || '[Passport No]'}`,
      senderContact: contactStrip(p),
      recipientName: 'The Visa Officer',
      recipientOrg: v.embassyName || '[Embassy / Consulate]',
      subjectLine: `Application for ${v.visaType || 'Visa'} — ${p.fullName} (Passport: ${v.passportNo || 'N/A'})`,
      salutation: 'Dear Visa Officer,',
      body: `I am applying for a ${v.visaType || 'visitor visa'} to travel during ${v.travelDates || '[Travel Dates]'}. My name is ${p.fullName}, holding Passport No. ${v.passportNo || '[Passport No]'}.

PURPOSE & FINANCIAL ARRANGEMENTS
The purpose of my journey is scheduled travel strictly within the dates specified in my enclosed itinerary. All expenses related to airfare, accommodation, local transport, and daily living costs are ${v.fundingSource || 'fully covered through verifiable personal funds'}.

TIES & GUARANTEED RETURN
I hold permanent full-time responsibilities as ${p.professionalTitle} at ${p.companyName}, and my employer has approved my leave for this travel period. I maintain strong professional, family, and financial commitments at home and confirm that I will return promptly before my visa expires.

ENCLOSED SUPPORTING DOCUMENTS
${(v.enclosedDocs || '')
  .split('\n')
  .filter(Boolean)
  .map((doc) => `- ${doc.replace(/^[-•]\s*/, '')}`)
  .join('\n')}

Thank you for your time and consideration of my application. Please contact me at ${p.phone} or ${p.email} if additional verification is needed.`,
      closing: 'Yours faithfully,',
      suggestedSubjects: [
        `Visa Cover Letter — ${p.fullName} (${v.visaType || 'Visa'})`,
        `Visa Submission: ${v.visaType || 'Visa'} — Passport ${v.passportNo || ''}`,
        `Embassy Dossier — ${p.fullName}`,
      ],
    }),
  },
  {
    id: 'sponsorship-invitation',
    category: 'official',
    layoutKind: 'letter',
    nameEn: 'Sponsorship / Invitation Letter',
    nameBn: 'স্পন্সরশিপ / আমন্ত্রণপত্র',
    shortDescEn: 'Formal host invitation and financial sponsorship letter for embassies',
    shortDescBn: 'দূতাবাসের জন্য আনুষ্ঠানিক আমন্ত্রণ ও আর্থিক স্পন্সরশিপ চিঠি',
    defaultStyle: 'classic',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'embassyName', labelEn: 'Embassy / Visa Section', labelBn: 'দূতাবাস / ভিসা শাখা', type: 'text', placeholder: 'e.g. The Visa Officer, Consulate General (Demo)', required: true },
      { key: 'visitorName', labelEn: 'Invitee / Visitor Full Name & Passport', labelBn: 'আমন্ত্রিত ব্যক্তির নাম ও পাসপোর্ট', type: 'text', placeholder: 'e.g. Robin Ellis (Passport: DEMO-B4521890)', required: true },
      { key: 'relationship', labelEn: 'Relationship / Purpose of Visit', labelBn: 'সম্পর্ক / ভ্রমণের উদ্দেশ্য', type: 'text', placeholder: 'e.g. Business Partner · Annual Strategy Summit' },
      { key: 'stayDuration', labelEn: 'Dates of Stay & Accommodation Address', labelBn: 'অবস্থানের সময় ও ঠিকানা', type: 'text', placeholder: 'e.g. 10 Feb – 22 Feb 2027 · Hosted at Demo Address' },
      { key: 'financialScope', labelEn: 'Financial Responsibility Covered', labelBn: 'আর্থিক দায়িত্বের বিবরণ', type: 'textarea', placeholder: 'e.g. accommodation, local transport, meals, and emergency medical coverage', rows: 2 },
    ],
    getInitialValues: (p) => ({
      embassyName: 'The Visa Officer, Consulate General (Demo)',
      visitorName: 'Robin Ellis (Passport No.: DEMO-B4521890)',
      relationship: 'Visiting Business Partner attending our Annual Operations Review',
      stayDuration: `10 February 2027 to 22 February 2027 · Hosted at ${p.address}`,
      financialScope: 'full accommodation, local transportation, daily living expenses, and emergency support for the duration of the visit',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Letter of Invitation & Sponsorship',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: `${p.professionalTitle} · ${p.companyName}`,
      senderContact: contactStrip(p),
      recipientName: 'The Visa Officer',
      recipientOrg: v.embassyName || '[Embassy / Consulate]',
      subjectLine: `Invitation & Sponsorship for ${v.visitorName || '[Visitor Name]'}`,
      salutation: 'Dear Visa Officer,',
      body: `I am writing to formally invite and sponsor ${v.visitorName || '[Visitor Full Name & Passport]'} to visit during ${v.stayDuration || '[Stay Dates & Address]'}. The invitee is my ${v.relationship || 'invited guest / associate'}.

SPONSORSHIP & ACCOMMODATION COMMITMENT
As host and sponsor, I confirm that I will provide ${v.financialScope || 'accommodation and necessary local living expenses'} throughout the stay. Enclosed with this letter are copies of my identification, proof of residence, employment verification, and recent financial statements confirming my capacity to host.

ASSURANCE OF TIMELY RETURN
I confirm that ${v.visitorName || 'my guest'} will comply with all local laws and visa terms and will depart promptly upon completing the scheduled visit.

Should your office require any additional verification, please contact me directly at ${p.phone} or ${p.email}.`,
      closing: 'Yours faithfully,',
      suggestedSubjects: [
        `Official Invitation & Sponsorship Letter — ${v.visitorName || 'Guest'}`,
        `Host Sponsorship Dossier — ${p.fullName}`,
        `Letter of Invitation (${v.relationship || 'Visit'})`,
      ],
    }),
  },
  {
    id: 'formal-application',
    category: 'official',
    layoutKind: 'letter',
    nameEn: 'Formal Bank / Authority Application',
    nameBn: 'আনুষ্ঠানিক ব্যাংক / দাপ্তরিক আবেদনপত্র',
    shortDescEn: 'Versatile official request for banks, authorities, or institutions',
    shortDescBn: 'ব্যাংক, সরকারি অফিস বা প্রতিষ্ঠানের জন্য আনুষ্ঠানিক আবেদন',
    defaultStyle: 'classic',
    supportsLetterhead: false,
    supportsSignature: true,
    supportsAts: false,
    fields: [
      { key: 'recipientTitle', labelEn: 'Recipient Title / Authority', labelBn: 'প্রাপকের পদবি', type: 'text', placeholder: 'e.g. The Branch Manager / The Registrar', required: true },
      { key: 'organization', labelEn: 'Institution / Office Name', labelBn: 'প্রতিষ্ঠানের নাম', type: 'text', placeholder: 'e.g. Metro National Demo Bank', required: true },
      { key: 'subject', labelEn: 'Application Subject', labelBn: 'আবেদনের বিষয়', type: 'text', placeholder: 'e.g. Request for Bank Solvency Certificate & 6-Month Statement' },
      { key: 'referenceInfo', labelEn: 'Account / Roll / Reference ID', labelBn: 'অ্যাকাউন্ট / রোল / রেফারেন্স নম্বর', type: 'text', placeholder: 'e.g. Account No. 0000-2301-9844 (Demo)' },
      { key: 'requestDetails', labelEn: 'Clear Request & Purpose', labelBn: 'আবেদনের বিস্তারিত বিবরণ', type: 'textarea', placeholder: 'Explain what you are requesting and when you need it...', rows: 3 },
    ],
    getInitialValues: () => ({
      recipientTitle: 'The Branch Manager',
      organization: 'Metro National Demo Bank, Central Branch',
      subject: 'Request for Official Bank Solvency Certificate and Stamped 6-Month Statement',
      referenceInfo: 'Account No. 0000-2301-9844 (Demo)',
      requestDetails:
        'I require an official bank solvency certificate and a stamped six-month account statement for an upcoming international visa submission. I would appreciate it if these documents could be issued within two business days.',
    }),
    generateOffline: (v, p): GeneratedDocumentContent => ({
      documentTitle: 'Formal Application',
      date: formatReadableDate(todayIso()),
      senderName: p.fullName,
      senderTitle: v.referenceInfo || p.professionalTitle,
      senderContact: contactStrip(p),
      recipientName: v.recipientTitle || 'The Concerned Authority',
      recipientOrg: v.organization || '[Institution Name]',
      subjectLine: v.subject || 'Formal Application Request',
      salutation: 'Dear Sir/Madam,',
      body: `I, ${p.fullName} (${v.referenceInfo || 'Ref on file'}), am submitting this formal application regarding: ${v.subject || 'the matter noted above'}.

${v.requestDetails || 'I kindly request your office to review and process my application at your earliest convenience.'}

Required identification and supporting verification details are enclosed for your review. Should any standard administrative fee apply, I authorize processing under standard institutional guidelines.

Thank you for your prompt assistance.`,
      closing: 'Yours faithfully,',
      suggestedSubjects: [
        v.subject || 'Formal Application',
        `Application: ${v.subject || 'Official Request'} — ${p.fullName}`,
        `Official Request (${v.referenceInfo || p.fullName})`,
      ],
    }),
  },
];

export function getTemplateById(id: string): TemplateDefinition {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];
}

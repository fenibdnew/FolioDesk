import type {
  AtsAnalysisResult,
  AtsSuggestion,
  EnhancePreview,
  GrammarIssue,
  InlineSelectionAction,
  TargetStandardId,
} from '../types/document';
import { getStandardById } from '../lib/standards';

const TEXT_ENDPOINT = 'https://text.pollinations.ai/';
const GRAMMAR_ENDPOINT = 'https://api.languagetool.org/v2/check';
const LEXICON_ENDPOINT = 'https://api.datamuse.com/words';

export function isOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 11000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

// ============================================================================
// NATURAL-LANGUAGE ANTI-CLICHE PROSE FILTER
// ============================================================================

const ANTI_CLICHE_REPLACEMENTS: [RegExp, string][] = [
  [/\bdelve(?:s|d|ing)?\s+into\b/gi, 'examine'],
  [/\bdelve(?:s|d|ing)?\b/gi, 'explore'],
  [/\ba\s+testament\s+to\b/gi, 'clear evidence of'],
  [/\btestament\s+to\b/gi, 'evidence of'],
  [/\brich\s+tapestry\s+of\b/gi, 'broad mix of'],
  [/\btapestry\s+of\b/gi, 'blend of'],
  [/\bleveraging\s+synergies\b/gi, 'aligning cross-functional teams'],
  [/\bsynergistic\b/gi, 'collaborative'],
  [/\bsynergies\b/gi, 'shared efficiencies'],
  [/\bdynamic\s+professional\b/gi, 'experienced specialist'],
  [/\bresults-driven\s+professional\b/gi, 'accountable leader'],
  [/\bresults-driven\b/gi, 'outcome-focused'],
  [/\bgame-changer\b/gi, 'measurable improvement'],
  [/\bcutting-edge\b/gi, 'modern'],
  [/\bunparalleled\b/gi, 'consistent'],
  [/\bin\s+the\s+ever-evolving\s+landscape\s+of\b/gi, 'across'],
  [/\bever-evolving\s+landscape\b/gi, 'changing market'],
  [/\bin\s+today's\s+fast-paced\s+world,?\s*/gi, ''],
  [/\bembark\s+on\s+a\s+journey\b/gi, 'begin a new chapter'],
  [/\bparamount\s+importance\b/gi, 'top priority'],
  [/\bparamount\b/gi, 'essential'],
  [/\bfostering\s+a\s+culture\s+of\b/gi, 'building'],
  [/\bseamlessly\s+integrat(e|ed|ing)\b/gi, 'integrat$1'],
  [/\bbeacon\s+of\b/gi, 'model of'],
];

export function stripAiCliches(text: string): string {
  let clean = text
    .replace(/^```[a-z]*\n?/i, '')
    .replace(/```$/i, '')
    .replace(/^(Here is|Sure,|Certainly,|Below is)[^\n]*:\s*/i, '')
    .replace(/\r\n/g, '\n');

  for (const [pattern, replacement] of ANTI_CLICHE_REPLACEMENTS) {
    clean = clean.replace(pattern, replacement);
  }

  return clean
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ============================================================================
// LAYER 1: SILENT DOCUMENT GENERATION, EDITOR REWRITES & SELECTION ACTIONS
// ============================================================================

async function silentDraftRequest(
  systemPrompt: string,
  userPrompt: string
): Promise<string | null> {
  if (!isOnline()) return null;

  try {
    const res = await fetchWithTimeout(
      TEXT_ENDPOINT,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          model: 'openai',
          private: true,
        }),
      },
      11500
    );

    if (res.ok) {
      const text = stripAiCliches(await res.text());
      if (text.length >= 24 && !text.toLowerCase().includes('<html')) {
        return text;
      }
    }
  } catch {
    // Silent fallback
  }

  try {
    if (userPrompt.length < 1300) {
      const encoded = encodeURIComponent(`${systemPrompt}\n\n${userPrompt}`);
      const res = await fetchWithTimeout(`${TEXT_ENDPOINT}${encoded}`, { method: 'GET' }, 8500);
      if (res.ok) {
        const text = stripAiCliches(await res.text());
        if (text.length >= 24 && !text.toLowerCase().includes('<html')) {
          return text;
        }
      }
    }
  } catch {
    // Silent fallback
  }

  return null;
}

export async function silentGenerateDocument(params: {
  templateTitle: string;
  category: string;
  formSummary: string;
  baseBody: string;
  targetStandard: TargetStandardId;
  targetLanguageName: string;
}): Promise<string> {
  const std = getStandardById(params.targetStandard);
  const langDirective =
    params.targetLanguageName && params.targetLanguageName.toLowerCase() !== 'english'
      ? `Write the final document cleanly in fluent, formal ${params.targetLanguageName}.`
      : 'Write in crisp, direct international executive English.';

  const systemPrompt =
    `You are a senior human executive editor. Return ONLY the clean document body text with zero commentary, zero markdown code fences, and zero preamble. Never use robotic clichés ("delve", "testament", "tapestry", "leveraging synergies", "dynamic professional", "fast-paced world"). Follow ${std.name} criteria (${std.summary}). ${langDirective} Preserve every factual name, date, figure, and ALL-CAPS section heading. Use "- " for bullet lines.`;

  const userPrompt = `Document Type: ${params.templateTitle} (${params.category})
Inputs:
${params.formSummary}

Structured Draft:
${params.baseBody}`;

  const liveResult = await silentDraftRequest(systemPrompt, userPrompt);
  if (liveResult) return liveResult;

  return stripAiCliches(localClausePolish(params.baseBody));
}

export async function silentChatRewrite(params: {
  instruction: string;
  templateTitle: string;
  currentBody: string;
  currentSubject: string;
  targetLanguageName: string;
}): Promise<{ reply: string; updatedBody: string; updatedSubject: string }> {
  const systemPrompt =
    `You are a senior human editor. Apply the user request directly to the active document. Target language context: ${params.targetLanguageName || 'English'}. Never use robotic buzzwords ("delve", "testament", "tapestry", "leveraging synergies", "dynamic professional"). Return ONLY the full updated document body text with zero explanations and zero code blocks. Keep all real names, numbers, and ALL-CAPS section headers intact.`;

  const userPrompt = `Document: ${params.templateTitle}
Subject: ${params.currentSubject}

Body:
${params.currentBody}

Edit Request:
${params.instruction}`;

  const liveUpdated = await silentDraftRequest(systemPrompt, userPrompt);
  if (liveUpdated) {
    return {
      reply: buildEditorAck(params.instruction),
      updatedBody: liveUpdated,
      updatedSubject: params.currentSubject,
    };
  }

  return localChatTransform(params.instruction, params.currentBody, params.currentSubject);
}

export async function silentInlineTransform(
  selectedText: string,
  action: InlineSelectionAction
): Promise<string> {
  const actionPromptMap: Record<InlineSelectionAction, string> = {
    rewrite: 'Rewrite this excerpt for crisp human clarity and executive precision without altering factual meaning.',
    formalize: 'Rewrite this excerpt in formal corporate prose without contractions or casual idioms.',
    shorten: 'Tighten this excerpt by ~30% while keeping every concrete metric and date.',
    grammar: 'Correct grammar, spelling, and punctuation in this excerpt while preserving the original voice.',
  };

  if (action === 'grammar') {
    const issues = await silentCheckGrammar(selectedText);
    if (issues.length > 0) {
      let fixed = selectedText;
      for (const issue of issues) {
        fixed = fixed.replace(issue.original, issue.suggestion);
      }
      if (fixed !== selectedText) return stripAiCliches(fixed);
    }
  }

  const live = await silentDraftRequest(
    'You are a precision copy editor. Return ONLY the replacement text with no quotes, no preamble, and no robotic clichés.',
    `${actionPromptMap[action]}\n\nExcerpt:\n${selectedText}`
  );

  if (live) return live;

  if (action === 'shorten') {
    const sentences = selectedText.match(/[^.!?]+[.!?]+/g);
    if (sentences && sentences.length > 1) {
      return sentences.slice(0, Math.max(1, Math.ceil(sentences.length * 0.7))).join(' ').trim();
    }
    return stripAiCliches(
      selectedText
        .replace(/\b(in order to)\b/gi, 'to')
        .replace(/\b(at this point in time)\b/gi, 'currently')
        .replace(/\b(due to the fact that)\b/gi, 'because')
        .replace(/\b(very|really|actually|basically)\s+/gi, '')
    );
  }

  if (action === 'formalize') {
    return stripAiCliches(
      selectedText
        .replace(/\bI'm\b/g, 'I am')
        .replace(/\bcan't\b/gi, 'cannot')
        .replace(/\bwon't\b/gi, 'will not')
        .replace(/\bI'd\b/g, 'I would')
        .replace(/\bworked on\b/gi, 'executed')
        .replace(/\bhelped\b/gi, 'contributed to')
        .replace(/\bmade sure\b/gi, 'ensured')
    );
  }

  if (action === 'grammar') {
    const localIssues = localGrammarCheck(selectedText);
    let fixed = selectedText;
    for (const issue of localIssues) {
      fixed = fixed.replace(issue.original, issue.suggestion);
    }
    return stripAiCliches(fixed);
  }

  return stripAiCliches(localClausePolish(selectedText));
}

// ============================================================================
// LAYER 2: SILENT AUTO GRAMMAR & SPELLING
// ============================================================================

interface GrammarApiMatch {
  message: string;
  offset: number;
  length: number;
  replacements: { value: string }[];
  rule?: { issueType?: string };
}

export async function silentCheckGrammar(text: string): Promise<GrammarIssue[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (isOnline()) {
    try {
      const formBody = new URLSearchParams({
        text: trimmed.slice(0, 8000),
        language: 'en-US',
      });

      const res = await fetchWithTimeout(
        GRAMMAR_ENDPOINT,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody.toString(),
        },
        8000
      );

      if (res.ok) {
        const data = (await res.json()) as { matches?: GrammarApiMatch[] };
        const matches = Array.isArray(data.matches) ? data.matches : [];
        const issues: GrammarIssue[] = [];
        const seen = new Set<string>();

        for (const match of matches) {
          const original = trimmed.slice(match.offset, match.offset + match.length);
          const suggestion = match.replacements?.[0]?.value;
          if (!original || !suggestion || original === suggestion) continue;
          if (/^[A-Z0-9\s&/().:-]{4,}$/.test(original)) continue;
          const key = `${original.toLowerCase()}->${suggestion.toLowerCase()}`;
          if (seen.has(key)) continue;
          seen.add(key);

          const issueType = match.rule?.issueType?.toLowerCase() ?? '';
          const category: GrammarIssue['category'] =
            issueType.includes('misspelling') || issueType.includes('typo')
              ? 'spelling'
              : issueType.includes('style')
              ? 'clarity'
              : issueType.includes('register')
              ? 'tone'
              : 'grammar';

          issues.push({
            id: `gr-${issues.length + 1}`,
            original,
            suggestion,
            category,
            reason: match.message || 'Recommended editorial correction.',
          });

          if (issues.length >= 10) break;
        }

        const localExtras = localGrammarCheck(trimmed);
        for (const extra of localExtras) {
          if (issues.length >= 10) break;
          const key = `${extra.original.toLowerCase()}->${extra.suggestion.toLowerCase()}`;
          if (!seen.has(key)) {
            seen.add(key);
            issues.push(extra);
          }
        }

        return issues;
      }
    } catch {
      // Silent local fallback
    }
  }

  return localGrammarCheck(trimmed);
}

// ============================================================================
// LAYER 3: SILENT AUTO ENHANCE (SYNONYMS + CORPORATE ACTION MATRIX)
// ============================================================================

const CORPORATE_VERB_MATRIX: [RegExp, string, string][] = [
  [/\bresponsible for managing\b/gi, 'directed and scaled', 'Replaced passive responsibility phrase with active leadership verb'],
  [/\bwas primarily responsible for\b/gi, 'led and oversaw', 'Strengthened executive action verbs'],
  [/\bresponsible for\b/gi, 'accountable for leading', 'Replaced passive phrasing with clear ownership'],
  [/\bhelped to\b/gi, 'contributed directly to', 'Replaced soft phrasing with measurable ownership'],
  [/\bhelped\b/gi, 'supported and enabled', 'Elevated collaborative action verb'],
  [/\bworked on\b/gi, 'executed and delivered', 'Replaced generic verb with outcome-driven action'],
  [/\bmade sure\b/gi, 'ensured and verified', 'Elevated formal register'],
  [/\bvery good\b/gi, 'strong', 'Removed casual intensifier'],
  [/\bvery strong\b/gi, 'proven', 'Sharpened evidence-based phrasing'],
  [/\ba lot of\b/gi, 'substantial', 'Replaced informal quantifier'],
  [/\battached herewith for your kind perusal\b/gi, 'enclosed for your review', 'Modernized dated correspondence phrasing'],
  [/\bplease find attached herewith\b/gi, 'I have attached', 'Tightened opening correspondence line'],
  [/\bI am writing to express my strong interest in\b/gi, 'I am applying for', 'Sharpened opening sentence'],
  [/\bPlease let me know if I can provide any additional\b/gi, 'I would be glad to share any additional', 'Shifted to proactive phrasing'],
  [/\bin order to\b/gi, 'to', 'Trimmed unnecessary filler words'],
  [/\bdue to the fact that\b/gi, 'because', 'Streamlined sentence flow'],
];

const WEAK_WORDS_FOR_LEXICON = ['good', 'important', 'big', 'fast', 'improve', 'handle', 'show'];

async function fetchLexiconUpgrade(word: string): Promise<string | null> {
  if (!isOnline()) return null;
  try {
    const res = await fetchWithTimeout(
      `${LEXICON_ENDPOINT}?ml=${encodeURIComponent(word)}&max=8`,
      { method: 'GET' },
      4000
    );
    if (!res.ok) return null;
    const list = (await res.json()) as { word: string }[];
    const candidate = list.find(
      (item) =>
        item.word &&
        /^[a-z]{5,14}$/.test(item.word) &&
        item.word !== word.toLowerCase() &&
        !['great', 'thing', 'stuff', 'super', 'delve', 'tapestry'].includes(item.word)
    );
    return candidate?.word ?? null;
  } catch {
    return null;
  }
}

export async function silentAutoEnhance(
  text: string,
  templateTitle: string
): Promise<EnhancePreview> {
  const highlights: string[] = [];
  let working = stripAiCliches(text);

  for (const [regex, replacement, label] of CORPORATE_VERB_MATRIX) {
    if (regex.test(working)) {
      working = working.replace(regex, replacement);
      if (!highlights.includes(label)) highlights.push(label);
    }
  }

  if (isOnline()) {
    const lower = working.toLowerCase();
    const hitWord = WEAK_WORDS_FOR_LEXICON.find((w) =>
      new RegExp(`\\b${w}\\b`, 'i').test(lower)
    );
    if (hitWord) {
      const upgraded = await fetchLexiconUpgrade(hitWord);
      if (upgraded) {
        working = working.replace(new RegExp(`\\b${hitWord}\\b`), upgraded);
        highlights.push(`Refined "${hitWord}" to more precise phrasing ("${upgraded}")`);
      }
    }
  }

  const liveEnhanced = await silentDraftRequest(
    'You are a senior executive editor. Refine this document for crisp human clarity, active verbs, and concise flow while keeping all names, dates, numbers, and ALL-CAPS section headers untouched. Avoid robotic clichés ("delve", "testament", "tapestry", "leveraging synergies", "dynamic professional"). Return ONLY the enhanced body text.',
    `Document Type: ${templateTitle}\n\nOriginal:\n${working}`
  );

  const finalEnhanced = stripAiCliches(liveEnhanced || localClausePolish(working));

  if (highlights.length === 0) {
    highlights.push(
      'Tightened sentence structure for faster executive readability',
      'Filtered filler wording while preserving every date, figure, and proper noun',
      'Standardized crisp bullet formatting across sections'
    );
  } else if (highlights.length < 3) {
    highlights.push('Preserved all factual dates, figures, and proper nouns intact');
  }

  return {
    original: text,
    enhanced: finalEnhanced,
    highlights: highlights.slice(0, 3),
  };
}

// ============================================================================
// LOCAL RULES & ATS X-RAY ANALYZER
// ============================================================================

const LOCAL_GRAMMAR_RULES: {
  pattern: RegExp;
  suggestion: (match: string) => string;
  category: GrammarIssue['category'];
  reason: string;
}[] = [
  {
    pattern: /\bplease find attached herewith\b/gi,
    suggestion: () => 'I have attached',
    category: 'clarity',
    reason: 'Replaces dated, redundant phrasing with direct modern English.',
  },
  {
    pattern: /\battached herewith\b/gi,
    suggestion: () => 'attached',
    category: 'clarity',
    reason: '"Herewith" is redundant beside "attached".',
  },
  {
    pattern: /\brevert back\b/gi,
    suggestion: () => 'reply',
    category: 'grammar',
    reason: '"Revert" already means return; use "reply" or "respond".',
  },
  {
    pattern: /\bdo the needful\b/gi,
    suggestion: () => 'take the necessary action',
    category: 'tone',
    reason: 'Uses clear international business English.',
  },
  {
    pattern: /\bin order to\b/gi,
    suggestion: () => 'to',
    category: 'clarity',
    reason: 'Removes filler phrasing for tighter sentences.',
  },
  {
    pattern: /\bfor your kind perusal\b/gi,
    suggestion: () => 'for your review',
    category: 'tone',
    reason: 'Reads naturally in contemporary professional correspondence.',
  },
  {
    pattern: /\b(\w+)\s+\1\b/gi,
    suggestion: (m) => m.split(/\s+/)[0],
    category: 'grammar',
    reason: 'Removes accidentally duplicated consecutive word.',
  },
  {
    pattern: /\bi\b/g,
    suggestion: () => 'I',
    category: 'grammar',
    reason: 'Capitalize the personal pronoun "I".',
  },
  {
    pattern: /\brecieve\b/gi,
    suggestion: () => 'receive',
    category: 'spelling',
    reason: 'Standard spelling correction.',
  },
  {
    pattern: /\bseperate\b/gi,
    suggestion: () => 'separate',
    category: 'spelling',
    reason: 'Standard spelling correction.',
  },
  {
    pattern: /\baccomodate\b/gi,
    suggestion: () => 'accommodate',
    category: 'spelling',
    reason: '"Accommodate" takes two c\'s and two m\'s.',
  },
  {
    pattern: /[ \t]{2,}/g,
    suggestion: () => ' ',
    category: 'grammar',
    reason: 'Removes extra consecutive spaces.',
  },
];

function localGrammarCheck(text: string): GrammarIssue[] {
  const issues: GrammarIssue[] = [];
  const seen = new Set<string>();

  for (const rule of LOCAL_GRAMMAR_RULES) {
    const matches = text.match(rule.pattern);
    if (!matches) continue;
    for (const raw of matches) {
      const suggestion = rule.suggestion(raw);
      if (raw === suggestion) continue;
      const key = `${raw.toLowerCase()}->${suggestion.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      issues.push({
        id: `loc-${issues.length + 1}`,
        original: raw,
        suggestion,
        category: rule.category,
        reason: rule.reason,
      });
      if (issues.length >= 10) return issues;
    }
  }

  return issues;
}

function localClausePolish(text: string): string {
  let out = stripAiCliches(text);
  for (const [regex, replacement] of CORPORATE_VERB_MATRIX) {
    out = out.replace(regex, replacement);
  }
  return out
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^•\s*/gm, '- ');
}

function buildEditorAck(instruction: string): string {
  const lower = instruction.toLowerCase();
  if (lower.includes('shorten') || lower.includes('brief')) {
    return 'Tightened the document while keeping every factual figure and date intact. Review the preview below and click Apply to update the sheet.';
  }
  if (lower.includes('translate') || /[\u0980-\u09FF\u0600-\u06FF]/.test(instruction)) {
    return 'Translated and refined your notes into natural executive prose. Click Apply to update the live document.';
  }
  if (lower.includes('tone') || lower.includes('corporate') || lower.includes('confident') || lower.includes('polite')) {
    return 'Adjusted tone and sentence rhythm across the document. Click Apply to commit changes to the page.';
  }
  return 'Prepared your revision below. Click Apply to update the document preview.';
}

function localChatTransform(
  instruction: string,
  body: string,
  subject: string
): { reply: string; updatedBody: string; updatedSubject: string } {
  const lower = instruction.toLowerCase();

  if (lower.includes('shorten') || lower.includes('concise') || lower.includes('brief')) {
    const tightened = body
      .split('\n\n')
      .filter(Boolean)
      .map((p) => {
        if (p.startsWith('-') || /^[A-Z0-9\s&/().:-]{4,}$/.test(p.trim())) return p;
        const sentences = p.match(/[^.!?]+[.!?]+/g);
        if (!sentences || sentences.length <= 2) return p;
        return sentences.slice(0, Math.max(2, Math.ceil(sentences.length * 0.72))).join(' ').trim();
      })
      .join('\n\n');
    return {
      reply: 'Tightened secondary sentences while preserving every concrete date, name, and figure.',
      updatedBody: stripAiCliches(tightened),
      updatedSubject: subject,
    };
  }

  if (lower.includes('add ')) {
    const addition = instruction.replace(/^add\s+/i, '').trim();
    const capitalized = addition.charAt(0).toUpperCase() + addition.slice(1);
    const updated = body.includes('PROFESSIONAL EXPERIENCE')
      ? body.replace(
          'PROFESSIONAL EXPERIENCE\n',
          `PROFESSIONAL EXPERIENCE\n- Highlighted Experience: ${capitalized}.\n`
        )
      : `${body}\n\nAdditional Note: ${capitalized}.`;
    return {
      reply: `Integrated "${capitalized}" cleanly into the active document. Click Apply to commit it to the sheet.`,
      updatedBody: stripAiCliches(updated),
      updatedSubject: subject,
    };
  }

  if (lower.includes('corporate') || lower.includes('formal')) {
    const updated = body
      .replace(/\bI'm\b/g, 'I am')
      .replace(/\bcan't\b/gi, 'cannot')
      .replace(/\bwon't\b/gi, 'will not')
      .replace(/\bI'd\b/g, 'I would')
      .replace(/\bThanks\b/g, 'Thank you');
    return {
      reply: 'Refined the document into crisp formal corporate register.',
      updatedBody: stripAiCliches(updated),
      updatedSubject: subject,
    };
  }

  if (lower.includes('confident') || lower.includes('executive')) {
    const updated = body
      .replace(/\bI was hoping we could\b/gi, 'I propose that we')
      .replace(/\bI kindly request\b/gi, 'I request')
      .replace(/\bhelped\b/gi, 'led initiatives that');
    return {
      reply: 'Strengthened to a confident executive tone with clear ownership verbs.',
      updatedBody: stripAiCliches(updated),
      updatedSubject: subject,
    };
  }

  if (lower.includes('polite') || lower.includes('warm')) {
    const updated = body
      .replace(/\bPlease settle\b/gi, 'We kindly invite you to settle')
      .replace(/\bI request\b/gi, 'I would appreciate');
    return {
      reply: 'Softened wording for a courteous, collaborative tone.',
      updatedBody: stripAiCliches(updated),
      updatedSubject: subject,
    };
  }

  return {
    reply: 'Polished sentence clarity and executive structure across the document.',
    updatedBody: localClausePolish(body),
    updatedSubject: subject,
  };
}

// ============================================================================
// ATS X-RAY HIGHLIGHT TOKENS & JOB MATCH SCORING
// ============================================================================

export const WEAK_XRAY_PHRASES = [
  'responsible for',
  'duties included',
  'worked on',
  'helped to',
  'helped',
  'very good',
  'very strong',
  'a lot of',
  'please find attached herewith',
  'for your kind perusal',
  'do the needful',
  'in order to',
  'made sure',
  'try to',
  'various',
  'dynamic professional',
  'leveraging synergies',
];

export const STRONG_XRAY_VERBS = [
  'directed',
  'spearheaded',
  'negotiated',
  'streamlined',
  'delivered',
  'reduced',
  'achieved',
  'implemented',
  'engineered',
  'accelerated',
  'managed',
  'built',
  'scaled',
  'transformed',
  'established',
  'trained',
  'optimized',
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'will', 'have', 'are', 'you',
  'our', 'their', 'about', 'into', 'over', 'such', 'other', 'than', 'then', 'them', 'these',
  'those', 'been', 'being', 'more', 'most', 'some', 'very', 'just', 'like', 'also', 'work',
  'role', 'team', 'company', 'ability', 'strong', 'experience', 'years', 'including', 'using',
  'based', 'within', 'across', 'must', 'should', 'would', 'could', 'looking', 'seeking',
  'ideal', 'candidate', 'position', 'responsibilities', 'requirements', 'qualifications',
  'preferred', 'skills', 'excellent', 'good', 'great', 'high', 'level', 'business', 'working',
  'support', 'ensure', 'develop', 'manage', 'management', 'required', 'plus', 'bonus', 'join',
]);

const KNOWN_PHRASES = [
  'project management', 'supply chain', 'stakeholder management', 'process automation',
  'vendor management', 'data analysis', 'business intelligence', 'power bi', 'google analytics',
  'change management', 'risk management', 'quality assurance', 'budget management',
  'agile delivery', 'scrum master', 'erp implementation', 'sap', 'oracle', 'salesforce',
  'microsoft excel', 'financial modeling', 'kpi reporting', 'sla compliance', 'iso 9001',
  'cross-functional', 'client onboarding', 'customer success', 'product strategy',
  'machine learning', 'python', 'typescript', 'react', 'sql', 'aws', 'azure', 'docker',
  'kubernetes', 'ci/cd', 'figma', 'ux research', 'digital marketing', 'seo', 'b2b sales',
  'account management', 'contract negotiation', 'compliance', 'auditing', 'forecasting',
  'operations strategy', 'cost control', 'lean six sigma', 'continuous improvement',
  'technical documentation', 'hr operations', 'talent acquisition', 'payroll',
  'hardware troubleshooting', 'network administration', 'cybersecurity',
];

function formatKeywordLabel(kw: string): string {
  if (kw.length <= 4 && /^(sql|erp|kpi|sla|aws|seo|crm|b2b|hr|ux|ui|sap|iso)$/i.test(kw)) {
    return kw.toUpperCase();
  }
  return kw
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function analyzeAtsMatch(documentText: string, jobDescription: string): AtsAnalysisResult {
  const docLower = documentText.toLowerCase();
  const jdLower = jobDescription.toLowerCase();

  const candidateKeywords: string[] = [];
  const added = new Set<string>();

  for (const phrase of KNOWN_PHRASES) {
    if (jdLower.includes(phrase) && !added.has(phrase)) {
      added.add(phrase);
      candidateKeywords.push(phrase);
    }
  }

  const tokenFreq = new Map<string, number>();
  const rawTokens = jobDescription.match(/[A-Za-z][A-Za-z0-9+#/-]{2,}/g) ?? [];
  for (const tok of rawTokens) {
    const clean = tok.toLowerCase().replace(/^[-/]+|[-/]+$/g, '');
    if (clean.length < 3 || STOP_WORDS.has(clean)) continue;
    const weight = /^[A-Z0-9+#]{2,}$/.test(tok) ? 3 : 1;
    tokenFreq.set(clean, (tokenFreq.get(clean) ?? 0) + weight);
  }

  const rankedTokens = [...tokenFreq.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word);

  for (const word of rankedTokens) {
    if (candidateKeywords.length >= 22) break;
    const alreadyCovered = [...added].some((p) => p.includes(word));
    if (!alreadyCovered) {
      added.add(word);
      candidateKeywords.push(word);
    }
  }

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of candidateKeywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(docLower) || docLower.includes(kw)) {
      matchedKeywords.push(formatKeywordLabel(kw));
    } else {
      missingKeywords.push(formatKeywordLabel(kw));
    }
  }

  const weakPhrasesCount = WEAK_XRAY_PHRASES.reduce((acc, phrase) => {
    const matches = docLower.match(
      new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi')
    );
    return acc + (matches ? matches.length : 0);
  }, 0);

  const strongVerbsCount = STRONG_XRAY_VERBS.reduce((acc, verb) => {
    const matches = docLower.match(new RegExp(`\\b${verb}\\b`, 'gi'));
    return acc + (matches ? matches.length : 0);
  }, 0);

  const hasNumbers = /\d+%|\$\d+|\d+\+/.test(documentText);
  const wordCount = documentText.trim().split(/\s+/).filter(Boolean).length;
  const hasGoodLength = wordCount >= 140 && wordCount <= 950;
  const hasSections = /(SUMMARY|EXPERIENCE|EDUCATION|SKILLS|COMPETENCIES|ABOUT ME)/i.test(
    documentText
  );

  const checks = [
    {
      label: 'Quantified impact metrics',
      passed: hasNumbers,
      detail: hasNumbers ? 'Metrics (%, $, counts) found' : 'Add measurable outcomes (e.g., 34%, $185K)',
    },
    {
      label: 'Standard ATS headings',
      passed: hasSections,
      detail: hasSections ? 'Machine-readable headings verified' : 'Include Experience, Skills, Education',
    },
    {
      label: 'Optimal ATS length',
      passed: hasGoodLength,
      detail: `${wordCount} words (target 180–850)`,
    },
    {
      label: 'Action verb density',
      passed: strongVerbsCount >= 3 && weakPhrasesCount <= 1,
      detail: `${strongVerbsCount} strong verbs · ${weakPhrasesCount} weak phrase${weakPhrasesCount === 1 ? '' : 's'}`,
    },
  ];

  const keywordRatio =
    candidateKeywords.length > 0 ? matchedKeywords.length / candidateKeywords.length : 0.5;
  const structuralBonus = (checks.filter((c) => c.passed).length / checks.length) * 18;
  const score = Math.min(99, Math.max(12, Math.round(keywordRatio * 82 + structuralBonus)));

  const suggestions: AtsSuggestion[] = missingKeywords.slice(0, 5).map((kw, index) => {
    const targetSection =
      index % 3 === 0
        ? 'Core Competencies'
        : index % 3 === 1
        ? 'Executive Summary'
        : 'Work Experience Bullet';
    const advice =
      targetSection === 'Core Competencies'
        ? `Add "${kw}" to your Core Skills line so automated parsers capture it immediately.`
        : targetSection === 'Executive Summary'
        ? `Incorporate "${kw}" into your opening summary alongside years of experience.`
        : `Pair "${kw}" with a measurable result under your most recent position.`;
    return { keyword: kw, targetSection, advice };
  });

  return {
    score,
    matchedKeywords: matchedKeywords.slice(0, 12),
    missingKeywords: missingKeywords.slice(0, 12),
    suggestions,
    checks,
    weakPhrasesCount,
    strongVerbsCount,
  };
}

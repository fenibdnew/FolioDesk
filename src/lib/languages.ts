export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  region: string;
  voiceLocale: string;
  rtl: boolean;
}

export const WORLD_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English (International)', region: 'Global', voiceLocale: 'en-US', rtl: false },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', region: 'South Asia', voiceLocale: 'bn-BD', rtl: false },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', region: 'Middle East & North Africa', voiceLocale: 'ar-SA', rtl: true },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', region: 'Europe & Americas', voiceLocale: 'es-ES', rtl: false },
  { code: 'fr', label: 'French', nativeLabel: 'Français', region: 'Europe & Francophone', voiceLocale: 'fr-FR', rtl: false },
  { code: 'de', label: 'German', nativeLabel: 'Deutsch', region: 'DACH / Europe', voiceLocale: 'de-DE', rtl: false },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', region: 'India', voiceLocale: 'hi-IN', rtl: false },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', region: 'South Asia', voiceLocale: 'ur-PK', rtl: true },
  { code: 'zh', label: 'Chinese', nativeLabel: '中文 (简体)', region: 'East Asia', voiceLocale: 'zh-CN', rtl: false },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語', region: 'Japan', voiceLocale: 'ja-JP', rtl: false },
  { code: 'pt', label: 'Portuguese', nativeLabel: 'Português', region: 'Europe & Brazil', voiceLocale: 'pt-BR', rtl: false },
  { code: 'tr', label: 'Turkish', nativeLabel: 'Türkçe', region: 'Turkey', voiceLocale: 'tr-TR', rtl: false },
  { code: 'custom', label: 'Custom Language', nativeLabel: 'Custom Language...', region: 'Global', voiceLocale: 'en-US', rtl: false },
];

export function formatLanguageOptionLabel(lang: LanguageOption): string {
  const rtlTag = lang.rtl ? ' · RTL' : '';
  if (
    lang.code === 'en' ||
    lang.code === 'custom' ||
    lang.nativeLabel.toLowerCase().startsWith(lang.label.toLowerCase())
  ) {
    return `${lang.nativeLabel}${rtlTag}`;
  }
  return `${lang.label} (${lang.nativeLabel})${rtlTag}`;
}

export function getLanguageOption(code: string, customName = ''): LanguageOption {
  const found = WORLD_LANGUAGES.find((l) => l.code === code) ?? WORLD_LANGUAGES[0];
  if (found.code === 'custom') {
    const clean = customName.trim();
    const isCustomRtl = /^(persian|farsi|hebrew|pashto|kurdish|dhivehi|arabic|urdu)/i.test(clean);
    return {
      ...found,
      label: clean || 'Custom Language',
      nativeLabel: clean || 'Custom Language',
      rtl: isCustomRtl,
    };
  }
  return found;
}

export function isRtlLanguage(code: string, customName = ''): boolean {
  return getLanguageOption(code, customName).rtl;
}

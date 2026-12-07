import { useState } from 'react';
import { Check, Loader2, Mic, MicOff, Send } from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { WORLD_LANGUAGES } from '../lib/languages';
import type { ChatMessage } from '../types/document';

interface AiChatVoicePanelProps {
  messages: ChatMessage[];
  languageCode: string;
  voiceLocale: string;
  onChangeVoiceLocale: (locale: string) => void;
  isBusy: boolean;
  voiceState: {
    supported: boolean;
    isListening: boolean;
    activeTargetId: string | null;
    error: string | null;
    startForTarget: (targetId: string, onTranscript: (spoken: string) => void) => void;
  };
  onSendMessage: (instruction: string) => void;
  onApplyProposal: (messageId: string, body: string, subject?: string) => void;
}

const VOICE_OPTIONS = WORLD_LANGUAGES.filter((l) => l.code !== 'custom');

export function AiChatVoicePanel({
  messages,
  languageCode,
  voiceLocale,
  onChangeVoiceLocale,
  isBusy,
  voiceState,
  onSendMessage,
  onApplyProposal,
}: AiChatVoicePanelProps) {
  const t = getCopy(languageCode);
  const [input, setInput] = useState('');
  const isMicActive = voiceState.isListening && voiceState.activeTargetId === 'chat-voice-input';

  const quickActions = [
    {
      label: t.chat.quickActions.shorten,
      prompt: 'Shorten this document by about 25% while keeping every core fact, metric, and date.',
    },
    {
      label: t.chat.quickActions.corporate,
      prompt: 'Rewrite this document in a polished corporate executive tone.',
    },
    {
      label: t.chat.quickActions.confident,
      prompt: 'Rewrite this document in a confident, decisive executive tone.',
    },
    {
      label: t.chat.quickActions.polite,
      prompt: 'Soften this document to a warm, polite, relationship-focused tone.',
    },
    {
      label: t.chat.quickActions.direct,
      prompt: 'Make this document crisp and direct, removing unnecessary formalities.',
    },
    {
      label: t.chat.quickActions.bnToEn,
      prompt:
        'Translate any non-English phrases or notes into fluent International Executive English and polish the document.',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isBusy) return;
    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900">
      {/* Compact Presets Header */}
      <div className="px-4 pt-3 pb-3 border-b border-[#E2E8F0] dark:border-slate-800 shrink-0">
        <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
          {languageCode === 'bn' ? t.chat.title : 'Writing Assistant & Voice'}
        </h2>
        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
          {t.chat.subtitle}
        </p>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {quickActions.map((act) => (
            <button
              key={act.label}
              type="button"
              disabled={isBusy}
              onClick={() => onSendMessage(act.prompt)}
              className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-[#0F172A] hover:text-white dark:hover:bg-slate-100 dark:hover:text-slate-900 rounded transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {act.label}
            </button>
          ))}
        </div>
      </div>

      {/* Revision Stream */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3">
        {messages.length === 0 ? (
          <div className="py-6 text-center space-y-1.5">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {languageCode === 'bn'
                ? 'উপরের অ্যাকশনে ক্লিক করুন অথবা নিচে লিখে বা মাইকে নির্দেশ দিন।'
                : 'Pick a quick preset above, or describe your revision below.'}
            </p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {languageCode === 'bn'
                ? 'উদাহরণ: "৫ বছরের প্রজেক্ট ডেলিভারি অভিজ্ঞতা যোগ করো"'
                : 'Example: "Tighten summary to 3 lines" or "Make tone firmer".'}
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`space-y-1.5 ${msg.role === 'user' ? 'pl-6' : 'pr-2'}`}>
              <div
                className={`px-3 py-2 rounded-lg text-[12.5px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#0F172A] dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-slate-50 dark:bg-slate-950 border border-[#E2E8F0] dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.text}</p>

                {msg.role === 'assistant' && msg.proposedBody && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="max-h-32 overflow-y-auto text-[11px] font-mono text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded p-2 whitespace-pre-wrap">
                      {msg.proposedBody}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onApplyProposal(msg.id, msg.proposedBody!, msg.proposedSubject)
                      }
                      disabled={msg.applied}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-semibold rounded transition-colors whitespace-nowrap ${
                        msg.applied
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white text-white'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>{msg.applied ? t.chat.applied : t.chat.applyRevision}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isBusy && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-700 dark:text-slate-300" />
            <span>{t.status.refining}</span>
          </div>
        )}
      </div>

      {/* Voice + Text Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-950/60 space-y-2 shrink-0"
      >
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>Dictation</span>
          <select
            value={voiceLocale}
            onChange={(e) => onChangeVoiceLocale(e.target.value)}
            aria-label="Voice dictation language"
            className="text-[11px] font-medium bg-transparent text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
          >
            {VOICE_OPTIONS.map((lang) => (
              <option
                key={lang.voiceLocale}
                value={lang.voiceLocale}
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {lang.label} ({lang.voiceLocale})
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder={t.chat.placeholder}
            className="w-full px-2.5 pr-16 py-2 text-[12.5px] bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 resize-none"
          />

          <div className="absolute right-1.5 bottom-2 flex items-center gap-1">
            {voiceState.supported && (
              <button
                type="button"
                onClick={() =>
                  voiceState.startForTarget('chat-voice-input', (spoken) =>
                    setInput((prev) => (prev ? `${prev} ${spoken}` : spoken))
                  )
                }
                className={`p-1.5 rounded transition-colors ${
                  isMicActive
                    ? 'bg-red-600 text-white'
                    : 'text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={`Dictate in ${voiceLocale}`}
                aria-label="Voice dictation"
              >
                {isMicActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
            )}

            <button
              type="submit"
              disabled={!input.trim() || isBusy}
              className="p-1.5 bg-[#0F172A] hover:bg-[#1E293B] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white disabled:opacity-35 text-white rounded transition-colors"
              title="Send revision instruction"
              aria-label="Send revision instruction"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

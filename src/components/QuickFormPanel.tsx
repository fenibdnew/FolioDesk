import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  Loader2,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { getCopy } from '../lib/i18n';
import { formatMoney } from '../lib/exportEngine';
import { WORLD_LANGUAGES } from '../lib/languages';
import { convertCurrencyAmount, extractCurrencyCode } from '../services/livePulse';
import type {
  ExchangeRatesMap,
  GeneratedDocumentContent,
  InvoiceLineItem,
  TargetStandardId,
  TemplateDefinition,
} from '../types/document';
import { getStandardById } from '../lib/standards';

interface QuickFormPanelProps {
  template: TemplateDefinition;
  values: Record<string, string>;
  lineItems: InvoiceLineItem[];
  content: GeneratedDocumentContent;
  languageCode: string;
  targetStandard: TargetStandardId;
  standardGuidance: string;
  voiceLocale: string;
  onChangeVoiceLocale: (locale: string) => void;
  currency: string;
  exchangeRates?: ExchangeRatesMap;
  ratesSource?: 'live' | 'cached';
  onChangeCurrency?: (nextCurrency: string) => void;
  isGenerating: boolean;
  voiceState: {
    supported: boolean;
    isListening: boolean;
    activeTargetId: string | null;
    error: string | null;
    startForTarget: (targetId: string, onTranscript: (spoken: string) => void) => void;
  };
  onFieldChange: (key: string, value: string) => void;
  onLineItemsChange: (items: InvoiceLineItem[]) => void;
  onAutoFillFromProfile: () => void;
  onGenerate: () => void;
  onDirectContentEdit: (patch: Partial<GeneratedDocumentContent>) => void;
}

const VOICE_OPTIONS = WORLD_LANGUAGES.filter((l) => l.code !== 'custom');

const SUPPORTED_CURRENCIES = ['USD $', 'EUR €', 'GBP £', 'BDT ৳', 'AED د.إ', 'INR ₹', 'CAD $', 'AUD $'];

interface AutoResizeTextareaProps {
  id: string;
  value: string;
  rows: number;
  placeholder?: string;
  hasTrailingIcon: boolean;
  onChange: (next: string) => void;
}

function AutoResizeTextarea({
  id,
  value,
  rows,
  placeholder,
  hasTrailingIcon,
  onChange,
}: AutoResizeTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const minPx = Math.max(rows, 2) * 20 + 14;
    el.style.height = `${Math.max(minPx, el.scrollHeight)}px`;
  }, [value, rows]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full px-2.5 ${
        hasTrailingIcon ? 'pr-8' : 'pr-2.5'
      } py-1.5 text-[13px] leading-snug bg-white dark:bg-slate-950 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-200/15 resize-none overflow-hidden transition-colors`}
    />
  );
}

export function QuickFormPanel({
  template,
  values,
  lineItems,
  content,
  languageCode,
  targetStandard,
  standardGuidance,
  voiceLocale,
  onChangeVoiceLocale,
  currency,
  exchangeRates,
  ratesSource,
  onChangeCurrency,
  isGenerating,
  voiceState,
  onFieldChange,
  onLineItemsChange,
  onAutoFillFromProfile,
  onGenerate,
  onDirectContentEdit,
}: QuickFormPanelProps) {
  const t = getCopy(languageCode);
  const stdConfig = getStandardById(targetStandard);
  const [showDirectEditor, setShowDirectEditor] = useState(false);

  const isFinancialTemplate = template.layoutKind === 'invoice';
  const showStandardRefField = template.layoutKind !== 'cv' && stdConfig.enforceReferenceCode;
  const subtotal = lineItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const taxPercent = Number(values.taxPercent) || 0;
  const grandTotal = subtotal + subtotal * (taxPercent / 100);

  const handleAddLineItem = () => {
    onLineItemsChange([
      ...lineItems,
      {
        id: `li-${Date.now()}`,
        description: 'Additional Professional Service',
        quantity: 1,
        unitPrice: 250,
      },
    ]);
  };

  const handleUpdateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    onLineItemsChange(lineItems.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleRemoveItem = (id: string) => {
    onLineItemsChange(lineItems.filter((item) => item.id !== id));
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-900">
      {/* Compact Top Action Row: Auto-Fill Vault + Regenerate Draft (Live updates as you type) */}
      <div className="px-4 pt-3 pb-3 border-b border-[#E2E8F0] dark:border-slate-800 space-y-2.5 shrink-0">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onAutoFillFromProfile}
            className="h-8 px-2.5 text-[11.5px] font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            title="Auto-populate fields from Profile Vault"
          >
            <Database className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
            <span>{t.quickForm.autoFill}</span>
          </button>

          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="h-8 px-2.5 text-[11.5px] font-medium text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 border border-[#CBD5E1] dark:border-slate-700 rounded-md transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            title="Rebuild and polish full document prose from current inputs"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-600 dark:text-slate-300 shrink-0" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
            )}
            <span>{isGenerating ? 'Updating...' : 'Regenerate Draft'}</span>
          </button>
        </div>

        <div>
          <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug">
            {languageCode === 'bn' ? template.nameBn : template.nameEn}
          </h2>
          <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
            {standardGuidance}
          </p>
        </div>
      </div>

      {/* Refined Compact Desktop Inspector Form */}
      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
        {voiceState.error && (
          <div className="px-2.5 py-1.5 text-[11.5px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-md">
            {voiceState.error}
          </div>
        )}

        <div className="space-y-3">
          {template.fields.map((field) => {
            const targetId = `field-${template.id}-${field.key}`;
            const isMicActive = voiceState.isListening && voiceState.activeTargetId === targetId;
            const val = values[field.key] ?? '';
            const supportsDictation =
              (field.type === 'text' || field.type === 'textarea') && voiceState.supported;

            return (
              <div key={field.key} className="space-y-1">
                <label
                  htmlFor={targetId}
                  className="block text-[11.5px] font-medium text-slate-600 dark:text-slate-300"
                >
                  {languageCode === 'bn' ? field.labelBn : field.labelEn}
                  {field.required && (
                    <span className="text-slate-900 dark:text-slate-200 ml-0.5">*</span>
                  )}
                </label>

                {field.type === 'textarea' ? (
                  <div className="relative">
                    <AutoResizeTextarea
                      id={targetId}
                      rows={field.rows ?? 3}
                      value={val}
                      placeholder={field.placeholder}
                      hasTrailingIcon={supportsDictation}
                      onChange={(next) => onFieldChange(field.key, next)}
                    />
                    {supportsDictation && (
                      <button
                        type="button"
                        onClick={() =>
                          voiceState.startForTarget(targetId, (spoken) => {
                            const nextVal = val ? `${val} ${spoken}` : spoken;
                            onFieldChange(field.key, nextVal);
                          })
                        }
                        className={`absolute right-1.5 top-1.5 p-1 rounded transition-colors ${
                          isMicActive
                            ? 'bg-red-600 text-white'
                            : 'text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        title={isMicActive ? 'Stop dictation' : `Dictate (${voiceLocale})`}
                        aria-label={isMicActive ? 'Stop dictation' : 'Dictate'}
                      >
                        {isMicActive ? (
                          <MicOff className="w-3.5 h-3.5" />
                        ) : (
                          <Mic className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                ) : field.type === 'select' ? (
                  <select
                    id={targetId}
                    value={val}
                    onChange={(e) => onFieldChange(field.key, e.target.value)}
                    className="w-full h-[34px] px-2.5 text-[13px] bg-white dark:bg-slate-950 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-200/15 transition-colors"
                  >
                    {(field.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="relative flex items-center">
                    <input
                      id={targetId}
                      type={field.type}
                      value={val}
                      onChange={(e) => onFieldChange(field.key, e.target.value)}
                      placeholder={field.placeholder}
                      className={`w-full h-[34px] px-2.5 ${
                        supportsDictation ? 'pr-8' : 'pr-2.5'
                      } text-[13px] bg-white dark:bg-slate-950 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-200/15 transition-colors`}
                    />
                    {supportsDictation && (
                      <button
                        type="button"
                        onClick={() =>
                          voiceState.startForTarget(targetId, (spoken) => {
                            const nextVal = val ? `${val} ${spoken}` : spoken;
                            onFieldChange(field.key, nextVal);
                          })
                        }
                        className={`absolute right-1.5 p-1 rounded transition-colors ${
                          isMicActive
                            ? 'bg-red-600 text-white'
                            : 'text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        title={isMicActive ? 'Stop dictation' : `Dictate (${voiceLocale})`}
                        aria-label={isMicActive ? 'Stop dictation' : 'Dictate'}
                      >
                        {isMicActive ? (
                          <MicOff className="w-3.5 h-3.5" />
                        ) : (
                          <Mic className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {showStandardRefField && (
            <div className="space-y-1 pt-1 border-t border-[#E2E8F0] dark:border-slate-800">
              <label
                htmlFor="standard-ref-code"
                className="block text-[11.5px] font-medium text-slate-600 dark:text-slate-300"
              >
                Official Reference Code ({stdConfig.shortName})
              </label>
              <input
                id="standard-ref-code"
                type="text"
                value={content.referenceNo ?? ''}
                onChange={(e) => onDirectContentEdit({ referenceNo: e.target.value })}
                placeholder={`e.g. FD-${template.id.slice(0, 3).toUpperCase()}-${new Date().getFullYear()}`}
                className="w-full h-[34px] px-2.5 text-[13px] font-mono bg-white dark:bg-slate-950 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 dark:focus:border-slate-400 focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-slate-200/15 transition-colors"
              />
            </div>
          )}
        </div>

        {/* Financial Line Items Editor */}
        {isFinancialTemplate && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {t.quickForm.lineItems}
              </span>
              <button
                type="button"
                onClick={handleAddLineItem}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-900 dark:text-slate-200 hover:underline whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>{t.quickForm.addItem}</span>
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((item) => (
                <div
                  key={item.id}
                  className="p-2 bg-slate-50 dark:bg-slate-950 border border-[#E2E8F0] dark:border-slate-800 rounded-md space-y-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => handleUpdateItem(item.id, { description: e.target.value })}
                      placeholder={t.quickForm.description}
                      className="flex-1 h-7 px-2 text-xs bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      className="p-1 text-slate-400 hover:text-red-600 rounded"
                      aria-label="Remove line item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div>
                      <span className="block text-[10.5px] text-slate-500 mb-0.5">
                        {t.quickForm.qty}
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            quantity: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full h-7 px-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 rounded text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <span className="block text-[10.5px] text-slate-500 mb-0.5">
                        {t.quickForm.rate} ({currency})
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) =>
                          handleUpdateItem(item.id, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-7 px-2 text-xs font-mono tabular-nums bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 rounded text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs pt-1 text-slate-700 dark:text-slate-300 font-mono tabular-nums">
              <span>Estimated Total</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatMoney(grandTotal, currency)}
              </span>
            </div>

            {exchangeRates && (
              <div className="p-2 rounded-md bg-slate-50 dark:bg-slate-950 border border-[#E2E8F0] dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-medium text-slate-600 dark:text-slate-400">
                    Currency ({ratesSource === 'live' ? 'Live FX' : 'Cached FX'})
                  </span>
                  {onChangeCurrency && (
                    <select
                      value={currency}
                      onChange={(e) => onChangeCurrency(e.target.value)}
                      aria-label="Document Currency"
                      className="h-6 px-1.5 text-[11px] font-medium bg-white dark:bg-slate-900 border border-[#CBD5E1] dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {(['USD $', 'EUR €', 'GBP £', 'BDT ৳'] as const)
                    .filter((targetCurr) => extractCurrencyCode(targetCurr) !== extractCurrencyCode(currency))
                    .slice(0, 3)
                    .map((targetCurr) => (
                      <span key={targetCurr}>
                        ≈{' '}
                        {formatMoney(
                          convertCurrencyAmount(grandTotal, currency, targetCurr, exchangeRates),
                          targetCurr
                        )}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Voice Dictation Locale (compact inline preference) */}
        {voiceState.supported && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Mic className="w-3 h-3" />
              <span>Voice Dictation</span>
            </span>
            <select
              value={voiceLocale}
              onChange={(e) => onChangeVoiceLocale(e.target.value)}
              aria-label="Dictation Language"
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
        )}

        {/* Collapsible Raw Body Editor */}
        <div className="pt-2.5 border-t border-[#E2E8F0] dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowDirectEditor((v) => !v)}
            className="w-full flex items-center justify-between text-[11.5px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-1"
          >
            <span>{t.quickForm.directEdit}</span>
            {showDirectEditor ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {showDirectEditor && (
            <div className="mt-2 space-y-2 pb-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Subject Line
                </label>
                <input
                  type="text"
                  value={content.subjectLine}
                  onChange={(e) => onDirectContentEdit({ subjectLine: e.target.value })}
                  className="w-full h-[34px] px-2.5 text-xs bg-white dark:bg-slate-950 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Document Body
                </label>
                <textarea
                  rows={9}
                  value={content.body}
                  onChange={(e) => onDirectContentEdit({ body: e.target.value })}
                  className="w-full px-2.5 py-2 text-xs font-mono leading-relaxed bg-white dark:bg-slate-950 border border-[#CBD5E1] dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

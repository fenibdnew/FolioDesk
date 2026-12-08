import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  deleteDraft,
  getAppSettings,
  getMasterProfile,
  listDrafts,
  saveAppSettings,
  saveDraft,
  saveMasterProfile,
} from './lib/db';
import { getCopy } from './lib/i18n';
import {
  buildAtsPlainText,
  exportAsWordDoc,
  triggerAtsPrintPdf,
} from './lib/exportEngine';
import { getLanguageOption, isRtlLanguage } from './lib/languages';
import { computeDocumentHash } from './lib/qrGenerator';
import {
  getStandardById,
  getStandardGuidanceForDocument,
} from './lib/standards';
import {
  convertCurrencyAmount,
  FALLBACK_EXCHANGE_RATES,
  getRegionalFiscalDefaults,
  loadCachedLivePulse,
  runLivePulseSync,
} from './services/livePulse';
import {
  analyzeAtsMatch,
  isOnline as checkBrowserOnline,
  silentAutoEnhance,
  silentChatRewrite,
  silentCheckGrammar,
  silentGenerateDocument,
  silentInlineTransform,
} from './services/silentEngine';
import {
  buildTailoredTemplateValues,
  researchJobLink,
  tailorFromPastedDescription,
  type ExtractedJobBrief,
} from './services/jobLinkAnalyzer';
import { getTemplateById, TEMPLATES } from './lib/templates';
import { useVoiceInput } from './hooks/useVoiceInput';
import { TopTitleActionBar } from './components/TopTitleActionBar';
import { SidebarRail, type WorkspaceSection } from './components/SidebarRail';
import { A4PreviewPanel } from './components/A4PreviewPanel';
import { QuickFormPanel } from './components/QuickFormPanel';
import { AiChatVoicePanel } from './components/AiChatVoicePanel';
import { AtsEnhancePanel } from './components/AtsEnhancePanel';
import { BottomStatusBar } from './components/BottomStatusBar';
import { ProfileVaultView } from './components/ProfileVaultView';
import { DraftsVaultView } from './components/DraftsVaultView';
import { SettingsModal } from './components/SettingsModal';
import { CommandPalette } from './components/CommandPalette';
import { AboutModal } from './components/AboutModal';
import { QuickSignatureModal } from './components/QuickSignatureModal';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import type {
  AppSettings,
  AtsAnalysisResult,
  ChatMessage,
  DraftVersion,
  EnhancePreview,
  GeneratedDocumentContent,
  GrammarIssue,
  InlineSelectionAction,
  InvoiceLineItem,
  LiveSyncStatus,
  MasterProfile,
  PaperSize,
  PaperTemplateStyle,
  SavedDraft,
  TargetStandardId,
} from './types/document';

type InspectorTab = 'details' | 'assistant' | 'review';

interface HistorySnapshot {
  formValues: Record<string, string>;
  docContent: GeneratedDocumentContent;
  lineItems: InvoiceLineItem[];
}

function cloneSnapshot(snap: HistorySnapshot): HistorySnapshot {
  return {
    formValues: { ...snap.formValues },
    docContent: {
      ...snap.docContent,
      metadataPairs: snap.docContent.metadataPairs
        ? snap.docContent.metadataPairs.map((p) => ({ ...p }))
        : undefined,
      lineItems: snap.docContent.lineItems
        ? snap.docContent.lineItems.map((i) => ({ ...i }))
        : undefined,
      suggestedSubjects: [...(snap.docContent.suggestedSubjects ?? [])],
    },
    lineItems: snap.lineItems.map((i) => ({ ...i })),
  };
}

function buildInitialDocument(
  templateId: string,
  profile: MasterProfile,
  currency: string
) {
  const tpl = getTemplateById(templateId);
  const values = tpl.getInitialValues(profile, currency);
  const lineItems = tpl.getDefaultLineItems ? tpl.getDefaultLineItems() : [];
  const content = tpl.generateOffline(values, profile, lineItems, currency);
  return { tpl, values, lineItems, content };
}

export default function App() {
  const [profile, setProfile] = useState<MasterProfile>(DEFAULT_PROFILE);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [drafts, setDrafts] = useState<SavedDraft[]>([]);
  const [onlineStatus, setOnlineStatus] = useState<boolean>(() => checkBrowserOnline());
  const [liveSync, setLiveSync] = useState<LiveSyncStatus>(() => loadCachedLivePulse());

  // 5-Zone Desktop Shell State
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('studio');
  const [activeInspectorTab, setActiveInspectorTab] = useState<InspectorTab>('details');
  const [zoom, setZoom] = useState<number>(0.84);
  const stageMetricsRef = useRef<{ stageWidth: number; paperWidth: number }>({
    stageWidth: 820,
    paperWidth: 794,
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Active Document Workspace State
  const initialDoc = useMemo(
    () => buildInitialDocument(TEMPLATES[0].id, DEFAULT_PROFILE, DEFAULT_SETTINGS.defaultCurrency),
    []
  );
  const [activeDraftId, setActiveDraftId] = useState<string>(() => `draft-${Date.now()}`);
  const [activeTemplateId, setActiveTemplateId] = useState<string>(initialDoc.tpl.id);
  const [formValues, setFormValues] = useState<Record<string, string>>(initialDoc.values);
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>(initialDoc.lineItems);
  const [docContent, setDocContent] = useState<GeneratedDocumentContent>(initialDoc.content);
  const [targetStandard, setTargetStandard] = useState<TargetStandardId>(
    DEFAULT_SETTINGS.defaultStandard
  );
  const [paperSize, setPaperSize] = useState<PaperSize>(DEFAULT_SETTINGS.paperSize);
  const [paperStyle, setPaperStyle] = useState<PaperTemplateStyle>(initialDoc.tpl.defaultStyle);
  const [showLetterhead, setShowLetterhead] = useState<boolean>(initialDoc.tpl.supportsLetterhead);
  const [showSignature, setShowSignature] = useState<boolean>(initialDoc.tpl.supportsSignature);
  const [showVerificationQr, setShowVerificationQr] = useState<boolean>(false);
  const [xrayEnabled, setXrayEnabled] = useState<boolean>(false);
  const [saveStatusText, setSaveStatusText] = useState<string>('Saved locally');
  const [activeStatusLabel, setActiveStatusLabel] = useState<string | null>(null);

  // Undo / Redo History Stack
  const undoStackRef = useRef<HistorySnapshot[]>([]);
  const redoStackRef = useRef<HistorySnapshot[]>([]);
  const lastTypingSnapshotAtRef = useRef<number>(0);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Studio Tool States
  const [isGenerating, setIsGenerating] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatBusy, setIsChatBusy] = useState(false);

  const [grammarIssues, setGrammarIssues] = useState<GrammarIssue[] | null>(null);
  const [isCheckingGrammar, setIsCheckingGrammar] = useState(false);
  const [enhancePreview, setEnhancePreview] = useState<EnhancePreview | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [atsResult, setAtsResult] = useState<AtsAnalysisResult | null>(null);
  const [activeJobBrief, setActiveJobBrief] = useState<ExtractedJobBrief | null>(null);
  const [isResearchingJob, setIsResearchingJob] = useState(false);
  const [isDocumentDirty, setIsDocumentDirty] = useState(false);

  const hasHydratedRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const draftsRef = useRef<SavedDraft[]>([]);

  const activeTemplate = useMemo(() => getTemplateById(activeTemplateId), [activeTemplateId]);
  const t = getCopy(settings.languageCode);
  const activeLanguage = useMemo(
    () => getLanguageOption(settings.languageCode, settings.customLanguageName),
    [settings.languageCode, settings.customLanguageName]
  );
  const isRtl = useMemo(
    () => isRtlLanguage(settings.languageCode, settings.customLanguageName),
    [settings.languageCode, settings.customLanguageName]
  );
  const voice = useVoiceInput(settings.voiceLocale);

  // Live Word & Character Count
  const { wordCount, charCount } = useMemo(() => {
    const trimmed = docContent.body.trim();
    return {
      wordCount: trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0,
      charCount: trimmed.length,
    };
  }, [docContent.body]);

  // Context-aware standard guidance (never shows ATS/headshot text on non-CV documents)
  const contextGuidance = useMemo(
    () =>
      getStandardGuidanceForDocument(
        targetStandard,
        activeTemplate.category,
        activeTemplate.layoutKind
      ),
    [targetStandard, activeTemplate.category, activeTemplate.layoutKind]
  );

  const handleReportStageMetrics = useCallback((stageWidth: number, paperWidth: number) => {
    stageMetricsRef.current = { stageWidth, paperWidth };
  }, []);

  const handleFitZoom = useCallback(() => {
    const { stageWidth, paperWidth } = stageMetricsRef.current;
    if (stageWidth > 0 && paperWidth > 0) {
      const ideal = (stageWidth - 56) / paperWidth;
      const clamped = Math.max(0.6, Math.min(1.4, Math.round(ideal * 50) / 50));
      setZoom(clamped);
    } else {
      setZoom(0.84);
    }
  }, []);

  // History Stack Helpers
  const syncHistoryFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  const clearHistory = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    lastTypingSnapshotAtRef.current = 0;
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const pushUndoSnapshot = useCallback(
    (groupedTyping = false) => {
      const now = Date.now();
      if (groupedTyping && now - lastTypingSnapshotAtRef.current < 850) {
        return;
      }
      if (groupedTyping) {
        lastTypingSnapshotAtRef.current = now;
      } else {
        lastTypingSnapshotAtRef.current = 0;
      }
      undoStackRef.current.push(cloneSnapshot({ formValues, docContent, lineItems }));
      if (undoStackRef.current.length > 40) {
        undoStackRef.current.shift();
      }
      redoStackRef.current = [];
      syncHistoryFlags();
    },
    [docContent, formValues, lineItems, syncHistoryFlags]
  );

  const handleUndo = useCallback(() => {
    const previous = undoStackRef.current.pop();
    if (!previous) return;
    redoStackRef.current.push(cloneSnapshot({ formValues, docContent, lineItems }));
    setFormValues(previous.formValues);
    setDocContent(previous.docContent);
    setLineItems(previous.lineItems);
    setIsDocumentDirty(true);
    lastTypingSnapshotAtRef.current = 0;
    syncHistoryFlags();
  }, [docContent, formValues, lineItems, syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(cloneSnapshot({ formValues, docContent, lineItems }));
    setFormValues(next.formValues);
    setDocContent(next.docContent);
    setLineItems(next.lineItems);
    setIsDocumentDirty(true);
    lastTypingSnapshotAtRef.current = 0;
    syncHistoryFlags();
  }, [docContent, formValues, lineItems, syncHistoryFlags]);

  // Sync Tailwind v4 class-based dark theme on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Real-Time Digital Live Pulse Sync & Auto-Update Check
  const triggerLiveSync = useCallback(
    async (manifestUrl: string, includeRemoteManifest = false) => {
      setLiveSync((prev) => ({ ...prev, state: 'syncing' }));
      try {
        const result = await runLivePulseSync(manifestUrl, { includeRemoteManifest });
        setLiveSync(result);
      } catch {
        setLiveSync((prev) => ({ ...prev, state: checkBrowserOnline() ? 'synced' : 'offline' }));
      }
    },
    []
  );

  // Real online/offline connectivity listener
  useEffect(() => {
    const handleOnline = () => {
      setOnlineStatus(true);
      if (settings.autoLiveSync) {
        triggerLiveSync(settings.manifestUrl).catch(() => {});
      }
    };
    const handleOffline = () => {
      setOnlineStatus(false);
      setLiveSync((prev) => ({ ...prev, state: 'offline' }));
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [settings.autoLiveSync, settings.manifestUrl, triggerLiveSync]);

  // Global Shortcuts: Ctrl+K (Command Palette), Ctrl+Z (Undo), Ctrl+Y / Ctrl+Shift+Z (Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();

      if (key === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      const isTextInputFocused =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        (document.activeElement as HTMLElement | null)?.isContentEditable;

      if (isTextInputFocused) return;

      if (key === 'z' && !e.shiftKey) {
        if (undoStackRef.current.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        if (redoStackRef.current.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Hydrate Vault from IndexedDB
  const hydrateVault = useCallback(async () => {
    try {
      const [loadedProfile, loadedSettings, loadedDrafts] = await Promise.all([
        getMasterProfile(),
        getAppSettings(),
        listDrafts(),
      ]);
      setProfile(loadedProfile);
      setSettings(loadedSettings);
      draftsRef.current = loadedDrafts;
      setDrafts(loadedDrafts);
      setTargetStandard(loadedSettings.defaultStandard);
      setPaperSize(loadedSettings.paperSize);

      const fresh = buildInitialDocument(
        TEMPLATES[0].id,
        loadedProfile,
        loadedSettings.defaultCurrency
      );
      const std = getStandardById(loadedSettings.defaultStandard);
      setActiveTemplateId(fresh.tpl.id);
      setFormValues(fresh.values);
      setLineItems(fresh.lineItems);
      setDocContent(fresh.content);
      setPaperStyle(
        fresh.tpl.layoutKind === 'cv' ? std.recommendedCvStyle : fresh.tpl.defaultStyle
      );
      setShowLetterhead(fresh.tpl.supportsLetterhead);
      setShowSignature(fresh.tpl.supportsSignature);
      setIsDocumentDirty(false);
      setSaveStatusText('Ready');
      clearHistory();
      hasHydratedRef.current = true;

      if (loadedSettings.autoLiveSync && checkBrowserOnline()) {
        triggerLiveSync(loadedSettings.manifestUrl).catch(() => {});
      }
    } catch {
      hasHydratedRef.current = true;
    }
  }, [clearHistory, triggerLiveSync]);

  useEffect(() => {
    hydrateVault().catch(() => {});
  }, [hydrateVault]);

  // Persist Draft Helper (updates activeDraftId in place, never creates duplicates)
  const persistCurrentDraft = useCallback(
    async (snapshotNote?: string) => {
      const now = Date.now();
      const existing = draftsRef.current.find((d) => d.id === activeDraftId);
      const nextVersions: DraftVersion[] = existing ? [...existing.versions] : [];

      if (snapshotNote) {
        nextVersions.push({
          id: `ver-${now}`,
          timestamp: now,
          note: snapshotNote,
          values: { ...formValues },
          content: { ...docContent },
          lineItems: lineItems.length ? [...lineItems] : undefined,
        });
      }

      const nextDraft: SavedDraft = {
        id: activeDraftId,
        title: docContent.documentTitle || activeTemplate.nameEn,
        templateId: activeTemplateId,
        category: activeTemplate.category,
        style: paperStyle,
        targetStandard,
        paperSize,
        showLetterhead,
        showSignature,
        showVerificationQr: activeTemplate.layoutKind !== 'cv' ? showVerificationQr : false,
        values: { ...formValues },
        lineItems: lineItems.length ? [...lineItems] : undefined,
        content: { ...docContent },
        versions: nextVersions.slice(-20),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await saveDraft(nextDraft);
      const refreshed = await listDrafts();
      draftsRef.current = refreshed;
      setDrafts(refreshed);
      setIsDocumentDirty(false);
      setSaveStatusText(
        snapshotNote
          ? `Saved · ${new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : `Auto-saved · ${new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      );
    },
    [
      activeDraftId,
      activeTemplate.category,
      activeTemplate.layoutKind,
      activeTemplate.nameEn,
      activeTemplateId,
      docContent,
      formValues,
      lineItems,
      paperSize,
      paperStyle,
      showLetterhead,
      showSignature,
      showVerificationQr,
      targetStandard,
    ]
  );

  // Debounced auto-save (ONLY runs after actual user edits — never on template browsing)
  useEffect(() => {
    if (!hasHydratedRef.current || !settings.autoSave || !isDocumentDirty) return;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => {
      persistCurrentDraft().catch(() => {});
    }, 1100);
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, [
    isDocumentDirty,
    docContent,
    formValues,
    lineItems,
    paperSize,
    paperStyle,
    targetStandard,
    showLetterhead,
    showSignature,
    showVerificationQr,
    settings.autoSave,
    persistCurrentDraft,
  ]);

  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    setPaperSize(next.paperSize);
    await saveAppSettings(next).catch(() => {});
  };

  // Switch Global Target Standard
  const handleSelectTargetStandard = (nextStdId: TargetStandardId) => {
    setTargetStandard(nextStdId);
    const std = getStandardById(nextStdId);
    if (activeTemplate.layoutKind === 'cv') {
      setPaperStyle(std.recommendedCvStyle);
      setShowLetterhead(false);
    } else {
      setPaperStyle(std.recommendedLetterStyle);
      if (activeTemplate.supportsLetterhead) {
        setShowLetterhead(std.enforceLetterheadOnOfficial);
      }
      if (activeTemplate.supportsSignature) {
        setShowSignature(std.enforceSignatureOnOfficial);
      }
    }
  };

  // Select Template (browsing templates does NOT create saved drafts until edited or saved)
  const handleSelectTemplate = (templateId: string) => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    const built = buildInitialDocument(templateId, profile, settings.defaultCurrency);
    const std = getStandardById(targetStandard);
    let nextValues = built.values;
    let nextContent = built.content;

    if (activeJobBrief && built.tpl.category === 'career') {
      const tailoredPatch = buildTailoredTemplateValues(built.tpl.id, activeJobBrief, profile);
      if (Object.keys(tailoredPatch).length > 0) {
        nextValues = { ...built.values, ...tailoredPatch };
        nextContent = built.tpl.generateOffline(
          nextValues,
          profile,
          built.lineItems,
          settings.defaultCurrency
        );
      }
    }

    setActiveDraftId(`draft-${Date.now()}`);
    setActiveTemplateId(built.tpl.id);
    setFormValues(nextValues);
    setLineItems(built.lineItems);
    setDocContent(nextContent);
    setPaperStyle(
      built.tpl.id === 'europass-cv'
        ? 'europass'
        : built.tpl.layoutKind === 'cv'
        ? std.recommendedCvStyle
        : built.tpl.defaultStyle
    );
    setShowLetterhead(
      built.tpl.supportsLetterhead
        ? std.enforceLetterheadOnOfficial || built.tpl.supportsLetterhead
        : false
    );
    setShowSignature(built.tpl.supportsSignature);
    setShowVerificationQr(false);
    setGrammarIssues(null);
    setEnhancePreview(null);
    setAtsResult(null);
    setChatMessages([]);
    setIsDocumentDirty(false);
    setSaveStatusText('Ready');
    setActiveSection('studio');
    setActiveInspectorTab('details');
    clearHistory();
  };

  // Apply Extracted Job Brief across Target Standard and active Career document
  const applyJobBriefToWorkspace = (brief: ExtractedJobBrief) => {
    setActiveJobBrief(brief);

    const nextStd = getStandardById(brief.recommendedStandard);
    setTargetStandard(brief.recommendedStandard);

    const stayingOnCareerTemplate = activeTemplate.category === 'career';
    const targetTpl = stayingOnCareerTemplate ? activeTemplate : getTemplateById('ats-cv');
    const baseValues = stayingOnCareerTemplate
      ? formValues
      : targetTpl.getInitialValues(profile, settings.defaultCurrency);
    const targetLineItems = stayingOnCareerTemplate
      ? lineItems
      : targetTpl.getDefaultLineItems
      ? targetTpl.getDefaultLineItems()
      : [];

    const tailoredPatch = buildTailoredTemplateValues(targetTpl.id, brief, profile);
    const nextValues = { ...baseValues, ...tailoredPatch };
    const nextContent = targetTpl.generateOffline(
      nextValues,
      profile,
      targetLineItems,
      settings.defaultCurrency
    );

    if (stayingOnCareerTemplate) {
      pushUndoSnapshot(false);
    } else {
      setActiveDraftId(`draft-${Date.now()}`);
      setActiveTemplateId(targetTpl.id);
      clearHistory();
    }

    setFormValues(nextValues);
    setLineItems(targetLineItems);
    setDocContent(nextContent);
    setPaperStyle(
      targetTpl.id === 'europass-cv'
        ? 'europass'
        : targetTpl.layoutKind === 'cv'
        ? nextStd.recommendedCvStyle
        : nextStd.recommendedLetterStyle
    );
    setShowLetterhead(
      targetTpl.layoutKind === 'cv'
        ? false
        : targetTpl.supportsLetterhead
        ? nextStd.enforceLetterheadOnOfficial || targetTpl.supportsLetterhead
        : false
    );
    setShowSignature(targetTpl.supportsSignature);
    setGrammarIssues(null);
    setEnhancePreview(null);
    setAtsResult(null);
    setIsDocumentDirty(true);
    setActiveSection('studio');
    setSaveStatusText(
      brief.needsManualPaste
        ? `URL detected · ${brief.companyName}`
        : `Tailored for ${brief.companyName}`
    );
  };

  const handleResearchJobLink = async (rawUrl: string) => {
    setIsResearchingJob(true);
    setActiveStatusLabel('Researching career link...');
    try {
      const brief = await researchJobLink(rawUrl, profile);
      if (brief) {
        applyJobBriefToWorkspace(brief);
      }
    } catch {
      // Layer 3 safety net: never surface unhandled rejection
    } finally {
      setIsResearchingJob(false);
      setActiveStatusLabel(null);
    }
  };

  const handleTailorFromPastedJd = (pastedText: string, rawUrl: string) => {
    try {
      const brief = tailorFromPastedDescription(pastedText, rawUrl, profile);
      applyJobBriefToWorkspace(brief);
    } catch {
      // Safe fallback
    }
  };

  const handleFieldChange = (key: string, value: string) => {
    pushUndoSnapshot(true);
    const nextValues = { ...formValues, [key]: value };
    setFormValues(nextValues);
    setDocContent(
      activeTemplate.generateOffline(nextValues, profile, lineItems, settings.defaultCurrency)
    );
    setIsDocumentDirty(true);
  };

  const handleLineItemsChange = (nextItems: InvoiceLineItem[]) => {
    pushUndoSnapshot(false);
    setLineItems(nextItems);
    setDocContent(
      activeTemplate.generateOffline(formValues, profile, nextItems, settings.defaultCurrency)
    );
    setIsDocumentDirty(true);
  };

  const handleChangeFinancialCurrency = (nextCurrency: string) => {
    if (nextCurrency === settings.defaultCurrency) return;
    pushUndoSnapshot(false);
    const rates = liveSync.exchangeRates ?? FALLBACK_EXCHANGE_RATES;
    const convertedItems = lineItems.map((item) => ({
      ...item,
      unitPrice: convertCurrencyAmount(
        item.unitPrice,
        settings.defaultCurrency,
        nextCurrency,
        rates
      ),
    }));
    const nextSettings: AppSettings = { ...settings, defaultCurrency: nextCurrency };
    setSettings(nextSettings);
    saveAppSettings(nextSettings).catch(() => {});
    setLineItems(convertedItems);
    setDocContent(
      activeTemplate.generateOffline(formValues, profile, convertedItems, nextCurrency)
    );
    setIsDocumentDirty(true);
    setSaveStatusText(`Currency converted to ${nextCurrency}`);
  };

  const handleDirectContentPatch = (patch: Partial<GeneratedDocumentContent>) => {
    pushUndoSnapshot(true);
    setDocContent((prev) => ({ ...prev, ...patch }));
    setIsDocumentDirty(true);
  };

  const handleAutoFillFromProfile = () => {
    pushUndoSnapshot(false);
    const filled = activeTemplate.getInitialValues(profile, settings.defaultCurrency);
    setFormValues(filled);
    setDocContent(
      activeTemplate.generateOffline(filled, profile, lineItems, settings.defaultCurrency)
    );
    setIsDocumentDirty(true);
    setSaveStatusText('Auto-filled from Vault');
  };

  // Layer 1: Silent Regenerate / Build Document
  const handleGenerateReadyDocument = async () => {
    pushUndoSnapshot(false);
    const baseGenerated = activeTemplate.generateOffline(
      formValues,
      profile,
      lineItems,
      settings.defaultCurrency
    );
    setDocContent(baseGenerated);
    setIsGenerating(true);
    setActiveStatusLabel(t.status.crafting);

    try {
      const formSummary = activeTemplate.fields
        .map((f) => `${f.labelEn}: ${formValues[f.key] || ''}`)
        .join('\n');
      const polishedBody = await silentGenerateDocument({
        templateTitle: activeTemplate.nameEn,
        category: activeTemplate.category,
        formSummary,
        baseBody: baseGenerated.body,
        targetStandard,
        targetLanguageName: activeLanguage.label,
      });
      setDocContent((prev) => ({ ...prev, body: polishedBody }));
    } catch {
      // Base generated content is already displayed cleanly
    } finally {
      setIsGenerating(false);
      setActiveStatusLabel(null);
      await persistCurrentDraft('Regenerated Draft').catch(() => {});
    }
  };

  // Layer 1: Silent Writing Assistant & Voice Rewrite
  const handleSendChat = async (instruction: string) => {
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: instruction,
      timestamp: Date.now(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setIsChatBusy(true);
    setActiveStatusLabel(t.status.refining);

    try {
      const result = await silentChatRewrite({
        instruction,
        templateTitle: activeTemplate.nameEn,
        currentBody: docContent.body,
        currentSubject: docContent.subjectLine,
        targetLanguageName: activeLanguage.label,
      });
      setChatMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          timestamp: Date.now(),
          proposedBody: result.updatedBody || undefined,
          proposedSubject: result.updatedSubject || undefined,
          applied: false,
        },
      ]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          text: 'Could not prepare that revision right now. Try adjusting your phrasing or editing directly on the sheet.',
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsChatBusy(false);
      setActiveStatusLabel(null);
    }
  };

  const handleApplyChatProposal = async (
    messageId: string,
    proposedBody: string,
    proposedSubject?: string
  ) => {
    pushUndoSnapshot(false);
    await persistCurrentDraft('Before Assistant Revision').catch(() => {});
    setDocContent((prev) => ({
      ...prev,
      body: proposedBody,
      subjectLine: proposedSubject?.trim() ? proposedSubject : prev.subjectLine,
    }));
    setIsDocumentDirty(true);
    setChatMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, applied: true } : m))
    );
  };

  // Floating Inline Text-Selection Action on Paper Stage
  const handleInlineSelectionAction = async (
    selectedText: string,
    action: InlineSelectionAction
  ) => {
    setActiveStatusLabel(action === 'grammar' ? t.status.polishing : t.status.refining);
    try {
      const replacement = await silentInlineTransform(selectedText, action);
      if (replacement && replacement !== selectedText) {
        pushUndoSnapshot(false);
        await persistCurrentDraft(`Inline ${action}`).catch(() => {});
        setDocContent((prev) => ({
          ...prev,
          body: prev.body.replace(selectedText, replacement),
        }));
        setIsDocumentDirty(true);
      }
    } catch {
      // Leave selection unchanged cleanly
    } finally {
      setActiveStatusLabel(null);
    }
  };

  // Layer 2: Silent Auto Grammar & Spelling
  const handleRunGrammarCheck = async () => {
    setIsCheckingGrammar(true);
    setActiveStatusLabel(t.status.polishing);
    try {
      const issues = await silentCheckGrammar(docContent.body);
      setGrammarIssues(issues);
    } catch {
      setGrammarIssues([]);
    } finally {
      setIsCheckingGrammar(false);
      setActiveStatusLabel(null);
    }
  };

  const handleApplyGrammarFix = (issue: GrammarIssue) => {
    pushUndoSnapshot(false);
    setDocContent((prev) => ({
      ...prev,
      body: prev.body.replace(issue.original, issue.suggestion),
    }));
    setIsDocumentDirty(true);
    setGrammarIssues((prev) => (prev ? prev.filter((i) => i.id !== issue.id) : null));
  };

  const handleApplyAllGrammarFixes = () => {
    if (!grammarIssues || grammarIssues.length === 0) return;
    pushUndoSnapshot(false);
    setDocContent((prev) => {
      let nextBody = prev.body;
      for (const issue of grammarIssues) {
        nextBody = nextBody.replace(issue.original, issue.suggestion);
      }
      return { ...prev, body: nextBody };
    });
    setIsDocumentDirty(true);
    setGrammarIssues([]);
  };

  // Layer 3: Silent Opt-in Clarity Upgrade
  const handleRunAutoEnhance = async () => {
    setIsEnhancing(true);
    setActiveStatusLabel(t.status.refining);
    try {
      const preview = await silentAutoEnhance(docContent.body, activeTemplate.nameEn);
      setEnhancePreview(preview);
    } catch {
      setEnhancePreview(null);
    } finally {
      setIsEnhancing(false);
      setActiveStatusLabel(null);
    }
  };

  const handleApplyEnhance = async () => {
    if (!enhancePreview) return;
    pushUndoSnapshot(false);
    await persistCurrentDraft('Before Clarity Upgrade').catch(() => {});
    setDocContent((prev) => ({ ...prev, body: enhancePreview.enhanced }));
    setIsDocumentDirty(true);
    setEnhancePreview(null);
  };

  // ATS Score & Keyword Match
  const handleRunAtsMatch = (jobDescription: string) => {
    const fullDocText = `${docContent.documentTitle}\n${docContent.senderTitle || ''}\n${docContent.senderContact}\n${docContent.body}`;
    setAtsResult(analyzeAtsMatch(fullDocText, jobDescription));
    setXrayEnabled(true);
  };

  const handleInsertMissingKeyword = (keyword: string) => {
    pushUndoSnapshot(false);
    setIsDocumentDirty(true);
    setDocContent((prev) => {
      const skillsHeadingMatch = prev.body.match(
        /(CORE COMPETENCIES|DIGITAL & ORGANISATIONAL SKILLS)\n([^\n]+)/
      );
      if (skillsHeadingMatch) {
        const fullMatch = skillsHeadingMatch[0];
        if (!fullMatch.toLowerCase().includes(keyword.toLowerCase())) {
          return {
            ...prev,
            body: prev.body.replace(fullMatch, `${fullMatch}, ${keyword}`),
          };
        }
      }
      return {
        ...prev,
        body: `${prev.body}\n\nAdditional Alignment: ${keyword}`,
      };
    });

    setAtsResult((prev) => {
      if (!prev) return null;
      const remaining = prev.missingKeywords.filter((k) => k !== keyword);
      const matched = prev.matchedKeywords.includes(keyword)
        ? prev.matchedKeywords
        : [...prev.matchedKeywords, keyword];
      const total = matched.length + remaining.length;
      const newScore =
        total > 0 ? Math.min(99, Math.round((matched.length / total) * 82 + 16)) : prev.score;
      return {
        ...prev,
        score: Math.max(prev.score, newScore),
        matchedKeywords: matched,
        missingKeywords: remaining,
        suggestions: prev.suggestions.filter((s) => s.keyword !== keyword),
      };
    });
  };

  // Export Actions (wired into Zone 1 Top Bar & Command Palette)
  const handleExportWord = useCallback(() => {
    const verificationHash =
      activeTemplate.layoutKind !== 'cv' && showVerificationQr
        ? computeDocumentHash({
            referenceId:
              docContent.referenceNo || `FD-${activeTemplate.id.slice(0, 4).toUpperCase()}`,
            issueDate: docContent.date || new Date().toISOString().slice(0, 10),
            organization: profile.companyName || 'Apex Demo Corporation',
            documentTitle: docContent.documentTitle || activeTemplate.nameEn,
          })
        : undefined;

    exportAsWordDoc(docContent, profile, {
      showLetterhead,
      showSignature,
      verificationHash,
      style: paperStyle,
      paperSize,
      rtl: isRtl,
      fileName: `${activeTemplate.id}-${docContent.documentTitle}`,
    });
  }, [
    activeTemplate.id,
    activeTemplate.layoutKind,
    activeTemplate.nameEn,
    docContent,
    isRtl,
    paperSize,
    paperStyle,
    profile,
    showLetterhead,
    showSignature,
    showVerificationQr,
  ]);

  const handleCopyAtsPlainText = useCallback(async () => {
    const plain = buildAtsPlainText(docContent, profile);
    try {
      await navigator.clipboard.writeText(plain);
    } catch {
      const el = document.createElement('textarea');
      el.value = plain;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
    }
    setSaveStatusText('Copied ATS plain text');
  }, [docContent, profile]);

  const handlePrintPdf = useCallback(() => {
    window.setTimeout(() => triggerAtsPrintPdf(), 60);
  }, []);

  // Profile & Signature Management
  const handleSaveMasterProfile = async (next: MasterProfile) => {
    await saveMasterProfile(next);
    setProfile(next);
  };

  const handleSaveQuickSignature = (signatureDataUrl: string) => {
    const nextProfile: MasterProfile = {
      ...profile,
      signatureDataUrl,
      updatedAt: Date.now(),
    };
    setProfile(nextProfile);
    saveMasterProfile(nextProfile).catch(() => {});
    setSaveStatusText(signatureDataUrl ? 'Signature saved' : 'Using default signature');
  };

  const handleOpenDraft = (draft: SavedDraft) => {
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setActiveDraftId(draft.id);
    setActiveTemplateId(draft.templateId);
    setFormValues(draft.values);
    setLineItems(draft.lineItems ?? []);
    setDocContent(draft.content);
    setPaperStyle(draft.style);
    setTargetStandard(draft.targetStandard || settings.defaultStandard);
    setPaperSize(draft.paperSize || settings.paperSize);
    setShowLetterhead(draft.showLetterhead);
    setShowSignature(draft.showSignature);
    setShowVerificationQr(Boolean(draft.showVerificationQr));
    setGrammarIssues(null);
    setEnhancePreview(null);
    setAtsResult(null);
    setIsDocumentDirty(false);
    setSaveStatusText('Opened draft');
    setActiveSection('studio');
    clearHistory();
  };

  const handleDuplicateDraft = async (draft: SavedDraft) => {
    const now = Date.now();
    const copy: SavedDraft = {
      ...draft,
      id: `draft-${now}`,
      title: `${draft.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
      versions: [
        {
          id: `ver-${now}`,
          timestamp: now,
          note: 'Duplicated Draft',
          values: { ...draft.values },
          content: { ...draft.content },
          lineItems: draft.lineItems ? [...draft.lineItems] : undefined,
        },
      ],
    };
    await saveDraft(copy);
    const refreshed = await listDrafts();
    draftsRef.current = refreshed;
    setDrafts(refreshed);
  };

  const handleDeleteDraft = async (id: string) => {
    await deleteDraft(id);
    const refreshed = await listDrafts();
    draftsRef.current = refreshed;
    setDrafts(refreshed);
  };

  const handleRestoreVersion = async (draft: SavedDraft, version: DraftVersion) => {
    const restored: SavedDraft = {
      ...draft,
      values: { ...version.values },
      content: { ...version.content },
      lineItems: version.lineItems ? [...version.lineItems] : draft.lineItems,
      updatedAt: Date.now(),
    };
    await saveDraft(restored);
    const refreshed = await listDrafts();
    draftsRef.current = refreshed;
    setDrafts(refreshed);
    handleOpenDraft(restored);
  };

  const handleRestoreCurrentDraftVersion = (version: DraftVersion) => {
    pushUndoSnapshot(false);
    setFormValues({ ...version.values });
    setDocContent({ ...version.content });
    if (version.lineItems) {
      setLineItems(version.lineItems.map((i) => ({ ...i })));
    }
    setIsDocumentDirty(true);
    setSaveStatusText(`Restored · ${version.note}`);
  };

  const currentDraftVersions = useMemo(
    () => drafts.find((d) => d.id === activeDraftId)?.versions ?? [],
    [drafts, activeDraftId]
  );

  const supportsVerificationQr = activeTemplate.layoutKind !== 'cv';
  const isStudio = activeSection === 'studio';
  const inspectorLabels =
    settings.languageCode === 'bn'
      ? { details: 'তথ্য', assistant: 'অ্যাসিস্ট্যান্ট', review: 'রিভিউ' }
      : { details: 'Details', assistant: 'Assistant', review: 'Review' };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Offline Banner (only shown when disconnected) */}
      {!onlineStatus && (
        <div className="no-print px-4 py-1 bg-amber-50 dark:bg-amber-950/80 border-b border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11.5px] flex items-center justify-center gap-2 shrink-0">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      {/* ZONE 1: Single Sleek Top Title & Action Bar (48px) */}
      <ErrorBoundary sectionName="Top Action Bar">
        <TopTitleActionBar
          languageCode={settings.languageCode}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onGoToStudio={() => setActiveSection('studio')}
          documentTitle={docContent.documentTitle}
          onChangeDocumentTitle={(nextTitle) =>
            handleDirectContentPatch({ documentTitle: nextTitle })
          }
          targetStandard={targetStandard}
          standardGuidance={contextGuidance}
          onSelectTargetStandard={handleSelectTargetStandard}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={handleUndo}
          onRedo={handleRedo}
          paperStyle={paperStyle}
          onChangeStyle={setPaperStyle}
          paperSize={paperSize}
          showLetterhead={showLetterhead}
          onToggleLetterhead={() => setShowLetterhead((v) => !v)}
          showSignature={showSignature}
          onToggleSignature={() => setShowSignature((v) => !v)}
          supportsVerificationQr={supportsVerificationQr}
          showVerificationQr={showVerificationQr}
          onToggleVerificationQr={() => setShowVerificationQr((v) => !v)}
          versionCount={currentDraftVersions.length}
          onOpenHistory={() => setHistoryModalOpen(true)}
          onSaveSnapshot={() => {
            persistCurrentDraft('Manual Snapshot').catch(() => {});
          }}
          isBusy={isGenerating || isCheckingGrammar || isEnhancing || isChatBusy || isResearchingJob}
          onPrintPdf={handlePrintPdf}
          onExportWord={handleExportWord}
          onCopyAtsPlainText={() => {
            handleCopyAtsPlainText().catch(() => {});
          }}
          onOpenEmailModal={() => setEmailModalOpen(true)}
          showStudioControls={isStudio}
        />
      </ErrorBoundary>

      {/* MIDDLE ROW: ZONE 2 (Left Navigator) + ZONE 3 (Center Document Stage) + ZONE 4 (Right Inspector) */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* ZONE 2: Collapsible Left Navigator (230px) */}
        <ErrorBoundary sectionName="Left Navigator">
          <SidebarRail
            open={sidebarOpen}
            languageCode={settings.languageCode}
            theme={settings.theme}
            onToggleTheme={() =>
              handleUpdateSettings({
                ...settings,
                theme: settings.theme === 'dark' ? 'light' : 'dark',
              }).catch(() => {})
            }
            activeSection={activeSection}
            onSelectSection={setActiveSection}
            activeTemplateId={activeTemplateId}
            onSelectTemplate={handleSelectTemplate}
            draftCount={drafts.length}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenAbout={() => setAboutOpen(true)}
            onOpenCommandPalette={() => setCommandOpen(true)}
          />
        </ErrorBoundary>

        {activeSection === 'profile' ? (
          <ErrorBoundary sectionName="Master Profile Vault">
            <ProfileVaultView
              profile={profile}
              languageCode={settings.languageCode}
              onSaveProfile={handleSaveMasterProfile}
            />
          </ErrorBoundary>
        ) : activeSection === 'drafts' ? (
          <ErrorBoundary sectionName="Saved Drafts Vault">
            <DraftsVaultView
              drafts={drafts}
              languageCode={settings.languageCode}
              onOpenDraft={handleOpenDraft}
              onDuplicateDraft={handleDuplicateDraft}
              onDeleteDraft={handleDeleteDraft}
              onRestoreVersion={handleRestoreVersion}
              onBackToStudio={() => setActiveSection('studio')}
            />
          </ErrorBoundary>
        ) : (
          <main className="flex-1 min-w-0 h-full flex overflow-hidden">
            {/* ZONE 3: Center Document Stage (Primary centerpiece, maximum width, #EAECEF) */}
            <ErrorBoundary sectionName="Document Stage">
              <A4PreviewPanel
                template={activeTemplate}
                content={docContent}
                profile={profile}
                style={paperStyle}
                paperSize={paperSize}
                zoom={zoom}
                targetStandard={targetStandard}
                rtl={isRtl}
                showLetterhead={showLetterhead}
                showSignature={showSignature}
                showVerificationQr={supportsVerificationQr && showVerificationQr}
                xrayEnabled={xrayEnabled}
                onToggleXray={() => setXrayEnabled((v) => !v)}
                languageCode={settings.languageCode}
                emailModalOpen={emailModalOpen}
                onSetEmailModalOpen={setEmailModalOpen}
                onDirectContentPatch={handleDirectContentPatch}
                onOpenSignatureModal={() => setSignatureModalOpen(true)}
                onInlineSelectionAction={handleInlineSelectionAction}
                onReportStageMetrics={handleReportStageMetrics}
              />
            </ErrorBoundary>

            {/* ZONE 4: Sleek Right Inspector Panel (330px, #FFFFFF, 1px solid #E2E8F0 left border) */}
            <ErrorBoundary sectionName="Right Inspector">
              <aside className="no-print w-[330px] shrink-0 h-full bg-white dark:bg-slate-900 border-l border-[#E2E8F0] dark:border-slate-800 flex flex-col">
                {/* Clean 3-Tab Segmented Control: Details | Assistant | Review */}
                <div className="px-3 py-2.5 border-b border-[#E2E8F0] dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900">
                  <div
                    className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-[#E2E8F0] dark:border-slate-700"
                    role="tablist"
                    aria-label="Document Inspector"
                  >
                    {(['details', 'assistant', 'review'] as InspectorTab[]).map((tabKey) => {
                      const active = activeInspectorTab === tabKey;
                      return (
                        <button
                          key={tabKey}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveInspectorTab(tabKey)}
                          className={`py-1.5 px-2 text-xs font-semibold rounded-[5px] transition-colors whitespace-nowrap text-center ${
                            active
                              ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          {inspectorLabels[tabKey]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inspector Content */}
                <div className="flex-1 min-h-0 overflow-hidden">
                  {activeInspectorTab === 'details' && (
                    <QuickFormPanel
                      template={activeTemplate}
                      values={formValues}
                      lineItems={lineItems}
                      content={docContent}
                      languageCode={settings.languageCode}
                      targetStandard={targetStandard}
                      standardGuidance={contextGuidance}
                      voiceLocale={settings.voiceLocale}
                      onChangeVoiceLocale={(loc) =>
                        handleUpdateSettings({ ...settings, voiceLocale: loc }).catch(() => {})
                      }
                      currency={settings.defaultCurrency}
                      exchangeRates={liveSync.exchangeRates ?? FALLBACK_EXCHANGE_RATES}
                      ratesSource={liveSync.ratesSource ?? 'cached'}
                      onChangeCurrency={handleChangeFinancialCurrency}
                      isGenerating={isGenerating}
                      voiceState={voice}
                      onFieldChange={handleFieldChange}
                      onLineItemsChange={handleLineItemsChange}
                      onAutoFillFromProfile={handleAutoFillFromProfile}
                      onGenerate={handleGenerateReadyDocument}
                      onDirectContentEdit={handleDirectContentPatch}
                      activeJobBrief={activeJobBrief}
                      isResearchingJob={isResearchingJob}
                      onResearchJobLink={handleResearchJobLink}
                      onTailorFromPastedJd={handleTailorFromPastedJd}
                      onClearJobBrief={() => setActiveJobBrief(null)}
                      onSwitchTemplate={handleSelectTemplate}
                    />
                  )}

                  {activeInspectorTab === 'assistant' && (
                    <AiChatVoicePanel
                      messages={chatMessages}
                      languageCode={settings.languageCode}
                      voiceLocale={settings.voiceLocale}
                      onChangeVoiceLocale={(loc) =>
                        handleUpdateSettings({ ...settings, voiceLocale: loc }).catch(() => {})
                      }
                      isBusy={isChatBusy}
                      voiceState={voice}
                      onSendMessage={handleSendChat}
                      onApplyProposal={handleApplyChatProposal}
                    />
                  )}

                  {activeInspectorTab === 'review' && (
                    <AtsEnhancePanel
                      languageCode={settings.languageCode}
                      category={activeTemplate.category}
                      layoutKind={activeTemplate.layoutKind}
                      targetStandard={targetStandard}
                      profile={profile}
                      liveStandardTip={liveSync.standardTips[targetStandard]}
                      trendingKeywords={liveSync.trendingKeywords}
                      content={docContent}
                      showLetterhead={showLetterhead}
                      showSignature={showSignature}
                      supportsAts={activeTemplate.supportsAts}
                      xrayEnabled={xrayEnabled}
                      onToggleXray={() => setXrayEnabled((v) => !v)}
                      grammarIssues={grammarIssues}
                      isCheckingGrammar={isCheckingGrammar}
                      onRunGrammarCheck={handleRunGrammarCheck}
                      onApplyGrammarFix={handleApplyGrammarFix}
                      onApplyAllGrammarFixes={handleApplyAllGrammarFixes}
                      enhancePreview={enhancePreview}
                      isEnhancing={isEnhancing}
                      onRunAutoEnhance={handleRunAutoEnhance}
                      onApplyEnhance={handleApplyEnhance}
                      onKeepOriginal={() => setEnhancePreview(null)}
                      atsResult={atsResult}
                      onRunAtsMatch={handleRunAtsMatch}
                      onInsertMissingKeyword={handleInsertMissingKeyword}
                    />
                  )}
                </div>
              </aside>
            </ErrorBoundary>
          </main>
        )}
      </div>

      {/* ZONE 5: Bottom Native Desktop Status Bar (28px) */}
      <ErrorBoundary sectionName="Status Bar">
        <BottomStatusBar
          isOnline={onlineStatus}
          liveSync={liveSync}
          onRefreshLiveSync={() => {
            triggerLiveSync(settings.manifestUrl, true).catch(() => {});
          }}
          activeStatusLabel={activeStatusLabel}
          saveStatusText={saveStatusText}
          languageCode={settings.languageCode}
          customLanguageName={settings.customLanguageName}
          onChangeLanguage={(code) => {
            const langOpt = getLanguageOption(code, settings.customLanguageName);
            const regional = getRegionalFiscalDefaults(code, targetStandard);
            handleUpdateSettings({
              ...settings,
              languageCode: code,
              voiceLocale: langOpt.voiceLocale,
              paperSize: regional.paperSize,
            }).catch(() => {});
          }}
          onChangeCustomLanguageName={(name) =>
            handleUpdateSettings({ ...settings, customLanguageName: name }).catch(() => {})
          }
          paperSize={paperSize}
          onChangePaperSize={(nextSize) => {
            setPaperSize(nextSize);
            handleUpdateSettings({ ...settings, paperSize: nextSize }).catch(() => {});
          }}
          wordCount={wordCount}
          charCount={charCount}
          zoom={zoom}
          onChangeZoom={setZoom}
          onFitZoom={handleFitZoom}
          onOpenAbout={() => setAboutOpen(true)}
          showDocumentMetrics={isStudio}
        />
      </ErrorBoundary>

      {/* Ctrl+K Command Palette */}
      <CommandPalette
        open={commandOpen}
        languageCode={settings.languageCode}
        theme={settings.theme}
        paperSize={paperSize}
        onClose={() => setCommandOpen(false)}
        onSelectTemplate={handleSelectTemplate}
        onOpenProfile={() => setActiveSection('profile')}
        onOpenDrafts={() => setActiveSection('drafts')}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
        onToggleTheme={() =>
          handleUpdateSettings({
            ...settings,
            theme: settings.theme === 'dark' ? 'light' : 'dark',
          }).catch(() => {})
        }
        onTogglePaperSize={() => {
          const nextSize: PaperSize = paperSize === 'a4' ? 'letter' : 'a4';
          setPaperSize(nextSize);
          handleUpdateSettings({ ...settings, paperSize: nextSize }).catch(() => {});
        }}
        onToggleXray={() => {
          setActiveSection('studio');
          setXrayEnabled((v) => !v);
        }}
        onRunGrammar={() => {
          setActiveSection('studio');
          setActiveInspectorTab('review');
          handleRunGrammarCheck().catch(() => {});
        }}
        onPrintPdf={handlePrintPdf}
        onExportWord={handleExportWord}
        onOpenEmailModal={() => {
          setActiveSection('studio');
          setEmailModalOpen(true);
        }}
      />

      {/* Quick Draw / Upload Digital Signature Modal */}
      <QuickSignatureModal
        open={signatureModalOpen}
        currentSignatureUrl={profile.signatureDataUrl}
        signerName={docContent.senderName || profile.fullName}
        onSaveSignature={handleSaveQuickSignature}
        onClose={() => setSignatureModalOpen(false)}
      />

      {/* Preferences Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onUpdateSettings={(next) => {
          handleUpdateSettings(next).catch(() => {});
        }}
        onVaultRestored={hydrateVault}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Version History Timeline Modal */}
      <VersionHistoryModal
        open={historyModalOpen}
        documentTitle={docContent.documentTitle}
        versions={currentDraftVersions}
        onClose={() => setHistoryModalOpen(false)}
        onRestoreVersion={handleRestoreCurrentDraftVersion}
        onCreateSnapshot={() => {
          persistCurrentDraft('Manual Snapshot').catch(() => {});
        }}
      />

      {/* Understated About FolioDesk Modal */}
      <AboutModal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        isOnline={onlineStatus}
        liveSync={liveSync}
        onCheckUpdates={() => {
          triggerLiveSync(settings.manifestUrl, true).catch(() => {});
        }}
      />
    </div>
  );
}

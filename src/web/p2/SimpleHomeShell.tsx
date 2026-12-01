import { lazy, Suspense, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import type { P2PdfRequest, StampInput, StampMode } from '../../core/commercial/index';
import type { LoadedCustomTemplate } from './custom-template-library';
import {
  fmt,
  payrollErrorMessage,
  payrollNotices,
  SIMPLE_LOCALE_NAMES,
  SIMPLE_LOCALE_ORDER,
  SIMPLE_STRINGS,
  type DocLanguage,
  type SimpleLocale,
} from './simple-i18n';
import {
  ALL_MENA_STARTER_CATALOG,
  buildP2RequestForBuiltin,
  BUILTIN_TEMPLATES,
  computeTemplateSummary,
  findBuiltinTemplate,
  formatMoney,
  isAppreciationCertificate,
  parseDecimalUnitsBigInt,
  previewArabicTafqeet,
  previewChineseRmb,
  previewEnglishWords,
  templatesForDocLang,
  type ActiveTemplateId,
  type SimpleFieldSpec,
  type SimpleTemplateSpec,
} from './simple-templates';
import { generateSampleStampDataUrl, processStampImage, type ProcessedStamp } from './stamp-helpers';
import { SimpleDocPreview } from './SimpleDocPreview';
import { SimpleBatchTab } from './SimpleBatchTab';

const CustomTemplateModal = lazy(() => import('./CustomTemplateModal'));

export interface SimpleHomeReadyApi {
  readonly setFieldValue: (fieldKey: string, value: string) => void;
}

export interface SimpleHomeShellProps {
  readonly initialLocale?: SimpleLocale;
  readonly initialTab?: 'single' | 'batch';
  readonly initialTemplate?: SimpleTemplateSpec;
  readonly base?: string;
  readonly onReady?: (api: SimpleHomeReadyApi) => void;
}

function defaultDocLangForLocale(locale: SimpleLocale): DocLanguage {
  if (locale === 'zh-CN') return 'zh';
  if (locale === 'ar') return 'ar';
  return 'en';
}

function defaultTemplateForDocLang(docLang: DocLanguage): ActiveTemplateId {
  if (docLang === 'zh') return 'zh-quotation';
  if (docLang === 'ar') return 'eosb-settlement';
  return 'en-invoice';
}

function mountedHref(base: string, path: string): string {
  if (path === '/') return base;
  return base === '/' ? path : `${base}${path.slice(1)}/`;
}

function queryParamForLocale(locale: SimpleLocale): string | null {
  if (locale === 'ar') return 'ar';
  if (locale === 'zh-CN') return 'zh';
  return null;
}

function syncBrowserLocale(locale: SimpleLocale, pageTitle: string) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  document.title = pageTitle;
  try {
    localStorage.setItem('arabiform.locale', locale);
    localStorage.setItem('smart-tools-language', locale === 'zh-CN' ? 'zh' : locale);
  } catch {
    // Ignore storage quota or private-mode errors
  }
  try {
    const url = new URL(window.location.href);
    const param = queryParamForLocale(locale);
    if (param) url.searchParams.set('lang', param);
    else url.searchParams.delete('lang');
    const nextHref = url.pathname + (url.search ? url.search : '') + url.hash;
    if (nextHref !== window.location.pathname + window.location.search + window.location.hash) {
      window.history.replaceState(null, '', nextHref);
    }
  } catch {
    // Ignore history errors in restricted frames
  }
}

export function SimpleHomeShell({
  initialLocale = 'en',
  initialTab = 'single',
  initialTemplate,
  base = '/',
  onReady,
}: SimpleHomeShellProps) {
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const setFieldRef = useRef<(key: string, value: string) => void>(() => {});
  useLayoutEffect(() => {
    readyRef.current?.({
      setFieldValue: (key, value) => setFieldRef.current(key, value),
    });
  }, []);
  const [locale, setLocale] = useState<SimpleLocale>(initialLocale);
  const strings = SIMPLE_STRINGS[locale];

  const [activeTab, setActiveTab] = useState<'single' | 'batch'>(initialTab);
  const [docLang, setDocLang] = useState<DocLanguage>(() => initialTemplate?.docLang ?? defaultDocLangForLocale(initialLocale));
  const [activeTemplateId, setActiveTemplateId] = useState<ActiveTemplateId>(() =>
    initialTemplate?.id ?? defaultTemplateForDocLang(defaultDocLangForLocale(initialLocale)),
  );
  const [customTemplates, setCustomTemplates] = useState<LoadedCustomTemplate[]>([]);

  // Field values per template id so user edits persist when toggling templates
  const [valuesByTemplate, setValuesByTemplate] = useState<Record<string, Record<string, string>>>(() => {
    const initial: Record<string, Record<string, string>> = {};
    for (const tpl of BUILTIN_TEMPLATES) {
      initial[tpl.id] = { ...tpl.defaults };
    }
    return initial;
  });

  // Layer 2 optional fields disclosure (button[aria-expanded] + region, ZERO <details> in <main>)
  const [layer2Open, setLayer2Open] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  // Language dropdown state + roving keyboard focus
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langWrapRef = useRef<HTMLDivElement>(null);
  const langTriggerRef = useRef<HTMLButtonElement>(null);
  const langItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Validation state
  const [invalidKeys, setInvalidKeys] = useState<string[]>([]);
  const [validationBanner, setValidationBanner] = useState(false);

  // Honest 3-mode stamp state (monotonic token prevents stale bytes or silent fallback)
  const [stampModeByTemplate, setStampModeByTemplate] = useState<Record<string, StampMode>>({});
  const [stampSourceUrl, setStampSourceUrl] = useState<string | null>(null);
  const stampTokenRef = useRef(0);
  const [stampState, setStampState] = useState<{
    status: 'idle' | 'loading' | 'ready' | 'error';
    token: number;
    processed: ProcessedStamp | null;
  }>({ status: 'idle', token: 0, processed: null });
  const stampProcessed = stampState.status === 'ready' ? stampState.processed : null;
  const [stampRemoveBg, setStampRemoveBg] = useState(true);
  const [stampDiameterMm, setStampDiameterMm] = useState(38);
  const [stampMultiply, setStampMultiply] = useState(true);
  const [stampError, setStampError] = useState('');

  // Download + status toast
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [downloadError, setDownloadError] = useState('');

  // Modals
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [allMenaOpen, setAllMenaOpen] = useState(false);
  const allMenaDialogRef = useRef<HTMLDialogElement>(null);
  const advSectionRef = useRef<HTMLElement>(null);

  const layer2Id = useId();
  const advPanelId = useId();
  const langMenuId = useId();

  // Active template resolution
  const activeCustom = useMemo(
    () => customTemplates.find((c) => c.id === activeTemplateId),
    [customTemplates, activeTemplateId],
  );
  const activeBuiltin = useMemo(
    () => (activeCustom ? undefined : findBuiltinTemplate(activeTemplateId)),
    [activeCustom, activeTemplateId],
  );
  const payrollSelected = activeBuiltin?.id === 'salary-payslip';
  const [payroll, setPayroll] = useState<typeof import('../../core/saudi-payroll/gosi-wps')>();
  useEffect(() => {
    if (!payrollSelected || payroll) return;
    let current = true;
    void import('../../core/saudi-payroll/gosi-wps').then(runtime => {
      if (current) setPayroll(runtime);
    }, () => {
      if (current) setDownloadError(strings.downloadError);
    });
    return () => { current = false; };
  }, [payrollSelected, payroll, strings.downloadError]);

  const commercialPlanNeeded = Boolean(
    activeBuiltin
    && activeBuiltin.docLang !== 'ar'
    && activeBuiltin.id !== 'zh-certificate'
    && !isAppreciationCertificate(activeBuiltin.id),
  );
  const [commercialPlan, setCommercialPlan] = useState<typeof import('../../core/commercial/plan')>();
  useEffect(() => {
    if (!commercialPlanNeeded || commercialPlan) return;
    let current = true;
    void import('../../core/commercial/plan').then((runtime) => {
      if (current) setCommercialPlan(runtime);
    }, () => {
      // Pure BigInt fallback in computeTemplateSummary matches planCommercialDocument.
    });
    return () => { current = false; };
  }, [commercialPlanNeeded, commercialPlan]);

  const hijriNeeded = docLang === 'ar' || activeBuiltin?.docLang === 'ar';
  const [hijriModule, setHijriModule] = useState<typeof import('../../core/calculators/hijri-converter')>();
  useEffect(() => {
    if (!hijriNeeded || hijriModule) return;
    let current = true;
    void import('../../core/calculators/hijri-converter').then((runtime) => {
      if (current) setHijriModule(runtime);
    }, () => {
      // Date preview omits Hijri rather than drifting with browser Intl.
    });
    return () => { current = false; };
  }, [hijriNeeded, hijriModule]);

  const activeValues = useMemo(() => {
    if (activeCustom) return valuesByTemplate[activeCustom.id] ?? activeCustom.defaults;
    if (activeBuiltin) return valuesByTemplate[activeBuiltin.id] ?? activeBuiltin.defaults;
    return {};
  }, [activeCustom, activeBuiltin, valuesByTemplate]);

  const templateDefaultStamp: StampMode = activeCustom
    ? activeCustom.defaultStamp
    : (activeBuiltin?.defaultStamp ?? 'hidden');

  const stampMode: StampMode = stampModeByTemplate[activeTemplateId] ?? templateDefaultStamp;

  // Sync <html lang/dir>, document.title, localStorage, and ?lang= on locale change (client-side)
  const didMount = useRef(false);
  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      document.documentElement.lang = locale;
      document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
      document.title = strings.pageTitle;
      return;
    }
    syncBrowserLocale(locale, strings.pageTitle);
  }, [locale, strings.pageTitle]);

  // Close language dropdown on outside click or Escape
  useEffect(() => {
    if (!langMenuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (langWrapRef.current && !langWrapRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    }
    function onKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === 'Escape') {
        setLangMenuOpen(false);
        langTriggerRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [langMenuOpen]);

  // Focus active item when opening language menu
  useEffect(() => {
    if (!langMenuOpen) return;
    const idx = SIMPLE_LOCALE_ORDER.indexOf(locale);
    const target = langItemRefs.current[idx >= 0 ? idx : 0];
    target?.focus();
  }, [langMenuOpen, locale]);

  // Native <dialog> sync for "View all 10 MENA templates"
  useEffect(() => {
    const el = allMenaDialogRef.current;
    if (!el) return;
    if (allMenaOpen && !el.open) el.showModal();
    else if (!allMenaOpen && el.open) el.close();
  }, [allMenaOpen]);

  // Re-process uploaded stamp whenever source or removeWhiteBg changes (monotonic token invalidates stale results)
  useEffect(() => {
    const token = ++stampTokenRef.current;
    if (!stampSourceUrl) {
      setStampState({ status: 'idle', token, processed: null });
      return;
    }
    setStampState({ status: 'loading', token, processed: null });
    setStampError('');
    void processStampImage(stampSourceUrl, stampRemoveBg).then(
      (result) => {
        if (stampTokenRef.current === token) {
          setStampState({ status: 'ready', token, processed: result });
          setStampError('');
        }
      },
      () => {
        if (stampTokenRef.current === token) {
          setStampState({ status: 'error', token, processed: null });
          setStampError(strings.stampBadType);
        }
      },
    );
  }, [stampSourceUrl, stampRemoveBg, strings.stampBadType]);

  function handleSelectLocale(next: SimpleLocale) {
    setLocale(next);
    setLangMenuOpen(false);
    const nextDocLang = defaultDocLangForLocale(next);
    setDocLang(nextDocLang);
    setActiveTemplateId(defaultTemplateForDocLang(nextDocLang));
    setInvalidKeys([]);
    setValidationBanner(false);
    setDownloadError('');
    langTriggerRef.current?.focus();
  }

  function handleLangTriggerKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setLangMenuOpen(true);
    }
  }

  function handleLangItemKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = SIMPLE_LOCALE_ORDER.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      langItemRefs.current[(index + 1) % count]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      langItemRefs.current[(index - 1 + count) % count]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      langItemRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      langItemRefs.current[count - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setLangMenuOpen(false);
      langTriggerRef.current?.focus();
    }
  }

  function handleSwitchDocLang(nextDocLang: DocLanguage) {
    setDocLang(nextDocLang);
    const list = templatesForDocLang(nextDocLang);
    if (list[0]) setActiveTemplateId(list[0].id);
    setInvalidKeys([]);
    setValidationBanner(false);
    setDownloadError('');
  }

  function handleSelectTemplate(id: ActiveTemplateId) {
    setActiveTemplateId(id);
    setInvalidKeys([]);
    setValidationBanner(false);
    setDownloadError('');
  }

  function handleFieldChange(key: string, value: string) {
    setValuesByTemplate((prev) => ({
      ...prev,
      [activeTemplateId]: {
        ...(prev[activeTemplateId] ?? activeValues),
        [key]: value,
      },
    }));
    const requiredField = activeBuiltin?.fields.find((f) => f.key === key)?.required
      ?? activeCustom?.fields.find((f) => f.key === key)?.required;
    if (invalidKeys.includes(key) && (value.trim() || !requiredField)) {
      const next = invalidKeys.filter((k) => k !== key);
      setInvalidKeys(next);
      if (next.length === 0) setValidationBanner(false);
    }
  }
  setFieldRef.current = handleFieldChange;

  function handleSetStampMode(mode: StampMode) {
    setStampModeByTemplate((prev) => ({ ...prev, [activeTemplateId]: mode }));
    setStampError('');
    setDownloadError('');
  }

  function handleStampFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const token = ++stampTokenRef.current;
    setStampState({ status: 'loading', token, processed: null });
    setStampError('');
    setDownloadError('');
    if (!/\.(png|jpe?g)$/i.test(file.name) && !/^image\/(png|jpeg)$/.test(file.type)) {
      setStampState({ status: 'error', token, processed: null });
      setStampError(strings.stampBadType);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (stampTokenRef.current !== token) return;
      if (typeof reader.result === 'string') {
        setStampSourceUrl(reader.result);
        handleSetStampMode('image');
      } else {
        setStampState({ status: 'error', token, processed: null });
        setStampError(strings.stampBadType);
      }
    };
    reader.onerror = () => {
      if (stampTokenRef.current !== token) return;
      setStampState({ status: 'error', token, processed: null });
      setStampError(strings.stampBadType);
    };
    reader.readAsDataURL(file);
  }

  function handleSampleStamp(lowRes: boolean) {
    const token = ++stampTokenRef.current;
    setStampState({ status: 'loading', token, processed: null });
    setStampError('');
    setDownloadError('');
    const url = generateSampleStampDataUrl(docLang, lowRes);
    setStampSourceUrl(url);
    handleSetStampMode('image');
  }

  function handleToggleStampRemoveBg(checked: boolean) {
    const token = ++stampTokenRef.current;
    setStampRemoveBg(checked);
    setStampState({ status: stampSourceUrl ? 'loading' : 'idle', token, processed: null });
    setDownloadError('');
  }

  function openAdvancedWorkbench(hash = '') {
    const langParam = queryParamForLocale(locale);
    const qs = langParam ? `?mode=advanced&lang=${langParam}` : '?mode=advanced';
    window.location.assign(`${base}${qs}${hash}`);
  }

  function jumpToAdvancedDrawer() {
    setAdvancedOpen(true);
    window.setTimeout(() => {
      advSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  }

  function validateRequiredFields(): string[] {
    const missing: string[] = [];
    if (activeCustom) {
      for (const f of activeCustom.fields) {
        const val = (activeValues[f.key] ?? '').trim();
        if (f.required && !val) {
          missing.push(f.key);
        } else if (val && f.kind === 'number' && parseDecimalUnitsBigInt(val, 2, activeCustom.docLang === 'ar') === null) {
          missing.push(f.key);
        }
      }
    } else if (activeBuiltin) {
      for (const f of activeBuiltin.fields) {
        if (!f.required) continue;
        const val = (activeValues[f.key] ?? '').trim();
        if (!val) {
          missing.push(f.key);
        } else if (f.kind === 'number') {
          const parsed = parseDecimalUnitsBigInt(val, 2, activeBuiltin.docLang === 'ar');
          if (parsed === null || parsed <= 0n) missing.push(f.key);
        }
      }
      if (summary?.invalidField && !missing.includes(summary.invalidField)) {
        missing.push(summary.invalidField);
      }
    }
    return missing;
  }

  function buildStampInput(): StampInput {
    if (stampMode === 'image') {
      if (stampState.status !== 'ready' || !stampState.processed || stampState.token !== stampTokenRef.current) {
        throw new Error('stamp-not-ready');
      }
      return {
        mode: 'image',
        bytes: stampState.processed.pngBytes,
        format: 'png',
        diameterMm: stampDiameterMm,
        multiply: stampMultiply,
      };
    }
    if (stampMode === 'blank-slot') return { mode: 'blank-slot' };
    return { mode: 'hidden' };
  }

  async function handleDownloadPdf() {
    if (downloading) return;
    setDownloadError('');
    if (stampMode === 'image') {
      if (stampState.status === 'loading' || stampState.token !== stampTokenRef.current) {
        setDownloadError(strings.stampProcessing);
        return;
      }
      if (stampState.status !== 'ready' || !stampState.processed) {
        setDownloadError(stampError || strings.stampImageRequired);
        return;
      }
    }
    const missing = validateRequiredFields();
    if (missing.length > 0) {
      setInvalidKeys(missing);
      setValidationBanner(true);
      if (activeBuiltin && missing.some((k) => activeBuiltin.fields.some((f) => f.key === k && f.layer === 2))) {
        setLayer2Open(true);
      }
      const firstId = `p2-field-${missing[0]}`;
      window.setTimeout(() => {
        const el = document.getElementById(firstId);
        el?.focus();
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 0);
      return;
    }

    setDownloading(true);
    setDownloadProgress(28);
    const progressTimer = window.setTimeout(() => setDownloadProgress(72), 45);
    try {
      const commercial = await import('../commercial');
      const stampInput = buildStampInput();
      let request: P2PdfRequest;
      if (activeCustom) {
        if (activeCustom.kind === 'blank') {
          request = {
            kind: 'blank',
            input: {
              title: activeCustom.name,
              docLang: activeCustom.docLang,
              sections: activeCustom.blankSections ?? {
                header: true,
                party: false,
                items: false,
                totals: false,
                stamp: false,
              },
              fields: activeCustom.fields,
              values: activeValues,
              stamp: stampInput,
            },
          };
        } else {
          const filteredValues: Record<string, string> = {};
          for (const f of activeCustom.fields) {
            const v = (activeValues[f.key] ?? '').trim();
            if (v) filteredValues[f.key] = v;
          }
          const stem = activeCustom.name.replace(/[^\w\u0600-\u06ff\u4e00-\u9fff-]+/g, '-') || 'custom-form';
          request = {
            kind: 'custom',
            input: {
              bytes: activeCustom.pdfBytes!,
              values: filteredValues,
              fields: activeCustom.kind === 'flat' ? activeCustom.draftSpecs : undefined,
              stamp: stampInput,
              stampAnchor: activeCustom.stampAnchor,
              filename: `${stem}.pdf`,
            },
          };
        }
      } else {
        request = buildP2RequestForBuiltin(activeBuiltin!, activeValues, stampInput);
      }

      const artifact = await commercial.createP2PdfDownload(request);
      setDownloadProgress(100);
      commercial.saveP2Download(artifact);
      setStatusMessage(fmt(strings.downloadedPdf, { filename: artifact.filename }));
    } catch (error) {
      setDownloadError(payrollErrorMessage(locale, error) ?? strings.downloadError);
    } finally {
      window.clearTimeout(progressTimer);
      window.setTimeout(() => {
        setDownloading(false);
        setDownloadProgress(0);
      }, 220);
    }
  }

  function handleSaveCustomTemplate(template: LoadedCustomTemplate, message: string) {
    setCustomTemplates(previous => [template, ...previous.filter(entry => entry.id !== template.id)]);
    setValuesByTemplate(previous => previous[template.id] ? previous : { ...previous, [template.id]: { ...template.defaults } });
    setDocLang(template.docLang);
    handleSelectTemplate(template.id);
    setCustomModalOpen(false);
    setStatusMessage(message);
  }

  function handleDeleteCustomTemplate(id: LoadedCustomTemplate['id']) {
    setCustomTemplates(previous => previous.filter(template => template.id !== id));
    setValuesByTemplate(previous => {
      const updated = { ...previous };
      delete updated[id];
      return updated;
    });
    setStampModeByTemplate(previous => {
      const updated = { ...previous };
      delete updated[id];
      return updated;
    });
    if (activeTemplateId === id) handleSelectTemplate(defaultTemplateForDocLang(docLang));
  }

  const visibleBuiltins = useMemo(() => templatesForDocLang(docLang), [docLang]);
  const visibleCustoms = useMemo(
    () => customTemplates.filter((c) => c.docLang === docLang),
    [customTemplates, docLang],
  );

  const layer1Fields: readonly SimpleFieldSpec[] = activeBuiltin
    ? activeBuiltin.fields.filter((f) => f.layer === 1)
    : [];
  const layer2Fields: readonly SimpleFieldSpec[] = activeBuiltin
    ? activeBuiltin.fields.filter((f) => f.layer === 2)
    : [];

  const summary = useMemo(
    () => (activeBuiltin
      ? computeTemplateSummary(
          activeBuiltin,
          activeValues,
          payroll?.prepareSalaryPayslip,
          commercialPlan?.planCommercialDocument,
        )
      : null),
    [activeBuiltin, activeValues, payroll, commercialPlan],
  );

  const previewStamp = useMemo(() => ({
    mode: stampMode,
    diameterMm: stampDiameterMm,
    multiply: stampMultiply,
    processed: stampProcessed,
  }), [stampMode, stampDiameterMm, stampMultiply, stampProcessed]);

  const resultLabel = useMemo(() => {
    if (!activeBuiltin) return '';
    if (activeBuiltin.id === 'eosb-settlement') return strings.eosbResultLabel;
    if (activeBuiltin.id === 'salary-payslip' || activeBuiltin.id === 'en-payslip' || activeBuiltin.id === 'zh-payslip') {
      return strings.payslipResultLabel;
    }
    if (activeBuiltin.id === 'receipt-voucher' || activeBuiltin.id === 'en-receipt' || activeBuiltin.id === 'zh-receipt') {
      return strings.receiptResultLabel;
    }
    if (activeBuiltin.id === 'en-invoice') return strings.invoiceResultLabel;
    return strings.quoteResultLabel;
  }, [activeBuiltin, strings]);

  function renderFieldLabel(key: string): string {
    return strings.fields[key] ?? key;
  }

  function renderOptionLabel(labelKey: string): string {
    return (strings as unknown as Record<string, string>)[labelKey] ?? labelKey;
  }

  function renderFieldControl(field: SimpleFieldSpec) {
    const id = `p2-field-${field.key}`;
    const usesEstimate = field.key === 'gosi' && activeBuiltin?.id === 'salary-payslip' && Boolean(activeValues.payrollNationality);
    const value = usesEstimate ? summary?.estimatedGosi?.toFixed(2) ?? '' : activeValues[field.key] ?? '';
    const isInvalid = invalidKeys.includes(field.key);
    const errId = `${id}-err`;
    return (
      <div className={`p2-field ${isInvalid ? 'is-invalid' : ''}`} key={field.key}>
        <label htmlFor={id} className="p2-field-label">
          <span>{renderFieldLabel(field.labelKey)}</span>
          {field.required ? (
            <span className="p2-req-pill" data-testid={`p2-req-${field.key}`}>
              * {strings.requiredBadge}
            </span>
          ) : null}
        </label>
        {field.kind === 'select' && field.options ? (
          <select
            id={id}
            className="p2-input"
            value={value}
            aria-required={field.required || undefined}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? errId : undefined}
            onChange={(e) => handleFieldChange(field.key, e.target.value)}
          >
            {field.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {renderOptionLabel(opt.labelKey)}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id}
            type={field.kind === 'date' ? 'date' : 'text'}
            inputMode={field.kind === 'number' ? 'decimal' : undefined}
            dir={field.dir}
            className="p2-input"
            value={value}
            readOnly={usesEstimate}
            aria-required={field.required || undefined}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? errId : undefined}
            onChange={(e) => handleFieldChange(field.key, e.target.value)}
          />
        )}
        {isInvalid ? (
          <p id={errId} className="p2-field-err" role="alert">
            {summary?.invalidField === field.key && summary.invalidCode
              ? (payrollErrorMessage(locale, { code: summary.invalidCode }) ?? strings.invalidNumberError)
              : value.trim()
                ? strings.invalidNumberError
                : strings.requiredError}
          </p>
        ) : null}
      </div>
    );
  }

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = activeTab === 'single' ? 'batch' : 'single';
      setActiveTab(next);
      document.getElementById(next === 'single' ? 'p2-tab-single' : 'p2-tab-batch')?.focus();
    }
  }

  const advancedUrlParam = queryParamForLocale(locale);
  const advancedDesignerHref = `${base}?mode=advanced${advancedUrlParam ? `&lang=${advancedUrlParam}` : ''}#mode=design`;

  const amountWordsBlock = useMemo(() => {
    if (!activeBuiltin || !summary || !activeBuiltin.hasMoneyTotal || summary.invalidField) return null;
    if (activeBuiltin.docLang === 'ar') {
      return {
        label: strings.amountInWordsAr,
        text: previewArabicTafqeet(summary.total),
        dir: 'rtl' as const,
      };
    }
    if (activeBuiltin.docLang === 'zh') {
      return {
        label: strings.amountInWordsZh,
        text: summary.amountInWords ?? previewChineseRmb(summary.total),
        dir: 'ltr' as const,
      };
    }
    return {
      label: strings.amountInWordsEn,
      text: summary.amountInWords ?? previewEnglishWords(summary.total, summary.currency),
      dir: 'ltr' as const,
    };
  }, [activeBuiltin, summary, strings]);

  return (
    <div className="p2-shell" data-simple-home="true" data-locale={locale}>
      <a className="skip-link" href="#p2-main">
        {strings.skipToMain}
      </a>

      {/* Clean Action Header — ZERO brand pill (AF-01) & STRICTLY 1 collapsed 🌐 dropdown (AF-03) */}
      <header className="p2-header">
        <div className="p2-header-in">
          <div className="p2-header-title">
            <span className="p2-header-action" data-testid="p2-header-title">
              {strings.headerTitle}
            </span>
            <span className="p2-header-sub">{strings.headerSubtitle}</span>
          </div>

          <div className="p2-header-utils">
            <button
              type="button"
              className="p2-header-adv"
              onClick={jumpToAdvancedDrawer}
              data-testid="p2-header-adv-btn"
            >
              {strings.advBtn}
            </button>

            <div className="p2-lang" ref={langWrapRef}>
              <button
                ref={langTriggerRef}
                type="button"
                className="p2-lang-btn"
                aria-label={strings.langAria}
                aria-haspopup="menu"
                aria-expanded={langMenuOpen}
                aria-controls={langMenuId}
                onClick={() => setLangMenuOpen((v) => !v)}
                onKeyDown={handleLangTriggerKeyDown}
                data-testid="p2-lang-trigger"
              >
                <svg className="p2-globe" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <circle cx="12" cy="12" r="9.5" />
                  <path d="M2.5 12h19M12 2.5c2.8 2.8 4.2 6 4.2 9.5s-1.4 6.7-4.2 9.5c-2.8-2.8-4.2-6-4.2-9.5s1.4-6.7 4.2-9.5z" />
                </svg>
                <span className="p2-lang-text">{SIMPLE_LOCALE_NAMES[locale]}</span>
                <span className="p2-caret" aria-hidden="true">▾</span>
              </button>

              {langMenuOpen ? (
                <div
                  id={langMenuId}
                  className="p2-lang-menu"
                  role="menu"
                  aria-label={strings.langAria}
                  data-testid="p2-lang-menu"
                >
                  {SIMPLE_LOCALE_ORDER.map((itemLocale, idx) => {
                    const active = itemLocale === locale;
                    return (
                      <button
                        key={itemLocale}
                        ref={(el) => { langItemRefs.current[idx] = el; }}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        lang={itemLocale}
                        dir={itemLocale === 'ar' ? 'rtl' : 'ltr'}
                        className={`p2-lang-item ${active ? 'is-on' : ''}`}
                        onClick={() => handleSelectLocale(itemLocale)}
                        onKeyDown={(e) => handleLangItemKeyDown(e, idx)}
                        data-testid={`p2-lang-opt-${itemLocale}`}
                      >
                        <span>{SIMPLE_LOCALE_NAMES[itemLocale]}</span>
                        <span className="p2-lang-check" aria-hidden="true">{active ? '✓' : ''}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <main id="p2-main" className="p2-main" tabIndex={-1}>
        <section className="p2-hero">
          <h1 data-testid="p2-hero-title">{strings.heroTitle}</h1>
          <p>{strings.heroSub}</p>
        </section>

        {/* 2 Clean Tabs (AF-02) */}
        <div className="p2-tabs" role="tablist" aria-label={strings.headerTitle} data-testid="p2-tabs">
          <button
            id="p2-tab-single"
            type="button"
            role="tab"
            aria-selected={activeTab === 'single'}
            aria-controls="p2-panel-single"
            tabIndex={activeTab === 'single' ? 0 : -1}
            className={`p2-tab ${activeTab === 'single' ? 'is-on' : ''}`}
            onClick={() => setActiveTab('single')}
            onKeyDown={handleTabKeyDown}
            data-testid="p2-tab-single"
          >
            {strings.tabSingle}
          </button>
          <button
            id="p2-tab-batch"
            type="button"
            role="tab"
            aria-selected={activeTab === 'batch'}
            aria-controls="p2-panel-batch"
            tabIndex={activeTab === 'batch' ? 0 : -1}
            className={`p2-tab ${activeTab === 'batch' ? 'is-on' : ''}`}
            onClick={() => setActiveTab('batch')}
            onKeyDown={handleTabKeyDown}
            data-testid="p2-tab-batch"
          >
            {strings.tabBatch}
          </button>
        </div>

        {/* Status announcement banner */}
        {statusMessage ? (
          <div className="p2-toast" role="status" aria-live="polite" data-testid="p2-status-toast">
            <span>{statusMessage}</span>
            <button type="button" className="p2-toast-close" onClick={() => setStatusMessage('')} aria-label={strings.customClose}>
              ×
            </button>
          </div>
        ) : null}

        {/* TAB 1: One PDF, fast */}
        <section
          id="p2-panel-single"
          role="tabpanel"
          aria-labelledby="p2-tab-single"
          hidden={activeTab !== 'single'}
          className="p2-work"
          data-testid="p2-panel-single"
        >
          <div className="p2-work-form">
            {/* Step 1: Template selector + Document language switcher */}
            <div className="p2-card">
              <div className="p2-card-head">
                <h2 className="p2-step-title">
                  <span className="p2-step-num">1</span>
                  <span>{strings.step1Title}</span>
                </h2>

                {/* Document language switcher: hidden in AR UI; EN + Bi in EN UI; ZH + EN + Bi in ZH UI (AF-04) */}
                {locale !== 'ar' ? (
                  <div className="p2-doclang" role="radiogroup" aria-label={strings.docLangLabel} data-testid="p2-doclang">
                    {locale === 'zh-CN' ? (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={docLang === 'zh'}
                        className={`p2-doclang-btn ${docLang === 'zh' ? 'is-on' : ''}`}
                        onClick={() => handleSwitchDocLang('zh')}
                        data-testid="p2-doclang-zh"
                      >
                        {strings.docLangZh}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={docLang === 'en'}
                      className={`p2-doclang-btn ${docLang === 'en' ? 'is-on' : ''}`}
                      onClick={() => handleSwitchDocLang('en')}
                      data-testid="p2-doclang-en"
                    >
                      {strings.docLangEn}
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={docLang === 'ar'}
                      className={`p2-doclang-btn ${docLang === 'ar' ? 'is-on' : ''}`}
                      onClick={() => handleSwitchDocLang('ar')}
                      data-testid="p2-doclang-ar"
                    >
                      {strings.docLangBi}
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="p2-tpl-grid" data-testid="p2-tpl-grid">
                {visibleBuiltins.map((tpl) => {
                  const selected = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      aria-pressed={selected}
                      className={`p2-tpl-card ${selected ? 'is-on' : ''}`}
                      onClick={() => handleSelectTemplate(tpl.id)}
                      data-testid={`p2-tpl-${tpl.id}`}
                    >
                      <span className="p2-tpl-badge">{tpl.badge[locale]}</span>
                      <strong>{tpl.title[locale]}</strong>
                      <small>{tpl.subtitle[locale]}</small>
                    </button>
                  );
                })}

                {visibleCustoms.map((tpl) => {
                  const selected = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      aria-pressed={selected}
                      className={`p2-tpl-card ${selected ? 'is-on' : ''}`}
                      onClick={() => handleSelectTemplate(tpl.id)}
                      data-testid={`p2-tpl-${tpl.id}`}
                    >
                      <span className="p2-tpl-badge">{strings.customSavedBadge}</span>
                      <strong>{tpl.name}</strong>
                      <small>{fmt(strings.layer2Count, { n: tpl.fields.length })}</small>
                    </button>
                  );
                })}

                <button
                  type="button"
                  className="p2-tpl-card is-custom"
                  onClick={() => setCustomModalOpen(true)}
                  data-testid="p2-open-custom"
                >
                  <span className="p2-tpl-plus" aria-hidden="true">+</span>
                  <span>
                    <strong>{strings.customCardTitle}</strong>
                    <small>{strings.customCardDesc}</small>
                  </span>
                </button>
              </div>

              {docLang === 'ar' ? (
                <div className="p2-mena-all-bar">
                  <button
                    type="button"
                    className="p2-link-btn"
                    onClick={() => setAllMenaOpen(true)}
                    data-testid="p2-all-mena-btn"
                  >
                    {strings.allTemplatesBtn}
                  </button>
                </div>
              ) : null}
            </div>

            {/* Step 2: Key details (Layer 1) + Layer 2 optional disclosure */}
            <div className="p2-card">
              <div className="p2-card-head">
                <h2 className="p2-step-title">
                  <span className="p2-step-num">2</span>
                  <span>{strings.step2Title}</span>
                </h2>
              </div>

              <p className="p2-opt-note">{strings.optNote}</p>
              {activeBuiltin?.id === 'salary-payslip' ? (
                <div data-testid="p3-payroll-checks">
                  <p className="p2-opt-note">{payrollNotices[locale].gosi}</p>
                  <p className="p2-opt-note">{payrollNotices[locale].wps}</p>
                </div>
              ) : null}

              {validationBanner ? (
                <div className="p2-alert-err" role="alert" data-testid="p2-validation-alert">
                  {strings.requiredBanner}
                </div>
              ) : null}

              {activeCustom ? (
                <div className="p2-field-grid">
                  {activeCustom.fields.map((field) => {
                    const id = `p2-field-${field.key}`;
                    const value = activeValues[field.key] ?? '';
                    const isInvalid = invalidKeys.includes(field.key);
                    return (
                      <div className={`p2-field ${isInvalid ? 'is-invalid' : ''}`} key={field.key}>
                        <label htmlFor={id} className="p2-field-label">
                          <span>{field.label}</span>
                          {field.required ? (
                            <span className="p2-req-pill">* {strings.requiredBadge}</span>
                          ) : null}
                        </label>
                        <input
                          id={id}
                          type={field.kind === 'date' ? 'date' : 'text'}
                          inputMode={field.kind === 'number' ? 'decimal' : undefined}
                          dir={field.kind === 'number' || field.kind === 'date' ? 'ltr' : activeCustom.direction}
                          className="p2-input"
                          value={value}
                          aria-required={field.required || undefined}
                          aria-invalid={isInvalid || undefined}
                          onChange={(e) => handleFieldChange(field.key, e.target.value)}
                        />
                        {isInvalid ? (
                          <p className="p2-field-err" role="alert">{strings.requiredError}</p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="p2-field-grid" data-testid="p2-layer1-fields">
                    {layer1Fields.map(renderFieldControl)}
                  </div>

                  {layer2Fields.length > 0 ? (
                    <div className="p2-layer2">
                      <button
                        type="button"
                        className="p2-disclosure-btn"
                        aria-expanded={layer2Open}
                        aria-controls={layer2Id}
                        onClick={() => setLayer2Open((v) => !v)}
                        data-testid="p2-layer2-toggle"
                      >
                        <span className={`p2-chev ${layer2Open ? 'is-open' : ''}`} aria-hidden="true">▸</span>
                        <span>{strings.layer2Title}</span>
                        <span className="p2-disclosure-meta">
                          {fmt(strings.layer2Count, { n: layer2Fields.length })}
                        </span>
                      </button>

                      <div
                        id={layer2Id}
                        role="region"
                        aria-label={strings.layer2Title}
                        hidden={!layer2Open}
                        className="p2-layer2-body"
                        data-testid="p2-layer2-panel"
                      >
                        <div className="p2-field-grid">
                          {layer2Fields.map(renderFieldControl)}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            {/* Live Calculation Result Card (omitted on zh-certificate and non-monetary templates!) */}
            {activeBuiltin && activeBuiltin.hasMoneyTotal && summary ? (
              <div className="p2-result-card" data-testid="p2-result-card">
                <div className="p2-result-top">
                  <div>
                    <span className="p2-result-label">{resultLabel}</span>
                    {summary.eosb ? (
                      <span className="p2-result-sub">
                        {fmt(strings.eosbYearsSummary, {
                          years: summary.eosb.completedYears,
                          days: summary.eosb.partialDays,
                        })}
                      </span>
                    ) : null}
                  </div>
                  <strong className="p2-result-total" dir="ltr" data-testid="p2-result-total">
                    {summary.invalidField
                      ? '—'
                      : activeBuiltin.docLang === 'zh'
                        ? `¥${formatMoney(summary.total)}`
                        : summary.currency === 'USD'
                          ? `$${formatMoney(summary.total)}`
                          : summary.currency === 'GBP'
                            ? `£${formatMoney(summary.total)}`
                            : summary.currency === 'EUR'
                              ? `€${formatMoney(summary.total)}`
                              : `${formatMoney(summary.total)} ${summary.currency}`}
                  </strong>
                </div>

                {summary.invalidField ? (
                  <p className="p2-result-notice" role="alert" data-testid="p2-summary-invalid">
                    {(summary.invalidCode && payrollErrorMessage(locale, { code: summary.invalidCode })) || strings.invalidSummaryBanner}
                  </p>
                ) : null}

                {amountWordsBlock ? (
                  <p className="p2-result-words">
                    <span>{amountWordsBlock.label} </span>
                    <bdi dir={amountWordsBlock.dir} data-testid="p2-result-words">
                      {amountWordsBlock.text}
                    </bdi>
                  </p>
                ) : null}

                {summary.eosb?.fiveYearBoundary ? (
                  <p className="p2-result-notice" data-testid="p2-eosb-5yr-notice">
                    {strings.eosbFiveYearNotice}
                  </p>
                ) : null}

                {activeBuiltin.id === 'eosb-settlement' ? (
                  <p className="p2-result-disclaimer">{strings.eosbDisclaimer}</p>
                ) : null}
              </div>
            ) : null}

            {/* Honest 3-Mode Optional Stamp Card (AF-15..AF-20 — ZERO fake pre-stamped seal!) */}
            <div className="p2-card p2-stamp-card" data-testid="p2-stamp-card">
              <div className="p2-stamp-head">
                <h3>{strings.stampTitle}</h3>
                <div className="p2-seg" role="radiogroup" aria-label={strings.stampTitle}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={stampMode === 'blank-slot'}
                    className={`p2-seg-btn ${stampMode === 'blank-slot' ? 'is-on' : ''}`}
                    onClick={() => handleSetStampMode('blank-slot')}
                    data-testid="p2-stamp-mode-blank"
                  >
                    {strings.stampBlank}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={stampMode === 'image'}
                    className={`p2-seg-btn ${stampMode === 'image' ? 'is-on' : ''}`}
                    onClick={() => handleSetStampMode('image')}
                    data-testid="p2-stamp-mode-image"
                  >
                    {strings.stampImg}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={stampMode === 'hidden'}
                    className={`p2-seg-btn ${stampMode === 'hidden' ? 'is-on' : ''}`}
                    onClick={() => handleSetStampMode('hidden')}
                    data-testid="p2-stamp-mode-hidden"
                  >
                    {strings.stampNone}
                  </button>
                </div>
              </div>

              <p className="p2-stamp-desc">
                {stampMode === 'blank-slot'
                  ? strings.stampBlankDesc
                  : stampMode === 'image'
                    ? strings.stampImgDesc
                    : strings.stampNoneDesc}
                {stampMode === templateDefaultStamp ? strings.stampDefaultSuffix : ''}
              </p>

              {stampMode === 'image' ? (
                <div className="p2-stamp-upload-box" data-testid="p2-stamp-controls">
                  <div className="p2-stamp-btn-row">
                    <label className="p2-btn-secondary">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                        className="sr-only"
                        onChange={handleStampFile}
                        data-testid="p2-stamp-file-input"
                      />
                      {strings.stampUploadBtn}
                    </label>
                    <button
                      type="button"
                      className="p2-btn-ghost"
                      onClick={() => handleSampleStamp(false)}
                      data-testid="p2-stamp-sample-ok"
                    >
                      {strings.stampSampleOk}
                    </button>
                    <button
                      type="button"
                      className="p2-btn-ghost"
                      onClick={() => handleSampleStamp(true)}
                      data-testid="p2-stamp-sample-low"
                    >
                      {strings.stampSampleLow}
                    </button>
                  </div>

                  {stampError ? (
                    <p className="p2-field-err" role="alert">{stampError}</p>
                  ) : null}

                  <div
                    className={`p2-stamp-status ${
                      stampState.status === 'loading' || !stampProcessed
                        ? 'is-empty'
                        : stampProcessed.lowResolution
                          ? 'is-warn'
                          : 'is-ok'
                    }`}
                    data-testid="p2-stamp-status"
                  >
                    {stampState.status === 'loading'
                      ? strings.stampProcessing
                      : !stampProcessed
                        ? strings.stampStatusNone
                        : stampProcessed.lowResolution
                          ? fmt(strings.stampStatusLow, { w: stampProcessed.widthPx })
                          : fmt(strings.stampStatusOk, { w: stampProcessed.widthPx })}
                  </div>

                  <div className="p2-stamp-opts">
                    <label className="p2-check-row">
                      <input
                        type="checkbox"
                        checked={stampRemoveBg}
                        onChange={(e) => handleToggleStampRemoveBg(e.target.checked)}
                        data-testid="p2-stamp-remove-bg"
                      />
                      <span>
                        <strong>{strings.stampRemoveBg}</strong>
                        <small>{strings.stampRemoveBgDesc}</small>
                      </span>
                    </label>

                    <div className="p2-range-row">
                      <label htmlFor="p2-stamp-size">
                        <strong>{strings.stampSizeLabel}</strong>
                        <bdi dir="ltr" className="p2-mm-readout" data-testid="p2-stamp-mm">
                          {stampDiameterMm} mm
                        </bdi>
                      </label>
                      <input
                        id="p2-stamp-size"
                        type="range"
                        min={32}
                        max={45}
                        step={1}
                        value={stampDiameterMm}
                        onChange={(e) => setStampDiameterMm(Number(e.target.value))}
                        data-testid="p2-stamp-slider"
                      />
                      <small>{strings.stampSizeLock}</small>
                    </div>

                    <label className="p2-check-row">
                      <input
                        type="checkbox"
                        checked={stampMultiply}
                        onChange={(e) => setStampMultiply(e.target.checked)}
                        data-testid="p2-stamp-multiply"
                      />
                      <span>
                        <strong>{strings.stampMultiply}</strong>
                        <small>{strings.stampMultiplyDesc}</small>
                      </span>
                    </label>
                  </div>

                  <p className="p2-stamp-legal" data-testid="p2-stamp-legal">
                    {strings.stampLegal}
                  </p>
                </div>
              ) : null}
            </div>

            {/* EXACTLY ONE Primary Download CTA (AF-10) */}
            <div className="p2-cta-card">
              {downloadError ? (
                <div className="p2-alert-err" role="alert" data-testid="p2-download-error">
                  {downloadError}
                </div>
              ) : null}

              <div className="p2-cta-row">
                <button
                  type="button"
                  className="p2-btn-primary"
                  disabled={downloading}
                  aria-busy={downloading}
                  onClick={() => void handleDownloadPdf()}
                  data-testid="p2-download-pdf"
                >
                  {downloading ? strings.downloadingPdf : strings.downloadPdf}
                </button>
                <button
                  type="button"
                  className="p2-link-btn"
                  onClick={() => window.print()}
                  data-testid="p2-print-preview"
                >
                  {strings.printPreviewBtn}
                </button>
              </div>

              {downloading ? (
                <div className="p2-prog-track" role="progressbar" aria-valuenow={downloadProgress} aria-valuemin={0} aria-valuemax={100}>
                  <div className="p2-prog-fill" style={{ width: `${downloadProgress}%` }} />
                </div>
              ) : null}

              <p className="p2-local-note">{strings.localNote}</p>
            </div>
          </div>

          {/* Sticky Live A4 Preview Column */}
          <aside className="p2-work-preview" aria-label={strings.previewLabel}>
            <div className="p2-preview-sticky">
              <div className="p2-preview-bar">
                <span>{strings.previewLabel}</span>
                <span className="p2-preview-format" dir="ltr">A4 · PDF</span>
              </div>
              <SimpleDocPreview
                template={activeBuiltin}
                customTemplate={activeCustom}
                customDirection={activeCustom?.direction}
                values={activeValues}
                suppliedSummary={summary}
                hijriConverter={hijriModule?.gregorianToHijri}
                stamp={previewStamp}
                strings={strings}
              />
            </div>
          </aside>
        </section>

        {/* TAB 2: Batch from a sheet (ALWAYS mounted in DOM so #pdf-upload & #roster-upload are prerendered!) */}
        <section
          id="p2-panel-batch"
          role="tabpanel"
          aria-labelledby="p2-tab-batch"
          hidden={activeTab !== 'batch'}
          data-testid="p2-panel-batch"
        >
          <SimpleBatchTab
            locale={locale}
            strings={strings}
            onStatus={setStatusMessage}
            certificate={activeBuiltin && isAppreciationCertificate(activeBuiltin.id) ? activeBuiltin : undefined}
            payroll={activeBuiltin?.id === 'salary-payslip' ? activeBuiltin : undefined}
          />
        </section>

        {/* Plain-Language Advanced Settings Disclosure (button[aria-expanded] + region, ZERO <details> in <main>, ZERO scope-checklist.txt!) */}
        <section className="p2-adv" ref={advSectionRef} data-testid="p2-adv-section">
          <button
            type="button"
            className="p2-disclosure-btn p2-adv-toggle"
            aria-expanded={advancedOpen}
            aria-controls={advPanelId}
            onClick={() => setAdvancedOpen((v) => !v)}
            data-testid="p2-adv-toggle"
          >
            <span className={`p2-chev ${advancedOpen ? 'is-open' : ''}`} aria-hidden="true">▸</span>
            <span>{strings.advHeading}</span>
          </button>

          <div
            id={advPanelId}
            role="region"
            aria-label={strings.advHeading}
            hidden={!advancedOpen}
            className="p2-adv-panel"
            data-testid="p2-adv-panel"
          >
            <p className="p2-adv-note">{strings.advNote}</p>

            <div className="p2-adv-grid">
              <article className="p2-adv-card">
                <h3>{strings.advCardRulesTitle}</h3>
                <p>{strings.advCardRulesDesc}</p>
                <button
                  type="button"
                  className="p2-btn-secondary"
                  onClick={() => openAdvancedWorkbench()}
                  data-testid="p2-adv-card-rules"
                >
                  {strings.advCardRulesBtn}
                </button>
              </article>

              <article className="p2-adv-card">
                <h3>{strings.advCardLookupTitle}</h3>
                <p>{strings.advCardLookupDesc}</p>
                <button
                  type="button"
                  className="p2-btn-secondary"
                  onClick={() => openAdvancedWorkbench()}
                  data-testid="p2-adv-card-lookup"
                >
                  {strings.advCardLookupBtn}
                </button>
              </article>

              <article className="p2-adv-card">
                <h3>{strings.advCardPresetTitle}</h3>
                <p>{strings.advCardPresetDesc}</p>
                <button
                  type="button"
                  className="p2-btn-secondary"
                  onClick={() => openAdvancedWorkbench()}
                  data-testid="p2-adv-card-preset"
                >
                  {strings.advCardPresetBtn}
                </button>
              </article>

              <article className="p2-adv-card">
                <h3>{strings.advCardCliTitle}</h3>
                <p>{strings.advCardCliDesc}</p>
                <button
                  type="button"
                  className="p2-btn-secondary"
                  onClick={() => openAdvancedWorkbench()}
                  data-testid="p2-adv-card-cli"
                >
                  {strings.advCardCliBtn}
                </button>
              </article>
            </div>

            <div className="p2-adv-footer">
              <button
                type="button"
                className="p2-btn-ghost"
                onClick={() => openAdvancedWorkbench()}
                data-testid="p2-open-advanced-workbench"
              >
                {strings.advOpenFullBtn}
              </button>
            </div>
          </div>
        </section>

        {/* Below-the-fold FAQ (<details> allowed ONLY inside .site-faq!) */}
        <section className="p2-faq site-faq" aria-labelledby="p2-faq-heading" data-testid="p2-faq">
          <h2 id="p2-faq-heading">{strings.faqHeading}</h2>
          <div className="p2-faq-list">
            {strings.faq.map((item) => (
              <details key={item.question} className="p2-faq-item">
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Footer (AF-01 brand belongs ONLY here + 2-click reachability to all 10 landing routes) */}
      <footer className="p2-footer" data-testid="p2-footer">
        <div className="p2-footer-in">
          <p className="p2-footer-brand">{strings.footerBrand}</p>
          <nav className="p2-footer-links" aria-label={strings.footerBrand}>
            <a href={mountedHref(base, '/arabic-pdf-form-filler')}>{strings.footerLinkArabicGuide}</a>
            <a
              href={mountedHref(base, '/ar/pdf-mail-merge')}
              className="locale"
              lang={locale === 'en' ? 'ar' : undefined}
              dir={locale === 'en' ? 'rtl' : undefined}
            >
              {strings.footerLinkArabicApp}
            </a>
            <a href={mountedHref(base, '/preserve-leading-zeros-pdf')}>{strings.footerLinkLeadingZeros}</a>
            <a href={mountedHref(base, '/privacy-and-proof')}>{strings.footerLinkPrivacy}</a>
            <button
              type="button"
              className="p2-footer-adv-link"
              onClick={() => openAdvancedWorkbench()}
              data-testid="p2-footer-adv-link"
            >
              {strings.footerAdvancedLink}
            </button>
          </nav>
        </div>
      </footer>

      {/* Lazy Custom Template Modal (AF-11..AF-14) */}
      {customModalOpen ? (
        <Suspense fallback={null}>
          <CustomTemplateModal
            open={customModalOpen}
            docLang={docLang}
            locale={locale}
            strings={strings}
            advancedDesignerHref={advancedDesignerHref}
            onClose={() => setCustomModalOpen(false)}
            onSave={handleSaveCustomTemplate}
            onDelete={handleDeleteCustomTemplate}
          />
        </Suspense>
      ) : null}

      {/* All 10 MENA Templates Modal */}
      <dialog
        ref={allMenaDialogRef}
        className="p2-dialog p2-dialog-mena"
        aria-labelledby="p2-all-mena-title"
        onCancel={(e) => { e.preventDefault(); setAllMenaOpen(false); }}
        data-testid="p2-all-mena-dialog"
      >
        <div className="p2-dlg-head">
          <div>
            <h2 id="p2-all-mena-title">{strings.allTemplatesTitle}</h2>
            <p>{strings.allTemplatesIntro}</p>
          </div>
          <button
            type="button"
            className="p2-dlg-close"
            aria-label={strings.customClose}
            onClick={() => setAllMenaOpen(false)}
          >
            ×
          </button>
        </div>
        <div className="p2-mena-grid">
          {ALL_MENA_STARTER_CATALOG.map((item) => (
            <div className="p2-mena-item" key={item.id}>
              <div>
                <strong>{item.title[locale]}</strong>
                <small>{item.desc[locale]}</small>
              </div>
              {item.inDefaultFour ? (
                <button
                  type="button"
                  className="p2-btn-secondary"
                  onClick={() => {
                    setDocLang('ar');
                    handleSelectTemplate(item.id as ActiveTemplateId);
                    setAllMenaOpen(false);
                  }}
                >
                  {strings.allTemplatesOpen}
                </button>
              ) : (
                <a
                  className="p2-btn-secondary"
                  href={`${mountedHref(base, '/ar/pdf-mail-merge')}#mena-starter=${item.id}`}
                >
                  {strings.allTemplatesOpen}
                </a>
              )}
            </div>
          ))}
        </div>
      </dialog>
    </div>
  );
}

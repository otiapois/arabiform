import { lazy, Suspense } from 'react';
import type { StampMode } from '../../core/commercial/index';
import { SIMPLE_STRINGS, type SimpleUiStrings } from './simple-i18n';
import {
  computeTemplateSummary,
  formatHijriPreview,
  formatMoney,
  isAppreciationCertificate,
  isNonEmpty,
  parseDecimal,
  parseDecimalUnitsBigInt,
  previewArabicTafqeet,
  previewChineseRmb,
  previewEnglishWords,
  type CustomUserTemplate,
  type SimpleTemplateSpec,
} from './simple-templates';
import type { ProcessedStamp } from './stamp-helpers';

const CertificateHijriDate = lazy(async () => {
  const { gregorianToHijri } = await import('../../core/calculators/hijri-converter');
  return {
    default: ({ date }: { date: string }) => {
      try {
        return <div className="p2-dh-hijri">{gregorianToHijri(date).hijriArabic}</div>;
      } catch {
        // The date field can be temporarily invalid during editing.
        return null;
      }
    },
  };
});

export interface PreviewStampConfig {
  readonly mode: StampMode;
  readonly diameterMm: number;
  readonly multiply: boolean;
  readonly processed: ProcessedStamp | null;
}

function fmtCurrencyAmount(amount: number, currency: string, docLang: 'ar' | 'en' | 'zh'): string {
  const num = formatMoney(amount);
  if (docLang === 'zh') return `¥${num}`;
  if (currency === 'USD') return `$${num}`;
  if (currency === 'GBP') return `£${num}`;
  if (currency === 'EUR') return `€${num}`;
  return `${num} ${currency}`;
}

export function SimpleDocPreview({
  template,
  customTemplate,
  customDirection,
  values,
  suppliedSummary,
  hijriConverter,
  stamp,
  strings,
}: {
  template?: SimpleTemplateSpec;
  customTemplate?: CustomUserTemplate;
  customDirection?: 'rtl' | 'ltr';
  values: Record<string, string>;
  suppliedSummary?: ReturnType<typeof computeTemplateSummary> | null;
  hijriConverter?: (iso: string) => { hijriArabic: string };
  stamp: PreviewStampConfig;
  strings: SimpleUiStrings;
}) {
  if (customTemplate) {
    const isBlank = customTemplate.kind === 'blank' && Boolean(customTemplate.blankSections);
    const blankCents = isBlank && customTemplate.blankSections?.totals
      ? parseDecimalUnitsBigInt(values.unitPrice, 2, customTemplate.docLang === 'ar')
      : null;
    const blankTotal = blankCents !== null ? Number(blankCents) / 100 : null;
    const blankCurrency = customTemplate.docLang === 'zh' ? 'CNY' : customTemplate.docLang === 'ar' ? 'SAR' : 'USD';
    const blankWords = blankTotal !== null
      ? (customTemplate.docLang === 'ar'
          ? previewArabicTafqeet(blankTotal)
          : customTemplate.docLang === 'zh'
            ? previewChineseRmb(blankTotal)
            : previewEnglishWords(blankTotal, blankCurrency))
      : '';
    return (
      <div
        className={`p2-doc p2-doc-${customTemplate.docLang}`}
        dir={customDirection ?? (customTemplate.docLang === 'ar' ? 'rtl' : 'ltr')}
        lang={customTemplate.docLang === 'zh' ? 'zh-CN' : customTemplate.docLang}
        data-testid="p2-a4-preview"
      >
        <div className="p2-dh">
          <div className="p2-dh-org">
            <b>{customTemplate.name}</b>
            {(!isBlank || customTemplate.blankSections?.header) && isNonEmpty(values.companyName) ? <small>{values.companyName}</small> : null}
          </div>
          {!isBlank && isNonEmpty(values.date) ? (
            <div className="p2-dh-meta">
              <bdi dir="ltr">{values.date}</bdi>
            </div>
          ) : null}
        </div>
        <div className="p2-dinfo">
          {customTemplate.fields.map((field) => {
            if (isBlank && (field.key === 'companyName' || field.key === 'signerRight' || field.key === 'unitPrice')) return null;
            const val = values[field.key]?.trim() ?? '';
            if (!field.required && !val) return null;
            return (
              <div className="p2-dinfo-cell" key={field.key}>
                <span className="p2-il">{field.label}</span>
                <span className="p2-iv">{val || '—'}</span>
              </div>
            );
          })}
        </div>
        {isBlank && customTemplate.blankSections?.totals && blankTotal !== null ? (
          <div className="p2-dwords" data-testid="p2-a4-words">
            <div>
              <strong><bdi dir="ltr">{fmtCurrencyAmount(blankTotal, blankCurrency, customTemplate.docLang)}</bdi></strong>
            </div>
            <div>{blankWords}</div>
          </div>
        ) : null}
        <StampFooter
          docLang={customTemplate.docLang}
          signerLeft={isBlank ? undefined : values.signerLeft}
          signerRight={isBlank && !customTemplate.blankSections?.stamp ? undefined : values.signerRight}
          stamp={stamp}
          strings={strings}
        />
      </div>
    );
  }

  if (!template) return null;

  const docLang = template.docLang;
  const isAr = docLang === 'ar';
  const isZh = docLang === 'zh';
  if (isAppreciationCertificate(template.id)) {
    const documentLocale = isZh ? 'zh-CN' : docLang;
    const docStrings = SIMPLE_STRINGS[documentLocale];
    const fields = docStrings.fields;
    const date = values.date?.trim();
    const hours = values.hours?.trim();
    const serial = values.docNo?.trim();
    const hasMeta = Boolean(date || hours || serial);
    const issuer = values.companyName?.trim();
    const recipient = values.clientOrEmployee?.trim();
    const reason = values.description?.trim();
    return (
      <div
        className={`p2-doc p2-doc-${docLang} p2-doc-cert`}
        dir={isAr ? 'rtl' : 'ltr'}
        lang={documentLocale}
        data-testid="p2-a4-preview"
      >
        <div className="p2-cert-head">
          {issuer ? <div className="p2-cert-issuer">{issuer}</div> : null}
          <div className="p2-cert-title"><b>{template.title[documentLocale]}</b></div>
          <div className="p2-cert-rule" aria-hidden="true" />
        </div>
        <div className="p2-cert-body">
          {recipient ? (
            <div className="p2-cert-recipient-block">
              <span className="p2-cert-kicker">{docStrings.certificatePresentedTo}</span>
              <div className="p2-cert-recipient"><bdi>{recipient}</bdi></div>
            </div>
          ) : null}
          {reason ? <p className="p2-cert-reason">{reason}</p> : null}
        </div>
        {hasMeta ? (
          <div className="p2-cert-meta">
            {date ? (
              <div className="p2-cert-meta-item">
                <span className="p2-il">{fields.certificateDate}</span>
                <span className="p2-iv"><bdi dir="ltr">{date}</bdi></span>
                {isAr ? (
                  hijriConverter
                    ? (() => {
                        const h = formatHijriPreview(date, hijriConverter);
                        return h ? <div className="p2-dh-hijri">{h}</div> : null;
                      })()
                    : <Suspense fallback={null}><CertificateHijriDate date={date} /></Suspense>
                ) : null}
              </div>
            ) : null}
            {hours ? (
              <div className="p2-cert-meta-item">
                <span className="p2-il">{fields.certificateHours}</span>
                <span className="p2-iv"><bdi dir="ltr">{hours}</bdi></span>
              </div>
            ) : null}
            {serial ? (
              <div className="p2-cert-meta-item">
                <span className="p2-il">{fields.certificateSerial}</span>
                <span className="p2-iv"><bdi dir="ltr">{serial}</bdi></span>
              </div>
            ) : null}
          </div>
        ) : null}
        <StampFooter docLang={docLang} signerRight={values.signerRight} stamp={stamp} strings={strings} />
      </div>
    );
  }

  const summary = suppliedSummary ?? computeTemplateSummary(template, values);
  const summaryInvalid = Boolean(summary.invalidField);
  const currency = summary.currency;
  const companyName = values.companyName?.trim() ?? '';
  const taxId = values.taxId?.trim() ?? '';
  const docNo = values.docNo?.trim() ?? '';
  const dateStr = values.date?.trim() ?? '';
  const hijriStr = isAr ? formatHijriPreview(dateStr || values.endDate, hijriConverter) : '';
  const showHeader = Boolean(companyName || taxId || docNo || dateStr || hijriStr);

  // Build title strictly in the document's own language (AF-04 zero cross-language leakage!)
  const docTitleMap: Record<typeof template.id, { primary: string; secondary?: string }> = {
    'eosb-settlement': { primary: 'مخالصة نهاية خدمة', secondary: 'FINAL SETTLEMENT VOUCHER' },
    'salary-payslip': { primary: 'كشف راتب شهري', secondary: 'SALARY PAYSLIP' },
    'receipt-voucher': { primary: 'سند قبض', secondary: 'CASH RECEIPT VOUCHER' },
    quotation: { primary: 'عرض سعر', secondary: 'PRICE QUOTATION' },
    'en-invoice': { primary: 'INVOICE' },
    'en-receipt': { primary: 'RECEIPT' },
    'en-quotation': { primary: 'QUOTATION' },
    'en-payslip': { primary: 'PAYSLIP' },
    'zh-quotation': { primary: '报价单' },
    'zh-receipt': { primary: '收款收据' },
    'zh-payslip': { primary: '工资单' },
    'zh-certificate': { primary: values.certificateType === 'departure' ? '离职证明' : '在职证明' },
  };
  const heading = docTitleMap[template.id];

  // Chinese formal prose certificate (no money total card, blank optional fields omitted!)
  if (template.id === 'zh-certificate') {
    const emp = values.employeeName?.trim() || '—';
    const pos = values.position?.trim() || '—';
    const dept = values.department?.trim() ?? '';
    const empId = values.employeeId?.trim() ?? '';
    const start = values.startDate?.trim() ?? '';
    const end = values.endDate?.trim() ?? '';
    const addr = values.address?.trim() ?? '';
    const isDeparture = values.certificateType === 'departure';
    const idClause = empId ? `（员工编号：${empId}）` : '';
    const deptClause = dept ? `在${dept}` : '';
    const startClause = start ? `自 ${start} 起` : '';
    const bodySentence = isDeparture
      ? `兹证明 ${emp}${idClause}${startClause}入职${companyName || '本单位'}，${deptClause}担任${pos}职务${end ? `，已于 ${end} 正式办理离职交接手续` : '，现已办结离职交接手续'}。`
      : `兹证明 ${emp}${idClause}${startClause}在本单位${companyName ? `（${companyName}）` : ''}${deptClause}担任${pos}职务，目前在职。`;
    return (
      <div className="p2-doc p2-doc-zh" dir="ltr" lang="zh-CN" data-testid="p2-a4-preview">
        {showHeader ? (
          <div className="p2-dh">
            <div className="p2-dh-org">
              {companyName ? <b>{companyName}</b> : null}
              {addr ? <small>{addr}</small> : null}
            </div>
            {(docNo || dateStr) ? (
              <div className="p2-dh-meta">
                {docNo ? <div>编号：<bdi dir="ltr">{docNo}</bdi></div> : null}
                {dateStr ? <div>日期：<bdi dir="ltr">{dateStr}</bdi></div> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="p2-dtitle"><b>{heading.primary}</b></div>
        <p className="p2-dprose">{bodySentence}</p>
        <p className="p2-dprose">特此证明。</p>

        <StampFooter
          docLang="zh"
          signerRight={values.signerRight}
          stamp={stamp}
          strings={strings}
          certificateDate={dateStr}
          certificateMode
        />
      </div>
    );
  }

  // Build info grid cells — ONLY non-empty optional fields + required fields! (AF-08)
  const infoCells: { label: string; value: string; ltr?: boolean }[] = [];
  const pushOpt = (label: string, val: string | undefined, ltr = false) => {
    const clean = val?.trim();
    if (clean) infoCells.push({ label, value: clean, ltr });
  };
  const pushReq = (label: string, val: string | undefined, ltr = false) => {
    const clean = val?.trim();
    infoCells.push({ label, value: clean || '—', ltr });
  };

  if (template.id === 'eosb-settlement') {
    pushReq('اسم الموظف / Employee', values.employeeName);
    pushOpt('الرقم الوظيفي / ID', values.employeeId, true);
    pushOpt('رقم الإقامة / Iqama', values.iqama, true);
    pushOpt('القسم / Department', values.department);
    pushOpt('المسمى الوظيفي / Role', values.position);
    pushOpt('بداية الخدمة / Start', values.startDate, true);
    pushOpt('نهاية الخدمة / End', values.endDate, true);
    pushOpt(
      'السبب / Reason',
      values.settlementReason === 'resignation' ? 'استقالة — المادة 85' : 'انتهاء عقد / إنهاء — المادة 84',
    );
  } else if (template.id === 'salary-payslip') {
    pushReq('اسم الموظف / Employee', values.employeeName);
    pushOpt('الرقم الوظيفي / ID', values.employeeId, true);
    pushOpt('القسم / Department', values.department);
    pushOpt('المسمى الوظيفي / Role', values.position);
  } else if (template.id === 'receipt-voucher') {
    pushReq('استلمنا من / Received from', values.payer);
    pushOpt('طريقة الدفع / Method', values.paymentMethod);
    pushOpt('البيان / Purpose', values.description);
  } else if (template.id === 'quotation') {
    pushOpt('العميل / Customer', values.clientOrEmployee);
    pushOpt('صالح حتى / Valid until', values.validUntil, true);
  } else if (template.id === 'en-invoice' || template.id === 'en-quotation') {
    pushOpt('Customer', values.clientOrEmployee);
    pushOpt('Address', values.address);
    pushOpt(template.id === 'en-invoice' ? 'Due date' : 'Valid until', values.dueDate, true);
    pushOpt('Payment terms', values.paymentTerms);
  } else if (template.id === 'en-receipt') {
    pushReq('Payer', values.payer);
    pushOpt('Payment method', values.paymentMethod);
    pushOpt('Description', values.description);
    pushOpt('Address', values.address);
  } else if (template.id === 'en-payslip') {
    pushReq('Employee', values.employeeName);
    pushOpt('Pay period', values.payPeriod);
    pushOpt('Employee ID', values.employeeId, true);
    pushOpt('Department', values.department);
    pushOpt('Position', values.position);
  } else if (template.id === 'zh-quotation') {
    pushOpt('客户名称', values.clientOrEmployee);
    pushOpt('联系地址', values.address);
    pushOpt('有效期至', values.dueDate, true);
    pushOpt('付款条件', values.paymentTerms);
  } else if (template.id === 'zh-receipt') {
    pushReq('付款人', values.payer);
    pushOpt('付款方式', values.paymentMethod);
    pushOpt('款项说明', values.description);
    pushOpt('联系地址', values.address);
  } else if (template.id === 'zh-payslip') {
    pushReq('员工姓名', values.employeeName);
    pushOpt('发薪月份', values.payPeriod);
    pushOpt('员工编号', values.employeeId, true);
    pushOpt('部门', values.department);
    pushOpt('职位', values.position);
  }

  // Build line rows — zero optional rows are completely hidden! (AF-08)
  const rows: { label: string; amount: string; negative?: boolean }[] = [];
  if (template.id === 'eosb-settlement') {
    const gross = summary.eosb?.gross ?? summary.total;
    const wageVal = parseDecimal(values.monthlyWage);
    rows.push({
      label: 'الأجر الشهري المحتسب / Monthly wage',
      amount: !summary.eosb?.invalidWage && wageVal > 0 ? fmtCurrencyAmount(wageVal, 'SAR', 'ar') : '—',
    });
    rows.push({
      label: `مكافأة نهاية الخدمة (${summary.eosb?.completedYears ?? 0} سنة)`,
      amount: !summary.eosb?.invalidWage && !summary.eosb?.invalidDates ? fmtCurrencyAmount(gross, 'SAR', 'ar') : '—',
    });
    const ded = summary.eosb?.deductions ?? 0;
    if (ded > 0) rows.push({ label: 'خصومات أخرى / Deductions', amount: `−${fmtCurrencyAmount(ded, 'SAR', 'ar')}`, negative: true });
  } else if (template.id === 'salary-payslip') {
    const basic = parseDecimal(values.baseSalary);
    rows.push({ label: 'الراتب الأساسي / Basic pay', amount: basic > 0 ? fmtCurrencyAmount(basic, 'SAR', 'ar') : '—' });
    const housing = parseDecimal(values.housing);
    if (housing > 0) rows.push({ label: 'بدل السكن / Housing', amount: fmtCurrencyAmount(housing, 'SAR', 'ar') });
    const transport = parseDecimal(values.transport);
    if (transport > 0) rows.push({ label: 'بدل النقل / Transport', amount: fmtCurrencyAmount(transport, 'SAR', 'ar') });
    const gosi = summary.estimatedGosi ?? (values.payrollNationality ? 0 : parseDecimal(values.gosi));
    if (gosi > 0) rows.push({ label: 'خصم التأمينات / GOSI', amount: `−${fmtCurrencyAmount(gosi, 'SAR', 'ar')}`, negative: true });
    const ded = parseDecimal(values.deductions);
    if (ded > 0) rows.push({ label: 'خصومات أخرى / Deductions', amount: `−${fmtCurrencyAmount(ded, 'SAR', 'ar')}`, negative: true });
  } else if (template.id === 'en-payslip' || template.id === 'zh-payslip') {
    const basic = parseDecimal(values.baseSalary);
    rows.push({
      label: isZh ? '基本工资' : 'Base salary',
      amount: basic > 0 ? fmtCurrencyAmount(basic, currency, docLang) : '—',
    });
    const allow = parseDecimal(values.allowance);
    if (allow > 0) rows.push({ label: isZh ? '津贴补贴' : 'Allowance', amount: fmtCurrencyAmount(allow, currency, docLang) });
    const ded = parseDecimal(values.deductions);
    if (ded > 0) rows.push({ label: isZh ? '各项扣款' : 'Deductions', amount: `−${fmtCurrencyAmount(ded, currency, docLang)}`, negative: true });
  } else if (template.id === 'receipt-voucher' || template.id === 'en-receipt' || template.id === 'zh-receipt') {
    const amt = parseDecimal(values.amount);
    rows.push({
      label: values.description?.trim() || (isAr ? 'المبلغ المستلم' : isZh ? '收款金额' : 'Payment received'),
      amount: amt > 0 ? fmtCurrencyAmount(amt, currency, docLang) : '—',
    });
  } else {
    // items-based (quotation / en-invoice / en-quotation / zh-quotation)
    const desc = values.itemDescription?.trim() || '—';
    const rawQty = values.quantity?.trim() ?? '';
    const qtySuffix = rawQty && rawQty !== '1' ? ` × ${rawQty}` : '';
    rows.push({
      label: `${desc}${qtySuffix}`,
      amount: !summaryInvalid ? fmtCurrencyAmount(summary.subtotal, currency, docLang) : '—',
    });
    const rate = parseDecimal(values.taxRatePct);
    if (!summaryInvalid && rate > 0 && summary.taxAmount > 0) {
      rows.push({
        label: isAr ? `ضريبة القيمة المضافة (${rate}%)` : isZh ? `税额（${rate}%）` : `Tax (${rate}%)`,
        amount: fmtCurrencyAmount(summary.taxAmount, currency, docLang),
      });
    }
  }

  const totalLabel = isAr
    ? (template.id === 'salary-payslip' ? 'صافي الراتب' : 'الإجمالي')
    : isZh
      ? (template.id === 'zh-payslip' ? '实发净额' : template.id === 'zh-receipt' ? '实收金额' : '价税合计')
      : (template.id === 'en-payslip' ? 'Net pay' : template.id === 'en-receipt' ? 'Amount received' : 'Total');

  const words = summaryInvalid
    ? ''
    : summary.amountInWords
      ?? (isAr
        ? previewArabicTafqeet(summary.total)
        : isZh
          ? previewChineseRmb(summary.total)
          : previewEnglishWords(summary.total, currency));

  const notes = values.notes?.trim() ?? '';

  return (
    <div
      className={`p2-doc p2-doc-${docLang}`}
      dir={isAr ? 'rtl' : 'ltr'}
      lang={isZh ? 'zh-CN' : docLang}
      data-testid="p2-a4-preview"
    >
      {showHeader ? (
        <div className="p2-dh">
          <div className="p2-dh-org">
            {companyName ? <b>{companyName}</b> : null}
            {taxId ? <small><bdi dir="ltr">{taxId}</bdi></small> : null}
          </div>
          {(docNo || dateStr || hijriStr) ? (
            <div className="p2-dh-meta">
              {docNo ? <div>{isAr ? 'رقم: ' : isZh ? '编号：' : 'No. '}<bdi dir="ltr">{docNo}</bdi></div> : null}
              {dateStr ? <div><bdi dir="ltr">{dateStr}</bdi></div> : null}
              {hijriStr ? <div className="p2-dh-hijri">{hijriStr}</div> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="p2-dtitle">
        <b>{heading.primary}</b>
        {heading.secondary ? <small dir="ltr">{heading.secondary}</small> : null}
      </div>

      {infoCells.length > 0 ? (
        <div className="p2-dinfo">
          {infoCells.map((cell, idx) => (
            <div className="p2-dinfo-cell" key={`${cell.label}-${idx}`}>
              <span className="p2-il">{cell.label}</span>
              <span className="p2-iv">{cell.ltr ? <bdi dir="ltr">{cell.value}</bdi> : cell.value}</span>
            </div>
          ))}
        </div>
      ) : null}

      <table className="p2-dtbl">
        <thead>
          <tr>
            <th>{isAr ? 'البند / البيان' : isZh ? '项目说明' : 'Description'}</th>
            <th className="p2-num-col">{isAr ? 'المبلغ' : isZh ? '金额' : 'Amount'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={r.negative ? 'p2-row-neg' : undefined}>
              <td>{r.label}</td>
              <td className="p2-num-col"><bdi dir="ltr">{r.amount}</bdi></td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>{totalLabel}</td>
            <td className="p2-num-col"><bdi dir="ltr">{summaryInvalid ? '—' : fmtCurrencyAmount(summary.total, currency, docLang)}</bdi></td>
          </tr>
        </tfoot>
      </table>

      {words ? (
        <div className="p2-dwords" data-testid="p2-a4-words">
          <span>{isAr ? 'المبلغ كتابةً:' : isZh ? '人民币大写：' : 'Amount in words:'}</span>{' '}
          <strong>{words}</strong>
        </div>
      ) : null}

      {notes ? <p className="p2-dnote">{notes}</p> : null}

      {template.id === 'eosb-settlement' ? (
        <p className="p2-dlegal">
          تقدير وفق المادتين 84 و85 من نظام العمل السعودي. يُرجى التحقق الرسمي عبر HRSD / قوى.
        </p>
      ) : null}

      <StampFooter
        docLang={docLang}
        signerLeft={values.signerLeft}
        signerRight={values.signerRight}
        stamp={stamp}
        strings={strings}
      />
    </div>
  );
}

function StampFooter({
  docLang,
  signerLeft,
  signerRight,
  stamp,
  strings,
  certificateDate,
  certificateMode = false,
}: {
  docLang: 'ar' | 'en' | 'zh';
  signerLeft?: string;
  signerRight?: string;
  stamp: PreviewStampConfig;
  strings: SimpleUiStrings;
  certificateDate?: string;
  certificateMode?: boolean;
}) {
  const left = signerLeft?.trim() ?? '';
  const right = signerRight?.trim() ?? '';
  const showBlankSlot = stamp.mode === 'blank-slot';
  const showImage = stamp.mode === 'image' && Boolean(stamp.processed);
  const stampWidthCqi = `${((stamp.diameterMm / 210) * 100).toFixed(2)}cqi`;

  if (certificateMode) {
    if (!right && !showBlankSlot && !showImage && !certificateDate) return null;
    return (
      <div className="p2-dsign p2-dsign-cert" data-stamp-state={showImage ? 'image' : showBlankSlot ? 'blank' : 'hidden'}>
        <div className="p2-sg p2-sg-end">
          {showBlankSlot ? (
            <div className="p2-dslot" style={{ inlineSize: stampWidthCqi }} data-testid="p2-a4-stamp-slot">
              <span>{strings.stampSlotLabelZh}</span>
            </div>
          ) : null}
          {showImage && stamp.processed ? (
            <img
              src={stamp.processed.previewDataUrl}
              alt=""
              className={stamp.multiply ? 'p2-dstamp-img p2-mul' : 'p2-dstamp-img'}
              style={{ inlineSize: stampWidthCqi }}
              data-testid="p2-a4-stamp-img"
            />
          ) : null}
          {right ? <div className="p2-sg-name">{right}</div> : null}
          {certificateDate ? <div className="p2-sg-date"><bdi dir="ltr">{certificateDate}</bdi></div> : null}
        </div>
      </div>
    );
  }

  const blocks: ('left' | 'slot' | 'right')[] = [];
  if (left) blocks.push('left');
  if (showBlankSlot) blocks.push('slot');
  if (right || showImage) blocks.push('right');

  if (blocks.length === 0) return null;

  const singleOnly = blocks.length === 1;
  const slotLabel = docLang === 'ar'
    ? strings.stampSlotLabelAr
    : docLang === 'zh'
      ? strings.stampSlotLabelZh
      : strings.stampSlotLabelEn;

  return (
    <div
      className={singleOnly ? 'p2-dsign p2-dsign-single' : 'p2-dsign'}
      data-stamp-state={showImage ? 'image' : showBlankSlot ? 'blank' : 'hidden'}
    >
      {left ? (
        <div className="p2-sg">
          <div className="p2-sg-line" />
          <div className="p2-sg-name">{left}</div>
        </div>
      ) : null}
      {showBlankSlot ? (
        <div className="p2-dslot" style={{ inlineSize: stampWidthCqi }} data-testid="p2-a4-stamp-slot">
          <span>{slotLabel}</span>
          {docLang === 'ar' ? <small>{strings.stampSlotSubAr}</small> : null}
        </div>
      ) : null}
      {(right || showImage) ? (
        <div className="p2-sg">
          {showImage && stamp.processed ? (
            <img
              src={stamp.processed.previewDataUrl}
              alt=""
              className={stamp.multiply ? 'p2-dstamp-img p2-mul' : 'p2-dstamp-img'}
              style={{ inlineSize: stampWidthCqi }}
              data-testid="p2-a4-stamp-img"
            />
          ) : null}
          <div className="p2-sg-line" />
          {right ? <div className="p2-sg-name">{right}</div> : null}
        </div>
      ) : null}
    </div>
  );
}

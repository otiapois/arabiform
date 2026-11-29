export type CommercialPrice = Readonly<{ currency: string; minorUnits: number }>;

export type ProBillingTerms = Readonly<{
  billingPrice: CommercialPrice;
  billingIntervalMonths: number;
}>;

export type CommercialOfferId = 'one-time-batch-pack' | 'free' | 'pro' | 'custom-template';

export type CommercialConfig = Readonly<{
  proCheckoutUrl: string | null;
  customTemplateContactUrl: string | null;
  contactEmail: string | null;
  offers: readonly [
    Readonly<{
      id: 'one-time-batch-pack';
      name: string;
      terms: Readonly<{ price: CommercialPrice; includedPdfExports: number; checkoutUrl: string | null }> | null;
    }>,
    Readonly<{ id: 'free'; name: string; processing: 'browser-local' }>,
    Readonly<{ id: 'pro'; name: string; terms: ProBillingTerms | null }>,
    Readonly<{ id: 'custom-template'; name: string }>,
  ];
}>;

export const commercialConfig: CommercialConfig = {
  proCheckoutUrl: null,
  customTemplateContactUrl: null,
  contactEmail: null,
  offers: [
    { id: 'one-time-batch-pack', name: 'One-Time Batch Pack', terms: null },
    { id: 'free', name: 'Free', processing: 'browser-local' },
    { id: 'pro', name: 'Pro', terms: null },
    { id: 'custom-template', name: 'Custom Bilingual Arabic PDF Template Service' },
  ],
};

// The equivalent can contain fractional minor units. Display it alongside the actual billing price and interval.
export function getProMonthlyEquivalent(terms: ProBillingTerms | null): CommercialPrice | null {
  if (!terms) return null;
  const { billingPrice, billingIntervalMonths } = terms;
  if (!Number.isSafeInteger(billingPrice.minorUnits) || billingPrice.minorUnits <= 0
    || !Number.isSafeInteger(billingIntervalMonths) || billingIntervalMonths < 1) {
    throw new RangeError('invalid-pro-billing-terms');
  }
  return { currency: billingPrice.currency, minorUnits: billingPrice.minorUnits / billingIntervalMonths };
}

export function formatCommercialPrice(price: CommercialPrice): string {
  const major = (price.minorUnits / 100).toFixed(2).replace(/\.00$/, '');
  return price.currency === 'USD' ? `$${major}` : `${major} ${price.currency}`;
}

export function formatProBillingDisclosure(terms: ProBillingTerms | null, locale: 'en' | 'ar'): string {
  if (!terms) {
    return locale === 'ar'
      ? 'اشتراك Pro الاختياري غير مفعّل في هذا الإصدار؛ ابدأ بالعمل المحلي المجاني أو اطلب باقة الدفعات لمرة واحدة دون تجديد تلقائي.'
      : 'Optional recurring Pro billing is not active in this build; lead with the Free browser workbench or One-Time Batch Pack with zero auto-renewal.';
  }
  const monthly = getProMonthlyEquivalent(terms)!;
  const perMonth = formatCommercialPrice(monthly);
  const billed = formatCommercialPrice(terms.billingPrice);
  if (terms.billingIntervalMonths === 12) {
    return locale === 'ar'
      ? `خيار Pro اختياري: يعادل ${perMonth}/شهريًا (يُفوتر سنويًا بمبلغ ${billed} كل 12 شهرًا).`
      : `Optional Pro plan: ${perMonth}/mo equivalent (billed annually at ${billed} per 12 months).`;
  }
  if (terms.billingIntervalMonths === 1) {
    return locale === 'ar'
      ? `خيار Pro اختياري: ${billed} شهريًا بدون التزام سنوي.`
      : `Optional Pro plan: ${billed}/mo billed monthly.`;
  }
  return locale === 'ar'
    ? `خيار Pro اختياري: يعادل ${perMonth}/شهريًا (${billed} كل ${terms.billingIntervalMonths} أشهر).`
    : `Optional Pro plan: ${perMonth}/mo equivalent (billed at ${billed} every ${terms.billingIntervalMonths} months).`;
}

export type CommercialPrice = Readonly<{ currency: string; minorUnits: number }>;

export type ProBillingTerms = Readonly<{
  billingPrice: CommercialPrice;
  billingIntervalMonths: number;
}>;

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

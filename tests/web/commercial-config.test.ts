import { describe, expect, it } from 'vitest';
import { commercialConfig, formatCommercialPrice, formatProBillingDisclosure, getProMonthlyEquivalent } from '../../src/web/commercial-config';

describe('commercial configuration', () => {
  it('prioritizes the one-time offer and leaves owner-controlled destinations and terms unset', () => {
    expect(commercialConfig.offers.map(({ id }) => id)).toEqual(['one-time-batch-pack', 'free', 'pro', 'custom-template']);
    expect(commercialConfig.offers[0].terms).toBeNull();
    expect(commercialConfig.offers[1].processing).toBe('browser-local');
    expect(commercialConfig.offers[3].name).toBe('Custom Bilingual Arabic PDF Template Service');
    expect(commercialConfig.proCheckoutUrl).toBeNull();
    expect(commercialConfig.customTemplateContactUrl).toBeNull();
    expect(commercialConfig.contactEmail).toBeNull();
    expect(getProMonthlyEquivalent(commercialConfig.offers[2].terms)).toBeNull();
    expect(formatProBillingDisclosure(null, 'en')).toContain('One-Time Batch Pack');
    expect(formatProBillingDisclosure(null, 'ar')).toContain('لمرة واحدة');
  });

  it('computes the monthly equivalent from configured terms while preserving the billed amount', () => {
    const billingPrice = { currency: 'AED', minorUnits: 12500 };
    expect(getProMonthlyEquivalent({ billingPrice, billingIntervalMonths: 12 })).toEqual({
      currency: 'AED', minorUnits: 12500 / 12,
    });
    expect(getProMonthlyEquivalent({ billingPrice, billingIntervalMonths: 1 })).toEqual(billingPrice);
    expect(formatCommercialPrice({ currency: 'USD', minorUnits: 2900 })).toBe('$29');
    expect(formatProBillingDisclosure({ billingPrice: { currency: 'USD', minorUnits: 12000 }, billingIntervalMonths: 12 }, 'en'))
      .toContain('$10/mo equivalent (billed annually at $120 per 12 months)');
    expect(() => getProMonthlyEquivalent({ billingPrice, billingIntervalMonths: 0 })).toThrow(RangeError);
  });
});

import { describe, expect, it } from 'vitest';
import { commercialConfig, getProMonthlyEquivalent } from '../../src/web/commercial-config';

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
  });

  it('computes the monthly equivalent from configured terms while preserving the billed amount', () => {
    const billingPrice = { currency: 'AED', minorUnits: 12500 };
    expect(getProMonthlyEquivalent({ billingPrice, billingIntervalMonths: 12 })).toEqual({
      currency: 'AED', minorUnits: 12500 / 12,
    });
    expect(getProMonthlyEquivalent({ billingPrice, billingIntervalMonths: 1 })).toEqual(billingPrice);
    expect(() => getProMonthlyEquivalent({ billingPrice, billingIntervalMonths: 0 })).toThrow(RangeError);
  });
});

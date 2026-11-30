import Papa from 'papaparse';

export const NITAQAT_FULL_WEIGHT_BPS = 10_000;
export const NITAQAT_DEFAULT_TARGET_BPS = 3_000;
export const SAUDI_NITAQAT_DISCLAIMER = {
  en: 'Independent estimate. Check official classification with HRSD or Qiwa.',
  ar: 'تقدير مستقل. تحقّق من التصنيف الرسمي لدى الوزارة أو عبر منصة قوى.',
} as const;

export type SaudiNitaqatInput = {
  saudiCount: number;
  nonSaudiCount: number;
  weightedSaudiCount?: number;
  weightedNonSaudiCount?: number;
  saudiWeightBps?: number;
  nonSaudiWeightBps?: number;
  targetBps?: number;
};

export type SaudiNitaqatErrorCode = 'invalid-count' | 'invalid-weight' | 'invalid-target' | 'zero-weighted-workforce';

export class SaudiNitaqatError extends Error {
  constructor(readonly code: SaudiNitaqatErrorCode) {
    super(code);
  }
}

export type SaudiNitaqatResult = {
  saudiUnits: bigint;
  nonSaudiUnits: bigint;
  totalUnits: bigint;
  ratioBasisPoints: number;
  percentage: string;
  targetBasisPoints: number;
  planningBand: 'below-target' | 'meets-target';
};

const basis = BigInt(NITAQAT_FULL_WEIGHT_BPS);
const validCount = (value: number) => Number.isSafeInteger(value) && value >= 0;
const validBasisPoints = (value: number) => validCount(value) && value <= NITAQAT_FULL_WEIGHT_BPS;

export function formatNitaqatPercentage(basisPoints: number): string {
  return `${Math.floor(basisPoints / 100)}.${String(basisPoints % 100).padStart(2, '0')}`;
}

function formatWeightedWorkers(units: bigint) {
  return `${units / basis}.${String(units % basis).padStart(4, '0')}`;
}

/** Weighted headcounts are additional to the full-weight headcounts. Weights are user inputs. */
export function calculateSaudiNitaqat({ saudiCount, nonSaudiCount, weightedSaudiCount = 0, weightedNonSaudiCount = 0,
  saudiWeightBps = NITAQAT_FULL_WEIGHT_BPS, nonSaudiWeightBps = NITAQAT_FULL_WEIGHT_BPS,
  targetBps = NITAQAT_DEFAULT_TARGET_BPS }: SaudiNitaqatInput): SaudiNitaqatResult {
  if (![saudiCount, nonSaudiCount, weightedSaudiCount, weightedNonSaudiCount].every(validCount)) throw new SaudiNitaqatError('invalid-count');
  if (![saudiWeightBps, nonSaudiWeightBps].every(validBasisPoints)) throw new SaudiNitaqatError('invalid-weight');
  if (!validBasisPoints(targetBps)) throw new SaudiNitaqatError('invalid-target');

  const saudiUnits = BigInt(saudiCount) * basis + BigInt(weightedSaudiCount) * BigInt(saudiWeightBps);
  const nonSaudiUnits = BigInt(nonSaudiCount) * basis + BigInt(weightedNonSaudiCount) * BigInt(nonSaudiWeightBps);
  const totalUnits = saudiUnits + nonSaudiUnits;
  if (totalUnits === 0n) throw new SaudiNitaqatError('zero-weighted-workforce');

  const scaledSaudiUnits = saudiUnits * basis;
  const ratioBasisPoints = Number((scaledSaudiUnits * 2n + totalUnits) / (2n * totalUnits));
  return {
    saudiUnits, nonSaudiUnits, totalUnits, ratioBasisPoints, percentage: formatNitaqatPercentage(ratioBasisPoints),
    targetBasisPoints: targetBps, planningBand: scaledSaudiUnits < BigInt(targetBps) * totalUnits ? 'below-target' : 'meets-target',
  };
}

export const NITAQAT_SUMMARY_ID = 'saudi-nitaqat-summary';
export const NITAQAT_SUMMARY_CSV_FILENAME = `${NITAQAT_SUMMARY_ID}.csv`;
export const NITAQAT_SUMMARY_HEADERS = ['SaudiCount', 'NonSaudiCount', 'WeightedSaudiCount', 'WeightedNonSaudiCount',
  'SaudiWeight', 'NonSaudiWeight', 'SaudiWeightedWorkers', 'NonSaudiWeightedWorkers', 'SaudizationPercentage',
  'PlanningTarget', 'PlanningBand', 'DisclaimerEN', 'DisclaimerAR'] as const;

export function createNitaqatSummaryHandoff(input: SaudiNitaqatInput, result: SaudiNitaqatResult) {
  const row: Record<typeof NITAQAT_SUMMARY_HEADERS[number], string> = {
    SaudiCount: String(input.saudiCount), NonSaudiCount: String(input.nonSaudiCount),
    WeightedSaudiCount: String(input.weightedSaudiCount ?? 0), WeightedNonSaudiCount: String(input.weightedNonSaudiCount ?? 0),
    SaudiWeight: `${formatNitaqatPercentage(input.saudiWeightBps ?? NITAQAT_FULL_WEIGHT_BPS)}%`,
    NonSaudiWeight: `${formatNitaqatPercentage(input.nonSaudiWeightBps ?? NITAQAT_FULL_WEIGHT_BPS)}%`,
    SaudiWeightedWorkers: formatWeightedWorkers(result.saudiUnits), NonSaudiWeightedWorkers: formatWeightedWorkers(result.nonSaudiUnits),
    SaudizationPercentage: `${result.percentage}%`, PlanningTarget: `${formatNitaqatPercentage(result.targetBasisPoints)}%`,
    PlanningBand: result.planningBand === 'meets-target' ? 'Meets planning target / يبلغ هدف التخطيط' : 'Below planning target / دون هدف التخطيط',
    DisclaimerEN: SAUDI_NITAQAT_DISCLAIMER.en, DisclaimerAR: SAUDI_NITAQAT_DISCLAIMER.ar,
  };
  return { headers: NITAQAT_SUMMARY_HEADERS, row, csv: '\uFEFF' + Papa.unparse([row], { columns: [...NITAQAT_SUMMARY_HEADERS] }) + '\r\n',
    csvFilename: NITAQAT_SUMMARY_CSV_FILENAME };
}

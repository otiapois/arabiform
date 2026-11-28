export type ColorMode = 'color' | 'monochrome-print';

export const PRINT_GRAY = {
  text: 0,
  paper: 1,
  seal: 0,
  watermark: 0.25,
  coverRule: 0.35,
  trimMarks: 0.35,
  centerCutGuides: 0.55,
} as const;

export function isColorMode(value: unknown): value is ColorMode {
  return value === 'color' || value === 'monochrome-print';
}

// WCAG 2.2 relative luminance and contrast ratio, using nominal sRGB values.
// https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
export function relativeLuminance(red: number, green: number, blue: number): number {
  const linear = (component: number) => component <= 0.04045
    ? component / 12.92 : ((component + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

export function grayContrastAgainstPaper(gray: number, opacity = 1): number {
  const composite = PRINT_GRAY.paper + opacity * (gray - PRINT_GRAY.paper);
  return 1.05 / (relativeLuminance(composite, composite, composite) + 0.05);
}

type ContrastRatios = { text: number } & Partial<Record<
  'qr' | 'seal' | 'watermark' | 'coverRule' | 'trimMarks' | 'centerCutGuides', number
>>;

export interface MonochromeProof {
  monochromeProof: true;
  colorSpace: 'DeviceGray';
  contrastRatios: ContrastRatios;
}

export function createMonochromeProof(
  colorMode?: ColorMode,
  { qr, seal, watermark, coverRule, trimMarks, centerCutGuides }: {
    qr?: boolean; seal?: boolean; watermark?: number; coverRule?: boolean; trimMarks?: boolean; centerCutGuides?: boolean;
  } = {},
): MonochromeProof | undefined {
  if (colorMode !== 'monochrome-print') return undefined;
  const text = grayContrastAgainstPaper(PRINT_GRAY.text);
  return {
    monochromeProof: true,
    colorSpace: 'DeviceGray',
    contrastRatios: {
      text,
      ...(qr && { qr: text }),
      ...(seal && { seal: grayContrastAgainstPaper(PRINT_GRAY.seal) }),
      ...(watermark !== undefined && { watermark: grayContrastAgainstPaper(PRINT_GRAY.watermark, watermark) }),
      ...(coverRule && { coverRule: grayContrastAgainstPaper(PRINT_GRAY.coverRule) }),
      ...(trimMarks && { trimMarks: grayContrastAgainstPaper(PRINT_GRAY.trimMarks) }),
      ...(centerCutGuides && { centerCutGuides: grayContrastAgainstPaper(PRINT_GRAY.centerCutGuides) }),
    },
  };
}

export interface WhiteBackgroundOptions {
  /** Absorption below this value is treated as paper. */
  threshold?: number;
  /** Width of the smooth transition from paper to fully opaque ink. */
  softness?: number;
}

function estimatePaper(rgba: Uint8ClampedArray, width: number, height: number): readonly [number, number, number] {
  const side = Math.min(8, Math.ceil(Math.min(width, height) / 4));
  const pixels: [number, number, number, number][] = [];
  for (const y of new Set([0, height - side])) {
    for (const x of new Set([0, width - side])) {
      for (let row = y; row < y + side; row++) {
        for (let col = x; col < x + side; col++) {
          const index = (row * width + col) * 4;
          const [r, g, b, a] = rgba.subarray(index, index + 4);
          const dark = Math.min(r!, g!, b!);
          // Pale tinted paper stays bright in all three channels. Shadowed samples
          // need lower chroma so saturated corner ink cannot set the white point.
          const paperCandidate = dark >= 200 || (dark >= 168 && Math.max(r!, g!, b!) - dark <= 38);
          if (a! >= 250 && paperCandidate) {
            pixels.push([r!, g!, b!, r! + g! + b!]);
          }
        }
      }
    }
  }
  pixels.sort((left, right) => left[3] - right[3]);
  const paper = pixels[Math.floor((pixels.length - 1) * 0.8)];
  return paper ? [paper[0], paper[1], paper[2]] : [255, 255, 255];
}

/** Returns straight-alpha RGBA without mutating the input or needing a canvas. */
export function removeWhiteBackgroundRgba(rgba: Uint8ClampedArray, width: number, height: number,
  { threshold = 0.08, softness = 0.28 }: WhiteBackgroundOptions = {}): Uint8ClampedArray {
  if (!(rgba instanceof Uint8ClampedArray) || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || width * height * 4 !== rgba.length) throw new Error('stamp-invalid-rgba');
  if (!Number.isFinite(threshold) || !Number.isFinite(softness) || threshold < 0 || softness <= 0 || threshold + softness > 1) {
    throw new Error('stamp-invalid-threshold');
  }
  const [paperR, paperG, paperB] = estimatePaper(rgba, width, height);
  const clean = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    const inputAlpha = rgba[i + 3]!;
    if (!inputAlpha) continue;
    const r = Math.min(1, rgba[i]! / paperR);
    const g = Math.min(1, rgba[i + 1]! / paperG);
    const b = Math.min(1, rgba[i + 2]! / paperB);
    const ink = 1 - Math.min(r, g, b);
    const t = Math.max(0, Math.min(1, (ink - threshold) / softness));
    const coverage = t * t * (3 - 2 * t);
    clean[i + 3] = coverage * inputAlpha;
    if (!clean[i + 3]) continue;
    // Undo the paper matte using its coverage only. Source alpha is independent.
    const scale = 255 / coverage;
    const matte = 1 - coverage;
    clean[i] = (r - matte) * scale;
    clean[i + 1] = (g - matte) * scale;
    clean[i + 2] = (b - matte) * scale;
  }
  return clean;
}

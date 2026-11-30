import { decodeBase64 } from './bundled-assets';

let cjkFont: Promise<Uint8Array> | undefined;

export async function loadCjkFont(): Promise<Uint8Array> {
  cjkFont ??= import('virtual:arabiform/fonts-cjk').then(({ cjk }) => decodeBase64(cjk));
  return cjkFont;
}

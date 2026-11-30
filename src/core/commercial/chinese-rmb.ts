import { parseCommercialCents } from './decimal';

const digits = '零壹贰叁肆伍陆柒捌玖';
const places = ['', '拾', '佰', '仟'];
const scales = ['', '万', '亿'];

function section(value: number): string {
  let text = '';
  let gap = false;
  for (let place = 3; place >= 0; place--) {
    const digit = Math.floor(value / (10 ** place)) % 10;
    if (digit) {
      if (gap) text += digits[0];
      text += digits[digit]! + places[place]!;
      gap = false;
    } else if (text) gap = true;
  }
  return text;
}

export function spellChineseCents(cents: bigint): string {
  const major = cents / 100n;
  let amount = '人民币';
  if (major) {
    let text = '';
    let gap = false;
    for (let scale = 2; scale >= 0; scale--) {
      const group = Number(major / (10_000n ** BigInt(scale)) % 10_000n);
      if (!group) {
        gap ||= !!text;
        continue;
      }
      if (text && (gap || group < 1000)) text += digits[0];
      text += section(group) + scales[scale]!;
      gap = false;
    }
    amount += text + '元';
  }
  const jiao = Number(cents / 10n % 10n);
  const fen = Number(cents % 10n);
  if (!jiao && !fen) return amount + (major ? '整' : '零元整');
  if (jiao) amount += digits[jiao]! + '角';
  else if (major) amount += '零';
  if (fen) amount += digits[fen]! + '分';
  return amount;
}

/** Simplified financial uppercase through 999999999999.99. An amount ending in 角 omits 整. */
export function numberToChineseRmb(amountStr: string): string {
  return spellChineseCents(parseCommercialCents(amountStr));
}

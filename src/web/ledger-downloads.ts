import type { LedgerResult } from '../core/custody/consolidator';
import type { buildLedgerRegisters } from '../core/custody/ledger-registers';
import { loadFonts } from './bundled-assets';

export const ledgerDownloadTypes = {
  pdf: { extension: 'pdf', mime: 'application/pdf' },
  csv: { extension: 'csv', mime: 'text/csv;charset=utf-8' },
  xlsx: { extension: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  audit: { extension: 'json', mime: 'application/json;charset=utf-8' },
};

export type LedgerDownload = keyof typeof ledgerDownloadTypes;

export function prepareLedgerDownloads(result: LedgerResult) {
  let pdf: Promise<Uint8Array> | undefined;
  let registers: Promise<ReturnType<typeof buildLedgerRegisters>> | undefined;

  function index() {
    pdf ??= Promise.all([import('../core/custody/ledger-exports'), loadFonts()])
      .then(([{ buildLedgerIndex }, fonts]) => buildLedgerIndex(result, fonts))
      .catch((error: unknown) => { pdf = undefined; throw error; });
    return pdf;
  }

  function register() {
    registers ??= import('../core/custody/ledger-registers')
      .then(({ buildLedgerRegisters }) => buildLedgerRegisters(result))
      .catch((error: unknown) => { registers = undefined; throw error; });
    return registers;
  }

  return async (kind: LedgerDownload) => {
    if (kind === 'pdf') return index();
    if (kind === 'csv' || kind === 'xlsx') return (await register())[kind];
    const [pdf, { csv, xlsx }, { buildLedgerAudit }] = await Promise.all([
      index(), register(), import('../core/custody/ledger-registers'),
    ]);
    return buildLedgerAudit(result, { pdf, csv, xlsx });
  };
}

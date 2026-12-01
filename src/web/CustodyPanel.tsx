import { useState, type ReactNode } from 'react';
import { archivePathReport, type ArchivePathPlan } from '../core/archive/path-contract';
import { createCustodyManifest, CUSTODY_PREFIX_LENGTH, type CustodySources } from '../core/audit/custody';
import type { ExportScope } from '../core/worker/row-selection';
import type { CustodyOutputs } from './useBatchRenderWorker';
import { saveDownload } from './resources';

type CustodyPanelProps = {
  sources: CustodySources;
  outputs?: CustodyOutputs;
  archivePaths?: ArchivePathPlan;
  scope: ExportScope;
  disabled: boolean;
  label: ReactNode;
  arabic: boolean;
};

const en = {
  template: 'Template SHA-256',
  roster: 'Roster SHA-256',
  lookup: 'Lookup table SHA-256',
  copy: 'Copy full fingerprint',
  copied: 'Fingerprint copied.',
  copyFailed: 'Select the full fingerprint and copy it manually.',
  sources: 'Export a ZIP or merged PDF to add its PDF checksums to the manifest.',
  zip: 'Manifest includes checksums for the exported ZIP members.',
  merged: 'Manifest includes the checksum for the exported merged PDF.',
  both: 'Manifest includes checksums for the exported ZIP members and merged PDF.',
  split: 'Manifest includes checksums for the exported per-group merged PDFs.',
  qr: 'Manifest includes the printed custody QR records.',
  redacted: 'Manifest identifies these PDFs as redacted review copies.',
};

const ar: typeof en = {
  template: 'للقالب',
  roster: 'لملف السجلات',
  lookup: 'لجدول البحث',
  copy: 'انسخ البصمة الكاملة',
  copied: 'تم نسخ البصمة.',
  copyFailed: 'حدّد البصمة الكاملة وانسخها يدويًا.',
  sources: 'صدّر ملف ZIP أو ملف PDF مدمجًا لإضافة بصمات ملفات PDF إلى البيان.',
  zip: 'يشمل البيان بصمات ملفات PDF داخل ملف ZIP الذي صدّرته.',
  merged: 'يشمل البيان بصمة ملف PDF المدمج الذي صدّرته.',
  both: 'يشمل البيان بصمات ملفات PDF داخل ملف ZIP وبصمة ملف PDF المدمج.',
  split: 'يشمل البيان بصمات ملفات PDF المدمجة لكل مجموعة.',
  qr: 'يشمل البيان سجلات رموز QR للحيازة التي طُبعت.',
  redacted: 'يحدّد البيان ملفات PDF هذه على أنها نسخ محجوبة للمراجعة.',
};

const zh: typeof en = {
  template: '模板 SHA-256',
  roster: '表格 SHA-256',
  lookup: '查找表 SHA-256',
  copy: '复制完整指纹',
  copied: '指纹已复制。',
  copyFailed: '请手动选中完整指纹并复制。',
  sources: '导出 ZIP 或合并 PDF 后，即可将各份 PDF 校验和写入交付清单。',
  zip: '交付清单已包含所导出 ZIP 内各份 PDF 的校验和。',
  merged: '交付清单已包含所导出合并 PDF 的校验和。',
  both: '交付清单已包含 ZIP 内各份 PDF 及合并 PDF 的校验和。',
  split: '交付清单已包含按组导出的合并 PDF 校验和。',
  qr: '交付清单已包含打印的交付核验二维码记录。',
  redacted: '交付清单已将这些 PDF 标记为脱敏审阅副本。',
};

export default function CustodyPanel({ sources, outputs, archivePaths, scope, disabled, label, arabic }: CustodyPanelProps) {
  const isZh = !arabic && typeof document !== 'undefined' && document.documentElement.lang === 'zh-CN';
  const copy = arabic ? ar : isZh ? zh : en;
  const [copyStatus, setCopyStatus] = useState<'copied' | 'copyFailed'>();
  const fingerprints = [['template', sources.templateSha256], ['roster', sources.rosterSha256]] as const;
  const coverage = outputs?.entries ? outputs.mergedPdfSha256 ? copy.both : copy.zip
    : outputs?.mergedPdfSha256 ? copy.merged : outputs?.groups ? undefined : copy.sources;

  async function copyFingerprint(digest: string) {
    setCopyStatus(undefined);
    try {
      await navigator.clipboard.writeText(digest);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('copyFailed');
    }
  }

  return (
    <>
      <button type="button" className="button secondary" data-testid="custody-download" disabled={disabled}
        onClick={() => {
          const receipt = archivePaths && !outputs?.plannedArchivePaths
            ? { ...outputs, ...archivePathReport(archivePaths, scope.selectedRowNumbers) } : outputs;
          saveDownload(createCustodyManifest(sources, receipt, scope), 'arabiform-custody-manifest.json', 'application/json');
        }}>{label}</button>
      <p className="quiet" role="status" data-testid="custody-coverage">{coverage}{coverage && outputs?.groups && ' '}{outputs?.groups && copy.split}</p>
      {!!outputs?.qrRecords?.length && <p className="quiet" role="status">{copy.qr}</p>}
      {!!outputs?.redactedFields?.length && <p className="quiet" role="status" data-testid="custody-redacted">{copy.redacted}</p>}
      <dl className="custody-fingerprints">
        {[...fingerprints, ...(sources.lookupTableSha256 ? [['lookup', sources.lookupTableSha256] as const] : [])].map(([source, digest]) => (
          <div key={source}>
            <dt id={`custody-label-${source}`}>{arabic ? <><bdi dir="ltr">SHA-256</bdi> {copy[source]}</> : copy[source]}</dt>
            <dd>
              <details>
                <summary aria-labelledby={`custody-label-${source} custody-prefix-${source}`}>
                  <bdi dir="ltr" id={`custody-prefix-${source}`} data-testid={`custody-${source}-prefix`}>{digest.slice(0, CUSTODY_PREFIX_LENGTH)}…</bdi>
                </summary>
                <code className="custody-digest" dir="ltr" data-testid={`custody-${source}-sha256`}>{digest}</code>
                <button type="button" className="text-button" data-testid={`custody-copy-${source}`}
                  aria-labelledby={`custody-copy-label-${source} custody-label-${source}`} onClick={() => void copyFingerprint(digest)}>
                  <span id={`custody-copy-label-${source}`}>{copy.copy}</span>
                </button>
              </details>
            </dd>
          </div>
        ))}
      </dl>
      <p className="quiet" role="status">{copyStatus ? copy[copyStatus] : undefined}</p>
    </>
  );
}

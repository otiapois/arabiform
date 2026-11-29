import { useEffect, useRef, useState } from 'react';
import {
  consolidateCustodyLedgers, LEDGER_FILENAMES, MAX_LEDGER_MANIFEST_BYTES, MAX_LEDGER_MANIFESTS, MAX_LEDGER_RECORDS, MAX_LEDGER_TOTAL_BYTES,
  type LedgerIssue, type LedgerResult,
} from '../core/custody/consolidator';
import { ledgerCopy, type LedgerCopy } from './ledger-copy';
import { ledgerDownloadTypes, prepareLedgerDownloads, type LedgerDownload } from './ledger-downloads';
import { saveDownload } from './resources';
import './ledger-consolidator.css';

type Selection = { kind: 'demo' } | { kind: 'files'; files: File[] };
type Policy = { strictCollisions: boolean; requireSingleTemplate: boolean };
type CheckedLedger = { report: LedgerResult; prepareDownload: ReturnType<typeof prepareLedgerDownloads> };
const defaultPolicy: Policy = { strictCollisions: false, requireSingleTemplate: false };
const outputKinds = ['pdf', 'csv', 'xlsx', 'audit'] as const;
const MiB = 1024 * 1024;

function BatchTable({ batches, copy, arabic }: { batches: LedgerResult['batches']; copy: LedgerCopy; arabic: boolean }) {
  return <table className="ledger-table" aria-labelledby="ledger-batches" role="table">
    <thead><tr>
      <th scope="col">{copy.batch}</th>
      <th scope="col">{copy.records}</th>
      <th scope="col">{copy.receiptType}</th>
      <th scope="col">{copy.template}{arabic && <> <bdi dir="ltr">SHA-256</bdi></>}</th>
    </tr></thead>
    <tbody>
      {batches.map(batch => <tr key={batch.index} data-testid="ledger-batch" data-batch-index={batch.index}>
        <th scope="row">
          <span className="ledger-batch-number">{copy.batchNumber} <bdi dir="ltr">{batch.index}</bdi></span>
          <bdi dir="auto">{batch.name}</bdi>
        </th>
        <td><span className="ledger-mobile-label" aria-hidden="true">{copy.records}</span><strong>{batch.recordCount}</strong></td>
        <td><span className="ledger-mobile-label" aria-hidden="true">{copy.receiptType}</span>{batch.redactedReview ? copy.redacted : copy.unredacted}</td>
        <td><span className="ledger-mobile-label" aria-hidden="true">{copy.template}</span><bdi className="ledger-digest" dir="ltr">{batch.templateSha256}</bdi></td>
      </tr>)}
    </tbody>
  </table>;
}

function LedgerFinding({ issue, copy }: { issue: LedgerIssue; copy: LedgerCopy }) {
  const [heading, description] = copy.issues[issue.code];
  const blocked = issue.severity === 'blocking';
  const collision = issue.code === 'CROSS_BATCH_RECORD_COLLISION' ? issue : undefined;
  const key = 'key' in issue ? issue.key : undefined;
  const reason = issue.code === 'INVALID_MANIFEST' ? copy.errors[issue.reason] : description;
  return <li className="ledger-finding" data-code={issue.code} data-severity={issue.severity} data-tone="red">
    <div className="ledger-finding-title">
      <h4>{heading}</h4>
      <span className="ledger-tag" data-tone={blocked ? 'red' : 'amber'}>{blocked ? copy.block : copy.advisory}</span>
    </div>
    <p>{reason}</p>
    {key && <p className="ledger-key">
      {collision && <span>{copy.kinds[collision.kind]} </span>}
      <bdi dir="ltr">{key}</bdi>
    </p>}
    {collision ? <ul className="ledger-witnesses">
      {collision.witnesses.map(witness => <li key={`${witness.batchIndex}:${witness.position}`}>
        {copy.batchNumber} <bdi dir="ltr">{witness.batchIndex}</bdi> · <bdi dir="auto">{witness.batchName}</bdi>
        {' · '}{copy.position} <bdi dir="ltr">{witness.position}</bdi>
        {witness.sourceRowNumber !== undefined && <> · {copy.sourceRow} <bdi dir="ltr">{witness.sourceRowNumber}</bdi></>}
        {(witness.archivePath ?? witness.filename) && <> · <bdi dir="ltr">{witness.archivePath ?? witness.filename}</bdi></>}
      </li>)}
    </ul> : issue.batches.length > 0 && <ul className="ledger-witnesses">
      {issue.batches.map(batch => <li key={batch.index}>
        {copy.batchNumber} <bdi dir="ltr">{batch.index}</bdi> · <bdi dir="auto">{batch.name}</bdi>
      </li>)}
    </ul>}
  </li>;
}

export default function LedgerConsolidator({ arabic }: { arabic: boolean }) {
  const copy = ledgerCopy[arabic ? 'ar' : 'en'];
  const revision = useRef(0);
  const [selection, setSelection] = useState<Selection>();
  const [policy, setPolicy] = useState(defaultPolicy);
  const [check, setCheck] = useState<CheckedLedger>();
  const [checking, setChecking] = useState(false);
  const [checkProblem, setCheckProblem] = useState<string>();
  const [downloading, setDownloading] = useState(false);
  const [downloadProblem, setDownloadProblem] = useState(false);

  useEffect(() => () => { revision.current++; }, []);

  async function inspect(next?: Selection, rules = policy) {
    const operation = ++revision.current;
    setSelection(next);
    setCheck(undefined);
    setCheckProblem(undefined);
    setDownloading(false);
    setDownloadProblem(false);
    setChecking(false);
    if (!next) return;

    if (next.kind === 'files') {
      const { files } = next;
      if (files.length < 2 || files.length > MAX_LEDGER_MANIFESTS) {
        setCheckProblem(copy.count(files.length, MAX_LEDGER_MANIFESTS));
        return;
      }
      const oversized = files.find(file => file.size > MAX_LEDGER_MANIFEST_BYTES);
      if (oversized) {
        setCheckProblem(copy.tooLarge);
        return;
      }
      if (files.reduce((size, file) => size + file.size, 0) > MAX_LEDGER_TOTAL_BYTES) {
        setCheckProblem(copy.totalBytes);
        return;
      }
    }

    setChecking(true);
    try {
      const batches = next.kind === 'demo' ? (await import('./ledger-demo')).ledgerDemo()
        : await Promise.all(next.files.map(async file => ({ name: file.name, bytes: await file.arrayBuffer() })));
      if (revision.current !== operation) return;
      const report = await consolidateCustodyLedgers(batches, rules);
      if (revision.current === operation) setCheck({ report, prepareDownload: prepareLedgerDownloads(report) });
    } catch {
      if (revision.current === operation) setCheckProblem(copy.readFailed);
    } finally {
      if (revision.current === operation) setChecking(false);
    }
  }

  function changePolicy(key: keyof Policy, value: boolean) {
    const next = { ...policy, [key]: value };
    setPolicy(next);
    if (selection) void inspect(selection, next);
  }

  async function download(kind: LedgerDownload) {
    if (!check || check.report.status !== 'ready' || downloading) return;
    const operation = revision.current;
    setDownloadProblem(false);
    setDownloading(true);
    try {
      const bytes = await check.prepareDownload(kind);
      if (revision.current === operation) saveDownload(bytes, LEDGER_FILENAMES[kind], ledgerDownloadTypes[kind].mime);
    } catch {
      if (revision.current === operation) setDownloadProblem(true);
    } finally {
      if (revision.current === operation) setDownloading(false);
    }
  }

  const report = check?.report;
  const ready = report?.status === 'ready';
  const showSelectedFiles = !report && selection?.kind === 'files';
  return <section className="ledger-body" aria-labelledby="ledger-heading" data-testid="ledger-panel">
    <p>{copy.intro}</p>
    <div className="ledger-input" data-testid="ledger-drop" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault();
      const files = Array.from(event.dataTransfer.files);
      if (files.length) void inspect({ kind: 'files', files });
    }}>
      <p id="ledger-input-hint" className="quiet">{copy.bounds(MAX_LEDGER_MANIFESTS, MAX_LEDGER_MANIFEST_BYTES / MiB,
        MAX_LEDGER_TOTAL_BYTES / MiB, MAX_LEDGER_RECORDS.toLocaleString(arabic ? 'ar' : 'en'))}</p>
      <label className="button secondary preset-picker">
        <span id="ledger-pick-label">{copy.pick} <bdi dir="ltr">(.json)</bdi></span>
        <input id="ledger-manifests" data-testid="ledger-manifests" type="file" accept=".json,application/json" multiple
          aria-labelledby="ledger-pick-label" aria-describedby="ledger-input-hint" onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            if (files.length) void inspect({ kind: 'files', files });
          }} />
      </label>
    </div>
    <div className="actions ledger-selection">
      <button type="button" className="button secondary" onClick={() => void inspect({ kind: 'demo' })}>{copy.demo}</button>
      {selection && <button type="button" className="button secondary" onClick={() => void inspect()}>{copy.clear}</button>}
    </div>
    <fieldset className="ledger-policy">
      <legend>{copy.policy}</legend>
      <label><input type="checkbox" checked={policy.strictCollisions} onChange={event => changePolicy('strictCollisions', event.currentTarget.checked)} />{copy.strict}</label>
      <label><input type="checkbox" checked={policy.requireSingleTemplate} onChange={event => changePolicy('requireSingleTemplate', event.currentTarget.checked)} />{copy.sameTemplate}</label>
    </fieldset>
    <div className="ledger-status" role="status" aria-atomic="true" data-testid="ledger-status"
      data-state={checking ? 'checking' : report?.status ?? (checkProblem ? 'blocked' : 'idle')}>
      {selection?.kind === 'demo' && <p className="ledger-synthetic">{copy.synthetic}</p>}
      {checking && <p>{copy.checking}</p>}
      {checkProblem && <p className="ledger-tag" data-tone="red">{copy.held} · {checkProblem}</p>}
      {report && <p className="ledger-tag" data-tone={ready ? 'green' : 'red'}>
        {ready ? copy.checked : copy.held} · {copy.counts(report.batches.length, report.recordCount)}
      </p>}
    </div>
    {showSelectedFiles && <ul className="ledger-file-list">
      {selection.files.slice(0, MAX_LEDGER_MANIFESTS).map((file, index) => <li key={index}>
        <bdi dir="auto">{file.name}</bdi>
        {file.size > MAX_LEDGER_MANIFEST_BYTES && <span className="ledger-size-note"> · {copy.tooLarge}</span>}
      </li>)}
    </ul>}
    <p className="quiet ledger-boundary">{copy.boundary}</p>
    {report && <div className="ledger-report" data-testid="ledger-report">
      {report.batches.length > 0 && <section className="ledger-block" aria-labelledby="ledger-batches">
        <h3 id="ledger-batches">{copy.included}</h3>
        <BatchTable batches={report.batches} copy={copy} arabic={arabic} />
      </section>}
      <section className="ledger-block" aria-labelledby="ledger-findings">
        <h3 id="ledger-findings">{copy.findings}</h3>
        {report.issues.length ? <ul className="ledger-findings">
          {report.issues.map((issue, index) => <LedgerFinding key={index} issue={issue} copy={copy} />)}
        </ul> : <p>{copy.noFindings}</p>}
      </section>
      {ready && <div className="actions ledger-downloads" role="group" aria-label={copy.downloadGroup}>
        {outputKinds.map(kind => <button key={kind} type="button" className={`button ${kind === 'pdf' ? 'primary' : 'secondary'}`}
          aria-disabled={downloading || undefined} onClick={() => void download(kind)}>
          <span>{copy.files[kind]} <bdi dir="ltr">{`(.${ledgerDownloadTypes[kind].extension})`}</bdi></span>
        </button>)}
      </div>}
    </div>}
    <div className="ledger-status" role="status" aria-atomic="true">
      {downloading && <p className="quiet">{copy.preparing}</p>}
      {downloadProblem && <p className="ledger-tag" data-tone="red">{copy.failed}</p>}
    </div>
  </section>;
}

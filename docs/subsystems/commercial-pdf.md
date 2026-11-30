# Commercial PDF engine

P2-Core provides a typed interface for building A4 PDFs and ZIP archives. The browser adapter in [src/web/commercial.ts](../../src/web/commercial.ts) supplies local fonts on demand. The existing workbench remains the product interface during this stage.

| Templates | Required input |
| --- | --- |
| `en-invoice`, `en-quotation`, `zh-quotation` | One item description and unit price. The default quantity is one. |
| `en-receipt`, `zh-receipt` | Payer name and amount. |
| `en-payslip`, `zh-payslip` | Employee name and basic pay. |
| `zh-certificate` | Employee name and position. |

English financial documents default to USD and accept USD, GBP, EUR, CAD, AUD, SAR and AED. Chinese financial templates use CNY and include RMB in financial uppercase. The certificate has no monetary total. The amount converters accept nonnegative decimal input with at most two fractional digits, up to 999,999,999,999.99. Item quantities support up to three fractional digits. Line totals and tax round to the nearest cent with ties rounded up. The RMB formatter follows the uppercase digit, zero and suffix conventions used in the payment settlement rules. [People's Bank of China rules published by MOFCOM](https://policy.mofcom.gov.cn/claw/clawContent.shtml?id=38763)

Blank optional values are omitted before layout. Zero tax, allowances and deductions do not take up a row. If a text value cannot fit or uses a character missing from the selected font, the renderer returns an error. The Simplified Chinese font is a static OFL 1.1 subset built from Noto Sans SC, covering GB2312 Level-1 plus selected punctuation and financial characters. It is loaded only for a Chinese PDF and embedded without further subsetting. [Font coverage and reproduction](../../public/fonts/README.md)

## Browser interface

```ts
const {
  createP2PdfDownload, createP2ZipDownload, saveP2Download,
} = await import('./web/commercial');
const request = {
  kind: 'commercial',
  templateId: 'zh-receipt',
  input: { clientOrEmployee: '张三', amount: '14464.00' },
} as const;
const artifact = await createP2PdfDownload(request);
saveP2Download(artifact);
// A collection of requests can be exported with createP2ZipDownload(requests).
```

In [src/core/commercial/index.ts](../../src/core/commercial/index.ts), `P2_TEMPLATES` lists the twelve options for the new interface. The four bilingual options use the existing MENA AcroForms, shaped text, and calculations. The controller also accepts the other MENA starter IDs. A `kind: 'custom'` request accepts PDF bytes and values keyed by field name. To add fields to a flat source, pass the result of the existing designer's field geometry conversion as `fields`. Use `inspectCustomTemplate` to distinguish an editable form from a flat source. The existing designer layout, coordinate conversion, and authoring functions are available through the core interface.

Stamp mode is `hidden`, `blank-slot`, or `image`. In image mode, supply local PNG or JPEG bytes. The longest edge uses 40 mm by default and is limited to 32–45 mm. The renderer keeps its proportions, blends with Multiply, and reports a low-resolution warning on small input. Blank slots reserve an unmarked frame. On an existing MENA document, supply a valid stamp anchor to use a specific page, or let the controller add a separate sign-off page. Existing user-supplied custom PDFs require an explicit anchor for a visible stamp. The browser adapter also exposes a pure RGBA helper for removing a paper-colored background before encoding the image.

# Commercial PDF engine

The commercial engine builds A4 PDFs and ZIP archives. The browser adapter supplies local fonts on demand. [Browser adapter](../../src/web/commercial.ts)

| Templates | Required input |
| --- | --- |
| `en-invoice`, `en-quotation`, `zh-quotation` | One item description and unit price. The default quantity is one. |
| `en-receipt`, `zh-receipt` | Payer name and amount. |
| `en-payslip`, `zh-payslip` | Employee name and basic pay. |
| `zh-certificate` | Employee name and position. |
| `ar-certificate-appreciation`, `en-certificate`, `zh-appreciation` | Recipient, issuer, citation or course reason, and ISO Gregorian issue date. |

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

The controller lists fifteen workbench templates. The four bilingual options use the existing MENA AcroForms, shaped text, and calculations. The controller also accepts the other MENA starter IDs. A `kind: 'custom'` request accepts PDF bytes and values keyed by field name. To add fields to a flat source, pass the result of the existing designer's field geometry conversion as `fields`. Use `inspectCustomTemplate` to distinguish an editable form from a flat source. The existing designer layout, coordinate conversion, and authoring functions are available through the core interface. [Controller types](../../src/core/commercial/index.ts)

Stamp mode is `hidden`, `blank-slot`, or `image`. In image mode, supply local PNG or JPEG bytes. The longest edge uses 40 mm by default and is limited to 32–45 mm. The renderer keeps its proportions, blends with Multiply, and reports a low-resolution warning on small input. Blank slots reserve an unmarked frame. On an existing MENA document, supply a valid stamp anchor to use a specific page, or let the controller add a separate sign-off page. Existing user-supplied custom PDFs require an explicit anchor for a visible stamp. The browser adapter also exposes a pure RGBA helper for removing a paper-colored background before encoding the image.

## Appreciation and completion certificates

Select one of the three templates in the default workbench or open its built-in ID with `?template=<id>`. The template selects the document language and leaves the interface language unchanged. Use the same template for the sample batch or add an Excel `.xlsx` or CSV roster. Each row supplies `Recipient`, `Issuer`, `Reason`, and `Date` (`YYYY-MM-DD`). The optional columns are `Hours`, `Serial`, and `Signatory title`. Localized column labels are also accepted. A separate uploaded PDF uses the existing custom-template workflow. Download up to 100 ready certificates at a time.

For the typed controller, pass `clientOrEmployee`, `companyName`, `description`, and `date`. Include `hours`, `docNo`, and `signerRight` when needed. Keep a serial such as `00123` as text. The Arabic PDF shapes its text locally and adds the tabular Hijri date, which can differ by one day from local observation. A blank optional detail uses no space. All three templates default to a blank hand-stamp frame.

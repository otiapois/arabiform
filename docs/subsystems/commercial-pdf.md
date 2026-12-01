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

## Saudi payroll checks

The Arabic payroll guide opens the bilingual salary payslip using `?lang=ar&template=ar-payslip`. Choose a worker category to estimate GOSI on basic pay plus housing, capped at SAR 45,000. The fixed prior-scheme model applies 9.75% employee and 11.75% employer for Saudi workers, and 0% employee and 2% employer for non-Saudi workers. Eligible new contributors have separate phase-in rates. Use your own deduction amount when the fixed estimate does not apply. [GOSI prior-scheme law](https://beta.gosi.gov.sa/en/social-insurance) · [GOSI phase-in announcement](https://beta.gosi.gov.sa/en/news/0026062025)

The local payroll preflight checks Saudi IBAN structure and Mod-97, Saudi national ID or Iqama format, and exact net pay in integer halalas. A mismatched or negative net amount holds that row. Text identifiers such as `00123` keep their leading zeros. IBAN and identity numbers used for validation stay out of the generated payslip. ArabiForm is independent of GOSI and Mudad. The official wage-protection filing runs through Mudad. [SWIFT IBAN registry](https://www.swift.com/sites/default/files/files/iban-registry_4.pdf#page=79) · [HRSD wage-protection service](https://www.hrsd.gov.sa/en/ministry-services/services/%D8%B1%D9%81%D8%B9-%D9%85%D9%84%D9%81-%D8%AD%D9%85%D8%A7%D9%8A%D8%A9-%D8%A7%D9%84%D8%A3%D8%AC%D9%88%D8%B1)

## Local custom-template library

Open **Custom template** to list, reopen or delete layouts saved in this browser profile. The version 1 portable format stores template metadata, bounded normalized geometry and the source PDF where applicable. If browser storage is unavailable, the library works for the current session. Current fill values and uploaded stamp image bytes remain separate. Import and export the versioned JSON from the library. The primary document actions continue to produce PDF or a ZIP of PDFs.

The library holds up to 24 templates, subject to a 2,300,000-byte combined UTF-8 limit. Each record accepts up to 64 fields or boxes and a source PDF of up to 1,500,000 bytes. The parser rejects unknown and prototype-modifying keys, and rejects normalized boxes that cross a page edge. Reusable stamp settings are **Hide** and **Stamp by hand**. Attach an image when filling a document if you want it stamped.

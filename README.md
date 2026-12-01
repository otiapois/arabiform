# ArabiForm

**English** · [العربية](#العربية) · [简体中文](README.zh-CN.md)

**Auto-fill PDF forms, generate clean English / Simplified Chinese / Arabic commercial A4 PDFs, batch-fill from Excel/CSV, and run local Saudi HR & Tafqeet calculators — 100% inside your browser (`connect-src 'none'`, `6.0 kB` cold entry JS, zero file uploads, MIT open source).**

[Open Auto-Fill PDF Forms (GitHub Pages)](https://otiapois.github.io/arabiform/) · [Arabic RTL (`?lang=ar`)](https://otiapois.github.io/arabiform/?lang=ar) · [Simplified Chinese (`?lang=zh`)](https://otiapois.github.io/arabiform/?lang=zh) · [Full Advanced Workbench (`?mode=advanced`)](https://otiapois.github.io/arabiform/?mode=advanced) · [SmartBio Tools Mirror](https://www.smartbiocreator.top/tools/arabiform/)

**New in v4.5.0.** Cross-vendor hardening wave verifying all 15 R1 fixes plus 6 additional edge-case fixes (stale batch download invalidation during PDF swap, unconfirmed mapping protection, re-selecting the same stamp file, tab-exit ZIP cancellation, optional field clearing, and intact mixed Arabic+CJK `glyf` subset embedding with `0` tofu / `0` orphan `/Widget`s at PyMuPDF 4×). Launches the 9th script-free (`0 B` JS) Arabic guide at [Custom PDF & Scan Form Builder](https://otiapois.github.io/arabiform/ar/arabic-custom-pdf-form-builder/) (`18` routes, `9/9` `0 B` JS guides, `+0 B` cold JS at `5,989 B / 2,436 B` gz, **624** Vitest, **107,171** fixed-seed fuzz, **364/364** Edge E2E). [R2 Verification](docs/reports/R2-AF-HARDEN-verification.md) · [Changelog](CHANGELOG.md)

**v4.4.1.** Hardens security, correctness, and PDF fidelity across 15 deep code review fixes (`AF-R1-01`–`AF-R1-15`) plus simultaneous PDF/sheet batch-race protection (`+0 B` cold JS at `5,989 B / 2,436 B` gz): exact `BigInt` EOSB deductions & invoice rounding parity, zero fabricated rows in header-only custom templates, exact-first batch column matching with 3-state blank clearing, quoted `.tsv` parsing, 1:1 offline tabular Hijri preview/PDF parity, on-demand CJK fallback for custom PDFs, real scanned-PDF `<canvas>` + keyboard box inspector, flattened custom merged PDFs (`0` orphan `/Widget`s), and explicit `.xls` → `.xlsx`/`.csv` guidance. [R1 Verification Report](docs/reports/R1-FIX-AF-verification.md)

**In v4.4.0.** Estimate Saudi GOSI locally under the prior-scheme model (`45,000 SAR` wage cap, honest applicability disclaimer), run exact-halala WPS payroll preflight (Saudi IBAN Mod-97 & 10-digit ID/Iqama checks with `0` raw IBAN/ID written into exported PDFs) for single or batch payslips, and save/import/export reusable custom templates locally in your browser (`17` routes, `8/8` script-free `0 B` JS static guides, `+0 B` cold entry JS at `5,989 B / 2,436 B` gz, **101,139** fixed-seed fuzz cases). [Saudi Payroll & GOSI Guide](https://otiapois.github.io/arabiform/ar/saudi-payroll-gosi-payslip-pdf/) · [Feature details](docs/subsystems/commercial-pdf.md#saudi-payroll-checks)

**In v4.3.0.** Generate Arabic (`شهادة شكر وتقدير` with automatic tabular Hijri date), English, or Simplified Chinese appreciation & completion certificates as one PDF or an Excel/CSV batch (`0` tofu, blank stamp frame by default, WCAG AAA `9.93:1` primary button contrast). Open the script-free (`0 B` JS) Arabic guide at [شهادة شكر وتقدير PDF](https://otiapois.github.io/arabiform/ar/arabic-appreciation-certificate-pdf/). [Certificate fields and batch workflow](docs/subsystems/commercial-pdf.md#appreciation-and-completion-certificates)

### What do you need to do right now? (5-Second Router)

| Your Urgent Job | Open Locally in 1 Click | What Runs on Your Device |
| --- | --- | --- |
| **Generate 1 Clean Commercial PDF or Appreciation Certificate (EN / 简体中文 / AR)** | [English (`?lang=en`)](https://otiapois.github.io/arabiform/?lang=en) · [العربية (`?lang=ar`)](https://otiapois.github.io/arabiform/?lang=ar) · [简体中文 (`?lang=zh`)](https://otiapois.github.io/arabiform/?lang=zh) · [شهادة شكر وتقدير](https://otiapois.github.io/arabiform/ar/arabic-appreciation-certificate-pdf/) | 15 A4 templates incl. the 3-language Appreciation Certificate Trio (USD, RMB financial uppercase via local OFL CJK font, SAR/GCC Tafqeet + Hijri date), live A4 preview with empty-field auto-hide, persistent `+ Custom template` library + JSON import/export, and honest optional 3-mode stamp (hand-stamp frame / upload your own image / hide — zero fake seals). |
| **Calculate Saudi EOSB, Tafqeet, Hijri Date, Nitaqat, or GOSI/WPS Payroll** | [Saudi EOSB](https://otiapois.github.io/arabiform/ar/saudi-end-of-service-calculator-pdf/) · [Tafqeet (8 Currencies)](https://otiapois.github.io/arabiform/ar/tafqeet-numbers-to-arabic-words/) · [Hijri ↔ Gregorian](https://otiapois.github.io/arabiform/ar/hijri-gregorian-date-converter-pdf/) · [Saudi Nitaqat](https://otiapois.github.io/arabiform/ar/saudi-nitaqat-calculator/) · [Saudi GOSI & WPS](https://otiapois.github.io/arabiform/ar/saudi-payroll-gosi-payslip-pdf/) | Instant independent estimation aids (not affiliated with HRSD/Qiwa/GOSI/Mudad; Art. 85 exact 5-year `1/3` resignation rule; IBAN Mod-97 & net-pay halala checks with zero raw IBAN/ID in PDFs) with 1-click PDF handoff & CSV backup. |
| **Batch-Fill Arabic/English HR & Finance PDFs from Excel/CSV** | [EN Form Filler](https://otiapois.github.io/arabiform/arabic-pdf-form-filler/) · [AR Mail Merge](https://otiapois.github.io/arabiform/ar/pdf-mail-merge/) · [Custom PDF & Scan Guide](https://otiapois.github.io/arabiform/ar/arabic-custom-pdf-form-builder/) · [HR Attendance & Leave](https://otiapois.github.io/arabiform/ar/arabic-hr-attendance-leave-pdf/) · [PO & Payslip](https://otiapois.github.io/arabiform/ar/arabic-purchase-order-payslip-pdf/) | 10 built-in A4 bilingual AcroForm starters, auto `{{Tafqeet}}` & `{{HijriDate}}`, leading-zero ID protection (`00123`, `PO-00123`), Web Worker ZIP/PDF export. |
| **Catch Clipped Arabic Diacritics, BiDi Flips & Print Margins** | [EN BiDi Preflight](https://otiapois.github.io/arabiform/arabic-pdf-bidi-preflight/) · [AR BiDi Preflight](https://otiapois.github.io/arabiform/ar/arabic-pdf-bidi-preflight/) · [Leading Zeros Guide](https://otiapois.github.io/arabiform/preserve-leading-zeros-pdf/) | HarfBuzz ink-bounds preflight (`0` clipped pixels verified at PyMuPDF 4×), 10-point BiDi check, safe hidden-mark cleanup, and print-margin audit. |

<details>
<summary>Full technical capability catalog (browser workbench & offline CLI)</summary>

Open `/?mode=advanced` (or the **Advanced settings** drawer on `/`) for the full power workbench in English, Arabic RTL, or Simplified Chinese: create reusable AcroForm templates from scratch or over flat/scanned PDFs (`Design fields`), assemble multi-template per-person print packets with bilingual TOCs, generate itemized statements, compare template versions or batch exports for selective reprinting, extract saved AcroForm values to CSV/XLSX, verify delivered PDFs or QR receipts against SHA-256 custody manifests, consolidate cross-batch custody ledgers, and generate copy-paste POSIX/PowerShell CLI recipes. The local build includes 18 routes and 9 script-free guides. [Static build](#static-build)

</details>

**Free DIY vs. Optional Custom Setup**:
- **Do It Yourself — Free forever (MIT)**: Use the minimalist default PDF generator, full `/?mode=advanced` workbench, all 15 commercial templates and 10 bilingual MENA starters, calculators, and the offline CLI locally without signing in.
- **Need a custom bilingual Arabic/English AcroForm template built or mapped for your team?** See our [optional custom template & batch setup guide](docs/subsystems/commercial-and-seo.md#commercial-configuration) or open a GitHub issue on this repository with anonymized sample headers.

## Fill your first PDF

Use the language control in the workbench header to choose English, Arabic, or Simplified Chinese. Change the interface language while working and continue with the source files you already loaded. Arabic uses a right-to-left layout. You can fill a form from CSV or Excel, create a bilingual form, add fields to a flat PDF, assemble a packet, build an itemized statement, reprint changed PDFs, extract saved data, or verify a receipt.

1. **Add your files.** Pick a PDF with editable fields and a CSV or Excel sheet, or open the synthetic Arabic sample to try the full workflow. Download the starter CSV beside the file pickers for a fictional example with Arabic names and an ID of `00123`.
2. **Check the preview.** Check the PDF against your rows. Open any rows marked in red and fix the reported issues.
3. **Download clean PDFs.** Save the ready rows as a ZIP of separate PDFs or as a single printable PDF. Follow the instruction beside the steps when a file, mapping or row needs attention.

Open **What do these terms mean?** by the file pickers for short explanations of editable PDF forms, grayscale printing, cut-and-stack, lookup tables, and file fingerprints.

[Join a lookup table](#join-a-lookup-table) if department names, signatories or other form values are kept in a second CSV or Excel file.

## Create a starter template

1. On `/` or `/ar/pdf-mail-merge`, open **Create template**. Choose **Bilingual Certificate** (A4 landscape), **HR Employment Letter** (A4 portrait), **Clinic Consent Form** (A4 portrait), or **A6 Visitor Badge** (landscape).
2. Set the organization name, subtitle, accent palette, and Arabic, English, or bilingual header. Check the generated PDF in the preview.
3. Choose **Download AcroForm Template (.pdf)** for a reusable interactive PDF and **Download Starter CSV** for a roster with matching headers and fictional sample rows. **Use in Fill PDFs Now** opens the generated PDF in the usual fill workflow and keeps your current roster, if one is loaded.

## MENA starter templates and Tafqeet

In **Fill PDFs**, open **MENA starter templates**. The ten bilingual A4 starters are a cash receipt and payment voucher, tax invoice, price quotation, HR experience and salary certificate, monthly attendance sheet, leave request form, final settlement voucher, warehouse delivery note, purchase order, and salary payslip. Each opens an editable AcroForm PDF and a matching **Synthetic Sample** CSV for preview and batch filling. Keep identifiers such as employee ID and Iqama number as text to preserve leading zeros. [Template IDs and fields](docs/subsystems/pdf-engine.md#mena-starter-templates)

The attendance sheet has arrival, departure, and status fields for each day in the month. The leave request form records the leave type, dates, number of days, and reason. The Arabic HR guide at `ar/arabic-hr-attendance-leave-pdf/` links to both samples in the Arabic workbench.

The purchase order keeps `PO-00123` as text and includes supplier and line items. It spells out the supplied total in Arabic using `{{Tafqeet}}`. The salary payslip computes net pay as basic pay plus housing and transport allowances, minus the GOSI and other deduction amounts you supply. It writes the net in Arabic words with `{{Tafqeet}}` and derives `{{HijriDate}}` from `GregorianDate`. Enter the GOSI amount from your payroll records. The [Arabic purchase order and payslip guide](https://otiapois.github.io/arabiform/ar/arabic-purchase-order-payslip-pdf/) opens either synthetic sample. [Payroll and currency inputs](docs/subsystems/roster-mapper.md#purchase-order-and-salary-payslip)

Use the Arabic Tafqeet page (`ar/tafqeet-numbers-to-arabic-words/`) to write one amount in Arabic words on your device. The receipt and invoice links open a synthetic batch in the Arabic workbench. In a batch, Tafqeet derives the amount in words from each row’s `Amount` and `Currency` and fills the `Tafqeet` or `{{Tafqeet}}` text field. Each invalid amount or currency is flagged during preflight.

| Maximum decimal places | Currency codes |
| --- | --- |
| 2 | `SAR`, `AED`, `EGP`, `QAR`, `USD` |
| 3 | `KWD`, `BHD`, `OMR` |

The starter invoice uses 15% VAT for its synthetic example only. It provides PDF formatting, carries no digital signature or ZATCA certification, and does not perform ZATCA Phase 2 signing or submission. [CLI examples](docs/subsystems/cli-automation.md#tafqeet-and-mena-starter-walkthrough) · [Batch field requirements](docs/subsystems/roster-mapper.md#tafqeet-amount-in-words)

## Commercial PDF engine & minimalist default view

The default route opens into a streamlined two-tab browser workspace (**One PDF, fast** and **Batch from a sheet**) with `6.0 kB` raw / `2.4 kB` gzip cold entry JS (`-98.2%` vs v4.0.0) while preserving the full multi-tool workbench at `/?mode=advanced`. Choose from 15 commercial A4 templates, including the three appreciation certificates and four quick MENA cards, plus all 10 bilingual MENA starters, build or map your own layout in **+ Custom template**, and auto-hide blank optional fields in both live A4 preview and downloaded PDFs. The optional stamp control strictly offers **Stamp by hand** (blank frame), **Upload image** (local white-background removal, `32–45 mm` scale, `/Multiply` blending, non-CA notice), or **Hide** — never fake pre-stamped seals. See the typed interface, template inputs and font limits in the [commercial PDF contract](docs/subsystems/commercial-pdf.md).

## Saudi end-of-service and Hijri date calculators

On the [Saudi end-of-service estimator](https://otiapois.github.io/arabiform/ar/saudi-end-of-service-calculator-pdf/), enter the last monthly wage in SAR, the Gregorian start and end dates, and the reason the employment ended. The estimate shows the amount and its Arabic Tafqeet. It counts completed Gregorian service anniversaries and prorates the remaining days over the actual length of that service year. Choose **افتح المخالصة بالنتيجة** to open a final settlement voucher (`eosb-settlement`) with the estimate. Add the employee details and review the row and PDF before exporting.

For resignation, the estimate applies one-third of the base award from two through five years, including exactly five years, and two-thirds after five years and before ten. It follows Saudi Labor Law Articles 84–85. Confirm the official payout via HRSD or Qiwa. [HRSD Labor Relations, Articles 84–85](https://www.hrsd.gov.sa/en/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84)

On the [Hijri–Gregorian converter](https://otiapois.github.io/arabiform/ar/hijri-gregorian-date-converter-pdf/), choose a direction and enter a date as `YYYY-MM-DD`. The result includes the ISO Gregorian date, numeric and Arabic Hijri dates, and the weekday in English and Arabic. It uses a deterministic tabular calendar from Gregorian 1900 through 2100. Observed lunar dates may differ by ±1 day. Choose **افتح سند التسليم بالتاريخ المحوّل** to open a warehouse delivery note (`delivery-note`) with the converted date. Its editable `{{HijriDate}}` field derives from the row’s `GregorianDate` column. To fill other delivery fields, add the details to a local roster or use the separate synthetic sample to see a complete note. [Template fields](docs/subsystems/pdf-engine.md#mena-starter-templates) · [Batch date requirements](docs/subsystems/roster-mapper.md#hijri-date-in-batch-fill)

After a valid calculation, download a one-row CSV backup or open the PDF workbench in the same tab. The handoff expires after 60 seconds, and the workbench removes the row when it reads it. Use the workbench’s inline editor to complete the employee or delivery details. After a reload, use the saved CSV or return to the calculator through the recovery link.

## Saudi Nitaqat ratio estimator

Open the [Arabic Nitaqat ratio estimator](https://otiapois.github.io/arabiform/ar/saudi-nitaqat-calculator/) and enter your Saudi and non-Saudi worker counts. For a planning scenario, enter additional worker counts at weights from 0% to 100% and set a comparison target. The result is the weighted Saudi count divided by the total weighted workforce. The displayed percentage rounds to two decimal places and the target comparison uses the exact ratio. An empty effective workforce blocks the calculation.

Download a one-row CSV backup or choose **افتح ملخص الموارد البشرية بصيغة PDF** to open the Arabic workbench, preview the summary, and export the PDF. The same-tab handoff expires after 60 seconds and is consumed once. ArabiForm runs this planning estimate independently of HRSD and Qiwa. For an official establishment assessment based on its economic activity and worker data, open Qiwa through the ministry’s service page. [HRSD Nitaqat Calculator](https://www.hrsd.gov.sa/en/ministry-services/services/%D8%AD%D8%A7%D8%B3%D8%A8%D8%A9-%D9%86%D8%B7%D8%A7%D9%82%D8%A7%D8%AA) · [Offline command and summary files](docs/subsystems/cli-automation.md#saudi-nitaqat-walkthrough)

## Design fields

1. On `/` or `/ar/pdf-mail-merge`, open **Design fields**. Choose a flat PDF or select **Try Synthetic Flat Certificate Demo**. If you chose an eligible flat source in **Fill PDFs**, use **Open in Visual Field Designer** on the intake warning to carry the file over.
2. In the designer, select a page, pick **Text field**, **Checkbox**, **Dropdown**, or **Radio**, and drag on the preview to place it. Select a box to edit its name, position, and size. Use the arrow keys to move a focused box or hold Shift for a larger step. For a text field, you can set alignment, font size, multiline, and maximum length. For a **Dropdown**, enter one distinct option per line in **Options (one per line)** and select **Apply options**. For a **Radio**, set its **Group name** and **Export value**. To add another button to the same group, leave a button from that group selected while you place the next one. Give each button in the group a distinct export value and map the group's shared field to one roster column.
3. Choose **Save Field Layout (.json)** to keep the field settings and coordinates for later. To resume, open the original flat PDF and choose **Load Field Layout (.json)**. The designer compares the SHA-256 of the current PDF's exact bytes with the fingerprint in the layout. Keep the source PDF and the JSON together. A file with the same name or visual appearance can still have different bytes.
4. Choose **Download AcroForm Template (.pdf)** to keep a reusable interactive PDF, or **Use in Fill PDFs Now** to take it directly into the fill workbench. Load a CSV or Excel roster, choose the worksheet if applicable, and map its columns. Review Arabic and mixed-script names in PDF preview. Fill checks the actual shaped letters and diacritics against the field bounds and flags values that exceed the space or the configured length.

Design adds fields on top of the original page artwork, including on a scan saved as PDF. Placement is manual and the scan serves as the background. Use a flat source without existing interactive fields or widgets. Encrypted, signed, and XFA files are blocked. Source files, field layouts, and template generation are processed locally.

Save the layout to reuse dropdown options, radio group names and export values, and each widget's placement. To extract the selected values after filling, use the editable PDFs from the individual ZIP.

## Extract filled PDFs

On `/`, select **Extract PDFs → CSV / .xlsx**. Drop or choose 1–200 PDFs, or select **Try Synthetic Arabic Filled-PDFs Demo** to generate three fictional examples locally. Use PDFs with saved interactive form fields. Flattened exports and scans without form fields get their own blocked rows, as do encrypted, signed, XFA, and unreadable PDFs. The table uses the combined field names in first-seen order. Review each file's status for missing or additional fields and field type changes compared with the first readable form.

Use **Download CSV** for a UTF-8 file with a byte order mark (BOM) and formula-like cells escaped. If importing CSV into Excel, set ID columns to Text to keep leading zeros. Use **Download .xlsx** for explicit text cells that preserve `00123`, Arabic diacritics, and mixed-script punctuation. Each checkbox has a `checked` or `unchecked` value and a separate column with its native PDF value. Choice fields include their export value and a separate label where it differs.

**Download Custody JSON** saves the original filenames, extraction statuses, exact field values, and full SHA-256 hashes for each source PDF and the generated CSV and Excel files. Compare a file's hash with the digest in a trusted copy of the receipt to check that its bytes match. The receipt is unsigned.

## Verify a batch receipt

1. On `/` or `/ar/pdf-mail-merge`, open **Verify receipt**. Choose the batch custody JSON you saved from **Fill PDFs**, or the `batch-custody.json` inside a ZIP of split merged PDFs.
2. Add one or more delivered PDFs, paste the text read from a custody QR stamp, or do both. Select **Verify**. For a PDF, ArabiForm computes SHA-256 from the exact file bytes and compares it with the recorded output digest. A matching file is verified. A known filename with a different hash is reported as a byte mismatch. A file without a matching name or hash is reported as unknown.
3. A QR result confirms that the pasted text identifies a row recorded in the supplied receipt. To check the PDF's bytes, supply the PDF itself. Both results depend on the unsigned manifest you provide. Issuer authenticity requires separate evidence.

Earlier batch manifests still support byte checks when they include output hashes. QR record verification requires the optional custody QR mode and the matching post-export receipt.

## Consolidate batch custody ledgers

1. On `/` or `/ar/pdf-mail-merge`, open **Verify receipt**, then expand **Consolidate Batches**. Use **Choose custody manifests (.json)** or drop 2–12 saved ArabiForm single-template custody manifests (v1 or v2) onto the picker area. For a fictional example, select **Synthetic 3-Batch Semester Archive Demo**.
2. Review the batch and record counts, template SHA-256 hashes, and any cross-batch findings. Collision references identify the affected batch, file or archive path, and manifest record position. They also show the original roster row when the manifest supplies it. A record with both editable and flattened PDF entries counts once. Review the original files when a name, numeric filename stem, or recorded PDF digest matches across batches. A separate warning identifies a mix of redacted review batches and unredacted batches.
3. Invalid manifests and repeated manifest bytes hold the export. Use **Require the same template** to hold exports when template hashes differ, and **Block cross-batch record duplicates** to hold exports on record collisions. With those options off, template differences and collisions appear as warnings and can be included in the reports.
4. Download **Master Index PDF (.pdf)** for the bilingual batch summary (`master-custody-index.pdf`), **Master CSV (.csv)** or **Master XLSX (.xlsx)** for the register (`master-custody-register.csv` and `master-custody-register.xlsx`), and **Master Audit JSON (.json)** (`master-custody-audit.json`). The XLSX stores identifiers as text to preserve leading zeros. The CSV is UTF-8 with a byte order mark and formula-like cells escaped. Import identifier columns as text if you open CSV in a spreadsheet.

The index and audit are unsigned. The audit records hashes of the original manifest bytes and the PDF, CSV, and XLSX exports. Compare a file's SHA-256 with an independently trusted copy of its expected digest to check its bytes. Checking for changes that leave the manifest internally consistent or confirming who issued it requires independent evidence. [Record and digest rules](docs/subsystems/pdf-engine.md#cross-batch-custody-ledger-consolidation) · [Offline CLI command](docs/subsystems/cli-automation.md#ledger-consolidation-walkthrough)

## Assemble packets

1. On `/` or `/ar/pdf-mail-merge`, open **Assemble packets**. Choose **Try Synthetic 2-Document HR + Consent Packet Demo** to load and check fictional records, or use **Add PDFs** to select two to four fillable AcroForm PDFs. Use **Move earlier** and **Move later** to set the order in every packet. Intake blocks encrypted, signed, XFA, and flat PDFs.
2. Use **Choose CSV or Excel** to select one shared roster. In **Worksheet**, select the visible tab you want if the workbook has more than one. Open each template's tab in **Field mapping** and map at least one editable field to a column. Choose **Leave unchanged** to preserve a field's existing appearance in print.
3. Optionally turn on **Include bilingual cover and table of contents**. It adds an English and Arabic cover to each packet. The index lists each document and its actual first page in the packet. For example, after the cover, a two-page first document starts on page 2 and the next document starts on page 4. Use **Group packets by roster column** for ZIP folders, and **Packet filename pattern** to customize the names. With an `ID` column, the default is `{{ID}}-packet.pdf`. Otherwise the filename uses the original roster row number.
4. Select **Check packets**. A row is **Ready** when every template passes the checks for that person. An invalid choice or text that cannot fit in even one document flags the row and holds its whole packet. Review the template, field, and reason under **Diagnostics**, then correct the inputs and check again. Other ready rows can still be exported.
5. Download **Per-Person Packets (.zip)** and **Packet Custody Manifest (.json)**. The ZIP contains one flattened, print-ready PDF per ready person, in the template order you set. The unsigned `packet-custody-manifest.json` records SHA-256 hashes of the source templates, the shared roster, and each emitted packet. To check a file's bytes, compare its full hash with the digest for that file in a trusted copy of the manifest. Issuer authenticity requires separate evidence. [Packet format and receipt fields](docs/subsystems/pdf-engine.md#multi-template-packet-assembly)

## Itemized Statement Pack

1. On `/` or `/ar/pdf-mail-merge`, open **Itemized Statement Pack** in **Workspace tools**. Select **Synthetic Bilingual Invoice & Tuition Statement Demo** to try fictional invoice, tuition and receipt records, or add a CSV or Excel (`.xlsx`) with one line item per row. If the workbook has multiple visible sheets, choose the sheet to process.
2. Keep the same `Document ID`, `RecipientName`, `Currency`, and `IssueDate` on every line for a document. The remaining required headers are `Description`, `Qty`, `Unit Price`, and `VAT %`. `Item Code` is optional. Store IDs and codes as text to preserve leading zeros. Each document accepts 1–40 items. Use a decimal rate such as `15` for 15%, and review the currency and amount formats before loading your own table. [Synthetic CSV](fixtures/m33/synthetic-bilingual-statements.csv) · [Input and calculation rules](docs/subsystems/pdf-engine.md#itemized-statement-pack)
3. Check the document count, totals and page navigation in the preview. Longer statements repeat the bilingual table headers on continuation pages and number each page within the document. A conflict in parent details, an invalid amount, or a line that cannot be rendered safely holds the entire pack. Correct the input and load it again before downloading.
4. Download **Statement ZIP (.zip)** for one flattened A4 PDF per document, **Merged Printable PDF (.pdf)** for all documents in one file, and **Custody Manifest JSON (.json)** for source and output SHA-256 digests. Select **Black-and-white PDFs** for DeviceGray output. [Offline CLI walkthrough](docs/subsystems/cli-automation.md#statement-pack-walkthrough--تجربة-حزمة-الكشوف-المفصلة)

## Compare templates

1. On `/` or `/ar/pdf-mail-merge`, open **Compare templates**. Choose the old and new fillable AcroForm PDFs. Optionally add the old mapping preset (JSON versions 1–16), or select **Try Synthetic 2026 → 2027 Upgrade** to practice with fictional files.
2. Review added and removed fields, type and choice changes, widget widths and heights in PDF points, and changes to `/MaxLen`. A smaller widget or a lower character limit can affect the values you can fill. For preset fields that need remapping, explicitly choose a compatible replacement. Resolve missing or conflicting targets and obsolete options in conditional rules before migrating.
3. Download the **Migration Report** as CSV or JSON to keep the changes, migration diagnostics, and both original PDF fingerprints. When the preset's references pass validation, use **Download Migrated Preset (.json)** to save a copy. Choose **Open New Template & Migrated Preset in Fill PDFs** to check the revised form with the current roster, if one is loaded.

Comparison and migration run locally. A migrated preset preserves its settings version and carries over the supported field mappings, overrides, and rules. Review structural warnings and run the usual roster preflight in **Fill PDFs** before exporting. That step checks actual roster values, including choice membership, character limits, and text fit. [Comparison and migration contract](docs/subsystems/pdf-engine.md#template-version-comparison-and-preset-migration) · [CLI example](docs/subsystems/cli-automation.md#template-comparison-walkthrough--تجربة-مقارنة-القوالب)

## Compare batches

1. On `/` or `/ar/pdf-mail-merge`, open **Compare batches** in the secondary tools. Choose the previous and new ZIPs of individual PDFs, then select **Compare ZIPs**. The synthetic Monday vs Tuesday demo shows one unchanged certificate and one with a corrected Arabic name and checkbox value.
2. Review the **Unchanged**, **Modified**, **Added**, and **Removed** counts and filter by status. ArabiForm matches PDFs by normalized relative path and compares SHA-256 hashes of their exact bytes. A renamed or moved file appears as a removal and an addition. For a changed file, review the old and new saved AcroForm values for supported fields. A byte change with no comparable value difference can come from flattening, artwork, appearance streams, or metadata.
3. Download `delta-reprint-pdfs.zip` for modified and added PDFs, with their subfolders and the exact new PDF bytes. Download `batch-diff-audit.csv` and `batch-diff-audit.json` for statuses, saved value differences, and SHA-256 hashes of both source ZIPs and the delta ZIP. The audit is unsigned and can contain personal data from the PDFs. Download `delta-reprint-summary.pdf` for a one-page bilingual reprint summary. Savings compare PDF page counts against printing the whole new batch at one page per sheet. When the new batch has no pages, the percentage is unavailable.

Use ZIPs that contain only valid PDFs in safe relative paths and optional directory entries. For ArabiForm exports, choose the individual PDF ZIP. Archives with embedded manifests or other non-PDF files, unsafe paths or members that exceed the limits are blocked. Editable PDFs support field-level review. Flattened PDFs can still be classified by exact bytes. [Archive limits and comparison rules](docs/subsystems/pdf-engine.md#batch-pdf-comparison-and-delta-reprints) · [Offline CLI command](docs/subsystems/cli-automation.md#batch-comparison-walkthrough--تجربة-مقارنة-الدفعات)

## Fill PDFs

Map roster columns, preview Arabic and mixed-script text, and correct flagged rows in your browser before export.

1. Choose an AcroForm PDF with supported editable fields. Open **Inspect template field capacities** before selecting a roster, or choose both files to start filling. **Try Synthetic Arabic Sample** opens Workshop Attendance, which has a deliberately overlong entry. The **Synthetic sample workflows** gallery loads Workshop Attendance, Clinic Consent, Multi-Page HR Choices, or Landscape Visitor Badge when you select it. All four use fictional data.
2. Click a field in the PDF preview, or use `Tab` to reach it and `Enter` or `Space` to activate it. The matching control in **Field mapping** receives focus. Focusing a mapping control highlights its field in the preview and opens its page when needed. Choose a roster column or, for text fields, a locally computed value. Use **Leave unchanged** to keep a field as it is. For checkboxes, use `true`/`false`, `yes`/`no`, `1`/`0`, `x`/an empty cell, or `نعم`/`لا`. Checkbox values are trimmed, and English letter case is ignored. For a dropdown or radio group, copy a label shown in the mapping panel or the PDF's export value when it differs. ArabiForm checks for a unique exact match first, then a unique match after trimming surrounding whitespace. Keep the original Unicode characters, diacritics, and letter case.
3. Search the preflight queue by row number, filename, or cell value. Filter for ready rows, flagged rows, or source warnings. Selecting a flagged row opens its first affected page. Use **Fit**, **100%**, **125%**, or **150%** and select a page number to jump to that page. A red dot marks each page with flagged fields. A value with no match or an ambiguous match flags the row and shows the template's choices. In the row editor, choose a valid option. For a text-length or fit issue, edit the cell or apply the suggested minimum size when offered, then check the preview again.
4. Check the scope under **Download batch**. **All ready (N)** is the default. Check individual ready rows, or use **Select filtered ready** to select all ready matches across every queue page. **Selected only (K)** limits ZIP, merged PDF, preflight audit, and custody manifest to that selection. **Clear selection** empties the subset and disables its downloads. Choose **Use all ready** to return to the default. In **All ready** mode, the CSV and JSON audit still report the entire roster, including flagged rows.

After preflight, use **Longest name**, **Smallest font**, or **First flagged** above the live preview to jump to a row by its original roster number. **Longest name** checks mapped text values and mapped dropdown display labels. Open **Compare two rows** and choose **Row A** and **Row B** to inspect their pages side by side. The previews stack on a narrow screen. For a ready row, the filled preview reports the smallest rendered text size and the minimum clearance from rendered ink to its field edge when mapped text was drawn. Both measurements use points. For a flagged row, the preview shows the template with the affected fields marked and the preflight issues listed.

For an Excel workbook with more than one visible worksheet, use **Worksheet** in **Source files** to choose a tab. ArabiForm lists the exact names in workbook order and opens the first visible worksheet by default. Hidden worksheets are excluded. Switching tabs clears row edits, applied cleanup, and row selection, then checks the new worksheet. The PDF template and output settings carry over. Review the field mapping after switching.

The ZIP contains separate editable PDFs by default. Turn on **Flatten individual PDFs in ZIP (lock fields for print/mobile sharing)** in **Output settings** to make one flattened copy per row. The merged printable PDF combines flattened copies using the selected print layout. Editable copies keep unmapped values and appearances. Flattened copies carry the visible field appearances into the page and remove interactive form controls.

The **Print sheet estimate** in **Download batch** counts each PDF page as one sheet for single-sided printing. It uses the ready rows in the current export scope and includes all enabled cover pages, including index continuations. Eligible one-page templates show 1-up, 2-up and 4-up counts, with savings measured against 1-up. With a grouping column selected, check **Combined PDF** and **Split PDFs by group**. The estimate rounds up the record sheets separately for each group and adds each group's cover pages. With no ready rows in scope, the count is zero. [Sheet counting rules](docs/subsystems/pdf-engine.md#print-sheet-estimation)

**Group exports by a roster column**

1. In **Output settings**, choose a column such as `Branch` under **Group files by column**. The default is **None (single folder)**. When a saved grouping column is absent from the current worksheet, choose an available column or return to **None (single folder)**.
2. Review the folders and ready-row counts under **Download batch**. Empty or whitespace-only values go into `_Ungrouped`. Folder names retain Arabic and Latin text and are made safe for ZIP extraction. If different group values resolve to the same folder name, the later folders receive numeric suffixes. The individual ZIP uses paths such as `Riyadh/00123.pdf` and resolves filename collisions inside each folder. The `zipPath` field shows the planned path in the CSV and JSON preflight audits and the actual path in the standalone custody manifest after export.
3. Choose **Download Split Merged PDFs by Group (.zip)** for one printable PDF per group with ready rows in the current scope, such as `Riyadh-merged.pdf`. Each output can use the selected cover language, including **Bilingual (EN + AR)**, and the cover's counts and page ranges refer to that group. Enabled watermarks, local vector QR stamps, and 2-up or 4-up layouts apply to the record pages of eligible templates. The ZIP includes a root `batch-custody.json` with source fingerprints, scope, group names, original roster row numbers, and the path, byte length, and SHA-256 of each merged PDF. **Download Merged Printable PDF** still provides one combined file.

Use **Download Custody Manifest (.json)** in **Download batch** to save the full SHA-256 hashes of the original PDF template and CSV or Excel file. For Excel, the hash covers the entire workbook. With a single roster, the receipt adds `sheetName` with the exact worksheet name after you switch tabs, even if you return to the first visible tab. For the default tab in a single-roster batch, the workbook hash and the first-visible rule identify that sheet. A lookup join records both originals and both Excel tab choices. The receipt identifies the export scope and the original roster positions of the ready rows in scope, starting at 1. After a successful ZIP export, it records each PDF member's name, byte length, and hash. After a successful merged PDF export, it records the hash of that PDF. Download the receipt after the exports you want to compare and before changing the worksheet, selection, or output settings. Expand a source fingerprint to view or copy its full value. Use [Verify receipt](#verify-a-batch-receipt) to compare a delivered PDF or custody QR with the unsigned receipt.

The template inspector lists each field and its widgets, including page, rotation, usable width and height in points, and `/MaxLen` when set. Download the table as CSV to share with whoever prepares the roster. The Arabic and Latin capacity numbers come from shaping representative text with the bundled Noto Naskh Arabic and Noto Sans fonts at the current minimum font size. Arabic samples include diacritics. Text estimates count Unicode code points, including marks and spaces. Actual fit depends on the characters and their combinations. Preflight checks the actual values against every mapped widget.

The **Print-margin advisory** lists mapped widgets whose clearance from the nearest page edge is less than 9 pt (about 3.2 mm). It shows the field name, page, edge, and clearance in points after page rotation. Negative clearance means the widget extends past the edge. Turn on **9 pt margin guide** beside the preview zoom controls to see the inset on the current page. The advisory leaves exports available for ready rows. Check a sample on the printer you plan to use.

The queue shows the final filenames used in the ZIP and preflight audit. Each row keeps its assigned filename when you export a subset. Open **Filename adjusted** for the reason when a name was cleaned up, changed because Windows reserves it, or given a number to avoid a duplicate. Changing the filename pattern updates the queue immediately.

For a text field, choose **Virtual columns (computed locally)** to use the original roster position (`1`, `2`, …), a serial padded to at least four digits (`0001`, `0002`, …), or the local Gregorian date with Western digits (`2026-11-27`) or Arabic-Indic digits (`٢٠٢٦-١١-٢٧`). The date is captured when the roster loads. Filtering, flagged rows, and subset export leave the original numbering in place. Add text around the chosen field token with a format such as `CERT-{{PADDED_ROW_001}}`. The completed value goes through preflight for field length and fit.

In **PDF filename pattern**, use `[[@ROW_INDEX]]`, `[[@PADDED_ROW_001]]`, `[[@TODAY_ISO]]`, or `[[@TODAY_AR]]` for those four values. For example, `CERT-[[@PADDED_ROW_001]]-{{Name}}.pdf` combines a serial with the `Name` column. `{{PADDED_ROW_001}}` in a filename still refers to a roster column of that exact name.

Open **Shortcuts (?)**, or press `?` outside form fields. From outside a form field, `/` focuses search when the queue is visible. Use `↑` and `↓` with focus in the queue table to move through matching rows. `Esc` closes the shortcut dialog and returns focus to where you opened it. In a row editor, `Esc` restores the values from before that edit and returns focus to **Edit row**. The dialog lets you turn off single-character shortcuts for the current page.

To edit roster text in bulk, open **Clean & replace roster text** and select one or more columns. The preview shows the exact number of changed rows and cells and up to five before-and-after examples. Space cleanup is selected by default in the panel and only takes effect when you apply it. It trims and collapses whitespace, replaces non-breaking spaces with ordinary spaces, and removes U+200B and U+FEFF while keeping the Arabic joining controls ZWJ and ZWNJ. Turn on each letter or diacritic change separately. The options convert `أ/إ/آ` to `ا`, `ة` to `ه`, or `ى` to `ي`, or remove Arabic diacritics in U+064B–U+065F and U+0670. Find and replace matches literal text after the selected cleanup, with case matching enabled by default. An empty replacement deletes matches. **Undo last transform** restores the values from before the latest application, including earlier edits and leading zeros such as `00123`. Use it before making a new manual cell edit.

Use **Align** on a mapped text field to select **Auto**, **Right (RTL)**, **Left (LTR)**, or **Center**. Auto keeps the default placement. Right and Left place the rendered text at the chosen edge, and Center uses the actual width of its ink. Arabic and mixed-script shaping remain active with every setting.

Open **Text formatting** on a mapped text field. Under **Digits**, choose **Preserve** to keep the supplied digits, **٠١٢٣** for Eastern Arabic-Indic digits, or **0123** for Western digits. For example, map `00123` to both Notes and ID, choose **٠١٢٣** for Notes and **0123** for ID, and check `٠٠١٢٣` and `00123` in the preview. The rule converts digit characters before checking fit and saving the field value. It keeps leading zeros and applies only to that field. **Line height** offers 1×, 1.15× and 1.3× spacing for multiline text, and **Inner padding** offers 2, 4 or 6 pt or **Template default**. Preflight and PDF rendering use the same settings.

The Landscape Visitor Badge sample demonstrates the batch font-size suggestion. When preflight finds rows that can pass by lowering the minimum size, the button shows how many rows can benefit. Applying it rechecks the full batch. Review any flags that remain before export.

For an eligible one-page template, choose **2-up (2 records per sheet with cut marks)** or **4-Up A4 Grid (up to 75% savings)** under **Merged PDF sheet layout** in **Output settings**. Both layouts apply to the combined PDF and to each merged PDF in the split ZIP. ArabiForm chooses the A4 orientation that fits the largest uniformly scaled records within the margins and gutters. The 4-up grid places up to four records in two rows and two columns. Corner crop marks sit outside the record artwork, and **Center cut guides** adds optional center cutting lines in the gutters. Enabled watermarks, vector QR stamps, and approval seals scale with the record. Output dimensions depend on the scale, so check the cut size and readability on a test sheet.

By default, 4-up fills the slots in roster order across each sheet. Choose **Cut-and-stack order** to keep the original order after cutting a stack of sheets. Keep the sheets in PDF page order, cut the stack into four piles, and collect the piles from top left, top right, bottom left, then bottom right. Skip blank positions. For seven records, the two sheets carry 1, 3, 5, 7 and 2, 4, 6, blank, respectively. Check the printed stack before cutting. Four full slots per sheet use 75% less paper than 1-up for the same one-page records with the cover off. Incomplete sheets, cover pages and separate groups can reduce the savings.

The default is **1-up (standard)**. The browser uses 1-up for multi-page templates. A requested 2-up or 4-up export stops if imposition would drop a visible printable annotation. Use 1-up for that file.

For a print index, turn on **Include printable cover sheet in Merged PDF** under **Output settings**. The cover starts off. Under **Cover sheet language**, choose **Match page** (the default), **English**, **العربية**, or **Bilingual (EN + AR)**. **Match page** uses an English cover when the interface is in Simplified Chinese. The bilingual cover shows English and Arabic headings and batch statistics side by side on the first page, with one shared index. The cover shows the local export date, template filename, and minimum font size and font mode from preflight. **Ready** counts the rows included in the file, **Flagged** counts rows needing review across the roster, and **Skipped** counts every row left out. The index lists each printed row's original queue number, final filename, and actual page range, including any continuation pages in the numbering.

With 2-up or 4-up, the cover index assigns each record its actual sheet number, including in cut-and-stack order. For example, with one cover page and three records at 2-up, the first two records point to sheet 2 and the third points to sheet 3.

To print short source fingerprints at the bottom of the cover, turn on **Include source fingerprints on cover sheet** after enabling the cover. Each fingerprint shows the first 12 hexadecimal characters. The option starts off and applies in the current tab. Use the full hashes in the JSON receipt to verify file bytes.

In **Output settings**, use **Print watermark (optional)** to choose `DRAFT`, `CONFIDENTIAL`, `مسودة`, `سري`, or custom text up to 32 characters. The default is **None**. Choose −45°, 0°, or 45° and adjust the opacity from 10% to 25%. An enabled stamp starts at 45° and 14% opacity. ArabiForm checks that its bundled fonts can render the stamp before exporting. The stamp applies to form pages in the merged printable PDF and flattened PDFs in ZIP.

Open **Print QR stamp (optional)** in **Output settings**, choose a corner, and enter a pattern such as `CERT-{{ID}}` or `CERT-[[@PADDED_ROW_001]]`. The live preview follows the selected row and uses its current cell values, including edits. The default size is 48 pt. The 36–72 pt white square includes the four-module quiet zone and stays 9 pt from the two edges at the chosen corner. The stamp appears on each record page of the merged printable PDF and flattened PDFs in ZIP. Choose **None** to turn it off.

Keep the resolved text within 106 bytes for ASCII or 105 UTF-8 bytes if it contains non-ASCII text. A missing or malformed token, empty payload, invalid Unicode, or overlap with a visible form field blocks the requested stamped export. The stamp carries the resolved text in the QR itself.

To make a QR verifiable against the batch receipt, select a corner and enable **Use custody QR record**. The stamp then carries a source digest prefix and the original roster row number. It carries no roster cell values. After exporting, save the custody manifest alongside the stamped files. The mode starts off. Existing custom QR patterns and saved settings continue to work.

Print-locked refers to removing the interactive form controls. The resulting files are ordinary PDFs and can still be modified with PDF-editing tools. If a visible field lacks a usable saved appearance, use the editable ZIP or a template with saved appearances. Before sending or printing a batch, open a test copy in the actual viewer or sharing app and check the Arabic text, selections, and page order. PDF.js and PyMuPDF checks cover specific files and display paths. A handoff through iOS, macOS Preview, WhatsApp, or a printer needs its own check.

Keep IDs such as `00123` stored as text. Check the source warnings for numeric Excel cells that may already have lost digits or leading zeros. For a mapped formula cell, ArabiForm uses the result cached in the workbook, or a blank value if the cache is missing. Review the warning and recalculate the workbook or replace the formula with a verified value before printing.

Under **Output settings**, keep the bundled Noto fonts or choose a local file with **Custom font (.ttf / .otf)**. The workbench flags fields whose text needs glyphs missing from the selected font. Review the actual PDF preview for each new template and font. **Clear** switches back to the bundled font setting. Font bytes stay in the current tab during processing and can be embedded in the PDFs you generate.

Export a local JSON mapping preset to reuse field mappings, the filename pattern, the minimum font size, the bundled font setting, and the output options. A seal from the library uses mapping preset version 14. Other settings retain their existing version selection, including version 13 for active data validation, 12 for 4-up settings, and 11 for active conditional rules when 4-up settings are absent. Versions 1–13 still load, including the earlier approval seal with a fixed issue date. Presets recalculate virtual dates when the roster loads. After importing, select a custom font again if you need one. [Preset versions and defaults](docs/subsystems/web-preview-seo.md#workbench-ux-standards)

Use **Save Draft (.json)** to keep inline edits, changes from roster cleanup, cleanup summaries, field mapping, and output settings in a local file. This includes data validation, conditional rules, virtual mappings, text formatting, the watermark, the QR stamp, the approval seal, the cover language, the merged PDF sheet layout, and the grouping column. To reopen the draft, select the same PDF and roster files, the same worksheet for Excel, and the same custom font file if used. Then choose **Load Draft (.json)**. ArabiForm checks the original file bytes and the exact worksheet name and reports a mismatch before applying any draft changes. The draft can contain roster cell values. It is stored as the JSON file you save, without a cloud copy or a copy in browser storage.

The workbench displays mixed-script filenames such as `00001-ليلى حسن.pdf` with `.pdf` at the right edge. In the Arabic **Source files** card, the roster hint displays `.xlsx` with the dot on the left. Fill requires supported interactive fields and blocks XFA, signed, and encrypted PDFs.

A local Web Worker runs preflight and assembles ZIP and printable PDF exports in the background. Preflight checks rows in groups of 25. Export renders and consumes row PDFs one at a time and reports progress by row. **Cancel batch** stops the active worker. **Resume batch** rechecks the loaded files and edits. Browsers without Web Worker support use the local synchronous renderer. Processing keeps intermediate row PDFs bounded, while the final ZIP or PDF still needs to fit in browser memory. Template complexity, page count, and output size affect memory use. [Worker lifecycle](docs/subsystems/web-preview-seo.md#workbench-ux-standards)

On `/arabic-pdf-form-filler` and `/ar/pdf-mail-merge`, compare a clipped baseline with placement based on the visible boundaries of the letters and marks in the synthetic specimen `بَنِي يَمَن / سَلْمَى بِنْت يَاسِين`. Check your own text in the PDF preview.

See the workbench with synthetic data on [desktop](docs/reports/screenshots/m3/desktop-m3-mixed-widgets.png) and [mobile](docs/reports/screenshots/m3/mobile-m3-mixed.png), the [custom-font controls](docs/reports/screenshots/m3/desktop-m3-custom-font.png), and the [synthetic demo walkthrough](docs/launch/demo-walkthrough.md).

### Archive paths and filenames

In **Fill PDFs**, enable **Use custom archive paths** under **Output settings**. Add column tokens to a relative folder template such as `{{Department}}/{{Date}}` and use a PDF filename pattern such as `{{ID}}_{{Name}}.pdf`. This can yield `Riyadh/2026-11-29/00123_نور.pdf`. Use exact roster column names and up to four folder levels. Leave the folder pattern blank for the ZIP root. Set **Group files by column** to **None** when using custom paths. Use column grouping to download split merged print PDFs.

- **Preserve Arabic** (`preserve-arabic`) retains Arabic and other permitted Unicode in NFC form. **ASCII-safe** (`ascii-safe`) transliterates Arabic and restricts each path component to safe ASCII. Text IDs such as `00123` keep their leading zeros.
- Review the first five planned ZIP paths and the count of adjusted paths before exporting. Unsafe characters and reserved names are cleaned up, and case-insensitive collisions add `_02`, `_03`, and so on. Each full member path fits within 180 UTF-16 code units, including `.pdf`.
- Version 16 mapping presets save the new settings. Versions 1–15 still load with their original naming and grouping rules. Preflight JSON and the custody manifest record `plannedArchivePaths` and `pathSanitizations` when the studio is active. [Path rules and receipt fields](docs/subsystems/pdf-engine.md#archive-path-planning)

### Join a lookup table

1. In **Fill PDFs**, add your primary CSV or Excel roster. Open **Attach lookup table (CSV/XLSX)** in the roster panel and choose the second file. For a walkthrough with fictional data, choose **Synthetic Bilingual HR Employees + Departments Lookup Demo**.
2. For Excel, select the exact visible worksheet in each workbook. The first visible tab opens by default. Choose **Primary Key** and **Lookup Key**. For example, join `DeptCode` in the employee roster to `Code` in the department table. Keys match as exact strings, including case, whitespace, leading zeros, and Unicode characters. `001` and `1` are distinct. Store identifiers as text in Excel to preserve their digits in the file.
3. Review the match rate and row alerts. A repeated key anywhere in the lookup table holds the whole batch, even if no primary row uses that key. Correct the lookup file at the reported source rows and select it again. An unmatched primary row also holds the batch by default. Choose **Allow blank joined fields** only if blank lookup values are acceptable. The primary rows remain in the batch and the preflight audit records `unmatchedKeysCount`.
4. Map the joined columns in **Field mapping**, preview the affected rows, and check preflight before export. The join preserves the primary row order and source values. Lookup columns other than the key use a reserved prefix such as `Lookup.Department`. If a generated header collides with a primary header, the join tries `Lookup2.`, then `Lookup3.`, and so on.

The custody manifest and print-shop certificate record SHA-256 hashes for both original files and the exact selected worksheet names for Excel. Each hash covers the entire workbook. [Custody fields](docs/subsystems/pdf-engine.md#custody-manifest) · [Print-shop certificate](#print-shop-certificate) · [Offline lookup commands](docs/subsystems/cli-automation.md#lookup-table-walkthrough--تجربة-ربط-جدول-البحث)

Use **Remove lookup table** before saving or loading a local batch draft.

### Approval seal library

1. In **Fill PDFs** on `/` or `/ar/pdf-mail-merge`, load a template and roster and select a ready row. Open **Official approval seal (optional)** in **Output settings**. Choose **APPROVED / معتمد**, **CONFIDENTIAL / سري للغاية**, **DRAFT / مسودة**, **PAID / مدفوع**, or **CERTIFIED COPY / صورة طبق الأصل**.
2. To customize a seal, edit its Arabic primary line and English secondary line. Choose a double rectangular border, rounded badge, or circular ring, and select deep navy, forest green, crimson red, or charcoal ink. Choose a page corner and optionally add the date or batch ID. Each label allows up to 32 Unicode code points. The optional subline is filled from the current run.
3. Check the selected row's PDF preview. A message identifies a seal that is too large for the page, has text that cannot fit, or overlaps a visible field or QR stamp. Move the seal or QR to another corner, adjust the seal, or turn it off before exporting the print files.
4. Use **Export Seal Preset (.json)** to save the seal as a version 1 file. In another batch in either language, use **Import Seal Preset (.json)** to load it and check its placement against the new template.

The seal is vector page artwork on the record pages of flattened ZIP members and merged printable PDFs, including split, 2-up and 4-up output. Editable ZIPs and print covers are outside that scope. A digital signature or proof of issuer identity requires separate evidence. [Version 1 seal format and placement checks](docs/subsystems/pdf-engine.md#approval-seal-presets) · [Offline CLI example](docs/subsystems/cli-automation.md#approval-seal-walkthrough--تجربة-أختام-الاعتماد)

For a seal with a fixed issue date, use **Add official approval seal** and enter both labels and the date as `YYYY-MM-DD`. Save this setting with a mapping preset or batch draft.

### Offline email drafts

1. In **Fill PDFs**, load the roster, finish preflight, and check whether the scope is **All ready** or **Selected only**. Under **Output settings**, open **Email drafts (.eml)** and choose a **Recipient email column** from the active sheet.
2. Enter **Subject** and **Message**, for example `Certificate / شهادة — {{Name}}`. A token such as `{{Name}}` inserts the current value under that exact column header once. Text coming from a cell is used literally, even if it contains another token. Message text can span multiple lines. Each ready row in scope needs one plain ASCII address such as `layla@example.test`. Missing or malformed recipients, display names, address lists, unknown or malformed tokens, and carriage returns or line feeds in recipients, subjects or attachment filenames block the entire draft pack. Fix the named row or setting and retry.
3. Download **Offline Email Drafts (.zip)**. Each ready row in scope has one `.eml` with one **To** address and the PDF bytes for that row’s current individual ZIP variant, editable or flattened. The ZIP includes the dispatch ledger as CSV and JSON and a custody manifest for the attached PDFs. Use **Dispatch Ledger (.csv)** for a separate copy. The ledger records the original roster row number, recipient, attached filename and SHA-256 of the PDF and draft.
4. Unzip on a trusted device. Match the draft’s recipient and attachment to the ledger, then open or import the draft in your email client. Client handling of `.eml` varies. Check that your client shows an editable draft with the expected attachment before sending. ArabiForm builds files locally without SMTP, mail-provider authorization or automatic sending.

Treat the ZIP and both ledgers as sensitive. They contain recipient addresses, and the drafts also contain message text and the attached PDF. [Dispatch format](docs/subsystems/pdf-engine.md#offline-email-dispatch-pack) · [CLI example with optional Cc](docs/subsystems/cli-automation.md#email-drafts-and-review-masks--مسودات-البريد-وحجب-القيم)

### Redacted review copies

Open **Redacted review** in **Output settings**. Under **Mask for review**, choose **Keep last 4** or **Full mask** for each mapped text field that needs protection. Check the live PDF preview, then export the review copies. **Keep last 4** turns `0012345678` into `******5678`; values of four or fewer graphemes are masked in full. A grapheme is a perceived character, such as an Arabic letter with its combining marks. **Full mask** replaces each grapheme with one ASCII `*`, and empty values stay empty. The mask applies before numeral formatting, shaping, and fit checks. Choose **None** when preparing originals. Review masks are session settings, outside saved mapping presets and batch drafts.

The custody manifest records `redactedReview: true` and the names of fields actually masked in the exported scope. The mask covers the selected PDF fields. Source files, row editing and independently mapped or existing template content can still contain the original data. Keep review filenames free of sensitive values. If the filename pattern uses a protected column, ArabiForm assigns names such as `row-0002.pdf`. Choose other columns for grouping, custom QR text and email recipients or tokens if they reuse a protected column. Review static artwork, other fields, filenames, stamps, messages and any companion files before sharing. [Review mask contract](docs/subsystems/pdf-engine.md#redacted-review-copies)

### Monochrome print proof

1. In **Fill PDFs**, choose a ready row and turn on **Grayscale print proof** in the PDF preview to see the active page in grayscale. The switch affects what you see on the canvas.
2. In **Output settings**, select **Emit DeviceGray monochrome print PDFs** to change what ArabiForm draws in the exported files. Mapped text and QR stamps appear black on white (21:1 nominal contrast). Approval seals use black, and watermarks, covers, and trim marks also use DeviceGray. Original template artwork and reused field appearances can still contain color.

The output choice is stored in version 15 mapping presets when enabled, and in local batch drafts. Versions 1–14 load with color output. The custody manifest and, for the combined merged PDF, the print-shop certificate can record the proof for the generated drawing. The ratios describe colors against white. Inspect a test print to check the actual result on the intended printer and paper. [PDF drawing and proof fields](docs/subsystems/pdf-engine.md#monochrome-print)

### Print-shop certificate

After preflight, use **Download Print-Shop Certificate (.pdf)** to save `print-shop-certificate.pdf`, a separate, one-page English and Arabic receipt for the current combined merged print PDF. Keep the ready selection and output settings in place while saving the certificate and `arabiform-merged.pdf` through **Download Merged Printable PDF**. Either download order uses the same merged bytes. The receipt lists filenames and full SHA-256 hashes for the original template, roster and merged output, the included and excluded row counts, the layout, sheet and cover counts, the embedded font inventory, and the smallest rendered size of mapped text after scaling, where measured.

If the bundled fonts cannot draw a filename, the printed page shows a placeholder. The certificate's PDF properties preserve the exact names and embedded font list as JSON in the **Subject** field. Use the full SHA-256 digest on the page to identify the file by its bytes.

“0 clipped fields verified” refers to the ink-fit checks for mapped text in the ready rows included in that PDF. Other rows can still be excluded. The unsigned receipt lets the print shop compare the received merged file's SHA-256 with its recorded digest. Original artwork, trimming, printer output, and issuer identity require separate checks. The receipt is available for successful combined exports with at least one ready row. It is separate from the split PDFs and the custody JSON.

### Pre-export health check

1. In **Fill PDFs**, open **Check Before Export** in the toolbar. From an empty Fill workbench, choose **Load Mixed Arabic-English Stress Sample** to explore both checks with fictional data.
2. Open **Print Safety** to see the trim line, bleed boundary and safe-area guides over the PDF preview. The safe margin is measured inside the trim line, with a default of 5 mm and a range of 3–15 mm. A measurement next to a flagged item shows how many millimeters it falls short of the selected margin on that edge.
3. Open **Arabic-English Text Check** to find issues by row and field. It checks hidden direction marks, phones and IBANs, decimal prices and currencies, signed numbers and percentages, dates, SKUs, links and emails, brackets and quotes, mixed digit styles, and Arabic vowel marks (tashkeel).
4. Reviewing findings leaves the values in place. Choose **Fix All Safe Issues** to apply the supported direction fixes and see how many cells changed. Digits, amounts, leading zeros and SKU characters stay as entered. Review any findings that remain, then use **Download Pre-Flight Audit (.json)** or **Download Pre-Flight Audit (.csv)**. The JSON fingerprints the original inputs by SHA-256 even after cleanup.

Green means the current checks found no issues, Yellow flags review items, and Red flags serious findings to resolve before handoff. These lights guide review. Fill separately enforces PDF intake and row readiness. Confirm the required trim and bleed with your print shop and proof the finished file there, including artwork coverage past the trim line and color settings.

The v3.6.0 headless helper can prepare a shareable before-and-after BiDi and print summary as offline HTML or JSON. Use the workbench steps above for the existing Pre-Flight Audit downloads. [Diagnostic summary contract](docs/subsystems/commercial-and-seo.md#diagnostic-summary-exports)

[Print and text checks](docs/subsystems/pdf-engine.md#dual-preflight-inspector) · [Offline command and audit](docs/subsystems/cli-automation.md#dual-preflight-walkthrough)

### Data validation

In **Field mapping**, open **Data validation** and select **Add validation rule**. Choose a roster column and rule, then select **Apply rule**. You can validate columns that the PDF does not use. Each active rule checks the current cell value after edits or cleanup and before PDF formatting. When a saved rule's exact column header is missing or renamed, its rows stay flagged until you restore the header or update the rule.

| Rule | What passes |
| --- | --- |
| **Required** | A value containing something besides whitespace. |
| **IBAN (Mod-97)** | Uppercase ASCII letters and ASCII digits, with the supported country's length and format and a valid ISO 13616 checksum. Ordinary display spaces are ignored during validation and kept in the value. A checksum-valid value is held for review if another valid value results from swapping two different adjacent characters. |
| **ISO Date** | A real Gregorian date written with ASCII digits as `YYYY-MM-DD`, such as `2024-02-29`. `2026-02-29` and `2026-04-31` fail. |
| **Exact digits** | The specified count of 1–32 ASCII digits with no spaces or separators. `0012345678` has ten digits. Keep IDs as text to preserve leading zeros. |
| **Email** | One plain ASCII email address, without line breaks, a display name, or a list of recipients. |
| **Allowed list** | A case-sensitive match with a value on the list. Enter one value per line. Choose **Ignore leading and trailing whitespace** to match after trimming. |

Open **Try Synthetic GCC Payroll / IBAN Demo** to replace the current files and settings with one ready row and two flagged fictional rows. In the review queue, edit row 2's `IBAN` from `SA31 0000 0000 0000 0001 0002` to `SA31 0000 0000 0000 0001 0001` and row 3's `Effective Date` from `2026-02-29` to `2026-02-28`. Select **Done editing** and check that the row becomes ready. A flagged row stays out of the PDFs. The CSV and JSON preflight audits identify the original row, exact column, rule, and reason. [Rule and audit details](docs/subsystems/roster-mapper.md#roster-schema-validation) · [Synthetic CLI walkthrough](docs/subsystems/cli-automation.md#roster-validation-walkthrough--تجربة-التحقق-من-بيانات-الجدول)

### Conditional rules

In **Field mapping**, open **Conditional rules** and choose **Add rule**. Pick a mapped PDF field, a roster column, and a condition. Set or clear text, check or uncheck a checkbox, or choose an option already present in a dropdown or radio group. For each row and field, the first matching rule wins. Move a rule up to give it priority. If no rule matches, the field uses its mapped value.

Text comparisons are literal and case-sensitive. A blank test includes cells that contain only whitespace. Numeric comparisons trim surrounding whitespace and compare decimal values exactly. Only numeric cells can satisfy those comparisons. Rules use the current roster values, including inline edits and cleanup. In a text action, a token such as `{{Role}}` inserts the value from the exact roster header once. The new text goes through numeral formatting, the PDF character limit, and the same glyph and fit checks as directly mapped text.

Choose **Try Synthetic VIP/Standard Example** to load two fictional rows. The `VIP` row fills `Name` with `كبار الشخصيات / VIP` and checks `Consent`. The `Standard` row keeps its mapped name and its unchecked consent box. See each rule’s matched-row count and select a row to inspect the PDF preview. The CSV and JSON preflight audits record which rules applied in `ruleApplied`. [CLI example with a version 11 preset](docs/subsystems/cli-automation.md#conditional-rule-walkthrough--تجربة-القواعد-الشرطية)

## Automate batches from the terminal

Use Node.js 24 and its bundled npm. From the source checkout, install dependencies with `npm ci --ignore-scripts`. Setup can use the npm registry or a prepared cache. The CLI processes your files offline after setup, using the bundled Noto fonts and the workbench's PDF engines.

```sh
npm run arabiform-cli -- --mode studio --template certificate-bilingual --out-dir ./arabiform-demo/starter
```

`studio` creates an editable bilingual template and a matching synthetic CSV. Run `preflight` to check a CSV or Excel batch and write diagnostics, `fill` to write editable and flattened ZIPs plus a merged print PDF, `packet` to assemble two to four templates into one flattened PDF per ready recipient, `extract` to read saved form values from 1–200 PDFs, or `verify` to compare PDF bytes or a custody QR record with an unsigned batch receipt. Use `diff-template` to compare template revisions and optionally migrate a saved preset.

Run `npm --silent run arabiform-cli -- --mode tafqeet --amount 299.50 --currency SAR` to convert one amount to Arabic words. An invalid amount or currency returns exit `2`. Use `--mode studio --starter-template attendance-sheet --out-dir ./arabiform-demo/attendance` to generate an attendance PDF and matching synthetic CSV locally. The same option accepts `leave-request`, `eosb-settlement`, `delivery-note`, `purchase-order`, and `salary-payslip`. [Generation and fill commands for all ten MENA starters](docs/subsystems/cli-automation.md#tafqeet-and-mena-starter-walkthrough)

Use `--mode saudi-eosb --monthly-wage 5000.00 --start-date 2020-01-01 --end-date 2026-01-01 --reason resignation` to estimate a payout. Add `--out-dir` to write a prefilled settlement CSV. Use `--mode hijri-date --gregorian 2024-02-29` for date conversion, or pass `--hijri 1448-09-15` to convert from Hijri. Both modes print JSON. [Offline calculator commands](docs/subsystems/cli-automation.md#saudi-end-of-service-and-hijri-date-walkthrough)

For a Nitaqat planning estimate, run `npm --silent run arabiform-cli -- --mode saudi-nitaqat --saudi-count 8 --non-saudi-count 12 --target-bps 3000 --out-dir ./arabiform-demo/nitaqat`. This writes a summary PDF and CSV and prints the estimate as JSON. [Weighted inputs, output names and exit codes](docs/subsystems/cli-automation.md#saudi-nitaqat-walkthrough)

With a MENA starter loaded, open **Starter CLI recipe** under **Local CLI command**. Choose your shell, review the template, roster path, supported field tokens and output name, then copy or save the command. Run it from your local source checkout using the installed dependencies and supply the local roster. Export a mapping preset for a job that uses browser-specific mappings or settings. [Recipe setup, limitations and runnable examples](docs/subsystems/cli-automation.md#starter-cli-recipes)

Use `--mode statement-pack --roster <csv-or-xlsx> --out-dir <dir>` for itemized, bilingual statements. Exit `0` writes all three outputs. Exit `2` reports a held pack with zero files written. Exit `1` indicates invalid arguments or a file I/O error. [Synthetic statement command and optional flags](docs/subsystems/cli-automation.md#statement-pack-walkthrough--تجربة-حزمة-الكشوف-المفصلة)

Use `--mode inspect-prepress --template <pdf> --data <csv-or-xlsx> --out-dir <dir>` for a local print and mixed-text audit. A completed inspection exits `0` by default. Add `--strict-prepress` to return `2` if Red or Yellow findings remain after any requested `--clean-bidi`. The reports are written in both cases. [Synthetic examples and output files](docs/subsystems/cli-automation.md#dual-preflight-walkthrough)

For a single-roster fill, export a mapping preset and open **Local CLI command** to copy a strict fill command with the current settings. Pass the JSON with `--preset` to reuse data validation, conditional rules, text formatting and saved print options. `fill --strict` blocks the entire fill export when a row fails. Exit `0` means clean, `2` means flagged or blocked, and `1` means usage or file I/O error. A `packet` run can exit `2` with files for the ready recipients. A `diff-template` run can exit `2` for structural changes while still writing the reports and a valid migrated preset. [CLI walkthrough, options, and output files](docs/subsystems/cli-automation.md)

Use `fill --seal-preset approved` for a built-in approval seal, or supply a seal JSON path in place of `approved`. The explicit seal replaces any seal from `--preset` for that run. Invalid seal content or a placement conflict exits `2` before any batch files are written. [Bilingual seal examples](docs/subsystems/cli-automation.md#approval-seal-walkthrough--تجربة-أختام-الاعتماد)

Use `fill --imposition 4-up --print-certificate` for the merged A4 grid and its separate print-shop certificate. [Synthetic visitor badge example](docs/subsystems/cli-automation.md#4-up-print-shop-walkthrough--تجربة-الطباعة-بأربعة-سجلات-لكل-ورقة)

Add `--monochrome-print` in `--mode fill` or `--mode packet` to draw ArabiForm-generated content in DeviceGray. [Offline fill and packet examples](docs/subsystems/cli-automation.md#monochrome-print-walkthrough--تجربة-الطباعة-بتدرجات-الرمادي)

Use `fill --dispatch-eml` with a recipient column, subject and body templates to add the draft ZIP and both ledgers. Use `--redact-field` with `preflight` or `fill` to check and apply review masks for the current run. [CLI examples for drafts and masks](docs/subsystems/cli-automation.md#email-drafts-and-review-masks--مسودات-البريد-وحجب-القيم)

Use `--mode diff-batch --previous <old.zip> --next <new.zip> --out-dir <dir>` to compare two PDF archives and write the four delta reprint artifacts. Exit `0` means that the comparison completed, including when changes were found. Exit `2` means that an archive or its PDFs were rejected. [Synthetic batch comparison command](docs/subsystems/cli-automation.md#batch-comparison-walkthrough--تجربة-مقارنة-الدفعات)

Use `--mode merge-ledgers` with `--manifest <path>` repeated 2–12 times and `--out-dir <dir>` to consolidate custody receipts. Add `--require-single-template` to hold on template hash differences and `--strict-collisions` to hold on cross-batch record collisions. Exit `0` writes all four files and can include warnings. Exit `2` holds the export and writes no master files. [Ledger command and exit codes](docs/subsystems/cli-automation.md#ledger-consolidation-walkthrough)

In `preflight`, `fill`, or `packet`, pass `--lookup-table <csv-or-xlsx>` with `--join-primary-key <header>` and `--join-lookup-key <header>`. Use `--lookup-sheet <name>` to select the exact visible lookup worksheet and `--allow-unmatched-lookup` to leave unmatched lookup values blank and count them in the audit. A join blocked by duplicate or unmatched keys exits `2` before any PDFs or ZIPs are written. [Commands and receipt fields](docs/subsystems/cli-automation.md#lookup-table-walkthrough--تجربة-ربط-جدول-البحث)

In `preflight`, `fill`, or `packet`, use `--folder-pattern '{{Department}}/{{Date}}'` and `--filename-mode preserve-arabic` or `--filename-mode ascii-safe`. An invalid template such as `../{{Department}}` exits `2` and writes zero files. [Archive path commands](docs/subsystems/cli-automation.md#archive-path-walkthrough--تجربة-مسارات-الأرشيف)

## Run and verify locally

CI uses Node.js 24, Python 3.13, and `PyMuPDF==1.26.7`. From the repository root, install dependencies and run the CI checks.

```sh
npm ci --ignore-scripts
python -m pip install PyMuPDF==1.26.7
npm run typecheck
npm test
npm run test:fuzz
npm run generate:fixtures -- --check
npm run verify:pixels
npm run build
npm run verify:release
```

The committed synthetic PDFs, CSV, and workbook support offline testing after install. The fixture check compares generated bytes against the tracked copies. See the [fixture guide](fixtures/README.md) for cases and optional public blank-template checks.

For a local run, use `npm run dev`. Use `npm run preview` after a build to serve the production headers at `http://127.0.0.1:4173`. Run `npm run test:e2e` with Microsoft Edge installed. The Edge suite is separate from the CI checks above and uses the installed browser.

The seeded fuzz tests cover roster parsing, worksheet selection, field design, form filling and extraction, mixed-direction text, archive paths, fonts, print layout, stamps, custody hashes and consolidation, CLI input and failure paths, statement grouping and pagination, exact Tafqeet amounts, service-year thresholds, and Hijri date round trips. A11 acceptance requires at least 87,000 accepted deterministic cases with zero discards or crashes, including weighted ratio boundaries and CLI recipe quoting. The 4× PyMuPDF check covers all ten MENA starters. Inspect a test export with your own data, PDF viewer and printer before printing a batch.

For Windows development, keep the checkout, worktrees, dependencies, and Python environment on `D:`. Direct npm and pip caches to `D:\cache\arabiform\npm` and `D:\cache\arabiform\pip` with their `--cache` and `--cache-dir` flags. Point the local session’s `TEMP` and `TMP` to an existing `D:` directory. If you need a Playwright browser cache, set `PLAYWRIGHT_BROWSERS_PATH=D:\cache\ms-playwright`.

## Static build

`npm run build` writes 18 static routes to `dist/` along with local assets, a sitemap, `robots.txt`, Cloudflare Pages `_headers` and `_redirects`, and license notices. Cloudflare Pages and local production preview redirect `/ar` and `/ar/` to `/ar/pdf-mail-merge`.

- `/`
- `/arabic-pdf-form-filler`
- `/ar/pdf-mail-merge`
- `/arabic-pdf-bidi-preflight`
- `/ar/arabic-pdf-bidi-preflight`
- `/preserve-leading-zeros-pdf`
- `/privacy-and-proof`

These Arabic feature page paths are relative to the mount.

- Tafqeet amount converter `ar/tafqeet-numbers-to-arabic-words/`
- Cash receipt and payment voucher `ar/arabic-receipt-voucher-pdf/`
- Tax invoice and quotation `ar/arabic-tax-invoice-quote-pdf/`
- Employee attendance and leave requests `ar/arabic-hr-attendance-leave-pdf/`
- Saudi end-of-service estimator `ar/saudi-end-of-service-calculator-pdf/`
- Hijri–Gregorian date converter `ar/hijri-gregorian-date-converter-pdf/`
- Saudi Nitaqat ratio estimator `ar/saudi-nitaqat-calculator/`
- Purchase order and salary payslip `ar/arabic-purchase-order-payslip-pdf/`
- Appreciation and completion certificates `ar/arabic-appreciation-certificate-pdf/`
- Saudi payroll and GOSI guide `ar/saudi-payroll-gosi-payslip-pdf/`
- Create a fillable PDF from a template or scan `ar/arabic-custom-pdf-form-builder/`

The nine informational guides use static HTML with no JavaScript or inline styles. To reach the custom PDF guide in the local preview, follow the Arabic workbench link in the home footer, then choose «إنشاء نموذج PDF قابل للتعبئة بالعربية». The guide opens the Arabic home at `?lang=ar` within the same mount. Simplified Chinese is a workbench language selected in the header.

Set `SITE_URL` to the public HTTPS origin (scheme and host only) and `VITE_BASE` to the path where `dist/` will be served. The default base is `/`. Run a separate build and strict release check for `/`, `/arabiform/` and `/tools/arabiform/`, with the same origin and base for each build and verification pair. The gate rejects mismatched metadata or an `https://arabiform.example` fallback. Workbenches have a cold-entry limit of 6,500 raw bytes and 2,600 gzip bytes at all three mounts. The workbench, PDF, CJK embedding font, HarfBuzz and QR code load locally when an action needs them. Each page has its own canonical. Both landing pairs link back to each other as `en` and `ar`, with English as `x-default`. [Commercial and SEO contract](docs/subsystems/commercial-and-seo.md)

| Public URL | `SITE_URL` | `VITE_BASE` |
| --- | --- | --- |
| `https://otiapois.github.io/arabiform/` | `https://otiapois.github.io` | `/arabiform/` |
| `https://www.smartbiocreator.top/tools/arabiform/` | `https://www.smartbiocreator.top` | `/tools/arabiform/` |

```sh
export SITE_URL=https://otiapois.github.io VITE_BASE=/arabiform/
npm run build && npm run verify:release -- --strict-origin "$SITE_URL"
```

In the `otiapois/arabiform` repository, set **Settings → Pages → Source** to **GitHub Actions** to use the [Pages workflow](.github/workflows/pages.yml). The workflow builds and verifies the subpath bundle on pushes to `main` or manual runs from `main`, then deploys `dist/` through the `github-pages` environment. The Arabic workbench uses `/arabiform/ar/pdf-mail-merge/`. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Keep `VITE_BASE` set for `npm run preview` to serve the bundle at its configured mount. Subpath pages declare a content security policy in their HTML. Cloudflare Pages and local preview apply the additional HTTP response-header protections from `_headers`. Configure equivalent response headers on any other host that supports them. [PowerShell and POSIX release commands](docs/launch/cloudflare-pages-7day-launch.md#strict-origin-build)

See the [Cloudflare Pages checklist](docs/launch/cloudflare-pages-7day-launch.md), [bilingual changelog](CHANGELOG.md), [project instructions](AGENTS.md), [subsystems](docs/subsystems/README.md), [code standards](docs/code-standards.md), [lessons](LESSONS.md), [v4.0.0 A11 brief](docs/tasks/A11-arabiform-nitaqat-10templates-and-cli-recipes.md), [v3.9.0 A9 brief](docs/tasks/A9-arabiform-saudi-eosb-hijri-and-starters.md), [v3.8.0 A7 brief](docs/tasks/A7-arabiform-worker-batch-and-trilingual-ui.md), [v3.7.0 A5 brief](docs/tasks/A5-arabiform-tafqeet-and-mena-starter-templates.md), [v3.6.0 A2 brief](docs/tasks/A2-arabiform-seo-slimdown-monetization.md), and [earlier milestone briefs](docs/tasks/). [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)

## العربية

[English](#arabiform) · **العربية** · [简体中文](README.zh-CN.md)

**تعبئة وإنشاء نماذج PDF التجارية بالعربية والإنجليزية والصينية المبسّطة، وتعبئة دفعات Excel/CSV، وتشغيل حاسبات نهاية الخدمة والتفقيط ونطاقات محليًا 100% داخل المتصفح (`connect-src 'none'`، `5,989 B` JavaScript أولي، صفر رفع ملفات، مفتوح المصدر بترخيص MIT).**

[افتح تعبئة وإنشاء نماذج PDF (العربية)](https://otiapois.github.io/arabiform/?lang=ar) · [واجهة الأدوات الكاملة (`?mode=advanced`)](https://otiapois.github.io/arabiform/?mode=advanced&lang=ar) · [مرآة SmartBio](https://www.smartbiocreator.top/tools/arabiform/?lang=ar)

**الجديد في v4.5.0.** حزمة تقوية عابرة للجهات تؤكّد إغلاق ملاحظات R1 الـ 15 وتضيف 6 إصلاحات حدّية (إبطال تنزيل الدفعة القديم أثناء تبديل PDF، وتأكيد مطابقة الأعمدة المقترحة، وإعادة اختيار ملف الختم نفسه، وإلغاء ZIP عند مغادرة التبويب، وتضمين خط CJK سليم لملفات PDF المختلطة بالعربية والصينية دون مربّعات ناقصة). يُطلق تاسع دليل عربي ثابت بـ `0 B` JavaScript على [إنشاء قالب PDF مخصّص وتعبئته](https://otiapois.github.io/arabiform/ar/arabic-custom-pdf-form-builder/) (18 مسارًا، 9 أدلة بـ `0 B` JS، ثبات الحجم `5,989 B / 2,436 B` gz، و**624** Vitest و**107,171** fuzz و**364/364** Edge). [تقرير R2](docs/reports/R2-AF-HARDEN-verification.md) · [سجل التغييرات](CHANGELOG.md#ملخص-بالعربية)

**في v4.4.1.** حزمة تقوية للأمان والدقّة والخصوصية تغلق 15 ملاحظة مراجعة عميقة (`AF-R1-01`–`AF-R1-15`) مع حماية تزامن رفع PDF والجدول دون زيادة في الحجم (`5,989 B / 2,436 B` gz): تطابق خصومات نهاية الخدمة وتقريب الفواتير بـ `BigInt` بين المعاينة وPDF، وصفر صفوف وهمية في القوالب المخصّصة، ومطابقة أعمدة دقيقة أولًا مع مسح الخلايا الفارغة، وتحليل `.tsv` المقتبسة، وتطابق التاريخ الهجري المحلي 1:1، وخط CJK احتياطي عند الحاجة للقوالب المخصّصة، ومعاينة `<canvas>` حقيقية للملفات الممسوحة ضوئيًا مع محرّر بلوحة المفاتيح، ودمج AcroForm مسطّح بصفر `/Widget` يتيمة. [تقرير تحقق R1](docs/reports/R1-FIX-AF-verification.md)

**في v4.4.0.** تقدير اشتراك التأمينات (GOSI) وفق نموذج مستقل للنظام السابق (سقف 45,000 ريال)، وفحص بيانات حماية الأجور (WPS: فحص IBAN `Mod-97` وصيغة الهوية/الإقامة دون كتابتها في ملف PDF المُصدَّر) لكشف فردي أو دفعة، وحفظ/استيراد/تصدير القوالب المخصصة محليًا في متصفحك (17 مسارًا، 8 أدلة ثابتة بـ `0 B` JavaScript، `+0 B` زيادة، و**101,139** عينة fuzz). [دليل كشف الراتب والتأمينات](https://otiapois.github.io/arabiform/ar/saudi-payroll-gosi-payslip-pdf/)

**في v4.3.0.** أنشئ [شهادة شكر وتقدير PDF](https://otiapois.github.io/arabiform/ar/arabic-appreciation-certificate-pdf/) أو شهادة إتمام دورة بالعربية مع التاريخ الهجري الحسابي، أو بالإنجليزية، أو بالصينية المبسّطة — كملف واحد أو دفعة من Excel/CSV مع تباين أزرار WCAG AAA (`9.93:1`) دون أختام وهمية.

### ماذا تحتاج إنجازه الآن؟ (دليل الوصول خلال 5 ثوانٍ)

| مهمّتك العاجلة | افتح الأداة محليًا بنقرة واحدة | ما يُنفَّذ على جهازك |
| --- | --- | --- |
| **إنشاء ملف PDF تجاري أو شهادة شكر وتقدير (عربي / إنجليزي / صيني)** | [العربية (`?lang=ar`)](https://otiapois.github.io/arabiform/?lang=ar) · [English (`?lang=en`)](https://otiapois.github.io/arabiform/?lang=en) · [简体中文 (`?lang=zh`)](https://otiapois.github.io/arabiform/?lang=zh) · [شهادة شكر وتقدير](https://otiapois.github.io/arabiform/ar/arabic-appreciation-certificate-pdf/) | 15 قالبًا تجاريًا معزول اللغة بمقاس A4 تشمل ثلاثية شهادات الشكر والتقدير، معاينة A4 فورية تخفي الحقول الفارغة، مكتبة `+ قالب مخصص` دائمة مع تصدير/استيراد JSON، وختم اختياري صادق (إطار للختم اليدوي / رفع صورتك / إخفاء — صفر أختام وهمية). |
| **حساب مكافأة نهاية الخدمة، التفقيط، التاريخ الهجري، نطاقات، أو التأمينات وWPS** | [نهاية الخدمة](https://otiapois.github.io/arabiform/ar/saudi-end-of-service-calculator-pdf/) · [التفقيط (8 عملات)](https://otiapois.github.io/arabiform/ar/tafqeet-numbers-to-arabic-words/) · [هجري ↔ ميلادي](https://otiapois.github.io/arabiform/ar/hijri-gregorian-date-converter-pdf/) · [نطاقات التقديرية](https://otiapois.github.io/arabiform/ar/saudi-nitaqat-calculator/) · [الراتب والتأمينات وWPS](https://otiapois.github.io/arabiform/ar/saudi-payroll-gosi-payslip-pdf/) | حاسبات تقديرية مستقلة (غير تابعة لـ HRSD أو قوى أو GOSI أو مدد؛ قاعدة المادة 85 للثلث عند 5 سنوات بالضبط؛ فحص IBAN `Mod-97` والهللة دون تسريب الهوية/IBAN في PDF) مع نقل فوري إلى قوالب PDF ونسخة CSV. |
| **تعبئة نماذج الموارد البشرية والمالية PDF من Excel/CSV** | [تعبئة PDF بالعربية](https://otiapois.github.io/arabiform/ar/pdf-mail-merge/) · [قالب PDF مخصّص وممسوح ضوئيًا](https://otiapois.github.io/arabiform/ar/arabic-custom-pdf-form-builder/) · [الحضور والإجازات](https://otiapois.github.io/arabiform/ar/arabic-hr-attendance-leave-pdf/) · [أمر شراء وكشف راتب](https://otiapois.github.io/arabiform/ar/arabic-purchase-order-payslip-pdf/) | 10 قوالب A4 ثنائية اللغة، تفقيط تلقائي `{{Tafqeet}}` وتاريخ هجري `{{HijriDate}}`، حفظ الأصفار البادئة (`00123`، `PO-00123`)، تصدير ZIP/PDF عبر Web Worker. |
| **فحص قصّ التشكيل واتجاه النص العربي (BiDi) وهوامش الطباعة** | [فحص النص العربي والطباعة](https://otiapois.github.io/arabiform/ar/arabic-pdf-bidi-preflight/) · [حفظ الأصفار البادئة (EN)](https://otiapois.github.io/arabiform/preserve-leading-zeros-pdf/) | فحص حدود الحروف والتشكيل عبر HarfBuzz (0 بكسل مقصوص بدقة 4× في PyMuPDF)، فحص BiDi من 10 نقاط، وتدقيق هوامش الأمان للطباعة. |

<details>
<summary>فهرس القدرات التقنية الكاملة (واجهة المتصفح `/?mode=advanced` وسطر الأوامر CLI)</summary>

افتح `/?mode=advanced` للوصول الكامل إلى إنشاء قوالب AcroForm من الصفر أو فوق ملفات PDF المسطّحة والممسوحة ضوئيًا، وتجميع حزم المستندات لكل شخص مع فهرس ثنائي اللغة، وإصدار الكشوف المفصّلة، ومقارنة الدفعات لإعادة الطباعة الانتقائية، واستخراج قيم الحقول إلى CSV/XLSX، والتحقّق من بصمات SHA-256 ورموز QR، ودمج سجلات الحيازة، وبناء أوامر سطر الأوامر الجاهزة للنسخ (POSIX وPowerShell). يتضمّن البناء المحلي 18 مسارًا، منها 9 أدلة ثابتة خالية من JavaScript. [بناء الموقع](#بناء-الموقع-ونشره)

</details>

**الاستخدام الذاتي المجاني مقابل الإعداد المخصّص الاختياري**:
- **مجاني بالكامل (MIT)**: استخدم الواجهة المبسّطة، وواجهة `/?mode=advanced` الكاملة، وجميع القوالب التجارية وقوالب الشرق الأوسط العشرة والحاسبات وأداة سطر الأوامر دون حساب ودون رفع أي ملفات.
- **هل تحتاج تصميم قالب PDF عربي/إنجليزي مخصّص لفريقك؟** راجع [دليل خيارات القوالب المخصّصة](docs/subsystems/commercial-and-seo.md#commercial-configuration) أو افتح تذكرة في GitHub بعناوين أعمدة تجريبية خالية من البيانات الخاصة.

### تعبئة أول ملف PDF

اختر الإنجليزية أو العربية أو الصينية المبسّطة من أعلى واجهة العمل. يمكنك تغيير لغة الواجهة أثناء العمل ومتابعة استخدام ملفات المصدر التي حمّلتها. تُعرَض الواجهة العربية من اليمين إلى اليسار. يمكنك تعبئة نموذج من CSV أو Excel، أو إنشاء نموذج ثنائي اللغة، أو إضافة حقول إلى ملف PDF ثابت، أو تجميع عدة نماذج في حزمة، أو إعداد كشوف مفصّلة، أو إعادة طباعة الملفات المتغيّرة، أو استخراج القيم المحفوظة أو التحقّق من بيان الحيازة.

1. **أضف ملفاتك.** اختر ملف PDF فيه حقول قابلة للتعبئة وجدول CSV أو Excel، أو افتح المثال العربي الاصطناعي لتجربة التعبئة كاملة. بجوار أدوات اختيار الملفات، يمكنك تنزيل نموذج CSV فيه أسماء عربية وهمية ومعرّف مثل `00123`.
2. **راجع المعاينة.** طابق القيم الظاهرة في ملف PDF مع صفوف جدولك. افتح الصفوف المعلّمة بالأحمر وصحّح المشكلات الموضّحة فيها.
3. **نزّل الملفات الجاهزة.** احفظ الصفوف الجاهزة في أرشيف ZIP يضم ملفات PDF منفصلة، أو في ملف PDF واحد قابل للطباعة. اتّبع التعليمات بجوار الخطوات إذا وجب مراجعة ملف أو ربط عمود بحقل أو تصحيح صف.

افتح «ما معنى هذه المصطلحات؟» بجوار أدوات اختيار الملفات لشرح النماذج القابلة للتعبئة والطباعة بتدرجات الرمادي والقصّ والترتيب وجداول البحث وبصمات الملفات.

يمكنك [ربط جدول بحث](#ربط-جدول-بحث) لتعبئة النموذج بأسماء الأقسام أو المخوّلين بالتوقيع أو أي بيانات محفوظة في ملف CSV أو Excel آخر.

### إنشاء قالب جاهز للتعبئة

1. افتح `/ar/pdf-mail-merge` واختر «إنشاء قالب». اختر شهادة إتمام (A4 أفقي)، أو خطاب إثبات عمل (A4 عمودي)، أو استمارة موافقة المريض (A4 عمودي)، أو بطاقة زائر (A6 أفقي).
2. أدخل اسم المؤسسة والعنوان الفرعي، واختر الألوان ولغة الترويسة. يمكن أن تكون الترويسة بالعربية أو الإنجليزية أو اللغتين معًا. راجع القالب في المعاينة.
3. نزّل قالب AcroForm التفاعلي وملف CSV أوليًا يحتوي على عناوين الأعمدة المطابقة وصفوف تجريبية ببيانات خيالية. يمكنك فتح القالب مباشرةً في وضع التعبئة. إذا كان هناك جدول بيانات محمّل، يظلّ متاحًا للربط.

### التفقيط والنماذج الجاهزة

في «تعبئة ملفات PDF»، افتح «نماذج جاهزة للشرق الأوسط وشمال أفريقيا». ستجد عشرة نماذج بمقاس A4 بالعربية والإنجليزية، وهي سند قبض وصرف، وفاتورة ضريبية، وعرض سعر، وشهادة خبرة وتعريف بالراتب، وسجلّ الحضور والانصراف الشهري، ونموذج طلب إجازة، ومخالصة نهاية خدمة، وسند تسليم مخازن، وأمر شراء، وكشف راتب. يفتح كل خيار نموذج AcroForm قابلًا للتعبئة وجدول CSV مطابقًا موسومًا بعبارة «عينة اصطناعية». اكتب المعرّفات مثل الرقم الوظيفي ورقم الإقامة كنص للحفاظ على الأصفار البادئة. [معرّفات النماذج وحقولها](docs/subsystems/pdf-engine.md#mena-starter-templates)

يحتوي سجلّ الحضور على خانات لوقت الحضور والانصراف والحالة لكل يوم من الشهر. يتضمّن طلب الإجازة نوعها وتواريخها وعدد أيامها وسببها. تجد رابطَي العينتين في الدليل العربي على `ar/arabic-hr-attendance-leave-pdf/`.

يحتفظ أمر الشراء بالرقم `PO-00123` كنص، ويضم بيانات المورد والأصناف. يكتب الإجمالي الذي أدخلته بالحروف في `{{Tafqeet}}`. يحسب كشف الراتب الصافي بجمع الأساسي وبدلَي السكن والنقل وطرح مبلغ التأمينات الاجتماعية والاستقطاعات الأخرى التي تدخلها. يكتب الصافي بالحروف في `{{Tafqeet}}` ويحوّل `GregorianDate` إلى التاريخ الهجري في `{{HijriDate}}`. أدخل مبلغ التأمينات من سجل الرواتب. يمكنك فتح كلتا العينتين من [دليل أمر الشراء وكشف الراتب](https://otiapois.github.io/arabiform/ar/arabic-purchase-order-payslip-pdf/). [أعمدة الرواتب والعملات](docs/subsystems/roster-mapper.md#purchase-order-and-salary-payslip)

استخدم صفحة التفقيط (`ar/tafqeet-numbers-to-arabic-words/`) لكتابة مبلغ واحد بالحروف العربية على جهازك. يفتح رابط السند أو الفاتورة دفعة اصطناعية في واجهة العمل العربية. عند تعبئة دفعة، يكتب البرنامج مبلغ كل صف بالحروف في الحقل `Tafqeet` أو `{{Tafqeet}}` استنادًا إلى عمودَي `Amount` و`Currency`. تظهر المبالغ أو العملات غير الصالحة في الفحص المسبق.

| الحد الأقصى للمنازل العشرية | رموز العملات |
| --- | --- |
| 2 | `SAR`، `AED`، `EGP`، `QAR`، `USD` |
| 3 | `KWD`، `BHD`، `OMR` |

نسبة ضريبة القيمة المضافة 15٪ مخصّصة للمثال الاصطناعي في قالب الفاتورة. القالب أداة تنسيق PDF، وهو غير موقّع رقميًا وغير معتمد من هيئة الزكاة والضريبة والجمارك (ZATCA). لا يوقّع الفواتير أو يرسلها ضمن المرحلة الثانية من الفوترة الإلكترونية. [أمثلة الطرفية](docs/subsystems/cli-automation.md#tafqeet-and-mena-starter-walkthrough) · [أعمدة التفقيط](docs/subsystems/roster-mapper.md#tafqeet-amount-in-words)

### محرك المستندات التجارية والواجهة المبسّطة

تفتح الصفحة الرئيسية واجهة مبسّطة من تبويبَين («ملف واحد بسرعة» و«دفعة من جدول») بحجم `6.0 kB` خام / `2.4 kB` gzip عند التحميل الأولي (انخفاض 98.2% مقارنة بالإصدار 4.0.0) مع إبقاء واجهة الأدوات الكاملة متاحة عبر `/?mode=advanced`. اختر من 15 قالبًا تجاريًا معزول اللغة بمقاس A4 تشمل شهادات الشكر بثلاث لغات وأربع بطاقات سريعة، مع الوصول إلى جميع قوالب الشرق الأوسط العشرة، أو أنشئ قالبك عبر «+ قالب مخصص». تُخفى الحقول الاختيارية الفارغة تلقائيًا في المعاينة وفي ملف PDF المُنزَّل، ويوفّر خيار الختم ثلاث حالات صادقة فقط: إطار للختم اليدوي، أو رفع صورة من جهازك مع إزالة الخلفية البيضاء ومزج `/Multiply`، أو الإخفاء دون أي أختام وهمية. [عقد المحرك البرمجي](docs/subsystems/commercial-pdf.md)

### حاسبة نهاية الخدمة ومحول التاريخ الهجري

في [حاسبة تقدير مكافأة نهاية الخدمة في السعودية](https://otiapois.github.io/arabiform/ar/saudi-end-of-service-calculator-pdf/)، أدخل الأجر الشهري الأخير بالريال السعودي وتاريخَي بدء العمل وانتهائه بالتقويم الميلادي وسبب انتهاء العلاقة. تعرض الحاسبة المبلغ بالأرقام وبالحروف العربية. تُحسب سنوات الخدمة من ذكرى بدء العمل، وتُحسب الأيام المتبقّية بنسبة عددها إلى طول سنة الخدمة المعنيّة. اضغط «افتح المخالصة بالنتيجة» لفتح نموذج مخالصة نهاية الخدمة (`eosb-settlement`) بالمبلغ المقدّر. أضف بيانات الموظف وراجع الصفّ ومعاينة PDF قبل التصدير.

تستند الحاسبة إلى المادتين 84 و85 من نظام العمل السعودي. عند الاستقالة تُقدّر المكافأة بثلث المبلغ الأساسي من إتمام سنتين حتى تمام خمس سنوات، ويشمل ذلك خمس سنوات بالضبط. بعد تجاوز خمس سنوات وقبل بلوغ عشر سنوات تُقدّر المكافأة بالثلثين. تحقّق من الاستحقاق الرسمي لدى وزارة الموارد البشرية والتنمية الاجتماعية أو عبر قوى. [علاقات العمل لدى الوزارة، المادتان 84 و85](https://www.hrsd.gov.sa/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84)

في [محوّل التاريخ الهجري والميلادي](https://otiapois.github.io/arabiform/ar/hijri-gregorian-date-converter-pdf/)، اختر اتجاه التحويل وأدخل التاريخ بصيغة `YYYY-MM-DD`. تظهر النتيجة بالتاريخ الميلادي بصيغة ISO والهجري بالأرقام وبالصيغة العربية، مع يوم الأسبوع بالعربية والإنجليزية. يستخدم المحوّل التقويم الهجري الحسابي من سنة 1900 إلى 2100 ميلادية. قد يختلف التاريخ المعتمد بحسب رؤية الهلال بيوم واحد زيادةً أو نقصانًا. اختر «افتح سند التسليم بالتاريخ المحوّل» لفتح سند تسليم المخازن (`delivery-note`) بالتاريخ المحوّل. يُملأ حقل PDF المسمّى `{{HijriDate}}` من عمود `GregorianDate` في الصفّ. أضف بقية بيانات التسليم إلى جدول محلي، أو افتح العيّنة الاصطناعية المنفصلة لترى سندًا مكتملًا. [حقول النماذج](docs/subsystems/pdf-engine.md#mena-starter-templates) · [متطلبات تعبئة التواريخ على دفعات](docs/subsystems/roster-mapper.md#hijri-date-in-batch-fill)

بعد ظهور نتيجة صالحة، نزّل نسخة CSV من الصفّ أو افتح واجهة العمل في التبويب نفسه. تنتهي صلاحية النقل بعد ٦٠ ثانية وتحذف واجهة العمل الصفّ عند قراءته. أكمل بيانات الموظف أو التسليم في محرّر الصفّ داخل واجهة العمل. بعد إعادة التحميل، استخدم نسخة CSV المحفوظة أو ارجع إلى الحاسبة من الرابط في التنبيه.

### تقدير نسبة التوطين في نطاقات

افتح [حاسبة تقدير نسبة التوطين](https://otiapois.github.io/arabiform/ar/saudi-nitaqat-calculator/) وأدخل عدد العاملين السعوديين وغير السعوديين. يمكنك إضافة أعداد منفصلة بأوزان تختارها من ٠٪ إلى ١٠٠٪ وتحديد نسبة مستهدفة للتخطيط. تُحسب النسبة بقسمة العدد الموزون للسعوديين على العدد الموزون لجميع العاملين. تُعرض النسبة بمنزلتين عشريتين وتُقارَن بالهدف قبل التقريب. إذا كان إجمالي العدد الموزون صفرًا، يتوقف الحساب.

نزّل نسخة CSV من صف الملخص أو اضغط «افتح ملخص الموارد البشرية بصيغة PDF» لمعاينته وتصديره من واجهة العمل العربية. يُنقل الصف في التبويب نفسه وتقرأه واجهة العمل مرة واحدة خلال ٦٠ ثانية. يعمل تقدير ArabiForm محليًا وباستقلال عن الوزارة ومنصة قوى. لتقييم المنشأة رسميًا بحسب نشاطها الاقتصادي وبيانات العاملين، افتح قوى عبر خدمة الوزارة. [خدمة حاسبة نطاقات لدى الوزارة](https://www.hrsd.gov.sa/en/ministry-services/services/%D8%AD%D8%A7%D8%B3%D8%A8%D8%A9-%D9%86%D8%B7%D8%A7%D9%82%D8%A7%D8%AA) · [الأمر المحلي وملفات الملخص](docs/subsystems/cli-automation.md#saudi-nitaqat-walkthrough)

### تصميم حقول النموذج

1. افتح `/ar/pdf-mail-merge` واختر «تصميم الحقول». افتح ملف PDF مسطّحًا أو اضغط «جرّب شهادة اصطناعية». إذا اخترت ملفًا مسطّحًا صالحًا في وضع التعبئة، اضغط «افتح مصمّم حقول النماذج» في التنبيه لنقل الملف إلى المصمّم.
2. اختر الصفحة ونوع الحقل، ثم اسحب على المعاينة لوضع حقل نصي أو خانة اختيار أو «قائمة منسدلة» أو «زر اختيار». حدّد الحقل لتعديل اسمه وموضعه وأبعاده. استخدم مفاتيح الأسهم لتحريكه، أو اضغط معها على `Shift` لتحريكه مسافة أكبر. يمكنك ضبط المحاذاة وحجم الخط وتعدّد الأسطر والحد الأقصى للمحارف في الحقل النصي. للقائمة المنسدلة، اكتب كل خيار في سطر مستقل من «الخيارات (خيار واحد في كل سطر)»، ثم اضغط «تطبيق الخيارات». لزر الاختيار، حدّد «اسم المجموعة» و«قيمة التصدير». لإضافة زر إلى المجموعة نفسها، أبقِ أحد أزرارها محدّدًا أثناء وضع الزر الجديد. أعطِ كل زر في المجموعة قيمة تصدير مختلفة، واربط حقل المجموعة المشترك بعمود واحد في الجدول.
3. احفظ تخطيط الحقول بصيغة JSON لإعادة فتحه وتعديل مواضع الحقول لاحقًا. افتح ملف PDF المسطّح الأصلي قبل تحميل التخطيط. يقارن المصمّم بصمة SHA-256 لمحتوى الملف الحالي بالبصمة المحفوظة في التخطيط. احتفظ بالملف الأصلي مع ملف JSON حتى لو كانت لديك نسخة أخرى تحمل الاسم أو المظهر نفسه.
4. اضغط «نزّل قالب AcroForm (.pdf)» لحفظ PDF تفاعلي قابل لإعادة الاستخدام، أو «استخدمه الآن لتعبئة ملفات PDF» لفتحه مباشرةً في وضع التعبئة. اختر جدول CSV أو Excel وورقة العمل عند الحاجة، ثم اربط الأعمدة بالحقول. عاين الأسماء العربية والنص المختلط. يفحص وضع التعبئة حدود الحروف بعد تشكيلها وعلامات التشكيل داخل الحقل، وينبّهك إذا تجاوزت القيمة المساحة المتاحة أو الحدّ المسموح به لعدد المحارف.

يضع المصمّم حقولًا تفاعلية فوق محتوى الصفحات الأصلية. يمكنك استخدام مسح ضوئي محفوظ بصيغة PDF خلفيةً للصفحة ووضع الحقول عليه يدويًا. استخدم ملفًا مسطّحًا خاليًا من الحقول وعناصر النموذج التفاعلية. تُرفض ملفات PDF المشفّرة أو الموقّعة ونماذج XFA. تُعالج الملفات والتخطيطات وتُنشأ القوالب داخل المتصفح.

احفظ التخطيط لإعادة استخدام خيارات القوائم المنسدلة وأسماء مجموعات أزرار الاختيار وقيم تصديرها وموضع كل عنصر. لاستخراج القيم المختارة بعد التعبئة، استخدم ملفات PDF الفردية القابلة للتعديل من أرشيف ZIP.

### استخراج بيانات ملفات PDF المعبّأة

افتح `/ar/pdf-mail-merge` واختر «استخراج بيانات PDF إلى CSV / .xlsx». اسحب أو اختر من ملف PDF واحد إلى 200 ملف، أو اضغط «جرّب ملفات PDF عربية مُعبّأة تجريبياً» لإنشاء ثلاثة أمثلة ببيانات خيالية داخل المتصفح. استخدم ملفات PDF التي تحتفظ بحقول النموذج التفاعلية. يظهر سبب تعذّر الاستخراج أمام كل ملف مسطّح أو ممسوح ضوئيًا يخلو من الحقول، أو ملف مشفّر أو موقّع أو تالف أو يحتوي على نموذج XFA. يجمع الجدول أسماء الحقول بترتيب ظهورها لأول مرة. راجع حالة كل ملف، وأي حقول ناقصة أو زائدة أو مختلفة النوع مقارنةً بأول نموذج أمكن قراءته.

يستخدم ملف CSV ترميز UTF-8 مع علامة BOM، ويضيف بادئة إلى القيم التي قد يفسّرها برنامج الجداول على أنها صيغ. إذا استوردت CSV إلى Excel، فاضبط نوع أعمدة المعرّفات على «نص» للحفاظ على الأصفار في بدايتها. يحفظ ملف `.xlsx` الخلايا كنص، ويُبقي المعرّفات مثل `00123` والتشكيل العربي وعلامات الترقيم في النص المختلط كما هي. يضمّ الجدول حالة كل خانة اختيار (`checked` أو `unchecked`) وقيمتها الأصلية من PDF في عمود مستقل. ويعرض قيمة التصدير لحقول الخيارات وتسميتها في عمود مستقل عند اختلافهما.

يحفظ زر «نزّل سجل الحيازة JSON» أسماء الملفات الأصلية وحالات الاستخراج وقيم الحقول كما قُرئت، وبصمات SHA-256 الكاملة لكل ملف PDF مصدر ولكل من ملفَّي CSV وExcel الناتجين. قارن بصمة الملف بالبصمة المسجّلة في نسخة موثوقة من السجل للتحقّق من تطابق محتواه. السجل غير موقّع.

### التحقق من بيان الحيازة

1. افتح `/ar/pdf-mail-merge` واختر «التحقق من بيان الحيازة». اختر ملف JSON الذي حفظته من وضع تعبئة ملفات PDF، أو ملف `batch-custody.json` الموجود داخل أرشيف ملفات PDF المدمجة حسب المجموعة.
2. أضف ملف PDF مستلمًا أو أكثر، أو ألصق النص المقروء من رمز QR الخاص بالسجلّ. يمكنك أيضًا إدخال النوعين معًا. اضغط «تحقّق». تحسب الأداة بصمة SHA-256 من بايتات ملف PDF وتقارنها بالبصمة المسجّلة. تعرض نتيجة تطابق عند تساوي البصمتين، وتنبيهًا عند تطابق اسم الملف واختلاف البصمة. إذا غاب الاسم والبصمة عن البيان، تعرض النتيجة على أنها غير معروفة.
3. يؤكّد تطابق رمز QR أن النص الملصق يشير إلى صف مسجّل في البيان المرفق. للتحقّق من بايتات ملف PDF نفسه، أضف الملف. تعتمد النتيجتان على البيان غير الموقّع الذي تختاره. يتطلّب إثبات هوية جهة الإصدار دليلًا مستقلًا.

يمكن التحقّق من بايتات الملفات باستخدام بيانات الدفعات الأقدم إذا احتوت على بصمات المخرجات. يتطلّب التحقّق من رمز QR تفعيل وضع سجلّ الحيازة الاختياري واستخدام البيان المطابق الذي حُفظ بعد التصدير.

### دمج بيانات حيازة الدفعات

1. من `/ar/pdf-mail-merge` أو `/`، افتح واجهة التحقّق من البيان ثم «دمج بيانات حيازة الدفعات». اضغط «اختر بيانات الحيازة» أو أفلت في مساحة الاختيار من ملفين إلى 12 ملف JSON لبيانات حيازة محفوظة من ArabiForm، من الإصدار 1 أو 2، على أن يكون لكل دفعة قالب واحد. للتجربة ببيانات خيالية، اختر «جرّب أرشيف فصل دراسي اصطناعي من ثلاث دفعات».
2. راجع عدد الدفعات والسجلات وبصمات SHA-256 للقوالب والتنبيهات بين الدفعات. يحدّد كل تنبيه بالتكرار الدفعة المعنيّة واسم الملف أو مساره في الأرشيف وموضع السجلّ في البيان، ويعرض رقم صفّه في الجدول الأصلي عند توفره. يُحتسب السجلّ مرة واحدة إذا وردت له نسختان من PDF، قابلة للتحرير ومسطّحة. تطابق اسم الملف أو جزئه الرقمي أو بصمة PDF المسجّلة بين الدفعات يستدعي المراجعة. يظهر تنبيه مستقل عند الجمع بين دفعات مراجعة حُجبت فيها قيم حسّاسة ودفعات غير محجوبة.
3. يتوقّف التصدير عند وجود بيان غير صالح أو تكرار البايتات نفسها لبيان. فعّل «اشترط استخدام القالب نفسه» لإيقاف التصدير عند اختلاف بصمات القوالب، أو «امنع التنزيل عند تكرار السجلات بين الدفعات» لإيقافه عند تكرار سجلّ. عند تعطيل الخيارين، يمكن تنزيل التقارير وفيها التنبيهات.
4. نزّل «فهرس الأرشيف الموحّد» (`master-custody-index.pdf`) للملخّص الثنائي اللغة، أو السجلّ الموحّد بصيغة CSV أو XLSX (`master-custody-register.csv` و`master-custody-register.xlsx`)، و«تقرير التدقيق الموحّد» (`master-custody-audit.json`). يحفظ Excel المعرّفات كنص كي تبقى الأصفار في أولها. يستخدم CSV ترميز UTF-8 مع علامة BOM ويحيّد القيم التي قد تُفسّر على أنها صيغ. عند استيراده في برنامج جداول، عيّن أعمدة المعرّفات كنص.

الفهرس وتقرير التدقيق غير موقّعين. يسجّل التقرير بصمات بيانات الحيازة الأصلية ومخرجات PDF وCSV وXLSX. للتحقّق من بايتات ملف، قارن بصمة SHA-256 ببصمة متوقّعة من مصدر مستقل موثوق. يمكن تغيير البيان مع إبقاء حقوله متّسقة فيما بينها، وإثبات هوية الجهة المصدرة يتطلّب دليلًا مستقلًا. [قواعد السجلات والبصمات](docs/subsystems/pdf-engine.md#cross-batch-custody-ledger-consolidation) · [أمر الطرفية المحلي](docs/subsystems/cli-automation.md#ledger-consolidation-walkthrough)

### تجميع الحزم

1. افتح `/ar/pdf-mail-merge` واختر «تجميع الحزم». اختر «جرّب عينة اصطناعية لحزمة الموارد البشرية والموافقة من مستندين» لتحميل بيانات خيالية وفحصها، أو استخدم «أضف ملفات PDF» لاختيار قالبَي AcroForm إلى أربعة قوالب قابلة للتعبئة. استخدم «قدّم القالب» و«أخّر القالب» لترتيب المستندات داخل الحزمة. تُرفض ملفات PDF المشفّرة والموقّعة والمسطّحة ونماذج XFA.
2. استخدم «اختر ملف CSV أو Excel» لتحديد جدول واحد لجميع القوالب. إذا احتوى ملف Excel على أكثر من ورقة ظاهرة، حدّد الورقة المطلوبة من «ورقة العمل». افتح تبويب كل قالب ضمن «ربط الحقول» واربط حقلًا واحدًا قابلًا للتعديل على الأقل بأحد الأعمدة. استخدم «اتركه دون تغيير» لإبقاء مظهر الحقل عند الطباعة.
3. يمكنك تشغيل «أضف غلافًا وفهرسًا باللغتين» لوضع غلاف بالعربية والإنجليزية لكل حزمة. يبيّن الفهرس الصفحة الفعلية التي يبدأ عندها كل مستند. مثلًا، يبدأ المستند الأول في الصفحة 2 بعد الغلاف. إذا كان من صفحتين، يبدأ المستند التالي في الصفحة 4. استخدم «جمّع الحزم حسب عمود في الجدول» لتنظيم الملفات في مجلدات داخل ZIP، و«نمط أسماء ملفات الحزم» لتخصيص أسمائها. إذا وُجد العمود `ID`، يكون نمط التسمية الافتراضي `{{ID}}-packet.pdf`. وإلا يُستخدم رقم الصف الأصلي في اسم الملف.
4. اختر «افحص الحزم». تظهر حالة الصف «جاهز» عندما تجتاز كل قوالبه الفحص. إذا كانت إحدى القيم غير صالحة لحقل اختيار أو لم يتّسع حقل للنص، تظهر حالة «يحتاج إلى مراجعة» ويتوقّف تصدير حزمته كاملةً. راجع القالب والحقل والسبب في «نتائج الفحص»، وصحّح المدخلات، ثم أعد الفحص. يبقى تصدير الحزم الجاهزة للأشخاص الآخرين متاحًا.
5. نزّل «حزم لكل شخص (.zip)» و«بيان سلسلة حيازة الحزم (.json)». يحتوي الأرشيف على ملف PDF مسطّح وجاهز للطباعة لكل شخص جاهز، بالمستندات مرتّبة حسب ترتيب القوالب. يسجّل بيان الحيازة غير الموقّع `packet-custody-manifest.json` بصمات SHA-256 للقوالب الأصلية والجدول المشترك وكل حزمة صُدّرت. للتحقّق من بايتات ملف، قارن بصمته الكاملة بالبصمة المقابلة في نسخة موثوقة من البيان. يتطلّب إثبات هوية الجهة المصدرة دليلًا منفصلًا. [صيغة الحزمة وحقول البيان](docs/subsystems/pdf-engine.md#multi-template-packet-assembly)

### حزمة كشوف مفصّلة

1. افتح «حزمة كشوف مفصّلة» في أدوات واجهة العمل على المسار `/` أو `/ar/pdf-mail-merge`. اختر «عينة اصطناعية لفاتورة وكشف رسوم وإيصال باللغتين» لتجربة بيانات خيالية، أو أضف ملف CSV أو Excel (`.xlsx`) يضم بندًا واحدًا في كل صف. إذا احتوى ملف Excel على عدة أوراق ظاهرة، اختر ورقة العمل التي تريد معالجتها.
2. استخدم القيم نفسها في أعمدة `Document ID` و`RecipientName` و`Currency` و`IssueDate` لجميع بنود المستند الواحد. الأعمدة المطلوبة الأخرى هي `Description` و`Qty` و`Unit Price` و`VAT %`. عمود `Item Code` اختياري. احفظ المعرّفات ورموز البنود كنص لتبقى الأصفار في بدايتها. يقبل كل مستند من بند واحد إلى 40 بندًا. أدخل النسبة بصيغة عشرية مثل `15` لنسبة 15٪، وراجع صيغ العملات والمبالغ قبل تحميل جدولك. [ملف CSV الاصطناعي](fixtures/m33/synthetic-bilingual-statements.csv) · [قواعد المدخلات والحساب](docs/subsystems/pdf-engine.md#itemized-statement-pack)
3. راجع عدد المستندات والمجاميع، وتنقّل بين الصفحات في المعاينة. تتكرّر عناوين الجدول باللغتين في صفحات الاستكمال، ويبدأ الترقيم من جديد لكل مستند. يوقف تعارض بيانات المستند أو وجود مبلغ غير صالح أو تعذّر عرض أحد البنود الحزمة كاملة. صحّح المدخلات وأعد تحميلها قبل التنزيل.
4. نزّل أرشيف ZIP لتحصل على ملف PDF مسطّح بمقاس A4 لكل مستند، أو ملف PDF مدمجًا للطباعة، أو بيان الحيازة بصيغة JSON وفيه بصمات SHA-256 للمصدر والمخرجات. فعّل «ملفات PDF بالأبيض والأسود» لاستخدام DeviceGray. [تجربة من الطرفية دون اتصال](docs/subsystems/cli-automation.md#statement-pack-walkthrough--تجربة-حزمة-الكشوف-المفصلة)

### مقارنة القوالب

1. من `/` أو `/ar/pdf-mail-merge`، افتح «مقارنة القوالب». اختر قالبَي AcroForm القابلَين للتعبئة، القديم والجديد. يمكنك إضافة ملف إعدادات الربط القديم بصيغة JSON من الإصدار 1 إلى 16، أو اختيار «جرّب تحديث القالب الاصطناعي (2026 → 2027)» للتجربة بملفات خيالية.
2. راجع الحقول المضافة والمحذوفة، وتغيّرات الأنواع والخيارات وعرض كل عنصر وارتفاعه بالنقاط، وتغيّرات الحدّ الأقصى لعدد المحارف (`/MaxLen`). قد يحدّ صغر مساحة الحقل أو انخفاض حدّ المحارف من القيم التي يمكن تعبئتها. حدّد بديلًا متوافقًا لكل حقل يتطلّب إعادة الربط. قبل الترحيل، عالج الحقول البديلة المفقودة أو المتعارضة والخيارات التي لم تعد متاحة للقواعد الشرطية.
3. نزّل «تقرير الترحيل» بصيغة CSV أو JSON لحفظ التغييرات ونتائج فحص الترحيل وبصمتَي القالبين الأصليين. بعد التحقّق من مراجع الإعدادات، اختر «نزّل الإعداد المسبق المُرحّل» لحفظ نسخة منه. اختر «افتح القالب الجديد والإعداد المُرحّل في وضع تعبئة ملفات PDF» لفحص القالب الجديد مع جدول البيانات الحالي إذا سبق تحميله.

تجري المقارنة والترحيل على جهازك. تحتفظ الإعدادات المُرحّلة برقم إصدارها وبالروابط والتخصيصات والقواعد المدعومة. راجع التنبيهات إلى تغيّرات القالب، ثم افحص الدفعة بالطريقة المعتادة في واجهة التعبئة قبل التصدير. يتحقّق هذا الفحص من قيم الجدول الفعلية، بما فيها الخيارات المتاحة وحدود المحارف واتساع الحقول للنص. [قواعد المقارنة والترحيل](docs/subsystems/pdf-engine.md#template-version-comparison-and-preset-migration) · [مثال من الطرفية](docs/subsystems/cli-automation.md#template-comparison-walkthrough--تجربة-مقارنة-القوالب)

### مقارنة الدفعات

1. افتح «مقارنة الدفعات» من الأدوات الإضافية في `/ar/pdf-mail-merge` أو `/`. اختر أرشيفَي ZIP لملفات PDF الفردية في الدفعتين السابقة والجديدة، ثم اختر «قارن الملفين». يعرض مثال الاثنين والثلاثاء الاصطناعي شهادة بقيت كما هي وأخرى تغيّر فيها اسم عربي وقيمة خانة اختيار.
2. راجع أعداد الملفات التي بقيت كما هي، والملفات المعدّلة والمضافة والمحذوفة، وصفِّ النتائج حسب الحالة. تطابق الأداة الملفات حسب مسارها النسبي بعد توحيد ترميز الاسم، ثم تقارن بصمة SHA-256 لبايتات كل ملف. يظهر الملف الذي تغيّر اسمه أو موقعه كملف محذوف وآخر مضاف. في الملفات المعدّلة، راجع القيم المحفوظة في حقول AcroForm المدعومة قبل التعديل وبعده. قد تتغيّر البايتات دون ظهور فرق في هذه القيم، مثلما يحدث عند تسطيح النموذج أو تعديل محتوى الصفحة أو مظهرها أو بياناتها الوصفية.
3. نزّل `delta-reprint-pdfs.zip` للحصول على الملفات المعدّلة والمضافة بمجلداتها وبايتاتها المطابقة للدفعة الجديدة. يسجّل `batch-diff-audit.csv` و`batch-diff-audit.json` الحالات وفروق القيم وبصمات SHA-256 للأرشيفات الثلاثة. التقارير غير موقّعة وقد تحتوي على بيانات شخصية واردة في ملفات PDF. يضمّ `delta-reprint-summary.pdf` ملخّصًا ثنائي اللغة من صفحة واحدة. تُحتسب نسبة التوفير مقارنة بطباعة كل صفحات الدفعة الجديدة بمعدّل صفحة لكل ورقة، وتغيب النسبة إذا خلت الدفعة الجديدة من الصفحات.

استخدم أرشيفات ZIP تحتوي على ملفات PDF سليمة بمسارات نسبية آمنة، ويمكن أن تضمّ إدخالات للمجلدات. عند استخدام مخرجات ArabiForm اختر أرشيف ملفات PDF الفردية. تُرفض الأرشيفات التي تضمّ بيانات حيازة أو ملفات أخرى غير PDF، أو مسارات غير آمنة، أو ملفات تتجاوز الحدود. تتيح النماذج القابلة للتعديل مراجعة قيم الحقول. وتظل مقارنة بايتات الملفات المسطّحة متاحة. [حدود الأرشيف والمقارنة](docs/subsystems/pdf-engine.md#batch-pdf-comparison-and-delta-reprints) · [أمر الطرفية المحلي](docs/subsystems/cli-automation.md#batch-comparison-walkthrough--تجربة-مقارنة-الدفعات)

### تعبئة ملفات PDF

اربط الأعمدة بالحقول وعاين النص العربي والنص المختلط، ثم صحّح الصفوف التي تحتاج إلى مراجعة قبل التصدير.

1. اختر نموذج AcroForm فيه حقول مدعومة قابلة للتعديل. افتح «افحص سعة حقول القالب» قبل اختيار جدول البيانات. يفتح زر «جرّب العينة العربية الاصطناعية» نموذج حضور ورشة العمل، وفيه اسم طويل عمدًا لتجربة تعديله. يتيح معرض العينات فتح حضور ورشة العمل أو موافقة العيادة أو خيارات الموارد البشرية متعددة الصفحات أو بطاقة زائر أفقية. تستخدم العينات الأربع بيانات خيالية.
2. انقر على الحقل في معاينة PDF، أو انتقل إليه بمفتاح `Tab` وفعّله بمفتاح `Enter` أو المسافة. ينتقل التركيز إلى إعداد الحقل في لوحة **ربط الحقول**. وعند التركيز على إعداد الربط، يبرز الحقل في المعاينة وتُفتح صفحته عند الحاجة. اختر عمودًا من الجدول أو قيمة محسوبة محليًا للحقول النصية. حدّد «أبقِ المحتوى الأصلي» للحقول التي تريد الإبقاء عليها. تقبل خانات الاختيار `true` أو `false`، و`yes` أو `no`، و`1` أو `0`، و`x` أو خلية فارغة، و«نعم» أو «لا». وتتجاهل المسافات في بداية القيمة ونهايتها وحالة الأحرف الإنجليزية. للقوائم المنسدلة وأزرار الاختيار، انسخ اسم الخيار المعروض في لوحة الربط أو قيمة التصدير المعرّفة له في PDF إذا اختلفت. تبحث الأداة أولًا عن تطابق حرفي مع خيار واحد، ثم تعيد المحاولة بعد تجاهل المسافات في بداية القيمة ونهايتها. احتفظ بالحروف وعلامات التشكيل وحالة الأحرف كما تظهر في الخيار.
3. ابحث في قائمة الفحص المسبق برقم الصف أو اسم الملف أو محتوى الخلية. صفِّ النتائج بحسب الجاهزية أو الحاجة إلى المراجعة أو تنبيهات المصدر. يفتح اختيار صف يحتاج إلى مراجعة أول صفحة فيها مشكلة. اختر ملاءمة الصفحة للمساحة المتاحة أو العرض بنسبة 100٪ أو 125٪ أو 150٪، واضغط على رقم الصفحة للانتقال إليها. تشير النقطة الحمراء إلى صفحة فيها حقل يحتاج إلى مراجعة. إذا لم تطابق القيمة أي خيار أو طابقت أكثر من خيار، تظهر خيارات النموذج لتختار قيمة صالحة من محرّر الصف. إذا تجاوز النص مساحة الحقل أو عدد الأحرف المسموح به، عدّل الخلية أو طبّق الحد الأدنى المقترح لحجم الخط عند ظهوره، ثم راجع المعاينة من جديد.
4. راجع نطاق التصدير في قسم تنزيل الدفعة. النطاق الافتراضي هو «كل الصفوف الجاهزة». اختر صفوفًا جاهزة بعينها، أو اضغط «حدّد الصفوف الجاهزة المطابقة» لتحديد كل الصفوف الجاهزة المطابقة للبحث والتصفية في جميع صفحات القائمة. يقتصر تنزيل ZIP وملف PDF المدمج وتقرير الفحص وبيان سلسلة الحيازة على الصفوف المحددة في هذا النطاق. يؤدي زر «امسح التحديد» إلى إفراغ التحديد وتعطيل التنزيل. للعودة إلى النطاق الافتراضي اضغط «استخدم كل الصفوف الجاهزة». في هذا النطاق، يشمل تقرير الفحص بصيغة CSV أو JSON جميع الصفوف، بما فيها الصفوف التي تحتاج إلى مراجعة.

بعد الفحص المسبق، استخدم «أطول اسم» أو «أصغر حجم خط» أو «أول صف يحتاج مراجعة» أعلى المعاينة للانتقال مباشرةً إلى رقم الصف الأصلي. يفحص خيار «أطول اسم» قيم الحقول النصية وتسميات الخيارات المعروضة في القوائم المنسدلة المرتبطة. اضغط «قارن بين صفّين» واختر «الصف أ» و«الصف ب» لعرض صفحاتهما جنبًا إلى جنب. تظهر المعاينتان إحداهما أسفل الأخرى على الشاشة الضيقة. إذا ظهر نص مرتبط في صف جاهز، تعرض الأداة أصغر حجم خط وأقصر مسافة بين حدود النص المرسوم وحافة حقله، بالنقاط. يعرض الصف الذي يحتاج إلى مراجعة القالب مع تمييز الحقول المتأثرة وذكر أسباب التنبيه.

إذا احتوى ملف Excel على أكثر من ورقة عمل ظاهرة، اختر الورقة من قائمة «ورقة العمل» في قسم ملفات المصدر. تظهر أسماء الأوراق كما هي وبترتيبها في المصنّف، وتُفتح أول ورقة ظاهرة تلقائيًا. تُستبعَد الأوراق المخفية. عند الانتقال إلى ورقة أخرى، تُمسح تعديلات الصفوف وعمليات التنظيف المطبّقة وتحديد الصفوف، ثم تُفحَص الورقة الجديدة. يبقى قالب PDF وإعدادات الإخراج. راجع ربط الحقول بعد التبديل.

يحتوي أرشيف ZIP افتراضيًا على ملفات PDF منفصلة قابلة للتعديل. من **إعدادات الإخراج**، فعّل «تسطيح ملفات PDF الفردية داخل ZIP» لتثبيت مظهر الحقول في نسخة منفصلة لكل صف. يجمع ملف PDF المدمج للطباعة النسخ المسطّحة وفق تخطيط الطباعة المحدّد. تحتفظ النسخ القابلة للتعديل بقيم الحقول غير المرتبطة ومظهرها الأصلي. عند التسطيح يصبح المظهر المرئي للحقول جزءًا من الصفحة وتزول عناصر النموذج التفاعلية.

يحسب «تقدير أوراق الطباعة» في قسم تنزيل الدفعة ورقةً واحدة لكل صفحة PDF عند الطباعة على وجه واحد. يشمل العدد الصفوف الجاهزة في النطاق الحالي وجميع صفحات الغلاف عند تفعيله، بما فيها صفحات الفهرس الإضافية. يعرض التقدير عدد الأوراق عند وضع سجل واحد أو سجلّين أو أربعة سجلات في الورقة للقوالب المؤهّلة من صفحة واحدة، ويحسب التوفير مقارنةً بتخطيط السجل الواحد. عند اختيار عمود للتجميع، راجع إجمالي الملف المدمج وإجمالي ملفات المجموعات على حدة. تُحسب أوراق السجلات لكل مجموعة على حدة، وتُحسب الورقة الأخيرة ولو بقيت فيها مواضع فارغة، ثم تُضاف صفحات غلاف المجموعة. إذا خلا النطاق من الصفوف الجاهزة، يكون عدد الأوراق صفرًا.

**تجميع الملفات حسب عمود**

1. في **إعدادات الإخراج**، اختر عمودًا مثل «الفرع» من «تجميع الملفات حسب العمود». الخيار الافتراضي هو «بلا تجميع (مجلد واحد)». إذا غاب العمود المحفوظ عن ورقة العمل الحالية، اختر عمودًا متاحًا أو ارجع إلى الخيار الافتراضي.
2. راجع المجلدات وأعداد الصفوف الجاهزة في قسم تنزيل الدفعة. تنتقل القيم الفارغة أو المكوّنة من مسافات فقط إلى مجلد `_Ungrouped`. تحتفظ أسماء المجلدات بالحروف العربية واللاتينية، وتُهيّأ لتناسب فكّ أرشيف ZIP. إذا نتج الاسم نفسه من قيم مختلفة، يُضاف رقم إلى أسماء المجلدات اللاحقة. يستخدم أرشيف الملفات الفردية مسارات مثل `Riyadh/00123.pdf` ويعالج تكرار أسماء الملفات داخل كل مجلد. يعرض حقل `zipPath` المسار المقرّر في تقرير الفحص بصيغتَي CSV وJSON، والمسار الفعلي بعد التصدير في بيان سلسلة الحيازة المستقل.
3. اختر «تنزيل ملفات PDF المدمجة لكل مجموعة (.zip)» للحصول على ملف صالح للطباعة لكل مجموعة فيها صفوف جاهزة ضمن النطاق الحالي، مثل `Riyadh-merged.pdf`. يمكنك استخدام لغة الغلاف المحدّدة، بما فيها العربية والإنجليزية معًا. تخصّ أعداد الغلاف ونطاقات الصفحات كل مجموعة على حدة. تسري العلامة المائية ورمز QR المحلي وتخطيطات السجلّين أو السجلات الأربعة على صفحات السجلات المؤهّلة عند تفعيلها. يحتوي جذر الأرشيف على `batch-custody.json` وفيه بصمات المصادر ونطاق التصدير والمجموعات وأرقام الصفوف الأصلية ومسار كل ملف مدمج وحجمه بالبايت وبصمته SHA-256. يظلّ تنزيل ملف PDF مدمج واحد متاحًا.

استخدم «نزّل بيان سلسلة الحيازة (.json)» في قسم تنزيل الدفعة لحفظ بصمات SHA-256 الكاملة لقالب PDF الأصلي وملف CSV أو Excel الأصلي. في حالة Excel، تشمل البصمة المصنّف كاملًا. عند استخدام جدول واحد، يضيف البيان الحقل `sheetName` بعد تبديل ورقة العمل، ويسجّل اسم الورقة كما هو حتى إذا عدت إلى أول ورقة ظاهرة. في دفعة بجدول واحد وورقة افتراضية، تحدّد بصمة المصنّف وترتيب أوراقه أول ورقة ظاهرة. عند ربط جدول بحث، يحتفظ البيان ببصمتَي الملفَّين الأصليَّين وأسماء أوراق Excel المختارة فيهما. يسجّل البيان نطاق التصدير وأرقام الصفوف الجاهزة فيه حسب ترتيبها في القائمة الأصلية، بدءًا من الرقم 1. بعد تصدير ZIP بنجاح، يسجّل البيان اسم كل ملف PDF داخله وحجمه بالبايت وبصمته. وبعد تصدير ملف PDF مدمج بنجاح، يسجّل بصمته أيضًا. نزّل البيان بعد اكتمال عمليات التصدير التي تريد التحقّق منها وقبل تغيير ورقة العمل أو التحديد أو إعدادات الإخراج. افتح أيّ بصمة مصدرية لعرضها كاملة أو نسخها. افتح وضع «التحقق من بيان الحيازة» لمقارنة ملف PDF مستلم أو رمز QR الخاص بالسجلّ بالبيان غير الموقّع.

يعرض فحص سعة الحقول كل حقل ومواضع ظهوره في النموذج، مع رقم الصفحة وزاوية الدوران والعرض والارتفاع المتاحين بالنقاط والحدّ `/MaxLen` عند وجوده. يمكنك تنزيل التقرير بصيغة CSV ومشاركته مع من يعدّ جدول البيانات. تحسب الأداة السعة التقريبية من عينات نصية بالحد الأدنى الحالي لحجم الخط، بخط نوتو نسخ عربي مع التشكيل وخط نوتو سانس للنص اللاتيني. يشمل العدّ علامات التشكيل والمسافات. يختلف النص الذي يتّسع له الحقل بحسب الحروف وطريقة اتصالها. يتحقّق الفحص المسبق من القيم الفعلية في كل موضع للحقل.

يسرد «تنبيه هامش الطباعة» مواضع الحقول المرتبطة التي تقلّ فيها المسافة إلى أقرب حافة للصفحة عن 9 نقاط (نحو 3.2 مم). يعرض اسم الحقل ورقم الصفحة والحافة والمسافة بالنقاط بعد دوران الصفحة. تعني المسافة السالبة أن موضع الحقل يتجاوز الحافة. فعّل «دليل هامش 9 نقاط» بجوار أدوات تكبير المعاينة لإظهار الهامش على الصفحة الحالية. يظلّ تصدير الصفوف الجاهزة متاحًا. اختبر نسخة على الطابعة التي ستستخدمها.

تعرض قائمة الفحص أسماء الملفات النهائية المستخدمة في أرشيف ZIP وتقرير الفحص. يحتفظ كل صف بالاسم الذي خُصّص له عند تصدير مجموعة محددة. افتح «تم تعديل اسم الملف» لمعرفة السبب، سواء نُقّح الاسم أو تغيّر لأنه محجوز في Windows أو أُضيف إليه رقم لتفادي التكرار. يؤدي تغيير نمط تسمية الملفات إلى تحديث القائمة فورًا.

للحقول النصية، اختر من مجموعة **أعمدة افتراضية (تُحسب محليًا)** لإدراج رقم الصف في الجدول الأصلي (`1`، `2`، …)، أو رقم تسلسلي من أربع خانات على الأقل (`0001`، `0002`، …)، أو التاريخ الميلادي المحلي بأرقام غربية (`2026-11-27`) أو عربية هندية (`٢٠٢٦-١١-٢٧`). يُحدَّد التاريخ عند تحميل الجدول. يحتفظ كل صف برقمه الأصلي عند تصفية القائمة أو استبعاد صفوف تحتاج إلى مراجعة أو تصدير صفوف محددة. يمكنك إضافة نص قبل رمز القيمة أو بعده بصيغة مثل `CERT-{{PADDED_ROW_001}}`. يتحقّق الفحص المسبق من طول النص النهائي ومدى ملاءمته لمساحة الحقل.

في نمط أسماء ملفات PDF، استخدم `[[@ROW_INDEX]]` أو `[[@PADDED_ROW_001]]` أو `[[@TODAY_ISO]]` أو `[[@TODAY_AR]]` لإدراج هذه القيم. يجمع النمط `CERT-[[@PADDED_ROW_001]]-{{Name}}.pdf` رقمًا تسلسليًا مع القيمة من عمود `Name`. وفي اسم الملف، يبقى `{{PADDED_ROW_001}}` إشارةً إلى عمود في الجدول يحمل هذا الاسم حرفيًا.

افتح اختصارات لوحة المفاتيح من الزر المخصّص لها أو اضغط `؟` أو `?` خارج حقول الإدخال. واضغط `/` خارج حقول الإدخال للانتقال إلى البحث عند ظهور القائمة. استخدم `↑` و`↓` للتنقّل بين الصفوف المطابقة عندما يكون التركيز داخل جدول الصفوف. يغلق `Esc` نافذة الاختصارات ويعيد التركيز إلى موضعه السابق. داخل محرّر الصف، يستعيد `Esc` القيم التي كانت موجودة قبل فتحه ويعيد التركيز إلى زر «عدّل الصف». يمكنك تعطيل اختصارات المفتاح الواحد من النافذة في الصفحة الحالية.

لتعديل نصوص الجدول دفعة واحدة، افتح لوحة «نظّف واستبدل نصوص الجدول» وحدّد عمودًا أو أكثر. تعرض المعاينة العدد الدقيق للصفوف والخلايا التي ستتغيّر، وما يصل إلى خمسة أمثلة قبل التعديل وبعده. يكون خيار تنظيف المسافات محدّدًا في اللوحة، ويبدأ أثره عند التطبيق. يزيل هذا الخيار المسافات في أول النص وآخره، ويدمج المسافات المتتالية، ويحوّل المسافات غير القابلة للكسر إلى مسافات عادية. ويحذف المحرفين U+200B وU+FEFF مع الإبقاء على محرفَي الوصل والفصل ZWJ وZWNJ. ويمكنك تفعيل كل تغيير على حدة لتحويل `أ/إ/آ` إلى `ا`، أو `ة` إلى `ه`، أو `ى` إلى `ي`، أو لحذف علامات التشكيل في النطاق U+064B–U+065F والمحرف U+0670. يبحث خيار البحث والاستبدال عن النص حرفيًا بعد تطبيق خيارات التنظيف المحدّدة، ويراعي حالة الأحرف افتراضيًا. اترك نص الاستبدال فارغًا لحذف المطابقات. يعيد زر «تراجع عن آخر تعديل جماعي» القيم التي كانت موجودة قبل تطبيقه، بما فيها التعديلات السابقة والأصفار في أول المعرّفات مثل `00123`. استخدمه قبل إجراء تعديل يدوي جديد على خلية.

في الحقول النصية المرتبطة، اضبط المحاذاة تلقائيًا أو إلى اليمين أو اليسار أو الوسط. يبقي الخيار التلقائي موضع النص الافتراضي. تضع المحاذاة إلى اليمين أو اليسار النص عند الطرف المحدّد، ويعتمد التوسيط على العرض الفعلي للحروف وعلاماتها. تُشكَّل الحروف العربية ويُرتّب النص المختلط في جميع الخيارات.

افتح «تنسيق النص» في حقل نصي مرتبط. من «الأرقام»، اختر الإبقاء على الأرقام الواردة، أو `٠١٢٣` للأرقام العربية المشرقية، أو `0123` للأرقام الغربية. مثلًا، اربط قيمة `00123` بحقلَي الملاحظات والمعرّف، ثم اختر `٠١٢٣` للملاحظات و`0123` للمعرّف. تظهر القيمتان `٠٠١٢٣` و`00123` في المعاينة. تُحوَّل الأرقام في الحقل المحدّد قبل فحص ملاءمة النص وحفظ قيمة الحقل، مع بقاء الأصفار البادئة. اضبط «ارتفاع السطر» للنص متعدّد الأسطر على 1× أو 1.15× أو 1.3×، و«الحاشية الداخلية» على 2 أو 4 أو 6 نقاط أو على «الإعداد الافتراضي». تُستخدم الإعدادات نفسها للفحص المسبق ورسم ملف PDF.

تتيح عينة بطاقة الزائر الأفقية تجربة اقتراح حجم الخط للدفعة. إذا أمكن لبعض الصفوف اجتياز الفحص بخفض الحد الأدنى لحجم الخط، يعرض الزر عددها. عند تطبيق الاقتراح يُعاد فحص الدفعة كاملة. راجع التنبيهات المتبقية قبل التصدير.

للقوالب المؤهّلة من صفحة واحدة، اختر «سجلان لكل ورقة مع علامات القص» أو «شبكة A4 لأربعة سجلات (توفير يصل إلى 75٪)» من «تخطيط الأوراق في ملف PDF المدمج» ضمن **إعدادات الإخراج**. يسري الخيار على الملف المدمج وعلى كل ملف في أرشيف المجموعات. تختار الأداة اتجاه ورقة A4 الذي يستوعب السجلات بأكبر مقاس ممكن وبمقياس موحّد مع ترك الهوامش والفواصل. يضع تخطيط السجلات الأربعة السجلات في صفَّين وعمودَين. تظهر علامات قص الزوايا خارج حدود السجلات. يمكنك تفعيل «خطوط القص في المنتصف» لإضافة خطوط في الفواصل. يتغيّر مقاس العلامة المائية ورمز QR وختم الاعتماد مع السجل عند تفعيلها. تحقّق من مقاس البطاقة بعد القص ووضوح النص على ورقة تجريبية.

يملأ تخطيط السجلات الأربعة مواضع كل ورقة بترتيب الجدول افتراضيًا. اختر «ترتيب القص والتكديس» للاحتفاظ بترتيب الجدول بعد قص رزمة الأوراق. رتّب الأوراق حسب صفحات PDF، ثم قصّها دفعة واحدة واجمع الرزم بهذا الترتيب، أعلى اليسار ثم أعلى اليمين ثم أسفل اليسار ثم أسفل اليمين. تجاوز المواضع الفارغة. في دفعة من سبعة سجلات، تحمل الورقة الأولى السجلات 1 و3 و5 و7، وتحمل الثانية السجلات 2 و4 و6 وتترك الموضع الأخير فارغًا. تحقّق من ترتيب الأوراق قبل القص. عند امتلاء المواضع الأربعة في كل ورقة وإيقاف الغلاف، يوفّر التخطيط 75٪ من الورق مقارنةً بوضع سجل واحد من صفحة واحدة لكل ورقة. يمكن أن تقلّ النسبة بسبب المواضع الفارغة أو الأغلفة أو فصل المجموعات.

الخيار الافتراضي هو «سجل واحد لكل ورقة (قياسي)». تستخدم واجهة المتصفح التخطيط القياسي للقوالب متعددة الصفحات. يتوقّف تصدير سجلَّين أو أربعة سجلات لكل ورقة إذا كان سيُسقط تعليقًا ظاهرًا معدًّا للطباعة. استخدم التخطيط القياسي لهذا الملف.

لإضافة فهرس للطباعة، فعّل «أدرج صفحة غلاف قابلة للطباعة في ملف PDF المدمج» من **إعدادات الإخراج**. يكون الغلاف متوقّفًا افتراضيًا. من «لغة صفحة الغلاف» اختر لغة الواجهة (الخيار الافتراضي)، أو الإنجليزية، أو العربية، أو اللغتين معًا. يعرض الغلاف الثنائي العناوين وإحصاءات الدفعة بالإنجليزية والعربية جنبًا إلى جنب في الصفحة الأولى، ويستخدم فهرسًا واحدًا. يعرض الغلاف تاريخ التصدير المحلي واسم ملف القالب والحد الأدنى لحجم الخط ووضع الخط المستخدَمَين في الفحص. يشير «جاهز» إلى الصفوف المدرجة في الملف، و«يحتاج إلى مراجعة» إلى الصفوف التي رصد فيها الفحص مشكلة في الجدول كاملًا، و«تم تخطيه» إلى جميع الصفوف المستبعدة. يبيّن الفهرس الرقم الأصلي لكل صف مدرج واسم ملفه النهائي ونطاق صفحاته الفعلي. يشمل الترقيم صفحات الغلاف الإضافية إذا امتدّ الفهرس إلى أكثر من صفحة.

عند طباعة سجلَّين أو أربعة سجلات لكل ورقة، يعرض الفهرس رقم الورقة التي يظهر عليها كل سجل، بما في ذلك ترتيب القص والتكديس. مثلًا، عند وضع سجلَّين لكل ورقة في دفعة تضم ثلاثة سجلات تسبقها صفحة غلاف واحدة، يشير السجلان الأول والثاني إلى الورقة 2، ويشير الثالث إلى الورقة 3.

لطباعة بصمات الملفات المصدرية مختصرةً أسفل الغلاف، فعّل «أدرج بصمات الملفات المصدرية على صفحة الغلاف» بعد تفعيل الغلاف. تظهر أول 12 خانة سداسية عشرية من كل بصمة. يكون الخيار متوقّفًا افتراضيًا ويسري في علامة التبويب الحالية. استخدم البصمات الكاملة في بيان JSON للتحقّق من محتوى الملفات.

من **إعدادات الإخراج**، يمكنك إضافة علامة مائية للطباعة. اختر `DRAFT` أو `CONFIDENTIAL` أو «مسودة» أو «سري»، أو أدخل نصًا مخصّصًا من 32 محرفًا كحدّ أقصى. تكون العلامة متوقّفة افتراضيًا. اختر زاوية −45° أو 0° أو 45°، واضبط عتامة العلامة بين 10٪ و25٪. تبدأ العلامة عند تفعيلها بزاوية 45° وعتامة 14٪. تتحقّق الأداة من توفر محارف العلامة في الخطوط المضمّنة قبل التصدير. تظهر العلامة على صفحات النماذج في ملف PDF المدمج للطباعة وفي ملفات PDF المسطّحة داخل ZIP.

افتح «رمز QR للطباعة (اختياري)» من **إعدادات الإخراج**، واختر إحدى زوايا الصفحة، وأدخل نمطًا مثل `CERT-{{ID}}` أو `CERT-[[@PADDED_ROW_001]]`. تتغيّر المعاينة مباشرة عند اختيار صف آخر أو تعديل قيم الصف الحالي. المقاس الافتراضي 48 نقطة. يشمل المربّع الأبيض، الذي يتراوح طول ضلعه بين 36 و72 نقطة، هامشًا أبيض بعرض أربع وحدات حول الرمز، ويبعد 9 نقاط عن حافتَي الزاوية المختارة. يظهر الرمز على كل صفحة من صفحات السجلات في ملف PDF المدمج للطباعة وفي ملفات PDF المسطّحة داخل ZIP. يمكنك إيقاف الرمز من قائمة المواضع.

الحد الأقصى للنص بعد تطبيق النمط هو 106 بايت لنص ASCII، أو 105 بايت بترميز UTF-8 إذا احتوى النص على محارف خارج ASCII. يتوقّف التصدير المطلوب عند وجود مرجع مفقود أو غير صالح، أو نص فارغ، أو محارف Unicode غير صالحة، أو تداخل مع حقل مرئي. يحمل الرمز نفسه النص الناتج من النمط.

لإنشاء رمز QR يمكن التحقّق منه باستخدام بيان الدفعة، اختر زاوية وفعّل خيار استخدام رمز QR لسجلّ الحيازة. يحمل الرمز بداية بصمة المصادر ورقم الصف في الجدول الأصلي، وتظلّ قيم الخلايا خارج الرمز. احفظ بيان الحيازة مع الملفات بعد التصدير. الخيار متوقّف افتراضيًا، وتظلّ الأنماط المخصّصة والإعدادات المحفوظة سابقًا قابلة للاستخدام.

قفل الحقول للطباعة يعني إزالة عناصر النموذج التفاعلية. تبقى الملفات بصيغة PDF عادية ويمكن تعديلها بأدوات تحرير PDF. إذا تعذّر التسطيح لأن أحد الحقول المرئية يفتقر إلى مظهر محفوظ صالح، نزّل ملفات ZIP القابلة للتعديل أو استخدم قالبًا يحتوي على مظاهر محفوظة لحقوله. افتح نسخة تجريبية في برنامج العرض أو المشاركة الذي ستستخدمه، وتحقّق من النص العربي والخيارات وترتيب الصفحات قبل إرسال الدفعة أو طباعتها. تغطّي اختبارات PDF.js وPyMuPDF ملفات ومسارات عرض محددة. اختبر النتيجة بنفسك إذا كنت ستستخدم iOS أو تطبيق «المعاينة» في macOS أو واتساب أو طابعة.

احفظ المعرّفات مثل `00123` كنص. راجع تنبيهات المصدر إذا حوّل Excel أحد المعرّفات إلى رقم قد تكون أصفاره الأولى أو بعض خاناته ضاعت. عندما ترتبط خلية تحتوي على صيغة بأحد الحقول، تستخدم الأداة آخر نتيجة حفظها Excel في الملف، أو تترك القيمة فارغة إذا لم تُحفَظ فيه نتيجة. راجع التنبيه وأعد حساب الجدول أو استبدل الصيغة بقيمة تحققت منها قبل الطباعة.

من **إعدادات الإخراج**، يمكنك استخدام خطوط نوتو المضمّنة أو اختيار ملف خط محلي بصيغة `.ttf` أو `.otf`. يعرض الفحص تنبيهًا إذا احتاج الحقل إلى حروف أو علامات يفتقر إليها الخط. عاين ملف PDF مع كل قالب وخط جديد. عند مسح اختيار الخط المخصّص، تعود الأداة إلى إعداد الخط المضمّن. تبقى بيانات الخط في علامة التبويب الحالية أثناء المعالجة، وقد يُضمَّن الخط في ملفات PDF التي تنشئها.

احفظ ربط الحقول ونمط تسمية الملفات والحد الأدنى لحجم الخط وإعداد الخط المضمّن وخيارات الإخراج في ملف JSON محلي. يُحفَظ ختم المكتبة مع إعدادات الربط في الإصدار 14. وتبقى الإصدارات المعتادة لبقية الإعدادات، ومنها 13 لقواعد التحقّق، و12 لتخطيط السجلات الأربعة، و11 للقواعد الشرطية عند غياب ذلك التخطيط. تظلّ الإصدارات من 1 إلى 13 قابلة للاستيراد، ومنها ختم الاعتماد السابق بتاريخ إصدار ثابت. يُحسب تاريخ الأعمدة المحسوبة عند تحميل الجدول. بعد الاستيراد، أعد اختيار ملف الخط المخصّص عند الحاجة. [إصدارات الإعدادات وقيمها الافتراضية](docs/subsystems/web-preview-seo.md#workbench-ux-standards)

استخدم زر حفظ المسودة بصيغة `.json` للاحتفاظ بتعديلات الخلايا وتغييرات التنظيف وملخّصها وإعدادات الربط والإخراج، بما فيها قواعد التحقّق وقواعد التعبئة الشرطية وربط الأعمدة المحسوبة وتنسيق النص والعلامة المائية ورمز QR وختم الاعتماد ولغة الغلاف وتخطيط أوراق ملف PDF المدمج وعمود التجميع. لاستعادة المسودة، اختر ملف PDF وجدول البيانات نفسيهما، وورقة العمل نفسها إذا كان الجدول بصيغة Excel، وملف الخط المخصّص نفسه إذا سبق أن استخدمته. ثم اضغط زر تحميل المسودة. تتحقّق الأداة من تطابق محتوى الملفات الأصلية واسم ورقة العمل حرفيًا، وتعرض تنبيهًا عند الاختلاف قبل تطبيق أي تغييرات. قد تحتوي المسودة على قيم من خلايا الجدول. تُحفظ في ملف JSON الذي تنزّله، دون نسخ إلى السحابة أو إلى مساحة تخزين المتصفح.

يظهر الامتداد `.pdf` عند الطرف الأيمن من أسماء الملفات المختلطة مثل `00001-ليلى حسن.pdf`. وفي بطاقة ملفات المصدر بالعربية تظهر نقطة امتداد `.xlsx` على يسار الأحرف في تلميح اختيار الجدول. يتطلّب وضع التعبئة حقولًا تفاعلية مدعومة، ويرفض نماذج XFA والملفات الموقّعة أو المشفّرة. تبقى ملفاتك على جهازك أثناء المعالجة والمعاينة والتصدير.

يجري عامل محلي في المتصفح (Web Worker) الفحص المسبق ويُجمّع ملفات ZIP وPDF المعدّة للطباعة في الخلفية. يجري الفحص على مجموعات من 25 صفًا. عند التصدير، يعالج العامل ملف PDF لكل صف على حدة ويعرض عدد الصفوف المنجزة. يوقف الإلغاء العامل النشط، ويعيد الاستئناف فحص الملفات والتعديلات المحمّلة. في المتصفحات التي لا تدعم Web Worker، تجري المعالجة محليًا في واجهة المتصفح. يحتفظ البرنامج بقدر محدود من ملفات الصفوف المؤقتة أثناء المعالجة، ويحتاج الملف النهائي كاملًا إلى مساحة في ذاكرة المتصفح. وتختلف المساحة بحسب القالب وعدد الصفحات وحجم الملف الناتج.

في دليلَي تعبئة PDF على `/ar/pdf-mail-merge` و`/arabic-pdf-form-filler` يمكنك التبديل بين عرض تُقصّ فيه أجزاء من الحروف وعرض يضبط موضعها بحسب حدود الحروف وعلامات التشكيل في المثال الاصطناعي `بَنِي يَمَن / سَلْمَى بِنْت يَاسِين`. تحقّق من نصّك في معاينة PDF.

راجع [واجهة العمل بالعربية مع عينة اصطناعية](docs/reports/screenshots/m3/desktop-m3-ar-rtl-filenames.png) و[سيناريو العرض بالعربية والإنجليزية](docs/launch/demo-walkthrough.md).

#### مسارات الأرشيف وأسماء الملفات

في «تعبئة ملفات PDF»، فعّل «استخدم مسارات مخصّصة للأرشيف» ضمن إعدادات الإخراج. استخدم نمط مجلدات نسبيًا مثل `{{Department}}/{{Date}}` ونمط اسم ملف مثل `{{ID}}_{{Name}}.pdf` للحصول على مسار مثل `Riyadh/2026-11-29/00123_نور.pdf`. اكتب عناوين الأعمدة كما تظهر في الجدول، واستخدم أربعة مستويات من المجلدات على الأكثر. اترك نمط المجلدات فارغًا لحفظ الملفات في جذر الأرشيف. اختر «بلا تجميع» لاستخدام المسارات المخصّصة. لتنزيل ملفات طباعة مدمجة منفصلة لكل مجموعة، استخدم التجميع حسب عمود.

- يحافظ وضع «احتفظ بالأحرف العربية» (`preserve-arabic`) على العربية ومحارف Unicode المسموح بها بعد تطبيعها بصيغة NFC. يحوّل وضع «استخدم أحرف ASCII فقط» (`ascii-safe`) الحروف العربية إلى مقابلات لاتينية ويحصر الأسماء في محارف ASCII المسموح بها. تبقى الأصفار البادئة في المعرّفات النصية مثل `00123`.
- راجع أول خمسة مسارات مقرّرة داخل ZIP وعدد المسارات التي عُدّلت قبل التصدير. تُنقَّح المحارف غير الصالحة والأسماء المحجوزة. عند تطابق المسارات بعد تجاهل حالة الحروف، تضاف لاحقات مثل `_02` و`_03`. لا يتجاوز المسار الكامل 180 وحدة ترميز UTF-16، بما فيها الامتداد `.pdf`.
- يحفظ الإصدار 16 من إعدادات الربط خيارات المسارات، وتظلّ قواعد التسمية والتجميع الأصلية سارية عند تحميل الإصدارات 1 إلى 15. عند تفعيل الأداة، يسجّل تقرير الفحص بصيغة JSON وبيان الحيازة الحقلين `plannedArchivePaths` و`pathSanitizations`. [قواعد المسارات وحقول البيان](docs/subsystems/pdf-engine.md#archive-path-planning)

#### ربط جدول بحث

1. في «تعبئة ملفات PDF»، اختر جدول البيانات الأساسي بصيغة CSV أو Excel. افتح «إرفاق جدول البحث (CSV/XLSX)» في قسم الجدول واختر الملف الثاني. لتجربة الخطوات ببيانات خيالية، اختر «نموذج اصطناعي ثنائي اللغة للموظفين والأقسام».
2. في ملفات Excel، اختر ورقة العمل الظاهرة المطلوبة في كل مصنّف. تُفتح أول ورقة ظاهرة افتراضيًا. حدّد «مفتاح الجدول الأساسي» و«مفتاح جدول البحث». مثلًا، اربط عمود `DeptCode` في جدول الموظفين بعمود `Code` في جدول الأقسام. تُقارَن المفاتيح حرفيًا مع مراعاة حالة الأحرف والمسافات والأصفار البادئة ومحارف Unicode. القيمة `001` تختلف عن `1`. احفظ المعرّفات في Excel كخلايا نصية للاحتفاظ بالأرقام كما هي في الملف الأصلي.
3. راجع نسبة المطابقة وتنبيهات الصفوف. إذا تكرّر أي مفتاح في جدول البحث، تتوقّف الدفعة كاملة حتى لو لم يحتج إليه أي صف في الجدول الأساسي. صحّح الصفوف المشار إليها في الملف وأعد اختياره. وتتوقّف الدفعة افتراضيًا إذا وجد صف أساسي بلا تطابق. استخدم «السماح بحقول ربط فارغة» فقط عندما تكون القيم الفارغة مقبولة. تبقى الصفوف الأساسية ضمن الدفعة ويسجّل الفحص عددها في `unmatchedKeysCount`.
4. اختر الأعمدة المضافة في «ربط الحقول»، وعاين الصفوف المتأثرة ثم راجع الفحص المسبق قبل التصدير. يبقى ترتيب الصفوف الأساسية وقيمها كما هي. تحصل أعمدة البحث عدا المفتاح على بادئة محجوزة مثل `Lookup.Department`، وتُستخدم `Lookup2.` ثم `Lookup3.` عند تعارض الأسماء مع أعمدة الجدول الأساسي.

يسجّل بيان الحيازة وشهادة ما قبل الطباعة بصمتَي SHA-256 للملفَّين الأصليَّين والاسم الحرفي لكل ورقة Excel مختارة. تغطّي البصمة المصنّف كاملًا. [حقول بيان الحيازة](docs/subsystems/pdf-engine.md#custody-manifest) · [شهادة ما قبل الطباعة](#شهادة-ما-قبل-الطباعة) · [أوامر الربط دون اتصال](docs/subsystems/cli-automation.md#lookup-table-walkthrough--تجربة-ربط-جدول-البحث)

استخدم «إزالة جدول البحث» قبل حفظ مسودة دفعة محلية أو تحميلها.

#### مكتبة أختام الاعتماد

1. افتح واجهة تعبئة PDF على `/ar/pdf-mail-merge` أو `/`، وحمّل القالب والجدول واختر صفًا جاهزًا. من **إعدادات الإخراج**، افتح «ختم الاعتماد الرسمي (اختياري)»، واختر «معتمد» أو «سري للغاية» أو «مسودة» أو «مدفوع» أو «صورة طبق الأصل».
2. لتخصيص الختم، عدّل السطر الرئيسي بالعربية والسطر الثانوي بالإنجليزية. اختر إطارًا مستطيلًا مزدوجًا أو شارة مستديرة الزوايا أو حلقة دائرية. اختر حبرًا كحليًا داكنًا أو أخضر داكنًا أو أحمر قرمزيًا أو رماديًا فحميًا. حدّد زاوية الصفحة، ويمكنك إضافة التاريخ أو معرّف الدفعة. الحدّ الأقصى لكلّ من سطرَي النص 32 محرفًا بترميز Unicode. تُملأ قيمة السطر الإضافي من الدفعة الحالية.
3. راجع معاينة PDF للصف المحدّد. تظهر رسالة إذا ضاقت مساحة الصفحة أو لم يتّسع الختم للنص أو تداخل مع حقل ظاهر أو رمز QR. غيّر زاوية الختم أو الرمز، أو عدّل الختم أو أوقفه، قبل تصدير ملفات الطباعة.
4. استخدم «صدّر قالب الختم» لحفظ الختم في ملف JSON بالإصدار 1. في دفعة أخرى، استخدم «استورد قالب ختم» بالعربية أو الزر المقابل بالإنجليزية، ثم تحقّق من موضعه على القالب الجديد.

يُرسم الختم على صفحات السجلات في ملفات ZIP المسطّحة وملفات PDF المدمجة للطباعة، بما فيها الملفات المنفصلة حسب المجموعة وتخطيطات السجلَّين أو السجلات الأربعة لكل ورقة. تبقى الحقول التفاعلية في أرشيف ZIP القابل للتعديل. يتطلّب التوقيع الرقمي أو إثبات هوية جهة الإصدار دليلًا مستقلًا. [صيغة ختم الإصدار 1 وفحوص الموضع](docs/subsystems/pdf-engine.md#approval-seal-presets) · [مثال من الطرفية](docs/subsystems/cli-automation.md#approval-seal-walkthrough--تجربة-أختام-الاعتماد)

لإضافة ختم بتاريخ إصدار ثابت، فعّل «إضافة ختم الاعتماد الرسمي» وأدخل النصَّين والتاريخ بصيغة `YYYY-MM-DD`. احفظ هذا الخيار مع إعدادات الربط أو مسوّدة الدفعة.

#### مسودات البريد دون اتصال

1. في واجهة تعبئة PDF، حمّل الجدول وأكمل الفحص المسبق. حدّد ما إذا كنت تريد كل الصفوف الجاهزة أو الصفوف المحدّدة فقط. من «إعدادات الإخراج»، افتح «مسودات البريد الإلكتروني (.eml)» واختر «عمود بريد المستلم» من الورقة الحالية.
2. اكتب «الموضوع» و«الرسالة». يمكنك مثلًا كتابة `Certificate / شهادة — {{Name}}`. يُستبدل `{{Name}}` بقيمة الخلية تحت عنوان العمود المطابق حرفيًا وفي خطوة واحدة. تبقى قيمة الخلية نصًا حرفيًا حتى لو احتوت على رمز آخر. يمكن أن تتألّف الرسالة من عدة أسطر. يحتاج كل صف جاهز في النطاق إلى عنوان بريد واحد بأحرف ASCII، مثل `layla@example.test`. يتوقّف إنشاء الحزمة إذا كان العنوان مفقودًا أو غير صالح أو تضمّن اسم عرض أو قائمة عناوين. وينطبق ذلك أيضًا على رموز الأعمدة غير الصالحة أو المجهولة وعلى فواصل الأسطر في عنوان المستلم أو الموضوع أو اسم المرفق. صحّح الصف أو الإعداد ثم أعد المحاولة.
3. اختر «مسودات البريد للعمل دون اتصال (.zip)». يحتوي الأرشيف على ملف `.eml` لكل صف جاهز في النطاق، بعنوان مستلم واحد وملف PDF مطابق لنسخة الصف في أرشيف الملفات الفردية الحالي، سواء كانت قابلة للتعبئة أو مسطّحة. يتضمّن الأرشيف سجل التوزيع بصيغتَي CSV وJSON وبيان حيازة لملفات PDF المرفقة. نزّل نسخة مستقلة عبر «سجل التوزيع (.csv)». يسجّل الملف رقم الصف الأصلي وعنوان المستلم واسم المرفق وبصمتَي SHA-256 للمرفق والمسودة.
4. فك ضغط الأرشيف على جهاز موثوق. طابق المستلم والمرفق مع سجل التوزيع، ثم افتح المسودة أو استوردها في برنامج البريد. تختلف طريقة التعامل مع `.eml` حسب البرنامج. تحقّق من إمكانية تحرير المسودة ومن المرفق قبل الإرسال. تُنشئ ArabiForm الملفات محليًا دون SMTP أو تفويض لخدمة البريد أو إرسال تلقائي.

تعامل مع الأرشيف والسجل بصيغتَيه كملفات حسّاسة. فهي تضمّ عناوين المستلمين، وتضمّ المسودات أيضًا نص الرسالة وملفات PDF المرفقة. [مثال من الطرفية مع نسخة اختيارية](docs/subsystems/cli-automation.md#email-drafts-and-review-masks--مسودات-البريد-وحجب-القيم)

#### نسخ المراجعة المحجوبة

من «إعدادات الإخراج»، افتح «نسخ المراجعة المحجوبة». تحت «حجب القيمة للمراجعة»، اختر «أبقِ آخر 4 محارف» أو «احجب القيمة كاملة» لكل حقل نصي مرتبط تريد حمايته. افحص معاينة PDF ثم صدّر النسخ. يحوّل الخيار الأول `0012345678` إلى `******5678` ويحجب القيم المكوّنة من أربعة محارف مرئية فأقل بالكامل. يُعدّ الحرف العربي مع علامات تشكيله محرفًا واحدًا هنا. يستبدل الحجب الكامل كل محرف مرئي بنجمة ASCII واحدة `*`، وتبقى القيم الفارغة فارغة. يحدث الحجب قبل تنسيق الأرقام ورسم الحروف وفحص ملاءمتها للحقل. اختر «بلا حجب» عند إعداد النسخ الأصلية. تُطبّق خيارات الحجب في الجلسة الحالية فقط ولا تُحفظ مع إعدادات الربط أو مسودات الدفعة.

يسجّل بيان الحيازة `redactedReview: true` وأسماء الحقول التي حُجبت بالفعل ضمن التصدير. يقتصر الحجب على حقول PDF المحدّدة. قد تبقى القيم الأصلية في ملفات المصدر ومحرّر الصفوف ومحتوى القالب أو الحقول الأخرى. إذا استخدم نمط التسمية عمودًا محميًا، تعيّن ArabiForm أسماء مثل `row-0002.pdf`. اختر أعمدة أخرى إذا استُخدم عمود محمي للتجميع أو نص QR المخصّص أو عناوين البريد أو رموز الأعمدة داخل الرسالة. راجع محتوى القالب والحقول الأخرى والأسماء والأختام والرسائل وأي ملفات مرافقة قبل المشاركة. [تفاصيل الحجب](docs/subsystems/pdf-engine.md#redacted-review-copies)

#### الطباعة بتدرجات الرمادي

1. في واجهة تعبئة PDF، اختر صفًا جاهزًا وفعّل «معاينة الطباعة بتدرجات الرمادي» لرؤية الصفحة الحالية بالرمادي في المعاينة. يقتصر أثر هذا الخيار على العرض.
2. من «إعدادات الإخراج»، فعّل «تصدير ملفات PDF أحادية اللون للطباعة (DeviceGray)» لتغيير الألوان التي ترسمها ArabiForm في الملفات الناتجة. يظهر النص المرتبط ورمز QR بالأسود على الأبيض، بنسبة تباين محسوبة قدرها 21 إلى 1. تُرسَم أختام الاعتماد بالأسود والعلامات المائية بالرمادي. ويستخدم الغلاف وعلامات القص تدرجات الرمادي أيضًا. قد تظلّ الألوان موجودة في عناصر القالب ومظاهر الحقول التي أُعيد استخدامها.

يُحفَظ وضع الطباعة الأحادية عند تفعيله في الإصدار 15 من إعدادات الربط، وكذلك في مسودّة الدفعة المحلية. تظلّ الألوان هي الإعداد الافتراضي عند تحميل الإصدارات من 1 إلى 14. يمكن مراجعة نسب التباين في بيان الحيازة وشهادة ما قبل الطباعة الخاصة بالملف المدمج. تقيس النسب التباين على خلفية بيضاء. اطبع عيّنة على الطابعة والورق المخصّصَين للدفعة لمراجعة النتيجة. [تفاصيل الرسم وحقول بيانات الطباعة](docs/subsystems/pdf-engine.md#monochrome-print)

#### شهادة ما قبل الطباعة

بعد الفحص المسبق، اختر «نزّل شهادة ما قبل الطباعة (.pdf)» لحفظ `print-shop-certificate.pdf` في صفحة واحدة بالعربية والإنجليزية. تخصّ هذه الوثيقة ملف الطباعة المدمج `arabiform-merged.pdf`. يمكنك تنزيل أحد الملفَّين أولًا، ويظلّ محتوى ملف الطباعة مطابقًا لبصمته ما دام التحديد وإعدادات الإخراج كما هما. تعرض الوثيقة أسماء قالب PDF وجدول البيانات وملف الطباعة المدمج وبصمات SHA-256 الكاملة لها، وعدد الصفوف المدرجة والمستبعدة، والتخطيط وعدد الأوراق وصفحات الغلاف، والخطوط المضمّنة، وأصغر حجم للنص المرتبط بعد تغيير المقياس عند توفّر القياس.

إذا تعذّر رسم اسم ملف بالخطوط المضمّنة، تظهر عبارة بديلة مكانه على الصفحة. تجد الأسماء الأصلية وقائمة الخطوط المضمّنة بصيغة JSON في حقل «الموضوع» ضمن خصائص الشهادة. استخدم بصمة SHA-256 الكاملة المطبوعة على الصفحة للتحقّق من محتوى الملف.

تشير عبارة «0 clipped fields verified» إلى اجتياز النص المرتبط في الصفوف الجاهزة المدرجة فحص اتساع الحقول للحروف المرسومة. قد تكون هناك صفوف أخرى مستبعدة. تستطيع المطبعة مطابقة بصمة SHA-256 للملف المدمج المستلَم مع البصمة في هذه الوثيقة غير الموقّعة. يُفحَص تصميم القالب الأصلي والقص والناتج الفعلي للطابعة وهوية جهة الإصدار بوسائل مستقلة. تُنشأ الوثيقة محليًا عند نجاح تجهيز الملف المدمج ووجود صف جاهز واحد على الأقل. لها ملف مستقل عن ملفات المجموعات وبيان الحيازة.

#### فحص ما قبل التصدير

1. من واجهة تعبئة PDF، افتح «افحص قبل التصدير» في شريط الأدوات. إذا كانت واجهة التعبئة فارغة، اختر «حمّل عينة الاختبار بالعربية والإنجليزية» لتجربة الفحصين ببيانات خيالية.
2. افتح «سلامة الطباعة» لرؤية خط القص وحدّ امتداد الطباعة والمنطقة الآمنة في معاينة PDF. يُقاس الهامش الآمن إلى داخل خط القص. قيمته الافتراضية 5 مم ويمكن ضبطه بين 3 و15 مم. تبيّن الملاحظة الحافة المعنيّة والمسافة الناقصة عن الهامش المطلوب بالمليمتر.
3. افتح «فحص النص العربي والإنجليزي» لمعرفة الصف والحقل لكل ملاحظة. يشمل الفحص علامات الاتجاه المخفية، وأرقام الهاتف والآيبان، والأسعار العشرية والعملات، والقيم ذات الإشارة والنسب المئوية، والتواريخ، ورموز المنتجات، والروابط وعناوين البريد، والأقواس وعلامات الاقتباس، واختلاط أشكال الأرقام، والتشكيل العربي.
4. تبقى القيم كما هي أثناء المراجعة. اختر «أصلح كل المشكلات الآمنة» لتطبيق تصحيحات الاتجاه المدعومة ومعرفة عدد الخلايا التي تغيّرت. تبقى الأرقام والمبالغ والأصفار البادئة ورموز المنتجات كما أُدخلت. راجع ما تبقّى من ملاحظات، ثم اختر «نزّل تقرير الفحص (.json)» أو «نزّل تقرير الفحص (.csv)». يحتفظ تقرير JSON ببصمات SHA-256 للملفات الأصلية حتى بعد التنظيف.

يشير الأخضر إلى أن الفحص الحالي لم يجد مشكلات، والأصفر إلى ملاحظات تستدعي المراجعة، والأحمر إلى مشكلات مهمة تُعالَج قبل التسليم. ترشدك الألوان في المراجعة، وتظلّ شروط قبول PDF وجاهزية الصفوف جزءًا من عملية التعبئة. اتفق مع المطبعة على مقاس القص وامتداد الطباعة. افحص الألوان وتغطية التصميم خارج خط القص في نسخة مطبوعة من الملف النهائي.

تتيح دالة مستقلة عن الواجهة في الإصدار v3.6.0 إعداد ملخّص قابل للمشاركة لفحص اتجاه النص والطباعة قبل التعديل وبعده بصيغة HTML تعمل دون اتصال أو بصيغة JSON. لتنزيل تقرير الفحص من واجهة العمل، اتّبع الخطوات أعلاه. [عقد تصدير الملخّص](docs/subsystems/commercial-and-seo.md#diagnostic-summary-exports)

[تفاصيل فحص الطباعة والنص](docs/subsystems/pdf-engine.md#dual-preflight-inspector) · [أمر الفحص دون اتصال والتقرير](docs/subsystems/cli-automation.md#dual-preflight-walkthrough)

#### التحقق من بيانات الجدول

من «ربط الحقول»، افتح «التحقق من بيانات الجدول» واختر «أضف قاعدة تحقق». حدّد عمود الجدول وقاعدة التحقّق ثم اضغط «طبّق القاعدة». يمكنك التحقّق من أعمدة غير مرتبطة بحقول PDF. تُفحَص قيمة الخلية بعد التعديل أو التنظيف وقبل تنسيقها لملف PDF. إذا تغيّر عنوان عمود تستخدمه قاعدة محفوظة أو غاب عن ورقة العمل، تظلّ صفوفه بحاجة إلى مراجعة إلى أن تستعيد العنوان الأصلي أو تعدّل القاعدة.

| القاعدة | القيم المقبولة |
| --- | --- |
| مطلوب | قيمة فيها محرف واحد على الأقل غير المسافات البيضاء. |
| الآيبان (`Mod-97`) | حروف لاتينية كبيرة وأرقام `0–9` وفق الطول والصيغة المحدّدَين للبلد المدعوم، مع اجتياز فحص `ISO 13616`. يتجاهل الفحص المسافات العادية مع إبقائها في القيمة. يبقى الصف بحاجة إلى مراجعة إذا أمكن تبديل محرفين مختلفين متجاورين والحصول على قيمة أخرى تجتاز الفحص. |
| تاريخ `ISO` | تاريخ ميلادي موجود فعلًا مكتوب بالأرقام `0–9` بصيغة `YYYY-MM-DD`. يُقبل `2024-02-29` ويُرفض `2026-02-29` و`2026-04-31`. |
| عدد أرقام محدّد | من 1 إلى 32 رقمًا من `0–9` حسب العدد المختار، دون مسافات أو فواصل. يتكوّن `0012345678` من عشرة أرقام. احفظ المعرّفات كنص للإبقاء على الأصفار البادئة. |
| البريد الإلكتروني | عنوان واحد مكتوب بمحارف `ASCII` دون أسطر جديدة أو اسم عرض أو قائمة مستلمين. |
| قائمة القيم المسموح بها | تطابق حرفي مع إحدى القيم، مع مراعاة حالة الحروف. أدخل قيمة واحدة في كل سطر. فعّل «تجاهل المسافات في بداية القيمة ونهايتها» عند الحاجة. |

اختر «جرّب مثال رواتب الخليج الاصطناعي للتحقق من IBAN» لاستبدال الملفات والإعدادات الحالية بمثال فيه ثلاثة صفوف خيالية، أحدها جاهز والآخران بحاجة إلى مراجعة. من قائمة المراجعة، غيّر `IBAN` في الصف الثاني من `SA31 0000 0000 0000 0001 0002` إلى `SA31 0000 0000 0000 0001 0001`، وغيّر `Effective Date` في الصف الثالث من `2026-02-29` إلى `2026-02-28`. اضغط «تمّ التعديل» وتأكّد من انتقال الصف إلى حالة الجاهزية. تبقى الصفوف التي تحتاج إلى مراجعة خارج ملفات PDF المصدّرة. تعرض تقارير الفحص بصيغتَي CSV وJSON رقم الصف الأصلي وعنوان العمود والقاعدة وسبب الإخفاق. [تفاصيل القواعد والتقارير](docs/subsystems/roster-mapper.md#roster-schema-validation) · [تجربة التحقق من الطرفية](docs/subsystems/cli-automation.md#roster-validation-walkthrough--تجربة-التحقق-من-بيانات-الجدول)

#### قواعد التعبئة الشرطية

من «ربط الحقول»، افتح «قواعد التعبئة الشرطية» واختر «أضف قاعدة». حدّد حقل PDF مرتبطًا وعمودًا من الجدول وشرطًا. يمكنك كتابة نص أو مسحه، أو تحديد خانة اختيار أو إلغاء تحديدها، أو اختيار قيمة موجودة في قائمة منسدلة أو مجموعة أزرار اختيار. تُطبّق أول قاعدة مطابقة على كل حقل في كل صف. ارفع القاعدة في القائمة لإعطائها الأولوية. إذا لم تنطبق أي قاعدة، يأخذ الحقل قيمته من الربط المعتاد.

تُقارَن النصوص حرفيًا، مع التمييز بين حالة الحروف. يشمل اختبار الفراغ الخلايا التي تحتوي على مسافات بيضاء فقط. تتجاهل المقارنة الرقمية المسافات المحيطة وتقارن القيم العشرية بدقّة. لا يطابق الشرط الرقمي إلا القيم الرقمية. تعتمد القواعد على قيم الجدول الحالية بعد التعديلات والتنظيف. في إجراء كتابة النص، يستبدل البرنامج الرمز مثل `{{Role}}` بقيمة العمود ذي العنوان المطابق في خطوة واحدة. ثم يطبّق تنسيق الأرقام ويفحص حدّ المحارف وتوفّر الحروف واتساع الحقل لها.

اختر «جرّب مثال VIP وStandard الاصطناعي» لتحميل صفّين ببيانات خيالية. يكتب صفّ `VIP` النص `كبار الشخصيات / VIP` في حقل `Name` ويحدّد خانة `Consent`. يحتفظ صفّ `Standard` بالاسم المرتبط وتبقى خانة الموافقة فيه خالية. راجع عدد الصفوف التي تنطبق عليها كل قاعدة، واختر صفًا لمراجعة معاينة PDF. تسجّل تقارير الفحص بصيغتَي CSV وJSON القواعد المطبّقة في `ruleApplied`. [مثال من الطرفية باستخدام الإصدار 11](docs/subsystems/cli-automation.md#conditional-rule-walkthrough--تجربة-القواعد-الشرطية)

### تشغيل الدفعات من الطرفية

استخدم Node.js 24 ونسخة npm المرفقة معه. من مجلد الشفرة المصدرية، ثبّت الحزم باستخدام `npm ci --ignore-scripts`. يمكن أن يتّصل التثبيت بمستودع npm أو يستعين بذاكرة تخزين مؤقت مُعدّة مسبقًا. بعد التثبيت، تعالج الأداة ملفاتك دون اتصال باستخدام خطوط نوتو المضمّنة ومحرّكات PDF نفسها المتاحة في واجهة العمل.

```sh
npm run arabiform-cli -- --mode studio --template certificate-bilingual --out-dir ./arabiform-demo/starter
```

ينشئ `studio` قالبًا ثنائي اللغة قابلًا للتعبئة وجدول CSV اصطناعيًا مطابقًا. يفحص `preflight` دفعة CSV أو Excel ويكتب تقارير الفحص. ينتج `fill` أرشيفَي ZIP للملفات القابلة للتعديل والمسطّحة وملف PDF مدمجًا للطباعة. يجمع `packet` من قالبين إلى أربعة في ملف PDF مسطّح لكل شخص جاهز. يستخرج `extract` قيم الحقول المحفوظة من ملف PDF واحد إلى 200 ملف. يقارن `verify` بايتات الملف أو سجلّ رمز QR ببيان دفعة غير موقّع. يقارن `diff-template` إصدارَي قالب ويتيح ترحيل إعدادات الربط المحفوظة.

شغّل `npm --silent run arabiform-cli -- --mode tafqeet --amount 299.50 --currency SAR` لكتابة مبلغ واحد بالحروف العربية. يؤدي إدخال مبلغ غير صالح أو عملة غير مدعومة إلى رمز الخروج `2`. استخدم `--mode studio --starter-template attendance-sheet --out-dir ./arabiform-demo/attendance` لإنشاء سجلّ الحضور وجدول CSV اصطناعي مطابق على جهازك. يقبل الخيار أيضًا `leave-request` و`eosb-settlement` و`delivery-note` و`purchase-order` و`salary-payslip`. [أوامر إنشاء النماذج العشرة وتعبئتها](docs/subsystems/cli-automation.md#tafqeet-and-mena-starter-walkthrough)

استخدم `--mode saudi-eosb --monthly-wage 5000.00 --start-date 2020-01-01 --end-date 2026-01-01 --reason resignation` لتقدير المكافأة. أضف `--out-dir` لحفظ صفّ التقدير في ملف CSV لتعبئة المخالصة. استخدم `--mode hijri-date --gregorian 2024-02-29` لتحويل تاريخ ميلادي، أو مرّر `--hijri 1448-09-15` للتحويل من الهجري. يطبع الأمران النتيجة بصيغة JSON. [أوامر الحاسبتين دون اتصال](docs/subsystems/cli-automation.md#saudi-end-of-service-and-hijri-date-walkthrough)

لتقدير نسبة التوطين لأغراض التخطيط، شغّل `npm --silent run arabiform-cli -- --mode saudi-nitaqat --saudi-count 8 --non-saudi-count 12 --target-bps 3000 --out-dir ./arabiform-demo/nitaqat`. يكتب الأمر الملخّص بصيغتَي PDF وCSV ويطبع التقدير بصيغة JSON. [الأوزان وأسماء الملفات ورموز الخروج](docs/subsystems/cli-automation.md#saudi-nitaqat-walkthrough)

بعد فتح نموذج جاهز، اختر «وصفة سطر الأوامر للقالب الجاهز» ضمن «أمر التشغيل المحلي». اختر واجهة الأوامر، وراجع معرّف النموذج ومسار الجدول والحقول المحسوبة ونمط اسم الملف، ثم انسخ الأمر أو احفظه. نفّذه من مجلد الشفرة المصدرية بعد تثبيت الحزم وحدّد مسار جدولك المحلي. صدّر إعدادات الربط إذا أردت إعادة استخدام ربط الحقول أو إعدادات الطباعة. [متطلبات الأمر وحدوده وأمثلة جاهزة للتشغيل](docs/subsystems/cli-automation.md#starter-cli-recipes)

استخدم `--mode statement-pack --roster <csv-or-xlsx> --out-dir <dir>` لإعداد كشوف مفصّلة باللغتين. يعني رمز الخروج `0` أن الأداة كتبت الملفات الثلاثة. يعني `2` توقّف الحزمة دون كتابة أي ملف. ويشير `1` إلى خطأ في صيغة الأمر أو في التعامل مع الملفات. [أمر تجربة الكشوف وخياراته](docs/subsystems/cli-automation.md#statement-pack-walkthrough--تجربة-حزمة-الكشوف-المفصلة)

استخدم `--mode inspect-prepress --template <pdf> --data <csv-or-xlsx> --out-dir <dir>` لفحص الطباعة والنص المختلط محليًا. رمز الخروج عند اكتمال الفحص هو `0` افتراضيًا. أضف `--strict-prepress` للحصول على الرمز `2` عند بقاء ملاحظات حمراء أو صفراء بعد التنظيف المطلوب عبر `--clean-bidi`. تُحفَظ التقارير في الحالتين. [أمثلة اصطناعية وملفات الإخراج](docs/subsystems/cli-automation.md#dual-preflight-walkthrough)

عند تعبئة PDF من جدول واحد، صدّر إعدادات الربط وافتح «أمر التشغيل المحلي» لنسخ أمر التعبئة بالإعدادات الحالية. مرّر ملف JSON مع `--preset` لاستخدام قواعد التحقّق والقواعد الشرطية وتنسيق الحقول وخيارات الطباعة المحفوظة. يمنع `fill --strict` تصدير دفعة التعبئة عند إخفاق أي صف. رمز الخروج `0` للنجاح دون مشكلات، و`2` للتنبيه أو المنع، و`1` لخطأ في صيغة الأمر أو التعامل مع الملفات. قد ينتهي `packet` بالرمز `2` مع تصدير ملفات الأشخاص الجاهزين. وقد ينتهي `diff-template` بالرمز `2` بسبب تغيّرات في بنية القالب مع حفظ التقارير وإعدادات الربط المُرحّلة الصالحة. [أمثلة الطرفية والخيارات وملفات الإخراج](docs/subsystems/cli-automation.md)

استخدم `fill --seal-preset approved` لإضافة ختم اعتماد مضمّن، أو مرّر مسار ملف JSON للختم مكان `approved`. يُستخدم الختم المحدَّد مكان أي ختم محفوظ في `--preset` لهذه الدفعة. إذا كان محتوى الختم غير صالح أو تعارض موضعه مع حقل أو رمز QR، تخرج الأداة بالرمز `2` قبل كتابة أي ملف من مخرجات الدفعة. [أمثلة الأختام ثنائية اللغة](docs/subsystems/cli-automation.md#approval-seal-walkthrough--تجربة-أختام-الاعتماد)

استخدم `fill --imposition 4-up --print-certificate` للحصول على ملف الطباعة المدمج بأربعة سجلات لكل ورقة A4 وملف مستقل لشهادة ما قبل الطباعة. [تجربة بعينة اصطناعية](docs/subsystems/cli-automation.md#4-up-print-shop-walkthrough--تجربة-الطباعة-بأربعة-سجلات-لكل-ورقة)

أضف `--monochrome-print` إلى `--mode fill` أو `--mode packet` لرسم محتوى ArabiForm بتدرجات الرمادي في الملفات الناتجة. [أمثلة التعبئة وتجميع الحزم من الطرفية](docs/subsystems/cli-automation.md#monochrome-print-walkthrough--تجربة-الطباعة-بتدرجات-الرمادي)

استخدم `fill --dispatch-eml` مع عمود المستلم وقالبَي الموضوع والرسالة لإضافة أرشيف المسودات وسجلَّي التوزيع. استخدم `--redact-field` مع `preflight` أو `fill` لفحص قيم نسخ المراجعة وحجبها في التشغيل الحالي. [أمثلة إنشاء المسودات وحجب القيم من الطرفية](docs/subsystems/cli-automation.md#email-drafts-and-review-masks--مسودات-البريد-وحجب-القيم)

استخدم `--mode diff-batch --previous <old.zip> --next <new.zip> --out-dir <dir>` لمقارنة الأرشيفَين وكتابة ملفات المقارنة وإعادة الطباعة الأربعة. يدلّ رمز الخروج `0` على اكتمال المقارنة سواء ظهرت فروق أم لا، ويدلّ الرمز `2` على رفض أحد الأرشيفَين أو أحد ملفاته. [أمر المقارنة بعينة اصطناعية](docs/subsystems/cli-automation.md#batch-comparison-walkthrough--تجربة-مقارنة-الدفعات)

استخدم `--mode merge-ledgers`، وكرّر `--manifest <path>` من مرتين إلى 12 مرة، وحدّد `--out-dir <dir>` لدمج بيانات الحيازة. أضف `--require-single-template` لإيقاف التصدير عند اختلاف بصمات القوالب، و`--strict-collisions` لإيقافه عند تكرار سجلّ بين الدفعات. يعني الرمز `0` أن الأداة كتبت الملفات الأربعة، وقد تتضمّن تنبيهات. يعني الرمز `2` توقّف التصدير دون كتابة أيٍّ منها. [أمر الدمج ورموز الخروج](docs/subsystems/cli-automation.md#ledger-consolidation-walkthrough)

في `preflight` أو `fill` أو `packet`، استخدم `--lookup-table <csv-or-xlsx>` مع `--join-primary-key <header>` و`--join-lookup-key <header>`. استخدم `--lookup-sheet <name>` لاختيار ورقة البحث الظاهرة باسمها الحرفي. يسمح `--allow-unmatched-lookup` بإبقاء قيم البحث المفقودة فارغة مع تسجيل عددها في التقرير. عند منع الربط بسبب مفاتيح مكرّرة أو غير مطابقة، تخرج الأداة بالرمز `2` قبل كتابة ملفات PDF أو ZIP. [الأوامر وحقول بيان الحيازة](docs/subsystems/cli-automation.md#lookup-table-walkthrough--تجربة-ربط-جدول-البحث)

في `preflight` أو `fill` أو `packet`، استخدم `--folder-pattern '{{Department}}/{{Date}}'` و`--filename-mode preserve-arabic` أو `--filename-mode ascii-safe`. يؤدي نمط غير صالح مثل `../{{Department}}` إلى الخروج بالرمز `2` دون كتابة أي ملف. [أوامر مسارات الأرشيف](docs/subsystems/cli-automation.md#archive-path-walkthrough--تجربة-مسارات-الأرشيف)

### التحقق محليًا

بعد تثبيت الحزم، يمكن تنفيذ الاختبارات بالملفات الاصطناعية المرفقة دون اتصال بالإنترنت. يشغّل `npm run test:fuzz` حالات قابلة للتكرار تشمل قراءة الجداول وتعبئة النماذج واستخراج قيمها، وفحص مسارات الأرشيف والخطوط والطباعة والأختام وبصمات الملفات والطرفية، ودمج بيانات الحيازة، وتجميع بنود الكشوف وتوزيعها على الصفحات، والتفقيط، وحدود سنوات الخدمة، والتحويل ذهابًا وإيابًا بين التاريخين الهجري والميلادي. يتطلّب قبول A11 اجتياز 87,000 حالة على الأقل دون استبعاد أي حالة أو انهيار الاختبار. تشمل الحالات الجديدة حدود النسب الموزونة واقتباس الوسائط في أوامر التعبئة. تُفحَص النماذج العشرة في PyMuPDF بتكبير 4 أضعاف. افحص ملفًا تجريبيًا ببياناتك وبرنامج عرض PDF والطابعة قبل طباعة الدفعة.

استخدم [أوامر التحقق المحلية](#run-and-verify-locally) مع Node.js 24 وPython 3.13. يتطلب `npm run test:e2e` تثبيت Microsoft Edge. على Windows، احتفظ بملفات العمل والملفات المؤقتة وذاكرات التخزين المؤقت على القرص `D:`.

### بناء الموقع ونشره

يُخرج البناء 18 صفحة ثابتة مع أصولها وخريطة الموقع وتراخيص الحزم في `dist/`. لكل صفحة رابط أساسي خاص بها. تربط صفحتا تعبئة النماذج وصفحتا فحص النص والطباعة بين النسختين العربية والإنجليزية في كل زوج، وتُستخدَم الإنجليزية للإحالة `x-default`. مسارات الأدوات والأدلّة العربية التالية نسبةً إلى مسار نشر الموقع. [قائمة المسارات الكاملة](docs/subsystems/commercial-and-seo.md#static-routes-and-metadata)

- التفقيط `ar/tafqeet-numbers-to-arabic-words/`
- سند القبض والصرف `ar/arabic-receipt-voucher-pdf/`
- الفاتورة الضريبية وعرض السعر `ar/arabic-tax-invoice-quote-pdf/`
- الحضور والإجازات `ar/arabic-hr-attendance-leave-pdf/`
- تقدير مكافأة نهاية الخدمة `ar/saudi-end-of-service-calculator-pdf/`
- تحويل التاريخ الهجري والميلادي `ar/hijri-gregorian-date-converter-pdf/`
- تقدير نسبة التوطين في نطاقات `ar/saudi-nitaqat-calculator/`
- أمر الشراء وكشف الراتب `ar/arabic-purchase-order-payslip-pdf/`
- شهادات الشكر والتقدير `ar/arabic-appreciation-certificate-pdf/`
- كشف الراتب السعودي والتأمينات `ar/saudi-payroll-gosi-payslip-pdf/`
- إنشاء نموذج PDF قابل للتعبئة `ar/arabic-custom-pdf-form-builder/`

تظهر الأدلة التسعة مباشرةً في HTML دون JavaScript أو تنسيقات مضمّنة. للوصول إلى دليل القوالب المخصّصة في المعاينة المحلية، افتح رابط واجهة العمل العربية في أسفل الصفحة الرئيسية، ثم اختر «إنشاء نموذج PDF قابل للتعبئة بالعربية». يفتح الدليل الصفحة الرئيسية بالعربية عبر `?lang=ar` ضمن مسار النشر نفسه. ويمكن اختيار الصينية المبسّطة من واجهة العمل.

اضبط `SITE_URL` على عنوان HTTPS للموقع (البروتوكول واسم المضيف فقط)، و`VITE_BASE` على المسار الذي ستنشر فيه محتويات `dist/`. المسار الافتراضي هو `/`. ابنِ الموقع وشغّل فحص الإصدار الصارم لكلٍّ من `/` و`/arabiform/` و`/tools/arabiform/` باستخدام العنوان والمسار نفسيهما في كل بناء وفحص.

- للنشر على GitHub Pages، اضبط `SITE_URL=https://otiapois.github.io` و`VITE_BASE=/arabiform/`.
- للنشر على `https://www.smartbiocreator.top/tools/arabiform/`، اضبط `SITE_URL=https://www.smartbiocreator.top` و`VITE_BASE=/tools/arabiform/`.

```sh
export SITE_URL=https://otiapois.github.io VITE_BASE=/arabiform/
npm run build && npm run verify:release -- --strict-origin "$SITE_URL"
```

في مستودع `otiapois/arabiform`، اختر **GitHub Actions** ضمن **Settings → Pages → Source**. يبني سير العمل الموقع ويفحصه عند الدفع إلى `main` أو التشغيل اليدوي من `main`، ثم ينشر `dist/` عبر بيئة `github-pages`. مسار واجهة العمل العربية هو `/arabiform/ar/pdf-mail-merge/`. [إعداد GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

أبقِ `VITE_BASE` مضبوطًا عند تشغيل `npm run preview` لعرض النسخة المبنية على مسارها. تتضمّن صفحات المسار الفرعي سياسة أمان المحتوى في HTML. تطبّق Cloudflare Pages والمعاينة المحلية ترويسات HTTP الإضافية من `_headers`. يمكنك ضبط ترويسات مكافئة على أي استضافة أخرى تدعمها. الحدّ الأقصى لحجم JavaScript الأوّلي لواجهة العمل هو 6,500 بايت قبل الضغط و2,600 بايت بعد ضغط gzip في مسارات النشر الثلاثة. تُحمَّل واجهة العمل وشفرات PDF وHarfBuzz ورموز QR وخط تضمين الصينية محليًا عند الحاجة إليها. [أوامر بناء الإصدار في PowerShell وPOSIX](docs/launch/cloudflare-pages-7day-launch.md#strict-origin-build) · [عقد الإعدادات التجارية وتهيئة محركات البحث](docs/subsystems/commercial-and-seo.md)

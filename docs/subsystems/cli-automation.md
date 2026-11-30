# Local batch CLI / تشغيل الدفعات من الطرفية

## Setup / الإعداد

Use a checkout of ArabiForm with Node.js 24 and its bundled npm. Run the commands from the project root. Keep the source tree, installed packages and `public/fonts/` together on the machine running the jobs. A built `dist/` folder contains the static website. The CLI runs from the source checkout. Setup needs the npm registry or a populated npm cache. PDF processing runs offline after installation and uses the bundled Noto fonts. Node runs the CLI without a browser, a website build, or Python.

استخدم نسخة محلية من الشفرة المصدرية لـ ArabiForm مع Node.js 24 ونسخة npm المرفقة معه. نفّذ الأوامر من المجلد الرئيسي للمشروع. احتفظ بالشفرة والحزم المثبّتة ومجلد `public/fonts/` على الجهاز الذي ينفّذ الدفعات. يحتوي `dist/` على الموقع الثابت، وتعمل أداة الطرفية من مجلد الشفرة المصدرية. يتطلّب التثبيت الوصول إلى مستودع npm أو ذاكرة تخزين مؤقت تتوفر فيها الحزم. بعد التثبيت، تتم معالجة PDF دون اتصال باستخدام خطوط نوتو المضمّنة. يكفي Node لتشغيل الأداة دون متصفح أو بناء الموقع أو Python.

```sh
npm ci --ignore-scripts
```

Use `npm --silent run arabiform-cli -- …` for automation that reads the CLI's JSON directly. `--silent` removes the script banner printed by `npm run`. The `--` after the script name forwards the remaining arguments to ArabiForm.

استخدم `npm --silent run arabiform-cli -- …` عندما يقرأ برنامجك مخرجات JSON مباشرةً. يخفي `--silent` السطور التعريفية التي يطبعها `npm run`. تمرّر `--` بعد اسم الأمر الوسائط المتبقية إلى ArabiForm.

## Single-template walkthrough / تجربة تعبئة قالب واحد

Run these commands with a fresh `./arabiform-demo` path. The inputs are fictional. The same commands work in PowerShell and POSIX shells, with a shell-specific ZIP extraction command below.

نفّذ الأوامر بمسار جديد باسم `./arabiform-demo`. البيانات في المثال اصطناعية. تعمل الأوامر التالية في PowerShell وواجهات أوامر POSIX، ولكل منها أمر فكّ الأرشيف الموضّح أدناه.

```sh
npm run arabiform-cli -- --mode studio --template certificate-bilingual --out-dir ./arabiform-demo/starter
npm run arabiform-cli -- --mode preflight --template ./arabiform-demo/starter/certificate-bilingual.pdf --roster ./arabiform-demo/starter/certificate-bilingual-synthetic-sample.csv --date 2026-11-27 --out-dir ./arabiform-demo/check
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/starter/certificate-bilingual.pdf --roster ./arabiform-demo/starter/certificate-bilingual-synthetic-sample.csv --date 2026-11-27 --strict --imposition 2-up --cover --out-dir ./arabiform-demo/filled
```

Unpack `arabiform-editable.zip` before running `extract`. Use PowerShell or a POSIX shell as shown.

فكّ ضغط `arabiform-editable.zip` قبل تشغيل `extract`. استخدم الأمر المناسب لواجهة الأوامر لديك.

```powershell
Expand-Archive -LiteralPath ./arabiform-demo/filled/arabiform-editable.zip -DestinationPath ./arabiform-demo/editable
```

```sh
unzip ./arabiform-demo/filled/arabiform-editable.zip -d ./arabiform-demo/editable
```

```sh
npm run arabiform-cli -- --mode extract --in-dir ./arabiform-demo/editable --out-dir ./arabiform-demo/extracted
npm run arabiform-cli -- --mode verify --manifest ./arabiform-demo/filled/custody-manifest.json --variant merged ./arabiform-demo/filled/arabiform-merged.pdf
```

## Tafqeet and MENA starter walkthrough

Convert one amount with `--mode tafqeet`. Use `npm --silent` for JSON without the npm script banner. Generate an editable bilingual PDF and matching synthetic CSV with `--mode studio --starter-template`, then use the normal fill command to check and export the sample. Use fresh output directories.

حوّل مبلغًا واحدًا إلى كلمات عبر `--mode tafqeet`. استخدم `npm --silent` لقراءة JSON دون السطور التعريفية للأمر. أنشئ قالب PDF ثنائي اللغة قابلًا للتعبئة وجدول CSV اصطناعيًا مطابقًا عبر `--mode studio --starter-template`، ثم استخدم أمر التعبئة لفحص العينة وتصديرها. استخدم مجلّدات إخراج جديدة.

```sh
npm --silent run arabiform-cli -- --mode tafqeet --amount 299.50 --currency SAR
npm run arabiform-cli -- --mode studio --starter-template receipt-voucher --out-dir ./arabiform-demo/mena-starter
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/mena-starter/receipt-voucher.pdf --roster ./arabiform-demo/mena-starter/receipt-voucher-synthetic-sample.csv --strict --out-dir ./arabiform-demo/mena-filled
npm run arabiform-cli -- --mode studio --starter-template attendance-sheet --out-dir ./arabiform-demo/attendance
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/attendance/attendance-sheet.pdf --roster ./arabiform-demo/attendance/attendance-sheet-synthetic-sample.csv --strict --out-dir ./arabiform-demo/attendance-filled
npm run arabiform-cli -- --mode studio --starter-template leave-request --out-dir ./arabiform-demo/leave
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/leave/leave-request.pdf --roster ./arabiform-demo/leave/leave-request-synthetic-sample.csv --strict --out-dir ./arabiform-demo/leave-filled
```

The remaining starter IDs are `tax-invoice`, `quotation`, `hr-certificate`, `eosb-settlement`, and `delivery-note`. Substitute the ID in the generation command and both generated filenames in the fill command. Keep employee IDs and Iqama numbers as text when editing HR sample CSVs. The success JSON for `tafqeet` on stdout contains `status: "clean"`, `currency`, `formattedAmount`, and `text`. Add `--no-frame` to omit `فقط … لا غير`. An invalid amount or unsupported currency exits `2` and writes diagnostic JSON to stderr with `status: "blocked"`, `code`, and `message`. Argument errors such as a missing required option exit `1`. `fill --strict` exits `2` and writes zero files if any row is invalid.

معرّفات القوالب المتبقّية هي `tax-invoice` و`quotation` و`hr-certificate` و`eosb-settlement` و`delivery-note`. استبدل المعرّف في أمر الإنشاء وفي اسمَي الملفَّين المُنشَأين في أمر التعبئة. اكتب الأرقام الوظيفية وأرقام الإقامة كنص عند تعديل ملفات CSV لنماذج الموارد البشرية. عند نجاح `tafqeet` يحتوي JSON في المخرج القياسي على `status: "clean"`، و`currency`، و`formattedAmount`، و`text`. أضف `--no-frame` لحذف عبارة `فقط … لا غير`. عند إدخال مبلغ غير صالح أو عملة غير مدعومة، يُرجع الأمر الرمز `2` ويكتب JSON إلى مخرج الأخطاء القياسي يتضمّن `status: "blocked"`، و`code`، و`message`. تُرجع أخطاء الوسائط، مثل نقص خيار مطلوب، الرمز `1`. إذا أخفق فحص أي صف، يخرج `fill --strict` بالرمز `2` دون كتابة ملفات. [Currency precision and row derivation](roster-mapper.md#tafqeet-amount-in-words) · [Starter template scope](pdf-engine.md#mena-starter-templates)

## Saudi end-of-service and Hijri date walkthrough

These commands estimate a fictional Saudi end-of-service benefit, fill its settlement voucher, convert dates in both directions, and fill the synthetic delivery note. Run them from the source checkout with fresh output directories.

تقدّر هذه الأوامر مكافأة نهاية خدمة افتراضية في السعودية وتملأ نموذج المخالصة. كما تحوّل التاريخ في الاتجاهين وتملأ عيّنة سند تسليم المخازن. نفّذها من مجلد الشفرة المصدرية واستخدم مجلدات إخراج جديدة.

```sh
npm --silent run arabiform-cli -- --mode saudi-eosb --monthly-wage 5000.00 --start-date 2020-01-01 --end-date 2026-01-01 --reason resignation --out-dir ./arabiform-demo/estimate
npm run arabiform-cli -- --mode studio --starter-template eosb-settlement --out-dir ./arabiform-demo/settlement
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/settlement/eosb-settlement.pdf --roster ./arabiform-demo/estimate/eosb-settlement-prefilled.csv --strict --out-dir ./arabiform-demo/settlement-filled
npm --silent run arabiform-cli -- --mode hijri-date --gregorian 2024-02-29
npm --silent run arabiform-cli -- --mode hijri-date --hijri 1448-09-15
npm run arabiform-cli -- --mode studio --starter-template delivery-note --out-dir ./arabiform-demo/delivery
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/delivery/delivery-note.pdf --roster ./arabiform-demo/delivery/delivery-note-synthetic-sample.csv --strict --out-dir ./arabiform-demo/delivery-filled
```

Use `resignation` for employee resignation and `termination` for employer termination or contract expiry. The estimator counts complete Gregorian service years from the start date. For a February 29 start, an anniversary falls on February 28 in a non-leap year. Partial service is the number of remaining calendar days divided by the number of days between adjacent anniversaries. The interval includes the start date and excludes the end date. A9 uses half a monthly wage per year for the first five years and a full monthly wage per year thereafter. For resignation its multipliers are zero below two years, one-third from two years up to five years, two-thirds from five years up to ten years, and the full benefit from ten years. The calculation rounds half up to the nearest halala at the end. At exactly five years, HRSD's published Article 85 provides one-third for a resignation. The A9 result uses two-thirds and includes a boundary notice. Confirm the actual payout with HRSD or Qiwa. [HRSD Labor Relations, Articles 84–85](https://www.hrsd.gov.sa/en/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84)

استخدم `resignation` عند الاستقالة و`termination` عند إنهاء الخدمة من جهة صاحب العمل أو انتهاء العقد. تُحسب السنوات المكتملة من ذكرى بدء العمل بالتقويم الميلادي، وتوافق الذكرى 28 فبراير في السنوات غير الكبيسة إذا بدأ العمل في 29 فبراير. يُحسب الجزء المتبقّي من السنة بقسمة عدد أيامه على عدد الأيام بين ذكريَي بدء العمل المتتاليتين. تشمل الفترة تاريخ البدء وتستثني تاريخ الانتهاء. يحسب A9 نصف أجر شهري لكل سنة من أول خمس سنوات وأجر شهر لكل سنة تالية. عند الاستقالة تكون النتيجة صفرًا قبل إتمام سنتين، والثلث من سنتين إلى أقل من خمس، والثلثين من خمس إلى أقل من عشر، وكامل المكافأة من عشر سنوات. يُقرّب الناتج النهائي إلى أقرب هللة مع رفع النصف. عند تمام خمس سنوات تحدّد المادة 85 المنشورة لدى الوزارة الثلث في حالة الاستقالة. يحسب A9 الثلثين في تلك الحالة ويعرض تنبيهًا. تحقّق من المبلغ المستحقّ لدى الوزارة أو عبر قوى. [علاقات العمل لدى الوزارة، المادتان 84 و85](https://www.hrsd.gov.sa/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84)

A successful calculator command exits `0` and prints JSON with `status: "clean"`. In `saudi-eosb`, `amountHalala` is an integer halala count serialized as a string, and `formattedAmount` is the decimal SAR amount. The result also includes `tafqeet`, `reason`, `monthlyWageAmount`, service-duration fields, a bilingual `disclaimer`, and a bilingual `boundaryNotice` at exactly five years for resignation. Omitting `--out-dir` returns only JSON. In `hijri-date`, the result includes `gregorianIso`, `hijriNumeric`, `hijriArabic`, `weekdayEn`, `weekdayAr`, and a bilingual `note` about the possible ±1 day difference from moon sighting. It covers Gregorian dates from `1900-01-01` through `2100-12-31`, inclusive, and their tabular Hijri equivalents. Invalid calculator values exit `2`, emit `status: "blocked"` JSON to stderr, and write no files. Usage errors exit `1`. [Batch date token](roster-mapper.md#hijri-date-in-batch-fill)

يخرج الأمر بالرمز `0` عند النجاح ويطبع JSON يتضمّن `status: "clean"`. في `saudi-eosb` يعرض `amountHalala` عدد الهللات الصحيح كنص، ويعرض `formattedAmount` المبلغ العشري بالريال. يتضمّن الناتج التفقيط وسبب انتهاء الخدمة والأجر الشهري ومدّة الخدمة والتنبيه باللغتين، ويضيف `boundaryNotice` عند الاستقالة بعد خمس سنوات بالضبط. عند حذف `--out-dir` يطبع الأمر JSON فقط. يضمّ ناتج `hijri-date` التاريخ الميلادي والهجري بالأرقام وبالصيغة العربية ويوم الأسبوع باللغتين وتنبيهًا عن احتمال اختلاف التاريخ بيوم واحد بحسب رؤية الهلال. يغطي المحوّل الفترة من `1900-01-01` إلى `2100-12-31` ميلاديًا بما فيها اليومان، وما يقابلها بالتقويم الهجري الحسابي. تُرجع القيم غير الصالحة الرمز `2` ويُطبع `status: "blocked"` بصيغة JSON في مخرج الأخطاء القياسي دون كتابة ملفات. تُرجع أخطاء صيغة الأمر الرمز `1`.

## Saudi Nitaqat walkthrough

Use whole, nonnegative headcounts. The two optional weighted headcounts are in addition to the full-weight counts. Weights and the planning target are integer basis points between `0` and `10000`, where `5000` means 50%. Weighted counts default to zero, weights to `10000`, and the target to the illustrative `3000` (30%). The calculator compares the exact ratio with the target and rounds the displayed percentage to 0.01%.

أدخل أعداد العاملين كأعداد صحيحة غير سالبة. الأعداد الموزونة الاختيارية تُضاف إلى الأعداد ذات الوزن الكامل. أدخل الوزن والهدف بالنقاط الأساسية من `0` إلى `10000`، حيث تعني `5000` نسبة ٥٠٪. العدد الموزون الافتراضي صفر، والوزن الافتراضي `10000`، والهدف التوضيحي `3000` (٣٠٪). يتحدّد بلوغ الهدف من النسبة قبل تقريبها إلى منزلتين عشريتين.

```sh
npm --silent run arabiform-cli -- --mode saudi-nitaqat --saudi-count 8 --non-saudi-count 12 --weighted-saudi-count 2 --saudi-weight-bps 5000 --target-bps 4500 --out-dir ./arabiform-demo/nitaqat
```

This example returns `42.86` and `below-target`. Exit `0` means the estimate completed and applies to both `below-target` and `meets-target`. Omit `--out-dir` for JSON only. With it, the command also writes `saudi-nitaqat-summary.csv` and `saudi-nitaqat-summary.pdf`. Invalid calculator values and a zero weighted workforce return `2` with a blocked diagnostic and zero files. Usage or I/O errors return `1`. Use the result for internal planning. The ministry’s official Qiwa service uses your establishment’s economic activity and worker data. [HRSD Nitaqat Calculator](https://www.hrsd.gov.sa/en/ministry-services/services/%D8%AD%D8%A7%D8%B3%D8%A8%D8%A9-%D9%86%D8%B7%D8%A7%D9%82%D8%A7%D8%AA)

يعرض المثال `42.86` وحالة `below-target`. رمز الخروج `0` يعني اكتمال التقدير سواء بلغ الهدف أم بقي دونه. عند حذف `--out-dir` تُطبع النتيجة بصيغة JSON فقط. عند تحديد المجلد، تُحفَظ أيضًا `saudi-nitaqat-summary.csv` و`saudi-nitaqat-summary.pdf`. إذا كانت المدخلات غير صالحة أو كان إجمالي العدد الموزون صفرًا، يخرج الأمر بالرمز `2` ويعرض سبب التوقف دون كتابة ملفات. تُرجع أخطاء استعمال الأمر أو قراءة الملفات وكتابتها الرمز `1`. استخدم النتيجة للتخطيط الداخلي، وراجع خدمة الوزارة عبر منصة قوى لتقييم المنشأة وفق نشاطها الاقتصادي وبيانات العاملين.

## Starter CLI recipes

Open a MENA sample in **Fill PDFs**, expand **Local CLI command** and choose **Starter CLI recipe**. Pick POSIX or PowerShell, enter the local CSV or XLSX path and output directory, and review the filename pattern. Copy or download the command and run it from the source checkout using Node.js and the installed dependencies. A browser sample roster can be generated on disk using `studio`. The recipe supplies the built-in template ID, file paths and strict mode. It uses standard auto-mapping and the starter's built-in `{{Tafqeet}}` or `{{HijriDate}}` fields where present. Save edits to the local roster and use the existing preset workflow to reuse custom mappings or print settings.

افتح نموذجًا جاهزًا في «تعبئة ملفات PDF»، ثم افتح «أمر التشغيل المحلي» واختر «وصفة سطر الأوامر للقالب الجاهز». اختر POSIX أو PowerShell، وأدخل مسار CSV أو XLSX المحلي ومجلد الإخراج، وراجع نمط اسم الملف. انسخ الأمر أو نزّله ثم نفّذه من مجلد الشفرة بعد تثبيت Node.js والحزم. يمكنك إنشاء جدول العينة على جهازك بأمر `studio`. تستخدم الوصفة معرّف القالب ومسارات الملفات والفحص الصارم، مع الربط التلقائي وحقول `{{Tafqeet}}` أو `{{HijriDate}}` المتوفّرة في القالب. احفظ تعديلاتك في الجدول المحلي واستخدم إعدادات الربط لإعادة استخدام الربط المخصّص أو خيارات الطباعة.

These single-line commands work in both POSIX shells and PowerShell. Each `studio` command writes a synthetic roster. Each `fill` command uses the named built-in template and preserves the identifiers in the individual PDF names inside both ZIPs.

تعمل هذه الأوامر في POSIX وPowerShell. ينشئ كل أمر `studio` جدولًا اصطناعيًا، ويستخدم كل أمر `fill` القالب المضمّن المحدّد ويحافظ على المعرّفات في أسماء ملفات PDF داخل الأرشيفَين.

```sh
npm run arabiform-cli -- --mode studio --starter-template purchase-order --out-dir ./arabiform-demo/orders
node --import tsx scripts/arabiform-cli.ts --mode fill --starter-template 'purchase-order' --roster './arabiform-demo/orders/purchase-order-synthetic-sample.csv' --out-dir './arabiform-demo/orders-filled' --filename-pattern '{{OrderNo}}.pdf' --strict
npm run arabiform-cli -- --mode studio --starter-template salary-payslip --out-dir ./arabiform-demo/payroll
node --import tsx scripts/arabiform-cli.ts --mode fill --starter-template 'salary-payslip' --roster './arabiform-demo/payroll/salary-payslip-synthetic-sample.csv' --out-dir './arabiform-demo/payroll-filled' --filename-pattern '{{PaySlipNo}}.pdf' --strict
```

- Recipe paths allow up to 512 UTF-8 bytes. Use ordinary local paths with letters, marks, digits, spaces, underscores, hyphens and dots. Use `/` or Windows path separators, and a drive prefix when needed. Choose paths free of parent traversal, network shares, shell punctuation and trailing dots or spaces in path components. The roster must end in `.csv` or `.xlsx`.
- The filename pattern is a single `.pdf` basename of up to 200 UTF-8 bytes. Use ordinary text, exact roster header tokens such as `{{OrderNo}}`, or `[[@ROW_INDEX]]`, `[[@PADDED_ROW_001]]`, `[[@TODAY_ISO]]`, and `[[@TODAY_AR]]`. Missing roster headers block fill. The automatic `{{Tafqeet}}` and `{{HijriDate}}` PDF fields are separate from filename tokens.
- A recipe for a monetary starter can add `--require-currency 'SAR'` to require that currency for every row. Supply a roster with that currency throughout, or omit the flag for the mixed-currency examples above. The flag checks the input currency and keeps supplied amounts as they are. Use it with the built-in starter and automatic mapping. [Amount and date requirements](roster-mapper.md#purchase-order-and-salary-payslip)

- تقبل المسارات المحلية حتى 512 بايت بترميز UTF-8. استخدم مسارات عادية وملف جدول بامتداد `.csv` أو `.xlsx`.
- يتكوّن نمط الإخراج من اسم ملف `.pdf` واحد حتى 200 بايت بترميز UTF-8. استخدم عناوين أعمدة الجدول كما هي، مثل `{{OrderNo}}`، أو رموز الصف والتاريخ المعروضة أعلاه. يتوقّف الأمر إذا غاب عمود مطلوب. حقلا التفقيط والتاريخ الهجري يُملآن في PDF بحسب القالب.
- لإلزام كل الصفوف بعملة واحدة في القوالب المالية، أضف مثلًا `--require-currency 'SAR'` مع الربط التلقائي. يتحقّق الخيار من العملة ويترك المبالغ المدخلة كما هي. احذف الخيار لتشغيل الأمثلة أعلاه لاستخدامها أكثر من عملة.

## 4-up print-shop walkthrough / تجربة الطباعة بأربعة سجلات لكل ورقة

Run from the source checkout with the seven-record synthetic visitor badge fixture. Use a new output directory each time.

نفّذ الأمر من مجلد الشفرة المصدرية مع عيّنة بطاقات الزائر الاصطناعية التي تضمّ سبعة سجلات. استخدم مجلد إخراج جديدًا في كل تشغيل.

```sh
npm run arabiform-cli -- --mode fill --template ./fixtures/m24/visitor-badge.pdf --roster ./fixtures/m24/visitor-roster.csv --imposition 4-up --print-certificate --out-dir ./arabiform-demo/print-shop
```

Expect two A4 sheets in `arabiform-merged.pdf` with the cover off, and a separate one-page `print-shop-certificate.pdf`. To check the handoff, compare the SHA-256 of the exact merged file with the full output digest printed on the certificate. The fit result applies to the mapped fields of the included rows. The certificate is unsigned.

مع إيقاف الغلاف، يحتوي `arabiform-merged.pdf` على ورقتَي A4، وتصدر شهادة منفصلة من صفحة واحدة باسم `print-shop-certificate.pdf`. للتحقّق من الملف عند تسليمه، احسب بصمة SHA-256 لملف PDF المدمج وطابقها مع بصمة المخرَج الكاملة المطبوعة في الشهادة. تخصّ نتيجة فحص الملاءمة الحقول المرتبطة في الصفوف المدرجة. الشهادة غير موقّعة.

## Monochrome print walkthrough / تجربة الطباعة بتدرجات الرمادي

Add `--monochrome-print` to `fill` to use DeviceGray drawing in both individual ZIP variants and the combined PDF. `--print-certificate` adds the bilingual certificate for the exact merged file. Add `--monochrome-print` to `packet` to apply the same mode to every template fill and the optional packet cover. Source pages and reused widget appearances can still contain their original colors. Use fresh output directories with these synthetic examples.

أضف `--monochrome-print` إلى `fill` لرسم محتوى ArabiForm بتدرجات الرمادي في أرشيفَي ZIP للملفات الفردية وفي ملف PDF المدمج. يضيف `--print-certificate` شهادة ثنائية اللغة تخصّ الملف المدمج نفسه. استخدم `--monochrome-print` مع `packet` لتطبيق وضع الطباعة نفسه على تعبئة كل قالب وعلى غلاف الحزمة عند تفعيله. قد تظلّ الألوان الأصلية موجودة في صفحات القالب ومظاهر الحقول المعاد استخدامها. استخدم مجلدات إخراج جديدة مع الأمثلة الاصطناعية التالية.

```sh
npm run arabiform-cli -- --mode fill --template ./fixtures/m24/visitor-badge.pdf --roster ./fixtures/m24/visitor-roster.csv --imposition 4-up --print-certificate --monochrome-print --out-dir ./arabiform-demo/monochrome-fill
npm run arabiform-cli -- --mode packet --template ./fixtures/m24/visitor-badge.pdf --template ./fixtures/m24/visitor-badge.pdf --roster ./fixtures/m24/visitor-roster.csv --cover --monochrome-print --out-dir ./arabiform-demo/monochrome-packets
```

The receipts include `monochromeProof`, `colorSpace`, and `contrastRatios`. The ratios describe the generated colors against white. The separate fill certificate retains the merged PDF fingerprint, source fingerprints and font information. [PDF proof scope](pdf-engine.md#monochrome-print)

يتضمّن بيان الحيازة الحقول `monochromeProof` و`colorSpace` و`contrastRatios`. تقيس النسب تباين الألوان المرسومة على خلفية بيضاء. وتحتفظ شهادة التعبئة المنفصلة ببصمة ملف PDF المدمج وبصمات المصادر وبيانات الخطوط. [نطاق بيانات التباين](pdf-engine.md#monochrome-print)

## Approval seal walkthrough / تجربة أختام الاعتماد

Run from the source checkout with the synthetic visitor badge fixture. Use a fresh output directory for each command. The first command adds the built-in **APPROVED / معتمد** seal in the displayed bottom-right corner.

نفّذ الأوامر من مجلد الشفرة المصدرية مع عيّنة بطاقات الزائر الاصطناعية. استخدم مجلد إخراج جديدًا لكل أمر. يضع الأمر الأول ختم «معتمد / APPROVED» في الزاوية اليمنى السفلى كما تظهر على الصفحة.

```sh
npm run arabiform-cli -- --mode fill --template ./fixtures/m24/visitor-badge.pdf --roster ./fixtures/m24/visitor-roster.csv --strict --seal-preset approved --out-dir ./arabiform-demo/seal-approved
```

A clean run exits `0`. Open `arabiform-merged.pdf` or a PDF in `arabiform-flattened.zip` to see the seal. Use `arabiform-editable.zip` when you need the interactive form fields.

يخرج التشغيل السليم بالرمز `0`. افتح `arabiform-merged.pdf` أو أحد ملفات `arabiform-flattened.zip` لترى الختم. استخدم `arabiform-editable.zip` إذا احتجت إلى حقول النموذج التفاعلية.

Save the following as `./arabiform-seal-preset.json` in UTF-8, or export a seal from **Output settings**. This preset uses a circular ring and a date subline.

احفظ المثال التالي بترميز UTF-8 في `./arabiform-seal-preset.json`، أو صدّر قالب ختم من **إعدادات الإخراج**. يستخدم المثال حلقة دائرية ويضع التاريخ في السطر الإضافي.

```json
{
  "version": 1,
  "labelAr": "مُعْتَمَد",
  "labelEn": "APPROVED",
  "geometry": "circular-ring",
  "ink": "forest-green",
  "placement": "bottom-left",
  "subline": "{{Date}}"
}
```

```sh
npm run arabiform-cli -- --mode fill --template ./fixtures/m24/visitor-badge.pdf --roster ./fixtures/m24/visitor-roster.csv --strict --seal-preset ./arabiform-seal-preset.json --date 2026-11-28 --out-dir ./arabiform-demo/seal-custom
```

For a deliberate collision, enable the custody QR with the built-in seal. With no mapping preset, both use the bottom-right corner. Expect exit `2`, `approval-seal-qr-overlap` in JSON on stderr, and no batch artifacts in the fresh output path. Choose a different corner in the seal JSON to resolve the conflict.

لتجربة تعارض الموضع، فعّل رمز QR للحيازة مع الختم المضمّن. عند عدم تمرير إعدادات الربط، يستخدم الاثنان الزاوية اليمنى السفلى. يُتوقّع رمز الخروج `2` وظهور `approval-seal-qr-overlap` في JSON على مخرج الأخطاء القياسي، دون إنشاء ملفات للدفعة في مسار الإخراج الجديد. لحلّ التعارض، اختر زاوية مختلفة في ملف JSON للختم.

```sh
npm --silent run arabiform-cli -- --mode fill --template ./fixtures/m24/visitor-badge.pdf --roster ./fixtures/m24/visitor-roster.csv --strict --seal-preset approved --qr --out-dir ./arabiform-demo/seal-collision
```

[Seal JSON schema, all five built-ins, and print geometry](pdf-engine.md#approval-seal-presets)

## Email drafts and review masks / مسودات البريد وحجب القيم

Save this fictional roster as `./arabiform-dispatch.csv` in UTF-8. Use a fresh output directory for each run. The bundled clinic PDF has mapped `Name`, `ID`, and `Consent` fields.

احفظ هذا الجدول الخيالي باسم `./arabiform-dispatch.csv` بترميز UTF-8. استخدم مجلد إخراج جديدًا في كل تشغيل. يضمّ قالب العيادة المرفق حقول `Name` و`ID` و`Consent` التي تُربط بأعمدة الجدول.

```csv
Name,ID,Consent,Email,CopyEmail
ليلى حسن,0012345678,true,layla@example.test,review@example.test
أحمد سالم,012,false,ahmad@example.test,
```

```sh
npm run arabiform-cli -- --mode fill --template ./fixtures/m3/clinic-consent-mixed.pdf --roster ./arabiform-dispatch.csv --strict --dispatch-eml Email --dispatch-cc CopyEmail --dispatch-subject "Clinic record / سجل العيادة — {{Name}}" --dispatch-body "Hello / مرحبًا {{Name}}" --out-dir ./arabiform-demo/dispatch
npm run arabiform-cli -- --mode preflight --template ./fixtures/m3/clinic-consent-mixed.pdf --roster ./arabiform-dispatch.csv --redact-field "ID=keep-last-4" --out-dir ./arabiform-demo/review-check
npm run arabiform-cli -- --mode fill --template ./fixtures/m3/clinic-consent-mixed.pdf --roster ./arabiform-dispatch.csv --strict --redact-field "ID=keep-last-4" --out-dir ./arabiform-demo/review
```

The dispatch run adds `arabiform-email-drafts.zip`, `dispatch-ledger.csv`, and `dispatch-ledger.json` to the usual fill outputs. Each draft has one **To** address and the exact PDF from the editable ZIP. The first draft has one **Cc**, and the second omits it because its Cc cell is blank. Omit `--dispatch-cc` to exclude Cc entirely. The ZIP also contains the CSV and JSON ledgers. To confirm the handoff, compare the original row, recipient, and SHA-256 of the decoded attachment and the draft against the ledger. Keep all of these files private. Draft generation runs locally without SMTP or mail-provider authorization. An invalid ready-row recipient or unsafe dispatch header stops the whole run with exit `2` before outputs are written.

يضيف أمر تجهيز البريد `arabiform-email-drafts.zip` و`dispatch-ledger.csv` و`dispatch-ledger.json` إلى ملفات التعبئة المعتادة. تضمّ كل مسودة عنوان مستلم واحدًا وملف PDF المطابق من أرشيف الملفات القابلة للتعبئة. تحتوي المسودة الأولى على عنوان نسخة واحد، ويغيب هذا العنوان عن الثانية لأن خليتها فارغة. احذف `--dispatch-cc` لاستبعاد النسخ كلها. يضمّ الأرشيف السجل بصيغتَي CSV وJSON أيضًا. للتحقّق عند التسليم، طابق رقم الصف الأصلي وعنوان المستلم وبصمتَي SHA-256 للمرفق بعد فك ترميزه وللمسودة مع السجل. احتفظ بهذه الملفات في مكان آمن. تُنشأ المسودات محليًا دون SMTP أو تفويض لخدمة البريد. إذا احتوى صف جاهز على عنوان مستلم غير صالح أو ترويسة غير آمنة، يتوقّف التشغيل كله بالرمز `2` قبل كتابة الملفات.

The review PDFs contain `******5678` for the first ID and `***` for the short ID. Their `custody-manifest.json` records `redactedReview: true` and `redactedFields: ["ID"]`. Set `ID=full-mask` to hide every grapheme. Repeat `--redact-field` with a different mapped text field name to mask more fields in the same run. A mask applies to the named PDF field. Review other contents before sharing. [Dispatch and masking contracts](pdf-engine.md#offline-email-dispatch-pack)

تعرض ملفات PDF للمراجعة `******5678` للمعرّف الأول و`***` للمعرّف القصير. يسجّل `custody-manifest.json` القيمتَين `redactedReview: true` و`redactedFields: ["ID"]`. استخدم `ID=full-mask` لحجب كل المحارف. كرّر `--redact-field` مع اسم حقل نصي مرتبط آخر لحجب عدة حقول في التشغيل نفسه. يختصّ الحجب بحقل PDF المحدّد. راجع بقية المحتوى قبل المشاركة.

## Conditional rule walkthrough / تجربة القواعد الشرطية

Save this fictional roster as `./arabiform-rules.csv` in UTF-8. Use the repository’s synthetic clinic template, which has the `Name`, `ID`, and `Consent` fields.

احفظ هذا الجدول الخيالي باسم `./arabiform-rules.csv` بترميز UTF-8. استخدم قالب العيادة الاصطناعي المرفق بالمشروع، وفيه الحقول `Name` و`ID` و`Consent`.

```csv
Name,ID,Consent,Role
ليلى حسن,00001,false,VIP
أحمد سالم,00002,false,Standard
```

Save the version 11 preset as `./arabiform-rules.json` in UTF-8.

احفظ إعدادات الربط بالإصدار 11 باسم `./arabiform-rules.json` بترميز UTF-8.

```json
{
  "version": 11,
  "mapping": { "Name": "Name", "ID": "ID", "Consent": "Consent" },
  "filenamePattern": "{{ID}}",
  "minFontSize": 8,
  "font": "auto",
  "flattenZip": false,
  "includeCoverSheet": false,
  "alignOverrides": {},
  "watermark": { "kind": "none" },
  "virtualMappings": {},
  "qrStamp": { "placement": "none" },
  "coverLanguage": "auto",
  "imposition": "1-up",
  "groupByColumn": null,
  "fieldTypography": {},
  "approvalSeal": null,
  "conditionalRules": [
    { "field": "Name", "column": "Role", "operator": "equals", "operand": "VIP", "action": { "type": "set-text", "value": "كبار الشخصيات / {{Role}}" } },
    { "field": "Consent", "column": "Role", "operator": "equals", "operand": "VIP", "action": { "type": "set-checkbox", "checked": true } }
  ]
}
```

Use fresh output directories. The VIP PDF stores `كبار الشخصيات / VIP` in `Name` and checks both widgets for `Consent`. The Standard PDF keeps `أحمد سالم` in `Name` and its `Consent` widgets unchecked. The preflight CSV and JSON record `[{"field":"Name","ruleIndex":1},{"field":"Consent","ruleIndex":2}]` for the first row and `[]` for the second. The rule index is its 1-based position in `conditionalRules`.

استخدم مجلدات إخراج جديدة. يحفظ ملف صفّ `VIP` النص `كبار الشخصيات / VIP` في حقل `Name` ويحدّد موضعَي خانة `Consent`. يحتفظ ملف صفّ `Standard` بالاسم `أحمد سالم` وتبقى خانتا الموافقة فيه خاليتين. يسجّل تقرير الفحص بصيغتَي CSV وJSON القاعدتين 1 و2 للصفّ الأول وقائمة فارغة `[]` للصفّ الثاني. يبدأ ترقيم مواضع القواعد في قائمة `conditionalRules` من 1.

```sh
npm run arabiform-cli -- --mode preflight --template ./fixtures/m3/clinic-consent-mixed.pdf --roster ./arabiform-rules.csv --preset ./arabiform-rules.json --out-dir ./arabiform-demo/rules-check
npm run arabiform-cli -- --mode fill --template ./fixtures/m3/clinic-consent-mixed.pdf --roster ./arabiform-rules.csv --preset ./arabiform-rules.json --strict --out-dir ./arabiform-demo/rules-filled
```

## Roster validation walkthrough / تجربة التحقق من بيانات الجدول

The tracked GCC payroll sample is synthetic. Its v13 preset checks `Name`, `IBAN`, `Effective Date`, and `EmployeeID`. The original CSV has one ready row, an IBAN checksum failure in row 2, and an impossible date in row 3. Run both commands from the source checkout.

بيانات عينة رواتب الخليج المرفقة خيالية. تتحقّق إعداداتها بالإصدار 13 من أعمدة `Name` و`IBAN` و`Effective Date` و`EmployeeID`. يحتوي ملف CSV على صف جاهز، وصف ثانٍ يخفق في فحص IBAN، وصف ثالث فيه تاريخ غير موجود. شغّل الأمرين من مجلد الشفرة المصدرية.

```sh
npm run arabiform-cli -- --mode preflight --template ./fixtures/m26/gcc-payroll.pdf --roster ./fixtures/m26/gcc-payroll.csv --preset ./fixtures/m26/gcc-payroll-preset-v13.json --out-dir ./arabiform-demo/payroll-check
npm run arabiform-cli -- --mode fill --template ./fixtures/m26/gcc-payroll.pdf --roster ./fixtures/m26/gcc-payroll.csv --preset ./fixtures/m26/gcc-payroll-preset-v13.json --strict --out-dir ./arabiform-demo/payroll-blocked
```

`preflight` exits `2` and saves the CSV and JSON diagnostics. `fill --strict` exits `2` and writes no output files. To try a clean run, copy the CSV into `./arabiform-demo/payroll-corrected.csv`. Set row 2's `IBAN` to `SA31 0000 0000 0000 0001 0001` and row 3's `Effective Date` to `2026-02-28`. Keep the file UTF-8 and preserve the `EmployeeID` strings and their leading zeros. Run the commands with the corrected `--roster` and fresh output directories. Both exit `0` when all three rows pass.

يخرج `preflight` بالرمز `2` ويحفظ تفاصيل الإخفاق في CSV وJSON. يخرج `fill --strict` بالرمز `2` دون كتابة ملفات. لتجربة تشغيل ناجح، انسخ ملف CSV إلى `./arabiform-demo/payroll-corrected.csv`. اضبط `IBAN` في الصف الثاني على `SA31 0000 0000 0000 0001 0001`، و`Effective Date` في الصف الثالث على `2026-02-28`. احفظ الملف بترميز UTF-8 وأبقِ معرّفات `EmployeeID` نصوصًا بالأصفار البادئة. أعد تشغيل الأمرين مع ملف `--roster` المصحّح ومجلّدَي إخراج جديدين. يخرج كلاهما بالرمز `0` عند اجتياز الصفوف الثلاثة الفحص.

## Lookup table walkthrough / تجربة ربط جدول البحث

To try the same local join with `preflight`, `fill`, or `packet`, save these two synthetic tables in UTF-8. Keep the key columns as text if you create them in Excel. `001` and `1` are different keys. Names and keys retain their original characters, leading zeros, and whitespace.

لتجربة الربط المحلي نفسه في `preflight` أو `fill` أو `packet`، احفظ الجدولَين الاصطناعيَّين التاليَين بترميز UTF-8. عند إنشائهما في Excel، احفظ أعمدة المفاتيح بصيغة نصية. `001` و`1` مفتاحان مختلفان. تبقى المحارف والأصفار البادئة والمسافات في الأسماء والمفاتيح كما هي.

`./employees.csv`

```csv
Badge ID,Name,DeptCode
00123,ليلى حسن,001
00007,آدم صالح,1
```

`./departments.csv`

```csv
Code,Department,Signatory
001,الموارد البشرية,أمينة علي
1,العيادة,مريم حسن
```

```sh
npm run arabiform-cli -- --mode preflight --template ./fixtures/m24/visitor-badge.pdf --roster ./employees.csv --lookup-table ./departments.csv --join-primary-key DeptCode --join-lookup-key Code --out-dir ./arabiform-demo/lookup-preflight
```

The sample adds `Lookup.Department` and `Lookup.Signatory`. Use those exact column names when mapping fields in a compatible template. For `fill` with a saved mapping, pass `--preset` and use a new output directory. For `packet`, pass two to four templates and, if needed, a `--mappings` file with the joined column names. If a generated header already exists in the primary file, the join tries `Lookup2.`, `Lookup3.`, and so on. To use Excel instead, pass the workbook path. `--sheet` selects an exact visible tab in the primary workbook and `--lookup-sheet` selects one in the lookup workbook. Each workbook defaults to its own first visible worksheet.

تضيف العينة العمودَين `Lookup.Department` و`Lookup.Signatory`. استخدم هذين الاسمَين حرفيًا عند ربط الحقول في قالب متوافق. في `fill`، مرّر الإعدادات المحفوظة مع `--preset` واختر مجلد إخراج جديدًا. في `packet`، مرّر من قالبَين إلى أربعة، واستخدم `--mappings` عند الحاجة لتمرير أسماء الأعمدة الناتجة. إذا كان الاسم الناتج موجودًا في الجدول الأساسي، تجرّب الأداة `Lookup2.` ثم `Lookup3.` وهكذا. لاستخدام Excel، مرّر مسار المصنّف. يختار `--sheet` ورقة ظاهرة باسمها الحرفي في المصنّف الأساسي، ويختار `--lookup-sheet` ورقة ظاهرة في مصنّف البحث. يبدأ كلّ مصنّف بأول ورقة ظاهرة فيه.

A duplicate or empty lookup key holds the whole batch. Diagnostics in `lookupIssues` identify the source rows and exact key. An unmatched primary row also holds the batch by default. If blank joined fields are expected, add `--allow-unmatched-lookup`. The CLI retains those primary rows and records their count as `lookupJoin.unmatchedKeysCount`. Ordinary PDF preflight rules still apply to those rows. A join hold exits `2` before PDF or ZIP output. Use `preflight` to save intake diagnostics without attempting export. [Join rules](roster-mapper.md#relational-lookup-join)

يوقف تكرار مفتاح في جدول البحث أو وجود مفتاح فارغ فيه الدفعة كاملة. يعرض `lookupIssues` صفوف المصدر وقيمة المفتاح حرفيًا. ويوقف وجود صف أساسي بلا تطابق الدفعة افتراضيًا. إذا كان ترك الحقول المضافة فارغة مقبولًا، أضف `--allow-unmatched-lookup`. تُبقي الأداة هذه الصفوف وتسجّل عددها في `lookupJoin.unmatchedKeysCount`، وتظلّ قواعد فحص PDF المعتادة سارية عليها. عند منع الربط يكون رمز الخروج `2` قبل إنتاج PDF أو ZIP. استخدم `preflight` لحفظ تفاصيل فحص المدخلات دون محاولة التصدير. [قواعد الربط](roster-mapper.md#relational-lookup-join)

## Archive path walkthrough / تجربة مسارات الأرشيف

Generate a synthetic HR template and roster. Use the exact `Department` and `StartDate` headers to plan two folder levels. The same options work in `preflight`, `fill`, and `packet`.

أنشئ قالب موارد بشرية وجدولًا ببيانات اصطناعية. استخدم عنوانَي العمودين `Department` و`StartDate` كما يظهران في الجدول لإنشاء مستويين من المجلدات. تعمل الخيارات نفسها في `preflight` و`fill` و`packet`.

```sh
npm run arabiform-cli -- --mode studio --template hr-letter-bilingual --out-dir ./arabiform-demo/path-starter
npm run arabiform-cli -- --mode preflight --template ./arabiform-demo/path-starter/hr-letter-bilingual.pdf --roster ./arabiform-demo/path-starter/hr-letter-bilingual-synthetic-sample.csv --folder-pattern '{{Department}}/{{StartDate}}' --filename-mode preserve-arabic --out-dir ./arabiform-demo/path-check
npm run arabiform-cli -- --mode fill --template ./arabiform-demo/path-starter/hr-letter-bilingual.pdf --roster ./arabiform-demo/path-starter/hr-letter-bilingual-synthetic-sample.csv --folder-pattern '{{Department}}/{{StartDate}}' --filename-mode ascii-safe --out-dir ./arabiform-demo/path-fill
```

Review `plannedArchivePaths` and `pathSanitizations` in the preflight JSON and the custody receipt. In `fill`, the same planned member paths appear in both ZIP variants. With `packet`, use the same flags with two to four templates and inspect `packet-custody-manifest.json`. An invalid folder template, such as `../{{Department}}`, exits `2` and writes zero files in all three modes. Choose an archive template or `--group-by` for the run. [Planner and receipt rules](pdf-engine.md#archive-path-planning)

راجع `plannedArchivePaths` و`pathSanitizations` في تقرير الفحص بصيغة JSON وبيان الحيازة. يستخدم `fill` المسارات نفسها في أرشيفَي ZIP. وفي `packet`، مرّر الخيارين مع قالبين إلى أربعة وراجع `packet-custody-manifest.json`. يؤدّي نمط غير صالح مثل `../{{Department}}` إلى الخروج بالرمز `2` دون كتابة أي ملف في الأوضاع الثلاثة. اختر نمط الأرشيف أو `--group-by` للتشغيل. [قواعد المسارات وبيان الحيازة](pdf-engine.md#archive-path-planning)

## Packet walkthrough / تجربة تجميع الحزم

Save the following JSON as `./packet-mappings.json` in UTF-8 without a byte order mark. Each object maps PDF field names to exact headers in the shared roster. The array follows the order of the repeated `--template` arguments. Use `null` in a slot to auto-map the text and checkbox fields of that template. Omit `--mappings` to auto-map every template. Each template needs at least one mapping. Fields left out of an explicit mapping keep their original visible appearances in print.

احفظ JSON التالي في ملف `./packet-mappings.json` بترميز UTF-8 بلا علامة BOM. يربط كل كائن أسماء حقول PDF بعناوين أعمدة مطابقة في الجدول المشترك. يتبع ترتيب عناصر القائمة ترتيب خيارات `--template`. استخدم `null` في موضع قالب لربط حقوله النصية وخانات الاختيار تلقائيًا. احذف `--mappings` للربط التلقائي في جميع القوالب. يحتاج كل قالب إلى حقل مرتبط واحد على الأقل. تحتفظ الحقول التي تتركها خارج الربط الصريح بمظهرها المرئي عند الطباعة.

```json
[
  { "Employee": "Name" },
  { "Name": "Name", "ID": "ID", "Consent": "Consent" }
]
```

Use the bundled synthetic HR and clinic templates with one synthetic CSV. Choose a fresh output path. The cover is one page, the HR document starts on page 2, and the clinic document starts on page 4. Grouping creates folders from the `Consent` column. The last roster row deliberately has an invalid checkbox value. The command exits `2` and still writes packets for the first two rows.

استخدم قالبَي الموارد البشرية والعيادة وجدول CSV الاصطناعي المرفق. اختر مسار إخراج جديدًا. يتكوّن الغلاف من صفحة واحدة، ويبدأ مستند الموارد البشرية في الصفحة 2، ويبدأ مستند العيادة في الصفحة 4. ينظّم خيار التجميع الملفات في مجلدات بحسب عمود `Consent`. يحتوي الصف الأخير عمدًا على قيمة غير صالحة لخانة اختيار. يخرج الأمر بالرمز `2` ويكتب حزم الصفّين الأولَين.

```sh
npm run arabiform-cli -- --mode packet --template ./fixtures/m4/multi-page-hr-choices.pdf --template ./fixtures/m3/clinic-consent-mixed.pdf --roster ./fixtures/m3/clinic-consent-roster.csv --mappings ./packet-mappings.json --group-by Consent --cover --out-dir ./arabiform-demo/packets
```

The ZIP contains one flattened PDF per ready recipient. The packet manifest is a separate JSON file. `verify` reads the single-template batch receipts described below. For a packet, compare SHA-256 for the exact source or extracted PDF bytes with the corresponding digest in a trusted copy of `packet-custody-manifest.json`. The manifest is unsigned. Issuer authenticity requires separate evidence. [Packet manifest fields](pdf-engine.md#multi-template-packet-assembly)

يحتوي ZIP على ملف PDF مسطّح لكل شخص جاهز. يُحفظ بيان الحزم في ملف JSON مستقل. يقرأ `verify` بيانات دفعات القالب الواحد المذكورة أدناه. للتحقّق من حزمة، احسب بصمة SHA-256 للبايتات الأصلية للمصدر أو لملف PDF المستخرج من الأرشيف، وقارنها بالبصمة المقابلة في نسخة موثوقة من `packet-custody-manifest.json`. البيان غير موقّع. يتطلّب إثبات هوية الجهة المصدرة دليلًا منفصلًا. [حقول بيان الحزم](pdf-engine.md#multi-template-packet-assembly)

## Statement pack walkthrough / تجربة حزمة الكشوف المفصلة

Run this from the source checkout with the bundled synthetic CSV. It is a table of fictional invoice, tuition and receipt line items.

شغّل هذا الأمر من مجلد الشفرة المصدرية مع ملف CSV الاصطناعي المرفق. يضم الجدول بنودًا خيالية لفاتورة وكشف رسوم وإيصال.

```sh
npm run arabiform-cli -- --mode statement-pack \
  --roster ./fixtures/m33/synthetic-bilingual-statements.csv \
  --group-key 'Document ID' --currency-col Currency \
  --out-dir ./arabiform-demo/statements
```

The ZIP contains `00123.pdf`, `00007.pdf` and `00042.pdf` as separate flattened A4 PDFs. Open `arabiform-statements-merged.pdf` for the combined four pages. The 24 items in document `00123` span the first two pages. Its SAR subtotal is 444.72, VAT is 33.36 and grand total is 478.08. Check the other currencies per document in the unsigned `statement-custody-manifest.json`. Each record pairs its exact filename and merged page range with the original source row numbers and its SHA-256 digest.

يضم الأرشيف ملفات `00123.pdf` و`00007.pdf` و`00042.pdf`، كلٌّ منها ملف PDF مسطّح بمقاس A4. افتح `arabiform-statements-merged.pdf` للاطّلاع على الصفحات الأربع المدمجة. تمتد بنود المستند `00123` الأربعة والعشرون على أول صفحتين. مجموع هذا المستند قبل الضريبة 444.72 ريالًا سعوديًا، والضريبة 33.36، والإجمالي 478.08. راجع عملة كل مستند ومبالغه في بيان `statement-custody-manifest.json` غير الموقّع. يربط كل سجل اسم الملف ونطاق صفحاته في الملف المدمج بأرقام صفوف المصدر وبصمة SHA-256.

For an Excel source, select an exact visible sheet with `--sheet 'April Items'`. This is required when the workbook has multiple visible sheets. The encoded `--sheet-base64url` form also works. `--group-key` and `--currency-col` default to the headers in the example. Add `--monochrome-print` to create DeviceGray pages. Parent metadata and amounts are validated across all documents before anything is written. [Headers, currencies and rounding rules](pdf-engine.md#itemized-statement-pack)

لمصدر Excel، اختر اسم ورقة ظاهرة كما كُتب في الملف، مثل `--sheet 'April Items'`. يلزم الاختيار عند وجود عدة أوراق ظاهرة. يمكنك استخدام الصيغة المرمّزة `--sheet-base64url`. يستخدم الخياران `--group-key` و`--currency-col` عنوانَي العمودين في المثال افتراضيًا. أضف `--monochrome-print` لإنشاء صفحات بتدرجات الرمادي (DeviceGray). تفحص الأداة بيانات كل مستند ومبالغه قبل كتابة أي ملف. [عناوين الأعمدة والعملات وقواعد التقريب](pdf-engine.md#itemized-statement-pack)

## Template comparison walkthrough / تجربة مقارنة القوالب

Use the bundled synthetic offer templates and version 11 preset. `offer-rename-map.json` maps `FullName` from the old template to `EmployeeFullName` in the new one. A rename map is a JSON object of exact old field names and their replacement names, such as `{"FullName":"EmployeeFullName"}`. Use a fresh output directory.

استخدم قالبَي العرض الاصطناعيَّين وإعدادات الربط المرفقة بالإصدار 11. يربط `offer-rename-map.json` الحقل القديم `FullName` بالحقل الجديد `EmployeeFullName`. ملف إعادة التسمية كائن JSON يربط أسماء الحقول القديمة بأسماء بدائلها حرفيًا، مثل `{"FullName":"EmployeeFullName"}`. استخدم مجلد إخراج جديدًا.

```sh
npm run arabiform-cli -- --mode diff-template --old ./fixtures/m23/2026-offer.pdf --new ./fixtures/m23/2027-offer.pdf --preset ./fixtures/m23/offer-preset-v11.json --rename-map ./fixtures/m23/offer-rename-map.json --out-dir ./arabiform-demo/migration
```

The sample exits `2` because the revised template has structural changes that can affect filling. It writes `template-migration-report.csv`, `template-migration-report.json`, and `migrated-preset.json` because the supplied rename resolves the affected preset references. Review the reports, then preflight the roster using the revised PDF and migrated preset.

تخرج المقارنة في هذا المثال بالرمز `2` لأن القالب الجديد يتضمّن تغيّرات بنيوية قد تؤثّر في التعبئة. تُكتب الملفات `template-migration-report.csv` و`template-migration-report.json` و`migrated-preset.json` لأن إعادة التسمية تحلّ مراجع الحقول المتأثّرة في الإعدادات. راجع التقريرَين، ثم افحص جدول البيانات بالقالب الجديد والإعدادات المُرحّلة.

```sh
npm run arabiform-cli -- --mode preflight --template ./fixtures/m23/2027-offer.pdf --roster ./fixtures/m23/offer-roster.csv --preset ./arabiform-demo/migration/migrated-preset.json --out-dir ./arabiform-demo/revised-check
```

## Batch comparison walkthrough / تجربة مقارنة الدفعات

Use the bundled synthetic batch exports and a fresh output directory. The corrected batch changes the saved Arabic name and checkbox in `certificates/record-002.pdf`. The delta ZIP contains only that PDF, with its bytes unchanged from the new batch. The sample prints one page if you reprint the delta or two pages if you reprint the full new batch.

استخدم أرشيفَي الدفعات الاصطناعيَّين ومجلد إخراج جديدًا. تغيّر الدفعة المصحّحة الاسم العربي المحفوظ وقيمة خانة اختيار في `certificates/record-002.pdf`. يضمّ أرشيف إعادة الطباعة ذلك الملف وحده، ببايتاته المطابقة للدفعة الجديدة. يتطلّب المثال طباعة صفحة واحدة لإعادة طباعة التعديلات، أو صفحتين لطباعة الدفعة الجديدة كاملةً.

```sh
npm run arabiform-cli -- --mode diff-batch --previous ./fixtures/m27/previous-batch.zip --next ./fixtures/m27/next-batch.zip --out-dir ./arabiform-demo/batch-diff
```

Open `batch-diff-audit.json` for saved values and archive SHA-256 hashes. Use `batch-diff-audit.csv` for spreadsheet review and `delta-reprint-summary.pdf` for counts and paper savings. Print from `delta-reprint-pdfs.zip`. A byte change without a comparable form value difference still makes a file eligible for reprint. Treat the unsigned audits as records of the inputs you supplied. The audits can contain personal data. [Input limits and comparison rules](pdf-engine.md#batch-pdf-comparison-and-delta-reprints)

افتح `batch-diff-audit.json` لمراجعة القيم المحفوظة وبصمات SHA-256 للأرشيفات. استخدم `batch-diff-audit.csv` للمراجعة في جدول و`delta-reprint-summary.pdf` للاطّلاع على الأعداد والتوفير في الورق. اطبع من `delta-reprint-pdfs.zip`. يدخل الملف في إعادة الطباعة إذا اختلفت بايتاته، حتى عند غياب فرق في قيم الحقول القابلة للمقارنة. تسجّل التقارير غير الموقّعة نتائج المدخلات التي قدّمتها وقد تحتوي على بيانات شخصية. [حدود المدخلات وقواعد المقارنة](pdf-engine.md#batch-pdf-comparison-and-delta-reprints)

## Dual preflight walkthrough

Run `inspect-prepress` on the PDF template and optionally a CSV or Excel roster. With only the PDF it checks print geometry and fonts. With `--data` it also checks the roster's Arabic-English text. Excel defaults to its first visible sheet. Use `--sheet` or `--sheet-base64url` to select a different visible sheet. Set a fresh output directory for each run. Both examples use fictional inputs.

يفحص `inspect-prepress` حدود الطباعة والخطوط في قالب PDF. أضف `--data` مع جدول CSV أو Excel لفحص النص العربي والإنجليزي أيضًا. تُفتح أول ورقة Excel ظاهرة افتراضيًا. لاختيار ورقة ظاهرة أخرى، استخدم `--sheet` أو `--sheet-base64url`. استخدم مجلد إخراج جديدًا لكل تشغيل. يستخدم المثالان بيانات اصطناعية.

```sh
npm run arabiform-cli -- --mode inspect-prepress --template ./fixtures/m34/prepress-clean.pdf --data ./fixtures/m34/prepress-clean.csv --strict-prepress --out-dir ./arabiform-demo/prepress-clean
npm run arabiform-cli -- --mode inspect-prepress --template ./fixtures/m34/prepress-stress.pdf --data ./fixtures/m34/prepress-stress.csv --safe-margin-mm 5 --strict-prepress --clean-bidi --out-dir ./arabiform-demo/prepress-stress
```

The clean example exits `0`. The stress example exits `2` with findings that remain after cleaning. Both write `preflight-audit.json` and `preflight-audit.csv`. With `--clean-bidi`, the stress example also writes `preflight-cleaned-data.csv`. The reports show issue categories, locations and status. The JSON preserves SHA-256 hashes of the original files and fingerprints the effective rows separately. Formula-like CSV cells are guarded for spreadsheet import. The optional cleaned CSV is a local copy and can contain your source data. The original files stay intact.

يخرج المثال السليم بالرمز `0`، ويخرج مثال الاختبار بالرمز `2` مع الملاحظات المتبقية بعد التنظيف. يكتب كلاهما `preflight-audit.json` و`preflight-audit.csv`، ويكتب خيار `--clean-bidi` أيضًا `preflight-cleaned-data.csv`. تُظهر التقارير أنواع المشكلات ومواضعها وحالتها. يحتفظ JSON ببصمات SHA-256 للملفات الأصلية ويسجّل بصمة منفصلة للصفوف المستخدمة في الفحص. تُحمى خلايا CSV التي تشبه الصيغ عند فتحها في برنامج جداول. قد تتضمّن نسخة CSV المنظّفة بياناتك الأصلية. تبقى ملفات المصدر كما هي.

Without `--strict-prepress`, a completed inspection exits `0` even with findings. In strict mode, any Red or Yellow finding left after optional cleaning yields exit `2` with the reports written. A rejected PDF yields exit `2` with its audit and no cleaned data file. Argument and file I/O errors exit `1`. This mode produces inspection artifacts. Use `fill` for PDF outputs and `fill --strict` for that mode's row-fit gate. [Inspection and cleanup rules](pdf-engine.md#dual-preflight-inspector)

يخرج الفحص المكتمل بالرمز `0` افتراضيًا حتى عند وجود ملاحظات. مع `--strict-prepress`، تؤدي أي ملاحظة حمراء أو صفراء متبقية بعد التنظيف الاختياري إلى الرمز `2` مع حفظ التقارير. إذا رُفض PDF، يخرج الفحص بالرمز `2` مع تقرير التدقيق، ولا يحفظ نسخة بيانات منظّفة. يعني الرمز `1` خطأً في الوسائط أو في قراءة الملفات أو كتابتها. يُستخدم `fill` لإنشاء ملفات PDF، ويطبّق `fill --strict` شرط اجتياز الصفوف لفحص التعبئة. [قواعد الفحص والتنظيف](pdf-engine.md#dual-preflight-inspector)

## Ledger consolidation walkthrough

Use saved ArabiForm single-template custody manifests (v1 or v2). In this example the two batch receipts have distinct local names. Substitute the paths to your exports.

```sh
npm run arabiform-cli -- --mode merge-ledgers \
  --manifest ./batches/cohort-a-custody.json \
  --manifest ./batches/cohort-b-custody.json \
  --out-dir ./arabiform-demo/master-ledger
```

Supply two to twelve `--manifest` arguments. The command displays each manifest's basename along with its batch position and SHA-256. The position and digest help distinguish receipts saved under the same default filename. Add `--require-single-template` to hold on different template hashes and `--strict-collisions` to hold on matching cross-batch record keys. Repeat the command with both flags to enforce both policies. Without those flags, a completed consolidation can include both findings. Mixing redacted review batches with unredacted batches produces a finding in either mode.

Exit `0` returns `status: 'ready'` with the batch and record totals and any findings, and writes all four files. Read `issues` even when the exit code is `0`. An invalid batch count, malformed or inconsistent manifest, repeated input manifest, or policy failure exits `2` with diagnostics and no master files written. A missing flag value or file I/O error exits `1`. [Manifest limits, collision references, and file contents](pdf-engine.md#cross-batch-custody-ledger-consolidation)

استخدم بيانات حيازة محفوظة من ArabiForm بالإصدار 1 أو 2، على أن يكون لكل دفعة قالب واحد. استبدل المسارات في المثال بمسارات ملفاتك، وكرّر `--manifest` من مرتين إلى 12 مرة. يعرض الأمر اسم كل بيان وموضعه في قائمة الدفعات وبصمته لتمييز الملفات التي تحمل الاسم نفسه. أضف `--require-single-template` لإيقاف التصدير عند اختلاف بصمات القوالب، و`--strict-collisions` لإيقافه عند العثور على سجلات متكرّرة بين الدفعات. يظلّ التنبيه إلى الجمع بين دفعات مراجعة محجوبة ودفعات غير محجوبة ظاهرًا مع الخيارين أو دونهما.

يكتب الأمر الملفات الأربعة عند الخروج بالرمز `0` مع الحالة `ready`، وقد تُذكر تنبيهات في `issues`. يؤدّي عدد غير صالح من الملفات أو بيان تالف أو غير متّسق أو مكرّر أو إخفاق أحد الشرطين إلى الرمز `2` دون كتابة أيٍّ من الملفات الأربعة. تعطي قيمة خيار مفقودة أو مشكلة في التعامل مع الملفات الرمز `1`. [قواعد البيانات ومحتوى التقارير](pdf-engine.md#cross-batch-custody-ledger-consolidation)

## Modes and output / الأوضاع والمخرجات

| `--mode` | English | العربية |
| --- | --- | --- |
| `studio` | Requires a starter ID in `--template` or `--starter-template`, plus `--out-dir`. Writes `<id>.pdf` and `<id>-synthetic-sample.csv`. The PDF is an editable AcroForm. The matching UTF-8 BOM CSV contains synthetic rows. | يتطلّب معرّف القالب في `--template` أو `--starter-template` ومسار الإخراج في `--out-dir`. ينشئ قالب AcroForm قابلًا للتعبئة باسم `<id>.pdf` وجدولًا اصطناعيًا مطابقًا باسم `<id>-synthetic-sample.csv` بترميز UTF-8 وعلامة BOM. |
| `tafqeet` | Requires `--amount` and `--currency`. Writes the result as JSON to stdout. | يتطلّب `--amount` و`--currency`. يكتب النتيجة بصيغة JSON إلى المخرج القياسي. |
| `saudi-eosb` | Requires `--monthly-wage`, `--start-date`, `--end-date`, and `--reason`. Prints the SAR estimate and Arabic Tafqeet as JSON. With `--out-dir`, also writes `eosb-settlement-prefilled.csv`. | يتطلّب `--monthly-wage` و`--start-date` و`--end-date` و`--reason`. يطبع تقدير المكافأة بالريال وتفقيط المبلغ بصيغة JSON. مع `--out-dir` يحفظ أيضًا `eosb-settlement-prefilled.csv`. |
| `hijri-date` | Requires exactly one of `--gregorian` or `--hijri`. Prints both dates and the weekday in English and Arabic as JSON. | يتطلّب خيارًا واحدًا من `--gregorian` و`--hijri`. يطبع التاريخين ويوم الأسبوع بالإنجليزية والعربية بصيغة JSON. |
| `saudi-nitaqat` | Requires `--saudi-count` and `--non-saudi-count`. Prints the weighted planning estimate as JSON. With `--out-dir`, also writes `saudi-nitaqat-summary.csv` and `saudi-nitaqat-summary.pdf`. | يتطلّب `--saudi-count` و`--non-saudi-count`. يطبع تقدير النسبة الموزونة بصيغة JSON. مع `--out-dir` يحفظ أيضًا الملخّص بصيغتَي CSV وPDF. |
| `diff-template` | Requires `--old`, `--new`, and `--out-dir`. A completed comparison writes `template-migration-report.csv` and `template-migration-report.json`. Adds `migrated-preset.json` when a supplied preset passes migration validation. | يتطلّب `--old` و`--new` و`--out-dir`. عند اكتمال المقارنة يكتب `template-migration-report.csv` و`template-migration-report.json`، ويضيف `migrated-preset.json` إذا اجتازت إعدادات الربط المقدّمة فحص الترحيل. |
| `diff-batch` | Requires `--previous`, `--next`, and `--out-dir`. A completed comparison writes `delta-reprint-pdfs.zip`, `batch-diff-audit.csv`, `batch-diff-audit.json`, and `delta-reprint-summary.pdf`. | يتطلّب `--previous` و`--next` و`--out-dir`. عند اكتمال المقارنة يكتب `delta-reprint-pdfs.zip` و`batch-diff-audit.csv` و`batch-diff-audit.json` و`delta-reprint-summary.pdf`. |
| `preflight` | Requires `--template`, `--roster`, and `--out-dir`. Checks mapping and values, including glyph fit, and writes `arabiform-preflight.csv` and `arabiform-preflight.json`. The files describe each row or the reason intake was blocked. | يتطلّب `--template` و`--roster` و`--out-dir`. يفحص الربط والقيم ومدى اتساع الحقول للحروف، ثم يكتب `arabiform-preflight.csv` و`arabiform-preflight.json` بتفاصيل كل صف أو سبب رفض المدخلات. |
| `inspect-prepress` | Requires `--template` and `--out-dir`. Add `--data` for the text checks. Writes `preflight-audit.json` and `preflight-audit.csv`, plus `preflight-cleaned-data.csv` when cleaning succeeds. | يتطلّب `--template` و`--out-dir`. أضف `--data` لفحص النص. يكتب `preflight-audit.json` و`preflight-audit.csv`، ويضيف `preflight-cleaned-data.csv` عند اكتمال التنظيف. |
| `fill` | Requires one of `--template` or `--starter-template`, plus `--roster` and `--out-dir`. Runs preflight and, for an exportable batch, writes `arabiform-editable.zip`, `arabiform-flattened.zip`, `arabiform-merged.pdf`, and `custody-manifest.json`. With `--print-certificate`, also writes `print-shop-certificate.pdf`. Grouping changes the paths in both ZIPs and keeps the printable PDF combined. | يتطلّب أحد الخيارين `--template` أو `--starter-template`، مع `--roster` و`--out-dir`. يجري الفحص المسبق ويكتب `arabiform-editable.zip` و`arabiform-flattened.zip` و`arabiform-merged.pdf` و`custody-manifest.json` للدفعة القابلة للتصدير. مع `--print-certificate` يكتب أيضًا `print-shop-certificate.pdf`. يغيّر التجميع المسارات داخل أرشيفَي ZIP مع إبقاء كل السجلات الجاهزة في ملف الطباعة المدمج. |
| `packet` | Requires two to four `--template` arguments, `--roster`, and `--out-dir`. Writes `arabiform-packets.zip` and `packet-custody-manifest.json` when at least one person is ready. | يتطلّب تكرار `--template` من مرتين إلى أربع مرات، مع `--roster` و`--out-dir`. يكتب `arabiform-packets.zip` و`packet-custody-manifest.json` عند وجود شخص جاهز واحد على الأقل. |
| `statement-pack` | Requires `--roster` and `--out-dir`. A clean pack writes `arabiform-statements.zip`, `arabiform-statements-merged.pdf`, and `statement-custody-manifest.json`. | يتطلّب `--roster` و`--out-dir`. عند نجاح الحزمة يكتب `arabiform-statements.zip` و`arabiform-statements-merged.pdf` و`statement-custody-manifest.json`. |
| `extract` | Requires `--out-dir` and either `--in-dir` or 1–200 positional PDF paths. Reads saved form fields and writes `arabiform-extracted.csv` (UTF-8 BOM), `arabiform-extracted.xlsx` (text cells) and `extraction-audit.json`. | يتطلّب `--out-dir` ومجلدًا في `--in-dir` أو قائمة تضم من مسار PDF واحد إلى 200 مسار. يقرأ الحقول المحفوظة ويكتب `arabiform-extracted.csv` بترميز UTF-8 وعلامة BOM، و`arabiform-extracted.xlsx` بخلايا نصية، و`extraction-audit.json`. |
| `verify` | Requires `--manifest` and either one or more positional PDF paths or `--qr-payload`. Writes results as JSON to stdout. | يتطلّب `--manifest` ومسار PDF واحدًا أو أكثر، أو `--qr-payload`. يكتب النتائج بصيغة JSON إلى المخرج القياسي. |
| `merge-ledgers` | Requires 2–12 `--manifest` arguments and `--out-dir`. Writes `master-custody-index.pdf`, `master-custody-register.csv`, `master-custody-register.xlsx`, and `master-custody-audit.json`. | يتطلّب تكرار `--manifest` من مرتين إلى 12 مرة وتحديد `--out-dir`. يكتب `master-custody-index.pdf` و`master-custody-register.csv` و`master-custody-register.xlsx` و`master-custody-audit.json`. |

`studio` template IDs / معرّفات قوالب `studio`

- `certificate-bilingual` — A4 landscape completion certificate / شهادة إتمام أفقية بمقاس A4
- `hr-letter-bilingual` — A4 portrait employment letter / خطاب إثبات عمل عمودي بمقاس A4
- `clinic-consent-bilingual` — A4 portrait clinic consent form / نموذج موافقة للمريض عمودي بمقاس A4
- `visitor-badge-a6` — A6 landscape visitor badge / بطاقة زائر أفقية بمقاس A6

## Flag reference / خيارات الأوامر

| Flag | English | العربية |
| --- | --- | --- |
| `--help` | Print usage and exit `0`. Use it on its own. | يعرض طريقة الاستخدام ويخرج بالرمز `0`. استخدمه بمفرده. |
| `--mode <name>` | Select a mode from the table above. | يحدّد أحد الأوضاع المذكورة في الجدول أعلاه. |
| `--out-dir <dir>` | Local output directory for `studio`, `diff-template`, `diff-batch`, `preflight`, `inspect-prepress`, `fill`, `packet`, `statement-pack`, `extract`, and `merge-ledgers`. Optional in `saudi-eosb` for the prefilled CSV. The CLI creates missing directories and refuses to overwrite outputs. Directory paths through symbolic links or junctions are rejected. | مجلد إخراج محلي للأوضاع `studio` و`diff-template` و`diff-batch` و`preflight` و`inspect-prepress` و`fill` و`packet` و`statement-pack` و`extract` و`merge-ledgers`. هذا الخيار اختياري في `saudi-eosb` لحفظ صفّ التقدير بصيغة CSV. تُنشئ الأداة المجلدات الناقصة وترفض الكتابة فوق المخرجات الموجودة. تُرفض مسارات المجلدات التي تمر عبر رابط رمزي أو نقطة وصل في Windows. |
| `--require-single-template` | In `merge-ledgers`, hold the export when source template SHA-256 hashes differ. | في `merge-ledgers`، يوقف التصدير عند اختلاف بصمات SHA-256 للقوالب المصدر. |
| `--strict-collisions` | In `merge-ledgers`, hold the export when a record collides across batches. | في `merge-ledgers`، يوقف التصدير عند العثور على سجلّ متكرّر بين الدفعات. |
| `--template <pdf>` / `--template <id>` | Source template for `preflight`, `inspect-prepress` or `fill`, or a built-in template ID for `studio`. For `packet`, repeat `--template <pdf>` two to four times in document order. | مسار القالب المصدر في `preflight` أو `inspect-prepress` أو `fill`، أو معرّف قالب مضمّن في `studio`. في `packet`، كرّر `--template <pdf>` من مرتين إلى أربع مرات بحسب ترتيب المستندات. |
| `--starter-template <id>` | One of the ten [MENA starter IDs](pdf-engine.md#mena-starter-templates) for `studio` or `fill`. In `fill`, supply the matching local roster. | أحد [معرّفات القوالب العشرة](pdf-engine.md#mena-starter-templates) في `studio` أو `fill`. مرّر الجدول المحلي المطابق مع `fill`. |
| `--filename-pattern <name.pdf>` | In `fill`, a single PDF basename pattern using exact roster headers or virtual filename tokens. [Limits and example](#starter-cli-recipes) | في `fill`، نمط اسم ملف PDF واحد باستخدام أسماء أعمدة الجدول أو رموز الصف والتاريخ. [الحدود والمثال](#starter-cli-recipes) |
| `--require-currency <code>` | In `fill`, require the supported currency in each roster row for a compatible `--starter-template` using automatic mapping. | في `fill`، يشترط رمز العملة المدعومة في كل صف لقالب متوافق مع `--starter-template` والربط التلقائي. |
| `--amount <decimal>` / `--currency <code>` | Pass both in `tafqeet` to convert one exact decimal amount. | مرّر الخيارَين في `tafqeet` لكتابة مبلغ عشري واحد بالحروف. |
| `--monthly-wage <decimal>` | Last monthly wage in SAR for `saudi-eosb`. | آخر أجر شهري بالريال السعودي في `saudi-eosb`. |
| `--start-date <YYYY-MM-DD>` / `--end-date <YYYY-MM-DD>` | Gregorian start and end dates for `saudi-eosb`. The end date must be on or after the start date. | تاريخا بداية الخدمة ونهايتها بالتقويم الميلادي في `saudi-eosb`. يجب أن يوافق تاريخ النهاية تاريخ البداية أو يليه. |
| `--reason <name>` | `resignation` or `termination` for `saudi-eosb`. The latter also covers expiry. | `resignation` للاستقالة أو `termination` لإنهاء الخدمة أو انتهاء العقد في `saudi-eosb`. |
| `--gregorian <YYYY-MM-DD>` / `--hijri <YYYY-MM-DD>` | In `hijri-date`, pass exactly one source date. | مرّر تاريخًا واحدًا للتحويل في `hijri-date`. |
| `--saudi-count <n>` / `--non-saudi-count <n>` | Full-weight counts for `saudi-nitaqat`. | أعداد العاملين بالوزن الكامل في `saudi-nitaqat`. |
| `--weighted-saudi-count <n>` / `--weighted-non-saudi-count <n>` | Additional counts to which the chosen weights apply. Default `0`. | أعداد إضافية يطبّق عليها الوزن المحدّد. القيمة الافتراضية `0`. |
| `--saudi-weight-bps <bps>` / `--non-saudi-weight-bps <bps>` / `--target-bps <bps>` | Weights for those additional counts and the planning target, from `0` to `10000` basis points. | أوزان الأعداد الإضافية وهدف التخطيط، من `0` إلى `10000` نقطة أساس. |
| `--no-frame` | In `tafqeet`, omit `فقط … لا غير` around the result. | في `tafqeet`، احذف `فقط … لا غير` من النتيجة. |
| `--old <pdf>` / `--new <pdf>` | The original and revised AcroForm PDFs for `diff-template`. | مسارا قالبَي AcroForm القديم والجديد في `diff-template`. |
| `--previous <zip>` / `--next <zip>` | The previous and new PDF batch ZIPs for `diff-batch`. | مسارا أرشيفَي ZIP السابق والجديد لملفات PDF في `diff-batch`. |
| `--roster <csv-or-xlsx>` | Source table for `preflight`, `fill`, `packet`, or `statement-pack`. All templates in `packet` use the same roster. In `statement-pack`, use one line item per row. | جدول البيانات المصدر بصيغة CSV أو Excel في `preflight` أو `fill` أو `packet` أو `statement-pack`. تستخدم جميع قوالب `packet` الجدول نفسه. في `statement-pack`، ضع بندًا واحدًا في كل صف. |
| `--data <csv-or-xlsx>` | Optional source table for `inspect-prepress`. Required with `--clean-bidi`. | جدول مصدر اختياري لفحص `inspect-prepress`، ويلزم عند استخدام `--clean-bidi`. |
| `--safe-margin-mm <3–15>` | In `inspect-prepress`, set the safe margin inside the effective trim line. Defaults to 5 mm. | في `inspect-prepress`، يضبط الهامش الآمن إلى داخل خط القص المُعتمَد. القيمة الافتراضية 5 مم. |
| `--strict-prepress` | In `inspect-prepress`, return exit `2` when the finished audit has Red or Yellow findings. Keeps the reports. | في `inspect-prepress`، يُعيد الرمز `2` إذا بقيت ملاحظات حمراء أو صفراء بعد الفحص. يحتفظ بالتقارير. |
| `--clean-bidi` | In `inspect-prepress`, apply supported safe direction fixes, audit the cleaned rows and write a separate CSV. | في `inspect-prepress`، يطبّق تصحيحات الاتجاه الآمنة، ويفحص الصفوف بعد التنظيف، ويحفظ ملف CSV منفصلًا. |
| `--lookup-table <csv-or-xlsx>` | Secondary lookup file for `preflight`, `fill`, or `packet`. Supply both key flags. | ملف البحث الثاني في `preflight` أو `fill` أو `packet`. مرّر خيارَي المفتاح معه. |
| `--lookup-sheet <name>` | Exact visible worksheet in the lookup XLSX file. Defaults to its first visible worksheet. | اسم ورقة العمل الظاهرة في مصنّف البحث كما كُتب فيه. تُفتح أول ورقة ظاهرة افتراضيًا. |
| `--join-primary-key <header>` | Exact column header in the primary roster. Required with `--lookup-table`. | عنوان عمود المفتاح حرفيًا في الجدول الأساسي. مطلوب مع `--lookup-table`. |
| `--join-lookup-key <header>` | Exact column header in the lookup table. Required with `--lookup-table`. | عنوان عمود المفتاح حرفيًا في جدول البحث. مطلوب مع `--lookup-table`. |
| `--allow-unmatched-lookup` | Retain unmatched primary rows with empty joined cells and count them in the preflight audit. Duplicate lookup keys still block. | يُبقي صفوف الجدول الأساسي التي لم تطابق مفتاحًا، ويترك الخلايا المضافة فارغة ويسجّل العدد في تقرير الفحص. يظلّ تكرار مفاتيح البحث سببًا لإيقاف الدفعة. |
| `--preset <json>` | A workbench mapping preset (versions 1–16) to reuse in `preflight` or `fill`, or migrate in `diff-template`. | ملف إعدادات الربط من واجهة العمل (الإصدارات 1 إلى 16) لاستخدامه في `preflight` أو `fill`، أو ترحيله في `diff-template`. |
| `--seal-preset <id\|json-path>` | In `fill`, use a built-in ID (`approved`, `confidential`, `draft`, `paid`, `certified-copy`) or a local version 1 seal JSON. This overrides the seal saved with `--preset`. | في `fill`، اختر معرّف ختم مضمّن (`approved` أو `confidential` أو `draft` أو `paid` أو `certified-copy`) أو مرّر ملف JSON محليًا لختم بالإصدار 1. يُستخدم هذا الختم مكان الختم المحفوظ في `--preset`. |
| `--rename-map <json>` | Optional old-to-new field name map for `diff-template`. Requires `--preset`. | ملف JSON اختياري يربط أسماء الحقول القديمة بالجديدة في `diff-template`. يتطلّب `--preset`. |
| `--mappings <json>` | Optional ordered JSON array of field-to-header maps or `null` for `packet`. Supply one entry per template. | قائمة JSON اختيارية تحتوي على تعريف ربط الحقول بعناوين الأعمدة، أو على `null`، لكل قالب في `packet`. اتّبع ترتيب القوالب. |
| `--sheet <name>` | Exact visible Excel worksheet name for `preflight`, `inspect-prepress`, `fill`, `packet`, or `statement-pack`. `statement-pack` requires an explicit sheet when more than one is visible. The other listed modes default to the first visible worksheet. | اسم ورقة العمل الظاهرة كما كُتب في ملف Excel في `preflight` أو `inspect-prepress` أو `fill` أو `packet` أو `statement-pack`. يتطلّب `statement-pack` اختيار الورقة صراحةً عند وجود عدة أوراق ظاهرة. تُحمَّل أول ورقة ظاهرة افتراضيًا في الأوضاع الأخرى المذكورة. |
| `--sheet-base64url <name>` | Encoded equivalent of `--sheet` for shells that have trouble passing a worksheet name. Use canonical UTF-8 base64url with no padding. Supply just one of the two forms. | بديل مرمّز لـ `--sheet` عندما يصعب تمرير اسم الورقة عبر واجهة الأوامر. استخدم UTF-8 بترميز base64url القياسي دون حشو، واختر إحدى الصيغتين. |
| `--group-key <header>` | Exact document ID header for `statement-pack`. Defaults to `Document ID`. | عنوان عمود معرّف المستند حرفيًا في `statement-pack`. القيمة الافتراضية `Document ID`. |
| `--currency-col <header>` | Exact currency header for `statement-pack`. Defaults to `Currency`. | عنوان عمود العملة حرفيًا في `statement-pack`. القيمة الافتراضية `Currency`. |
| `--group-by <header>` | Exact roster header for `preflight`, `fill`, or `packet`. Plans one folder per value, including `_Ungrouped` for blanks. Single-template preflight diagnostics record the member paths. | اسم عمود الجدول حرفيًا في `preflight` أو `fill` أو `packet`. يحدّد مجلدًا لكل قيمة ومجلد `_Ungrouped` للقيم الفارغة. تسجّل تقارير فحص القالب الواحد مسارات الملفات. |
| `--group-by-base64url <header>` | Encoded equivalent of `--group-by`. Use canonical UTF-8 base64url with no padding. Supply just one of the two forms. | بديل مرمّز لـ `--group-by`. استخدم UTF-8 بترميز base64url القياسي دون حشو، واختر إحدى الصيغتين. |
| `--folder-pattern <template>` | Relative ZIP folder template for `preflight`, `fill`, and `packet`. Use up to four `/`-separated levels with exact `{{Column}}` references. Incompatible with column grouping. | نمط مجلدات نسبي داخل ZIP في `preflight` و`fill` و`packet`. استخدم حتى أربعة مستويات يفصل بينها `/` ومراجع `{{Column}}` المطابقة لعناوين الأعمدة. يتعارض مع التجميع حسب عمود. |
| `--filename-mode <mode>` | `preserve-arabic` retains permitted NFC Unicode and `ascii-safe` transliterates Arabic to ASCII. Applies to folders and PDF filenames in `preflight`, `fill`, and `packet`. | يحافظ `preserve-arabic` على محارف Unicode المسموح بها بصيغة NFC. يحوّل `ascii-safe` الأسماء العربية إلى محارف ASCII. ينطبق الخيار على أسماء المجلدات وملفات PDF في `preflight` و`fill` و`packet`. |
| `--date YYYY-MM-DD` | Date for virtual roster values, print covers and the reusable seal's `{{Date}}` subline in `fill`. In `preflight`, it sets the virtual date. The default is the current UTC date. | تاريخ القيم المحسوبة وغلاف الطباعة وسطر الختم `{{Date}}` في `fill`. في `preflight` يحدّد التاريخ المحسوب. التاريخ الافتراضي هو اليوم بالتوقيت العالمي UTC. |
| `--strict` | For `fill`, exit `2` with JSON diagnostics on stderr and write no output files if any row fails preflight. | في `fill`، يكتب تفاصيل الإخفاق بصيغة JSON إلى مخرج الأخطاء القياسي ويخرج بالرمز `2` دون إنشاء ملفات إذا أخفق أي صف. |
| `--dispatch-eml <header>` | In `fill`, choose the exact single-address recipient column, and add the drafts and ledgers. Supply both template flags below. | في `fill`، حدّد عنوان العمود الذي يضمّ عنوان بريد واحدًا لكل مستلم، وأنشئ المسودات والسجلات. مرّر خيارَي القوالب أدناه معًا. |
| `--dispatch-cc <header>` | Optional exact column for one Cc address per ready row. Blank cells omit Cc. Requires `--dispatch-eml`. | عمود اختياري بعنوان مطابق حرفيًا لعنوان نسخة واحد لكل صف جاهز. تُترك النسخة عند فراغ الخلية. يتطلّب `--dispatch-eml`. |
| `--dispatch-subject <template>` / `--dispatch-body <template>` | Supply both with `--dispatch-eml`. Literal text and one-pass `{{Column}}` references work in each. Use line breaks in the body only. | مرّر الخيارَين مع `--dispatch-eml`. يقبل كل قالب النص الحرفي ومراجع `{{Column}}` التي تُستبدل مرة واحدة. استخدم فواصل الأسطر في نص الرسالة وحده. |
| `--redact-field <field>=<policy>` | In `preflight` and `fill`, pass one `keep-last-4` or `full-mask` policy for each exact mapped text field. Repeat the flag for distinct fields. | في `preflight` و`fill`، استخدم `keep-last-4` أو `full-mask` مع الاسم المطابق لكل حقل نصي مرتبط. كرّر الخيار للحقول المختلفة. |
| `--imposition 1-up`, `--imposition 2-up` or `--imposition 4-up` | Combined merged PDF layout in `fill`. An eligible one-page template can place up to two or four records per A4 sheet. Imposed layouts fail for multi-page templates or when embedding would drop printable annotations. Use `1-up` for those sources. | تخطيط PDF المدمج في `fill`. يمكن وضع سجلَّين أو أربعة سجلات على ورقة A4 للقوالب المؤهّلة من صفحة واحدة. يتوقّف التصدير بهذَين التخطيطَين مع القوالب متعددة الصفحات أو عند إسقاط تعليق ظاهر معدّ للطباعة. استخدم `1-up` مع هذه القوالب. |
| `--print-certificate` | In `fill`, write a separate one-page English and Arabic receipt for the exact merged PDF. Requires a successful combined export with at least one ready row. | يكتب في `fill` وثيقة من صفحة واحدة بالعربية والإنجليزية لبصمة ملف PDF المدمج وبيانات فحصه. يتطلّب نجاح تجهيز الملف المدمج ووجود صف جاهز واحد على الأقل. |
| `--monochrome-print` | Draw ArabiForm-generated content in DeviceGray in `fill`, `packet`, or `statement-pack`. In `fill` this enables monochrome for the run even when the preset uses color. | يرسم محتوى ArabiForm بتدرجات الرمادي (DeviceGray) في `fill` أو `packet` أو `statement-pack`. وفي `fill` يفعّل الطباعة الأحادية لهذه الدفعة حتى إذا كانت إعدادات الربط تستخدم الألوان. |
| `--cover` | In `fill`, adds an index cover to the merged PDF using the preset's cover language, or English when set to `auto` or omitted. In `packet`, adds a bilingual cover with a document index to each packet PDF. | في `fill` يضيف غلافًا بفهرس إلى ملف PDF المدمج بلغة الغلاف المحفوظة، أو بالإنجليزية إذا كانت اللغة `auto` أو غير محدّدة. في `packet` يضيف غلافًا ثنائي اللغة بفهرس المستندات إلى كل حزمة PDF. |
| `--watermark <text>` | Adds a one-line watermark of up to 32 Unicode code points in `fill`. It uses a 45° angle and 14% opacity. Print marks apply to flattened record pages. | يضيف علامة مائية من سطر واحد يصل إلى 32 محرفًا بترميز Unicode في `fill`. تكون الزاوية 45° والعتامة 14%. تظهر علامات الطباعة على صفحات السجلات المسطّحة. |
| `--qr` | Enables a custody QR stamp for `fill` print outputs and records the stamped rows in the receipt. Uses the preset's active corner and size, or bottom right at 48 pt. A preset's custom QR pattern applies if `--qr` is omitted. | يفعّل ختم QR لسجلّ الحيازة في مخرجات طباعة `fill`، ويسجّل الصفوف المختومة في البيان. يستخدم الزاوية والمقاس الفعّالين في الإعدادات، أو الزاوية اليمنى السفلى بمقاس 48 نقطة. يُستخدم نمط QR المخصّص المحفوظ إذا حُذف `--qr`. |
| `--in-dir <dir>` | In `extract`, read regular `.pdf` files from the top level of this directory in filename order. For a grouped ZIP, list the unpacked PDF paths explicitly to set the input order. | في `extract`، يقرأ ملفات `.pdf` العادية في المستوى الأول من المجلد حسب ترتيب الأسماء. مع أرشيف ZIP المجمّع، مرّر مسارات ملفات PDF بعد فك الضغط لتحديد ترتيب الإدخال. |
| `--manifest <json>` | One unsigned receipt for `verify`. In `merge-ledgers`, repeat once per single-template receipt, 2–12 times. | بيان حيازة واحد غير موقّع في `verify`. في `merge-ledgers`، كرّر الخيار مرة لكل بيان يخص قالبًا واحدًا، من مرتين إلى 12 مرة. |
| `--variant <name>` | In `verify` with a v2 CLI receipt, restrict PDF matching to `editable`, `flattened`, or `merged`. Omit to check available output variants or to use a v1 receipt. | في `verify` مع بيان الطرفية بالإصدار 2، يحصر مطابقة PDF في `editable` للقابل للتعديل أو `flattened` للمسطّح أو `merged` للمدمج. احذفه للمقارنة مع الأنواع المتوفرة أو لاستخدام بيان بالإصدار 1. |
| `--qr-payload <text>` | In `verify`, check one scanned custody QR text. Supply it in place of PDF paths. | في `verify`، يفحص نص رمز QR مقروءًا من ختم الحيازة. مرّر النص مكان مسارات PDF. |

Quote paths and names with spaces. Options take a separate value such as `--imposition 2-up`. In `extract` and `verify`, a second `--` after the CLI options makes every remaining argument a PDF path. To encode an exact sheet name or header as base64url, use, for example, `node -p "Buffer.from('Branch Name', 'utf8').toString('base64url')"`. Pass the result to the corresponding encoded flag.

ضع المسارات والأسماء التي تحتوي على مسافات بين علامتَي اقتباس. مرّر قيمة الخيار كوسيط مستقل مثل `--imposition 2-up`. في `extract` و`verify`، يمكن وضع `--` ثانية بعد الخيارات لتمرير بقية الوسائط كمسارات PDF. لترميز اسم ورقة أو عمود حرفيًا، استخدم مثلًا `node -p "Buffer.from('Branch Name', 'utf8').toString('base64url')"`. مرّر الناتج إلى الخيار المرمّز المقابل.

Use a relative path beneath the current directory, such as `./inputs/template.pdf`, or a local absolute path. The CLI rejects segments such as `..`, UNC paths and unsafe filename components such as reserved Windows device names. Use a new output directory when repeating a run with the same filenames.

استخدم مسارًا نسبيًا داخل المجلد الحالي مثل `./inputs/template.pdf`، أو مسارًا محليًا مطلقًا. ترفض الأداة المقاطع مثل `..` ومسارات UNC ومكوّنات الأسماء غير الآمنة مثل أسماء أجهزة Windows المحجوزة. استخدم مجلد إخراج جديدًا عند تكرار التشغيل بأسماء الملفات نفسها.

## Presets, limits and exit codes / إعدادات الربط والحدود ورموز الخروج

In Fill PDFs, save a mapping preset after checking the source template and worksheet. For a single roster, open **Local CLI command** beside the preset controls to copy a strict fill command. With a lookup attached, enter the lookup flags from the walkthrough above. Replace the example paths and save any browser edits in the source roster before running it. Without a preset, the CLI auto-maps text and checkbox fields. To fill dropdowns or radio groups, map their columns in the workbench and pass the saved preset. The preset supplies the mapping, bundled font, minimum size, output name pattern and print settings. Mapped fields and headers must exist in the supplied files. A mismatch blocks the run.

في واجهة تعبئة PDF، احفظ إعدادات الربط بعد فحص القالب وورقة العمل. افتح «أمر التشغيل المحلي» بجوار أزرار الإعدادات لنسخ أمر التعبئة الصارم. استبدل مسارات المثال واحفظ تعديلات المتصفح في الجدول المصدر قبل تشغيل الأمر. تُربط حقول النص وخانات الاختيار تلقائيًا عند عدم تمرير ملف إعدادات. لتعبئة القوائم المنسدلة أو مجموعات أزرار الاختيار، اربط أعمدتها في واجهة العمل ومرّر ملف الإعدادات. يحدّد الملف ربط الحقول والخط المضمّن والحد الأدنى لحجم الخط ونمط تسمية الملفات وإعدادات الطباعة المحفوظة. يجب أن تتوفّر الحقول وعناوين الأعمدة المربوطة في الملفات المقدّمة. يتوقّف التشغيل عند عدم تطابقها.

Version 10 reuses the text fields’ numeral, line height, and inner padding settings and the legacy bilingual approval seal with a fixed issue date. With `--preset`, both `preflight` and `fill` use the same field fit checks as the workbench. `fill` checks the seal when preparing the print output. [Print seal contract](pdf-engine.md#approval-seal-presets)

يعيد الإصدار 10 استخدام إعدادات الأرقام وارتفاع السطر والحاشية الداخلية للحقول النصية، وختم الاعتماد الثنائي اللغة السابق بتاريخ إصدار ثابت. مع `--preset` يستخدم `preflight` و`fill` فحوص ملاءمة النص نفسها المستخدمة في واجهة العمل. يُفحص الختم عندما يجهّز `fill` مخرجات الطباعة. [قواعد ختم الطباعة](pdf-engine.md#approval-seal-presets)

Version 11 extends those settings with ordered conditional rules. Both modes apply the first matching rule per mapped field to the supplied roster before numeral formatting and PDF fit checks. A bad rule reference or choice flags the row with a field diagnostic. Preflight CSV stores `ruleApplied` as JSON inside a CSV cell, and the JSON audit and CLI row results store it as an array. Presets from versions 1–10 continue to use their existing behavior. [Rule and column semantics](roster-mapper.md#conditional-field-rules)

يضيف الإصدار 11 قائمة مرتّبة من القواعد الشرطية إلى هذه الإعدادات. في كلا الوضعين، تُطبّق أول قاعدة مطابقة لكل حقل مرتبط بالجدول المقدّم قبل تنسيق الأرقام وفحص اتساع حقل PDF للنص. يظهر تنبيه باسم الحقل في الصف إذا احتوت القاعدة على مرجع غير صالح أو خيار غير متاح. يخزّن تقرير CSV قائمة `ruleApplied` بصيغة JSON داخل خلية، وتظهر كمصفوفة في تقرير JSON ونتائج الصفوف في الطرفية. تعمل الإعدادات من الإصدار 1 إلى 10 بالطريقة المعتادة. [تفاصيل القواعد والأعمدة](roster-mapper.md#conditional-field-rules)

Version 12 saves `imposition`, `fourUpOrder` and `centerCutGuides` along with the earlier preset settings. Without v12 options, 4-up uses sequential order and leaves the center guides off. To enable cut-and-stack order or center guides in the CLI, pass the v12 preset saved from the workbench. Presets from versions 1–11 retain their previous layout behavior.

يحفظ الإصدار 12 الحقول `imposition` و`fourUpOrder` و`centerCutGuides` إلى جانب الإعدادات السابقة. عند استخدام تخطيط السجلات الأربعة دون خيارات الإصدار 12، تُرتَّب السجلات تسلسليًا وتظلّ خطوط القص في المنتصف متوقّفة. لتفعيل ترتيب القص والتكديس أو خطوط المنتصف في الطرفية، مرّر إعدادات الإصدار 12 التي حفظتها من واجهة العمل. تحتفظ الإصدارات من 1 إلى 11 بطريقة التخطيط المعتادة.

Version 13 stores `schemaRules`. Both modes check the rules against the current CSV headers or selected Excel worksheet. If a missing header is also mapped to a PDF field, the CLI stops during intake with `preset-source-mismatch`. For an unmapped rule column that is missing or a cell that fails, both modes flag the row and expose the rule and reason under `schemaDiagnostics` in the CSV and JSON audits. Versions 1–12 still load, with data validation off. [Roster schema contract](roster-mapper.md#roster-schema-validation)

يحفظ الإصدار 13 قواعد التحقّق في `schemaRules`. يفحص الوضعان عناوين CSV أو ورقة Excel المختارة. إذا غاب عنوان عمود مرتبط بحقل PDF، يتوقّف التشغيل عند قراءة المدخلات مع `preset-source-mismatch`. إذا غاب عنوان عمود تستخدمه قاعدة وحدها أو أخفقت خلية في الفحص، يحدّد الوضعان الصف ويعرضان القاعدة وسبب الإخفاق في `schemaDiagnostics` في تقريرَي CSV وJSON. تظلّ الإصدارات من 1 إلى 12 قابلة للاستيراد، وتبدأ دون قواعد تحقّق. [تفاصيل قواعد التحقّق](roster-mapper.md#roster-schema-validation)

Version 14 stores reusable seal settings as a version 1 object in `approvalSeal`. Versions 1–13 remain valid. The standalone `--seal-preset` flag is for `fill` and replaces any seal saved in the mapping preset for the current run. The seal appears on flattened ZIP records and merged print records, including 2-up and 4-up. If the standalone JSON is malformed, too large, or invalid, or the seal cannot fit the page or its border or would intersect a visible field or the QR footprint, `fill` reports JSON diagnostics to stderr and exits `2` before writing output. The placement guard applies with or without `--strict`. Missing files and invalid command usage follow the regular exit `1` behavior. [Seal schema and placement](pdf-engine.md#approval-seal-presets)

يحفظ الإصدار 14 إعدادات الختم القابل لإعادة الاستخدام في `approvalSeal` بالإصدار 1. تظلّ إصدارات الربط من 1 إلى 13 صالحة. يُستخدم `--seal-preset` مع `fill` ويحلّ محلّ أي ختم محفوظ في إعدادات الربط للدفعة الحالية. يظهر الختم في سجلات ZIP المسطّحة وسجلات PDF المدمجة للطباعة، بما فيها تخطيطات السجلَّين والسجلات الأربعة. إذا كان ملف JSON المستقل تالفًا أو كبيرًا أكثر من الحدّ أو غير صالح، أو ضاقت مساحة الصفحة أو الإطار، أو تداخل الختم مع حقل ظاهر أو مساحة رمز QR، يكتب `fill` تفاصيل JSON إلى مخرج الأخطاء القياسي ويخرج بالرمز `2` دون كتابة المخرجات. يُفحص الموضع سواء استُخدم `--strict` أم حُذف. تستخدم أخطاء الوسائط والملفات المفقودة رمز الخروج المعتاد `1`. [صيغة الختم وفحص الموضع](pdf-engine.md#approval-seal-presets)

Version 15 stores `colorMode`, either `color` or `monochrome-print`. Versions 1–14 use color output by default. An explicit flag overrides the corresponding preset value. `--sheet` and `--date` apply to this run. `--cover`, `--qr`, and `--monochrome-print` enable their settings. To turn a saved option off, update the preset in the workbench. Each fill export includes both ZIP variants regardless of the preset's ZIP preference. Selected rows, inline edits, local custom fonts, cover source fingerprints and saved batch drafts stay outside the mapping preset.

يحفظ الإصدار 15 وضع الإخراج في `colorMode` بالقيمة `color` أو `monochrome-print`. تستخدم الإصدارات من 1 إلى 14 الألوان تلقائيًا. تتقدّم قيمة الخيار الصريح على القيمة المقابلة في الملف. يُطبَّق `--sheet` و`--date` على التشغيل الحالي. تفعّل الخيارات `--cover` و`--qr` و`--monochrome-print` إعداداتها. لتعطيل إعداد محفوظ، غيّره في واجهة العمل واحفظ الإعدادات مجددًا. يشمل كل تصدير في وضع التعبئة أرشيفَي ZIP بصرف النظر عن نوع الأرشيف المحفوظ. تبقى الصفوف المحددة وتعديلات الخلايا والخطوط المحلية المخصّصة وبصمات المصادر على الغلاف ومسودّات الدفعات خارج ملف إعدادات الربط.

Version 16 stores `archivePathSettings` with `folderPattern` and `filenameMode`. Older presets use the original naming and grouping rules. Either archive flag enables the planner and overrides only its corresponding saved value. Without a saved value, the defaults are the ZIP root and `preserve-arabic`. Invalid templates, unknown folder columns, and conflicts with column grouping exit `2` before writing files. An unknown filename mode is a usage error and exits `1`. In `preflight` and `fill`, a folder template that names a column protected by `--redact-field` also holds the run. A filename pattern that names a protected column uses safe row-based names. [Archive paths and redaction](pdf-engine.md#archive-path-planning)

يحفظ الإصدار 16 نمط المجلدات `folderPattern` ووضع التسمية `filenameMode` في `archivePathSettings`. تتبع الإصدارات الأقدم قواعد التسمية والتجميع الأصلية. يفعّل أيّ من خيارَي الأرشيف تخطيط المسارات ويستبدل القيمة المحفوظة للخيار نفسه فقط. الإعدادان الافتراضيان هما جذر ZIP ووضع `preserve-arabic`. تُوقِف الأداة التشغيل بالرمز `2` قبل كتابة أي ملف إذا كان نمط المجلدات غير صالح، أو أشار إلى عمود غير موجود، أو تعارض مع التجميع حسب عمود. تعطي قيمةٌ غير معروفة لوضع التسمية رمزَ الخروج `1`. وفي `preflight` و`fill`، يتوقّف التشغيل أيضًا إذا أشار نمط المجلدات إلى عمود يحميه `--redact-field`. إذا أشار نمط اسم الملف إلى عمود محمي، تستخدم الأداة أسماء آمنة مبنية على أرقام الصفوف. [مسارات الأرشيف وحجب القيم](pdf-engine.md#archive-path-planning)

Fill needs an editable AcroForm with supported fields. Intake blocks signed, encrypted and XFA PDFs. Extraction needs saved interactive values. It reports unreadable files and flat or scanned PDFs without saved fields. Use editable ZIP members for extraction. Workbook formulas use their cached results, and Excel warnings describe source data that may already have lost digits or leading zeros. Finished archives and merged PDFs are built in memory. Split large jobs to fit the available memory and test a representative batch with your own template before using the results in production. [PDF engine limits](pdf-engine.md) · [Roster and grouping rules](roster-mapper.md)

تتطلّب التعبئة نموذج AcroForm بحقول قابلة للتعديل ومدعومة. ترفض الأداة ملفات PDF الموقّعة والمشفّرة ونماذج XFA. يقرأ الاستخراج قيم الحقول التفاعلية المحفوظة، ويبيّن الملفات التي تعذّرت قراءتها والملفات المسطّحة أو الممسوحة ضوئيًا التي تخلو من الحقول. استخدم ملفات ZIP القابلة للتعديل للاستخراج. يعتمد قارئ Excel على النتائج المحفوظة للصيغ، ويبيّن أي تنبيه إلى أرقام أو أصفار بادئة ربما فُقدت من بيانات المصدر. تتجمّع محتويات الأرشيف وملف PDF المدمج في الذاكرة. قسّم الدفعات الكبيرة بما يناسب الذاكرة المتاحة، وجرّب دفعة مماثلة بقالَبك قبل استخدام النتائج في العمل. [حدود محرّك PDF](pdf-engine.md) · [قواعد الجداول والتجميع](roster-mapper.md)

| Code / الرمز | English | العربية |
| --- | --- | --- |
| `0` | Clean result. In `verify`, successful PDF byte matches or a successful QR membership match. A completed `inspect-prepress` without `--strict-prepress` can have findings. | نتيجة سليمة. وفي `verify` يعني تطابق بايتات PDF أو وجود سجل رمز QR في البيان. قد يتضمن فحص `inspect-prepress` المكتمل ملاحظات عند تشغيله دون `--strict-prepress`. |
| `1` | Invalid command arguments or file I/O error. | وسائط أمر غير صالحة أو خطأ في قراءة الملفات أو كتابتها. |
| `2` | Flagged or blocked result. `preflight` writes row or intake diagnostics. `inspect-prepress` writes audits when strict findings remain or the PDF is rejected. `fill --strict` writes no files on preflight failure. Without `--strict`, `fill` can export ready rows and still exit `2`. An `extract` that finds blocked files or schema differences writes spreadsheets and the audit before exiting `2`. A mismatching or unknown verification result also exits `2`. | نتيجة تتضمّن تنبيهًا أو منعًا. يكتب `preflight` تفاصيل الصفوف أو سبب رفض المدخلات. يكتب `inspect-prepress` التقارير عند بقاء ملاحظات في الوضع الصارم أو عند رفض PDF. يخرج `fill --strict` دون كتابة ملفات عند إخفاق الفحص. قد يصدّر `fill` دون `--strict` الصفوف الجاهزة مع رمز الخروج `2`. يكتب `extract` الجدولين وتقرير التدقيق ويخرج بالرمز `2` إذا تعذّرت قراءة ملفات أو اختلفت بنية الحقول بينها. يخرج التحقّق أيضًا بالرمز `2` عند اختلاف البايتات أو غياب نتيجة مطابقة. |

The CLI writes result JSON to stdout. When `fill` is blocked, including when zero rows are ready, it writes diagnostic JSON to stderr. Run `preflight` separately to save row-fit diagnostic files. `packet` writes a `clean` result to stdout with exit `0`, or a `flagged` result to stdout with exit `2` when some recipients are held and others export. If every recipient is held or the inputs block the batch, `packet` writes diagnostics to stderr, exits `2`, and writes no packet files. Invalid arguments, malformed JSON in other inputs, and file I/O errors also use stderr and exit `1`.

تكتب الأداة نتائج JSON إلى المخرج القياسي. عند توقّف `fill`، بما في ذلك غياب أي صف جاهز، تكتب تفاصيل JSON إلى مخرج الأخطاء القياسي. شغّل `preflight` وحده لحفظ ملفات فحص الصفوف. يكتب `packet` نتيجة `clean` إلى المخرج القياسي ويخرج بالرمز `0`، أو يكتب `flagged` ويخرج بالرمز `2` عند تصدير بعض الحزم مع توقّف حزم أخرى. إذا توقّفت كل الحزم أو منعت المدخلات معالجة الدفعة، يكتب `packet` التفاصيل إلى مخرج الأخطاء ويخرج بالرمز `2` دون كتابة ملفات حزم. تُكتب أخطاء الوسائط أو صيغة ملفات JSON الأخرى أو التعامل مع الملفات إلى مخرج الأخطاء مع رمز الخروج `1`.

`diff-template` exits `0` for a completed comparison without breaking changes or migration blockers. It exits `2` when either PDF fails intake, the comparison finds breaking changes such as a smaller widget, or preset migration is blocked. A completed comparison still writes both reports. It can also write a migrated preset with exit `2` if its references are valid and structural warnings remain. A blocked PDF intake produces no report files. Use `preflight` separately to check the roster.

يخرج `diff-template` بالرمز `0` عندما تكتمل المقارنة دون تغيّرات تخلّ بالتوافق أو عوائق أمام الترحيل. ويخرج بالرمز `2` إذا رُفض أحد الملفَّين، أو أظهرت المقارنة تغيّرًا يخلّ بالتوافق مثل صغر مساحة أحد الحقول، أو تعذّر ترحيل الإعدادات. عند اكتمال المقارنة تُكتب نسختا التقرير، وقد يُكتب ملف إعدادات مُرحّل رغم رمز الخروج `2` إذا كانت مراجع الإعدادات صالحة وبقيت تنبيهات تتعلّق ببنية القالب. إذا رُفض ملف PDF عند فتحه فلن تُكتب التقارير. استخدم `preflight` في خطوة منفصلة لفحص جدول البيانات.

`diff-batch` exits `0` for a completed comparison, even with modified, added or removed files. It exits `2` when it rejects either archive or a member and writes no comparison outputs. Argument and file I/O errors exit `1`.

يخرج `diff-batch` بالرمز `0` عند اكتمال المقارنة، حتى عند وجود ملفات معدّلة أو مضافة أو محذوفة. ويخرج بالرمز `2` دون كتابة ملفات المقارنة إذا رُفض أحد الأرشيفَين أو أحد محتوياتهما. تستخدم أخطاء الوسائط أو التعامل مع الملفات الرمز `1`.

`statement-pack` exits `0` with a `clean` JSON result on stdout containing the document and page counts. A hold exits `2` with a `blocked` JSON result on stderr. Its `issues` list includes the reason and the column, exact document ID or physical source row numbers when applicable. A conflict or invalid value in any document, including the final group, writes zero output files. Invalid arguments and file I/O errors exit `1`.

يخرج `statement-pack` بالرمز `0` ويكتب نتيجة `clean` بصيغة JSON إلى المخرج القياسي، مع عدد المستندات والصفحات. عند توقّف الحزمة، يخرج بالرمز `2` ويكتب نتيجة `blocked` بصيغة JSON إلى مخرج الأخطاء القياسي. تعرض قائمة `issues` سبب التوقّف، وعند توفرها تعرض أيضًا بيانات العمود أو معرّف المستند الحرفي أو أرقام الصفوف في المصدر. إذا احتوى أي مستند على تعارض أو قيمة غير صالحة، فلن يكتب الأمر أي ملف، حتى إذا ظهرت المشكلة في المجموعة الأخيرة. تؤدي أخطاء الوسائط أو التعامل مع الملفات إلى رمز الخروج `1`.

## Custody checks / التحقّق من بيان الحيازة

For an active lookup join, `custody-manifest.json` in `fill` and the print-shop certificate record the original `rosterSha256` and `lookupTableSha256`. They include `sheetName` and `lookupSheetName` for XLSX sources, including the default visible worksheets. Each digest covers the entire original file. The packet manifest carries both sources under `sources.roster` and `sources.lookupTable`, each with its own `sha256` and `sheetName` for XLSX. Successful receipts record the column pair, unmatched policy, and unmatched primary-row count in `lookupJoin`. [Receipt fields](pdf-engine.md#custody-manifest)

عند استخدام جدول بحث، يسجّل `custody-manifest.json` في `fill` وشهادة ما قبل الطباعة بصمتَي الملفَّين الأصليَّين في `rosterSha256` و`lookupTableSha256`. يسجّلان اسم ورقة Excel في `sheetName` واسم ورقة البحث في `lookupSheetName`، ويشمل ذلك الأوراق الظاهرة المختارة افتراضيًا. تغطّي كل بصمة الملف الأصلي كاملًا. يدرج بيان الحزم المصدرَين في `sources.roster` و`sources.lookupTable`، ولكلّ منهما `sha256` الخاص به و`sheetName` عند استخدام Excel. تسجّل البيانات الناجحة عمودَي المفتاح وسياسة الصفوف غير المطابقة وعددها في `lookupJoin`. [حقول البيان](pdf-engine.md#custody-manifest)

`fill` writes an unsigned version 2 receipt with source hashes, original row numbers, and SHA-256 for the final PDF bytes. `entries` covers the editable ZIP members, `flattenedEntries` covers the flattened members, and `mergedPdfSha256` covers the merged print PDF. A grouped member records its `zipPath`. An explicit Excel sheet selection is recorded in `sheetName`. The CLI also reads earlier version 1 batch receipts. Keep a trusted copy of the receipt separately if you need to compare a delivered file later.

يكتب `fill` بيانًا غير موقّع بالإصدار 2 يضمّ بصمات المصادر وأرقام الصفوف الأصلية وبصمات SHA-256 لبايتات PDF النهائية. يصف `entries` الملفات القابلة للتعديل داخل ZIP، ويصف `flattenedEntries` الملفات المسطّحة، ويغطي `mergedPdfSha256` ملف الطباعة المدمج. يسجّل بيان الملف المجمّع أيضًا مساره في `zipPath`. عند تحديد ورقة Excel صراحةً يُسجَّل اسمها في `sheetName`. تقرأ الأداة كذلك بيانات الدفعات السابقة بالإصدار 1. احتفظ بنسخة موثوقة من البيان في مكان منفصل إذا أردت مقارنة ملف مستلَم لاحقًا.

For a PDF, `VERIFIED_EXACT_MATCH` confirms that the complete SHA-256 matches a recorded output. `TAMPERED_BYTE_MISMATCH` means a known output name or path has different bytes. `UNMATCHED_UNKNOWN` means the receipt supplies no corresponding match. Keep the grouping folder when passing a member of a grouped ZIP so that the CLI can match the exact path. To check a PDF expected to be flattened even when an editable member has the same name, pass `--variant flattened`. A v2 receipt result identifies the variant and member path when the match uniquely identifies the output.

بالنسبة إلى PDF، يعني `VERIFIED_EXACT_MATCH` تطابق بصمة SHA-256 الكاملة مع أحد المخرجات المسجّلة. وتعني `TAMPERED_BYTE_MISMATCH` أن اسم المخرج أو مساره معروف لكن بايتاته مختلفة. وتعني `UNMATCHED_UNKNOWN` أن البيان لا يحتوي على نتيجة مطابقة. عند تمرير ملف من ZIP مجمّع، أبقِه داخل مجلد مجموعته لتتمكّن الأداة من مطابقة المسار الحرفي. استخدم `--variant flattened` عند توقّع ملف مسطّح يحمل اسمًا يطابق اسم ملف قابل للتعديل. تُبيّن نتيجة التحقّق ببيان من الإصدار 2 نوع المخرج ومسار الملف عند تحديد مخرج واحد مطابق.

For a custody stamp, run `verify --manifest` with the actual `--qr-payload` text read from the PDF or printed page. `VERIFIED_QR_RECORD` confirms membership of the stamped row in the supplied receipt. Use the PDF input separately to check its bytes. Custom QR patterns carry their own text. Only custody stamps record row membership in the manifest. Both kinds of verification depend on the supplied unsigned receipt. Issuer authenticity requires separate evidence. [How custody digests and QR records are built](pdf-engine.md#custody-manifest)

للتحقّق من ختم الحيازة، استخدم `verify --manifest` مع النص الفعلي المقروء من ملف PDF أو الورقة المطبوعة في `--qr-payload`. تعني `VERIFIED_QR_RECORD` أن الصف المختوم وارد في البيان المقدّم. للتحقّق من البايتات، مرّر ملف PDF نفسه. تحمل أنماط QR المخصّصة نصوصها، بينما يضيف ختم الحيازة سجلّ الصف إلى البيان. يعتمد التحقّق من الملف ومن الرمز على البيان غير الموقّع الذي تختاره. يتطلّب إثبات هوية الجهة المصدرة دليلًا منفصلًا. [طريقة حساب البصمات وسجلات QR](pdf-engine.md#custody-manifest)

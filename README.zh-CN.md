# ArabiForm 中文使用手册

[English](README.md) · [العربية](README.md#العربية) · **简体中文**

**单据 PDF 自动填表——在浏览器本地快速生成中文/英文/阿语商用 A4 单据与荣誉/结业证书、用 Excel/CSV 批量填充双语表单，并运行沙特 HR 与阿语金额大写计算器，100% 本地运行（`connect-src 'none'`，首屏冷入口仅 `5,989 B`，零上传，MIT 开源）。**

**v4.5.0 更新。** 跨厂商对抗加固波次（R2-AF-HARDEN）复核全部 15 项 R1 修复并新增 6 项边界加固（切换 PDF 时立即失效旧下载、保留未确认映射保护、支持重选同一印章文件、离开批量页自动取消在途 ZIP、修复可选自定义字段清空与必填标记，以及阿中混排自定义 PDF 完整 CJK `glyf` 子集嵌入与 4× 渲染零缺字/零孤立 `/Widget`）。上线第 9 个零脚本（`0 B` JS）阿语指南 [自定义 PDF 与扫描件建表指南](https://otiapois.github.io/arabiform/ar/arabic-custom-pdf-form-builder/)（共 18 条路由、9/9 零脚本静态页，首屏冷入口 `+0 B` 保持 `5,989 B / 2,436 B` gz，全量 **624** Vitest + **107,171** 固定种子模糊用例 + **364/364** 真实 Edge E2E 通过）。[R2 验证报告](docs/reports/R2-AF-HARDEN-verification.md) · [变更记录](CHANGELOG.md)

**v4.4.1 更新。** 完成 15 项深度代码审查安全/正确性/隐私加固（`AF-R1-01`–`AF-R1-15`）及并发上传竞态修复（首屏冷入口仍为 `5,989 B / 2,436 B` gz，`+0 B`）：离职金扣款与 BigInt 发票舍入在预览与导出 PDF 间 1:1 一致、空白自定义模板零虚构默认行、印章与批量任务单调版本号防竞态、批量列精确优先匹配与三态空单元格清空、带引号 `.tsv` 解析、本地表格回历预览与 PDF 一致、`zh-receipt` 默认字形 100% 覆盖且自定义 PDF 按需加载 CJK 回退字体、扫描 PDF 真实 `<canvas>` 渲染与键盘框选编辑、合并自定义表单完全展平（0 孤立 `/Widget`），以及冷首屏高级入口首击与 `.xls` 转换提示。[R1 验证报告](docs/reports/R1-FIX-AF-verification.md)

**v4.4.0 更新。** 阿语工资单支持按旧制独立口径估算沙特社保（GOSI，`45,000 SAR` 封顶），并在单份或批量导出前按整数哈拉拉校验沙特 IBAN（`Mod-97`）、10 位证件号及实发金额（零原始 IBAN/证件号写入导出 PDF）；自定义模板支持本机浏览器持久化保存及版本化 JSON 导入/导出；上线第 8 个零脚本（`0 B` JS）阿语 SEO 落地页 [沙特工资单与社保指南](https://otiapois.github.io/arabiform/ar/saudi-payroll-gosi-payslip-pdf/)（共 17 条路由，首屏冷入口 `+0 B` 保持 `5,989 B / 2,436 B` gz，突破 **101,139** 固定种子模糊用例）。[功能说明](docs/subsystems/commercial-pdf.md#saudi-payroll-checks)

**v4.3.0 更新。** 新增中文、英文、阿语三语表彰/结业证书模板（支持单份 PDF 或 Excel/CSV 批量导出，阿语自动派生回历日期、默认留空手盖章位），上线 [شهادة شكر وتقدير PDF](https://otiapois.github.io/arabiform/ar/arabic-appreciation-certificate-pdf/)，主按钮升级 WCAG AAA `9.93:1` 对比度。[证书字段与批量流程](docs/subsystems/commercial-pdf.md#appreciation-and-completion-certificates)

[打开中文单据工作台 (`?lang=zh`)](https://otiapois.github.io/arabiform/?lang=zh) · [英文版 (`?lang=en`)](https://otiapois.github.io/arabiform/?lang=en) · [阿语 RTL (`?lang=ar`)](https://otiapois.github.io/arabiform/?lang=ar) · [高级多工具工作台 (`?mode=advanced`)](https://otiapois.github.io/arabiform/?mode=advanced&lang=zh) · [SmartBio 国内镜像](https://www.smartbiocreator.top/tools/arabiform/?lang=zh)

### 5 秒按需直达

| 你当前的紧急需求 | 一键本地打开 | 本机直接完成 |
| --- | --- | --- |
| **1 分钟快速生成中文 / 英文 / 阿语商用 PDF 或荣誉证书** | [简体中文 (`?lang=zh`)](https://otiapois.github.io/arabiform/?lang=zh) · [English (`?lang=en`)](https://otiapois.github.io/arabiform/?lang=en) · [العربية (`?lang=ar`)](https://otiapois.github.io/arabiform/?lang=ar) · [阿语表彰证书](https://otiapois.github.io/arabiform/ar/arabic-appreciation-certificate-pdf/) | 15 款 A4 模板含三语荣誉/结业证书（人民币大写 + 本地 OFL 中文字体子集、USD 英文大写、SAR/海湾阿语大写与回历），实时预览且空选填栏自动隐藏，支持本机持久化 `+ 自定义模板` 库与 JSON 导入导出，诚实三态可选签章（留空手盖 / 上传自有印章图去白底 / 隐藏，零假章）。 |
| **沙特离职金 / 金额大写 / 伊历换算 / Nitaqat / GOSI 社保与 WPS** | [离职金估算](https://otiapois.github.io/arabiform/ar/saudi-end-of-service-calculator-pdf/) · [8 币种大写](https://otiapois.github.io/arabiform/ar/tafqeet-numbers-to-arabic-words/) · [伊历↔公历](https://otiapois.github.io/arabiform/ar/hijri-gregorian-date-converter-pdf/) · [Nitaqat 估算](https://otiapois.github.io/arabiform/ar/saudi-nitaqat-calculator/) · [沙特社保与 WPS](https://otiapois.github.io/arabiform/ar/saudi-payroll-gosi-payslip-pdf/) | 独立本地估算与预检工具（非 HRSD/Qiwa/GOSI/Mudad 官方；第 85 条满 5 年辞职按 1/3；IBAN `Mod-97` 与哈拉拉实发核对且零原始 IBAN/证件号写入 PDF），一键带入双语 PDF 或导出 CSV。 |
| **从 Excel/CSV 批量填英阿双语 HR 与财务 PDF** | [英文工作台](https://otiapois.github.io/arabiform/arabic-pdf-form-filler/) · [阿语工作台](https://otiapois.github.io/arabiform/ar/pdf-mail-merge/) · [自定义 PDF 建表指南](https://otiapois.github.io/arabiform/ar/arabic-custom-pdf-form-builder/) · [考勤与请假](https://otiapois.github.io/arabiform/ar/arabic-hr-attendance-leave-pdf/) · [采购单与工资单](https://otiapois.github.io/arabiform/ar/arabic-purchase-order-payslip-pdf/) | 10 款内置 A4 双语 AcroForm 模板，自动 `{{Tafqeet}}` 与 `{{HijriDate}}`，保护 `00123` / `PO-00123` 前导零，Web Worker 导出 ZIP/PDF。 |
| **排查阿语音符裁剪、BiDi 混排错乱与打印边距** | [EN 混排预检](https://otiapois.github.io/arabiform/arabic-pdf-bidi-preflight/) · [AR 混排预检](https://otiapois.github.io/arabiform/ar/arabic-pdf-bidi-preflight/) · [前导零指南](https://otiapois.github.io/arabiform/preserve-leading-zeros-pdf/) | HarfBuzz 字形边界预检（PyMuPDF 4× 实测 0 像素裁剪）、10 项 BiDi 检查、隐藏控制符安全清理与 5 mm 印前检查。 |

<details>
<summary>展开完整技术能力清单（`/?mode=advanced` 高级工作台 + 离线 CLI）</summary>

打开 `/?mode=advanced`（或首页底部的「高级设置」入口）即可使用中/英/阿三语完整专业工作台：从零创建或在扁平/扫描 PDF 上手动绘制 AcroForm 字段（Design fields）、多模板按人组包并生成双语目录、分项明细单、模板/批次差异对比与选择性重印、已填 PDF 反向提取 CSV/XLSX、SHA-256/二维码交接清单验真、跨批次台账合并，以及一键生成 POSIX/PowerShell 离线 CLI 配方命令。本地构建包含 18 条路由，其中 9 个指南页无需 JavaScript。[静态部署](#静态部署)

</details>

**免费自助使用 vs. 可选定制模板服务**：
- **免费自助（MIT 开源）**：可无限制使用极简默认单据生成器、完整 `/?mode=advanced` 工作台、全部 15 款商用模板 + 10 款中东双语模板、4 个离线计算器与命令行工具，免登录、零上传。
- **需要团队专属英阿双语 PDF 模板或映射定制？** 参阅[商业与定制服务说明](docs/subsystems/commercial-and-seo.md#commercial-configuration)，或在本仓库提交脱敏表头说明的 Issue。

---

## 首次填表

在工作台页眉手动选择英文、阿拉伯语或简体中文。操作中可以切换界面语言，已载入的源文件仍可继续使用。阿语界面从右向左排列。可以从 CSV 或 Excel 填表、创建双语表单、给普通 PDF 添加可填写的字段、把多份表单组包、制作分项明细单、重印有变化的 PDF，也可以提取已填数据或核验交接清单。

1. **添加文件。** 选择有可填写字段的 PDF 和一份 CSV 或 Excel，也可以打开合成阿语示例体验完整流程。上传区旁的入门 CSV 含虚构的阿语姓名和 `00123` 这样的编号。
2. **检查预览。** 比对预览里的填写结果和名单。打开标红的行，按提示修正。
3. **下载就绪文件。** 将就绪行导出为包含独立 PDF 的 ZIP，或合并成一份可打印的 PDF。需要补选文件、关联字段或修正数据时，步骤旁会显示提示。

上传区的术语说明解释了可填写表单、灰度打印、四拼一裁切堆叠、查找表和文件指纹。

部门名称、签署人等信息在另一份 CSV 或 Excel 里时，可在填表时[关联查找表](#关联查找表join-a-lookup-table)。

## 目录

- [首次填表](#首次填表)
- [创建入门模板（Create template）](#创建入门模板create-template)
- [阿语金额大写与中东和北非入门模板](#阿语金额大写与中东和北非入门模板)
- [沙特离职补偿估算与伊斯兰历换算](#沙特离职补偿估算与伊斯兰历换算)
- [沙特 Nitaqat 本地化用工比例估算](#沙特-nitaqat-本地化用工比例估算)
- [可视化设计字段（Design fields）](#可视化设计字段design-fields)
- [批量填充 PDF（Fill PDFs）](#批量填充-pdffill-pdfs)
  - [归档路径与文件名](#归档路径与文件名)
  - [关联查找表（Join a lookup table）](#关联查找表join-a-lookup-table)
  - [审批印章库（Approval seal library）](#审批印章库approval-seal-library)
  - [离线邮件草稿包（Offline email drafts）](#离线邮件草稿包offline-email-drafts)
  - [敏感字段脱敏审阅（Redacted review copies）](#敏感字段脱敏审阅redacted-review-copies)
  - [黑白灰度打印与 DeviceGray 导出（Grayscale & monochrome print）](#黑白灰度打印与-devicegray-导出grayscale--monochrome-print)
  - [商业印厂四拼一与印前证书（4-Up & Print-shop certificate）](#商业印厂四拼一与印前证书4-up--print-shop-certificate)
  - [导出前检查](#导出前检查)
  - [表格数据校验与条件规则（Data validation & Conditional rules）](#表格数据校验与条件规则data-validation--conditional-rules)
- [多模板按人组包（Assemble packets）](#多模板按人组包assemble-packets)
- [分项明细单（Itemized Statement Pack）](#分项明细单)
- [模板版本对比与预设迁移（Compare templates）](#模板版本对比与预设迁移compare-templates)
- [批次对比与增量重印（Compare batches）](#批次对比与增量重印compare-batches)
- [反向提取已填 PDF（Extract filled PDFs）](#反向提取已填-pdfextract-filled-pdfs)
- [交接清单与二维码验真（Verify receipt）](#交接清单与二维码验真verify-receipt)
- [合并多批交接清单（Consolidate Batches）](#合并多批交接清单consolidate-batches)
- [本地命令行批处理（CLI）](#本地命令行批处理cli)
- [本地构建与验证](#本地构建与验证)
- [静态部署](#静态部署)

---

## 创建入门模板（Create template）

1. 在 `/` 或 `/ar/pdf-mail-merge` 的工作台打开创建模板（**Create template**）。支持 4 款内置起步模板：
   - **Bilingual Certificate**（A4 横版双语结业/荣誉证书）
   - **HR Employment Letter**（A4 竖版在职/录用证明）
   - **Clinic Consent Form**（A4 竖版诊所知情同意书）
   - **A6 Visitor Badge**（A6 横版访客证）
2. 自定义机构名称、副标题、配色以及英文/阿语/双语抬头，并在实时预览中检查效果。
3. 点击 **Download AcroForm Template (.pdf)** 保存可复用交互式 PDF，点击 **Download Starter CSV** 下载表头完全匹配的虚构示例名单；点击 **Use in Fill PDFs Now** 可直接带着当前名单进入填表工作台。

## 阿语金额大写与中东和北非入门模板

在 PDF 填表工作台中打开中东和北非入门模板。十款 A4 英阿双语模板包括收付款凭证、税务发票、报价单、工作经历与薪资证明、月度考勤表、请假申请表、离职结算单、仓库交货单、采购单和工资单。每款都会载入可填写的 AcroForm PDF 和配套合成 CSV，用于预览和批量填表。员工编号和居留证号等标识应保存为文本，以保留前导零。[模板 ID 与字段](docs/subsystems/pdf-engine.md#mena-starter-templates)

月度考勤表按日填写到岗时间、离岗时间和出勤状态，请假申请表填写假别、起止日期、天数和原因。阿语指南 `ar/arabic-hr-attendance-leave-pdf/` 提供两个样本的入口，点击后会在阿语工作台打开对应样本。

采购单包含供应商和货品明细，按文本保留 `PO-00123`，并将填入的总金额写成阿语大写 `{{Tafqeet}}`。工资单把基本工资、住房与交通补贴相加，减去你填入的 GOSI 社保金额和其他扣款，算出实发工资。它还会生成实发工资的阿语大写 `{{Tafqeet}}`，并从 `GregorianDate` 生成伊斯兰历日期 `{{HijriDate}}`。GOSI 金额请从工资记录填入。[打开两个合成样本的阿语指南](https://otiapois.github.io/arabiform/ar/arabic-purchase-order-payslip-pdf/) · [工资与币种所用字段](docs/subsystems/roster-mapper.md#purchase-order-and-salary-payslip)

在阿语金额大写页面 `ar/tafqeet-numbers-to-arabic-words/`，可在本机将单笔金额写成阿语文字。收付款凭证和发票入口会在阿语工作台打开对应的合成样本。批量填充时，程序根据每行 `Amount`（金额）与 `Currency`（币种）生成阿语金额大写，写入 PDF 的 `Tafqeet` 或 `{{Tafqeet}}` 文本字段。金额或币种不符合要求的行会在预检中标出。

| 最大小数位数 | 币种 |
| --- | --- |
| 2 位 | `SAR`、`AED`、`EGP`、`QAR`、`USD` |
| 3 位 | `KWD`、`BHD`、`OMR` |

发票模板中的 15% 增值税只用于合成示例。该模板用于 PDF 排版，未做数字签名，未获 ZATCA 认证，也不执行 ZATCA 第二阶段电子发票的签名或报送。[命令行示例](docs/subsystems/cli-automation.md#tafqeet-and-mena-starter-walkthrough) · [批量填充所用字段](docs/subsystems/roster-mapper.md#tafqeet-amount-in-words)

## 商业单据 PDF 引擎与极简默认工作台

v4.2.0 默认打开极简双标签页工作台（**单份快速生成**与**表格批量生成**），首屏冷入口 JS 瘦身 98.2% 至 `6.0 kB` 原始 / `2.4 kB` gzip，同时在 `/?mode=advanced` 完整保留所有进阶工具。内置 15 款 A4 商业模板，包含中英阿三种表彰与结业证书及 4 款中东高频快捷卡，并可展开全部 10 款中东双语模板，支持 **+ 自定义模板** 弹窗与空选填栏自动收起；可选签章仅提供 **留空手盖**、**上传自有印章图**（本地自动去白底、32–45 mm 等比缩放、`/Multiply` 正片叠底与非 CA 法律提示）或 **隐藏**，绝不预置假章。 [模板输入与接口](docs/subsystems/commercial-pdf.md)

## 沙特离职补偿估算与伊斯兰历换算

在[沙特离职补偿估算页](https://otiapois.github.io/arabiform/ar/saudi-end-of-service-calculator-pdf/)输入最后一期月工资（沙特里亚尔）、公历入职和离职日期、离职原因。结果同时显示金额和阿语大写。工具按公历入职周年计整年，余下天数按当个服务年度的实际天数折算。点击「افتح المخالصة بالنتيجة」可打开已带入估算值的离职结算单（`eosb-settlement`）。补齐员工信息，核对记录和 PDF 预览后导出。

员工主动辞职时，本工具按沙特《劳动法》第 84、85 条估算。工龄满两年至满五年（含恰满五年）按基础补偿的三分之一计算，超过五年且未满十年按三分之二计算。正式应付金额请向沙特人力资源和社会发展部（HRSD）或通过 Qiwa 核实。[HRSD 劳动关系，第 84、85 条](https://www.hrsd.gov.sa/en/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84)

在[伊斯兰历与公历换算页](https://otiapois.github.io/arabiform/ar/hijri-gregorian-date-converter-pdf/)选择换算方向，以 `YYYY-MM-DD` 输入日期。结果包含 ISO 公历日期、数字及阿语伊斯兰历日期，以及英阿双语星期。工具使用固定规则的表算伊斯兰历，支持公历 1900 至 2100 年。实际观月确定的日期可能相差一天。点击「افتح سند التسليم بالتاريخ المحوّل」打开带入换算日期的仓库交货单（`delivery-note`），PDF 的 `{{HijriDate}}` 字段由该行的 `GregorianDate` 列计算得出。其他交货信息可补到本地名单后载入，也可以打开独立的合成样本查看完整单据。[模板字段](docs/subsystems/pdf-engine.md#mena-starter-templates) · [批量日期字段要求](docs/subsystems/roster-mapper.md#hijri-date-in-batch-fill)

算出有效结果后，可以下载单行 CSV 备份，或在同一标签页打开工作台。传递的数据 60 秒后过期，工作台读取后即删除。员工或交货信息可以用工作台的行内编辑器补齐。刷新后可使用已保存的 CSV，也可点击提示中的链接返回计算器。

## 沙特 Nitaqat 本地化用工比例估算

打开[阿语 Nitaqat 估算页](https://otiapois.github.io/arabiform/ar/saudi-nitaqat-calculator/)，输入沙特籍和非沙特籍员工人数。做用工规划时，可以另外输入两类需折算的人数，分别给定 0% 至 100% 的权重，再设定目标比例。估算值为折算后的沙特籍人数除以折算后的总人数。页面显示两位小数，比较目标时使用未四舍五入的比例。折算总人数为零时停止计算。

算出有效结果后，可下载单行 CSV 备份，也可点击「افتح ملخص الموارد البشرية بصيغة PDF」，在阿语工作台预览并导出摘要。摘要行在同一标签页传递，60 秒后过期，工作台只读取一次。ArabiForm 在本机独立计算此规划比例。企业的官方评估使用其经济活动和员工数据，请从沙特人力资源和社会发展部的服务页进入 Qiwa。[HRSD Nitaqat 服务](https://www.hrsd.gov.sa/en/ministry-services/services/%D8%AD%D8%A7%D8%B3%D8%A8%D8%A9-%D9%86%D8%B7%D8%A7%D9%82%D8%A7%D8%AA) · [离线命令与摘要文件](docs/subsystems/cli-automation.md#saudi-nitaqat-walkthrough)

---

## 可视化设计字段（Design fields）

如果你只有普通扁平 PDF 或扫描件 PDF（无表单字段），可直接在其上方手动绘制交互字段：

1. 打开 **Design fields**，上传扁平 PDF 或点击 **Try Synthetic Flat Certificate Demo** 试用示例（若在填表页选了扁平 PDF，也可直接从提示条点 **Open in Visual Field Designer** 带入）。加密、已数字签名或 XFA 表单会被安全拦截。
2. 选择页码和控件类型（**Text field** 文本框、**Checkbox** 复选框、**Dropdown** 下拉菜单、**Radio** 单选框组），在画布上拖拽落位；选中控件后可用方向键微调（按住 `Shift` 步进更大），设置对齐、字号、多行、最大字符数或下拉选项/单选导出值。
3. 使用 **Save Field Layout (.json)** 保存坐标与字段配置。下次重新打开同一份原始 PDF 时，**Load Field Layout (.json)** 会严格校验原始 PDF 的 SHA-256 字节指纹，避免错套模板。
4. 点击 **Download AcroForm Template (.pdf)** 保存交互式模板，或点 **Use in Fill PDFs Now** 立刻进入批量填充。

---

## 批量填充 PDF（Fill PDFs）

1. **载入模板与名单**：选择交互式 AcroForm PDF 与 CSV/Excel（`.xlsx`）名单，或点击示例画廊（Workshop Attendance / Clinic Consent / Multi-Page HR Choices / Landscape Visitor Badge）。Excel 多工作表可在 **Worksheet** 选择可见工作表；含前导零的编号（如 `00123`）请保持文本格式，工作台也会对疑似被 Excel 转成数字的单元格给出预警。
2. **字段映射与实时预检**：点击预览画布上的控件或用键盘 `Tab` 跳转即可联动右侧映射下拉框；可映射到表格列、本地计算虚拟列（原行号、四位补零序号 `0001`、公历/阿语数字日期），或设为 **Leave unchanged** 保留原样。预检阶段按实际阿语音符（harakat）与双向排版（BiDi）测量真实字形墨迹边界，发现超长、缺字形或非法选项会精准标红到具体页码和行号。
3. **行内修正、批量清洗与局部导出**：支持按行号/文件名/内容筛选就绪行或报错行、双行并排对比（Compare two rows）、批量空格/阿语字符归一化清洗并一键撤销（Undo）、按字段设置数字制式（保留原样 / 东阿数字 `٠١٢٣` / 西方数字 `0123`）、行距和内边距，以及按勾选子集导出（Selected only）。
4. **按列分文件夹与分组打印**：在 **Output settings** 选择 **Group files by column**，ZIP 会按分组创建安全子文件夹（空白值归入 `_Ungrouped`），也可下载按组拆分的合并打印 PDF 压缩包（含根目录 `batch-custody.json`）。
5. **预设与本地草稿**：支持导出/导入映射预设 JSON（支持 v1–v16）和绑定源文件 SHA-256 的本地批次草稿（Save/Load Draft `.json`），数据不写入浏览器缓存或云端。

预检和 ZIP、可打印 PDF 的生成由本地 Web Worker 在后台完成。预检每 25 行一组检查。导出时逐行生成 PDF，处理完一行再进入下一行，并显示已完成的行数。取消批次会终止当前 Worker，恢复批次会重新检查已载入的文件和编辑结果。浏览器不支持 Web Worker 时，会在页面内调用同一个本地处理引擎。生成过程中只保留有限的中间 PDF，浏览器仍需要足够内存容纳最终的 ZIP 或 PDF。实际内存用量取决于模板复杂度、页数和输出大小。[批处理与进度机制](docs/subsystems/web-preview-seo.md#workbench-ux-standards)

### 归档路径与文件名

在 **Fill PDFs** 的 **Output settings** 中勾选 **Use custom archive paths**。相对目录模板可用 `{{Department}}/{{Date}}`，PDF 文件名模式可用 `{{ID}}_{{Name}}.pdf`，例如得到 `Riyadh/2026-11-29/00123_نور.pdf`。变量名称须与名单列名一致，目录最多四层。目录模板留空时，PDF 放在 ZIP 根目录。使用自定义路径时，将 **Group files by column** 设为 **None**。按组输出合并打印件时选按列分组。

- **Preserve Arabic**（`preserve-arabic`）保留允许的阿语及其他 Unicode 字符，并应用 NFC 规范化。**ASCII-safe**（`ascii-safe`）把阿语转写成拉丁字符，路径各段只使用允许的 ASCII 字符。文本编号 `00123` 的前导零会保留。
- 下载前检查前五条计划 ZIP 路径和路径调整数量。程序清理不合法的字符和系统保留名，忽略大小写后发生冲突时添加 `_02`、`_03` 等后缀。完整成员路径最多 180 个 UTF-16 代码单元，计入 `.pdf`。
- v16 映射预设保存归档路径设置。v1–v15 导入后继续使用原有的命名和分组规则。启用归档路径时，预检 JSON 和交接清单记录 `plannedArchivePaths` 与 `pathSanitizations`。[路径规则与交接字段](docs/subsystems/pdf-engine.md#archive-path-planning)

### 关联查找表（Join a lookup table）

1. 在 **Fill PDFs** 载入主名单后，在名单区点 **Attach lookup table (CSV/XLSX)**，选择第二份 CSV 或 Excel。也可以点 **Synthetic Bilingual HR Employees + Departments Lookup Demo**，用虚构的员工和部门数据试填。
2. Excel 文件各自选择可见工作表，默认打开第一张。用 **Primary Key** 和 **Lookup Key** 选关联列，例如将员工表的 `DeptCode` 对应到部门表的 `Code`。键值逐字符匹配，保留大小写、空格、前导零和原始 Unicode 字符，`001` 与 `1` 分开匹配。建议在 Excel 把编号存为文本，源文件才能保留前导零。
3. 查看匹配率和行号提示。查找表任意位置出现重复键都会暂停整批，即使主表没有使用该键。按提示行号修正文件后重新选取。主名单有未匹配行时默认也会暂停整批。若业务允许补充字段为空，选择 **Allow blank joined fields**。这些主表行照常进入预检，审计以 `unmatchedKeysCount` 记录数量。
4. 在 **Field mapping** 选择关联后的列，查看预览和预检结果再导出。关联保留主表的行序和值。查找键以外的补充列使用保留前缀，例如 `Lookup.Department`。如生成的列名已被主表占用，则依次尝试 `Lookup2.`、`Lookup3.` 等前缀。

交接清单和印前证书会记录两份源文件的 SHA-256，Excel 还会记录所选可见工作表的原名。哈希覆盖整个工作簿。[交接清单字段](docs/subsystems/pdf-engine.md#custody-manifest) · [印前证书](#商业印厂四拼一与印前证书4-up--print-shop-certificate) · [离线命令示例](docs/subsystems/cli-automation.md#lookup-table-walkthrough--تجربة-ربط-جدول-البحث)

保存或读取本地批次草稿前，先点 **Remove lookup table** 移除查找表。

### 审批印章库（Approval seal library）

- 在 **Output settings → Official approval seal (optional)** 内置 5 款英阿双语矢量印章：**APPROVED / معتمد**、**CONFIDENTIAL / سري للغاية**、**DRAFT / مسودة**、**PAID / مدفوع**、**CERTIFIED COPY / صورة طبق الأصل**。
- 支持自定义阿语主行、英文副行（各最多 32 个 Unicode 字符）、3 种矢量边框（双线矩形 / 圆角徽章 / 圆形双环）、4 种印刷墨色、4 个页角及可选 `{{Date}}` 或 `{{BatchId}}` 附加行。
- 印章由本地离线 HarfBuzz 排版渲染，仅绘制在压平 ZIP 与合并打印 PDF 的记录页（兼容 2-up / 4-up）。若印章与任意可见表单控件或二维码重叠，或超出可用页边，系统会在导出前直接拦截并提示改角或调整。
- 可单独导出/导入版本 1 印章预设（`<= 4,096 B` UTF-8 JSON）跨批次复用。

### 离线邮件草稿包（Offline email drafts）

- 在 **Output settings → Email drafts (.eml)** 指定收件人邮箱列，并填写主题与正文模板（支持一次替换 `{{Column}}`，避免二次展开）。
- 下载 **Offline Email Drafts (.zip)** 会为每个就绪行生成标准 RFC 5322 `.eml` 草稿（附带与当前个体 ZIP 逐字节一致的 PDF 附件），附带 CSV/JSON 分发台账与 SHA-256 交接清单。
- 全程在本地生成，不连接 SMTP 也不自动发信；遇到无效邮箱、多人列表、未知占位符或含换行符的危险邮件头会整批拦截并零文件写入。

### 敏感字段脱敏审阅（Redacted review copies）

- 在 **Output settings → Redacted review** 可为指定已映射文本字段开启 **Keep last 4**（如 `0012345678` → `******5678`）或 **Full mask**（全部替换为 `*`，按完整阿语字素簇计数）。
- 脱敏仅作用于当前会话，不写入持久预设；若文件名模板、分组列、二维码或邮件模板引用了受保护列，系统会自动降级文件名或阻断外泄，并在 `custody-manifest.json` 标记 `redactedReview: true` 及脱敏字段列表。

### 黑白灰度打印与 DeviceGray 导出（Grayscale & monochrome print）

- **灰度打印预览（Grayscale print proof）**：预览区顶部的独立开关，仅用于模拟黑白激光打印机下的页面观感，不改变导出设置。
- **DeviceGray 单色 PDF 导出（Emit DeviceGray monochrome print PDFs）**：在 **Output settings** 开启后，ArabiForm 新绘制的文本、二维码、矢量印章、水印、封面与裁切线全部使用纯 PDF `DeviceGray` 通道输出（文字、二维码与印章白底对比度达 `21:1`），同时完整保留原始 PDF 模板自带的既有彩色图形与未映射字段外观。
- 该设置可随 v15 映射预设保存，交接清单与印前证书均会记录 `monochromeProof: true`、`colorSpace: "DeviceGray"` 与实测对比度。

### 商业印厂四拼一与印前证书（4-Up & Print-shop certificate）

- 针对单页模板，可在 **Merged PDF sheet layout** 选择 **2-up** 或 **4-Up A4 Grid**（满格时最多节省 75% 纸张），带外置矢量裁切标记、可选中心裁切参考线，以及适合批量裁切后直接按原序收叠的 **Cut-and-stack order** 排页模式。
- 开启可打印封面，可附带英文、阿语或英阿双语目录和页码范围。简体中文界面选择与页面语言一致时，封面使用英文。下载印前证书可获得一页双语交接记录，包含源模板、名单与合并 PDF 的完整 SHA-256、嵌入字体清单和最小实绘字号。

### 导出前检查

1. 在 **Fill PDFs** 工具栏打开 **Check Before Export**。如果工作台还没载入文件，可选 **Load Mixed Arabic-English Stress Sample** 用虚构数据体验。
2. 打开 **Print Safety**，在 PDF 预览中查看裁切线、出血范围和安全区。安全区从裁切线（TrimBox）向内量，默认 5 mm，可调至 3–15 mm。发现余量不足时，提示会标出受影响的边，并显示离设定安全余量还差多少毫米。
3. 打开 **Arabic-English Text Check**，按行和字段查看混排问题。检查覆盖隐藏方向符号、电话与 IBAN、币种与小数金额、正负号与百分比、数字日期、SKU、网址与邮箱、括号与引号、数字字形混用、阿拉伯语变音符号。
4. 查看发现项时，数据保持原样。选择 **Fix All Safe Issues** 才会应用支持的方向修复，并显示改动的单元格数量。原有数字、金额、前导零和 SKU 字符照原样保留。复核剩余问题后，可选 **Download Pre-Flight Audit (.json)** 或 **Download Pre-Flight Audit (.csv)** 下载报告。JSON 在安全清理后仍记录原始输入的 SHA-256。

绿色表示本次检查未发现问题，黄色建议人工复核，红色表示有需要在交付前解决的严重问题。这些颜色用于辅助复核。是否能填充和导出，仍由 PDF 接收条件和行就绪检查决定。裁切和出血要求以印厂规格为准，请用最终文件打样，并核对版面是否铺满出血区及实际色彩。[印前与混排检查](docs/subsystems/pdf-engine.md#dual-preflight-inspector) · [离线命令与报告](docs/subsystems/cli-automation.md#dual-preflight-walkthrough)

v3.6.0 提供独立于界面的导出函数，将混排与印前检查的处理前后摘要生成可分享的离线 HTML 或 JSON。工作台内的印前审计仍按上面的步骤下载。[摘要导出合同](docs/subsystems/commercial-and-seo.md#diagnostic-summary-exports)

### 表格数据校验与条件规则（Data validation & Conditional rules）

- **数据校验（Data validation）**：支持对任意列（含未映射列）启用 **Required**、**IBAN (Mod-97)**（覆盖 16 个中东/海湾及欧盟国家 ISO 13616 校验并拦截相邻字符易位歧义）、**ISO Date**（真实公历闰年校验）、**Exact digits**（保留前导零的定长数字）、**Email** 与 **Allowed list**。内置「GCC Payroll / IBAN Demo」可一键体验。
- **条件填充规则（Conditional rules）**：零 `eval` 确定性规则引擎，按自上而下首条命中原则，根据名单单元格条件动态覆盖文本、勾选/取消复选框或切换下拉/单选项，并在预检报告中记录命中的规则序号。

---

## 多模板按人组包（Assemble packets）

1. 打开 **Assemble packets**，载入 2–4 份交互式 AcroForm PDF 并调整文档先后顺序，再上传一份共享 CSV/Excel 名单（或点示例按钮试用 2 文档 HR + 同意书组包）。
2. 为每份模板映射至少一个可编辑字段；可勾选双语目录封面（自动列出每份文档在个人合集中的真实起始页码）以及按列分目录。
3. 只有当同一人在全部模板中均通过校验时才会标记为 **Ready**；任一模板出错会扣留该人的整套文档包并精准指向模板名与字段。最终输出每人一份压平可打印 PDF 的 ZIP 与 `packet-custody-manifest.json`。

---

## 分项明细单

1. 在英文首页或阿语工作台的工具菜单里打开 **Itemized Statement Pack**。可点击 **Synthetic Bilingual Invoice & Tuition Statement Demo**，用虚构的发票、学费账单和收据试跑，也可选择一份 CSV 或 Excel（`.xlsx`），每行放一条明细。Excel 有多个可见工作表时，先选择要处理的一张。
2. 每份单据用完全相同的 `Document ID` 分组。组内的 `RecipientName`、`Currency`、`IssueDate` 必须逐行一致。每行还需填写 `Description`、`Qty`、`Unit Price`、`VAT %`，可选填 `Item Code`。编号和货号建议用文本保存，保留 `00123` 这样的前导零。每份单据支持 1–40 条明细。税率 15% 输入 `15`。支持的两位小数币种和金额舍入规则见[引擎说明](docs/subsystems/pdf-engine.md#itemized-statement-pack)。
3. 在预览中核对单据数量、金额合计和分页。续页会重复英阿双语表头，并标明当前单据的页码。任一单据资料有冲突、金额无效或明细无法安全排版时，整包暂停，无法下载任何输出。修正来源表后重新加载。
4. 下载明细单 ZIP、合并打印 PDF 和 JSON 交接清单。ZIP 中每份单据各有一份扁平化 A4 PDF。清单记录来源和输出文件的 SHA-256。勾选 **Black-and-white PDFs** 可导出 DeviceGray 黑白版本。 [合成样本](fixtures/m33/synthetic-bilingual-statements.csv)

## 模板版本对比与预设迁移（Compare templates）

当旧版 PDF 模板升级（例如 2026 版改版为 2027 版）时：

1. 打开 **Compare templates**，选择旧版与新版 AcroForm PDF，并可选载入旧版映射预设（JSON v1–v16，也可点 **Try Synthetic 2026 → 2027 Upgrade** 体验）。
2. 查看新增/删除字段、控件类型和选项变化、以 PDF 点为单位的宽高变化以及 `/MaxLen` 字符上限变化；对重命名字段手动指定兼容目标后，即可导出 CSV/JSON 迁移报告与迁移后的预设 JSON，并一键带入 **Fill PDFs** 用真实名单复检。

---

## 批次对比与增量重印（Compare batches）

当整批 PDF 印制后仅有少量记录需要改错重印时：

1. 打开次级工具中的 **Compare batches**，上传旧批次与新批次的个体 PDF ZIP（或试用周一 vs 周二合成示例）。
2. 系统按规范化相对路径逐字节比对 SHA-256，并将文档分类为 **Unchanged / Modified / Added / Removed**；对可编辑 PDF 进一步逐字段展示阿语/文本及复选框的新旧差异。
3. 下载 **`delta-reprint-pdfs.zip`**（仅包含修改与新增 PDF，字节与新批次完全一致）、CSV/JSON 审计报告以及一页双语 **`delta-reprint-summary.pdf`**（量化省纸页数与比例）。

---

## 反向提取已填 PDF（Extract filled PDFs）

打开 **Extract PDFs → CSV / .xlsx**，拖入 1–200 份已填写的交互式 PDF，即可批量读取全部字段值（含复选框状态、下拉/单选导出值与标签），导出防公式注入的 UTF-8 BOM CSV、保留前导零 `00123` 的文本单元格 `.xlsx` 以及附带所有源/目标文件 SHA-256 的交接 JSON。

---

## 交接清单与二维码验真（Verify receipt）

打开 **Verify receipt**，载入此前保存的 `custody-manifest.json`（或分组压缩包内的 `batch-custody.json`），再拖入交付的 PDF 文件或粘贴扫描自页角防伪二维码的文本，即可离线核对交付文件的真实 SHA-256 字节是否与清单记录一致。交接清单本身未做数字签名，如需验证签发方身份需结合独立渠道确认。

## 合并多批交接清单（Consolidate Batches）

1. 在英文或阿语工作台打开 **Verify receipt**，展开 **Consolidate Batches**。选择或拖入 2–12 份 ArabiForm 导出的单模板交接清单（v1 或 v2）。也可点击 **Synthetic 3-Batch Semester Archive Demo**，用三批虚构数据体验。
2. 查看批次数、记录数、各模板的 SHA-256，以及跨批次告警。记录碰撞会指明涉及的批次、文件名或归档路径及清单内的记录序号。清单留有原名单行号时，也会显示该行号。同一批次的同一条记录有可编辑和已展平两份 PDF 时，合计只算一条。跨批文件名、纯数字文件名主体或记录中的 PDF 哈希相同，值得回查原文件。脱敏审阅批次与未经脱敏的批次混用时会单独提示。
3. 清单结构不合法或有两份清单字节完全相同时，所有导出均暂停。开启 **Require the same template** 后，模板哈希不同也会暂停导出。开启 **Block cross-batch record duplicates** 后，跨批记录碰撞也会暂停导出。关闭这两项时，对应的告警会随结果导出。
4. 下载双语归档索引 `master-custody-index.pdf`、总登记册 `master-custody-register.csv` 和 `master-custody-register.xlsx`，以及审计报告 `master-custody-audit.json`。XLSX 将标识值存成文本，保留前导零。CSV 使用带 BOM 的 UTF-8，并对可能被当作公式的单元格转义。用表格软件导入 CSV 时，将编号列设为文本。

索引和审计报告均未签名。审计报告记录各原始清单和 PDF、CSV、XLSX 三个导出文件的哈希。将实物文件的 SHA-256 与独立可信副本中的预期值对照，可确认字节是否一致。即使清单各字段相互吻合，也仍需要独立来源来识别成套改动或确认签发方。 [输入与报告格式](docs/subsystems/pdf-engine.md#cross-batch-custody-ledger-consolidation) · [离线命令示例](docs/subsystems/cli-automation.md#ledger-consolidation-walkthrough)

---

## 本地命令行批处理（CLI）

环境要求：**Node.js 24** 及自带 npm。安装依赖后所有 PDF 处理均完全离线运行，直接复用仓库内打包的 Noto 字体与核心引擎：

```sh
npm ci --ignore-scripts

# 1) 生成双语入门模板与示例名单
npm run arabiform-cli -- --mode studio --template certificate-bilingual --out-dir ./arabiform-demo/starter

# 2) 批量填充：4 拼 1 + 印前证书 + 审批印章 + DeviceGray 黑白单色导出
npm run arabiform-cli -- --mode fill \
  --template ./fixtures/m24/visitor-badge.pdf \
  --roster ./fixtures/m24/visitor-roster.csv \
  --strict --imposition 4-up --print-certificate \
  --seal-preset approved --monochrome-print \
  --out-dir ./arabiform-demo/mono-print

# 3) 对比两批 PDF ZIP 并生成增量重印包
npm run arabiform-cli -- --mode diff-batch \
  --previous ./fixtures/m27/previous-batch.zip \
  --next ./fixtures/m27/next-batch.zip \
  --out-dir ./arabiform-demo/batch-diff

# 4) 用合成 CSV 生成英阿双语分项明细单
npm run arabiform-cli -- --mode statement-pack \
  --roster ./fixtures/m33/synthetic-bilingual-statements.csv \
  --out-dir ./arabiform-demo/statements

# 5) 本地检查合成 PDF 与英阿混排名单
npm run arabiform-cli -- --mode inspect-prepress \
  --template ./fixtures/m34/prepress-stress.pdf \
  --data ./fixtures/m34/prepress-stress.csv \
  --safe-margin-mm 5 --strict-prepress --clean-bidi \
  --out-dir ./arabiform-demo/prepress-inspection
```

CLI 支持 `studio`、`tafqeet`、`saudi-eosb`、`hijri-date`、`saudi-nitaqat`、`preflight`、`inspect-prepress`、`fill`、`packet`、`statement-pack`、`diff-template`、`diff-batch`、`extract`、`verify` 和 `merge-ledgers`。退出码 `0` 表示正常完成，`2` 表示有待审告警或触发校验阻断，`1` 表示参数或文件读写错误。`fill --strict` 在有任一不合格行时写出零个文件。

运行 `npm --silent run arabiform-cli -- --mode tafqeet --amount 299.50 --currency SAR`，将一笔金额转成阿语大写。金额或币种无效时，退出码为 `2`。用 `--mode studio --starter-template attendance-sheet --out-dir ./arabiform-demo/attendance` 在本机生成考勤表 PDF 和配套合成 CSV。该选项也接受 `leave-request`、`eosb-settlement`、`delivery-note`、`purchase-order` 和 `salary-payslip`。[十款模板的生成与批量填充命令](docs/subsystems/cli-automation.md#tafqeet-and-mena-starter-walkthrough)

用 `--mode saudi-eosb --monthly-wage 5000.00 --start-date 2020-01-01 --end-date 2026-01-01 --reason resignation` 估算补偿。指定 `--out-dir` 会另存一份带估算值的结算单 CSV。用 `--mode hijri-date --gregorian 2024-02-29` 从公历换算，或用 `--hijri 1448-09-15` 从伊斯兰历换算。两种模式均输出 JSON。[离线命令示例](docs/subsystems/cli-automation.md#saudi-end-of-service-and-hijri-date-walkthrough)

运行 `npm --silent run arabiform-cli -- --mode saudi-nitaqat --saudi-count 8 --non-saudi-count 12 --target-bps 3000 --out-dir ./arabiform-demo/nitaqat`，可保存 Nitaqat 规划估算的 PDF 和 CSV 摘要，并在终端取得 JSON。[权重参数、输出文件和退出码](docs/subsystems/cli-automation.md#saudi-nitaqat-walkthrough)

载入中东和北非入门模板后，展开 **Local CLI command** 里的模板命令。选择 POSIX 或 PowerShell，核对模板、名单路径、自动字段与输出命名，然后复制或保存命令。依赖装好后，从本地源码仓库运行，输入本地名单路径。如需复用自定义字段映射或打印选项，请另外导出预设。[模板命令的输入、限制和可运行示例](docs/subsystems/cli-automation.md#starter-cli-recipes)

用 `--mode merge-ledgers` 合并交接清单，重复传入 `--manifest <路径>` 2–12 次，并指定 `--out-dir <目录>`。`--require-single-template` 遇到模板哈希不一致时阻断导出，`--strict-collisions` 遇到跨批次记录碰撞时阻断导出。退出码 `0` 表示写齐四份文件，仍可能有告警。退出码 `2` 表示暂停导出，零个总账文件写出。 [离线命令与退出码](docs/subsystems/cli-automation.md#ledger-consolidation-walkthrough)

分项明细单模式以 `0` 退出时写出全部三个文件。以 `2` 退出时报告整包暂停，写出零个文件。Excel 可用 `--sheet` 指定工作表原名。 [完整参数](docs/subsystems/cli-automation.md) · [明细单命令与输出](docs/subsystems/cli-automation.md#statement-pack-walkthrough--تجربة-حزمة-الكشوف-المفصلة)

`inspect-prepress` 默认在检查完成后返回 `0`，即使报告含有发现项。加上 `--strict-prepress` 后，只要检查结束时仍有红色或黄色问题就返回 `2`。两种模式都会保存 JSON 和 CSV 报告。`--data` 可省略以单独检查 PDF。`--clean-bidi` 需要表格，另存 `preflight-cleaned-data.csv`，源文件保持原样。上面的合成样本仍有待处理问题，适合查看严格模式的报告。[检查命令与输出说明](docs/subsystems/cli-automation.md#dual-preflight-walkthrough)

单名单填表可以从 **Local CLI command** 复制严格填充命令。附加查找表时，在终端按下方说明传入两份来源和关联列。

`preflight`、`fill` 和 `packet` 均可用 `--lookup-table <csv-or-xlsx>` 指定查找表，同时传入 `--join-primary-key <列名>` 和 `--join-lookup-key <列名>`。`--lookup-sheet <工作表名>` 按原名选择可见的 Excel 查找工作表。`--allow-unmatched-lookup` 明确允许未匹配行的补充字段留空，预检记录数量。重复查找键或默认策略下有未匹配行时，退出码为 `2`，且不会写出 PDF 或 ZIP。[离线命令示例与交接字段](docs/subsystems/cli-automation.md#lookup-table-walkthrough--تجربة-ربط-جدول-البحث)

---

`preflight`、`fill` 和 `packet` 均支持 `--folder-pattern '{{Department}}/{{Date}}'`，并可用 `--filename-mode preserve-arabic` 或 `--filename-mode ascii-safe` 指定命名模式。目录模板无效时，例如 `../{{Department}}`，退出码为 `2`，且不写出任何文件。[命令示例](docs/subsystems/cli-automation.md#archive-path-walkthrough--تجربة-مسارات-الأرشيف)

## 本地构建与验证

CI 使用 Node.js 24、Python 3.13 和 `PyMuPDF==1.26.7`。从仓库根目录运行以下命令。Edge 测试使用本机安装的 Microsoft Edge，和 CI 的检查分开运行。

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
npm run test:e2e
```

本地开发用 `npm run dev`，生产构建用 `npm run preview` 预览。生成样本检查会逐字节核对仓库中的合成 PDF、CSV 和 Excel 样本。A11 验收要求至少通过 87,000 个可复现的固定种子用例，新增加权比例边界和命令行参数引号用例，零丢弃、零崩溃。PyMuPDF 以 4 倍渲染检查十款中东和北非入门模板。Windows 上将项目、依赖、临时目录和缓存放在 `D:`。正式批量打印前，用自己的数据、PDF 阅读器和打印机试打一份。[样本说明](fixtures/README.md)

## 静态部署

`npm run build` 将 18 条静态路由、站点地图、`robots.txt`、本地资源及许可文件写入 `dist/`。每条路由都有自己的 canonical。表单填充与混排印前两组页面各有英阿互相指向的 `hreflang`，`x-default` 指向各自的英文页。以下是阿语功能页面相对于挂载路径的地址。

- 阿语金额大写 `ar/tafqeet-numbers-to-arabic-words/`
- 阿语收付款凭证 `ar/arabic-receipt-voucher-pdf/`
- 阿语税务发票和报价单 `ar/arabic-tax-invoice-quote-pdf/`
- 阿语员工考勤和请假 `ar/arabic-hr-attendance-leave-pdf/`
- 阿语表彰和结业证书 `ar/arabic-appreciation-certificate-pdf/`
- 沙特离职补偿估算 `ar/saudi-end-of-service-calculator-pdf/`
- 伊斯兰历与公历换算 `ar/hijri-gregorian-date-converter-pdf/`
- 沙特 Nitaqat 本地化用工比例估算 `ar/saudi-nitaqat-calculator/`
- 采购单和工资单 `ar/arabic-purchase-order-payslip-pdf/`
- 沙特工资单与社保 `ar/saudi-payroll-gosi-payslip-pdf/`
- 将 PDF 或扫描件做成可填写的模板 `ar/arabic-custom-pdf-form-builder/`

9 个指南页均为静态 HTML，无 JavaScript 或内联样式。本地预览时，从首页页脚进入阿语工作台指南，再点击「إنشاء نموذج PDF قابل للتعبئة بالعربية」打开自定义模板指南。该指南通过同一挂载下的 `?lang=ar` 打开阿语首页。简体中文从工作台页眉选择。

`SITE_URL` 填公开的 HTTPS 源，只包含协议和主机。`VITE_BASE` 填 `dist/` 的 URL 挂载路径，默认是 `/`。分别在 `/`、`/arabiform/` 和 `/tools/arabiform/` 构建并运行严格发布检查，每次构建和检查使用同一组配置。三种挂载的工作台冷入口 JavaScript 均限于 6,500 原始字节和 2,600 gzip 字节。工作台、PDF、CJK 嵌入字体、HarfBuzz 和 QR 模块在操作需要时从本地加载。[静态路由与发布校验](docs/subsystems/commercial-and-seo.md#static-routes-and-metadata)

| 公开地址 | `SITE_URL` | `VITE_BASE` |
| --- | --- | --- |
| `https://otiapois.github.io/arabiform/` | `https://otiapois.github.io` | `/arabiform/` |
| `https://www.smartbiocreator.top/tools/arabiform/` | `https://www.smartbiocreator.top` | `/tools/arabiform/` |

```powershell
$env:SITE_URL = 'https://otiapois.github.io'
$env:VITE_BASE = '/arabiform/'
npm.cmd run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run verify:release -- --strict-origin $env:SITE_URL
```

在 `otiapois/arabiform` 仓库的 **Settings → Pages → Source** 选择 **GitHub Actions**。推送到 `main`，或从 `main` 手动运行工作流时，会构建并验证子路径产物，再通过 `github-pages` 环境发布 `dist/`。阿语工作台位于 `/arabiform/ar/pdf-mail-merge/`。 [GitHub Pages 配置说明](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

运行 `npm run preview` 时保留相同的 `VITE_BASE`，按构建路径预览站点。子路径页面在 HTML 中声明内容安全策略。Cloudflare Pages 和本地预览还会应用 `_headers` 中的 HTTP 响应头。其他支持自定义响应头的主机也可配置等效规则。 [Cloudflare Pages 发布检查](docs/launch/cloudflare-pages-7day-launch.md)

详细更新记录见 [CHANGELOG.md](CHANGELOG.md)，路由及模板范围见 [A11 任务书](docs/tasks/A11-arabiform-nitaqat-10templates-and-cli-recipes.md)，开源许可见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

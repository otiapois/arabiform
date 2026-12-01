# ArabiForm 4.5.0 独立验收

**本地验收通过。** 15 个原审查项和独立批量竞态均已复核，624 项单测通过，107,171 次属性检查零丢弃。真实 Edge 在桌面和手机各通过 182 项，三个部署挂载的冷启动 JS 均与 4.4.1 等大。混排 PDF 的打印与字形通过 4 倍像素验证。下游若用 PyMuPDF 1.26.7 直接抽取混排文本，仍须留意文末记录的原生异常。

基线为 4.4.1 的 `d93b69fa4e0b55ee05650958dbc5e7e8cb15dfd1`，4.5.0 最终验收版本为 `e592c99d61c43c84bbde50a0974eed3132c4cf73`。审查依据为工作区 `docs/qa-pm/06-Codex全库深度代码审查报告.md` 第 128–249 行，共 6 项 P0、7 项 P1、2 项 P2，另复核 R1 后续提交 `ea7f853` 修正的同时选文件问题。独立回执位于产品工作树的 `test-results/r2-af-evidence/qa-independent/`，子目录以提交前 12 位命名。[R1 修正](R1-FIX-AF-verification.md) · [4.4.1 验收](R1-v4.4.1-release-acceptance.md)

## 构建、交互与保护文件

| 正式构建挂载 | 冷启动工作台 JS 原始／gzip | 对 4.4.1 的增量 | 真实 Edge 入口 |
| --- | --- | --- | --- |
| `/` | 5,989／2,436 B | 0／0 B | 首页与新版阿语指南均纳入默认全量套件 |
| `/arabiform/`，`https://otiapois.github.io` | 5,999／2,441 B | 0／0 B | 桌面、手机均完成指南 → 阿语工作台 |
| `/tools/arabiform/`，`https://www.smartbiocreator.top` | 6,005／2,444 B | 0／0 B | 桌面、手机均完成指南 → 阿语工作台 |

三个挂载都通过 `npm run build` 和 `verify:release`。两个子路径使用 `--strict-origin`。各有 18 个可索引页面和 9 个无脚本、无内联样式的指南，逐页核对 canonical、hreflang、sitemap 与严格 CSP 的 `worker-src 'self'`、`connect-src 'none'`。两次根路径构建的 268 个文件逐项 SHA-256 相同。工作台 JS 上限为原始 6,500 B、gzip 2,600 B。原始计量见 `*-metrics.json`、`*-release.log`、`*-dist.json` 和 `*-cta.json`。

`typecheck`、41 份合成夹具与 `CORE_SCAN = 0` 均通过。25 个 CSS 共 204,069 B，所有物理 SHA-256 与 Git blob 均与基线相同。夹具 `fixtures/.gitattributes` 的 Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。Edge 124.0.2478.80 在两种视口对首页默认、英、阿、中四种入口共测 8 次，主下载按钮白字对 `rgb(15, 76, 58)` 均为 9.93∶1。回执见 `protected.json`、`core-scan.log`、`fixtures.log` 与 `p2-contrast.json`。

## 单测、属性生成与实际 PDF

在 `ac4fe318433c` 完整运行 `npm test`，59 个文件、624 项测试全部通过。fast-check 的执行账本记录种子 `1243704626`、107,171 个接受用例、0 个丢弃及 0 个失败属性。R2 新增的 10 项属性共执行 6,032 次，覆盖结算扣款、空白模板、映射冲突、显式清空、引号 TSV、发票舍入、混排字库及旋转合并。生成器核对实体 PDF 或独立计算结果，并检查新增样本的不同输入。原始回执见 `ac4fe318433c/unit.log`、`unit.json` 和执行线的 `lanes/fuzz/focused-overlay-c54957a.log`。

同一候选完整运行 `npm run verify:pixels`。PyMuPDF 1.26.7 在 4× 下检验 122 份填表、675 个有墨迹控件，裁切像素数和映射框外变化数均为 0。新增两份四页混排填表保留四种旋转，8 个合并页均与各自来源渲染逐像素相同，缺字与孤立 Widget 都是 0，合并文件无 AcroForm。完整结构化结果存于 `ac4fe318433c/pixels-verification.json`。

切换到最终版本 `e592c99d61c4` 后重新核对 Git。六棵目录树 `src/core`、`public`、`fixtures`、`scripts`、`tests/core`、`tests/web` 完全相同，整个提交差异只包含新版指南正文和 A11 路由数断言。四份构建清单（包括恢复）逐文件对比，唯一变化为 `ar/arabic-custom-pdf-form-builder/index.html`。正式版重新通过 typecheck、夹具、核心隔离、16 项发布校验单测及三个挂载，复用以上未受影响的完整单测和像素回执。文件明细见 `e592c99d61c4/equivalence.json`、`release-unit.log`。

## 真实 Edge 全量回执

在 D 盘单独复制冻结提交的 791 个跟踪文件，逐个校验与已构建工作树相同，并核对默认 dist 的 268 个文件。Microsoft Edge 124.0.2478.80 使用 `--workers=1 --retries=0` 顺序运行。桌面 1440×900 和手机 390×844 各有 182 个唯一通过实例。原有 352 项全部保留，350 个实例的名称与 ID 未变；剩余 2 个是同一个 SEO 用例在两个视口下从 `seventeen` 改为 `eighteen`。新增 6 个逻辑用例在两种视口共 12 项，覆盖新指南、换 PDF 与名单、映射确认、重选图章、批量退出及单份表单清空。P2 对比度和完整 `i18n-deep-sweep` 均通过。

首轮 38 个分组中，桌面 M34 阿语用例出现 1 次 `Target crashed`。保留首轮原始记录，再启动新 Edge，将所属 12 个用例按同一顺序、相同阈值全部复跑，12/12 通过。最终 364 个通过回执共观察到 34,941 个本地请求，外联、WebSocket 及浏览器／HTTP 错误均为 0，最大横向溢出为 0 像素。362 项使用公共 hydration 警告监听，另两项无 Worker 回退用例在 D 盘验证副本补做同样的监听后均通过。端口 42785、43875、43876、8318 和 10345 均已关闭。

完整标识、首次失败和最后采用的逐项结果见 `e592c99d61c4/edge-plan.json`、`edge-summary.json`、`edge-runtime-summary.json`、`attempts/g11-desktop/`、`g11-desktop-replay1-edge.json` 和 `fallback-monitor-edge.json`。

## 逐项复核

下表的金额、表单和名单均为合成数据。可从[原有单测](../../tests/core/r1-audit-fixes.test.ts)、[新增单测](../../tests/core/r2-audit-hardening.test.ts)、[属性生成器](../../tests/core/r2-hardening-fuzz.ts)、[简版工作台 Edge 用例](../../tests/e2e/p2-simple-default.spec.ts)和[新增交互用例](../../tests/e2e/r2-hardening.spec.ts)复核输入及断言。

| 审查编号 | 复核的实际结果 |
| --- | --- |
| AF-R1-01 · P0 | 月薪 6,000 SAR、工龄五年、扣款 500 SAR，在预览和 PDF 的 `Amount` 均为 14,500.00，阿语大写金额与净额一致。覆盖辞职年限分界、空日期及超额扣款。 |
| AF-R1-02 · P0 | 只选页眉的空白模板导出后匹配用户标题，正文没有示例报价或条款。另核选择不同区块、阿语小数及内容超页阻断。 |
| AF-R1-03 · P0 | 重选同一图章仍进入可用状态。无图、读取中和替换失败都阻止带图章下载，新的有效图章可恢复。 |
| AF-R1-04 · P0 | `Paid,ID,Name` 中的 `ID` 精确匹配并保留 `00123`。双向唯一的别名可自动匹配。有歧义或仅有建议的列需明确确认，即使用户先改了其他列。 |
| AF-R1-05 · P0 | 实际单份及批量 PDF 都清除用户明确留空的映射字段，同时核对原默认值、富文本值、外观和未映射字段 `KEEP 00109`。不能清空的选择控件阻断该行。 |
| AF-R1-06 · P0 | 带引号 TSV 的制表符、换行、前导零、物理行号和选项文本保留。畸形引号或多列被拒绝。 |
| AF-R1-07 · P1 | 数量 1.005、单价 1.00、税率 15% 得到 1.16。另核行金额和税额恰好半分的输入，0 数量触发校验。 |
| AF-R1-08 · P1 | 对 2026-10-01 和 2026-11-30 比较离线回历与实际 PDF 字段。后者的工资单预览亦由阿语 Edge 用例检查。 |
| AF-R1-09 · P1 | 用延迟读取的新 PDF 配合换表，核对旧下载入口失效。Edge 在导出途中退出批量页，观测到旧 ZIP 下载数为 0；返回后可用当前组合导出。重置路径另由源码回归检查四项代次作废及保存前复核。 |
| AF-R1-10 · P1 | 15 个内置模板以原始默认值实际生成。中文版收据读回姓名“林晓梅”。 |
| AF-R1-11 · P1 | 自定义字段写入汉字和阿中混排时才加载需要的 CJK 字库。验证绘制所用的嵌入字库、汉字字形编号和轮廓；以 ASCII 导出值选中中文下拉标签也能加载字库。 |
| AF-R1-12 · P1 | 真实平面 PDF 首页面绘入画布后，键盘可添加字段框、调整属性和删除。桌面及 390 像素宽界面覆盖相同路径。 |
| AF-R1-13 · P1 | 两份四页自定义 AcroForm 的合并 PDF 逐页核 0°、90°、180°、270° 旋转、打印外观及无孤立 Widget。 |
| AF-R1-14 · P2 | 英文首页冷启动后的第一次操作直接点页脚高级入口，进入 `?mode=advanced`。 |
| AF-R1-15 · P2 | 选择器声明 `.xlsx/.csv/.tsv`。手动提交旧 `.xls` 有明确转换提示。 |
| BUG-R1-BATCH-RACE | 独立的 PDF 与名单读取允许同步选择两个文件。替换过程中穿插完成的读取只可与当前文件组成新会话，已拒绝名单不会被重新使用。 |

## 修复前证据

基线 Edge 复现了读取新 PDF 时旧下载仍可用、修改无关列会确认建议、重选同一枚图章无法完成、退出批量页后仍触发旧 ZIP，以及可选字段被错误标为必填。原控制台回执和结构化 JSON 位于工作树的 `test-results/r2-af-evidence/lead-r2-red-*`。字体回归另从生成 PDF 中提取内嵌字体，证实重复裁剪引起无效 `glyf` 轮廓。各执行线的原始日志位于 `test-results/r2-af-evidence/lanes/{audit,fuzz,seo}/`。

首个候选 `ac4fe318433c` 在独立 Edge 验证中暴露了 A11 旧用例仍要求 sitemap 恰有 17 个地址，实际为 18 个。保存的 `g01-desktop-edge.json` 记录了失败。最终版保留用例标题、ID 和其他断言，更新地址数量，并修正阿语指南里对平面／扫描 PDF 进入批量流程的说明。使用者先在高级 Design 制作并下载可填写 PDF，再到批量页上传该 PDF 和名单。

## 文本读取兼容性

PyMuPDF 1.26.7 对一份含阿中混排、完整 CJK 字库和 `/ActualText` 的展平样本调用默认 `get_text()` 时，发生了原生进程异常。像素验证以 4 倍实际渲染、绘制字形跟踪及 `TEXT_IGNORE_ACTUALTEXT` 核对纸面内容。pdf-lib 分别核对 `/V`、`/ActualText` 和字体程序，PDF.js 可读回中文。使用该 PyMuPDF 版本的默认抽取路径仍有兼容性限制。保留已许可的本地完整子集会增加这些按需生成的文件体积。实测第一份样本由含坏轮廓的 94,008 B 增至 853,658 B，另一份为 853,585 B，合并后为 1,705,160 B。[验证代码](../../scripts/verify-pdf-pixels.py)

## 本地签收

- 在最终默认挂载用原生 Edge 回读阿语指南。页面明确了扫描版 PDF 的字段设计、AcroForm 下载和批量上传两个文件的步骤。1440×900 和 390×844 均为 RTL，脚本、内联样式、外站请求、浏览器错误与横向溢出均为 0。截图端口已关闭。[桌面截图](screenshots/r2-af-harden/desktop-r2-ar-guide.png) · [移动截图](screenshots/r2-af-harden/mobile-r2-ar-guide.png) · [截图回执](../../test-results/r2-af-evidence/lead-r2-guide-screenshots.json)
- 已合入独立验收报告并移除四棵临时工作树。最终本地 `main` 的产品代码与冻结验收一致，25 个 CSS 文件的 204,069 个字节及夹具属性指纹与基线一致，默认 `dist` 逐文件匹配验收回执。版本为 `4.5.0`，提交保留在本地。[主分支收口回执](../../test-results/r2-af-evidence/lead-final-main.json)

- 归档了独立 Edge 原始产物，逐文件复核移动前后的 SHA-256。本轮 D:\temp 副本已清理。[归档清单](../../test-results/r2-af-evidence/qa-independent/raw-edge-archive.json)

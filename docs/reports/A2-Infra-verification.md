# ArabiForm v3.6.0 · Stage A2-Infra 独立验收

冻结实现 `8e32510a12dcffa1d0c34baaa25cdbd43b5d6e62` 通过本地 A2-Infra 验收。五个工作台页面启动 JS 最高 246,989 B 原始、76,939 B gzip，两张新落地页均为 0 B。Edge 串行通过 266 项，保留 M35 的全部 262 个场景。21 份源 CSS 的文件名、原始字节数、SHA-256 和 Git 对象逐项一致。交接范围是工程基础、无样式语义入口及验证结果。视觉设计与最终发布分别由 Stage A2-UI 和 A2-QA 接续。[独立重算回执](../../test-results/a2-evidence/qa-main/8e32510a12dc/independent-recount.json)

## 验收基线

基线 `220c11edc75a1207dddb9bc16ed977ab549fe803`，合入实现为 `8e32510a12dcffa1d0c34baaa25cdbd43b5d6e62`，在干净的 `main` 工作区实际运行命令，同时核对独立 `a2/qa` 指向同一提交。Windows 原生 Node 24.22.1、Python 3.13、PyMuPDF 1.26.7、系统 Microsoft Edge 124.0.2478.80。使用现有 D 盘依赖、固定样本、临时目录、离线 npm 配置和浏览器缓存。原始运行证据保存在主仓的 Git 忽略目录，以下相对链接指向本机取证文件。[冻结提交与分工](../../test-results/a2-evidence/lead-frozen-main.json) · [保护项核验](../../test-results/a2-evidence/qa-main/8e32510a12dc/protected-proof.json)

## 单元、属性测试与像素

| 项目 | 实测 | 证据 |
|---|---|---|
| TypeScript | `npm run typecheck` 退出 0 | [日志](../../test-results/a2-evidence/qa-main/8e32510a12dc/typecheck.log) |
| 完整 Vitest | `npm test -- --reporter=verbose --silent=false`，48 个测试文件、413 项通过。包括价格配置、报告、7 路由及发布阈值 | [Vitest 完整输出](../../test-results/a2-evidence/qa-main/8e32510a12dc/unit.log) |
| 固定种子 | 种子 1243704626，逐个属性与参数表独立重算 76,071 例，0 丢弃、0 失败。旧 108 个属性名称全部存在 | [逐项配额和身份](../../test-results/a2-evidence/qa-main/8e32510a12dc/fuzz-count.json) |
| 固定样本 | `npm run generate:fixtures -- --check` 核验 41 个合成样本。老的四个外部模板及本地 CFF 字体读回固定 SHA-256 | [fixture 输出](../../test-results/a2-evidence/qa-main/8e32510a12dc/fixtures.log) · [五份输入摘要](../../test-results/m35-evidence/qa-main/pinned-inputs.json) |
| PDF 4× | `npm run verify:pixels`，102 个填充案例，303 个有墨迹控件，边界最小内缩 6 个四倍像素。控件裁切与允许范围外的修改均为 0 | [像素日志](../../test-results/a2-evidence/qa-main/8e32510a12dc/pixels.log) · [逐案例和覆盖项](../../test-results/a2-evidence/qa-main/8e32510a12dc/pixels-manifest-verification.json) |
| 计算层 | 独立扫描含 JS、TS 的 `src/core` 共 102 份文件，浏览器、Worker 或网络调用命中 0。旧基线命中 9 处，两份浏览器 Worker 适配器已移入 `src/web/worker` | [基线逐行命中](../../test-results/a2-evidence/lead-core-scan-baseline-all-code.json) · [主线扫描](../../test-results/a2-evidence/lead-core-scan-integrated-all-code.json) · [冻结版单测](../../tests/core/runtime-boundary.test.ts) |

四份旧模板的名称、SHA-256 和状态逐一相同。USPTO SB01、AO440、USCIS I-9 依约通过，IRS W-9 仍在 XFA 检查处停止。对照保留 `KEEP 00109`、前导零、贴章、旋转、HarfBuzz 附标等专项读回。M35 的 25 类量测中，24 类逐值相同。四张封面页的页脚打印了本轮模板摘要，已逐页核实文本及墨迹差异只出现在该统计范围。复核零值像素字段共 300 个测点。[量测清单](../../test-results/a2-evidence/qa-main/8e32510a12dc/pixels-manifest-verification.json) · [封面哈希与逐类对照](../../test-results/a2-evidence/qa-main/8e32510a12dc/pixel-comparison.json)

## 发行包、路由与启动字节

在每种配置实际构建发行包并运行 `npm run verify:release`，指定来源的三种配置都附带 `--strict-origin`。另从真实 HTML 模块入口、模块预载与脚本预载出发，解析产物 JS 的静态 import/export，以实际传输文件去重并逐份 gzip 计量。还向本机正式预览服务器读回文件并复核字节。新两页零运行时 JS。其余五页各自受严格小于 248,000/78,000 B 的门限约束。各配置实际产物的 PDF.js、pdf-lib、HarfBuzz 和 QR 编码实现指纹均出现在延迟文件中，初始 JS 的内容指纹命中 0。

恢复默认构建后，除逐项复核 21 份源样式外，还将基线发行包的 20 份 CSS 与当前产物按原始 SHA-256 对照，有 20 份逐字节一致。[基线 CSS 指纹](../../test-results/a2-evidence/lead-css-baseline.json) · [恢复包 CSS 指纹](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-restored-closure.json)

| 配置 | 正式构建的有效来源及挂载 | HTML 文件数 | 五个旧页单路由最大 raw / gzip B | 取证 |
|---|---|---:|---:|---|
| 默认根路径 | `https://arabiform.example/` | 7 | 246,933 / 76,930 | [页面](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-default-html.json) · [实际 JS](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-default-closure.json) · [发行校验](../../test-results/a2-evidence/qa-main/8e32510a12dc/verify-default.log) |
| 严格来源，根路径 | `https://release-check.invalid/` | 7 | 246,933 / 76,930 | [页面](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-strict-html.json) · [实际 JS](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-strict-closure.json) · [发行校验](../../test-results/a2-evidence/qa-main/8e32510a12dc/verify-strict.log) |
| GitHub Pages 子路径 | `https://otiapois.github.io/arabiform/` | 8 | 246,971 / 76,926 | [页面](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-pages-html.json) · [实际 JS](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-pages-closure.json) · [发行校验](../../test-results/a2-evidence/qa-main/8e32510a12dc/verify-pages.log) |
| SmartBio 子路径 | `https://www.smartbiocreator.top/tools/arabiform/` | 8 | 246,989 / 76,939 | [页面](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-nested-html.json) · [实际 JS](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-nested-closure.json) · [发行校验](../../test-results/a2-evidence/qa-main/8e32510a12dc/verify-nested.log) |
| 已恢复默认根路径 | `https://arabiform.example/` | 7 | 246,933 / 76,930 | [页面](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-restored-html.json) · [实际 JS](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-restored-closure.json) · [发行校验](../../test-results/a2-evidence/qa-main/8e32510a12dc/verify-restored.log) |

七条可索引路线为 `/`、`/arabic-pdf-form-filler` ↔ `/ar/pdf-mail-merge`、`/arabic-pdf-bidi-preflight` ↔ `/ar/arabic-pdf-bidi-preflight`、`/preserve-leading-zeros-pdf`、`/privacy-and-proof`。每页自引用 canonical、独立标题和描述、FAQPage 问答、SoftwareApplication 与站点语言逐项核对。两对页面的 `en`、`ar`、`x-default` 互指，最后一项指向该对的英文页。阿语 DOM 为 RTL，英语为 LTR。七个 canonical 与 sitemap 集合完全相等，挂载专用 404 的 HTTP 状态为 404、有 noindex 且未入 sitemap。实际 HTTP CSP 为 `connect-src 'none'`。挂载页面另有同约束的 HTML meta。许可证、第三方声明和两份 OFL 原始字节均与源文件相符。[真实 HTML 标签、FAQ、链接及 HTTP 产物](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-pages-html.json) · [重定向与挂载 404](../../test-results/a2-evidence/qa-main/8e32510a12dc/inspect-nested-closure.json)

## 系统 Edge 与一次操作演示

运行 `npm run test:e2e -- --workers=1 --retries=0`，1440x900 133 项、390x844 133 项。与 M35 原始通过报告和实施前列表按文件、原始 ID、标题、项目名与项目 ID 五项对齐。每项均只有一次通过记录，0 跳过、0 重试、0 flaky。收集 22,234 个本地请求、1520 个 Worker 事件，外站请求、WebSocket、控制台/页面/HTTP 错误及水平溢出均为 0。退出后 4187 已关闭。[完整运行](../../test-results/a2-evidence/qa-main/8e32510a12dc/edge-results.json) · [原始控制台](../../test-results/a2-evidence/qa-main/8e32510a12dc/edge.log) · [逐场景运行文件](../../test-results/a2-evidence/qa-main/8e32510a12dc/edge-runtime/) · [旧版 262 项原始报告](../../test-results/m35-evidence/qa-main/edge-results.json)

新增四项分别覆盖两种语言和两种视口。两种语言均从首页通过真实链接在两次点击内到达对应落地页。落地页第一个 Tab 到达演示入口，一次点击调用已有 M34 样本，出现 RED 诊断、可见安全区违规、真实 PDF Worker 及渲染画布。两个发布挂载各运行 4 个 EN/AR × 桌面/手机原生场景，全部请求留在配置前缀内。[旧新身份对照](../../test-results/a2-evidence/qa-main/8e32510a12dc/case-list-comparison.json) · [Pages 原生回执](../../test-results/a2-evidence/qa-main/8e32510a12dc/edge-pages-results.json) · [SmartBio 挂载原生回执](../../test-results/a2-evidence/qa-main/8e32510a12dc/edge-nested-results.json) · [演示的功能断言](../../tests/e2e/a2-bidi-landing.spec.ts)

另在全新上下文从原生文件输入开始。英文桌面用 Enter、阿语手机用触屏点击，分别在 PDF 和 CSV 输入上捕获 Edge 的 `filechooser` 事件并选择项目合成原件。两组均得到 4 行就绪、1 行须修正及可见的已渲染 PDF 画布，水平溢出和外站请求均为 0。[输入元素、文件摘要和实际运行记录](../../test-results/a2-evidence/qa-main/8e32510a12dc/native-first-input.json)

五个旧页的冷启动仍各加载一份 JS。两个新页的冷启动各只有 HTML 请求。主线另对英阿工作台在两个视口逐项比较 11 个首屏目标的边界与原有 Tab 顺序。Tab 数量按「基线 → A2」为 desktop/ 49 → 49、desktop/ar/pdf-mail-merge 48 → 49、mobile/ 49 → 49、mobile/ar/pdf-mail-merge 48 → 49。唯一调整的旧 E2E 文件 `tests/e2e/seo.spec.ts` 保留原始用例身份，将路由、标题、描述断言扩至七项，并检查新无样式文档的实际页面宽度。[原始首屏](../../test-results/a2-evidence/lead-cold-baseline.json) · [冻结版首屏及整组 Tab](../../test-results/a2-evidence/lead-cold-integrated.json) · [旧测试的完整差异](../../test-results/a2-evidence/qa-main/8e32510a12dc/protected-proof.json)

## 本机诊断摘要与商务交接

从真正的 `arabiform-cli --mode inspect-prepress` 分别取得清洁样本与压力样本清理前后 JSON/CSV。严格模式退出码依次为 0、2、2。根据两份 CSV 重新定位单元格，第 2、3 源行的 `Code`、`Details`、`Price` 共 6 处变化，3 处不变，1 处待人工复核（第 2 源行 `=Review`）。BiDi 诊断数由 16 降至 5，3 条打印诊断及完整页面几何逐项相同。原始 PDF/CSV 哈希一致，有效行哈希随改动变化。独立打开导出的严格 CSP HTML，离线 Edge 仅访问该本地文件，0 子资源、0 脚本、0 错误。报告记录文件处理本身可证的事实，未内置网络观测结论。[真实 CLI 清理前](../../test-results/a2-evidence/qa-main/8e32510a12dc/cli-before/preflight-audit.json) · [真实 CLI 清理后](../../test-results/a2-evidence/qa-main/8e32510a12dc/cli-after/preflight-audit.json) · [可打开的 HTML](../../test-results/a2-evidence/qa-main/8e32510a12dc/shareable-summary.html) · [可解析的 JSON](../../test-results/a2-evidence/qa-main/8e32510a12dc/shareable-summary.json) · [Edge 与商业默认值读回](../../test-results/a2-evidence/qa-main/8e32510a12dc/diagnostic-readback.json)

本版提供 `BidiPreflightLandingShell`、`MoreToolsMenuSlot`、`PricingComparisonSlot` 三个接入点。商务顺序为 One-Time Batch Pack、Free、可选 Pro、Custom Bilingual Arabic PDF Template Service。Batch Pack 与 Pro 的条款未配置。`proCheckoutUrl`、`customTemplateContactUrl`、`contactEmail` 均为 null。Pro 月均金额仅能由实收金额及账期计算。正式价格、购买动作、定制联系方式、视觉版式和发布均待后续授权。英、阿和简中 README 已同步，依赖及脚本与基线一致，工作流、public、现有 fixtures 与 `fixtures/.gitattributes`（Git 对象 `16687c743d52cd6832cb834023e0b8160b38bf1e`）保持一致。[保护项与源 CSS 清单](../../test-results/a2-evidence/qa-main/8e32510a12dc/protected-proof.json) · [交接合同](../subsystems/commercial-and-seo.md)

### 本次运行条件

首次 CLI 在受限 Windows 环境的 tsx 启动阶段返回 `uv_os_get_passwd ENOMEM`。保留首轮日志后，在获准的原生环境以相同提交、命令和 D 盘输入完成复跑。上述域名用于核对本地产物的绝对 URL。此次验收未发布站点、启用支付、发起 CI 或执行最终视觉验收。[受限环境日志](../../test-results/a2-evidence/qa-main/8e32510a12dc/sandbox-cli-clean.log) · [同提交原生命令与回执](../../test-results/a2-evidence/qa-main/8e32510a12dc/cli-clean.json)

## 主分支收口

验收报告提交 `9199fc6a483718da7fcb258715f7a724e8550727` 已快进主分支。默认 `/` 产物重新通过发布验证，四个临时工作树、分支与 D 盘临时目录均已清理。
收口再次核对 21 份原始样式的 SHA-256 和 Git 对象。样本属性文件仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。
默认构建的 20 份 CSS 产物字节也与基线逐份一致。

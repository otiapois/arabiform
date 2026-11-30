# ArabiForm v3.7.0 · A5-Infra 独立验收

冻结主线 `a3393c16ba7521df354c21159870b5b3634e8175` 通过本地工程验收。八币种的转换、四套表单的实际生成与批量填写均通过。系统 Edge 在六个串行分片中通过 274 项，保留原有全部 268 项。两次单进程长跑发生过移动端渲染进程崩溃。三种挂载中，入口 JS 单页最高 247,923 B 原始、77,122 B gzip。23 份源 CSS 与实施前逐字节一致。[独立汇总](../../test-results/a5-evidence/qa-main/a3393c16ba75/independent-recount.json)

## 金额与表单

从公共 CLI 入口实际启动 62 次。独立的 443 组输入里，362 组有效、81 组按类别拒绝。逐笔对照整数最小单位、两位和三位精度、大小单位、阴阳性、双数、3–10 复数、11–99 单数及整百、整千、整百万、十亿和上限。覆盖 ASCII、阿拉伯和波斯数字，CLI 分别核对保留及省略「فقط … لا غير」首尾用语的结果。负值、分组、指数格式、超精度、未知币种和越界均按预期拒绝。[输入与预期](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-native/witness-in.json) · [核心逐例读回](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-native/witness-out.json) · [62 次 CLI 与原始字段值](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-proof.json)

| 真实生成的 A4 PDF + UTF-8 BOM CSV | 名册与可编辑成品 |
|---|---|
| 收付款凭证 | 299.50 SAR 与 2.015 KWD 的阿语金额逐字写入。两条记录分别为收款和付款。 |
| 税务发票 | 241.24 SAR 的示例税额为 36.19、总额为 277.43。预填过期税额、总额和文字后，实际导出仍按有效小计重算。 |
| 报价单 | 1500.125 OMR 与 999999999999.99 AED 均能填写、预检和下载。 |
| 工作经历与薪资证明 | 从可编辑 PDF 的原始 `/V` 读回员工号 00123、00007 和居留证号 0001234567、0007654321。 |

四个模板各独立生成两次，PDF 和 CSV 的原始字节成对一致。八条合成记录全部就绪。用 PyMuPDF 沿控件和父字段读取实际 ZIP 成员中的 Unicode 值。页内有合成样本标识、英阿标签和本地嵌入字体。税务发票注明固定 15% 是样例，页内说明没有 ZATCA 第二阶段密码学签名。[四套 PDF、CSV、预检结果与成品](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-native/)

另以 Decimal 在币种最小位上执行四舍五入，七条边界记录全部与 PDF 原始税额和总额相符。SAR 0.10 得到税额 0.02、总额 0.12，BHD 0.010 得到 0.002、0.012，上界附近 USD 869565217390.44 得到 130434782608.57、999999999999.01。输入负数、超过小数位或使含税总额越界时，严格填充退出 2，输出目录没有成品。[独立合成税表](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-native/tax-ledger.csv) · [税率边界的原始字段](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-proof.json)

自制普通 PDF 只包含 `{{Tafqeet}}` 控件。名册没有同名表头时能从 Amount/Currency 自动填词。显式映射到空值或自定义文字时原样保留。再给表单加名为 Salary 的字段并将它绑定 Amount，开启 Salary 全遮后，解压文件中 Salary 只含两个星号，派生文字只含 28 个星号。[实际掩码输出](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-native/masked/arabiform-editable.zip) · [对照读回](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance-proof.json)

## 固定种子、渲染和源文件

| 检查 | 实测 |
|---|---|
| TypeScript、Vitest | typecheck 退出 0。完整 Vitest 共 49 个文件、466 项全部通过。[类型检查](../../test-results/a5-evidence/qa-main/a3393c16ba75/typecheck.log) · [完整单元测试](../../test-results/a5-evidence/qa-main/a3393c16ba75/unit.log) |
| 单独运行固定种子 fuzz | 种子 1243704626，78,671 例实际接受、0 丢弃、0 失败。按 AST 和实际参数重新计算仍为 78,671，108 个旧属性标题全部保留，共 111 个属性。[逐项计数与身份](../../test-results/a5-evidence/qa-main/a3393c16ba75/fuzz-count.json) · [实跑](../../test-results/a5-evidence/qa-main/a3393c16ba75/fuzz.log) |
| 固定样本 | 41 个既有合成样本按 `--check` 核验，另从主仓 D 盘的既存副本逐一核准四份公共模板和一份 CFF 字体的固定 SHA-256。[样本检查](../../test-results/a5-evidence/qa-main/a3393c16ba75/fixtures.log) · [五个既有固定摘要](../../test-results/m35-evidence/qa-main/pinned-inputs.json) |
| PDF 像素 | PyMuPDF 4× 实绘 110 个案例，旧 102 个标签全部保留，新增四套模板各 2 条，有墨迹控件共 381 个。控件边缘裁切 0 像素，允许区域外变动 0 像素。[完整逐项像素回执](../../test-results/a5-evidence/qa-main/a3393c16ba75/pixels-manifest-verification.json) · [像素命令](../../test-results/a5-evidence/qa-main/a3393c16ba75/pixels.log) |
| 计算层边界 | 逐份解析 105 个 JS/TS 源文件的 AST、运行时能力引用和模块依赖，CORE_SCAN = 0。正式单测也执行既有边界检查。[扫描文件表](../../test-results/a5-evidence/qa-main/a3393c16ba75/core-scan-proof.json) |

对每个新增样本同时核对原始填充值、可编辑文件、预览和打印。每张模板的两行预览与可编辑文件在 4× 对比时逐像素相同，打印输出对照也逐页相同。四份原公共模板的文件名、摘要及结论与旧记录一致。三份进入填充核验，IRS W-9 在 XFA 入口按预期停止。[含丰富文字和证件号码的逐行清单](../../test-results/a5-evidence/qa-main/a3393c16ba75/pixels-manifest.json)

| 新模板 | 实际填充行 | 有墨迹的控件数 | 裁切像素 / 区域外修改 |
|---|---:|---:|---:|
| `receipt-voucher` | 2 | 18 | 0 / 0 |
| `tax-invoice` | 2 | 22 | 0 / 0 |
| `quotation` | 2 | 18 | 0 / 0 |
| `hr-certificate` | 2 | 20 | 0 / 0 |

## 静态发行包与真实 Edge

在以下各挂载分别运行生产构建与发布包校验。子路径均用正式来源参数执行 `--strict-origin`。独立读取最终 HTML 中的脚本、模块预载及脚本预载，使用 es-module-lexer 跟随静态 import/export，按实际请求文件去重后逐份计算 raw/gzip，并通过本机预览核对文件字节。

| 本地模拟部署目标 | 可索引 HTML + 专用 404 | 单页最大 raw / gzip（B） |
|---|---:|---:|
| [默认 /](../../test-results/a5-evidence/qa-main/a3393c16ba75/inspect-default-closure.json) | 10 + 0 | 247,867 / 77,109 |
| [GitHub Pages /arabiform/](../../test-results/a5-evidence/qa-main/a3393c16ba75/inspect-pages-closure.json) | 10 + 1 | 247,905 / 77,116 |
| [SmartBio /tools/arabiform/](../../test-results/a5-evidence/qa-main/a3393c16ba75/inspect-nested-closure.json) | 10 + 1 | 247,923 / 77,122 |
| [恢复后的 /](../../test-results/a5-evidence/qa-main/a3393c16ba75/inspect-restored-closure.json) | 10 + 0 | 247,867 / 77,109 |

每个发行包的 10 个 canonical 与 sitemap 集合完全一致。逐页核对两种旧的 en/ar/x-default 互指关系、FAQPage 问答、SoftwareApplication、语言、文档方向及本地锚点。三个新阿语 RTL 地址均能从首页两次点击到达，两个子路径的未知页面实际返回 404、专用页面带 noindex。响应头限制 connect-src 为 none，子路径 HTML 同时嵌入对应 CSP。新增页面文字以任务书提供的关键词快照核对。[路由、跳数与结构化数据](../../test-results/a5-evidence/qa-main/a3393c16ba75/inspect-pages-html.json) · [阿语实际文案与链接](../../test-results/a5-evidence/qa-main/a3393c16ba75/seo-claims.json)

金额转换页只在首次输入时加载转换逻辑。收款凭证和发票入口打开相应的 PDF、CSV 合成样本并完成预检，再从工作台下载实际成品。转换页的输入保留在本页，所生成的样本使用示例金额。修改成品金额可在名册或工作台行内完成。四个样本按钮、发票行内编辑后重算、凭证和证件号码均由实际系统 Edge 下载验证。[新增浏览器场景](../../tests/e2e/a5-mena-starters.spec.ts)

恢复根路径后，系统 Microsoft Edge 124.0.2478.80 运行 `--workers=1 --retries=0`。1440×900 共 137 项，390×844 共 137 项。按旧场景的原始文件、ID、标题、项目名和项目 ID 核对，268 个身份全部保留，另有 6 个 A5 身份。每项仅一次通过，0 失败、跳过、重试、flaky 或水平溢出。逐份 runtime 复算 23,290 次本地请求、1,535 个 Worker 事件，外域请求、WebSocket、控制台、页面及 HTTP 错误均为 0。[完整实跑](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-shards-proof.json) · [逐场运行文件](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-runtime-index.json) · [用例身份](../../test-results/a5-evidence/qa-main/a3393c16ba75/case-list-comparison.json)

同一冻结提交的两次长进程运行出现 Target crashed。第一轮完整运行 273 项通过，M26 英文移动端第 206 项在获取句柄时崩溃，无法保存该场 runtime。该场独立运行三轮，每轮一次通过。第二轮第 206 项通过，第 208 项 M26 阿语移动端滚动控件时崩溃。正常中断时保留了 216 项通过和 1 项失败。第二轮 53 次系统资源采样中，可用物理内存最低 17.3 GiB。具体崩溃原因未确认。[第一轮完整结果](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-results.json) · [第二轮原始现场](../../test-results/a5-evidence/qa-main/a3393c16ba75/clean-edge-interruption.json) · [系统资源采样](../../test-results/a5-evidence/qa-main/a3393c16ba75/clean-edge-memory.jsonl)

在相同提交、产物及系统 Edge 上，单独重跑阿语移动场景和全部 8 个 M26 场景，全部通过。最终用 Playwright 原生分片 1/6 至 6/6，六个新进程顺序运行，每片均使用 --workers=1 --retries=0。按完整用例身份独立合并，274 项恰好各出现一次，每项均有对应 runtime。原断言和两种视口参数相同。M35 曾记录过其他长序列中的同类渲染进程错误。[英文专项三次中的一次](../../test-results/a5-evidence/qa-main/a3393c16ba75/isolated3-edge-isolated-results.json) · [阿语专项](../../test-results/a5-evidence/qa-main/a3393c16ba75/ar-standalone-edge-isolated-results.json) · [原 M26 全部场景](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-m26-all-results.json) · [六片的原始身份和结果](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-shards-proof.json) · [M35 原始记录](M35-verification.md)

Playwright 的合并 JSON 用每个相同来源和标题的首个项目 ID 表示 spec。按锁定版本的原生规则重算每个项目的测试 ID，并与分开的 desktop/mobile 列表逐一匹配。按原报告的合并方式重建后，旧基线的 268 个 file、ID、title、projectName、projectId 完整组合也全部相同。[独立桌面列表](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-list-desktop-results.json) · [独立手机列表](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-list-mobile-results.json) · [两种身份表示的对照](../../test-results/a5-evidence/qa-main/a3393c16ba75/case-list-comparison.json)

对两个子路径分别重新运行六个新增 A5 场景，桌面与手机各三项，两个挂载共十二项，全部请求均留在相应本机前缀内。另从新建 Edge 上下文测量十个地址、两个视口的 20 次无操作冷启动，PDF、HarfBuzz、QR 模块和 Worker 加载均为 0。[GitHub Pages 子路径](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-pages-results.json) · [SmartBio 子路径](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-nested-results.json) · [20 次冷启动取证](../../test-results/a5-evidence/qa-main/a3393c16ba75/cold-edge-proof.json)

## 基线与运行条件

对两版 Git blob 中的 JSX 属性逐个解析。原有 292 个静态 data-testid 的 299 次出现全部保留，新增一个 mena-starter-gallery。按模板选择生成的动态测试 ID 已通过实际按钮和下载回归。[带文件位置的 JSX 逐项对照](../../test-results/a5-evidence/qa-main/a3393c16ba75/static-selectors.json)

基线 `fb5d077032021fa21a7ece399aac495c36f20d97`。所有验收从干净的 main 运行，每个步骤前后均核对独立 a5/qa 和 main 指向相同冻结提交。23 份源 CSS 的路径、磁盘字节数、SHA-256 和 Git blob 与基线逐项相等，默认发行包的 20 份 CSS 成品也保留原始字节。fixtures/.gitattributes 的 Git 对象为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。package 与 lockfile 根版本均为 3.7.0，原依赖版本一致。仅为十路由清单扩充了原 SEO 测试的数量断言。[文件指纹与旧测试差异](../../test-results/a5-evidence/qa-main/a3393c16ba75/protected-proof.json)

第一份冻结实现 d830c4a 在英文和阿语的旧 M14 提取工具用例失败。空载时只有入口脚本，打开工具时额外请求 DeferredFillView 和 resources。保留首轮 53 个逐场回执后中断，其中 51 项通过、2 项失败。Web 修正让提取工具直接延迟加载，并调整下载工具的共享依赖。原有断言未改动，修正后的冻结主线重新执行每一道门。[首轮的两个实际请求序列](../../test-results/a5-evidence/qa-main/d830c4a168a5/edge-first-interruption.json) · [最终完整 Edge 结果](../../test-results/a5-evidence/qa-main/a3393c16ba75/edge-shards-proof.json)

使用系统 Node 24.22.1、Python 3.13、PyMuPDF 1.26.7，本地固定样本与已有依赖。所有临时文件、缓存和浏览器产物位于 D 盘。在首次冻结的受限环境中，tsx 初始化 Windows 用户信息时返回 ENOMEM，Playwright 首次枚举也被拒绝写入临时缓存。本机离线环境复跑成功，变换缓存改用独立 QA 目录。最终版本使用相同工具、样本和独立缓存完成验证，退出后 43881 端口已释放。[首次 tsx 日志](../../test-results/a5-evidence/qa-main/d830c4a168a5/finance.log) · [首次 Playwright 枚举](../../test-results/a5-evidence/qa-main/d830c4a168a5/sandbox-edge-list.log) · [最终原生金融执行](../../test-results/a5-evidence/qa-main/a3393c16ba75/finance.json)

本报告交付本地 A5-Infra 验收。视觉设计由 A5-UI 接续。正式发布、托管和最终产品验收由 A5-QA 决定。证据链接定位当前本机 Git 忽略的 test-results 目录。

## 主分支收口

独立验收提交 `07f2b6eb44b36ec38d23f443e62aa77265cd48b5` 已快进 `main`。结项提交只补充本记录，运行时和测试字节与冻结验收一致。
默认 `/` 构建已恢复。四个临时工作树、对应分支和团队专用 D 盘临时目录已清理。23 份源码 CSS 的字节数、SHA-256 和 Git blob 均与基线一致。fixture 属性仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。

A5-Infra 的语义组件、计算和实测入口可交给 Antigravity 制作 Stage A5-UI。

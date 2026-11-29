# M35 · ArabiForm v3.5.0 独立验收

冻结提交 `c715b688eb345da84add187c2b78c86f24ad535e` 通过本机离线验收。406 项单测全部通过，固定种子接受 76,071 例，丢弃和失败均为 0。原生 Edge 桌面和手机共通过 262 个场景，包括 M1–M34 的全部 256 个。命令行和浏览器均成功导出 PDF、CSV、XLSX、审计 JSON。复核了 17 组共 68 件导出物的最终字节、表格单元格和双语 PDF 四倍实绘。验收范围是本地构建，公开 GitHub Pages 的 HEAD 200 只证明该链接可访问。

## 冻结版本与运行环境

M34 对照提交 `37a57ca979a41e26192646aeb3b1061c5742ca25`。核心、界面、文档分别由三个工作树交付，独立 QA 在 `main` 与 `m35/qa` 指向同一冻结提交后执行。原生 Node、项目自带 npm、PyMuPDF 和 Microsoft Edge `124.0.2478.80` 均来自已有安装。临时目录、npm 与 Node 缓存、运行产物均位于 D 盘，使用端口 4187。全量单测、单独 fuzz、像素、各次 Edge 均依次执行。[冻结记录](../../test-results/m35-evidence/lead-frozen-main.json) · [运行汇总](../../test-results/m35-evidence/qa-main/formal-summary.json)

首次沙箱运行在旧 M25 的 CLI 启动时遇到 `uv_os_get_passwd ENOMEM`。以 `node --import tsx` 独立复现后中止该次运行，在相同提交、同一组 D 盘输入下完成全量本机验证。[沙箱原始错误](../../test-results/m35-evidence/qa-main/sandbox-tsx-startup/tsx-sandbox-probe.log) · [完整单测日志](../../test-results/m35-evidence/qa-main/unit.log)

## 实际命令与旧版对照

| 命令 | 本次结果 | 对照 |
| --- | --- | --- |
| `npm run typecheck` | 退出 0 | [原始日志](../../test-results/m35-evidence/qa-main/typecheck.log) |
| `npm run generate:fixtures -- --check` | 41 份固定样本一致 | [原始日志](../../test-results/m35-evidence/qa-main/fixtures.log) |
| `npm test` | 45 个文件、406 项通过 | M34 为 44 个文件、400 项。[原始日志](../../test-results/m35-evidence/qa-main/unit.log) |
| `npm run test:fuzz -- --reporter=verbose --silent=false` | 108 项属性测试，76,071 例通过 | 逐项保留原 105 项及 73,471 例，同一种子 `1243704626` 新增 2,600 例。[属性配额与超时](../../test-results/m35-evidence/qa-main/fuzz-source-counts.json) · [日志](../../test-results/m35-evidence/qa-main/fuzz.log) |
| `npm run verify:pixels` | 102 份旧填充 PDF、303 个带墨迹控件，0 裁切、0 映射框外改动。另测 M35 双语索引 | [像素原始数据](../../test-results/m35-evidence/qa-main/pixels-manifest-verification.json) |
| `npm run test:e2e -- --workers=1 --retries=0` | 262 项在最终完整运行中各通过一次，0 跳过、0 重试 | 对比 M34 已通过记录和本轮基线两个来源，全部 256 个原场景的文件、题名、项目和 ID 一致。[场景身份差异](../../test-results/m35-evidence/qa-main/e2e-list-parity.json) · [Edge 全量结果](../../test-results/m35-evidence/qa-main/edge-results.json) |

旧 fuzz 日志有 105 个运行时场景。源码有 99 个固定名称，另由四种模板和两种印章形状展开 6 个。逐项对比新旧日志及配额，旧代码唯一被替换的行是总量断言的旧阈值。三个新增属性分别运行 1,300、700 和 600 例，单项超时均为 180,000 ms。

原有像素集使用四份本地公共表单（USPTO SB01、美国法院 AO440、USCIS I-9、IRS W-9）和 `SourceSerif4-Regular.otf`，先与五个既有 SHA-256 逐个比对。M35 额外渲染 12 批双页索引，逐行重读 12 个完整模板哈希。四倍图中，批号、名称、记录数、英阿状态和哈希区均有实际墨迹。预期绘制区域外深色像素为 0。最小行边距为 30 像素，可见 6 个 HarfBuzz 附标字形。[五份输入哈希](../../test-results/m35-evidence/qa-main/pinned-inputs.json) · [四倍实绘](../../test-results/m35-evidence/qa-main/pixels.log)

M9 两种语言的收据封面和 M10 的两页子集封面在两次运行中打印了各自现场生成的模板指纹。四页的页脚指纹和相应墨点数随之变化，均与当次像素清单的期望值一致。原表单与无封面对照页逐像素一致，其余旧版四倍报告项目的数值相同。[逐项对照及四个页脚](../../test-results/m35-evidence/qa-main/older-pixel-parity.json)

## CLI、原始收据和最终文件

命令为 `node --import tsx scripts/arabiform-cli.ts --mode merge-ledgers --manifest <a.json> --manifest <b.json> [--manifest <c.json> …] --out-dir <目录>`，按场景启用 `--strict-collisions` 和 `--require-single-template`。成功场景均有 PDF、CSV、XLSX、JSON 四件。退出 2 的场景重新枚举目录，主档文件数均为 0。[每次完整 argv、退出码与导出清单](../../test-results/m35-evidence/qa-main/cli-native/receipt.json)

| 输入或策略 | 退出码 | 主档文件 | 逻辑记录 |
| --- | ---: | ---: | ---: |
| 三批真实填充收据，两项严格策略 | 0 | 4 | 7 |
| 两批真实 v2 收据 | 0 | 4 | 5 |
| 跨批重名，严格碰撞 | 2 | 0 | — |
| 模板不同，严格单模板 | 2 | 0 | — |
| 同一组模板差异，默认策略 | 0 | 4 | 7 |
| JSON 截断 | 2 | 0 | — |
| v2 选择行与清单数矛盾 | 2 | 0 | — |
| 不同文件名、完全相同的收据字节 | 2 | 0 | — |
| 同一 PDF SHA-256 却报告不同长度 | 2 | 0 | — |
| v1 只有合并 PDF 和两个已知源行 | 0 | 4 | 4 |
| 12 批合成收据，包含脱敏、模板差异与重复序号 | 0 | 4 | 12 |
| 13 批超上限 | 2 | 0 | — |

三个批次使用同一张合成访客证模板，分别用 CLI 填入合成阿语名单。重新打开三个可编辑 ZIP 和三个压平 ZIP，逐份比对成员的字节数和 SHA-256，另与清单核对三个合并 PDF 的 SHA-256。合并输入包括两份 CLI 原生 v2 收据，以及一份按原生 ZIP 成员信息转为 v1 格式的收据。各批分别有 2、2、3 条记录，共 7 行。v2 保留源行号。原始 v1 两行只标收据内位置。另一个 v1 只有合并件和源行 7、12，逐行 PDF 指纹栏为空。严格碰撞记录了两批的确切名称和位置。[三个原始填充批次](../../test-results/m35-evidence/lead-native-inputs/inputs.json) · [三批合并审计](../../test-results/m35-evidence/qa-main/cli-native/three-native/master-custody-audit.json) · [仅合并件的 v1](../../test-results/m35-evidence/qa-main/cli-native/combined-only/master-custody-audit.json)

下表列出三批真实合并后的文件。JSON 的 SHA-256 由 QA 单独计算，JSON 收据自身记录另外三件导出的精确 SHA-256，以及每份输入的字节数和 SHA-256。

| 最终文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| [master-custody-index.pdf](../../test-results/m35-evidence/qa-main/cli-native/three-native/master-custody-index.pdf) | 334,495 | `f52f0437dfe3aa7cbae9d414665a5dc577d33c2e5681900e7f4111c1b31f7441` |
| [master-custody-register.csv](../../test-results/m35-evidence/qa-main/cli-native/three-native/master-custody-register.csv) | 2,521 | `bc6a882f87e76638a040440af8e4cfd364dab1fef6a20042dc985a87950ff929` |
| [master-custody-register.xlsx](../../test-results/m35-evidence/qa-main/cli-native/three-native/master-custody-register.xlsx) | 3,118 | `28aa4939cbfcf2ec61dbcac9b5ba829cd99854f8677dae89ec19f7fd34433a57` |
| [master-custody-audit.json](../../test-results/m35-evidence/qa-main/cli-native/three-native/master-custody-audit.json) | 5,809 | `6ff62f2767c416d1723a0de7c9741939959cfc10e9490500212b2de7b4a088cb` |

12 批输入同时保留 `00123` 和 `٠٠١٢٣`，并提示二者的序号碰撞。CSV 有 UTF-8 BOM，形似公式的批名在 CSV 中以单引号保护。XLSX 的原批名和前导零均为字符串，单元格全部为 `inlineStr`，公式节点数为 0。遇到内嵌字体缺字的名称，PDF 提示从审计 JSON 读取原名。该 JSON 逐字保留原始名称。所有导出的索引均为未签名记录。若有人一致地修改收据内容，只凭该收据无法验证签发方或还原原始文件。[12 批合成审计](../../test-results/m35-evidence/qa-main/cli-native/twelve-synthetic/master-custody-audit.json) · [逐个下载件读回与实绘](../../test-results/m35-evidence/qa-main/master-readback.json)

## 实机工作台与可访问性

Edge 桌面 1440 × 900 和手机 390 × 844 各完成 131 个场景，两种视口都实测了英语与阿语。默认挂载下，三批演示从操作到看到结果耗时 46–286 ms。已检查的三批六行显示绿色，重复、模板差异和混合脱敏显示红色。开启对应严格策略会封锁下载。四个语言与视口组合各下载四件主档，逐份复核 SHA-256、表格源码及 PDF 实绘。阿语文件扩展名及括号从左到右排列。正文最低对比度 5.65∶1，控件 3.21∶1，焦点环 5.88∶1。[实机测量](../../test-results/m35-evidence/qa-main/formal-summary.json)

默认全量录得 20,717 次本站请求，站外请求、控制台及页面错误、WebSocket 均为 0。手机文档及正文实测均未超出 390 px。英阿空载入口各有一个入口 JS，PDF、二维码、字体嵌入、HarfBuzz、总账处理 JS 和 Worker 均为 0。阿语 CSS 加载两款本地显示字体。两种视口的首屏六个目标、11 个控件均完整可见，Tab 序列与 M34 逐项相同（英语 49、阿语 48）。[冻结版空载资源、坐标和 Tab 全序列](../../test-results/m35-evidence/lead-cold-integrated.json)

首轮全量 Edge 在旧 M32 英语桌面的输入操作处报告 `locator.fill: Target crashed`，该页此前已经下载 ZIP 和收据。第 92 个场景失败，保留现场时共已结束 123 个（122 通过、1 崩溃）。测试端口关闭后，在同一提交和默认产物上单独重跑该场景，再重新运行全部场景。根因未能从浏览器回执确定。[首次中止记录](../../test-results/m35-evidence/qa-main/first-edge-renderer/interrupted-run.json) · [首轮浏览器错误](../../test-results/m35-evidence/qa-main/first-edge-renderer/runtime/m32-archive-paths-M32-en-l-71301--archives-custody-and-audit-desktop/error-context.md) · [单独复跑](../../test-results/m35-evidence/qa-main/edge-legacy-isolated-results.json)

最初两个阿语场景把 CSS 字体误计到处理引擎。另一轮扩展名坐标测试把多段文本的总长用于第一个短节点，触发 DOM Range 错误。最终版将整个扩展名放在一个 LTR 文本节点，逐字符测量通过。[CSS 资源误判](../../test-results/m35-evidence/worker-web/edge-first.log) · [Range 测量记录](../../test-results/m35-evidence/worker-web/edge-final-default.log) · [最终场景与实际下载](../../test-results/m35-evidence/qa-main/edge-results.json)

实拍采用生产界面原始尺寸。两张桌面图同时显示三批记录、四张提示卡和四个下载按钮。该字体下，桌面哈希栏的第 64 个字符独占下一行，完整指纹仍可读。阿语手机图将批次改为纵向卡片，三个完整指纹均能在面板内换行，继续下滚可见其余提示和下载按钮。

- [desktop-m35-ledger-ar.png](screenshots/m35/desktop-m35-ledger-ar.png) · 1440 × 900 · SHA-256 `617d851d0fb9f72b923b0e0e6b3114cc0787c91698c05ab5fd3f4d21b4a060d6`
- [desktop-m35-ledger-en.png](screenshots/m35/desktop-m35-ledger-en.png) · 1440 × 900 · SHA-256 `29c45b51e7642aa262b250b0dab10948c1a9d951d05d7d52509c59f56781b95f`
- [mobile-m35-ledger.png](screenshots/m35/mobile-m35-ledger.png) · 390 × 844 · SHA-256 `7f8bf23ba3ab564468444ccc4c397abe4057a2ffae66dbd9e0ca40cfc1fc86c7`

## 三个挂载位置与发布资料

每种模式均运行 `npm run build` 及 `npm run verify:release`。默认占位来源的产物在严格检查下按预期退出 1。指定 HTTPS 来源的构建另运行 `npm run verify:release -- --strict-origin <来源>`。每次读取实物 HTML、sitemap、robots、CSP 和入口字节，使用本地 HTTP 读取五个规范路由及引用资源，并核对阿语别名跳转、回退页与缺失脚本。

| 构建模式 | 路径 | 最大入口原始 / gzip 字节 | 规范路由 |
| --- | --- | ---: | ---: |
| 根默认 | `/` | 257,468 / 80,024 | 5 |
| 根严格来源 `https://release-check.invalid` | `/` | 257,468 / 80,024 | 5 |
| GitHub Pages | `/arabiform/` | 257,506 / 80,026 | 5 |
| 独立域名子目录 | `/tools/arabiform/` | 257,524 / 80,033 | 5 |
| 还原默认根目录 | `/` | 257,468 / 80,024 | 5 |

两个挂载分别使用 `VITE_BASE=/arabiform/ SITE_URL=https://otiapois.github.io` 和 `VITE_BASE=/tools/arabiform/ SITE_URL=https://www.smartbiocreator.top`。两个挂载各通过 16/16 个 M31 引导和 M35 总账双视口场景，实际 Worker 成功启动，所有请求均在对应子路径。缺失页面返回 404 并提供两个有效回退入口。随后重建 `/`，入口 SHA-256 与最初默认构建一致。最终 4187 已关闭。[GitHub Pages 严格构建](../../test-results/m35-evidence/qa-main/verify-pages-snapshot.json) · [子目录 HTTP 回执](../../test-results/m35-evidence/qa-main/verify-nested-routes.json) · [还原后入口](../../test-results/m35-evidence/qa-main/verify-restored-snapshot.json)

版本文件和英、阿、中三语手册均指向本地 v3.5.0，三处语言切换链接可解析。已发布入口的匿名 HEAD 返回 200，未在公开站点验收 M35。核对第三方声明、许可证、CI、字体、固定样本及任务原件。`fixtures/.gitattributes` Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，M35 任务原件为 `af24ab02f3831658d92085251137cfd119ddbe7f`。本轮未推送或部署。[公开入口回执](../../test-results/m35-evidence/public-pages-head.json) · [受保护项目及门禁汇总](../../test-results/m35-evidence/qa-main/formal-summary.json)

## 主分支最终核对

验收报告和三张实机截图已合入 main。合入后重新核对默认构建，五条路由均通过发布检查，最大入口为 257468 B 原始、80024 B gzip。[合入后的默认发布检查](../../test-results/m35-evidence/lead-final-default-release.json)

四个 D 盘临时工作树和对应的已合并分支均已移除。4187 和 4193 的预览已退出，main 工作区干净。夹具属性和任务原文的 Git 对象与起始提交一致。[工作树清理记录](../../test-results/m35-evidence/lead-worktree-cleanup.json)

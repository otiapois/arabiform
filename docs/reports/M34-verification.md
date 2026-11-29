# M34 · ArabiForm v3.4.0 独立验收

最终冻结提交 `2f9fce223335d4bb79182435fda6652adab4e9c3` 通过本地独立验收。400 项单测通过，固定种子接受 73,471 例，0 丢弃、0 失败。102 份填充 PDF 的四倍实绘均为 0 裁切、0 映射框外变化。原生 Edge 256/256 通过，M1–M33 的 250 个测试 ID 全数保留。[原始证据复算](../../test-results/m34-evidence/qa-main/formal-summary.json)

打开 Fill 工作台的 **Check Before Export**，选择 **Load Mixed Arabic-English Stress Sample**。两行示例触发全部十类文本检查。一次安全修复改动 6 格，文本警示从 14 条降到 3 条。括号、列内数字写法和模板的印刷位置仍交给使用者判断。用户可下载 JSON、CSV 或继续按原有填表预检导出就绪行。

## 版本与回归

以 v3.3.0 提交 `d4359fbbe2d2c17b6379027dc163bc7e4551127f` 为基线，在同一干净的 v3.4.0 主线运行门禁。使用本机 Node.js 24.22.1、PyMuPDF 1.26.7、Microsoft Edge 124.0.2478.80 和已有的 D 盘项目依赖。临时文件、浏览器配置、缓存及新增证据均指向 D 盘。五份既有公开模板及 CFF 字体逐文件核对原 SHA-256。41 个生成夹具逐字节复现，包括原有 37 个和本轮新增 4 个。CI、Pages 工作流、第三方声明、旧夹具资产和字体保持原始 Git 对象。样本属性的对象为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，M34 任务书为 `f67b60b91e0c39c5b399de193adf36a83edd82b1`。[冻结范围](../../test-results/m34-evidence/lead-frozen-main.json) · [五份输入](../../test-results/m34-evidence/qa-main/pinned-inputs.json) · [夹具回执](../../test-results/m34-evidence/qa-main/fixtures.log)

首次冻结 `2f9afeb` 通过 399/400 项。既有 240 例混排下拉框属性中的带附标姓名触发了全字体回退，旧断言却要求所有自定义字体输出都比原字体小。第二次冻结 `babd535` 的新对照词未通过 TypeScript 字面量类型检查。最终修订只改 `tests/core/fuzz.test.ts`，保留原属性名、生成器、种子和 240 次执行，带附标回退验证原字体字节，无附标对照继续要求真实子集更小。独立 CLI 与印章、字形、四倍墨迹结果在首冻和终冻间一致。[首次原始反例](../../test-results/m34-evidence/qa-main/first-frozen-2f9afeb/unit.log) · [第二次类型错误](../../test-results/m34-evidence/qa-main/second-frozen-babd535/typecheck.log) · [首末实物对照](../../test-results/m34-evidence/qa-main/cli-first-final-parity.json)

最终类型检查及 44 个测试文件全部通过。独立运行 105 个 fuzz 属性，种子 `1243704626`，全数保留旧 102 个属性和 70,946 次执行。新属性分别覆盖旋转和物理单位 1,300 例、十类双向文本与清理 1,100 例、真实 HarfBuzz 附标及回退 125 例，超时设置均为 180,000 ms。首次沙箱运行中的 tsx 在读取 Windows 用户信息时返回 `uv_os_get_passwd ENOMEM`，正式结果取自同一提交、相同 D 盘输入的原生进程。[全套单测](../../test-results/m34-evidence/qa-main/unit.log) · [独立 fuzz](../../test-results/m34-evidence/qa-main/fuzz.log) · [沙箱启动原错](../../test-results/m34-evidence/qa-main/sandbox-tsx-startup/cli-native.log)

## 命令行、清理和源数据

真实 Node 子进程共调用 14 次。严格检查干净样本退出 0。印刷越界和文本警示分别验证了红灯、只有黄灯时退出 2，两种情况都保留 JSON 和带 BOM 的 CSV。以只含黄色括号提示的同一输入运行普通模式，退出 0。加密、签名、XFA 三份 PDF 均退出 2，只生成诊断报告。逐次比较输入 SHA-256，所有原件均保持原样。[参数、退出码及生成文件](../../test-results/m34-evidence/qa-main/cli-native/invocations.json)

检查覆盖方向控制符、电话及 IBAN、金额和小数、带符号百分比、日期、SKU、网址和邮箱、括号和引号、同列混合数字、阿语附标。报告中的零起算行 0、1 分别对应源 CSV 第 2、3 行，字段和三语说明逐项对应。清理前后的原始模板与名单哈希一致。独立使用行位置和排序后的列值重算，有效行指纹从 `52fd7a1d…` 变为 `6a34e02d…`。11 组隔离标记内的号码、金额、符号和编码均与原文逐字符一致，包括 `-12.5%`、`299.50`、`SKU-00419` 和 `XG-120`。JSON 原样保留字段名 `=Review`，CSV 以单引号保护该字段。再用清理后的 CSV 作为输入，第二份清理文件与第一份逐字节相同，SHA-256 均为 `4509a3325e503f076df5adc74659a85fa447ad9d88abe601c36d8affb8c12098`。[原始报告](../../test-results/m34-evidence/qa-main/cli-native/stress-red/preflight-audit.json) · [独立逐格及哈希复核](../../test-results/m34-evidence/qa-main/cli-native/receipt.json)

## 印刷坐标和实际填充

四页独立样本保留非零原点，覆盖旋转 0°、90°、180°、270° 和 `UserUnit` 1、2、3、4。直接读取 PDF 对象中的四种页面框和八个控件矩形，再与 PyMuPDF 及审计的 PDF 坐标、pt、mm 对照。9.525 mm 边距恰好等于 27 pt，四个临界控件的四边缺口全为 0。相邻的 26.875 pt 控件分别在显示坐标的左、上、右、下边报告约 0.04409722 mm 缺口。第三页一个原始坐标是 33.66666666666667，PyMuPDF 的对象文本格式化显示为 33.666669；精确值来自原 PDF 的数字字节。[几何基准](../../test-results/m34-evidence/lead-geometry/oracle-geometry.json) · [冻结版审计](../../test-results/m34-evidence/qa-main/cli-native/geometry/preflight-audit.json)

另一组四页分别实际绘制左下印章及右上二维码。审计框换算到旋转后的页面，与 126 × 44 pt 印章、42 × 42 pt 二维码的位置一致。与未盖章页面在 2× 对照，每页两处分别改变 3,520 和 2,555 像素，两个审计框外新增变化为 0。另用真实字体流验证四类资源，包含 33,128 字节的子集、158,580 字节的完整字体、标准 Helvetica 和缺少嵌入程序的自定义字体。[印章及二维码实物](../../test-results/m34-evidence/qa-main/cli-native/actual-stamps.pdf) · [字体清单](../../test-results/m34-evidence/qa-main/cli-native/actual-font-inventory/preflight-audit.json)

自定义 Noto Naskh Arabic 的 2,750 字节候选子集无法重排例句。实际填充回退后的字体程序与原文件逐字节相同，SHA-256 为 `c34fdbd98af4dbc45ca192a23d2eeb77032add83086f5fe32957d23b3f36b221`。HarfBuzz 排出 19 个字形，空格不着墨。独立从控件外观流读回其余 18 个字形 ID，逐词核对每个字形和附标的位置，同时从 `/V` 与 `/ActualText` 读回原姓名。默认字体也经过真实 CLI Fill。逐一去掉八处附标，各改变 67–3,150 个 4× 像素，变化均留在姓名框内。[原字体及子集的重排记录](../../test-results/m34-evidence/lead-fontkit-harfbuzz-baseline.json) · [实际自定义字体 PDF](../../test-results/m34-evidence/qa-main/cli-native/delivered-custom.pdf) · [两条字体路径与精确结果](../../test-results/m34-evidence/qa-main/cli-native/receipt.json)

PyMuPDF 4× 对 99 份旧填充和 3 份新增填充逐项核对，303 个有墨迹控件的边界均无裁切，映射控件外新增变化为 0。带附标和去附标页的姓名框相差 14,247 个像素，旋转页保持一致。清理后的混排控件保留 `299.50`、`SKU-00419`、`XG-120` 的文字和从左到右的字形位置。对实际浏览器 ZIP 还读回每个字段的 `/V` 与 `/ActualText`，前者保留清理后的隔离符，后者给出可复制的逻辑文字。[像素清单与逐项结果](../../test-results/m34-evidence/qa-main/pixels-manifest-verification.json) · [实际浏览器下载复算](../../test-results/m34-evidence/qa-main/formal-summary.json)

## 五条静态路由及挂载

| 构建与严格来源 | 最大入口原始字节 | gzip 字节 | 浏览器或静态回执 |
|---|---:|---:|---|
| 默认 `/` | 257,468 | 80,015 | [五条静态页](../../test-results/m34-evidence/qa-main/verify-default-snapshot.json) |
| `/`，`https://arabiform-qa.test` | 257,468 | 80,015 | [严格来源](../../test-results/m34-evidence/qa-main/verify-strict-snapshot.json) |
| `/arabiform/`，`https://otiapois.github.io` | 257,506 | 80,030 | [16 场实际挂载](../../test-results/m34-evidence/qa-main/edge-pages-results.json) |
| `/tools/arabiform/`，`https://www.smartbiocreator.top` | 257,524 | 80,039 | [16 场实际挂载](../../test-results/m34-evidence/qa-main/edge-nested-results.json) |
| 恢复默认 `/` | 257,468 | 80,015 | [恢复后的五条路由](../../test-results/m34-evidence/qa-main/verify-restored-snapshot.json) |

所有构建均符合既有严格门限，原始字节 <258,000、gzip <80,500。逐页核对五条可索引路由、canonical、robots、sitemap 和生产 CSP 的 `connect-src 'none'`。默认占位域提交给严格来源检查时按预期退出 1。两套子目录包分别记录 1,588 和 1,596 次请求，均位于各自的本地挂载路径。最后一个挂载测试退出后 0.597 秒启动根目录构建，五个入口与首次默认包逐字节一致。公开 Pages 地址于 2026-11-29 14:53:06 UTC 返回 HTTP 200，只核实了链接可达性。功能和视觉结果均来自上述本地冻结版本。[严格来源负例](../../test-results/m34-evidence/qa-main/verify-strict-negative.log) · [默认包恢复时间](../../test-results/m34-evidence/qa-main/build-restored.json) · [无凭据 HEAD 回执](../../test-results/m34-evidence/qa-main/public-pages-head.json)

## 最终 Edge 与截图

恢复根目录后，Microsoft Edge 按单 worker、0 次重试运行，桌面 1440 × 900 和手机 390 × 844 各通过 128 场。旧 250 个 ID 全部通过，新增的 6 场覆盖英阿语双向工作台、示例、清理、可下载审计及来源变化时的过期结果。逐场记录共 20,229 次同源请求，外部 HTTP、HTTP 错误、页面及控制台错误、WebSocket、水平溢出均为 0。结束后端口 4187 已关闭。[完整 Edge 结果](../../test-results/m34-evidence/qa-main/edge-results.json) · [测试身份对照](../../test-results/m34-evidence/qa-main/e2e-list-parity.json) · [网络与布局收据](../../test-results/m34-evidence/qa-main/runtime/)

五条路由空载时各只请求一个入口 JS。英阿语工作台在两个视口中都保留原有 11 个首屏目标，原本英语 48 个、阿语 47 个 Tab 停靠点的相对顺序保留，新清单分别为 49 和 48 个。空载未请求 PDF、QR、字体处理 JS 或 WASM，也未创建 Worker。打开空抽屉先载入界面外壳，点击示例再加载检查和绘制模块。三种挂载共 12 场示例，从按钮点击到红色诊断及已渲染页面用时 779–931 ms。Esc 关闭后焦点返回体检按钮。根目录四场抽屉实测文字最低 5.91∶1、控件边界 3.53∶1、焦点 6.11∶1，达到相应 AA 对比度门限。[冷启动与 Tab 逐项记录](../../test-results/m34-evidence/lead-cold-integrated.json) · [抽屉、下载与对比度复核](../../test-results/m34-evidence/qa-main/formal-summary.json)

三张图均从最终根目录实测取出并打开核对。桌面上，英语预览在左、阿语预览在右，均显示第 2 页、蓝橙绿三条虚线和 5 mm 设置。两条 Code 提示分别列出左边缺口 3.94 mm 和 4.29 mm。阿语手机图保留完整预览、5 mm 输入及底部 JSON/CSV 按钮，详细提示可在抽屉中向下滚动查看。交付文件与实测 PNG 的 SHA-256 一致。[英文桌面](screenshots/m34/desktop-m34-prepress-en.png) · [阿语桌面](screenshots/m34/desktop-m34-prepress-ar.png) · [阿语手机](screenshots/m34/mobile-m34-prepress.png) · [尺寸与哈希](../../test-results/m34-evidence/qa-main/formal-summary.json)

本次把已经在三个里程碑出现的字体实物检验、控件实际边界对比度写回代码标准。模块名与构建指纹混淆的两次取样问题保留在原复盘条目。[复盘](../../LESSONS.md) · [代码标准](../code-standards.md)

## 主分支收尾

合入独立验收报告和三张实机截图后，默认根路径的发布校验再次通过。五条路由均通过，最大入口为 257,468 原始字节和 80,015 gzip 字节。两种子路径检查后恢复的产物与独立验收一致。最终产品和测试对应冻结提交 `2f9fce2`。[默认包复验](../../test-results/m34-evidence/lead-final-default-release.json) · [验收原始结果复算](../../test-results/m34-evidence/lead-frozen-recount.json)

四个已合入的临时工作树、分支和 D 盘专用目录均已移除，原依赖目录通过回查。Git 仅登记主工作树，预览端口已关闭。M34 任务书和夹具通配规则的 Git 对象仍与基线一致。[工作树清理回执](../../test-results/m34-evidence/lead-worktree-cleanup.json)

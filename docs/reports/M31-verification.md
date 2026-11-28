# M31 · ArabiForm v3.1.0 独立验收

ArabiForm v3.1.0 本地验收通过。默认包 238 个 Edge 场景全部通过。两种语言、两种视口从点击合成示例到下载首份 ZIP 实测 2.89–3.65 秒。压缩包里有 4 份就绪 PDF，修正标红行后，引导进入第 3 步，重新下载得到 5 份。两个子路径均通过本机部署演练，公开 Pages 地址本次实测返回 HTTP 404。[验收复算](../../test-results/m31-evidence/qa-main/formal-summary.json) · [公开地址回执](../../test-results/m31-evidence/public-pages-head.json)

## 首屏与首次填表

| 默认入口与视口 | 示例到已渲染 PDF | 示例到首份 ZIP | 回到顶部可见的已填 PDF 画布（宽 × 高，CSS 像素） |
| --- | ---: | ---: | ---: |
| 英文桌面 1440 × 900 | 2.604 秒 | 2.885 秒 | 470 × 192.7 |
| 阿语桌面 1440 × 900 | 3.360 秒 | 3.648 秒 | 470 × 180.2 |
| 英文手机 390 × 844 | 2.623 秒 | 2.892 秒 | 332 × 60.4 |
| 阿语手机 390 × 844 | 2.788 秒 | 3.064 秒 | 332 × 98.4 |

四组测试均在 `scrollY = 0` 测量空白工作台，随后按同一份演示名单检查步骤 `1 → 2 → 3`。桌面六个目标横向排开，手机上是两行、每行三个。已逐张打开截图，合成示例、PDF 和名单两个选文件控件、第一步提示都能在首屏读到，阿语按从右往左的顺序排列。加载数据后的可见范围取已渲染画布与预览容器、浏览器视口的交集。计时从自动点击到实际下载，仅代表本机操作链路。[英文桌面](screenshots/m31/desktop-m31-home-en.png) · [阿语桌面](screenshots/m31/desktop-m31-home-ar.png) · [阿语手机](screenshots/m31/mobile-m31-home-ar.png)

两种语言都用键盘打开六个目标，逐个核对实际工具面板。最后一个目标还可从数据提取切换到核验交接清单。合并初始、就绪两种状态的测量，文字最低对比度为 5.57∶1，控件边界为 3.21∶1，焦点环为 5.88∶1。下载的入门 CSV 前三字节为 `EF BB BF`，名单保留带附标的 `مُحَمَّد سَالِم`、`لَيْلَى حَسَن` 以及 `00123`、`00007`。[浏览器断言](../../tests/e2e/m31-guided.spec.ts) · [原始记录](../../test-results/m31-evidence/qa-main/runtime/)

## 验收范围

生产代码冻结于 `15519017457ddc8e211fad986a8c13e4b26eecd9`，起点为 M30 的 `b3dba30ae69bd34dd4c597d8b73d1760df457c41`。独立验收使用合并后的主工作树、现有本机 Node.js 24.22.1 和 Microsoft Edge，临时文件、输入和运行记录均位于 D 盘。[任务书](../tasks/M31-zero-friction-ux-slimdown-and-pages.md) · [冻结版运行回执](../../test-results/m31-evidence/qa-main/)

类型检查通过。Vitest 4.1.12 在 41 个文件中运行 378 项单测，全部通过，耗时 642.41 秒。单独运行种子 `1243704626` 的 fuzz 测试，共 99 项属性、65,796 例，零丢弃、零失败，耗时 537.48 秒。原有 96 项属性逐名保留。新增 1,250 例覆盖引导步骤与下载条件，625 例将带阿语附标和前导零的 CSV 交给真实解析器，另有 625 例验证子路径解析。37 份合成夹具逐字节复现。[类型检查](../../test-results/m31-evidence/qa-main/typecheck.json) · [单测](../../test-results/m31-evidence/qa-main/unit.log) · [逐属性日志](../../test-results/m31-evidence/qa-main/fuzz.log) · [夹具](../../test-results/m31-evidence/qa-main/fixtures.log)

Microsoft Edge 124.0.2478.80 在 1440 × 900、390 × 844 各通过 119 项。按文件、标题、测试 ID 与项目标识核对，旧版 230 项全部保留，新增 8 项。使用一个 Playwright worker 串行运行，无重试、跳过或失败。238 份运行记录合计 17,779 次本地请求，外部请求、WebSocket、浏览器或 HTTP 错误均为 0。两种视口的文档与正文都未溢出。五条路由在两种视口空载时分别只请求一个入口 JS，PDF、QR、字体处理和 HarfBuzz 的脚本都未加载。运行后 4187 端口已关闭。[原始 Edge 结果](../../test-results/m31-evidence/qa-main/edge-results.json) · [用例身份比对](../../test-results/m31-evidence/qa-main/e2e-list-parity.json) · [运行复算](../../test-results/m31-evidence/qa-main/formal-summary.json)

## PDF 与名单回归

本机 pdf-lib 读回了 96 份填好数据的表单，另有 4 份受保护输入按预期拒绝。PyMuPDF 1.26.7 按 4 倍分辨率逐项检查，所有 M30 样本都在本次清单内。287 个带墨迹的控件中，贴边裁切像素为 0，映射框外发生变化的像素为 0。四份公共模板与 Source Serif 4 CFF 字体的 SHA-256 均与 M30 固定值相符。[像素清单](../../test-results/m31-evidence/qa-main/pixels-manifest-verification.json) · [输入指纹](../../test-results/m31-evidence/qa-main/pinned-inputs.json)

首次在 Windows 沙箱运行像素命令时，tsx 初始化报 `uv_os_get_passwd ENOMEM`。获准在本机使用同一提交、输入和 D 盘临时目录重跑原命令后完成校验。[沙箱首轮](../../test-results/m31-evidence/qa-main/sandbox-pixels.log) · [本机结果](../../test-results/m31-evidence/qa-main/pixels.log)

## 发布包与子路径

| 构建输入 | 每条路由的入口 JS（字节） | gzip（字节） | 产物证据 |
| --- | ---: | ---: | --- |
| 默认 `/`，未设置 `SITE_URL` | 255,411 | 79,378 | [五条路由](../../test-results/m31-evidence/qa-main/verify-default-snapshot.json) |
| `/`，严格来源 `https://arabiform-qa.test` | 255,411 | 79,378 | [严格来源](../../test-results/m31-evidence/qa-main/verify-strict-snapshot.json) |
| `/arabiform/`，严格来源 `https://otiapois.github.io` | 255,449 | 79,386 | [Pages 子目录](../../test-results/m31-evidence/qa-main/verify-pages-snapshot.json) |
| `/tools/arabiform/`，严格来源 `https://www.smartbiocreator.top` | 255,467 | 79,391 | [两级目录](../../test-results/m31-evidence/qa-main/verify-nested-snapshot.json) |
| 完成挂载检查后恢复默认 `/` | 255,411 | 79,378 | [恢复后](../../test-results/m31-evidence/qa-main/verify-restored-snapshot.json) |

与 M30 默认入口相比，原始大小减少 11,212 字节，gzip 减少 3,960 字节。最大构建距严格上限 258,000 / 80,500 字节仍有 2,533 / 1,109 字节。每个产物均检查 5 个 canonical 与 sitemap 的逐项对应、robots 指向和 `connect-src 'none'`。默认占位来源在严格检查下按预期失败。两种子目录都额外提供 404 页，返回 404、标记 `noindex`，含挂载目录中的英阿入口。两份子目录构建额外通过 HTML 中的 CSP 检查。[M30 基线](M30-verification.md) · [严格来源反例](../../test-results/m31-evidence/qa-main/verify-strict-negative.log)

两个挂载地址都使用正常生产预览运行 10 个桌面和手机 Edge 场景，检查英阿切换、真实 PDF Worker、演示数据、预览、阿语印章和实际打印文件。另用普通静态托管的响应方式移除 HTTP CSP，在各目录从英文和阿语入口分别下载了包含 4 份 PDF 的 ZIP，再打印带章的访客证。四次从点击示例到 ZIP 下载耗时 2.98–4.62 秒。两个目录的请求都留在挂载路径内，正常操作无 HTTP 错误、控制台错误及外部请求。未知地址作为单独的 404 反例核验。[正常预览一](../../test-results/m31-evidence/qa-main/edge-pages-results.json) · [正常预览二](../../test-results/m31-evidence/qa-main/edge-nested-results.json) · [静态托管一](../../test-results/m31-evidence/lead-pages-arabiform/receipt.json) · [静态托管二](../../test-results/m31-evidence/lead-pages-nested/receipt.json)

访客证盖章前，章区在预览中的深蓝像素为 0。启用「معتمد / APPROVED」后，两种挂载的桌面预览各增加 856 个深蓝像素，手机各增加 289 个。用 PyMuPDF 4× 重开四份实际下载的打印 PDF，在相同章区各计到 9,430 个深蓝像素，原模板同一区域为 0。[打印文件一](../../test-results/m31-evidence/lead-pages-arabiform/) · [打印文件二](../../test-results/m31-evidence/lead-pages-nested/) · [像素复算](../../test-results/m31-evidence/qa-main/formal-summary.json)

公开地址 `https://otiapois.github.io/arabiform/` 在 2026-11-29 05:48:55（UTC+8）的无凭据 HEAD 检查中返回 HTTP 404。本轮完成了本地部署演练。工作流在 `main` 推送或从 `main` 手动触发时，以 `actions/configure-pages@v5` 配置 Pages，严格校验后用 `actions/upload-pages-artifact@v3` 上传 `dist`，部署任务使用 `actions/deploy-pages@v4`。英、阿、简中三份首次填表指南均列出 Pages 地址，两个 README 内的三处语言切换行与 M30 一致。[公开地址回执](../../test-results/m31-evidence/public-pages-head.json) · [部署工作流](../../.github/workflows/pages.yml) · [英阿手册](../../README.md) · [简中手册](../../README.zh-CN.md)

原有 CI、第三方声明、字体、许可证和夹具 Git 属性与 M30 一致，`fixtures/.gitattributes` 的 Git 对象为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。M5、M27、M31 三轮都遇到首屏与首次操作分包需要分别验证的问题，已将复验方法纳入代码标准。[复盘](../../LESSONS.md) · [代码标准](../code-standards.md)

## 主线收尾

已确认两个预览端口关闭，D 盘四个已合入的临时工作树及专用目录已移除。Git 仅登记主工作树。冻结后提交内容限于验收文档、复盘、三张原尺寸实机截图，以及四份手册和发布说明中的入口体积上限校正。生产代码和构建配置保持冻结版本。夹具属性文件仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。[清理回执](../../test-results/m31-evidence/lead-worktree-cleanup.json) · [冻结交叉核对](../../test-results/m31-evidence/lead-frozen-recount.json)

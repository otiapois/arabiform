# P2.5-AF 独立验收 · v4.3.0

2026-12-01，本地冻结源码 `f63d98465e43e1490a98b19da65fb88eb49f5f7c` 通过验收。原生 Edge 340/340，Vitest 571/571，固定种子接受 96,015 例。三种证书的 12 份实际 PDF 在 4× 下均无缺字或裁切。三个挂载的工作台冷启动脚本均小于 v4.2.0 实测值。独立 QA 在 `p25/qa` 工作树运行，比较基线为 `060b98c48bc835e25c2fc70fa91131f2b1cdb45c`。

## 源码与原生检查

| 检查 | 实测结果 |
|---|---|
| `npm run typecheck` | 退出 0 |
| `node scripts/generate-fixtures.mjs --check` | 41 个合成 fixture 一致 |
| 独立核心运行边界测试 | `CORE_SCAN = 0`，完整 Vitest 也通过该断言 |
| `npm test -- --no-cache --maxWorkers=2 --reporter=verbose --silent=false` | 55/55 个文件、571/571 个测试通过，用时 629.80 秒 |
| 完整套件中的 fast-check | 种子 `1243704626`，96,015 例接受，0 丢弃、0 失败 |
| 保护文件 | 主工作区全部 25 个 CSS 的 SHA-256 与基线一致，共 198,024 字节。所有 QA Git blob 相同。新工作树内 4 个 CSS 因 Git checkout 的 CRLF 展开而字节数不同，按行尾归一后内容相等。fixture 属性文件的 Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，实物 SHA-256 也与基线一致 |

[源码及保护文件回执](../../test-results/p25-af-evidence/qa-identity.json) · [Vitest 原始日志](../../test-results/p25-af-evidence/qa-vitest.log)

## 证书 PDF

`npm run verify:pixels` 从冻结源码重新生成样本。pdf-lib 核过 118 次填表与 4 种拒绝情况。PyMuPDF 按 4× 检查既有表单、印章、拼版及商业单据，并对 11 个商业模板的 44 份 A4 文件检查了 9,033 个非空白字形。此次默认清单使用项目内置的合成文件，外部公共模板计数为 0。

| 新证书 | 实际绘制内容样例 | 样本 |
|---|---|---:|
| 阿语 `ar-certificate-appreciation` | مُحَمَّد سَالِم、带元音符号的事由、公历 2024-03-11 与回历 ١ رمضان ١٤٤٥ هـ | 4 |
| 英语 `en-certificate` | Certificate of Appreciation、Alex Morgan、英文事由及签署职务 | 4 |
| 中文 `zh-appreciation` | 荣誉证书、王小明、华星贸易有限公司、完成培训课程 | 4 |

每个模板都覆盖最少填写、完整且隐藏章位、空白盖章框、用户图片章。新增 12 份合计检查 1,840 个非空白字形、0 缺字、0 裁切。另从 MuPDF 的可见文字绘制记录比对了 1,894 个字体／字形对（含空格）。阿语逐字核验字形编号、字体程序及相对位置。不可见文字选择层未计入该测量。中文核对嵌入的本地字体、Unicode 与实际字形编号，英文核对标准字体字形。独立查看三张由实际 PDF 渲染的证书，受证人、日期、正文、序号和空白章位均可辨认。[4× 核验记录](../../test-results/p25-af-evidence/qa-manifest-verification.json) · [可见字形比较](../../test-results/p25-af-evidence/qa-painted-certificates.json) · [PDF 页面实图](../../test-results/p25-af-evidence/qa-three-certificate-renders.png)

## Edge 与下载

在默认挂载运行 `npm run test:e2e -- --workers=1 --retries=0`，并启用 list/JSON 报告。Microsoft Edge 124.0.2478.80 的 1440×900 桌面和 390×844 移动端各通过 170 条，0 跳过、0 失败、0 flaky，耗时 34 分 19 秒。与原生基线名单逐项比较，330 条保留原名，原 SEO 场景在两个项目中随覆盖路由数更名并通过，另外新增 8 条证书测试。

340 个运行回执合计观察到 32,737 个本地请求。出站请求、WebSocket、控制台错误、页面异常、HTTP 错误、最终水平溢出均为 0。标准夹具的 338 个回执均无 hydration 警告。A7 两个禁用 Worker 场景使用专用夹具，独立原样重放输入与断言并加上警告监听，两种视口也均为 0。初次沙箱启动在写 D 盘 Playwright 转译缓存时被拒，尚未执行测试。以上通过数来自之后完整退出 0 的原生 Windows 运行。[340 条原始结果](../../test-results/p25-af-evidence/qa-edge-results.json) · [身份对照及补测汇总](../../test-results/p25-af-evidence/qa-edge-summary.json)

两个子路径各实测 3 种语言 × 2 种视口，共从工作台下载 12 个 PDF。阿语落地页的一次点击分别打开指定证书、批量标签页。英语与中文通过各自的模板和语言 URL 打开。下载文件名与 PDF 文字均保留 `00123` 或 `00007`。完整套件另通过桌面 CSV 和移动 XLSX，用真实 ZIP 中的 PDF 核对两个有效序号，并确认无效日期所在行被排除。

同语种实图显示英文、中文工作台和阿语 RTL 工作台中的表单、日期和章位。工作台语言与文档语言可以分开选择。英文界面单独打开阿语模板时，空白章位下方的辅助提示是英文 “Stamp”。阿语入口的实际提示为“موضع الختم／ختم المنشأة”，中文入口为“公司盖章处”。下载 PDF 的阿语内容已单独核验。[英文桌面](screenshots/p25-af/p25-desktop-en.png) · [中文桌面](screenshots/p25-af/p25-desktop-zh.png) · [阿语移动端](screenshots/p25-af/p25-mobile-ar.png)

## 构建、SEO 与还原

每个挂载均用 `npm run build` 和 `npm run verify:release` 检查实际产物，两个正式域名启用 `--strict-origin`。下表以字节计量，gzip 采用与基线一致的原生 Node 压缩器。

| 挂载与规范域名 | 基线 raw / gzip | v4.3.0 raw / gzip |
|---|---:|---:|
| `/` · `arabiform.example` | 6,125 / 2,442 | **5,989 / 2,436** |
| `/arabiform/` · `otiapois.github.io` | 6,135 / 2,447 | **5,999 / 2,441** |
| `/tools/arabiform/` · `www.smartbiocreator.top` | 6,141 / 2,451 | **6,005 / 2,444** |

各挂载均有 16 个唯一规范页，sitemap 与规范地址集合完全一致。新证书页的 `ar` 自引用和已有两组双语互链通过。七个介绍页逐页解析 HTML，均无任何 `script`、内联样式与脚本预加载，可见问答和应用信息保留为 Microdata。两套子路径分别实测 14 次页面导航，每套记录 14 个文档、14 个本地 CSS 和 24 个本地显示字体请求。JS、处理引擎、Worker 和站外请求均为 0。工作台冷入口只有 `startup.ts` 和 `startup-actions.ts` 两个脚本来源，低于 6,500 / 2,600 字节门槛。[GitHub Pages 回放](../../test-results/p25-af-evidence/qa-pages-edge-replay.json) · [SmartBio 回放](../../test-results/p25-af-evidence/qa-smartbio-edge-replay.json)

QA 工作树最后重建默认挂载，263 个 dist 文件逐一与完整 Edge 的输入比对 SHA-256，差异为 0。全量 Edge、两套子路径回放、A7 补测都串行复用 QA 端口 `43872`。全部退出后独占绑定该端口并立即关闭成功，生产者定向验收所用 `43025` 由主工作区另核。[还原清单](../../test-results/p25-af-evidence/qa-restore.json) · [端口回执](../../test-results/p25-af-evidence/qa-port-final.json)

## 本地主分支收尾

验收后的提交只包含报告、三张 Edge 原图和 README。主工作树默认挂载的 263 个文件与本地主分支留存的构建指纹逐项一致，默认发版校验再次通过。25 份 CSS 的磁盘指纹和 Git blob 均保持基线。受保护的 fixtures 属性文件也再次匹配原件。 [默认构建复核](../../test-results/p25-af-evidence/lead-ready-cleanup.json)

四个专用工作树及对应分支已清理，`.arabiform-wt` 已移除。本波预览端口 43872 与 43025 均已关闭。提交保留在本地 `main`。 [清理回执](../../test-results/p25-af-evidence/lead-worktree-cleanup.json)

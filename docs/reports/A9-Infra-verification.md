# ArabiForm v3.9.0 · A9-Infra 独立验收

冻结主线 `58265dc038c968b8667cc59beb7439bdeab29396` 通过本地工程验收。真实 Edge 的 294 项用例、84,271 个固定种子样本和 118 个 PDF 像素用例全部通过。两种新增工具都能将实际计算结果带入可编辑 PDF。验收范围内没有待修的 P0/P1。[独立复算](../../test-results/a9-evidence/qa-main/58265dc038c9-native/independent-recount.json)

## 计算结果与 PDF 成品

- 月薪 5,000.00 SAR，2020-01-01 至 2025-01-01 主动辞职。按本版指定的五周年档位，CLI 给出 833,333 哈拉拉，即 8,333.33 SAR。计算器、CLI 及已填结算凭证均保留阿英双语提示，说明这一天本版采用三分之二，HRSD 公布的第 85 条采用三分之一。凭证也保留向 HRSD／Qiwa 核实实际支付额的提示。计算器按公历入职周年及当年实际天数折算。[CLI 输出](../../test-results/a9-evidence/qa-main/58265dc038c9-native/cli-native/five.stdout) · [导出凭证字段](../../test-results/a9-evidence/qa-main/58265dc038c9-native/cli-native/cli-readback.json) · [HRSD 第 84、85 条](https://www.hrsd.gov.sa/en/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84)
- 公历 `2024-03-12` 转为 `1445-09-02`、`٢ رمضان ١٤٤٥ هـ`，反向恢复原日期，星期为 Tuesday／الثلاثاء，结果含观月日期可能相差一天的提示。真实 CLI 共运行 13 次，检查了七份导出 PDF 的原生字段值 `/V`。两种模式的合法输入退出 0，非法金额或日期退出 2。在含一个合法日期、一个非法日期的名册中，严格填表退出 2，输出文件数为零。遮蔽源日期后，出库单的公历字段及派生字段 `{{HijriDate}}` 都只含十个星号。两个新模板的编号保留 `00123`、`00007` 等前导零。[双向日期结果](../../test-results/a9-evidence/qa-main/58265dc038c9-native/cli-native/hijri.stdout) · [严格填表回执](../../test-results/a9-evidence/qa-main/58265dc038c9-native/cli-native/invalid-token.stderr) · [实际 PDF 字段](../../test-results/a9-evidence/qa-main/58265dc038c9-native/cli-native/cli-readback.json)
- PyMuPDF 1.26.7 以 4× 渲染验证 118 个用例。原有 114 个逐一保留，新增结算凭证与出库单各两行。八种 MENA 模板共 16 行，预览、可编辑与打印成品逐像素相同。118 例共检查 591 个带墨迹的字段控件，裁切像素和允许区域外的差异像素均为零。[像素与模板回执](../../test-results/a9-evidence/qa-main/58265dc038c9-native/pixels-manifest-verification.json)

## 浏览器与发布构建

| 挂载位置 | 最重首屏 JS 原始字节 | gzip 字节 |
|---|---:|---:|
| 默认 `/` | 247,872 | 77,414 |
| Pages `/arabiform/` | 247,910 | 77,422 |
| SmartBio `/tools/arabiform/` | 247,928 | 77,432 |

三个挂载各实查 13 个页面的 HTTP 响应、canonical、站点地图、FAQPage、SoftwareApplication 及 `connect-src 'none'`。两个新阿语页面均可从首页两次点击到达，采用 RTL，不含虚构评分或官方背书。在每个页面分别用桌面和手机冷启动，共观察 78 次、270 个本地请求。空载未请求 PDF、HarfBuzz、QR 或计算引擎。新工具空载各载入 4,727 B 原始 JS，经操作才载入对应计算引擎。两个子路径分别通过 10 项真实浏览器交互。另行验证了根路径显式指定 origin 的构建。恢复默认构建后，234 个文件的 SHA-256 与第一次默认构建逐一相同。[页面与闭包](../../test-results/a9-evidence/qa-main/58265dc038c9-native/independent-recount.json) · [Pages 浏览器回执](../../test-results/a9-evidence/qa-main/58265dc038c9-native/edge-pages-results.json) · [SmartBio 浏览器回执](../../test-results/a9-evidence/qa-main/58265dc038c9-native/edge-nested-results.json) · [恢复后的文件哈希](../../test-results/a9-evidence/qa-main/58265dc038c9-native/restored-dist-sha256.json)

默认站由 Microsoft Edge 124.0.2478.80 分六段依次运行，每段 1 个 worker、0 次重试。1440×900 与 390×844 各通过 147 项。对照发布前原生 reporter 身份，原有 284 项全部保留，新增 10 项。逐例核对 294 份运行记录，未发现跨分片重复、跳过、浏览器报错、页面外连、WebSocket 或横向溢出。共记录 26,754 个本地 HTTP 请求，结束后预览端口 4187 已关闭。[分片与身份](../../test-results/a9-evidence/qa-main/58265dc038c9-native/edge-shards-proof.json) · [逐例运行索引](../../test-results/a9-evidence/qa-main/58265dc038c9-native/edge-runtime-index.json)

首次沙箱运行在 Pages 冷启动阶段遇到 Edge `spawn EPERM`，该次未完成浏览器验证。保留原始失败并恢复默认构建后，在获准的本机环境用同一 SHA、输入、端口及 D 盘缓存重跑了整套挂载矩阵。[首次失败日志](../../test-results/a9-evidence/qa-main/58265dc038c9/inspect-pages.log) · [原生冷启动回执](../../test-results/a9-evidence/qa-main/58265dc038c9-native/cold-edge-pages-proof.json)

## 回归与保护文件

`CORE_SCAN=0`（112 个 Core 文件），TypeScript 检查及 41 份合成 fixture 校验通过。`npm test` 通过 50 个文件、501 个测试。单独运行 `test:fuzz`，种子 1243704626，接受 84,271 个样本，丢弃和失败均为零。按属性源码配额重新计算，结果与两次执行日志一致。115 个属性中保留了原有 113 个。[Core 扫描](../../test-results/a9-evidence/qa-main/58265dc038c9/core-scan-proof.json) · [完整单测](../../test-results/a9-evidence/qa-main/58265dc038c9-native/unit.log) · [属性配额复算](../../test-results/a9-evidence/qa-main/58265dc038c9-native/fuzz-count.json)

与基线 `007105a7e178182249e7a958df385e2d7041f1bf` 相比，24 份受跟踪 CSS（共 123,958 B）的磁盘 SHA-256、字节数与 Git blob 全部相同，CSS 差异为空。`fixtures/.gitattributes` 为 63 B，Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，磁盘 SHA-256 为 `ae9ffd9ead7fb974cdd02e20058d126d6b789349f82a3592cc1313db5dbb6f47`。包与锁文件的根版本均为 3.9.0。正式验收使用 ArabiForm 仓库内已按 SHA-256 固定的输入。[原始基线](../../test-results/a9-evidence/lead-css-baseline.json) · [冻结版检查](../../test-results/a9-evidence/qa-main/58265dc038c9/protected-proof.json) · [输入指纹](../../test-results/m35-evidence/qa-main/pinned-inputs.json)

原始验收证据位于本机 Git 忽略的 `test-results`。A9-UI 交由 Claude Opus 5.5 High 主导、Gemini 协助。正式发布和部署归 A9-QA。


## 主分支收口

独立验收提交 `64ece75924d98ea2eba2772cb7482426957f63e9` 已快进至 `main`，四个 A9 临时工作树及对应分支均已清理。默认 `/` 构建恢复后再次通过发布检查。24 份源 CSS 及 fixture 属性文件均通过逐字节核对。 [清理凭据](../../test-results/a9-evidence/lead-worktree-cleanup.json) · [默认构建复核](../../test-results/a9-evidence/lead-default-release-final.log)

A9-Infra 已通过本地工程验收，可交给 Claude Opus 5.5 High UI Lead 与 Gemini Assist 开始 Stage A9-UI。

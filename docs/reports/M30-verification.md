# ArabiForm 3.0.0 独立验收

2026 年 11 月 29 日，冻结主线 `48be628d2e3f39a8e4468741f213c94fbcf81324` 通过本地独立验收。员工表与部门表按原始文本键关联，`007` 和 `7` 可指向不同部门。重复键会阻止导出，操作员明确允许留白后可保留缺少匹配的员工。321 项单测、63,296 个固定种子样本和 230 项真实 Edge 场景全部通过。[逐项复算](../../test-results/m30-evidence/qa-main/formal-summary.json)

## 浏览器工作台与交付截图

Microsoft Edge 124.0.2478.80 在 1440 × 900 桌面和 390 × 844 手机上各运行 115 项，一个工作进程、零重试，共 31 分 30 秒。按测试 ID、文件、标题和设备逐项核对，M1–M29 实跑的 222 项全部保留，新增的 8 项覆盖英阿两种语言的演示和文件上传。230 份运行记录共观察到 16,631 次同源请求，出站请求、WebSocket、浏览器错误和页面水平溢出均为零。结束后本地预览端口 4187 已关闭。[原始 Edge 结果](../../test-results/m30-evidence/qa-main/edge-results.json) · [旧场景对照](../../test-results/m30-evidence/qa-main/e2e-list-parity.json) · [逐例记录及下载件](../../test-results/m30-evidence/qa-main/runtime/)

三张截图均来自该次正式运行，已逐张目检。桌面英阿界面都能同时读到 `DeptCode`、`Code`、匹配率 2/2、两项字段映射，以及预览中编号 `00007` 的双语部门和签字人。阿语版将面板放在右侧，按钮中的 `(CSV/XLSX)` 保持从左到右。390 px 的阿语截图完整显示匹配率和留白策略，向下可读到 `Lookup.Department`、`Lookup.Signatory`。各视口实测最低文字、控件边界、焦点环对比度分别为 5.647∶1、3.206∶1、5.882∶1。[桌面英文](screenshots/m30/desktop-m30-lookup-join-en.png) · [桌面阿语](screenshots/m30/desktop-m30-lookup-join-ar.png) · [手机阿语](screenshots/m30/mobile-m30-lookup-join.png)

开发专项首轮沿用桌面取景，在阿语手机界面测得 Department 选择框的视口可见比例为 0。调整合成演示的字段顺序和手机取景后，本次正式截图可同时看到部门与签字人的映射。[首次取景记录](../../test-results/m30-evidence/worker-web/edge-first.log)

真实 XLSX 上传用例分别选择主表和查询表的可见工作表。查询表第 3、8 行重复的 `007` 在两种缺键策略下都阻止下载。改选有效工作表后，主表第 6 行的 `UNKNOWN` 默认阻止导出。明确允许留白后，下载的两份 PDF 分别保存了原样的双语部门与签字人、空的关联字段，JSON 和 CSV 审计都记入 1 条未匹配记录。更换来源后，上一次的导出证明随即失效。[双语下载断言](../../tests/e2e/m30-lookup-join.spec.ts)

## 文件指纹、物理行号和 PDF

独立运行 7 个本机 CLI 子进程。两份 XLSX 成功填表并退出 0，重新打开 ZIP 中的 5 份表单，逐个核对原始编号、姓名、部门、签字人和未映射值 `KEEP 00109`。其中 `007` 得到阿语部门，`7` 得到 Financial Operations，带尾空格的 `X ` 只匹配含同一空格的键。员工表已有同名列，映射通过 `Lookup2.` 引用新列。[命令、退出码与字段读回](../../test-results/m30-evidence/qa-main/cli-native/receipt.json)

| 来源 | 确切选中表名 | 原文件 SHA-256 |
| --- | --- | --- |
| 员工表 | `الموظّفون – Équipe` | `33b12fa1f4bf8added514e672d6e0d424db24510503988f3e94d23cf7896435d` |
| 部门表 | `الأقسام – Départements` | `658be471becc302ff4c31f55e6b29a71e6232c82d13bd0515a6a659c81174c63` |

两组值均与原始文件独立计算的结果、交付清单和单页印前证书一致。证书上两份原始文件和实际合并 PDF 的完整指纹可读取，两个工作表名均有实际绘制的文字，四倍渲染可辨。组包模式另读取两份模板，5 个双页包的 SHA-256 与字节数均与相应的清单条目一致。[交付清单](../../test-results/m30-evidence/qa-main/cli-native/xlsx-fill/result/custody-manifest.json) · [印前证书](../../test-results/m30-evidence/qa-main/cli-native/xlsx-fill/result/print-shop-certificate.pdf) · [员工表名实绘](../../test-results/m30-evidence/qa-main/cli-native/xlsx-fill/printed-sheet-1.png) · [部门表名实绘](../../test-results/m30-evidence/qa-main/cli-native/xlsx-fill/printed-sheet-2.png)

带引号换行的 CSV 报告重复键 `unused-key` 在物理行 8、10，稀疏 XLSX 报告在 101、402。默认缺键样本报告主表第 7、8 行。三次填表均退出 2，写出文件数均为 0，CSV 重复键用例还显式开启了允许留白。两个主表记录缺少同一个键 `absent` 时，允许留白的预检和填表均退出 0，保留全部 7 行，两条无匹配记录的新增字段为空。两种预检审计和交付清单上的 `unmatchedKeysCount` 都是 2。[重复键回执](../../test-results/m30-evidence/qa-main/cli-native/xlsx-dupe/execution.json) · [允许留白的 JSON 审计](../../test-results/m30-evidence/qa-main/cli-native/allow-preflight/result/arabiform-preflight.json) · [CSV 审计](../../test-results/m30-evidence/qa-main/cli-native/allow-preflight/result/arabiform-preflight.csv)

pdf-lib 读回 96 份表单。PyMuPDF 1.26.7 在四倍分辨率检查了 287 个有墨迹的控件，边界裁切和映射框外变化均为 0。M30 的 3 条记录含 6 个部门与签字人控件，墨迹离控件边界最近均为 10 个像素。每条记录的可编辑页、压平 ZIP 页和合并 PDF 对应页逐像素一致。证书外边带无墨迹。主执行端另对相同生产代码运行了 12 个 CLI 用例，核查 4 份证书和 22 份可编辑 PDF 的四倍渲染。[像素清单](../../test-results/m30-evidence/qa-main/pixels-manifest-verification.json) · [输入指纹](../../test-results/m30-evidence/qa-main/pinned-inputs.json) · [主执行端补充回执](../../test-results/m30-evidence/lead-lookup-main/receipt.json)

## 测试与发布包

| 检查 | 冻结主线实测 |
| --- | --- |
| 类型与单测 | TypeScript 检查通过。39 个文件中的 321 项全部通过，Vitest 4.1.12 耗时 646.04 秒。[类型](../../test-results/m30-evidence/qa-main/typecheck.json) · [单测](../../test-results/m30-evidence/qa-main/unit.log) |
| 单独运行 fuzz | 种子 `1243704626`，96 项属性，63,296 例全部接受，零丢弃、零失败，640.36 秒。M29 的 95 项属性全部保留，新增 2,500 例覆盖混合格式、Unicode 键、列名冲突和重复键。[逐属性日志](../../test-results/m30-evidence/qa-main/fuzz.log) |
| 夹具与发布元数据 | 37 份合成夹具逐字节复现。夹具属性文件的 Git 对象仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。许可证、第三方声明、CI 工作流、任务文件及现有字体均与本轮基线相同。[夹具](../../test-results/m30-evidence/qa-main/fixtures.log) · [复算](../../test-results/m30-evidence/qa-main/formal-summary.json) |
| 来源、路由及体积 | 默认来源与严格来源 `https://arabiform-qa.test` 分别构建、通过发布检查。严格检查拒绝含占位来源的默认构建。恢复默认预览后核对了 5 条静态路由、sitemap 及 CSP 的 `connect-src 'none'`。各路由的入口均为 266,623 字节，gzip 为 83,338 字节，距仓内严格上限分别余 1,377 和 162 字节。5 条路由在两种视口空载时都只请求一个入口 JS，PDF、QR、字体处理 JS 均为 0。[严格来源](../../test-results/m30-evidence/qa-main/verify-strict.log) · [占位来源被拒](../../test-results/m30-evidence/qa-main/verify-strict-negative.log) · [恢复默认](../../test-results/m30-evidence/qa-main/verify-restored.log) · [逐路由体积](../../test-results/m30-evidence/qa-main/entry-per-route.json) |

首轮主线 `9e008b9` 的 320 例 CSV 属性将整行与旧结构比较，漏掉了新记录的物理行号。实际读到 `sourceRowNumber: 2`，计数停在 62,976。并行负载下，组包与两项发布检查分别耗时 5.182、17.770、21.040 秒，超过原用例时限，核心工作树的 625 份证书用例也超过 300 秒。二次冻结只改动三个测试文件，在原断言中明确校验物理行号 2，并调整这些用例各自的时间预算。单独复跑组包与发布的 16 项全部通过，其中上述三项分别为 0.905、0.833、1.061 秒。冻结版完整 fuzz 中的 625 份证书耗时 72.609 秒。[首轮主线单测](../../test-results/m30-evidence/qa-main/first-9e008b9/unit.log) · [核心首轮 fuzz](../../test-results/m30-evidence/worker-core/fuzz.log) · [专项复跑](../../test-results/m30-evidence/qa-main/unit-isolation.log)

验收使用本机 Node.js 24.22.1、npm 11.19.1 和已安装的 Microsoft Edge。首次在沙箱运行 CLI 时，tsx 在获取用户信息时返回 `uv_os_get_passwd ENOMEM`。首次错误已保存，正式 CLI 使用相同合成输入和 D 盘临时目录运行。[启动错误](../../test-results/m30-evidence/qa-main/first-9e008b9/sandbox-cli/xlsx-fill/stderr.jsonl) · [冻结版 CLI 回执](../../test-results/m30-evidence/qa-main/cli-native/receipt.json)

## 主线收尾

已确认两个预览端口关闭，D 盘四个已合入的临时工作树及专用目录已移除。Git 仅登记主工作树。冻结后仅提交验收文档、复盘和三张原尺寸实机截图。已核对英文、阿语和简体中文查找表说明，以及两份 README 的语言切换入口。夹具属性文件仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。[清理回执](../../test-results/m30-evidence/lead-worktree-cleanup.json) · [冻结交叉核对](../../test-results/m30-evidence/lead-frozen-recount.json)

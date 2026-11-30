# ArabiForm v3.8.0 · A7-Infra 独立验收

冻结主线 `17c058a7e94dbadd66c6c47f36e725a55e97c874` 通过本地工程验收。三种挂载中，真实 Worker 与无 Worker 回退导出的考勤表、请假单逐字节相同。桌面和手机共 284 项 Edge 测试全部通过，原有 274 个用例身份全部保留。构建恢复到默认路径后，224 个文件的 SHA-256 与第一次默认构建逐一相同。[独立复算](../../test-results/a7-evidence/qa-main/17c058a7e94d/independent-recount.json)

## 批处理、取消与三语操作

- 从三个挂载的阿语 HR 指南各自进入工作台，分别使用原生 Worker 和完全禁用 Worker 的浏览器下载实际成品。比较整份可编辑 ZIP、各成员的表单值，以及各 3 页的带封面合并 PDF。两套 HR 样本和另一份三人合成名册均通过字节比对。模拟 11 月 29 日载入表单、11 月 30 日导出，两份封面的实际印刷文字都写 11 月 30 日。三个挂载的同款成品字节也相同。[默认挂载](../../test-results/a7-evidence/qa-main/17c058a7e94d/parity-default-proof/) · [Pages 挂载](../../test-results/a7-evidence/qa-main/17c058a7e94d/parity-pages-proof/) · [SmartBio 挂载](../../test-results/a7-evidence/qa-main/17c058a7e94d/parity-nested-proof/)
- 50 行导出在两个视口、三个挂载各执行一次取消和恢复。六次均在第 1 行完成时取消，旧 Worker 随即关闭，恢复后逐行收到 0 到 50 的全部进度值，并各下载一个 50 份 PDF 的 ZIP。另在 80 人导出中途更换名册，旧批次没有触发下载，最后的 ZIP 只有替换后的 `qa-00009.pdf`。完全缺少 Worker API 时，PDF.js 的预览回退会报告 `Setting up fake worker` 警告，画布与下载均正常。仅禁止批处理 Worker 的场景仍使用原生 PDF.js 预览 Worker。[逐行进度](../../test-results/a7-evidence/qa-main/17c058a7e94d/native-progress.json) · [替换名册与回退记录](../../test-results/a7-evidence/qa-main/17c058a7e94d/parity-default-proof/observed.json) · [浏览器用例](../../tests/e2e/a7-worker-locale-hr.spec.ts)
- 英文切中文、中文切阿语及浏览器后退均保持原有工作台上下文。原生日志核对编辑后的姓名、选中行、文件名格式、源文件控件和 Worker，最终下载的指定行还保留编辑值。另从中文界面开始，在桌面和手机各导出 25 份 PDF，逐份读回员工号和姓名，并在真实处理中观察到“正在创建 ZIP”和“取消批处理”。中文覆盖源文件、基本字段映射、队列、进度及主要下载操作。打印张数估算、校验和说明等专题文案仍可见英文，表单和名册字段保留源名称。[中文操作与成员值](../../test-results/a7-evidence/qa-main/17c058a7e94d/zh-quick-path.json) · [手机实测画面](../../test-results/a7-evidence/qa-main/17c058a7e94d/zh-390-downloads.png)

## 两套 HR 表单与 PDF 像素

通过公共 CLI 分别执行 `--mode studio --starter-template attendance-sheet|leave-request` 和 `--mode fill --strict`，检查实际生成的 PDF、UTF-8 BOM CSV、可编辑和压平 ZIP、合并 PDF。四条记录全部通过。独立沿 PDF widget 和父字段读取原始 `/V`，与源 CSV 逐字段相等。两张 A4 表单内的 Noto Naskh Arabic、Noto Sans 均含嵌入字体数据。[四次 CLI 与逐字段读回](../../test-results/a7-evidence/qa-main/17c058a7e94d/hr-native/cli-readback.json)

| 样本 | 从成品读回的结果 |
| --- | --- |
| 考勤表 | 月表有 31 个日期栏，每日分别填写到岗、离岗、状态。11 月的第 31 日三个字段均空，12 月的第 31 日读回 08:00、17:00、Present。两名员工号分别为 00123、00007，居留证号为 0001234567、0007654321。[填好的考勤表](../../test-results/a7-evidence/qa-main/17c058a7e94d/hr-native/attendance-sheet-filled.png) |
| 请假单 | 两名员工各保留原编号、居留证号及完整理由。阿语记录申请 3 天，日期为 12 月 6 日至 8 日。英语记录申请 2 天，日期为 12 月 10 日至 11 日。[填好的请假单](../../test-results/a7-evidence/qa-main/17c058a7e94d/hr-native/leave-request-filled.png) |

PyMuPDF 1.26.7 在 4× 分辨率执行 114 个案例，包含原有全部 110 个、已锁定的公共 PDF 与 CFF 字体。556 个控件测得墨迹，控件边缘裁切像素和允许区域外变化像素均为 0。六套 MENA 表单各测 2 条，逐行比较预览、可编辑版和打印版。考勤表两行共 155 个有墨迹控件，请假单共 20 个。[逐项像素结果](../../test-results/a7-evidence/qa-main/17c058a7e94d/pixels-manifest-verification.json)

## 生产包与运行环境

| 本机模拟挂载 | 单页最大入口 raw / gzip | 可索引页面 |
| --- | ---: | ---: |
| [默认 /](../../test-results/a7-evidence/qa-main/17c058a7e94d/inspect-default-closure.json) | 247,810 / 77,342 B | 11 |
| [Pages /arabiform/](../../test-results/a7-evidence/qa-main/17c058a7e94d/inspect-pages-closure.json) | 247,848 / 77,349 B | 11，另有 404 |
| [SmartBio /tools/arabiform/](../../test-results/a7-evidence/qa-main/17c058a7e94d/inspect-nested-closure.json) | 247,866 / 77,362 B | 11，另有 404 |

每个挂载实际运行生产构建与发布包检查。两个子路径分别用 `https://otiapois.github.io`、`https://www.smartbiocreator.top` 验证 `--strict-origin`。独立读取 HTML 脚本和预加载，沿产物的静态 import/export 找出文件，逐份以 Node gzipSync 计量，并用本机 HTTP 响应核对原始字节。每份 sitemap 与 11 个 canonical 精确匹配，所有页面可从首页两步内到达。新增 HR 页为阿语 RTL，具备 FAQPage、SoftwareApplication 及两个工作台入口。响应 CSP 包含 `worker-src 'self'`、`connect-src 'none'`，两个子路径的 HTML 另含对应 CSP。[路由、链接与 CSP](../../test-results/a7-evidence/qa-main/17c058a7e94d/inspect-nested-html.json) · [恢复后的 224 个文件摘要](../../test-results/a7-evidence/qa-main/17c058a7e94d/restored-dist-sha256.json)

五个落地页没有可执行脚本。原金额转换页单独加载 2,170 B raw / 1,032 B gzip 的交互入口。共用 66 个全新 Edge 上下文覆盖 11 路由、两种视口、三种挂载。冷启动未请求 PDF 处理、HarfBuzz、QR、PDF 字体 JavaScript 或中文字典，也未启动 Worker。页面按文字需要请求本地 CSS 显示字体。[默认挂载冷启动](../../test-results/a7-evidence/qa-main/17c058a7e94d/cold-edge-proof.json) · [Pages](../../test-results/a7-evidence/qa-main/17c058a7e94d/cold-edge-pages-proof.json) · [SmartBio](../../test-results/a7-evidence/qa-main/17c058a7e94d/cold-edge-nested-proof.json)

## 测试、回归与交付范围

- TypeScript 通过，41 个固定样本通过 `node scripts/generate-fixtures.mjs --check`。独立检查 106 份核心 JS/TS 源码的符号和导入，`CORE_SCAN=0`。完整 Vitest 49 个文件、472 项全过。单跑 fuzz 的固定种子为 1243704626，保留原 111 个属性，实际运行 113 个，81,271 例接受、0 丢弃、0 失败。独立按 AST 和实际参数复算结果相同。[类型检查](../../test-results/a7-evidence/qa-main/17c058a7e94d/typecheck.json) · [样本](../../test-results/a7-evidence/qa-main/17c058a7e94d/fixtures.log) · [计算层](../../test-results/a7-evidence/qa-main/17c058a7e94d/core-scan-proof.json) · [Vitest](../../test-results/a7-evidence/qa-main/17c058a7e94d/unit.log) · [fuzz](../../test-results/a7-evidence/qa-main/17c058a7e94d/fuzz-count.json)
- 使用系统 Microsoft Edge 124.0.2478.80 原生执行六个串行分片，每片均为 `--workers=1 --retries=0`。1440×900 与 390×844 各 142 项，284 项均只执行一次，无跳过、重试或 flaky。逐用例匹配原生 ID、项目、视口及 runtime 文件，合计 25,475 个本地请求、1,573 个 Worker 事件，外域请求、WebSocket、控制台错误、页面错误、HTTP 错误和水平溢出均为 0。两个子路径另各通过 10 项新增场景。原 M14 加载边界、M31 引导流程和曾在旧长进程中崩溃的 M26 移动端场景全部通过。[六片及 274 个旧身份](../../test-results/a7-evidence/qa-main/17c058a7e94d/edge-shards-proof.json) · [逐场原始回执索引](../../test-results/a7-evidence/qa-main/17c058a7e94d/edge-runtime-index.json)
- 首次冻结 `b2f420e2d0ae` 的第一片有 49 项通过、2 项失败。M11 下载清单含 2 个局部像素案例，M16 的清单含 3 个，新加的全量六模板断言误拦了两份清单。修正 `fff33e6` 保留全量清单的六模板约束，局部清单按自身案例验证。在新冻结版从原测试入口重跑，两项均在桌面、手机通过。此前沙箱启动 tsx 报 `uv_os_get_passwd ENOMEM`，原始日志已保留，同一版本和 D 盘样本在获准的本机环境复跑通过。[首轮两个真实失败](../../test-results/a7-evidence/qa-main/b2f420e2d0ae/edge-interruption.json) · [tsx 启动错误](../../test-results/a7-evidence/qa-main/b2f420e2d0ae/hr.log) · [修正后第一片](../../test-results/a7-evidence/qa-main/17c058a7e94d/edge-shard-1-results.json)

基线 `3ca508445355ef154c272147f33e96c9daa31042`。24 份源 CSS 的路径、文件长度、磁盘 SHA-256 与 Git blob 逐一相同。`fixtures/.gitattributes` 的 Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，磁盘文件为 63 B，SHA-256 为 `ae9ffd9ead7fb974cdd02e20058d126d6b789349f82a3592cc1313db5dbb6f47`。package 与 lockfile 根版本均为 3.8.0，依赖版本与基线相同。默认构建已恢复，4187、4189 均实测拒绝新连接。[受保护文件](../../test-results/a7-evidence/qa-main/17c058a7e94d/protected-proof.json) · [端口回执](../../test-results/a7-evidence/qa-main/17c058a7e94d/ports-closed.json)

本报告交付本地 A7-Infra 工程验收。原始证据保存在本机 Git 忽略的 test-results 目录。视觉设计由 A7-UI 接续，正式产品验收与发布由 A7-QA 负责。


## 主分支收口

独立验收提交 `fd6165907bd3006cc89267065afc2122e34f26b2` 已快进至 `main`，四个 A7 临时工作树及对应分支均已清理。默认 `/` 构建恢复后再次通过发布检查。24 份源 CSS 及 fixture 属性文件均通过逐字节核对。 [清理凭据](../../test-results/a7-evidence/lead-worktree-cleanup.json) · [默认构建复核](../../test-results/a7-evidence/lead-default-release-final.log)

A7-Infra 已验收，可以交给 Antigravity 进入 Stage A7-UI。

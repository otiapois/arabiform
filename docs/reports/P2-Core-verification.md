# ArabiForm v4.2.0 · P2-Core 独立验收

**2026-12-01，本地冻结提交 `7aa0b85b2ece7de264f8ea52da0840949fef200c` 通过 P2-Core 验收。** 三个挂载的工作台首次加载均低于 1,800 字节 gzip。559 项单测全部通过，4 倍像素检查覆盖原有 123 份及新增 32 份 PDF。318 个 Edge 场景均取得通过记录。第 9 片首轮有一次移动端页面崩溃，单案和整片分别复跑通过。[冻结记录](../../test-results/p2-core-evidence/lead-frozen-main.json) · [逐场景结果](../../test-results/p2-core-evidence/7aa0b85b2ece/browser-recount.json)

## PDF、金额和印章

八个英中模板各生成了最小输入、完整无章、完整留盖章位、完整图片章四份 A4 PDF。PyMuPDF 1.26.7 检查了 7,193 个可见字形，缺字和裁切均为 0。重新打开实物，中文收据的 14464.00 读作“人民币壹万肆仟肆佰陆拾肆元整”，英文收据的 3175.20 读作“Three thousand one hundred seventy-five US dollars and 20/100”。八个模板在省略可选字段后，收款人、员工或首个品目上移了 71.2–194.2 pt。最小输入均无孤立的 0.00、空栏占位符或税号标签。[商业 PDF 实物](../../test-results/p2-core-evidence/7aa0b85b2ece/commercial-pdfs/) · [逐份文本、坐标与指纹](../../test-results/p2-core-evidence/7aa0b85b2ece/pdf-readback.json)

16 份中文 PDF 内实际嵌入的字体与本地 TTF 逐字节相同。该字体为 1,134,788 字节，静态字重 400，含 4,008 个码位，覆盖全部 3,755 个 GB2312 一级汉字。8 个图片印章均保留 240∶160 的宽高比，实测长边为 32 mm 和 45 mm 各四枚，绘制图片时使用的图形状态为 `/Multiply`。空白章位带本语种标签及虚线框，隐藏章位不绘图。去白底单测覆盖浅暖色纸、红蓝印色、半透明边缘与原图像素保留。[字体许可与重建方式](../../public/fonts/README.md) · [印章单测](../../tests/core/commercial-stamp.test.ts) · [像素日志](../../test-results/p2-core-evidence/7aa0b85b2ece/pixels.log)

类型检查和 fixture 再生成核对通过。语义检查扫描 127 个核心源文件，浏览器或网络能力命中 0。全套 Vitest 为 54 个文件、559 项测试。单独运行的 fuzz 与全套运行使用同一种子 1243704626，各接受 91,097 例，丢弃和失败均为 0。控制器单测核对 12 个优先模板和 10 个既有 MENA 模板的注册项，并从实物检查 MENA 收据、自定义平面 PDF 落框填值及 ZIP 成员。原 123 项像素检查的标签集合与 A13 一致。[类型](../../test-results/p2-core-evidence/7aa0b85b2ece/typecheck.json) · [fixtures](../../test-results/p2-core-evidence/7aa0b85b2ece/fixtures.json) · [核心扫描](../../test-results/p2-core-evidence/7aa0b85b2ece/core-scan-proof.json) · [单测](../../test-results/p2-core-evidence/7aa0b85b2ece/unit.log) · [fuzz](../../test-results/p2-core-evidence/7aa0b85b2ece/fuzz.log)

## 三个挂载的实际首次请求

表中为每个页面首次加载的 JavaScript，单位为字节，按“原始 / gzip”列出。每个挂载都检查了 15 个路由，其中 6 个无首次 JavaScript。各挂载最大值来自独立计算器，均低于 12,000 字节原始预算。

| 挂载 | A13 工作台 | v4.2 工作台 | v4.2 全路由最大 | 子挂载 Edge 冒烟 |
| --- | ---: | ---: | ---: | ---: |
| `/` | 234,547 / 73,971 | 4,102 / 1,782 | 8,321 / 3,354 | 见全量回归 |
| `/arabiform/` | 234,578 / 73,988 | 4,112 / 1,789 | 8,321 / 3,354 | 34 / 34 |
| `/tools/arabiform/` | 234,596 / 73,993 | 4,118 / 1,792 | 8,321 / 3,354 | 34 / 34 |

三挂载共 90 次空载访问。浏览器仅请求本地显示字体，空载 JavaScript 未载入 React、PDF 引擎、QR、HarfBuzz、嵌入字体或 Worker。响应保留 `worker-src 'self'` 与 `connect-src 'none'`，HTML 无内联样式块或外部样式表。12 次 `?mode=advanced` 实机访问逐一比对了首操作前后的 5 个原生节点。24 份实际下载的英中 PDF 均可回读，每次英文导出后仍无 CJK 请求，第一次中文导出才加载一个本地 CJK 脚本。浏览器的 fetch、XHR、WebSocket 和外联次数均为 0。另比较了 A13 与本版英阿首页的桌面及移动快照，270 个控件和 4,686 个 DOM 事件的内容、几何与绘制属性一致。[三挂载汇总](../../test-results/p2-core-evidence/7aa0b85b2ece/matrix-recount.json) · [原生 DOM 对比](../../test-results/p2-core-evidence/7aa0b85b2ece/idle-equivalence.json) · [多级子路径实际操作](../../test-results/p2-core-evidence/7aa0b85b2ece/actions-nested.json)

## 全量 Edge、保留的失败和恢复状态

Microsoft Edge 124.0.2478.80 使用单工作进程、零自动重试，12 个分片顺序运行。原 312 个测试身份全部匹配，新加 6 个。桌面 1440×900 与移动 390×844 各有 159 份独立通过记录。按 318 份通过记录累计，监测到 31,083 个本地请求、1,678 次任务 Worker，外联、WebSocket、控制台或页面错误、横向溢出均为 0。[A13 身份基线](../../test-results/p2-core-evidence/qa-baseline.json) · [318 个场景与运行回执](../../test-results/p2-core-evidence/7aa0b85b2ece/browser-recount.json)

第 9 片首轮 25/26 通过。M23 移动英文场景迁移旧预设并切到 Fill 后，Edge 在读取预览画布时报告 `Page crashed`，收尾读取页面宽度时报告 `Target crashed`。未确定崩溃原因。同一提交和参数下，单案执行 5.3 秒通过，随后包含该案的完整分片 26/26 通过。其余 11 片首轮全部通过。[首轮原始日志](../../test-results/p2-core-evidence/7aa0b85b2ece/edge-shard-9.log) · [单案复验](../../test-results/p2-core-evidence/7aa0b85b2ece/edge-cases-m23.log) · [整片复验](../../test-results/p2-core-evidence/7aa0b85b2ece/repeat1-edge-shard-9-results.json)

最后恢复了根挂载默认构建，254 个发布文件与同一候选的首次默认构建逐字节相同。本地 4187、4193、4194、4196 端口均已关闭。主目录 24 个 CSS 共 156,523 字节，各文件的磁盘 SHA-256 和 Git blob 均匹配 `362a236`。fixture 属性文件的 Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。[恢复后的文件指纹](../../test-results/p2-core-evidence/7aa0b85b2ece/dist-restored.json) · [最终保护项](../../test-results/p2-core-evidence/7aa0b85b2ece/protection-final.json)


## 主分支清理

独立验收提交 82b45451a616d47a72dc16dfc6277a6d19f0b55d 已快进至 main。四个临时工作树、对应分支和专用目录已清理。默认 / 构建复验通过，工作台冷入口为 4102 B raw / 1782 B gzip。24 份 CSS 的物理字节与 Git blob 均与基线一致，fixture 属性的 Git blob 仍为 16687c743d52cd6832cb834023e0b8160b38bf1e。 [清理凭据](../../test-results/p2-core-evidence/lead-worktree-cleanup.json) · [默认构建复验](../../test-results/p2-core-evidence/lead-final-verify.log)

ArabiForm v4.2.0 的 P2-Core 已验收，可交接 P2-UI。

# ArabiForm v4.1.0 · A13-Infra 独立验收

**2026-12-01，本地 A13-Infra 通过。** 最终产品提交为 `cef7c5607ad8fe4dff042a4845dfbc4008bc028f`。最重的 SmartBio 入口为 **234,596 B 原始、73,993 B gzip**，距 gzip 硬上限还有 **7 B**。312 个 Edge 测试身份逐一关联到真实通过记录，其中最终版本 74 个、前次冻结版未受本次修正影响的 238 个。两个子路径另在最终版本各通过 28 项。[独立总账](../../test-results/a13-evidence/qa-main/cef7c5607ad8/independent-recount.json) · [逐例身份、提交与运行文件](../../test-results/a13-evidence/qa-main/cef7c5607ad8/browser-case-index.json)

## 入口大小与冷启动

基线取本轮对 `10c73d95b04cf3c64bac07334a12465d73922be8` 的原生构建。最终大小由 Node 24.22.1 从 Vite manifest 和实际交付脚本分别沿静态导入求和，并与 HTTP 返回的字节核对。每种挂载均保留 15 个 canonical。[同轮基线](../../test-results/a13-evidence/baseline-matrix.json) · [最终闭包和编译成员](../../test-results/a13-evidence/qa-main/cef7c5607ad8/matrix-nested.json)

| 挂载 | 原始 B，前 → 后 | gzip B，前 → 后 | 节省原始 / gzip B |
|---|---:|---:|---:|
| 默认 `/` | 247,918 → 234,547 | 77,447 → 73,971 | 13,371 / 3,476 |
| Pages `/arabiform/` | 247,956 → 234,578 | 77,456 → 73,988 | 13,378 / 3,468 |
| SmartBio `/tools/arabiform/` | 247,974 → 234,596 | 77,465 → 73,993 | 13,378 / 3,472 |

三个实测 gzip 降幅均低于方案预估的约 3.8–5.5 kB，三个最终值均符合 74,000 B 上限。Pages 的元数据使用 `https://otiapois.github.io`，SmartBio 使用 `https://www.smartbiocreator.top`。两个子路径和显式非占位 origin 的根挂载均通过 `--strict-origin`。真实 M31 子路径测试加载 PDF worker、绘制阿语印章，并打开下载的四页打印 PDF。恢复默认构建后，245 个文件的 SHA-256 与最终提交的首次默认构建逐个相同。[Pages 发布检查](../../test-results/a13-evidence/qa-main/cef7c5607ad8/verify-pages.log) · [SmartBio 发布检查](../../test-results/a13-evidence/qa-main/cef7c5607ad8/verify-nested.log) · [默认恢复](../../test-results/a13-evidence/qa-main/cef7c5607ad8/dist-restored.json)

生产者按实施顺序记录了 AF-1 的 Pages 247,715 / 77,353 B，以及 AF-2 至 AF-5 默认挂载的 247,006 / 77,018、246,066 / 76,801、244,832 / 76,512、244,913 / 76,563 B。此时 gzip 仍超标。随后把填表子树预渲染到原有容器，在首次操作时接管真实节点。App 与默认展开的 More Tools 保持在入口。文件选择器先以可操作 HTML 出现，FilePicker 的 React 实现在激活后下载。最终 App 使用六个独立 lazy 声明，CLI、提取器和其他工具可各自打开。原 M14、M18、M33、M35 的首开请求断言保留。[分步实测](../../test-results/a13-evidence/producer/wt-a13-slim/af-entry-sizes.txt) · [最终实际请求与模块来源](../../test-results/a13-evidence/qa-main/cef7c5607ad8/after-action-proof.json)

最终 Edge 在 15 页、三个挂载、两种视口共冷启 90 次。360 个本地请求包括 90 份 HTML、90 份打包 CSS、126 次本地显示字体和 54 次入口脚本。空载时 PDF、HarfBuzz、QR、PDF 嵌入字体 JS 和 worker 请求均为 0。响应 CSP 保留 `worker-src 'self'` 与 `connect-src 'none'`。默认英阿工作台在 1440×900 和 390×844 共核对 270 个控件，排除已登记的七种非视觉事件标记后，DOM、几何和所测绘制属性均与 v4.0 相同。[冷请求](../../test-results/a13-evidence/qa-main/cef7c5607ad8/cold-default.json) · [四组 DOM 与几何对照](../../test-results/a13-evidence/qa-main/cef7c5607ad8/idle-equivalence.json)

单开 CLI 实际只取一个 6,587 B 原始、3,057 B gzip 的脚本。之后刻意延迟填表 JS，再选择 PDF、重复选择名单、导入预设和修改文件名，四个组合分别取到 89–91 个唯一 JS，另有一个 1,327,591 B 的 PDF worker。原始控件、文件、焦点、文件名、已展开的 details 与 CLI 输入在接管时延续。真实请求对照编译成员证明 Extract 下载的是 PdfExtractor，Statement 与 Extract 来回切换保留原控件。[激活序列、哈希与字节](../../test-results/a13-evidence/qa-main/cef7c5607ad8/after-action-proof.json)

## 计算器、备份与成品

HRSD 公布的《劳动法》第 85 条规定，普通主动辞职且连续服务满两年至整五年时，取得基础补偿的三分之一。超过五年而未满十年时取三分之二。以月薪 6,123.45 SAR、2021-01-01 入职独立计算，2026-01-01 离职为 **5,102.88 SAR**，下一天为 **10,216.93 SAR**。最终浏览器导出的两份 PDF 均逐字段读回相应金额、日期和阿语大写。员工姓名、编号保持空白。整五年有英阿双语说明。内置结算样本第一行的日期也是整五年，工资 5,000 SAR 对应 4,166.67 SAR。[HRSD 第 84–85 条](https://www.hrsd.gov.sa/en/%D8%B9%D9%84%D8%A7%D9%82%D8%A7%D8%AA-%D8%A7%D9%84%D8%B9%D9%85%D9%84) · [整五年 PDF](../../test-results/a13-evidence/qa-main/cef7c5607ad8/eosb-2026-01-01.pdf) · [多一天 PDF](../../test-results/a13-evidence/qa-main/cef7c5607ad8/eosb-2026-01-02.pdf)

EOSB、Hijri 和 Nitaqat 的有效结果旁均可直接下载一行 CSV。编辑输入后清除旧操作，交接数据由 sessionStorage 读取一次即删除，刷新可回到同一挂载的来源工具。Hijri 的备份字节严格为 `GregorianDate\n2024-03-12\n`。送货单的 DeliveryNo、ItemCode 初次导出为空。提示按钮能打开并聚焦行编辑器，补入单号和货号后再导出可读回。恢复依赖扩展列的草稿时，重做相同 Hijri 交接，再加载草稿可还原 QA-00123。[下载、编辑和草稿回放](../../test-results/a13-evidence/qa-main/cef7c5607ad8/supplement-proof.json) · [最终子路径浏览器结果](../../test-results/a13-evidence/qa-main/cef7c5607ad8/edge-nested-results.json)

Nitaqat 的两个规划例分别得到 5 ÷ 20 = 25.00% 和 7 ÷ 22 ≈ 31.82%，与 30% 目标比较使用未舍入值。页面保留独立估算说明及 HRSD / Qiwa 官方核验途径。采购单 PDF 真实读取 PO-00123 / 1250.50 SAR、PO-00007 / 23.015 KWD。工资单 PS-00123 保留员工编号 00123，以 6000.00 + 1500.00 + 500.00 − 用户输入的 GOSI 585.25 − 14.75 得到 7400.00 SAR。2024-03-11 对应表格回历 ١ رمضان ١٤٤٥ هـ，文案注明可能相差一天。SEO 展示值与导出成品匹配。[模板、计算器与 PDF 验证](../../test-results/a13-evidence/qa-main/cef7c5607ad8/edge-pages-results.json)

EOSB 三问、Nitaqat 四问、采购工资单四问的可见文案与 FAQPage JSON-LD 逐字相同，后两页描述分别为 107、131 个字符。Nitaqat 原始 HTML 为 10,825 / 11,195 / 11,259 B，各挂载入口均为 8,321 B。采购工资单页面入口 JS 为 0 B，静态页面的样式来自本地打包 CSS，内联 style 标签与外部样式表均为 0。A11 比例仪表的 `--ratio`、`--target`、`data-band`、复制成功与失败的 `data-copied` 状态，以及图库的 5/2/1 列均在原生 Edge 核对。[SEO 与 FAQ 对照](../../test-results/a13-evidence/qa-main/cef7c5607ad8/landing-copy-proof.json) · [图库和复制状态](../../test-results/a13-evidence/qa-main/cef7c5607ad8/supplement-proof.json)

## 测试覆盖与原始失败

- **计算与 PDF。** 冻结 `d9d1def42e8533f9db863a0199e36fc871649f80` 的完整 Vitest 通过 52 文件、518 项。完整单测和单独 fuzz 均以种子 1243704626 接受 89,001 个样本，0 丢弃、0 属性失败，AST 配额独立复算相同。118 份核心源文件的 AST 边界检查得到 `CORE_SCAN=0`。PyMuPDF 1.26.7 以 4× 校验 123 例、648 个带墨迹控件。边缘裁切和允许控件外的像素变化均为 0，十种 MENA 模板各两行的预览、可编辑与打印像素一致。最终版本逐一核对相同的 Core、相关脚本、测试、补充字体和 PDF 输入，重新执行 typecheck、41 份 fixture 比对及 9 文件、44 项 Web/发布单测。早期沙箱曾拒绝 Vitest 写入 D 盘临时目录，同提交原生边界单测通过。[复用依据](../../test-results/a13-evidence/qa-main/cef7c5607ad8/evidence-reuse.json) · [像素实物](../../test-results/a13-evidence/qa-main/d9d1def42e85/pixels-manifest-verification.json) · [fuzz 配额](../../test-results/a13-evidence/qa-main/d9d1def42e85/fuzz-count.json) · [最终 Web 单测](../../test-results/a13-evidence/qa-main/cef7c5607ad8/web-release.log)
- **首开与回归修正。** 最初 SmartBio 三项失败源于同一文件名同时出现在来源、队列和选中输出。测试改为查找来源面板的精确文件名后通过。随后 M18 首开 CLI 测到五个额外脚本，M33/M35 打开 Statement 或 Ledger 时实际取到了提取器。最终首开各自对应真实模块。M34 的旧版独立英语桌面曾记录 4,185 ms。阶段观测显示后台和弹窗画布同时完成。最终修正仅在弹窗首次加载专用合成样本时延迟后台文档，第一次关闭后释放，重开和早关闭均经新用例验证。普通 Fill 的四种组合与前版相比，已填几何、画布尺寸与墨迹计数、两次下载 ZIP 内所有 PDF 的 SHA-256 均相同。[原始出错的子路径](../../test-results/a13-evidence/qa-main/d9d1def42e85/edge-nested-results.json) · [旧版 M34 独立失败](../../test-results/a13-evidence/qa-main/872ab4655b46/edge-timed-en-desktop.log) · [分阶段观测](../../test-results/a13-evidence/qa-main/872ab4655b46/m34-paired-phase-profile.json) · [普通 Fill 对照](../../test-results/a13-evidence/qa-main/cef7c5607ad8/ordinary-preview-parity.json)
- **原生 Edge 124.0.2478.80。** 872ab465 首轮 307/310。M26 英语桌面和 M34 英语手机分别发生一次渲染进程崩溃，M34 英语桌面记录 3,483 ms。完整第 5 片复验中阿语桌面也超过 3,000 ms。普通第 11 片复验另有 M31 手机英阿复选框对比度 1。最终普通 Fill 四组原检查通过，英语可见控件最低对比度 3.442、阿语 3.206。最终 M34 四组原用例分别在新进程运行，按英语桌面、阿语桌面、英语手机、阿语手机依次为 **1,949、1,779、1,633、1,814 ms**。最终阿语桌面首轮通过时间断言后在后台画布采样时崩溃，上述 1,779 ms 来自同 SHA、同断言的一次完整替代。崩溃原因未确定。[前版初次第 4 片](../../test-results/a13-evidence/qa-main/872ab4655b46/edge-shard-4-results.json) · [前版第 5 片复验](../../test-results/a13-evidence/qa-main/872ab4655b46/repeat-edge-shard-5-results.json) · [前版手机对比度原始记录](../../test-results/a13-evidence/qa-main/872ab4655b46/repeat-edge-shard-11-results.json) · [最终 AR 桌面首次记录](../../test-results/a13-evidence/qa-main/cef7c5607ad8/edge-timed-ar-desktop-results.json) · [同版本完整替代](../../test-results/a13-evidence/qa-main/cef7c5607ad8/replacement-edge-timed-ar-desktop-results.json)
- **312 个身份的计数口径。** 最终提交与 872ab465 之间共改三份 Web 源文件及一份 E2E 文件。最终提交实测四个独立 M34、两片固定余集各 21 项、普通 Fill 四项及 34 项关联回归。对重叠测试只取一份明确回执，最终提交计 74 个不同身份。另 238 个沿用 872ab465 的未受影响成功记录。完整保留 v4.0 的 302 个原身份，两种视口各 156 个。被计入的 312 份记录共 30,110 个本地请求，外连、WebSocket、浏览器与非预期 HTTP 错误、横向溢出、自动重试及跳过均为 0。4187、4193、4194、4196 端口均已关闭。[最后变动范围与消费者](../../test-results/a13-evidence/qa-main/cef7c5607ad8/recovery-delta.json) · [分片、时间门及跨版本覆盖](../../test-results/a13-evidence/qa-main/cef7c5607ad8/browser-coverage.json)

24 份源 CSS 共 156,523 B，磁盘字节数、SHA-256 和 Git blob 与 v4.0 基线逐份相同。63 B 的 `fixtures/.gitattributes` 保留 Git blob `16687c743d52cd6832cb834023e0b8160b38bf1e`，磁盘 SHA-256 为 `ae9ffd9ead7fb974cdd02e20058d126d6b789349f82a3592cc1313db5dbb6f47`。包和锁文件版本均为 4.1.0，英阿与中文 README 已同步。本报告链接的原始回执保存在主工作区 Git 忽略的 `test-results/a13-evidence`。本次交付范围为本地 A13-Infra，发布和线上验收归后续阶段。[受保护文件证明](../../test-results/a13-evidence/qa-main/cef7c5607ad8/protected-and-article85.json)


## 主分支收口

独立验收提交 a8b3d5ec07062a40ede4cc63aebf13624ec9b01e 已快进至 main。四个临时工作树、对应分支和专用目录已清理。默认 / 构建复验通过，最重入口为 234547 B raw / 73971 B gzip。24 份 CSS 的物理字节与 Git blob 均与基线一致，fixture 属性的 Git blob 仍为 16687c743d52cd6832cb834023e0b8160b38bf1e。 [清理凭据](../../test-results/a13-evidence/lead-worktree-cleanup.json) · [默认构建复验](../../test-results/a13-evidence/lead-final-verify.log)

ArabiForm v4.1.0 的 A13-Infra 已验收，可交接 A13-UI。

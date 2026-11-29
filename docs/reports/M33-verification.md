# M33 · ArabiForm v3.3.0 独立验收

ArabiForm v3.3.0 本地验收通过。打开工作台的 **Itemized Statement Pack**（阿语界面为 **حزمة كشوف مفصّلة**），可从演示或本地 CSV/XLSX 生成双语对账单。27 条演示明细保留为 3 份单据、4 页，三种币种金额独立复算一致，四倍实绘裁切像素为 0。最终 Edge 250/250 通过，既有 242 场全部保留。固定种子接受 70,946 例，0 丢弃、0 失败。初次验收发现的对比度取样错位已修正并从完整套件重验。[逐门禁与实物复算](../../test-results/m33-evidence/qa-main/formal-summary.json)

## 验收版本与输入

正式验收从干净的本地主分支 `b211e2d35820a20fbd91302cb631751affb9800c` 启动，M32 对照提交为 `7a45e10e83f224e582a30681fc4e9e90e7cc6ad7`。各项串行门禁启动前核对版本和工作区状态，成功完成后再核对一次。使用已有依赖、本机 Node.js 24.22.1 和 PyMuPDF 1.26.7，缓存、临时配置、输出及验收工作树均在 D 盘。五份旧像素输入来自 ArabiForm 已保存的文件，与既有 SHA-256 清单逐一相符。[冻结版本](../../test-results/m33-evidence/lead-frozen-main.json) · [原始输入清单](../../test-results/m33-evidence/qa-main/pinned-inputs.json)

类型检查通过，Vitest 在 43 个文件中执行 391 项测试，全部通过。单独用固定种子 `1243704626` 运行 102 个属性，共接受 70,946 例，丢弃 0 例，失败 0 例。按名称逐项对照，M32 的 100 个属性全部保留。新增的 2,200 例核对舍入、币种及 1–40 行的排版，450 例检验同一单据内的父信息冲突，两个属性的超时上限均为 180 秒。[单测](../../test-results/m33-evidence/qa-main/unit.log) · [逐项 fuzz 记录](../../test-results/m33-evidence/qa-main/fuzz.log)

生成器的 37 个既有夹具逐字节复现。新增演示 CSV 单独按原始字节核对，SHA-256 为 `d99c7250341594029cc2a5b6e89f60cb8658b4cc056a0039647b8b234bb49c59`。仓库的 CI、Pages 工作流、第三方声明、字体和夹具属性文件与基线相同。夹具属性 Git 对象为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，M34 任务书仍为 `f67b60b91e0c39c5b399de193adf36a83edd82b1`。[夹具回执](../../test-results/m33-evidence/qa-main/fixtures.log) · [冻结范围](../../test-results/m33-evidence/lead-frozen-main.json)

## 从原名单复算交付金额

用真实 Node 子进程运行 `--mode statement-pack --roster fixtures/m33/synthetic-bilingual-statements.csv --group-key "Document ID" --currency-col Currency`，分别输出彩色和 `--monochrome-print` 归档。两次均退出 0，各交付一份 ZIP、一份四页合并 PDF 和一份未签名的 JSON 清单。独立用 Python 的十进制数从原 CSV 读取数量、单价和税率，每行先将净额四舍五入到分，再按该净额计算并四舍五入税额。逐行核对印刷品中的金额、商品编码和原名单行，再按币种分别汇总。[原始名单](../../fixtures/m33/synthetic-bilingual-statements.csv) · [独立计算与实物验法](../../test-results/m33-evidence/qa-main/cli-proof.py) · [实际 CLI 回执](../../test-results/m33-evidence/qa-main/cli-native/receipt.json)

| 单据 | 行数 | 页数 | 币种 | 小计 | 税额 | 总计 |
|---|---:|---:|---|---:|---:|---:|
| 00123 | 24 | 2 | SAR | 444.72 | 33.36 | 478.08 |
| 00007 | 2 | 1 | AED | 125.00 | 0.00 | 125.00 |
| 00042 | 1 | 1 | USD | 42.50 | 0.00 | 42.50 |

`00123` 每行 1.5 × 12.35 的净额舍入到 18.53，7.5% 税额为 1.39，行合计为 19.92。ZIP 的实际成员名、字节长度、SHA-256、原始行号和合并页次均与清单一致。三个负例各只改一格，分别将同一单据的第二条币种由 SAR 改成同样受支持的 USD，将数量改成 −1，以及将单价改成文字。三次均退出 2，输出目录均为空；诊断准确指向源文件第 3 行。[五次调用、标准错误及目录检查](../../test-results/m33-evidence/qa-main/cli-native/invocations.json)

## 四倍印刷像素

旧套件的 99 个样本逐项保留。pdf-lib 读回 99 份填充结果并拒绝 4 份受保护输入；PyMuPDF 4× 检查 296 个含墨迹的控件，发现 0 个裁切像素、0 个映射框外变化像素。M33 另验 3 份单据、27 行、4 页和 336 个实际绘字区域。离文字框边最近的墨迹仍留出 2 个四倍像素，裁切及框外变化均为 0。带变音符号及去掉变音符号的对照区域相差 6,429 个像素，跨行描述、双语续页表头和两端页码均得到保留。[旧样本与 M33 分项结果](../../test-results/m33-evidence/qa-main/pixels-manifest-verification.json)

CLI 证据另从彩色及黑白 ZIP 直接打开 PDF。每份成员和对应合并页均为无表单控件的 A4 页面，两个输出在 4× 下逐像素相同。黑白四页的非中性 RGB 像素和 RGB 绘色操作符均为 0。逐页读回独立的英阿 UTF-16 `/ActualText`，再分别测每侧页脚的可见墨迹。人工打开 `00123` 两页，首页显示第 1–19 行，次页从第 20 行接到第 24 行并显示三项金额。两页左侧分别显示 “Page 1 of 2” 与 “Page 2 of 2”，右侧阿语页码对应且清晰。[彩色逐页实物](../../test-results/m33-evidence/qa-main/cli-native/color-proof.json) · [黑白逐页实物](../../test-results/m33-evidence/qa-main/cli-native/monochrome-proof.json) · [首页](../../test-results/m33-evidence/qa-main/cli-native/color-00123-page-1.png) · [续页](../../test-results/m33-evidence/qa-main/cli-native/color-00123-page-2.png)

## 静态发布与两种子目录

| 生产构建 | 最大入口原始字节 | gzip 字节 | 逐页检查 |
|---|---:|---:|---|
| 默认 `/` | 256,487 | 79,683 | [默认包](../../test-results/m33-evidence/qa-main/verify-default-snapshot.json) |
| `/`，严格来源 `https://arabiform-qa.test` | 256,487 | 79,683 | [严格来源](../../test-results/m33-evidence/qa-main/verify-strict-snapshot.json) |
| `/arabiform/`，严格来源 `https://otiapois.github.io` | 256,525 | 79,691 | [Pages 子目录](../../test-results/m33-evidence/qa-main/verify-pages-snapshot.json) |
| `/tools/arabiform/`，严格来源 `https://www.smartbiocreator.top` | 256,543 | 79,692 | [两层子目录](../../test-results/m33-evidence/qa-main/verify-nested-snapshot.json) |
| 恢复默认 `/` | 256,487 | 79,683 | [恢复后的默认包](../../test-results/m33-evidence/qa-main/verify-restored-snapshot.json) |

各包均通过既有的严格门限，原始入口小于 258,000 字节、gzip 小于 80,500 字节，也符合本轮 268,000 / 83,500 字节要求。五个可索引页面的 canonical 与 sitemap 逐一对应，robots 指向当前来源的 sitemap，生产 CSP 保持 `connect-src 'none'`。子目录的 404 静态回退页带 `noindex`。严格来源检查对仍含 `arabiform.example` 的默认包按预期退出 1。[占位域拒绝日志](../../test-results/m33-evidence/qa-main/verify-strict-negative.log)

两种子目录各在桌面与手机完成 18 个实机场景，分别记录 944 次请求。请求全部留在各自挂载路径，外部请求、浏览器错误、WebSocket 和水平溢出均为 0。M31 使用真实 PDF Worker 完成引导、示例导出、修改与印章；首次 ZIP 下载在 2.58–3.81 秒内完成。M33 在相同子目录完成双语工作台、换页、本地 CSV/XLSX 及三种文件下载。第二种挂载实测结束后 0.52 秒启动默认构建；恢复包五条路由的入口 SHA-256 均与首轮默认包一致，再开始全量 Edge 检查。[一级挂载实测](../../test-results/m33-evidence/qa-main/edge-pages-results.json) · [两层挂载实测](../../test-results/m33-evidence/qa-main/edge-nested-results.json) · [恢复时间](../../test-results/m33-evidence/qa-main/build-restored.json)

公开 Pages 地址在 2026-11-29 11:18:13 UTC 的无凭据 HEAD 请求中返回 HTTP 200。该记录确认当时可达，线上所用版本未核验。本报告的 M33 功能和印刷数据来自本地冻结构建。[公开地址回执](../../test-results/m33-evidence/public-pages-head.json)

## 首轮 Edge 失败及取样修复

原冻结版首次完整运行 250 场，249 场通过。唯一失败的是桌面阿语 M26 的 v13 预设恢复场景。原生控件的对比度截图等待约 15 秒，重试期间目标始终不可见。失败报告保留了 DOM 快照，未记录该隐藏节点身份。主线将这次完整运行的日志、截图及逐场记录单独保留。[首轮完整结果](../../test-results/m33-evidence/qa-main/first-edge-b211e2d/edge-results.json) · [失败断言及页面快照](../../test-results/m33-evidence/qa-main/first-edge-b211e2d/runtime/m26-validation-M26-ar-v13--d19d8--unmapped-roster-only-rules-desktop/error-context.md)

在同一提交、同一默认包和同一桌面视口，原场景单独复跑通过。解开 trace 核对 7 次原生控件截图，只有前 2 次截到了复选框。其余 5 次截到折叠标题、下拉框、搜索框、填充按钮、提取按钮。原校验保存可聚焦控件在整页的序号，到截图时再次查找；异步渲染的 PDF 控件会改变后续位置。这个通过结果可以证明取样错位，首轮超时的具体隐藏目标仍未知。[原版实际定位结果](../../test-results/m33-evidence/qa-main/edge-m26-original-trace-summary.json) · [原始 trace](../../test-results/m33-evidence/qa-main/edge-m26-focus-runtime/m26-validation-M26-ar-v13--d19d8--unmapped-roster-only-rules-desktop/trace.zip)

第二次冻结 `8a9329a91c963c1216436f073d8171932085316e` 与原提交只差 `tests/e2e/m10-accessibility.ts`。修复把同次测量的实际 DOM 节点保留到截图。类型检查及原 M26 专项均通过；新 trace 显示实测 4 个复选框、1 个滑块、2 个单选按钮并截图 7 次，文字、控件边界、焦点环仍按 4.5∶1、3∶1、3∶1 的原门限判断。该场景最低实测分别为 5.65∶1、3.21∶1、5.88∶1。生产文件和默认构建保持逐字节一致。[第二次冻结范围](../../test-results/m33-evidence/lead-e2e-freeze.json) · [修复后七次取样](../../test-results/m33-evidence/qa-main/edge-m26-repaired-trace-summary.json) · [完整 trace](../../test-results/m33-evidence/qa-main/harness-edge-m26-focus-runtime/m26-validation-M26-ar-v13--d19d8--unmapped-roster-only-rules-desktop/trace.zip)

## 最终桌面与手机 Edge

Microsoft Edge 124.0.2478.80 在 1440 × 900 和 390 × 844 各通过 125 场，单 worker 串行，重试、跳过、失败均为 0。用文件、标题、测试 ID 和项目标识对照 M32 实际通过记录，原有 242 场全数保留，新增 8 场为 M33 英阿演示及 CSV/XLSX 实际操作。250 份逐场记录共观测 18,994 次同源请求，外部 HTTP 请求、WebSocket、HTTP 错误、控制台及页面错误、水平溢出均为 0。五条路由在两种视口空载时都只请求一个入口 JS，英语和阿语工作台空载的 PDF、QR、字体处理、HarfBuzz、M33 专用脚本均为 0。测试结束后回查，4187 端口已关闭。[完整结果](../../test-results/m33-evidence/qa-main/edge-results.json) · [新旧 ID 对照](../../test-results/m33-evidence/qa-main/e2e-list-parity.json) · [逐场网络和布局](../../test-results/m33-evidence/qa-main/runtime/)

演示把单据 00123 从第 1 页切换到第 2 页，画布哈希随之改变，再切回来复现原哈希。上传测试切换可见的 XLSX 表页，发现同一单据内的币种冲突时清掉旧预览及下载入口，切回有效表页后恢复正确输出。默认与两个挂载包共产生 36 套真实下载；解开实际 ZIP 并比对清单，60 份成员、72 页与各自的合并 PDF 在 4× 下逐像素相同。默认构建三种来源分别覆盖演示、上传 CSV、黑白 XLSX。[浏览器下载及逐页像素](../../test-results/m33-evidence/qa-main/formal-summary.json) · [英阿浏览器验法](../../tests/e2e/m33-statement-pack.spec.ts)

对比度取自修复取样后的默认构建。M33 的四个英阿演示中，文字最低为 5.65∶1，控件边界最低为 3.21∶1，焦点环最低为 5.88∶1，均达到对应 AA 对比度要求。实际打开三张原尺寸截图，英阿桌面各显示三个下载动作、00123 的第二页和 SAR 478.08 合计；390 像素阿语手机仍能同时看见三项金额、翻页按钮及完整第二页。交付图与最终根路径运行的 SHA-256、dHash 分别相符。[英文桌面](screenshots/m33/desktop-m33-statement-en.png) · [阿语桌面](screenshots/m33/desktop-m33-statement-ar.png) · [阿语手机](screenshots/m33/mobile-m33-statement.png) · [截图字节及视觉指纹](../../test-results/m33-evidence/qa-main/screenshot-parity.json)

本轮两项复盘已写回现有代码标准，分别覆盖惰性工具新增的翻译引用，以及页面异步渲染后原生控件截图的身份保持。[复盘](../../LESSONS.md) · [代码标准](../code-standards.md)

## 主线收尾

四个已合入的 D 盘工作树、临时分支和专用目录已移除，预览端口 4187 和 4193 已关闭。Git 仅登记主工作树。M34 任务书和样本属性通配规则通过原始 Git 对象核验。两种挂载实测后已恢复默认根路径构建，收尾时再次通过发布校验。最终 Edge 的冻结提交之后只加入了报告、截图和复盘。 [原始结果复算](../../test-results/m33-evidence/lead-frozen-recount.json) · [工作树清理](../../test-results/m33-evidence/lead-worktree-cleanup.json) · [默认生产包复验](../../test-results/m33-evidence/lead-final-default-release.log)

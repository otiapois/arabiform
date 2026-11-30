# ArabiForm v4.0.0 · A11-Infra 独立验收

2026-11-30，冻结主线 `673a1676ca5e4898b21a0d4891dd9863e92ecfd7` 通过本地基础设施验收，可以交给 Claude Opus 5.5 负责 A11-UI 美术指导、Gemini 执行。302 个 Edge 用例、87,471 个固定种子样本和 123 个 PDF 像素案例通过。首轮第 5 分片发生过一次 Edge 页面崩溃，同一用例单跑及整片复验均通过，原因未确定。本次结论覆盖本地构建与运行，发布及线上验收归 A11-QA。[独立复算](../../test-results/a11-evidence/qa-main/673a1676ca5e/independent-recount.json) · [崩溃与复验记录](../../test-results/a11-evidence/qa-main/673a1676ca5e/edge-renderer-incident.json)

## 计算器、模板与命令行成品

- Nitaqat 的合成名册计得沙特员工加权数 8.9999、其他员工 15.2500。用分数 `89999/242499` 独立复算，显示结果为 37.11%。另测 1 名沙特员工、5 名其他员工，显示 16.67%，精确值仍低于 16.67% 的规划目标。切换目标能改变判断，非法人数、权重、目标及零分母均退出 2，未写文件。实际 CSV 和 PDF 都含英阿双语独立估算提示。HRSD 的官方流程在 Qiwa 选择经济活动，并录入员工人数。[CLI 计算](../../test-results/a11-evidence/qa-main/673a1676ca5e/cli-native/nitaqat-exact.stdout) · [官方服务说明](https://www.hrsd.gov.sa/en/ministry-services/services/%D8%AD%D8%A7%D8%B3%D8%A8%D8%A9-%D9%86%D8%B7%D8%A7%D9%82%D8%A7%D8%AA)
- 使用原生 CLI 生成采购单和工资单，分别填入 CSV 和文本单元格 XLSX，再从 ZIP 中逐字段读取 PDF。采购编号保留 `PO-00123` 和 `PO-00007`。工资单保留员工编号 `00123`、`00007`。按输入的基本工资、住房、交通、GOSI 和其他扣款复算，净薪分别为 **7,400.00 SAR** 和 **900.000 OMR**。阿语金额大写和回历与预期原文相符。超精度金额和负净薪阻止严格导出。手工填入的旧净薪和旧大写被正确重算，遮蔽 GOSI 后净薪和大写字段也被遮蔽。[原生 PDF 字段与成品哈希](../../test-results/a11-evidence/qa-main/673a1676ca5e/cli-native/cli-readback.json)
- 共运行 23 次原生 CLI 或 Shell 命令。Git Bash、Windows PowerShell 5.1 均执行 Core 生成的原始配方。PowerShell 测试进程另外转交 Node 退出码。实际 ZIP 内文件名为 `راتب PS-00123-0001.pdf`，两种派生字段和值均正确。指定不匹配币种时退出 2。七种含分隔符、换行或弯引号的设置被拒绝。PATH 与标准安装目录均未找到 PowerShell 7，其运行结果未验证。[两种 Shell 的配方、输出与退出码](../../test-results/a11-evidence/qa-main/673a1676ca5e/cli-native/cli-readback.json)

## PDF 与固定种子回归

PyMuPDF 1.26.7 以 4× 渲染全部 123 例，完整保留旧 118 例，新增两张采购单、两张工资单及一份 Nitaqat 摘要。10 种 MENA 模板各两行，预览、可编辑和打印成品逐像素一致。648 个带墨迹控件的裁切像素和允许区域外的差异像素均为 0。另行只改成品副本的 `OrderNo /V` 为 `QA-CHANGED`，正式像素检查器读回该值并针对期望值 `PO-00123` 报错。[像素清单](../../test-results/a11-evidence/qa-main/673a1676ca5e/pixels-manifest-verification.json) · [负对照记录](../../test-results/a11-evidence/qa-main/673a1676ca5e/cli-native/cli-readback.json)

118 份 Core 源文件的 TypeScript AST 扫描得到 `CORE_SCAN=0`。类型检查、41 份 fixture 重生成比对和完整 Vitest（52 个文件、515 个测试）通过。单独再跑 fuzz，种子 1243704626，119 个属性保留了原有 115 个属性身份。按源码调用配额与模板 ID 数独立复算，完整单测和单独 fuzz 均为 87,471 接受、0 丢弃、0 失败。[Core 扫描](../../test-results/a11-evidence/qa-main/673a1676ca5e/core-scan-proof.json) · [完整单测](../../test-results/a11-evidence/qa-main/673a1676ca5e/unit.log) · [配额与身份清单](../../test-results/a11-evidence/qa-main/673a1676ca5e/fuzz-count.json)

## 挂载、冷启动与真实浏览器

| 构建挂载 | 最重入口 JS 原始字节 | gzip 字节 |
|---|---:|---:|
| 默认 `/`，含显式 origin 复核 | 247,918 | 77,441 |
| Pages `/arabiform/` | 247,956 | 77,460 |
| SmartBio `/tools/arabiform/` | 247,974 | 77,466 |

每个挂载实际构建后核对了 15 个页面的 HTTP 响应、唯一 canonical、站点地图、FAQPage、SoftwareApplication、评分与支付链接，以及 CSP 的 `connect-src 'none'` 和 `worker-src 'self'`。两个新增阿语 RTL 页面均从首页两次点击到达。Nitaqat 首屏只载入 8,082 B 的独立脚本（gzip 3,260 B），采购工资单指南首屏 JS 为 0 B。90 次冷启动共 360 个本地请求，其中 90 次为打包 CSS，126 次为本地 Noto 显示字体。未发现内联 `<style>`、外部样式表，或空载时请求 PDF、HarfBuzz、QR 与纯计算引擎。两个子路径的真实交互分别 8/8 通过。恢复默认构建后，240 个文件的 SHA-256 与首次默认构建逐一一致。[页面与 JS 闭包](../../test-results/a11-evidence/qa-main/673a1676ca5e/independent-recount.json) · [计算引擎冷启动复核](../../test-results/a11-evidence/qa-main/673a1676ca5e/calculator-idle-proof.json) · [默认构建文件哈希](../../test-results/a11-evidence/qa-main/673a1676ca5e/restored-dist-sha256.json)

Microsoft Edge 124.0.2478.80 按六个分片串行运行，每片 1 个 worker、Playwright 重试数为 0。验收集合中 1440×900 和 390×844 各 151 项，旧 294 个身份全部保留，新增 8 个。逐例核对 302 份运行记录、28,170 个本地 HTTP 请求，外连、WebSocket、浏览器报错、横向溢出、跳过及重复身份均为 0。端口 4187 已关闭。[分片与身份](../../test-results/a11-evidence/qa-main/673a1676ca5e/edge-shards-proof.json) · [每例运行索引](../../test-results/a11-evidence/qa-main/673a1676ca5e/edge-runtime-index.json)

第 5 片首次运行 51/52。M23 阿语移动端迁移模板时，Edge 在等待就绪数变为 2 时报告 `Target crashed`。同一提交、同一尺寸与断言，另起原生 Edge 单跑通过，随后整片 52/52 通过。最终集合采用复验后的第 5 片。首次失败单独保留。沙箱中的像素命令也曾在 tsx 启动时遇到 `uv_os_get_passwd ENOMEM`，原生复验使用相同 D 盘输入。[原始浏览器失败](../../test-results/a11-evidence/qa-main/673a1676ca5e/edge-shard-5-results.json) · [整片复验](../../test-results/a11-evidence/qa-main/673a1676ca5e/recovered-edge-shard-5-results.json) · [tsx 原始错误](../../test-results/a11-evidence/qa-main/673a1676ca5e/sandbox-pixels.log)

## 文件保护与证据位置

与基线 `df761182689307914666e0d0a496cd3b7c371a42` 相比，24 份 CSS 共 134,959 B，逐文件磁盘 SHA-256、字节数与 Git blob 全部一致。包与锁文件版本为 4.0.0。A11 任务说明保留历史 blob。63 B 的 `fixtures/.gitattributes` 保留 Git blob `16687c743d52cd6832cb834023e0b8160b38bf1e` 和磁盘 SHA-256 `ae9ffd9ead7fb974cdd02e20058d126d6b789349f82a3592cc1313db5dbb6f47`。补充字体及四份 PDF 均取自本库，使用前已核对固定 SHA-256。本报告链接的原始运行证据位于主工作区 Git 忽略的 `test-results`。[保护文件复核](../../test-results/a11-evidence/qa-main/673a1676ca5e/protected-proof.json) · [补充输入指纹](../../test-results/m35-evidence/qa-main/pinned-inputs.json)


## 主分支收口

独立验收提交 `622d575dcade6f302977e56388ee30e3323a0606` 已快进至 `main`，四个 A11 临时工作树及对应分支均已清理。默认 `/` 构建恢复后再次通过发布检查。24 份源 CSS 及 fixture 属性文件均通过逐字节核对。 [清理凭据](../../test-results/a11-evidence/lead-worktree-cleanup.json) · [默认构建复核](../../test-results/a11-evidence/lead-default-release-final.log)

A11-Infra 已通过本地工程验收，可交给 Claude Opus 5.5（Art Direction）与 Gemini（Execution）开始 Stage A11-UI。

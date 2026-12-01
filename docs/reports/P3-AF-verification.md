# P3-AF 独立验收 · ArabiForm v4.4.0

2026-12-01，独立 QA 在冻结提交 `ab27cc679e60979ee19146cc674e10ccf260c33d` 验收通过。正式计数为原生 Microsoft Edge **350/350**、Vitest **588/588**、固定种子 **101,139** 例。PyMuPDF 4× 检查的 667 个有墨迹字段均无裁切。三个挂载的首屏脚本相对 v4.3.0 实测基线均增加 **0 B**。Edge 的 350 个结果来自串行独立进程，长场次出现过的渲染器崩溃保留在下文。[验收退出码与日志指纹](../../test-results/p3-af-evidence/qa-final-gates.json)

## 工资单和本机模板

| 正常入口 | 实测结果 |
|---|---|
| 阿语工资单和 GOSI | 落地页的 `?lang=ar&template=ar-payslip` 打开原有双语 `salary-payslip`。28 个独立算例覆盖两种国籍、半哈拉拉舍入、工资基数边界。基本工资加住房补贴最高按 45,000 SAR 计缴。旧制示例中，沙特员工个人与雇主费率为 9.75% 和 11.75%，非沙特员工为 0% 和 2%。阿、英、中三种界面均说明实际适用费率取决于参保范围和日期。 |
| WPS 检查和下载 | 97 个合成账号逐一遍历 00–99 校验位，共 9,700 次，恰好接受 97 个规范校验位。身份证或 Iqama 按十位 ASCII 数字及首位 1 或 2 验格式。错误证件、IBAN 格式、校验位或相差一哈拉拉的净额，均阻止对应的单份和整组核心导出，共 8 次。桌面 CSV 与移动 XLSX 的实际批量入口各输出一条合格记录，剔除两条有误记录，员工号 `00123` 保留。 |
| 可移植模板 | 第一个 Edge 配置环境导出真正的模板 JSON。第二个空白环境将其导入后刷新，重新打开同一份含 4 个字段的源表，填写并下载 PDF。pdf-lib 读回 `DocNo=00007` 和新的客户名；第一次填写的内容未进入模板记录。第二个环境删除后本机库归零。核心和浏览器验证覆盖封闭 schema、字段/大小/坐标上限、重复 ID、防原型污染，以及存储不可用、读取失败、损坏、写入配额不足四种回退。 |

核心计算使用整数哈拉拉。独立下载样本在 45,000 SAR 上限得到沙特员工扣款 4,387.50、雇主金额 5,287.50，非沙特员工分别为 0.00 和 900.00。上述结论验证项目定义的固定旧制估算与本地 WPS 预检，银行或 Mudad 的实际受理另由其正式服务确认。[项目适用范围与原始规则出处](../subsystems/commercial-pdf.md#saudi-payroll-checks) · [独立算例与拒绝结果](../../test-results/p3-af-evidence/qa-independent-domain.json) · [跨环境导出、导入与下载](../../test-results/p3-af-evidence/qa-portable-roundtrip.json)

## PDF 实物与字形

冻结源码重新生成 120 份填表样本，pdf-lib 验证 4 类保护拒绝。PyMuPDF 1.26.7 的 4× 回放覆盖 667 个有墨迹字段，边缘最小余量 6 px，裁切墨迹和映射区域之外的变动均为 0。16 个合并页和 8 个压平 ZIP 页面逐像素一致。CSV/XLSX 的 `00123`、`00007` 与未映射字段 `KEEP 00109` 的原值及外观通过核验。既有 11 个商业模板的 44 个 A4 样本全部复验。本次使用项目内的合成样本，外部公共模板数为 0。[完整像素记录](../../test-results/p3-af-evidence/qa-manifest-verification.json) · [双引擎日志](../../test-results/p3-af-evidence/qa-pixels.log)

| 新增工资单样本 | 实发 / 员工 GOSI / 雇主 GOSI（SAR） | 4× 可见字形 |
|---|---:|---:|
| 沙特员工 `00123`，计缴工资封顶 | 40,712.49 / 4,387.50 / 5,287.50 | 872 |
| 非沙特员工 `00007`，计缴工资 4,250.05 | 4,260.00 / 0.00 / 85.00 | 843 |

两份工资单的可编辑版与打印版分别逐像素相同。连同独立下载的单份及 ZIP 成员，共检查 7 个 PDF 实物。页面均为 595.28 × 841.89 pt，4× 输出 2,382 × 3,368 px，绘制字形离纸边最少 31.457 pt。逐份扫描字段、页面、PDF 对象和解压后的内容流，均未找到本次校验用的完整证件号码或 IBAN。[工资单原件与输入清单](../../test-results/p3-af-evidence/qa-payroll-pdfs/payroll-manifest.json) · [逐文件几何与实绘字形](../../test-results/p3-af-evidence/qa-payroll-geometry.json)

附加检查起初将 MuPDF 原始绘制记录的 Unicode 回退也计作缺字。沙特样本中的 226 项对应两个 Naskh 字体绘制的阿语点、笔画和连接形。检查提取出的嵌入字体后，所有相关 GID 都指向有轮廓的字形，包括 `twodotshorizontalabovear`。7 个文件中的嵌入字体程序与本地 Noto 原件逐字节匹配，实际绘制的缺字或替代框字形为 0，逻辑提取文字中的替换符与空方框也为 0。原始观测数和对应字形名保留在几何记录中。[校正后重验回执](../../test-results/p3-af-evidence/qa-payroll-geometry-exit.json)

## Edge 全套覆盖与实图

Microsoft Edge 124.0.2478.80 在 1440 × 900 和 390 × 844 各通过 175 项。逐项比对两个项目各自的 Playwright 原生 ID，350 项无遗漏、无重复。342 个基线场景中 340 个保留原名，两个视口的同一 SEO 场景随规范路由数由 sixteen 更名为 seventeen；其余 8 项来自新增的 4 个 P3 场景 × 两个视口。[350 个原生 ID](../../test-results/p3-af-evidence/qa-350-native-ids.json) · [基线比较、运行与端口回执](../../test-results/p3-af-evidence/qa-edge-summary.json)

正式计数取自 **93 次串行运行**，每次 1 个 worker、0 次 Playwright 重试、退出码 0。每个用例只计一次。350 份 runtime 记录到 34,025 次本机请求，出站请求、WebSocket、控制台/页面/HTTP 错误和最终横向溢出均为 0。标准夹具的 348 份记录无 hydration 警告，两个禁用 Worker 的 A7 原场景补上监听并分别回放，同样为 0。每次正式运行后，QA 都在 43873 端口完成独占绑定、监听及关闭。[原生运行回执](../../test-results/p3-af-evidence/qa-edge-summary.json) · [A7 补测](../../test-results/p3-af-evidence/qa-worker-hydration-results.json)

长场次在桌面 M26、后续分片在桌面 M23 观察到 `Page crashed / Target crashed`；移动 M26 在按文件运行和首次单用例运行时也出现过。失败场次的结果未计入 350 项。相关用例使用全新 Edge 进程和原渲染器、原断言分别通过。最后一条移动 M26 在启用 `pw:browser*` 诊断后通过。可用内存读数取自崩溃之后，未能确定渲染进程退出的根因。[桌面 M26 初次中止](../../test-results/p3-af-evidence/qa-earlier-attempts/ab27cc6-monolithic-edge-crash/stopped.json) · [桌面 M23 原失败分片](../../test-results/p3-af-evidence/qa-earlier-attempts/ab27cc6-shard2-target-crash/qa-shard-2.log) · [移动 M26 分次重验](../../test-results/p3-af-evidence/qa-recovered-groups.json) · [最终渲染器诊断](../../test-results/p3-af-evidence/qa-renderer-comparison.json)

阿语桌面原图可读员工号、731.25 SAR 的 GOSI 和 7,254.00 SAR 实发工资。中文模板弹窗显示保存记录及导入、导出、使用、删除控件。阿语移动首屏显示完整工资单入口与 GOSI、WPS 两段说明。[阿语桌面工资单](screenshots/p3-af/desktop-p3-payroll-ar.png) · [中文桌面模板库](screenshots/p3-af/desktop-p3-custom-template-zh.png) · [阿语移动落地页](screenshots/p3-af/mobile-p3-payroll-landing-ar.png) · [原图指纹](../../test-results/p3-af-evidence/qa-screenshot-review.json)

## 构建、冻结与还原

| 挂载与规范域名 | v4.3.0 首屏 raw / gzip | v4.4.0 首屏 raw / gzip |
|---|---:|---:|
| `/` · `arabiform.example` | 5,989 / 2,436 B | 5,989 / 2,436 B |
| `/arabiform/` · `otiapois.github.io` | 5,999 / 2,441 B | 5,999 / 2,441 B |
| `/tools/arabiform/` · `www.smartbiocreator.top` | 6,005 / 2,444 B | 6,005 / 2,444 B |

三种挂载分别运行 build 和 verify:release，两个正式域名启用 `--strict-origin`。各有 17 个可索引的唯一规范页，与 sitemap 一一对应。8 个介绍页的脚本元素、内联样式和资源预载均为 0，CSP 为 `connect-src 'none'` 与 `worker-src 'self'`。两个子路径各用 Edge 实测 8 页 × 两个视口，四次从落地页的真实点击均选中 `salary-payslip`。静态页请求限于本地文档、样式和显示资源。[默认挂载](../../test-results/p3-af-evidence/qa-root-input-static.json) · [GitHub Pages 挂载](../../test-results/p3-af-evidence/qa-pages-edge-replay.json) · [SmartBio 挂载](../../test-results/p3-af-evidence/qa-smartbio-edge-replay.json)

QA 最后重建默认挂载，与正式 Edge 输入的 **268 个 dist 文件 SHA-256 全部一致**。和 main 保存的默认构建相比，267 个文件逐字节一致，剩余 `.vite/manifest.json` 记录工作树依赖 junction 的相对路径；两份清单都指向同一个 PDF Worker 产物。主工作树全部 25 份 CSS 的 201,881 个磁盘字节和 Git blob 与基线一致。QA checkout 有 4 份 CSS 的 CRLF 展开，25 个 Git blob 均一致，归一化行尾后内容相同。fixture 属性文件 Git blob 为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，磁盘 SHA-256 也与基线相同。[还原清单](../../test-results/p3-af-evidence/qa-restore.json) · [保护文件](../../test-results/p3-af-evidence/qa-identity.json) · [QA 端口](../../test-results/p3-af-evidence/qa-port-final.json)

TypeScript 类型检查、41 份合成 fixture 和核心 AST 边界检查（`CORE_SCAN = 0`）均通过。Vitest 57 个文件、588 项测试全部通过，耗时 723.19 秒。完整运行日志中的 fast-check 种子为 `1243704626`，接受 101,139 例，丢弃和失败均为 0。独立 WPS 遍历的 9,700 项另计。[完整 Vitest 日志](../../test-results/p3-af-evidence/qa-vitest.log) · [固定种子回执](../../test-results/p3-af-evidence/qa-fuzz-ledger.json)

比较基线为 `15406ac59abe0e51e05bc955bfaecf0d57b70d6b`。初次候选冻结 `10eb879c` 的旧 A11 断言仍期待 16 条 sitemap 路由，QA 保留了该轮 47 项通过和 1 项失败的记录。最终冻结修正 A11 数量与发布诊断文字，复验覆盖该场景。最初沙箱对 D 盘临时目录的 EPERM 出现在 AST 收集前，同一检查在原生 Windows 重跑通过。原始证据位于 `D:\workspace\vibe_coding\sites\arabiform\test-results\p3-af-evidence\`。[初次候选中止回执](../../test-results/p3-af-evidence/qa-earlier-attempts/aborted-10eb879/stopped.json) · [基线浏览器表现](../../test-results/p3-af-evidence/baseline-browser-gap.json)

## 本地收尾

独立验收报告与三张原始 Edge 截图已并入本地 `main`。主工作区 268 个默认挂载产物逐项匹配冻结流程保留的指纹，`npm run verify:release` 再次通过。[默认构建与截图凭据](../../test-results/p3-af-evidence/lead-ready-cleanup.json)

四个已合入的工作树、相应分支和专用临时目录已清理。此前使用的验收端口均无监听。[工作树和端口凭据](../../test-results/p3-af-evidence/lead-worktree-cleanup.json)

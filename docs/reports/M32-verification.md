# M32 · ArabiForm v3.2.0 独立验收

ArabiForm v3.2.0 本地验收通过。英阿工作台和离线 CLI 交付的嵌套 ZIP 保留了名单中的前导零，重名文件在实际解压时分别落盘。默认包 242 个 Edge 场景全部通过，原有 238 项完整保留。68,296 个固定种子用例零失败、零丢弃；99 份表单的四倍实绘未发现裁切或映射框外变化。Pages 子目录已在本机通过生产构建演练，默认构建已恢复。[完整复算](../../test-results/m32-evidence/qa-main/formal-summary.json)

## 固定版本与输入

独立验收使用合并后的主工作树 `1c297ecd844355fe50866aa1557c6e4b15292208`，M31 基线为 `11b72b328524b7495ac9ef55dafb7714d4fd643c`。每项门禁都核对主分支、提交和干净状态，依次运行。使用本机 Node.js 24.22.1、随附的 npm 和既有依赖，缓存、临时目录、PDF 输入及运行记录均在 D 盘。[任务书](../tasks/M32-bilingual-filename-folder-template-engine.md) · [冻结回执](../../test-results/m32-evidence/lead-frozen-main.json) · [独立运行记录](../../test-results/m32-evidence/qa-main/)

M31 输入清单的 SHA-256 为 `f0a31ce1077d6fa2cb83738b56b3f62aa7d45703020d955375ff809476f6ad00`。直接核验 ArabiForm 本地保存的 USPTO、美国法院、I-9、W-9 四个原始 PDF 和 Source Serif 4 CFF 字体，五个文件均与清单一致。三个公共表单完成填充，W-9 因 XFA 按预期拒绝。[五个文件的实际哈希](../../test-results/m32-evidence/qa-main/pinned-inputs-checksums.json) · [像素输入清单](../../test-results/m32-evidence/qa-main/pixels-manifest.json)

## 路径、归档与历史设置

在真实操作系统子进程中，分别把同一份四行合成名单交给 `preflight`、`fill` 和 `packet`。每个命令均带 `--folder-pattern`，先用 `--filename-mode preserve-arabic`，再用 `ascii-safe`。这六次调用均退出 0。预检 JSON 与 CSV、填充清单和实际 ZIP 对应原始行号；组包有自己的 `-packet.pdf` 名称。两个模式、三种 ZIP 合计 24 个 PDF 成员在 D 盘真实解压，完整相对路径、大小和 SHA-256 均与相应清单一致。[真实命令及退出码](../../test-results/m32-evidence/qa-main/cli-native/invocations.json) · [解压实物、字段值与像素指纹](../../test-results/m32-evidence/qa-main/cli-native/receipt.json)

| 名单行及变化 | 保留阿语模式下实际交付的可编辑 PDF 路径 |
|---|---|
| 1 · 输入含 Windows 保留名及方向控制符 | `_NUL.dept/المكتب/00123/00123-ليلى.pdf` |
| 2 · 同目录同名 | `_NUL.dept/المكتب/00123/00123-ليلى_02.pdf` |
| 3 · 大小写相近的目录 | `_nul.dept_02/المكتب/00123/00123-Lina.pdf` |
| 4 · 目录中的冒号与尾点、尾空格 | `North/DeskOne/00007/00007-Amin.pdf` |

ASCII 模式把首行写为 `_NUL.dept/almktb/00123/00123-lyla.pdf`。重新打开两种模式的归档后，表单中仍能逐字读出原姓名和 `00123`、`00007`。PyMuPDF 4× 下，同一行的可编辑、压平与合并页像素一致，双模板组包中的两份对应页面也分别匹配。预检的 `plannedArchivePaths`、`pathSanitizations` 与填充清单一致，组包的预检回执与组包清单相符。[两种模式的实际成员](../../test-results/m32-evidence/qa-main/cli-native/receipt.json)

CLI 再用 v16 预设还原嵌套路径，v1 和 v15 预设还原平铺名称及旧式 `-2.pdf` 重名后缀。三种命令在相同有效源文件上另测包含父目录段的文件夹模板，均返回退出码 2，三个目标目录各新增 0 个文件。合计执行 12 次 CLI。[预设及拒绝结果](../../test-results/m32-evidence/qa-main/cli-native/invocations.json)

## 单测、固定种子与双引擎 PDF

类型检查通过。Vitest 4.1.12 在 42 个文件中运行 385 项单测，全部通过。单独运行固定种子 `1243704626` 的 100 项属性，接受 68,296 例，丢弃 0，失败 0。M31 的 99 项均按名称保留。新增 2,500 个双语重名批次穿过实际 ZIP 读取器，检查成员路径、大小写归一化后的唯一性、UTF-16 长度上限及 ID 前导零；该属性超时上限为 180 秒。37 个合成夹具全部逐字节复现。[单测](../../test-results/m32-evidence/qa-main/unit.log) · [逐属性记录](../../test-results/m32-evidence/qa-main/fuzz.log) · [夹具](../../test-results/m32-evidence/qa-main/fixtures.log)

pdf-lib 读回 99 份已填表单，另有 4 份受保护输入按预期拒绝。PyMuPDF 1.26.7 在 4× 分辨率逐项检查 M31 的全部 96 个样本和 3 个新增嵌套路径样本。296 个含墨迹的控件中，边缘被裁切的墨迹像素为 0，映射控件框外改变的像素为 0。三个新增样本的可编辑、压平与合并页渲染一致，成员字节与清单哈希相同。[逐样本四倍实绘](../../test-results/m32-evidence/qa-main/pixels-manifest-verification.json) · [两个引擎的日志](../../test-results/m32-evidence/qa-main/pixels.log)

首次在 Windows 沙箱内运行完整单测时，384 项通过，M25 的真实子进程在 tsx 初始化时以 `uv_os_get_passwd ENOMEM` 退出。单独启动同一 tsx 复现了该系统错误。保留原始日志，等旧进程退出后，用同一冻结提交、同一批 D 盘输入和本机 Node 重跑全部 385 项，通过。[首轮完整日志](../../test-results/m32-evidence/qa-main/sandbox-unit.log) · [独立复现](../../test-results/m32-evidence/qa-main/sandbox-tsx-startup.log) · [同一提交的原生复验](../../test-results/m32-evidence/qa-main/unit.json)

## 生产构建与 Pages 子目录

| 构建配置 | 最大入口 JS（原始字节） | gzip 字节 | 逐路由证据 |
|---|---:|---:|---|
| 默认 `/` | 256,420 | 79,641 | [默认包](../../test-results/m32-evidence/qa-main/verify-default-snapshot.json) |
| `/`，严格来源 `https://arabiform-qa.test` | 256,420 | 79,641 | [严格来源](../../test-results/m32-evidence/qa-main/verify-strict-snapshot.json) |
| `/arabiform/`，严格来源 `https://otiapois.github.io` | 256,458 | 79,650 | [Pages 挂载包](../../test-results/m32-evidence/qa-main/verify-pages-snapshot.json) |
| 挂载检查后恢复默认 `/` | 256,420 | 79,641 | [恢复后的默认包](../../test-results/m32-evidence/qa-main/verify-restored-snapshot.json) |

各包都通过本次入口预算 268,000 / 83,500 字节，以及仓库原有的 258,000 / 80,500 字节发布检查。五条索引路由的 canonical 与 sitemap 逐条对应，robots 指向正确的 sitemap，CSP 保持 `connect-src 'none'`。把使用占位来源的默认包交给严格来源检查，按预期失败。[预期拒绝日志](../../test-results/m32-evidence/qa-main/verify-strict-negative.log)

在本机按 `/arabiform/` 挂载生产构建，用 Edge 从英语和阿语入口完成 M31 的引导、示例 PDF 下载与修正，以及 M32 的嵌套 ZIP 导出。两种视口合计 14 项通过，1,045 次 HTTP 请求均在挂载路径内，缺失资源、浏览器错误及外部请求均为 0。四次从点击 M31 示例到首个 ZIP 下载耗时 2.90–4.35 秒。挂载测试结束约 0.65 秒后即启动默认构建，五条路由的入口哈希与首轮默认包一致，随后才开始全量 Edge 验收。[挂载实测](../../test-results/m32-evidence/qa-main/edge-pages-results.json) · [挂载运行明细](../../test-results/m32-evidence/qa-main/edge-pages-runtime/) · [恢复回执](../../test-results/m32-evidence/qa-main/build-restored.json)

公开 Pages 地址在 2026-11-29 16:34:44（UTC+8）的无凭据 HEAD 请求中返回 HTTP 200。该响应只确认当时地址可达，线上版本未核验。本轮所有 v3.2.0 功能证据均来自本机冻结构建。[公开地址回执](../../test-results/m32-evidence/public-pages-head.json)

## 桌面与手机 Edge

Microsoft Edge 124.0.2478.80 在 1440 × 900 与 390 × 844 各运行 121 项。逐项比对文件、标题、测试 ID 和项目标识，M31 的 238 项完整保留，新加入 4 项英语、阿语归档路径测试。一个 worker 串行完成，重试、跳过和失败均为 0。独立读取 242 份浏览器运行记录，共有 18,542 次本地 HTTP 请求，外部请求、WebSocket、HTTP 错误、页面错误及水平溢出均为 0。五条路由在两种视口的空载请求均只有一个入口 JS，PDF、QR 和字体处理脚本空载请求均为 0。复算时预览端口 4187 已关闭。[实际测试结果](../../test-results/m32-evidence/qa-main/edge-results.json) · [旧 ID 逐项比对](../../test-results/m32-evidence/qa-main/e2e-list-parity.json) · [逐场运行记录](../../test-results/m32-evidence/qa-main/runtime/)

桌面和手机均用六行合成名单核对前五条预览，再核对真实 ZIP 的全部六个路径、导出清单、逐行预检、`00123` 和阿语原姓名。默认包和挂载包的八次 M32 运行合计下载 48 个嵌套可编辑成员。PyMuPDF 独立打开每份成员，字段值逐字相符，4× 实绘与同场景原平铺 ZIP 的对应页面一致。两个英文桌面场景还独立比较了所选第 2 行的压平下载。导出的 v16 映射预设与草稿均可恢复 ASCII 模式和目录设置；旧版实例对应的原场景仍通过。[双语回归](../../tests/e2e/m32-archive-paths.spec.ts) · [逐页像素指纹](../../test-results/m32-evidence/qa-main/formal-summary.json)

逐张打开三张原尺寸截图，英、阿桌面均可看到五条预览及调整原因。390 像素阿语截图中，目录设置、三个插入按钮、字符模式与五行路径均在屏幕内。自动测量的最低文字对比度为 5.65∶1，控件边界为 3.21∶1，焦点环为 5.88∶1。五个实际路径和 180 个 UTF-16 单元的长路径在两种阅读方向都处于控件可见宽度内。[英文桌面](screenshots/m32/desktop-m32-path-studio-en.png) · [阿语桌面](screenshots/m32/desktop-m32-path-studio-ar.png) · [阿语手机](screenshots/m32/mobile-m32-path-studio.png)

冻结版本中 CI、Pages 工作流、第三方声明、字体及夹具与 M31 基线逐项一致。夹具属性文件 Git 对象为 `16687c743d52cd6832cb834023e0b8160b38bf1e`，M32 任务书对象为 `9d8658b72b720219114306a43a4671bf3ede0c9c`。M2、M16、M32 三次归档命名验收都需要核对实际 ZIP 成员，已将逐行路径与解压哈希的验法纳入现有代码标准。[复盘](../../LESSONS.md#用实际解压文件核对归档路径与原始行m32) · [代码标准](../code-standards.md)

## 主线收尾

D 盘四个已合入的临时工作树及专用目录已移除，两个测试预览端口已关闭。Git 仅登记主工作树。冻结后提交限于复盘、验收报告和三张实机截图。夹具属性文件保持原 Git 对象，默认构建保留五条静态路由。[工作树清理回执](../../test-results/m32-evidence/lead-worktree-cleanup.json) · [冻结结果复算](../../test-results/m32-evidence/lead-frozen-recount.json) · [公开 Pages 地址复查](../../test-results/m32-evidence/public-pages-head-close.json)

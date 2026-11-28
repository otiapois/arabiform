# ArabiForm 2.8.0 独立验收

2026-11-28，冻结主线 `286b3cc876a7ea40735ce09a0967a7ffaff98b48` 通过独立验收。五款双语印章可自定义、保存和跨批次复用。浏览器与本地 CLI 均能在打印前拦下控件或二维码碰撞。307 项单测、58,296 个固定种子样本、212 项真实 Edge 场景及四倍 PDF 像素检查全部通过。发现的一项 P3 图库选中提示已修复，本次验收范围内剩余 P0–P3 为零。[冻结主线回执](../../test-results/m28-evidence/qa-main/formal-summary.json) · [主执行端独立复算](../../test-results/m28-evidence/lead-frozen-recount.json)

## 图库、导入与打印

英文和阿语工作台都能从输出设置选择 APPROVED、CONFIDENTIAL、DRAFT、PAID 和 CERTIFIED COPY。桌面与手机从两种空载入口都只取一个入口 JS。阿语入口另取两款同源显示字体。打开图库后才加载图库组件，还未导入表单时，没有 PDF 引擎、QR、字体嵌入或 HarfBuzz 脚本请求。图库文字、控件与焦点环的最低实测对比分别为 5.647∶1、3.206∶1、5.882∶1。阿语导入和导出按钮中的 `(.json)` 七个字符在同一行从左向右排列。[英文桌面图库](screenshots/m28/desktop-m28-seal-gallery-en.png) · [阿语手机图库](screenshots/m28/mobile-m28-seal-gallery.png) · [逐字符坐标与浏览器回执](../../test-results/m28-evidence/qa-focused/runtime/)

把 CERTIFIED COPY 调为森林绿圆环、左下角、日期附加行后，浏览器实际下载版本 1 JSON。选回 DRAFT 再导入，恢复原来的七个属性。重新下载的文件逐字节相同。分别导入不完整 JSON、含多余键的合法 JSON，以及用空格补足至 4,097 字节的正常预设，三次都显示拒绝原因，原有设置和可下载内容保持一致。带章的完整映射另存为版本 14。[独立 Edge 用例](../../tests/e2e/m28-seal-gallery.spec.ts)

合成访客证保留了原表单姓名栏和编号 `00001`。同一行先打印只带左下二维码的参照页，再打印右下深蓝 APPROVED 双框章和森林绿 PAID 圆章。桌面预览在章区分别测得 856、494 个对应墨色像素，手机为 289、103。圆章移到左上角时与 `Name` 控件相交，移到左下角时与二维码相交。两次均显示红色提示、隐藏过期画布，合并 PDF 与压平 ZIP 下载按钮同时禁用。改回右下角后恢复打印。每组操作使用一个批处理 Worker。[阿语桌面实绘预览](screenshots/m28/desktop-m28-seal-preview-ar.png) · [下载与碰撞检查](../../tests/e2e/m28-seal-gallery.spec.ts)

四倍渲染实际下载的合并 PDF 和 ZIP 内页，两个版本的整页像素相同。与同一访客的二维码参照页比对，新增像素全部落在印章区，原来左下二维码的 9,083 个深色像素保持不变。重新读取打印页的 `ActualText`，矩形章和圆章均保留英阿两行文字，圆章另有本次批次号。[独立下载校验器](../../tests/e2e/m28-seal-print-proof.py) · [四种视口和语言组合的下载物](../../test-results/m28-evidence/qa-focused/runtime/)

## 独立发现与修正

首轮专项检查发现一项 P3。把内置 CERTIFIED COPY 的边框改为圆环后，图库仍把原款标为选中。读屏属性实际返回 `true`，该项预期为 `false`。切换到逐项比较预设属性后，新增断言与其余双语专项共八项全部通过。截图已随修复更新。[修复前的失败断言](../../test-results/m28-evidence/qa-card-before/pressed.log) · [修复后的专项结果](../../test-results/m28-evidence/qa-focused/edge-results.json)

## 命令行和四倍印刷实测

从冻结主线实际启动六次离线 CLI。用内置 `approved` 和独立 JSON 各填一批七张合成访客证，均退出 0，各输出可编辑 ZIP、压平 ZIP、合并 PDF 和交接清单。重新打开压平 ZIP 核到七个 PDF，合并文件有七页。二维码与右下印章相撞时，打开和关闭 `--strict` 两次均退出 2。损坏 JSON 和 4,097 字节输入也退出 2。四个被拦截的输出路径里均没有文件。[六次原生命令及实际输出](../../test-results/m28-evidence/qa-main/cli-native/receipt.json)

PyMuPDF 1.26.7 按四倍分辨率复核 M27 的全部 91 个表单样本，标签逐项相同。274 个实际着墨控件的裁切和控件外变化均为零，17 张合并页与 8 张压平 ZIP 页逐像素相同。M28 另测矩形双框、圆角徽章、圆环各四页，覆盖 0°、90°、180°、270° 和四种页面单位。12 页的双语墨迹均在界内，控件重叠和 QR 像素变化为零。四份既有公开模板和 CFF 字体都复算了 SHA-256。[像素明细](../../test-results/m28-evidence/qa-main/pixels-manifest-verification.json) · [五项输入指纹](../../test-results/m28-evidence/qa-main/pinned-inputs.json)

主执行端另以 17 次原生 CLI 复核自定义印章、映射中的印章与显式覆盖，独立对照 40 张有章或二维码的四倍页图。四种旋转的控件碰撞、同角二维码、页边过窄、无效页面单位及三类受损预设共十次阻断，均退出 2，均无输出文件。九组阿语样本核对了仓内特定 HarfBuzz 运行时与上游的字形、位置和墨迹边界。[独立 CLI 与像素回执](../../test-results/m28-evidence/lead-seal-final/receipt.json) · [HarfBuzz 指纹与字形对照](../../test-results/m28-evidence/lead-harfbuzz-parity.json)

## 发布包与运行环境

Microsoft Edge 124.0.2478.80 使用一个 Playwright 测试进程串行运行 26 分 9 秒，1440 × 900 桌面与 390 × 844 手机各通过 106 项。按原始测试 ID、项目、文件名和标题逐项比对，M27 实跑的 204 项全部保留，本次新增 8 项。所有用例均一次通过，无跳过或重试。212 份运行记录包含 14,826 个同源请求，外部请求、WebSocket、浏览器错误以及页面水平溢出均为零。全套运行生成的三张图库与预览图和专项交付逐字节相同。[204 项基线](../../test-results/m28-evidence/e2e-baseline-list.json) · [Edge 原始结果](../../test-results/m28-evidence/qa-main/edge-results.json) · [逐例网络与视口](../../test-results/m28-evidence/qa-main/runtime/) · [截图指纹](../../test-results/m28-evidence/qa-main/screenshot-parity.json)

独立运行 91 项固定种子属性测试。种子 `1243704626` 共接受 58,296 例，较 M27 增加 2,500 例，零丢弃、零失败。新增属性检查旋转与页面单位下的印章位置、阿英文字与边框的间隔、预设 JSON 往返及格式错误和超长输入的拒绝。Vitest 用时 472.75 秒。[逐属性结果及种子计数](../../test-results/m28-evidence/qa-main/fuzz.log)

37 个合成夹具逐字节重现。夹具属性文件的 Git 对象仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。默认来源、严格来源 `https://arabiform-qa.test` 和恢复默认来源后的构建均通过发布检查。对默认占位域名启用严格检查时按预期退出 1。恢复后的五个页面均保留本地处理所需的 CSP，`connect-src 'none'` 继续禁止页面对外连接，脚本策略加入 `wasm-unsafe-eval` 以便编译本地字形模块，JavaScript `eval` 仍受原限制。发布检查同时核对 sitemap、许可和 CI。[夹具](../../test-results/m28-evidence/qa-main/fixtures.log) · [严格来源](../../test-results/m28-evidence/qa-main/verify-strict.log) · [占位域名被拒](../../test-results/m28-evidence/qa-main/verify-strict-negative.log) · [恢复默认](../../test-results/m28-evidence/qa-main/verify-restored.log)

按各页面实际声明的入口模块和预加载模块，用 Node 单独读取构建文件复算。五条路由各为 264,453 字节，gzip 后 82,566 字节，均低于发布检查的 268,000 和 83,500 字节上限。[五条路由复算](../../test-results/m28-evidence/qa-main/entry-per-route.json)

Windows 沙箱里的 tsx 在读取本机账户信息时收到 `uv_os_get_passwd ENOMEM`。独立 CLI、像素入口和原有 M25 单测中的 CLI 子进程都复现了这项环境错误。M25 在第 162 行检查标准错误流，收到了 tsx 的启动堆栈。在同一提交、同一输入与 D 盘临时目录下，本机 Node 重跑该用例及完整套件后通过。37 个测试文件共 307 项，Vitest 用时 477.10 秒。类型检查通过。[M25 沙箱复现](../../test-results/m28-evidence/qa-main/m25-sandbox-isolation.log) · [M25 本机复跑](../../test-results/m28-evidence/qa-main/m25-native-isolation.log) · [像素首次启动错误](../../test-results/m28-evidence/qa-main/sandbox-pixels.log) · [完整本机单测](../../test-results/m28-evidence/qa-main/unit.log) · [类型检查](../../test-results/m28-evidence/qa-main/typecheck.json)

## 主线收尾

预览端口已验证关闭。D 盘四个临时工作树和专用目录已移除，Git 仅登记主工作树。冻结验收后的提交仅更新验收与复盘文档。夹具属性的 Git 哈希仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。[清理回执](../../test-results/m28-evidence/lead-worktree-cleanup.json)

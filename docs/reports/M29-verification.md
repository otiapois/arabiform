# ArabiForm 2.9.0 独立验收

2026 年 11 月 28 至 29 日，冻结主线 `8d54742b76468282e52536e63ef4b7c913729a71` 通过独立验收。用户可单独开启灰度预览，或用 DeviceGray 导出新绘的文字和打印标记。导出保留原稿已有的彩色图案和复用的控件外观。314 项单测、60,796 个固定种子样本及 222 项真实 Edge 场景均通过。四倍渲染复核了印章偏色修正，也确认测试范围内的裁切与映射框外变化为零。[冻结版本及原始结果复算](../../test-results/m29-evidence/qa-main/formal-summary.json)

## 英文及阿语工作台

Microsoft Edge 124.0.2478.80 在 1440 × 900 桌面和 390 × 844 手机上各通过 111 项，串行耗时 24 分 45 秒，无跳过或重试。逐项比对项目、测试 ID、文件和标题，M28 实跑的 212 个旧场景全部保留，新增 10 项。222 份运行记录共观察到 15,993 次同源请求。出站请求、WebSocket、浏览器错误和水平溢出均为零。M29 英阿工作台的最低文字、控件边界和焦点环对比度分别为 5.647∶1、3.206∶1、5.882∶1。原有无障碍测试在截取原生控件前先滚入视口并等待两个动画帧。[原始 Edge 结果](../../test-results/m29-evidence/qa-main/edge-results.json) · [旧场景对照](../../test-results/m29-evidence/qa-main/e2e-list-parity.json) · [原生控件取样](../../tests/e2e/m10-accessibility.ts)

用同一张含青色标记的合成访客证，在桌面和手机分别以空格键开启灰度预览。标记和标题区的彩色像素由 7,370、4,104 降至 0，关闭开关恢复原值。单开预览仍能下载保留原来彩色印章的 PDF。另开黑白输出后，真实下载的印章区由 16,341 个彩色像素降至 0，原稿青色标记保持相同，二维码仍有纯黑模块和白色静区。切换输出设置会清除上一份合并文件的证明，重新导出后，清单和印前证书才记入本次输出的哈希与对白纸的对比度。[桌面英文](screenshots/m29/desktop-m29-monochrome-en.png) · [桌面阿语](screenshots/m29/desktop-m29-monochrome-ar.png) · [手机阿语](screenshots/m29/mobile-m29-monochrome.png) · [逐例浏览器及下载回执](../../test-results/m29-evidence/qa-main/runtime/)

英文和阿语的空载入口各请求一个入口 JS，PDF、QR、字体处理脚本及 WASM 的请求都是 0。阿语界面另加载两款同源显示字体。黑白输出设置导出为 v15 预设，也能从本地批次草稿恢复。导入 v1 预设恢复原来的彩色输出选项，显示用的灰度预览由用户单独控制。[真实交互场景](../../tests/e2e/m29-monochrome.spec.ts) · [可选设置与旧版本的属性回归](../../test-results/m29-evidence/qa-main/fuzz.log)

正式套件的英文桌面截图停在对比度标签上方。在同一构建、样本和视口上，用 Edge 将英文、阿语桌面分别向下滚动 49、16 像素补拍，两张图里的灰度预览开关、黑白输出开关和对比度标签均完整可见。手机图沿用正式套件原图。三张交付图均已目检，分别核对了尺寸和 SHA-256。补拍结束后确认本地 4187 端口已关闭。[截图对照、可见边界与指纹](../../test-results/m29-evidence/qa-main/screenshot-parity.json)

## PDF 与命令行

以真实 Node 子进程分别执行带 `--monochrome-print` 的填表、组包、彩色原稿填表，以及原有彩色模式的对照填表。四次均退出 0。解包并重新打开 18 份 PDF，共 25 页，核对清单中列出的 SHA-256 和字节数。两条合成记录保留阿语姓名及编号 `00123`、`00007`。[四次命令、流操作符及逐页结果](../../test-results/m29-evidence/qa-main/cli-native/receipt.json) · [保存的姓名与编号](../../test-results/m29-evidence/qa-main/cli-roster-pairs.json)

灰底样本交付的可编辑与压平文件、四拼合并页、印前证书和两份含封面的组包共 13 页。解压页面及 Form XObject 内容流后，合计读到 207 个填充操作符 `g`、64 个描边操作符 `G`，RGB 和 CMYK 操作符均为零。以 PyMuPDF 四倍 RGB 渲染，这 13 页每个像素的 R、G、B 三个通道相等。白纸上的文字、二维码和印章均为 21∶1。透明度为 0.22 的水印对比度为 1.4688193602196993∶1，封面分隔线及裁切标记为 6.977601437110393∶1。独立计算与交接清单一致，印前证书元数据保留了同一组数值。[黑白填表产物](../../test-results/m29-evidence/qa-main/cli-native/fill/) · [双模板组包](../../test-results/m29-evidence/qa-main/cli-native/packet/)

在带彩色图案、彩色姓名栏和预填字段的原稿上，黑白输出把新写入的姓名栏绘为白底黑字。原页面内容流的压缩字节、彩色标记的四倍渲染、未映射字段 `KEEP 00109` 的值和原始外观流均保持一致。普通彩色输出沿用旧清单字段。主执行端另跑八次 CLI，覆盖 1、2、4 拼、旋转 90° 且页面单位为 1.25 的表单、单独载入 v15 预设及带封面的组包。旧版彩色对照文件三页均与 M28 四倍像素相同，五份黑白证书的 28 pt 页边带全部留白。[彩色原稿的交付文件](../../test-results/m29-evidence/qa-main/cli-native/preserve/) · [主执行端八次复验](../../test-results/m29-evidence/lead-monochrome-main/receipt.json)

## 四倍渲染及实测修正

pdf-lib 读回 93 份表单，PyMuPDF 1.26.7 检查其中 278 个有墨迹的控件，裁切与映射框外变化均为零。17 张合并页及 8 张压平 ZIP 页与各自参照逐像素一致。M29 另测四条阿英记录、四张拼版、五张封面和两份证书。每条记录检查 441 个二维码模块及四模块宽的白色静区。旋转表单、印章区、水印区、裁切线和源彩稿的对照均通过。[逐页清单](../../test-results/m29-evidence/qa-main/pixels-manifest-verification.json) · [四份公共 PDF 与 CFF 字体的输入指纹](../../test-results/m29-evidence/qa-main/pinned-inputs.json)

开发版以 DeviceGray 0.2 画章，内容流已通过灰阶操作符检查。四倍 RGB 渲染在压平页左下章区测到 11,175 个三通道不相等的像素，其中 8,146 个为 `(51, 51, 50)`。黑白印章改为纯黑后，冻结版的 ZIP 成员、拼版、封面及印前证书通过了逐通道检查。[原始像素和坐标](../../test-results/m29-evidence/lead-chroma-initial.json) · [正式像素日志](../../test-results/m29-evidence/qa-main/pixels.log)

## 发布包

类型检查通过。完整单测 38 个文件、314 项全部通过，Vitest 用时 604.14 秒。随后单独用种子 `1243704626` 运行 95 项属性测试，接受 60,796 个样本，零丢弃、零失败，用时 488.04 秒。新增 2,500 例覆盖彩色模板上的映射外观、旋转表单、印章与二维码、水印、拼版线及 v1 至 v15 预设读写。[类型检查](../../test-results/m29-evidence/qa-main/typecheck.json) · [完整单测](../../test-results/m29-evidence/qa-main/unit.log) · [逐属性及种子计数](../../test-results/m29-evidence/qa-main/fuzz.log)

Windows 沙箱中的 tsx 在执行应用代码前返回 `uv_os_get_passwd ENOMEM`，独立 CLI、像素入口和 M25 的 CLI 子进程用例都复现了这项环境错误。保留首次错误后，在同一提交及相同 D 盘临时目录中使用本机 Node 重跑，三处均通过。[首次 CLI 启动错误](../../test-results/m29-evidence/qa-main/sandbox-cli/fill.stderr) · [首次像素启动错误](../../test-results/m29-evidence/qa-main/sandbox-pixels.log) · [M25 原用例复跑](../../test-results/m29-evidence/qa-main/m25-isolation.log)

37 个合成夹具通过逐字节复现。夹具属性文件的 Git 对象仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。默认来源和严格来源 `https://arabiform-qa.test` 都通过发布检查，对使用默认占位来源的构建执行严格检查得到预期的退出码 1。恢复默认构建后，五条静态路由、sitemap、禁止出站连接的 CSP、许可与 CI 都通过检查。CI 工作流、第三方许可文本和任务文件与 M28 收口提交完全相同。五条路由的入口脚本各为 264,756 字节，gzip 后为 82,723 字节，低于仓内 268,000 / 83,500 字节上限。[夹具](../../test-results/m29-evidence/qa-main/fixtures.log) · [占位来源被拒](../../test-results/m29-evidence/qa-main/verify-strict-negative.log) · [严格来源](../../test-results/m29-evidence/qa-main/verify-strict.log) · [恢复默认](../../test-results/m29-evidence/qa-main/verify-restored.log) · [逐路由独立复算](../../test-results/m29-evidence/qa-main/entry-per-route.json)

## 主线收尾

已确认两个预览端口关闭，D 盘四个已合入的临时工作树及专用目录已移除。Git 仅登记主工作树。冻结后仅提交验收文档、复盘和三张原尺寸实机截图。夹具属性文件仍为 `16687c743d52cd6832cb834023e0b8160b38bf1e`。[清理回执](../../test-results/m29-evidence/lead-worktree-cleanup.json) · [冻结交叉核对](../../test-results/m29-evidence/lead-frozen-recount.json)

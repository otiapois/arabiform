# ArabiForm v4.0.0 · Stage A11-UI 顶层设计规格（Design Brief）

> 作者：opus-director（Plan A · Claude Opus 5.5 High，单轮，零代码改动）｜执行：`@gemini-ui-craft`（全部 TSX/CSS、3 挂载构建、Vitest/Playwright、Edge 截图）
> 依据：[UI视觉与前端审美准则-Opus5.5提炼版.md](../../../../docs/UI视觉与前端审美准则-Opus5.5提炼版.md) 8 条铁律 + A9 EOSB/Hijri 现有 `calc-*` / `mena-*` 视觉语言。

## 0. 先读结论（执行前必看）

1. **样式文件真实路径是 `src/web/pages/a5-mena.css`**（不是 `src/web/a5-mena.css`）。A11 全部新样式追加到该文件末尾一个 `/* ===== A11-UI ===== */` 区块，挂在 A11 专属根类下（`.a11-*`），禁止裸元素选择器。
2. **诚实红线（Nitaqat）**：现有引擎只输出 `percentage` + `planningBand ∈ {meets-target, below-target}`（相对用户目标，默认 30%）。官方 Platinum / High·Mid·Low Green / Red 的阈值依行业与规模而定，本工具**不计算**。UI 不得把结果映射成官方色带名称，也不得写死任何阈值。官方五档只能以"静态说明图例 + 指向 Qiwa 核验"的形式出现（见 §2）。
3. **零回归合同**：所有现有 `id`、`data-testid`、`aria-*`、`role`、`hidden` 切换、按钮可见文案（E2E 可能 `exact: true`）、`<select>`/`<input>`/`<textarea>` 元素类型与 `value` 一律不改。只**新增** `className` / `data-*` / 包裹 `div`；包裹前 grep `tests/` 与 `e2e/`，确认没有 `>` 直接子选择器或 `nth-child` 依赖。`role="status"` 每个视图保持唯一。
4. **体积**：深挂载 `/tools/arabiform/` 入口 JS 余量 26 B → **+0 B**。不碰 `App.tsx` / `main.tsx` / `GuidedStart.tsx`。动 `StarterGallerySlot.tsx` / `CliRecipeSlot.tsx` 前，先用构建产物确认它们在懒加载 chunk 而非入口 chunk；若在入口 chunk，只改 CSS，不加 TSX 属性。
5. **零 JS / CSP**：`/ar/arabic-purchase-order-payslip-pdf` 保持 `0 B` client JS（纯 CSS 实现全部视觉）；Nitaqat 独立壳 ≤ 12 kB raw；不新增 `<style>`、`<link>`、外链字体/图标、`style=""` 属性。需要动态值时只用 CSSOM `el.style.setProperty('--x', v)`（CSP 不拦截 CSSOM）或 `data-*` 属性驱动 CSS。

## 1. 共享设计令牌（复用 A9，不新造色）

| 用途 | 令牌 / 值 |
|---|---|
| 底 / 卡面 / 主色 | `--paper #f6f5ee` · `--surface #fffef9` · `--forest #204b39` · `--green-soft` · `--line` · `--ink` · `--muted` |
| 字体 | 阿语正文 Noto Naskh Arabic；大数字 `var(--editorial)`；代码/编号 `var(--mono)` |
| 圆角 / 间距 | 卡 `.52rem`、小块 `.45–.5rem`、胶囊 `999px`；卡内 `padding: 1.1rem 1.2rem`（≤670px 统一 `1rem`）；块间 `gap: .75rem / 1rem` |
| 语义四色 | Safe `#0b5e45/#e3f5ec/#2f9b74` · Error `#8f2a20/#fdecea/#c4473a` · Warning·Disclaimer `#7a4e00/#fff4dc/#c58a14` · Neutral `#4c5f5d/#eef2f1/#9aaba8` |
| 代码井（唯一深色块） | 底 `#14261e`、字 `#e8efe9`（≈13:1）、选区 `#2f9b74` 40%、边 `#2c4a3c` |
| 焦点环 | `outline: 2px solid var(--forest); outline-offset: 2px`（代码井内改 `#8fd3b4`） |

通用：全部逻辑属性；数字/百分比/金额 `font-variant-numeric: tabular-nums`；阿语标题 `letter-spacing: 0`；RTL 内 LTR token 用 `<bdi dir="ltr" class="ltr-token">` + 390px 下 `overflow-wrap: anywhere`。

## 2. Saudi Nitaqat Calculator（`/ar/saudi-nitaqat-calculator`，`NitaqatLandingShell.tsx` + `saudi-nitaqat-entry.ts`）

**结构（仅加类名/包裹层）**
- `<main className="a11-landing a11-nitaqat">`；`h1` + 描述同 A9 落地页头部节奏。
- `p[role=note]` → 加 `className="a11-note"`：Disclaimer 色，`border-inline-start: 4px solid #c58a14`，`.88rem`，放在表单卡**上方紧贴**，不加图标、不加粗整句（"诚实但安静"）。
- `form#saudi-nitaqat-form` → `className="calc-card a11-nitaqat-card"`。桌面 ≥920px：两个 `fieldset` 并排 `grid-template-columns: repeat(2, minmax(0,1fr))`，`#nitaqat-target` 行与提交按钮独占一行（`grid-column: 1 / -1`）；≤920px 单列。
- `fieldset`：`border: 1px solid var(--line)`（≥3:1，禁浅灰 1.3:1），`legend` 用 forest 小标题 `.95rem/700`。每个 `<p>` 改成 label 在上、input 在下的两行网格（`display:grid; gap:.3rem`），input `inline-size:100%`、`min-block-size:2.6rem`、`text-align:start`、tabular-nums；`[aria-invalid=true]` → Error 边框 + 浅底。
- 提交按钮：主按钮样式（forest 实底，白字），桌面 `justify-self:start`，≤670px `inline-size:100%`。

**结果读数 `output#nitaqat-result`（核心视觉）**
- 加 `className="calc-result a11-nitaqat-result"`，未 hidden 时：
  1. 巨幅百分比 `#nitaqat-percentage`：`var(--editorial)`、`clamp(2rem, 5vw, 2.8rem)`、tabular-nums、forest。
  2. 状态胶囊 `#nitaqat-band`：由 entry 在 `result.dataset.band = estimate.planningBand` 驱动——`meets-target` 用 Safe 色，`below-target` 用 Warning 色（**不用红**：低于内部规划目标不等于官方红带）。
  3. **比例刻度条**（新增 `<span class="a11-gauge" aria-hidden="true"><span class="a11-gauge-fill"/><span class="a11-gauge-target"/></span>`）：entry 用 `result.style.setProperty('--ratio', pct)`、`('--target', targetPct)`；填充 `inline-size: calc(var(--ratio) * 1%)`，目标刻线 `inset-inline-start: calc(var(--target) * 1%)`。轨道 `#eef2f1` + `1px #9aaba8` 边，块高 `.6rem`，RTL 下自然从右起。纯装饰，读屏只读文字。
- entry 增量 ≤ ~150 B（两行 setProperty + 一行 dataset），确保独立壳 ≤ 12 kB。`reset()` 里清除 `data-band`。
- 官方五档**静态图例**（可选、纯 HTML/CSS、不随结果高亮）：一行 5 个 Neutral 小胶囊 "بلاتيني · أخضر مرتفع · أخضر متوسط · أخضر منخفض · أحمر" + 一句"يُحدَّد النطاق الرسمي على منصة قوى"。若加此段，需同步确认预渲染文本断言与 FAQ Schema 不受影响；拿不准就不加。

**导出按钮** `div` → `className="a11-actions"`：`display:flex; flex-wrap:wrap; gap:.6rem`；`#nitaqat-handoff`（PDF）主按钮，`[data-starter-csv]` 次按钮（surface 底 + forest 1px 边）。≤670px 两键各占满行。`hidden` 时不占位（勿给 `display` 覆盖 `[hidden]`，加 `.a11-actions [hidden]{display:none}`）。
- FAQ `dl`：每组 `div` 做细线分隔卡（`border-block-end:1px solid var(--line)`），`dt` 700、`dd` muted `.9rem/1.7`。底部 `nav ul` 横排胶囊链接，≤670px 纵排满宽。

## 3. Procurement & Payslip Guide（`/ar/arabic-purchase-order-payslip-pdf`，`ProcurementPayslipLandingShell.tsx`，0 B JS）

- `<main className="a11-landing a11-procure">`；两个模板 `section` 外包 `<div className="a11-compare">`：桌面 `repeat(2, minmax(0,1fr))` + `grid-template-rows: subgrid`（4 行：缩略头 / 标题 / 规格表 / CTA），使两卡 CTA 底边像素齐平；≤760px 单列。不支持 subgrid 时降级为 flex 列 + CTA `margin-block-start:auto`。
- 每卡顶部纯 CSS 缩略头（复用 `.mena-doc-thumb` 视觉，`block-size:4.6rem`）：左上 `bdi.ltr-token` 编号 —— 采购单 `PO-00123`，工资单用画廊真实编号 `PS-00123`（不要另造 `00123`，保持全站一致）。
- 标题下新增 3 行事实规格 `dl.a11-spec`（`dt` muted 小字 / `dd` 实值，`grid-template-columns: auto 1fr`）：
  - 采购单：رقم الأمر `PO-00123` · الإجمالي `{{Tafqeet}}` · الأعمدة（المورد/البنود/الكمية）
  - 工资单：الصافي `{{Tafqeet}}` · التاريخ `{{HijriDate}}` · التأمينات/الاستقطاعات
  - 所有 `{{…}}`、编号、币种包 `<bdi dir="ltr" class="ltr-token">`，mono 字体 `.85rem`、Neutral 胶囊底。**GOSI 掩码**仅当模板真有该字段时写出，否则只写"التأمينات"——不虚构能力。
- 现有 `<a>` CTA 保留 href 与文案，加 `className="a11-cta"`：forest 实底按钮外观（`min-block-size:2.75rem`、满卡宽），`:focus-visible` 环可见。
- 段落描述 `max-inline-size: 62ch`、行高 1.85；FAQ / nav 与 §2 同款，两页视觉同一套。

## 4. 10 卡 MENA Starter Gallery（`StarterGallerySlot.tsx`）

- **列数只允许 5 / 2 / 1**（10 % 3 = 1、10 % 4 = 2 都会孤卡）。改用容器查询而非视口：`.mena-starter-wrap{container-type:inline-size}`；
  `@container (min-width: 1060px){ grid-template-columns: repeat(5, minmax(0,1fr)) }`、`(min-width: 560px)` → 2 列、更窄 → 1 列。删除/覆盖现有 `@media (max-width:1080px)` 中的 2 列与默认列数，避免 3/4 列中间态。1440 视口实测 5×2；390 视口 1×10。
- **基线对齐**：`li.mena-starter-card{display:grid; grid-row:span 3; grid-template-rows:subgrid}`，`button.mena-starter-btn` 同样 `span 3 + subgrid`（缩略头 / `.mena-card-body` / `.mena-card-cta`），同排 CTA `top/bottom` 必须完全一致（EN/AR/ZH 三语实测）。`@supports not (grid-template-rows: subgrid)` 降级：按钮 flex 列，CTA `margin-block-start:auto`。
- **分类节奏**（不重排顺序，E2E 可能依赖顺序）：在 `starterMeta` 加 `group: 'finance'|'hr'|'ops'` 并输出 `data-group` 到 `li`：finance＝receipt/invoice/quotation/purchase-order，hr＝certificate/attendance/leave/eosb/payslip，ops＝delivery。视觉只体现在缩略头 `border-block-start: 3px` 颜色（finance forest、hr `#2f9b74`、ops `#c58a14`），不加分组标题、不改布局。若该文件在入口 chunk，改用 `[data-testid$="purchase-order"]` 等属性选择器纯 CSS 实现。
- 卡面：缩略头 `block-size:4.6rem; overflow:hidden`；标题 2 行截断（`-webkit-line-clamp:2`），描述 3 行截断，防止某卡文字多撑高整行；`[aria-current]` 卡用 forest 2px 边 + `--green-soft` CTA 底。
- BiDi：`.mena-doc-code`、所有 `bdi[dir=ltr]` 胶囊 `white-space:nowrap`，390px 下胶囊行 `flex-wrap:wrap`；`PO-00123` / `SAR · KWD` / `OMR · AED` 不得断行或倒序。`busy` 禁用态降透明度 .6 且保持边框对比度。

## 5. Offline CLI Recipe Builder（`CliRecipeSlot.tsx`）

- 根 `<form>` 加 `className="a11-cli"`；`p` 说明 muted `.86rem`。两个路径 input 使用工作台抽屉现有 `.full-control` 样式，仅补 `font-family:var(--mono)`、`dir=ltr` 文本 `text-align:left`。
- `dl`（文件名规则/自动字段/币种）→ 3 行紧凑键值网格 `grid-template-columns: max-content 1fr`，`dd bdi` 用 mono Neutral 胶囊，可横向 `overflow-wrap:anywhere`。
- **Shell 切换**：保留原生 `<select data-testid="starter-recipe-shell">`、`value` 不变（准则 #1：不隐藏被测控件）。视觉做成"分段胶囊感"的紧凑 select：`inline-size:auto; min-inline-size:11rem`、forest 1px 边、`border-radius:999px`、左右 padding `.9rem`。选项文案可改为 `Bash / zsh` 与 `PowerShell`——**仅当** grep 确认测试只按 `value` 选择、没有断言 `POSIX` 文本时才改，否则保持 `POSIX`。
- **代码井** `textarea[data-testid=starter-recipe-command]`：深色令牌（§1），mono `.84rem/1.6`，加属性 `wrap="off"` + CSS `white-space:pre; overflow-x:auto; inline-size:100%; max-inline-size:100%; resize:vertical; min-block-size:6.5rem`；父 label `min-inline-size:0`，确保 390px 下只有井内横滚、页面 `scrollWidth <= innerWidth`。`dir=ltr` 在 AR 界面也左对齐。
- **按钮组**：build / copy / download 三键同高 `2.5rem`；copy 为主按钮。复制反馈不改按钮文字（保 exact 文案）：新增 `data-copied={copied?.command === command ? String(copied.ok) : undefined}`，CSS `[data-copied=true]` → Safe 底色 + `::before { content: "✓" / "" }`（替代文本为空，读屏不重复播报）；`[data-copied=false]` → Warning 边框。真正文字反馈仍由唯一 `p[role=status]` 输出，样式 Safe/Warning 小字条，空时 `min-block-size:1.4em` 防跳动。
- 视觉须与抽屉其他 A2/A9 面板一致：无额外卡壳阴影，仅 `gap:.75rem` 纵向节奏。

## 6. 四张 Edge 截图验收单（gemini-ui-craft 自查 → 统筹 `read_file` 二审）

| # | 页面 / 状态 | 视口 / 方向 | 必过项 |
|---|---|---|---|
| S1 | `/ar/saudi-nitaqat-calculator`，填 `8/2/50% vs 10/0/100%`、目标 30 后提交，显示结果 + 两个导出键 | `390×844` RTL | 无横向溢出；label/input 零重叠；大字百分比 + 胶囊 + 刻度条从右起且目标刻线位置正确；免责条安静可读；导出键满宽不挤 |
| S2 | `/ar/arabic-purchase-order-payslip-pdf` 首屏 + 对比卡 | `1440×900` RTL | 两卡等高、CTA 底边齐平；`PO-00123` / `PS-00123` / `{{Tafqeet}}` / `{{HijriDate}}` 不倒序不断行；DevTools Network JS = 0 |
| S3 | `/tools/arabiform/` EN 界面，画廊展开 | `1440×900` LTR | 5×2 无孤卡；同排 10 卡标题起点与 CTA 上下沿逐像素一致；分类顶边色节奏可辨但克制 |
| S4 | `/tools/arabiform/` العربية 界面，载入 `purchase-order` + 样例后打开 CLI 配方并生成 PowerShell 命令、点复制 | `390×844` RTL | 画廊 1 列；代码井深色、井内横滚、页面零溢出；复制态 ✓ 反馈 + status 文案；select 胶囊不孤立占行 |

**每张图附带数值（写进 QA 报告）**：`scrollWidth <= innerWidth`、`console=0`、`outbound=0`、焦点环 ≥3:1（Tab 走一遍 `summary`/按钮/select）。
**发版门**：3 挂载构建 → 深挂载入口 raw ≤ 247,974 B（+0 B）、gzip < 78 kB；Nitaqat 壳 ≤ 12 kB；Procurement 页 0 B JS；CSP 无 `<style>`/外链；Vitest 全绿；Edge E2E **302/302**。任一项或任一处小瑕疵（淡边框、孤卡、断行 token、按钮错位）→ 就地修、重拍、重看后再 commit。

## 7. 明确不做

不改官方阈值/文案语义、不新增依赖与字体、不动入口三文件、不新建 CSS 文件、不引入动画库；不为"更好看"改写现有 FAQ 文本（影响 FAQPage Schema）。

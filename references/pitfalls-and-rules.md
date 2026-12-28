# 实战避坑清单与质量红线

本文件收录本平台在 13 轮全量 E2E、两轮截图自查与真实用户验收中实际踩过并修好的问题。改代码或遇到异常现象时先对照本清单排查，不要重复试错。

## 目录
- 1. 滚动锁与「无法下拉」问题（最高频验收反馈）
- 2. 横向溢出与响应式栅格陷阱
- 3. inline.py 离线合规拦截规则与源码禁忌
- 4. 学生模式「答案隐藏」防泄露红线
- 5. 参数与 handle 渲染机制常见坑
- 6. 画布标签与 SVG 绘制规范
- 7. E2E 测试兼容事实与运行环境坑

---

## 1. 滚动锁与「无法下拉」问题（最高频验收反馈）

### 现象
首页、教材中心、教学设计、教师工作台等所有非课件页面只能看到第一屏，鼠标滚轮、`window.scrollTo` 完全无效，`window.scrollY` 恒为 0；`documentElement.scrollHeight` 等于视口高度，但 `body.scrollHeight` 有几千像素高。顶栏 `.mv-scrolled` 滚动样式和路由切换 `window.scrollTo(0,0)` 也同时失效。

### 根因
`src/template.html` 顶部有 `<style>/*@inline base.css*/</style>`。打包时 `inline.py` 会把技能 `base.css` 内联进来，其中包含单屏舞台专用约束：
`html, body { margin: 0; height: 100%; overflow: hidden; }`

这条规则对 `html` 和 `body` 同时设了 `overflow-y: hidden` 和固定高度。只改打包后的成品 HTML 没用——每次跑 `build.py` 都会从 `template.html` 重新内联 `base.css` 把问题带回来。**必须在 `src/styles.css` 最末尾覆盖。**

### 正确的覆盖规则（已内置在 `src/styles.css` 末尾，切勿删除）
```css
html { height: auto !important; min-height: 100%; overflow-x: hidden !important; overflow-y: auto !important; }
body { height: auto !important; min-height: 100vh; overflow: visible !important; }
body.mv-course-open { height: 100vh !important; overflow: hidden !important; }
@media (max-width: 1023px) {
  html { overflow-y: auto !important; overflow-x: hidden !important; }
  body.mv-course-open { height: auto !important; min-height: 100vh !important; overflow: visible !important; }
}
```
要点解释：
- `body` 用 `overflow: visible` 且让 `html` 承担根滚动（`overflow-x: hidden; overflow-y: auto`），避免 `overflow-x: hidden` 把 `body` 的 `overflow-y: visible` 计算成 `auto` 而产生双层滚动盒。
- **桌面课件页（`body.mv-course-open` 且宽 ≥1024px）**：本来就是 `position: fixed` 的一屏舞台覆盖层（设计如此，保证课堂整屏演示），整页不滚动是对的；要滚动的是左栏 `.mv-cv-left`（`overflow-y: auto`）和底部 `#mv-cv-tabbody`。
- **窄屏课件页（<1024px）**：`course.js` 会给 `body` 加 `mv-course-open`，媒体查询把画布改为流式纵向排布，因此必须放开 `body.mv-course-open` 的高度与 `overflow`，否则手机端课件下半部分的参数滑块和标签页永远拉不到。

## 2. 横向溢出与响应式栅格陷阱

解开根滚动后，根元素的 `scrollWidth` 会如实暴露超宽内容。本平台真实出现过以下三类「页面被撑宽到屏幕外」问题：

### 2.1 CSS Grid 裸 `1fr` 的 `min-content` 陷阱
- **原因**：`grid-template-columns: 1fr` 等价于 `minmax(auto, 1fr)`，轨道最小宽度取内容的 `min-content`。
  教学设计页教案「七、教学过程（六环节）」5 列大表格（内含多个输入框）的 `min-content` 宽度达 **1007px**，桌面端 `minmax(0, 1fr)` 能挡住，但窄屏媒体查询把双栏改成 `grid-template-columns: 1fr` 后，轨道直接被撑到 1087px，连左栏 `<select>` 都被拉成 1045px 宽！
- **规则**：
  1. 所有媒体查询里的单列化一律写 `grid-template-columns: minmax(0, 1fr)`；
  2. grid 直接子项加 `min-width: 0`；
  3. 所有 `<table class="mv-table">` 外层必须包 `<div class="mv-table-wrap">`（CSS 已设 `max-width: 100%; overflow-x: auto`），让宽表格在卡片内部横向滚动而不是撑破页面。

### 2.2 内联 `style` 覆盖媒体查询（极隐蔽）
内联样式优先级高于普通样式表（即使写在媒体查询里，不加 `!important` 也压不过内联样式）：
- 工作台「课件 DIY」曾写 `style="grid-template-columns:minmax(0,1fr) 440px;"`、数学参数编辑写 `minmax(0,1fr) 380px`。它们在 `.mv-wb-main` 内部嵌套复用 `.mv-design-layout`，窄屏下固定 `440px` 列把第一列 `minmax(0,1fr)` 压成 **`0px`**（卡片实测宽度只剩 42px，滚动容器宽 0px，里面的表格直接溢出到页面外）。
- 课件底部快捷键提示 `<span class="mv-c-key-hint" style="display:inline-block;...">` 的内联 `display:inline-block` 压过了窄屏媒体查询的 `.mv-c-key-hint { display: none; }`。
- **正确做法**：固定宽度双栏改用专用类（如 `.mv-diy-grid` / `.mv-param-grid`，在 CSS 里写桌面列宽和 `@media (max-width: 1380px)` 单列覆盖）；动态列数用 CSS 变量（如 `style="--qz-n:3"` + 类 `.mv-quiz-cols { grid-template-columns: repeat(var(--qz-n,3), minmax(0,1fr)); }`）；不要给希望被响应式规则隐藏的元素写内联 `display`。

### 2.3 `repeat(auto-fill, minmax(320px, 1fr))` 在窄容器溢出
当父容器内宽小于 320px（如手机上卡片嵌套）时，`minmax(320px, 1fr)` 最小仍有 320px 会撑破容器。统一改写为 `minmax(min(320px, 100%), 1fr)`（`min()` 在 CSS Grid `minmax` 中浏览器支持良好）。

## 3. inline.py 离线合规拦截规则与源码禁忌

`build.py` 最后一步调用 `interactive-teaching/scripts/inline.py`。它不仅是内联器，也是**静态安全扫描器**，会在以下位置拦截：
- HTML 外部脚本/样式/图片引用、远程 URL、外链跳转；
- CSS 中的远程 `url(http...)` 与外链；
- **JS 代码、字符串字面量以及注释中的网址字面量**：包括 `https://...`、`http://...`（SVG 命名空间 `http://www.w3.org/2000/svg` 等标准 XML 命名空间除外）、`www.xxx`、域名后缀（如 `.com`、`.cn`、`.org`、`.net`、`.edu`、`.gov` 组合成的域名）、以及 `.html` 网页文件字样。

实操守则：
1. **新增代码注释全部用纯中文**（不要写示例 URL，也不要写 `test.html` 这种字符串在注释里，会被误判为网页文件引用）。
2. **不要把含 URL 的 JSON 直接复制进 `src/e2e-data.js`**：E2E 详情文本里可能带 `file://` 路径、`http://` 字样或域名，必须先运行 `scripts/embed_e2e.py` 清洗后再嵌入。该脚本会自动把网址替换为「离线资源」等中文词，保留 `note` 说明字段，且默认拒绝嵌入未全数通过的测试记录。
3. `src/` 内公式渲染用 `tex('$...$')` 即可，**不要自己引入 CDN 版 KaTeX/MathJax 链接**——`inline.py` 会拦截，且违反断网离线要求。

## 4. 学生模式「答案隐藏」防泄露红线

本平台面向真实课堂探究教学，课件核心设计是**先观察、先猜想，后揭晓结论**。

### 判定口径
揭晓态 `reveal = (s.mode === 'teacher' || !!s.showAnswer)`。当学生模式且「答案：隐藏」时：
- `#mv-course-root [data-locked="1"]` 的元素数量必须 ≥ 1（E2E 有硬断言）；
- 主画布 SVG、右栏公式框 `#mv-cv-formula`、读数区 `#mv-cv-readouts`、状态说明区**四路都不能泄露结论**。

### 真实修过的泄露事故（引以为戒）
1. **勾股逆定理（`pyth` 的 `inverse` 子场景）**：曾在隐藏态画布上画出「直角三角形」文字、`90°` 度数标注和直角符号——学生还没探究就直接看到答案！修复：隐藏态只画三边与长度读数（`u, v, w`）与「能否构成三角形」的测量观察，不画直角符号、不写「直角」结论词。
2. **按角分类标签泄露（`triang`）**：按钮名或状态标签含「按角分类」直接暴露分类结论维度 → 把结论性按钮标签或读数项加入 `course.js` 的 `MASK_LABELS`（如 `按角分类`、`能否构成三角形`、`位置关系`、`P 的位置` 等按模型具体评估加入）。
3. **轴对称最短路径（`sym` 的 `path` 子场景）**：`P` 点标签或参数标签直接显示对称点坐标 → 把展示文本改为坐标量 `m.P[0]` 等中性数值或保持几何点字母，不在隐藏态写「对称点重合/连线最短」结论。
4. **横幅自动遮蔽兜底**：`course.js` 会自动把底部 `y >= L.area.y + L.area.h - 38` 且长度 ≥14 字、无 `data-obs="1"` 的 `<text>` 在未揭晓时替换为「观察与思考…」。自定义长句若想保留实测读数必须加 `data-obs="1"` 并确保内容确实只是读数而非结论。

### 新增模型自查口诀
改完或新增模型后，切到「学生模式 + 答案：隐藏」，遍历**每一个子场景按钮（`data-mv-act`）与 5 个教学步骤**，肉眼扫一遍画布文字和右栏公式，问自己：「学生不看教材现在能不能直接从屏上抄到定理结论？」能抄到就是泄露，必须改为实测数值与引导性提问。

## 5. 参数与 handle 渲染机制常见坑

- **`hideWhen` 函数被 JSON 克隆吞掉**：`registry.js` 的 `mergeParams` 用 `JSON.parse(JSON.stringify(p))` 复制参数，`hideWhen` 函数会丢失！所以 `course.js` 的 `effectiveParams()` 特意以 `impl.params` 为底（`Object.assign({}, bp)` 保留原函数引用）再叠加存档的数值字段。**不要「简化」`effectiveParams` 为直接遍历 `C.def.params`**，否则不同子场景互斥滑块会全部同时冒出来。
- **孤儿手柄复活**：拖动或切换场景时，手柄重绘要幂等同步；条件不满足的手柄必须在 `syncHandles` 里通过 `D.handle(..., { hide: true }, ...)` 或条件分支正确隐藏/清理，不能让它留在上一帧坐标被学生误拖。
- **手柄光环遮挡文字标签**：`D.handle` 选中/主驱动手柄自带大半径高亮环（半径可达 30–40px），若文字标签紧贴手柄原点（如一次函数截距标签放在 `(0, b)` 原点处），会被光环盖住。标签位置通过 `D.safeLabel` 候选偏移避开手柄点（`geoReserve` 预留半径适当加大）。
- **滑块数量与 E2E 定位**：一个 `key` 只对应一个可见滑块（`controls` 里手写 `data-mv-param="key"` 时，默认滑块不会重复渲染，E2E 定位更稳定）。切子场景时若滑块集合变化，确保 `params` 的 `hideWhen` 写准确（例如 `mv-12` 初态 `angle` 显示 `aDeg/bDeg/cDeg`，切 `line` 后只显 `r/d/lAngle`）。

## 6. 画布标签与 SVG 绘制规范

- **三线八角交点编号（`parallel`）**：上方交点角号 1、2、3、4（左上 1、右上 2、左下 3、右下 4 或教材对应位置，以教材标准角位为准），下方交点角号 5、6、7、8；历史上曾出现上下交点对应角画反，改角度代码后务必肉眼核对同位角（如 ∠1 与 ∠5）是否在同一方位！
- **窄坐标网格刻度防挤压**：二次函数（`quad`）缩放较小时，若 x 轴和 y 轴每个整数都标数字，相邻标签会重叠。采用「x 轴标整数、y 轴隔整数标字」或根据像素间距自动抽稀，保证相邻标签外接框不重叠。
- **刻度文字避让轴标题与 `-1`**：`mv-05` 曾出现横轴 `−1` 与纵轴 `−1` 外接框在角部微触（15px²）。给刻度文字预留 `geoReserve` 时考虑字体真实高度（预留约 28px），负号 `−`（U+2212）占宽但视觉偏上，避免紧贴坐标轴原点对角位置。
- **文本对齐**：底部卡片标题或多行说明若左对齐，显式设 `text-anchor="start"` 并以统一的 `pLeft` 左边界对齐（参考 `mv-14` 概率面板修复），不要一会儿 `middle` 一会儿默认 `start` 导致视觉错位。
- **退化与极值无 `NaN`**：圆半径 `r = 0`、位似比 `k = 0`、三角形三点共线、一元二次 `a = 0`、分母为 0 等情形必须在 `model` 里给出安全分支，并在画布上给出明确提示（如「a = 0 时图象退化为直线」），绝不显示 `NaN` / `Infinity` / `undefined`。
- **SVG 属性合法性**：通过 `svgEl` 设置属性时不要把 `undefined` 或非法值写进 `d`、`transform` 或数值属性（E2E 会捕获 console.error）。

## 7. E2E 测试兼容事实与运行环境坑

### DOM 与数据事实（写或改测试脚本前核对）
- 参数按钮：`data-mv-act="动作名"` + **`data-val="值"`**（不是 `data-arg`）。
- 动作处理入口：`course.js` 事件委托处理 `[data-mv-act]`、`[data-mv-check]`、`[data-mv-param]`、`[data-mv-key]`。
- 全局对象：`MathCore`、`MV_TYPES`、`MV_COURSE`、`MV_GET_DEF`、`MathCoreTests`；没有 `window.MV`。
- 模块特殊结构（E2E 断言要按模块特性写，不能一刀切）：
  - `mv-12`（圆）：`angle` 场景 3 个滑块 `aDeg/bDeg/cDeg`，切 `line` 场景后 3 个滑块为 `r/d/lAngle`；切 `line` 后默认态若出现圆压顶横幅需调 `d` 或场景参数。
  - `mv-11`（二次函数）：未勾选叠加对比时只显示 `a, b, c`（不显示 `a2, b2, c2`）。
  - `mv-10`（一次函数）：未勾选叠加对比时只显示 `k, b`（不显示 `k2, b2`）。
  - `mv-14`（概率）：**无几何拖拽把手**（`.bd-handle` 数量为 0 是正常设计），不要用通用几何拖拽断言测它，用「播放」或「10/100/1000 次试验」按钮测状态推进。
  - 鼠标拖拽测试：取 `.bd-handle` 的 `getScreenCTM()` 原点换算屏幕坐标后再 `mouse.move / down / move / up`（因为桌面 `.mv-cv` 有 CSS `transform: scale()` 缩放，`getBoundingClientRect()` 中心与手柄圆心一致但用 `getScreenCTM` 最精确）。

### 运行环境坑
- **前台 `sleep 5` 被拦截**：当前 Bash 工具会拒绝前台 `sleep 5` 命令；等待发布状态等场景请用 `Wait` 工具。
- **Chromium 路径**：本环境浏览器二进制通常在 `/usr/local/bin/chromium`，必须带 `args=["--no-sandbox"]`。技能内的 `tests/e2e.py` 和 `scripts/check_layout.py` 已内置自动探测（`--chromium` 参数 → `CHROMIUM_PATH` 环境变量 → `which` → 常见绝对路径），换机器一般无需手改。
- **Bash 超时设置**：全量 65 用例 E2E 实测约 134 秒，调用 Bash 时把 `timeout` 设为 `300000` ms，避免跑到一半被默认 120 秒超时杀掉（被杀后 `e2e-results.json` 不会更新，容易误把旧结果当新结果嵌入！重跑前可先记录 `e2e-results.json` 的 `ranAt` 或确认进程退出码为 0 且日志末尾出现 `E2E SUMMARY`）。
- **测试记录数据时效**：`src/e2e-data.js` 只代表上一次嵌入时的真实结果。任何源码修改并重打包后，若对外宣称「65/65 通过」，必须本轮真实跑过 `e2e.py` 并用 `embed_e2e.py` 更新内嵌数据；否则必须如实说明内嵌数据是历史基线。

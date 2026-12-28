# MATH VISION 平台架构与扩展契约

本文供修改源码、调整模型接口或新增课件模块前查阅。所有函数签名与字段名均来自 `src/` 实际代码。

## 目录
- 1. 工程文件与构建依赖顺序
- 2. Hash 路由、关键 DOM 与全局对象
- 3. 14 个内置模块与模型类型对照表
- 4. 三层驱动机制：MV_CATALOG × MV_TYPES × MV_STORE
- 5. MV_TYPES 完整接口契约
- 6. 绘图与交互辅助 API（坐标映射、手柄、标签防重叠、仪器库全局函数）
- 7. 新增第 15 个模型的完整代码模板
- 8. MV_CATALOG 元数据字段规范

---

## 1. 工程文件与构建依赖顺序

`scripts/build.py` 按以下固定 `JS_ORDER` 拼接（顺序不可乱，后者依赖前者的全局对象）：

1. `textbook_data.js` → `window.TEXTBOOK_BOOKS`（人教 2024 修订六册目录树、章节、小节、综合与实践）
2. `data.js` → `window.MV_CATALOG`（14 个模块教学内容元数据）、`window.MV_VERIFY_META`（三态核验徽标）等
3. `mathcore.js` → `window.MathCore`（纯函数模型集合，如 `modelNumline`、`modelBalance`、`fnum` 数字格式化、`clamp` 等）
4. `draw-utils.js` → `window.MV_DRAW`（绘图工具集 `D`：`safeLabel`、`arrow`、`handle` 等）与模块共享视图辅助
5. `mv-modules-a.js` → 注册 `MV_TYPES.numline / balance / parallel / coord / sys2`（模块 01–05）
6. `mv-modules-b.js` → 注册 `MV_TYPES.triang / cong / sym / pyth / linear`（模块 06–10）
7. `mv-modules-c.js` → 注册 `MV_TYPES.quad / circle / homo / prob`（模块 11–14）
8. `storage.js` → `window.MV_STORE`（localStorage 持久化封装）
9. `registry.js` → 合并目录、模型默认参数、本地存档与自定义课件，导出 `MV_MODULE_DEFS` / `MV_GET_DEF` / `MV_INITIAL_STATE` 等
10. `lesson-engine.js` → 本地规则教案生成引擎（不联网、不调云端 AI，生成 6 环节合计精确匹配课时的教学设计）
11. `math-tests.js` → 实时数学与模型自检集（`run()` 内 `check()` 注册断言，页面运行时实算，结果约 115 项，随用例增减）
12. `e2e-data.js` → `window.MV_E2E_DATA`（上次真实 Chromium 端到端测试清洗后的存档数据）
13. `course.js` → 课件独立页运行时 `window.MV_COURSE`（舞台缩放、滑块与手柄绑定、步骤/挑战/测验、隐藏态遮蔽、播放与撤销重做）
14. `pages-a.js` → 首页、教材中心、动态可视化列表、课件独立页以外的前台页面与预览缩略图
15. `pages-b.js` → 教学设计页、教师工作台、资源中心与测试记录页
16. `app.js` → 路由 `route()`、顶栏、全局搜索、收藏夹弹窗、初始化挂载（完成置 `window.__MV_READY__ = true`）

`template.html` 由 `build.py` 替换两处占位后交给 `inline.py`：
- `/*@inline styles.css*/`（在第二个 `<style>` 内）→ 替换为 `src/styles.css` 全文。
- `<!--@mv-src-->` → 替换为按 `JS_ORDER` 包好的 `<script>...</script>`（其中 `</script` 已转义为 `<\/script`）。
- 其余 `/*@inline base.css*/`、`<!--@inline icons.svg-->`、`/*@inline canvas.js*/`、`/*@inline components.js*/`、`/*@inline instruments/geometry.js*/` 由 `inline.py` 自动从 `interactive-teaching` 技能资产内联（并自动补入 `instruments/math.js`）。

## 2. Hash 路由、关键 DOM 与全局对象

### Hash 路由表（`app.js` 的 `route()` 解析）
| 页面 | Hash 写法 | 说明 |
| --- | --- | --- |
| 首页 | `#home` | 默认页；四大领域导航、核心课件卡、实时数学生态概览等 |
| 教材中心 | `#textbook` 或 `#textbook?book=7x` | `book` 取值 `7s, 7x, 8s, 8x, 9s, 9x`；左章节目录树 + 中间目录/右练习课标 |
| 动态可视化 | `#explore` | 14 个核心课件卡片 + 自定义课件，支持册别筛选与领域筛选 |
| 教学设计 | `#design` 或 `#design?module=mv-10` | 左侧参数表单（课件、课时 40/45、学情、侧重点、分组、补充要求）+ 右侧 6 环节可编辑教案 |
| 教师工作台 | `#workbench` | 左侧 `.mv-wb-side` 子导航（共 9 个按钮入口）：概览/教案库/错题与练习/课件 DIY/数学参数编辑/数据与存储/版本快照等 |
| 资源中心 | `#resources` 或 `#resources?tab=tests` | 教案/题库/收藏/教材核验说明/测试记录等 tab |
| 测试记录页 | `#resources?tab=tests` | 展示 `MV_E2E_DATA` 内置记录 + 页面现场实时重跑自检按钮 |
| 课件独立页 | `#course=mv-01`（可追加 `&from=%23explore`） | **分隔符是 `=`，不是 `/`**。桌面固定舞台、窄屏纵向流式 |

- 顶栏导航按钮是 `<button data-nav="home|textbook|explore|design|workbench|resources">`（不是 `<a>`）。
- 路由切换（非课件普通页之间）默认执行 `window.scrollTo(0, 0)` 回顶（`opts.keepScroll` 时保持原滚动位置），滚动时自动给 `.mv-nav` 切换 `.mv-scrolled` 样式。

### 课件页关键 DOM ID / 类名（写测试脚本时直接使用）
- 外层容器：`#mv-course-root`、`.mv-cv-viewport`（桌面 `position: fixed; inset: 0; z-index: 950; overflow: hidden`）、缩放根 `.mv-cv`（桌面设计尺寸 1920×1080，`transform: scale(...)` 居中）。
- 顶栏：`#mv-cv-mode-stu`（学生模式）、`#mv-cv-mode-tea`（教师模式）、`#mv-cv-ans-btn`（文字 `答案：隐藏` 表示当前隐藏态）、`.mv-cv-top-right`（右侧按钮组）。
- 三栏主区容器 `.mv-cv-main`：左栏滚动容器 `.mv-cv-left`（内部 `#mv-cv-left-body` 放滑块与 `controls`）、中央 `.mv-cv-center`、右栏 `.mv-cv-right`。
- 画布：`svg` 舞台（class `.bd-stage.mv-cv-stage`），场景 `<g>` 图层为 `C.el.scene`。
- 底部控制条 `.mv-cv-ctrl`（`#mv-cv-play-btn` 播放/暂停、撤销 `#mv-cv-undo`、重做 `#mv-cv-redo`、步骤数字按钮）。
- 底部教学栏目：`.mv-cv-tabbar`（8 个按钮 `.mv-cv-tab`：情境导入、核心概念、教学目标、探究任务、规律总结、易错警示、教师讲解、课堂练习；窄屏横向内部滚动），内容容器 `#mv-cv-tabbody`（桌面 `height: 176px; overflow-y: auto`）。
- 右栏信息框：公式框 `#mv-cv-formula`、读数容器 `#mv-cv-readouts`（遮蔽项带 `data-locked="1"`）、状态标签 `#mv-cv-state-tag`、状态说明 `.mv-note-text`。

### 可用全局对象速查
- **数学与模型**：`MathCore`（纯函数与 `fnum`/`clamp`）、`MV_TYPES`（模型实现表）、`MV_CATALOG`（静态元数据）、`MV_MODULE_DEFS()`、`MV_GET_DEF(id)`、`MV_INITIAL_STATE(def, useSaved)`、`MathCoreTests`（自检运行接口）。
- **存储与课程**：`MV_STORE`（`getSave(id)`、`getCustoms()`、`isFavCourse(id)` 等）、`MV_COURSE`（`open(id, opts)`、`close()`、`isOpen()`、`current()`）、`MV_DRAW`（绘图工具 `D`）。
- **状态就绪标志**：`window.__MV_READY__ === true`。
- **注意**：不存在全局 `window.MV` 对象！写脚本测试时不要写 `MV.xxx`。
- **localStorage 键**（仅存本机浏览器，清缓存即重置；不是云端账号同步）：
  `mv_course_saves_v1`（课堂保存的参数/文案覆盖）、`mv_courses_v1`（自定义课件 DIY）、`mv_favs_v1`（收藏）、`mv_lessons_v1`（已存教案）、`mv_mistakes_v1`（错题/练习）、`mv_resources_v1`、`mv_versions_v1`（版本快照）、`mv_test_history_v1`（自检历史）。

## 3. 14 个内置模块与模型类型对照表

| id | num | 模型 type（源码位置） | 课件名称 | 教材位置（人教 2024 修订） | 核验态 | 滑块参数 key（`params`） |
| --- | --- | --- | --- | --- | --- | --- |
| mv-01 | 1 | `numline`（a） | 数轴上的相反数与绝对值 | 七上 第1章 有理数（1.2.2–1.2.4） | pending | `x` |
| mv-02 | 2 | `balance`（a） | 一元一次方程与等式天平 | 七上 第5章 一元一次方程（5.1.1–5.2） | pending | `k, m`（见源码 `params`） |
| mv-03 | 3 | `parallel`（a） | 三线八角与平行线判定 | 七下 第7章（7.1.3, 7.2.2, 7.2.3） | pending | `alpha1, delta, phi` |
| mv-04 | 4 | `coord`（a） | 平面直角坐标系与平移 | 七下 第9章（9.1.1, 9.2.2） | **ok** | `dx, dy` |
| mv-05 | 5 | `sys2`（a） | 二元一次方程组与图象交点 | 七下 第10章（10.1, 10.2） | pending | `a1, b1, c1, a2, b2, c2` |
| mv-06 | 6 | `triang`（b） | 三角形内角、外角与三条重要线段 | 八上 第13章（13.2.2, 13.3.1, 13.3.2） | pending | 无 `params`（顶点拖点驱动，控制项在 `controls`） |
| mv-07 | 7 | `cong`（b） | 全等三角形叠合与判定探究 | 八上 第14章（14.1, 14.2） | pending | `tx, ty, rot, sab, saDeg, ssaAlpha, ssaR, aaaK`（多按子场景 `hideWhen` 过滤） |
| mv-08 | 8 | `sym`（b） | 轴对称性质与最短路径模型 | 八上 第15章（15.1.1, 15.1.2） | pending | `axDeg, axX` 等（按 `symMode` 切换） |
| mv-09 | 9 | `pyth`（b） | 勾股定理与逆定理的面积密码 | 八下 第20章（20.1, 20.2） | pending | `a, b, puzzleT` 等（按 `pythMode` 过滤） |
| mv-10 | 10 | `linear`（b） | 一次函数 y = kx + b 的图象与性质 | 八下 **第23章**（23.1, 23.2, 23.3） | pending | `k, b, k2, b2`（`k2, b2` 仅在勾选叠加对比时显示） |
| mv-11 | 11 | `quad`（c） | 二次函数 y = ax² + bx + c 的图象与性质 | 九上 **第26章**（26.1, 26.2） | **ok** | `a, b, c, a2, b2, c2`（后 3 个仅在叠加对比时显示） |
| mv-12 | 12 | `circle`（c） | 圆周角定理与直线和圆的位置关系 | 九上 第29章（29.2.2, 29.2.3；关联 30.1.1） | pending | 圆周角场景 `aDeg, bDeg, cDeg`；直线圆场景 `r, d, lAngle`（用 `hideWhen` 互斥切换） |
| mv-13 | 13 | `homo`（c） | 相似三角形的性质与位似变换 | 九下 **第31章** 相似（小节号待核） | **unverified** | `k` |
| mv-14 | 14 | `prob`（c） | 随机事件的概率与频率稳定性 | 九下 **第34章** 随机事件的概率（待核） | **unverified** | `n, speed`（无几何把手，靠播放与次数按钮驱动） |

> 表中 `（a）` 表示在 `mv-modules-a.js`，`（b）` 在 `mv-modules-b.js`，`（c）` 在 `mv-modules-c.js`。修改某模块前以该文件中对应 `MV_TYPES.<type>` 的当前代码为准。

## 4. 三层驱动机制：MV_CATALOG × MV_TYPES × MV_STORE

平台不是 14 份孤立的 HTML，而是「模型引擎 + 教学元数据 + 本机存档覆盖」动态组装：

1. **`MV_CATALOG`（`data.js`）**：每个模块的教学内容元数据（标题、教材位置、目标、概念、实验说明、任务、规律、易错警示、讲解、5 步教学流程、挑战题、课堂测验、课标要求与核心素养）。
2. **`MV_TYPES[cat.type]`（`mv-modules-*.js`）**：可复用的参数化数学模型与视图实现（`defaults`、`params`、`model(s)`、`draw()`、`syncHandles()` 等）。
3. **`MV_STORE`（`storage.js`）+ `registry.js`**：
   - `registry.js` 的 `buildBaseDef(cat, customRec)` 把 `cat` 与 `impl` 合成 `def`（含 `id, baseId, type, defaults, params, meta, pages, verify, ...`）。
   - 合并优先级：模型默认 `defaults` → 课堂内「保存课件」写入的 `MV_STORE.getSave(cat.id)`（可覆盖 `meta` 白名单字段与 `paramsDef`）→ 自定义课件记录 `customRec`（工作台「课件 DIY」派生的副本，`id` 为自定义 `uid`、`isCustom: true`、`verify: 'custom'`）。
   - `initialState(def, useSaved)`：以 `def.defaults` 为底，应用 `def.params` 中的 `default` 覆盖、`def.stateOverride` 与已保存的 `savedRecord.state`。
   - **给已有模型调范围/默认值而不改源码的简单方式**：在 `controls(s)` 里直接写滑块，或在 `registry.js` 的 `mergeParams` 所支持的 `paramsDef` 中提供 `{ key, label, min, max, step, default }`；改源码时直接改 `impl.params` 与 `impl.defaults` 最直接。

## 5. MV_TYPES 完整接口契约

`course.js` 在运行中调用以下属性/方法（标注「可选」的可不实现）：

| 属性 / 方法签名 | 必需性 | 说明与返回值 |
| --- | --- | --- |
| `defaults` | 必需 | 初始状态对象（如 `{ k: 2, b: 1, auxLines: true, ... }`）。`mode`、`showAnswer`、`playing`、`ch` 等运行时字段由 `course.js` 注入管理。 |
| `params` | 必需（可为空数组 `[]`） | 滑块定义数组 `[{ key, label, min, max, step, hideWhen?(s) }]`。`course.js` 的 `effectiveParams()` 自动以 `impl.params` 为底保留 `hideWhen` 函数，再叠加存档的 `label/min/max/step/default` 并过滤 `hideWhen(s)` 为真的项；若 `controls(s)` 里已含 `data-mv-param="key"` 则不重复生成默认滑块。 |
| `controls(s)` | 可选 | 返回额外控件 HTML：动作按钮 `<button class="mv-c-btn mv-c-sm" data-mv-act="动作名" data-val="值">`、复选框 `<input type="checkbox" data-mv-check="字段名">`、数字框+滑块 `data-mv-key` / `data-mv-param`。**注意参数值属性名是 `data-val`**。 |
| `onAction(s2, act, val, api)` | 可选 | 响应 `data-mv-act` 点击，直接修改 `s2` 对应字段，返回 `true` 表示已处理（触发重绘），未处理返回 `false`。 |
| `model(s)` | 必需 | 纯函数，返回全部派生量对象 `m`（建议委托给 `MathCore.modelXxx(s)`，便于 `math-tests.js` 独立自测）。 |
| `bounds(m, s)` | 必需 | 返回坐标显示范围 `[xmin, ymin, xmax, ymax]`（数学坐标系）。 |
| `fitOpts(m, s)` | 可选 | 传给 `fit(svg, bounds, opts)` 的附加参数（如 `{ pad: 72, yUp: true }`，默认 `pad: 72`）。 |
| `axes(scene, L, m, s)` | 可选 | 自定义绘制平面直角坐标系网格与刻度并返回轴对象 `A`；不实现时 `A` 默认等于 `L`（纯几何场景直接用 `L` 即可，参考 `numline`/`triang`/`pyth`；函数图象参考 `linear`/`quad`）。 |
| `draw(ctx, L, A, m, s)` | 必需 | 在 `ctx.scene`（SVG `<g>`）内绘制图形与标注。必须在开头计算 `var reveal = s.mode === 'teacher' || !!s.showAnswer;`，结论性文字/标记只在 `reveal` 为真时画！ |
| `syncHandles(ctx, L, m, s, api)` | 有拖点时必需 | 用 `D.handle(...)` 同步可拖拽手柄（渲染层自动清理旧手柄，避免孤儿手柄复活）。无拖点模型（如 `prob`）可实现空函数或不依赖把手拖拽。 |
| `tick(s, dt)` | 可选 | 点击「播放」时按帧调用（`dt` 为秒间隔），修改 `s` 驱动动画（如 `prob` 随机抽样、动点运动）。 |
| `stepsApply(s, i)` | 可选 | 教师点击底部步骤 1..5（索引 `i = 0..4`）时，把第 `i` 步预设参数写入 `s`。**必须与 `data.js` 中 `meta.steps[i]` 的名称与描述严格对应**。 |
| `formula(m, s, s2, reveal)` | 必需 | 返回右栏 `#mv-cv-formula` 的 HTML。使用 `tex('$...$')` 渲染离线公式（由仪器库本地渲染为排版文本/SVG，不走网络）。`reveal === false` 时只能显示输入量、符号式与实测读数，不能显示规律结论等式（或在 `formulaLockedView` 提供锁定版）。 |
| `readouts(m, s, reveal)` | 必需 | 返回读数数组 `[[标签, 数值字符串, 是否高亮布尔], ...]`（最多展示前 6 项）。若标签字符串列入 `course.js` 的 `MASK_LABELS[type]` 且当前 `!reveal`，页面会自动把该项渲染为「待揭晓」并加 `data-locked="1"`。 |
| `stateInfo(m, s, reveal)` | 必需 | 返回 `{ tag: 状态标签(≤15字为宜), text: 说明文字, warn: 是否警示 }`。若 `!reveal` 且 `stateLockedView(type, m, s)` 返回非空对象，页面优先显示锁定版。 |
| `challengeReady(s)` | 可选 | 课堂挑战任务相关辅助判断（如当前是否满足进入某环节的前置条件）。 |

**`course.js` 中的三个隐藏态安全网（新增模型时同步维护）**：
- `MASK_LABELS`（按 `type` 列出需遮蔽的读数标签名数组，例如二元方程组的「交点 / 公共解」、函数的「顶点坐标」等）。
- `formulaLockedView(type, m, s)`：未揭晓态返回非空 HTML 时覆盖模块 `formula`；返回 `null` 表示信任模块自身的 `formula` 分支。
- `stateLockedView(type, m, s)`：未揭晓态返回非空 `{ tag, text, warn }` 时覆盖 `stateInfo`。

## 6. 绘图与交互辅助 API

模块文件顶部统一写法：
```js
(function () {
  'use strict';
  window.MV_TYPES = window.MV_TYPES || {};
  var MC = window.MathCore, D = window.MV_DRAW, FN = MC.fnum;
```

- **坐标映射 `L`**：`course.js` 通过 `var L = fit(svg, b, fo)` 生成（来自技能 `canvas.js`），提供：
  - `L.X(mathX)` → SVG 像素 x；`L.Y(mathY)` → SVG 像素 y（`yUp` 时向上为正）；
  - `L.area` → `{ x, y, w, h }` 当前可用画布矩形（像素坐标）；
  - 像素反解数学量通用比例式：`mx = (px - L.X(0)) / (L.X(1) - L.X(0))`（仅对 `X` 线性刻度成立；`L.X(1) - L.X(0)` 为 1 个数学单位对应的像素跨度）。
- **标准拖拽手柄**：`D.handle(ctx, key, color, opts, posPx, constrainFn, onMove)`（只在 `syncHandles` 内调用）：
  - `key`：手柄唯一键名（同一模块内不同手柄用不同 `key`，存入 `ctx.hmap[key]` 复用 DOM）；`color`：主题色键名（`'subject'` 主驱动橙色系、`'observe'` 观察点蓝色系等）。
  - `opts`：`{ hide: 布尔值, label: null或标签, dx, dy, ring: 是否画中心圆点, onTap: function(s, api){} }`。手柄外圈文字牌（`.bd-handle-chip`）已被统一隐藏以保持画面干净，手柄字母标注放在 `draw` 里用 `D.safeLabel` 绘制；手机端触控热区半径由 `course.js` 自动设为 42（桌面 30）。
  - `posPx`：手柄当前像素坐标 `[x, y]`。
  - `constrainFn(x, y)`：**接收像素坐标两个参数 `(x, y)`**，返回约束后的像素数组 `[cx, cy]`（默认不约束时为 `[x, y]`）。
  - `onMove(x, y, s, api)`：**调用时传入 4 个参数**：约束后像素 `x, y`、当前状态对象 `s`、API 对象 `api`。回调内把像素换算成数学量后调用 `api.set({ key1: v1 })` 更新状态并触发重绘（`pointerdown` 时框架已自动调用 `api.pushUndo()` 压入撤销栈，不用手动再 push）。
  - **孤儿手柄自动清理机制**：`course.js` 包装了 `MV_DRAW.handle` 做「本轮打卡」——每次重绘时，只有本次通过 `D.handle` 调用且未设 `opts.hide` 的手柄键名会保留显示，其余历史手柄自动 `display: none`。**因此所有手柄必须统一通过 `D.handle` 绘制，不要自己手写 `<circle>` 当拖动手柄（绕过打卡会导致手柄不被追踪或被误清理），隐藏条件手柄直接传 `opts.hide: true` 或不调用对应分支即可。**
- **文字标签防重叠**：`D.safeLabel(g, pt, text, cands, opts)`（在 `MV_DRAW` 中实现）：
  - `pt`：锚点像素 `[x, y]`；`text`：标签字符串；
  - `cands`：候选偏移数组 `[[dx, dy, anchor], ...]`（`anchor` 为 `'middle' | 'start' | 'end'`），函数按「真实重叠面积最小 + 命中曲线/线段最少 + 安全区内约束」综合评分从候选中挑选最佳落点；
  - `opts`：`{ boxes: 额外避让矩形数组(如刻度框), area: L.area（支持 {x,y,w,h} 或 [x0,y0,x1,y1]）, fill: '#颜色', size: 字号, A: 避让上下文(含 boxes/curves), S: geoSpace 预留空间 }`。
  - 配合 `geoReserve(S, p, h)` 预留点周围圆形区域、`tickBoxes` 收集刻度文字外接框，显著降低标签互叠。
- **仪器库注入的全局函数**（由 `template.html` 内联的 `canvas.js` / `geometry.js` / `math.js` 提供，直接调用即可，无需 import）：
  - `svgEl(parent, tag, attrs, cls, text)` → 创建 SVG 元素并追加到 `parent`；
  - `geoSpace(area)` → 创建标签预留空间管理对象 `S`；`geoLine(g, [x1,y1], [x2,y2], cls)` → 画线段；`geoSeg(S, a, b)` → 预留线段区；
  - `tex(src)` → 把 `'$...$'` 形式的 LaTeX 源串转为**本地离线**公式 HTML（内置渲染，不加载任何远程 KaTeX/MathJax 资源）；
  - 常用 CSS 样式类：`bd-main`（主结构线）、`bd-aux`（辅助虚线，可叠加 `bd-dash`）、`bd-ink`、`bd-label`、`bd-tick`、`nm-dot`、`bd-dot-subject`（主驱动点）、`bd-dot-subject` 配套 `safeLabel` 默认色 `#D95D14` / 强调蓝 `#1E47A8` 等（具体以同模块现有写法为准）。
- **底部观察横幅规则**：`course.js` 在 `draw()` 后自动扫描 `ctx.scene` 直属 `<text>`：若处于底部横条区（`y >= L.area.y + L.area.h - 38`）、长度 ≥14 字且当前未揭晓结论（`!reveal`），**凡是没有 `data-obs="1"` 属性的文本都会被替换为统一的「观察与思考…」提示**。因此纯读数观察条请加 `'data-obs': '1'` 保留实测数值，而规律结论句不要加（让自动遮蔽兜底生效）。

## 7. 新增第 15 个模型的完整代码模板

以下以「勾股定理应用：直角三角形斜边与高的关系（示例模板 `rightAlt`）」结构演示标准骨架。**实际开发时请替换为真实课题的数学关系与教材元数据。**

### 7.1 `src/mathcore.js` 中新增纯函数（挂在 `window.MathCore` 上）
```js
function modelRightAlt(s) {
  var a = Math.max(0.5, Number(s.a) || 3), b = Math.max(0.5, Number(s.b) || 4);
  var c = Math.sqrt(a * a + b * b), h = a * b / c;
  var degenerate = false;
  return { a: a, b: b, c: c, h: h, area: a * b / 2, degenerate: degenerate };
}
// 并加入 window.MathCore 导出对象（参照同文件已有 modelXxx 的导出方式）
```

### 7.2 `src/mv-modules-c.js`（或新建文件并登记到 `build.py` 的 `JS_ORDER`）中注册 `MV_TYPES.rightAlt`
```js
MV_TYPES.rightAlt = {
  defaults: { a: 3, b: 4, auxLines: true },
  params: [
    { key: 'a', label: '直角边 a', min: 1, max: 15, step: 0.1 },
    { key: 'b', label: '直角边 b', min: 1, max: 15, step: 0.1 }
  ],
  controls: function (s) {
    return '<div class="mv-btn-grid">' +
      '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="3,4">经典 3-4-5</button>' +
      '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="5,12">5-12-13</button>' +
      '</div><label class="mv-check-line"><input type="checkbox" data-mv-check="auxLines"' + (s.auxLines ? ' checked' : '') + '>显示斜边上的高</label>';
  },
  onAction: function (s, act, val) {
    if (act === 'preset') { var p = String(val).split(','); s.a = Number(p[0]); s.b = Number(p[1]); return true; }
    return false;
  },
  model: function (s) { return MC.modelRightAlt(s); },
  bounds: function (m) { var mmax = Math.max(m.a, m.b) * 1.35 + 1; return [-1, -1, mmax, mmax]; },
  draw: function (ctx, L, A, m, s) {
    var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
    var O = [L.X(0), L.Y(0)], B = [L.X(m.b), L.Y(0)], A2 = [L.X(0), L.Y(m.a)];
    // 直角边 OB=b 在 x 轴、OA=a 在 y 轴，斜边方程 a*x + b*y = a*b；原点 O 到斜边的垂足 H 坐标：
    var hx = m.a * m.a * m.b / (m.c * m.c), hy = m.a * m.b * m.b / (m.c * m.c);
    var Hp = [L.X(hx), L.Y(hy)];
    geoLine(g, O, B, 'bd-main bd-ink'); geoSeg(S, O, B);
    geoLine(g, O, A2, 'bd-main bd-ink'); geoSeg(S, O, A2);
    geoLine(g, B, A2, 'bd-main bd-ink'); geoSeg(S, B, A2);
    if (s.auxLines) {
      geoLine(g, O, Hp, 'bd-aux bd-dash'); geoSeg(S, O, Hp);
      D.safeLabel(g, Hp, 'H', [[28, -22, 'start'], [-28, -22, 'end']], { A: A, S: S, area: L.area, size: 24 });
    }
    // 隐藏态只画基础图形与字母标注，不画结论文字；纯读数条加 data-obs="1" 防止被底部横幅自动遮蔽
    D.safeLabel(g, O, 'O', [[-26, 32, 'end'], [-26, -22, 'end']], { A: A, S: S, area: L.area, size: 24 });
    D.safeLabel(g, B, 'B', [[26, 30, 'start'], [20, 34, 'start']], { A: A, S: S, area: L.area, size: 24 });
    D.safeLabel(g, A2, 'A', [[-26, -20, 'end'], [-30, 10, 'end']], { A: A, S: S, area: L.area, size: 24 });
    var txt = '实测：a = ' + FN(m.a) + '，b = ' + FN(m.b) + '，斜边 c = ' + FN(m.c, 2) + '，OH 长 = ' + FN(m.h, 2);
    svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 14, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:600 22px var(--font-sans); fill:#1E3A66; paint-order:stroke; stroke:#FFFFFF; stroke-width:6px;' }, '', txt);
  },
  syncHandles: function (ctx, L, m, s, api) {
    D.handle(ctx, 'vertA', 'subject', { ring: true }, [L.X(0), L.Y(m.a)], function (x, y) {
      return [L.X(0), y]; // 约束手柄只能沿 y 轴上下拖动
    }, function (x, y, curS, curApi) {
      var mathA = (y - L.Y(0)) / (L.Y(1) - L.Y(0)); // 像素 y 反解数学 y，自动处理屏幕 y 轴向下为负斜率
      curApi.set({ a: Math.round(MC.clamp(mathA, 1, 15) * 10) / 10 });
    });
  },
  stepsApply: function (s, i) {
    var presets = [[3, 4], [4, 4], [5, 12], [6, 8], [3, 4]];
    s.a = presets[i % presets.length][0]; s.b = presets[i % presets.length][1];
  },
  formula: function (m, s, s2, reveal) {
    return '斜边 c = <b>' + FN(m.c, 2) + '</b>　面积 = <b>' + FN(m.area, 2) + '</b>' +
      (reveal ? '<br>斜边上的高 h = ab ÷ c = <b>' + FN(m.h, 3) + '</b>' : '<br><span style="color:#8A5A0B;">先观察边长与面积读数，点「答案」揭晓高与斜边关系</span>');
  },
  readouts: function (m, s, reveal) {
    return [['直角边 a', FN(m.a)], ['直角边 b', FN(m.b)], ['斜边 c', FN(m.c, 2), true], ['斜边上的高 h', FN(m.h, 2)]];
  },
  stateInfo: function (m, s, reveal) {
    return { tag: '直角三角形测量', text: '拖动顶点改变两条直角边长度，观察斜边长度与高的实时变化。', warn: false };
  }
};
```
> 上例为可直接运行的结构骨架（仅 `h` 指标签遮蔽与否需按教学意图在 `MASK_LABELS` 配置）。其中像素反解数学坐标统一用比例式 `(y - L.Y(0)) / (L.Y(1) - L.Y(0))`，可正确处理 y 轴方向。

### 7.3 同步补齐其余四处
1. `src/course.js`：在 `MASK_LABELS` 中给 `'rightAlt'` 添加 `['斜边上的高 h']`（若希望隐藏态遮蔽它），并视需要给 `stateLockedView` / `formulaLockedView` 增加分支（若模块自身 `formula` 已按 `reveal` 写好，`formulaLockedView` 返回 `null` 即可；注意若 `formulaLockedView` 没有该 `type` 分支，函数末尾默认返回 `null`）。
2. `src/data.js`：在 `MV_CATALOG` 末尾追加完整条目（见第 8 节字段规范）。
3. `src/math-tests.js`：在 `run()` 中追加 `check(...)` 断言（例如 `h * c ≈ a * b` 面积不变式在 20 组随机边长下误差 < 1e-6）。
4. `tests/e2e.py`：把 `'mv-15'` 加入 `MODULES` 列表或补充专门用例，再跑全量测试。

## 8. MV_CATALOG 元数据字段规范

`MV_CATALOG` 每项必须包含以下字段（对照 `data.js` 中 `mv-01` 完整条目）：

- 标识与教材：`id`（`'mv-15'` 等唯一字符串）、`num`（数字序号）、`type`（对应 `MV_TYPES` 键名）、`title`（完整课件名）、`shortTitle`（短标题）、`bookId`（`'7s' | '7x' | '8s' | '8x' | '9s' | '9x'`）、`grade`（`'七年级'` 等）、`term`（`'上册' | '下册'`）、`chapNum`（新教材章号数字）、`chapName`（章名）、`secCodes`（小节编号字符串数组）、`secLabel`（小节标签展示串）、`domain`（`'数与代数' | '图形与几何' | '统计与概率' | '综合与实践'`）、`subDomain`（如 `'函数'`、`'图形的性质'`）。
- 核验与出处（诚实三态）：`verify`（`'ok' | 'pending' | 'unverified'`）、`pages`（页码数组，未核验精确起始页时必须为 `[]`）、`pageNote`（核验口径说明文字，写明哪些信息已由出版社配套资源核验、哪些页码待原书核验）。
- 教学文案：`goal`（教学目标）、`concept`（核心概念）、`experiment`（实验与拖动操作说明）、`dataObserve`（数据观察重点）、`tasks`（3 条左右探究任务字符串数组）、`patterns`（规律总结字符串数组，教师模式或揭晓后展示）、`mistakes`（易错警示字符串数组）、`explain`（教师讲解建议字符串数组）。
- `steps`：**固定 5 项** `{ name: '步骤短名', note: '本步观察与操作提示' }` 数组，与模型 `stepsApply(s, i)`（`i = 0..4`）一一对应。
- `challenge`：`{ question, options: [4个选项字符串], answer: 正确项索引0..3, analysis: 解析, conclusion: 结论, hint: 正向提示 }`（`hint` 与解析要正向具体，不用讽刺或否定学生智力的措辞）。
- `quiz`：3 道课堂练习题 `{ q, options: [4项], answer: 索引, analysis }`。
- 课标与素养：`competencies`（核心素养关键词数组，如 `['几何直观', '抽象能力']`）、`stdRef`（课标内容要求参考表述，务必按《义务教育数学课程标准（2022年版）》第四学段原文或规范概括，不要杜撰条款编号）、`concepts`/`stdText` 等其余可选字段以 `data.js` 现有条目实际字段为准（复制一条同类条目再改值最稳妥，不会漏字段）。

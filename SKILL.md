---
name: aiwuxianweilaicsskill
description: AIwuxianweilaicsskill（MATH VISION 初中数学动态可视化教学平台）的演示交付、二次开发、课件扩展、测试验收与网页发布工具包。内置完整可构建工程源码、已验收的 14 个动态可视化互动课件（数轴相反数与绝对值、等式天平、三线八角、平面直角坐标系、二元一次方程组图象交点、三角形内外角、全等三角形判定、轴对称最短路径、勾股定理与逆定理、一次函数、二次函数、圆周角与直线和圆、相似位似、概率与频率稳定性）、人教版 2024 修订六册教材中心与页码三态核验数据、本地教案设计引擎、教师工作台与单文件离线打包流水线。当用户提到 AIwuxianweilaicsskill、MATH VISION、初中数学动态可视化平台，或要求演示/定制这套数学平台、修改或新增初中数学互动课件模块、调整教学设计模板或教材章节核验信息、对平台做滚动或响应式或学科测试验收、输出免安装离线 HTML 课件包、公开发布或更新平台网页链接时使用。
---

# AIwuxianweilaicsskill · 初中数学动态可视化教学平台（MATH VISION）

本技能承载一套已完整开发并通过真实浏览器验收（65/65 端到端测试 + 115/115 实时数学内核自检）的初中数学动态可视化平台。核心原则：**改源码副本、不动技能目录内的只读资产；改完必测、测过再交付；只交付成品 HTML，不在产物内放外链或二维码。**

本技能与 `interactive-teaching` 技能协同工作：打包校验（`inline.py`）、截图自查规范、课堂安全约束与 `lark-cli apps` 公开发布流程均遵循 `interactive-teaching` 的最新规则。若环境中已安装该技能，需要执行其脚本或按其规范交付前，先读取它的 `SKILL.md`（特别是打包、截图自查与第 8–9 步交付/发布部分）。

## 目录与工具速查

以下命令中，`SKILL` 指本 `SKILL.md` 所在目录（即 `aiwuxianweilaicsskill` 目录），`PY` 指含 Playwright 的 Python 解释器（本环境通常为 `/opt/python3.12/bin/python3`，否则用当前 `python3` 并确认已安装 `playwright`）。

| 脚本 | 用途 |
| --- | --- |
| `scripts/export_platform.py --dest <目录>` | 把内置工程源码释放到工作目录（带防覆盖保护），并生成本地一键打包包装器 |
| `scripts/build.py --src <src目录> --out <成品.html> [--title 标题] [--brand 副标题]` | 语法预检 16 个 JS → 拼接源码 → 调 `interactive-teaching/scripts/inline.py` 打包校验为单文件离线 HTML（自动定位 `inline.py`） |
| `scripts/check_layout.py <成品.html> [--quick]` | 真实浏览器断网实测：各页面滚轮下拉与到底、路由回顶、下拉框选值、课件左栏内滚、5 档视口全路由/全标签横向零溢出 |
| `assets/platform-src/tests/e2e.py [--html <成品.html>] [--out <结果.json>]` | 全量 65 用例真实 Chromium 端到端测试（默认测技能内置成品，断网双重拦截） |
| `scripts/embed_e2e.py <结果.json> --target <src/e2e-data.js>` | 将全量通过的 E2E 真实结果清洗网址字面量后写入 `src/e2e-data.js`，供打包进「测试记录」页 |

`SKILL` 下的关键内置资源：
- `assets/MATH_VISION_初中数学动态可视化教学平台.html`：已修复滚动与响应式问题、内嵌最新 65/65 实测记录的最终成品 HTML（约 1.3 MB，0 外部图片、0 外链）。
- `assets/platform-src/src/`：完整可构建源码（18 个文件，16 个 JS + `styles.css` + `template.html`）。
- `references/architecture.md`：源码架构、Hash 路由、14 模块与 14 种模型对照、`MV_TYPES` 接口契约、`MV_CATALOG` 字段结构、新增第 15 个模型的完整代码模板。**改代码、调模型或加模块前必读。**
- `references/pitfalls-and-rules.md`：滚动锁、栅格 `min-content`、内联样式覆盖媒体查询、`inline.py` 字符串拦截、学生未揭晓态防泄露、SVG 标签防重叠及 E2E 选择器兼容清单。**改 CSS/DOM 结构、遇到打包拦截、标签重叠或测试失败时必读。**
- `references/textbook-and-content.md`：人教 2024 修订版章节口径、教材页码三态核验制度、境内权威信源与核验流程。**改教材目录、章/节号、页码或核验徽标前必读。**

## 场景路由（先判断用户意图，再选对应流程）

### A. 直接演示或交付原版平台（不改源码）
1. 把 `assets/MATH_VISION_初中数学动态可视化教学平台.html` 复制到当前会话项目目录（不要覆盖用户自己的同名修改版；如重名先确认或另命名）。
2. 调用 `present_files` 交付该 HTML，并在回复中简要说明核心入口（首页、教材中心、动态可视化、教学设计、教师工作台、资源中心）与课堂操作方式。
3. 若用户要在线链接，按「交付与网页发布」流程发布。

### B. 定制品牌、修改现有课件/页面、调整参数或文案（改源码重新构建）
1. 释放干净工程副本到独立工作目录：
   ```bash
   $PY SKILL/scripts/export_platform.py --dest <工作目录>/math-vision
   ```
2. 按需求只改目标文件（用编辑工具局部修改，不整页重写）：
   - 改课件标题、目标、概念、探究任务、规律总结、易错警示、讲解、5 个教学步骤、挑战题或课堂练习 → 改 `<工作目录>/math-vision/src/data.js` 中 `MV_CATALOG` 对应条目；注意改 `steps` 时同步检查该模型 `stepsApply(s, i)` 的预设值是否匹配。
   - 改默认滑块范围、刻度或画布图形/交互 → 改对应 `src/mv-modules-a.js` / `b.js` / `c.js` 中 `MV_TYPES.<type>`（对照表见 `references/architecture.md`），模型纯函数在 `src/mathcore.js`。
   - 改教材目录、章节树、页码核验 → 改 `src/textbook_data.js` 与 `data.js` 对应字段（先读 `references/textbook-and-content.md`）。
   - 改外壳导航、路由、全局搜索 → 改 `src/template.html` 与 `src/app.js`；改教学设计引擎 → `src/lesson-engine.js`；改工作台与资源中心 → `src/pages-a.js` / `src/pages-b.js`。
   - 仅改页面标题或品牌副标题且无需改其他逻辑 → 可直接用 `scripts/build.py --src ... --out ... --title ... --brand ...`，无需手改 HTML 成品。
3. 重新打包：
   ```bash
   $PY <工作目录>/math-vision/build.py
   # 或直接调用技能脚本：
   # $PY SKILL/scripts/build.py --src <工作目录>/math-vision/src --out <工作目录>/math-vision/MATH_VISION_初中数学动态可视化教学平台.html
   ```
4. 执行验收（见下方「验收门槛」，不可跳过）后，用 `present_files` 交付新生成的成品 HTML；用户需要在线链接时再发布。

### C. 新增第 15 个（或更多）数学互动课件模块
1. 先完整阅读 `references/architecture.md` 中「三层驱动机制」「MV_TYPES 接口契约」与「新增模型代码模板」。
2. 按顺序补齐五个落点（缺一不可）：
   - `src/mathcore.js`：新增纯函数 `modelNewType(s)` 计算全部派生量，处理临界与退化（如分母为 0、`a = 0` 退化、三点共线、三角形不等式不成立），数值不出现 `NaN` / `Infinity`。
   - `src/mv-modules-*.js`：新增 `MV_TYPES.newType = { defaults, params, controls, onAction, model, bounds, draw, syncHandles, stepsApply, formula, readouts, stateInfo, ... }`。拖动只作用于驱动量；手柄带 `.bd-handle`；文字标签用 `D.safeLabel` 与 `geoReserve` 防重叠。
   - `src/data.js`：在 `MV_CATALOG` 追加完整元数据条目（新 `id` 如 `mv-15`、新 `num`、对应 `type`、教材位置、`verify` 三态徽标、5 个步骤、挑战题、3 道课堂练习、课标与素养字段）。同时在 `src/course.js` 的 `MASK_LABELS`（若读数标签需遮蔽）及隐藏态安全分支（若 `formula`/`stateInfo`/画布在未揭晓态不能自动完全规避结论词时）补齐对应处理。
   - `src/math-tests.js`：在 `run()` 中用 `check(分类, 用例名, 函数)` 为新模型核心关系、临界值与退化情形补充实时自检断言（初始自检数以实际新增后浏览器实跑结果为准，不预写死数字）。
   - 工程副本的 `tests/e2e.py`：为新模块补充独立端到端用例或把新模块纳入遍历列表，保持多分辨率与断网检查覆盖新模块。
3. 按 B 流程打包、测试、嵌入测试数据、重新打包、截图自查后交付。

### D. 仅调整教材核验信息或补充官方核验页码
1. 先读 `references/textbook-and-content.md`。
2. 只用境内权威官方信源（人民教育出版社官网及出版社配套资源、教育行政部门官网目录）核验；检索时优先 `site:pep.com.cn` 等限定。
3. 严格按 `ok` / `pending` / `unverified` 三态如实填写，未拿到原书或出版社官方明确页码时保持 `pages: []` 并写明 `pageNote` 说明，绝不编造页码或小节号。
4. 修改 `src/textbook_data.js` / `src/data.js` 后重新打包并跑验收。

## 验收门槛（改源码后必做）

1. **打包即过离线检查**：`build.py` 内部调用 `inline.py`，若报外链/网址/远程资源拦截，按报错位置修改 `src/`（常见原因与清洗规则见 `references/pitfalls-and-rules.md`），不要手工篡改打包产物绕过检查。
2. **滚动与防溢出实测（任何改动后都跑）**：
   ```bash
   $PY SKILL/scripts/check_layout.py <成品.html>          # 全量 5 档视口矩阵
   # 日常小改可先跑快速两档：加 --quick
   ```
   必须全数通过（含滚轮下拉 `scrollY` 增长、路由回顶、下拉框可选、桌面课件左栏内滚、窄屏全标签零横向溢出、0 外部请求、0 JS 异常）。
3. **全量 65+ 用例 E2E（改动模型、参数、教学步骤、文案结构、路由或公共组件时必跑）**：
   ```bash
   $PY <工作目录>/math-vision/tests/e2e.py --html <成品.html> --out <工作目录>/math-vision/tests/e2e-results.json
   ```
   - 必须 `failed == 0`（当前基线 65 个用例全过，耗时约 2 分钟，Bash 超时建议设 300000 ms）。
   - 全过后清洗嵌入测试记录并**重新打包一次**，使测试记录页展示最新真实数据：
     ```bash
     $PY SKILL/scripts/embed_e2e.py <工作目录>/math-vision/tests/e2e-results.json --target <工作目录>/math-vision/src/e2e-data.js
     $PY <工作目录>/math-vision/build.py
     ```
4. **截图自查**：有浏览器时用 `interactive-teaching/scripts/shots.py` 或对改动页面用 Playwright 截图并亲自查看（重点看改动的模块在学生/教师模式、参数极值、窄屏下的状态），修清「高」级问题；未实际看过截图不要声称已做截图自查。

## 核心铁律（违反任意一条都会导致真实故障）

1. **绝不删除 `styles.css` 末尾的根滚动解锁规则**：`template.html` 内联的 `base.css` 含 `html, body { margin: 0; height: 100%; overflow: hidden; }`，一旦覆盖失效，所有非课件页会立即变成「无法下拉」。
2. **单列响应式栅格一律写 `minmax(0, 1fr)`，且禁止用内联 `style="grid-template-columns: ..."` 固定列宽**：内联样式优先级高于媒体查询，会把窄屏某一列压成 `0px` 并撑破整页。宽表格一律包 `.mv-table-wrap`（横向内部滚动）。
3. **学生未揭晓结论态（非教师模式且 `showAnswer === false`）四路同步防泄露**：画布 SVG、公式框、读数、状态条都不得泄露结论词、规律数值、角度判定结果或多余直角符号（详见 `references/pitfalls-and-rules.md`）。课件页保留 `#mv-course-root [data-locked="1"]` 遮蔽读数标识。
4. **不在 `src/` 源码或注释里写 `http://`、`https://`（SVG `xmlns` 除外）、`www.`、`.html` 或域名后缀字面量**：官方信源 URL 只写在回复的引用标签或 Markdown 参考文档里，绝不写进 HTML 产物。
5. **E2E 选择器与真实 DOM 保持一致**：动作按钮参数值属性是 `data-val`（不是 `data-arg`）；课件 Hash 是 `#course=mv-01`（`=` 不是 `/`）；动作按钮属性是 `data-mv-act`。常用 DOM ID 见 `references/architecture.md`。

## 交付与网页发布

- 交付附件只用 `present_files` 交付最终自包含 `.html` 一个文件（不夹带源码、日志或 zip，除非用户明确另要源码包）。产物内不得出现二维码、外链、可见网址或外部资源请求；公式使用内置离线公式文本/Unicode，不依赖 CDN。
- 交付说明不超过 5 行：说明教师如何操作、学生观察什么、素材来源（本工程全部为本地代码实时绘制 SVG，无外部图片）、实际做过的检查，末行固定写：
  `白板真机与教室后排观看未测试`
  （若后续已实际在希沃等白板真机测试，则按实测情况如实改写。）
- 发布网页链接使用 `lark-cli apps`（默认公开发布，无需登录即可打开）：
  - 首次发布：`cd <成品所在目录> && lark-cli apps +deploy --file-path ./<成品文件名>.html --access-scope public`（`cd` 与 `lark-cli` 写在同一条命令，`--file-path` 只用相对路径）。
  - 更新已有页面且保持原链接不变：改用 `--app-id <原app_id>`，**此时不要同时传 `--access-scope`**（工具会报参数互斥，去掉后会自动沿用原应用已设的公开范围）：
    `cd <成品所在目录> && lark-cli apps +deploy --file-path ./<成品文件名>.html --app-id <原app_id>`
  - 记下 `release_id` 后用 `lark-cli apps +release-get --app-id <app_id> --release-id <release_id>` 查询；若 `status` 为 `publishing`，用等待工具等 5 秒再查（不要在 Bash 里执行前台 `sleep 5`，部分环境会拦截），最多查 10 次，直到 `status == finished` 取 `online_url`。
  - 报 `AccountFlowLimitExceeded` 或 429 限流时绝不重发；报「发布任务已存在」时用 `lark-cli apps +release-list --app-id <app_id>` 找到在跑任务继续查。整个发布步骤控制在 2 分钟内。
  - 发布后若条件允许，用 Playwright 联网打开 `online_url` 实测确认线上版本已更新且滚轮下拉正常，再在回复中给出 `online_url` 并说明访问范围（拿不到链接时按 `interactive-teaching` 规则如实说明「未发布网页链接」并仍交付 HTML 附件）。

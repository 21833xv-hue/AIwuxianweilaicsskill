/* 本地规则与模板教案生成引擎（不连接云端 AI，40/45 分钟环节严格求和） */
(function () {
  'use strict';
  var ST = window.MV_STORE;

  // 六环节权重：情境导入、自主探究、合作交流、建构归纳、分层练习、总结与作业
  function allocateMinutes(M) {
    M = Math.round(Number(M) || 40);
    if (M < 12) M = 12;
    var w = [0.12, 0.23, 0.2, 0.18, 0.19, 0.08];
    var mins = w.map(function (x) { return Math.max(2, Math.round(x * M)); });
    var diff = M - mins.reduce(function (a, b) { return a + b; }, 0);
    var order = [4, 1, 2, 3, 0, 5], idx = 0;
    while (diff !== 0 && idx < 2000) {
      var k = order[idx % order.length];
      if (diff > 0) { mins[k] += 1; diff--; }
      else if (mins[k] > 2) { mins[k] -= 1; diff++; }
      idx++;
    }
    return mins;
  }

  var LEVEL_TEXT = {
    '基础巩固': '学生基础相对薄弱、运算与符号感需脚手架支撑。设计时先给足示范与半结构化提示，把复杂参数先固定单一变量，多用具体数值与直观读数降低认知负荷；提问预留 3–5 秒思考，优先请中等及以下学生复述观察结果。',
    '中等常规': '学生已具备相应前置知识但迁移能力尚在形成中。采用“猜想—动手—读数—归纳”主线，以 2–3 人互查与小组汇报推进，让学生用自己的语言描述变量关系，再由教师用规范数学语言提升。',
    '拔尖拓展': '学生学有余力、抽象概括与探究欲较强。减少直接示范，鼓励自主设定参数寻找边界情况与反例（如系数为 0、判别式为负、比例系数为负等），要求给出代数或几何论证并尝试一题多解。'
  };
  var FOCUS_TEXT = {
    '概念理解': '紧扣定义中的关键词与限制条件（如 k≠0、a≠0、两边之和严格大于第三边），通过正例、反例与退化情形对比辨析概念边界。',
    '动手操作': '把观察权交给学生：安排多次独立拖动与参数尝试，要求每改一次先预测结果再看图象，用身体参与和即时反馈建立直观。',
    '数形结合': '同步呈现代数表达式、数值表与几何图象三种表征，追问“式子里的这个数对应图上的哪一点、哪条线、哪个角”。',
    '证明推理': '在直观猜想之后必须回到已知、求证与推理依据，要求学生写出完整的符号推导链，区分“举例成立”与“任意情形成立”。',
    '应用建模': '从真实情境抽象数量关系与几何模型，引导学生经历设未知数/找条件/建立模型/求解检验/回到实际的完整建模过程。'
  };

  function generate(opts, def) {
    opts = opts || {};
    var moduleId = opts.moduleId || 'mv-10';
    def = def || window.MV_GET_DEF(moduleId) || window.MV_GET_DEF('mv-10');
    var M = Number(opts.minutes) === 40 ? 40 : 45;
    var level = LEVEL_TEXT[opts.level] ? opts.level : '中等常规';
    var focus = FOCUS_TEXT[opts.focus] ? opts.focus : '数形结合';
    var group = opts.group || '同桌结对互查';
    var extra = (opts.extra || '').trim();
    var nowIso = new Date().toISOString();
    var id = opts.id || ST.uid('lp');
    var metaChap = def.meta.chapName || def.chapLabel, secL = def.meta.secLabel || def.secCodes && def.secCodes.join('、') || '';
    var bookTxt = (def.bookName || def.grade + def.term) + '（人民教育出版社，2024 年修订，六三学制）';
    var posTxt = bookTxt + ' ' + def.chapLabel + (secL ? '（' + secL + '）' : '');
    var vm = window.MV_VERIFY_META[def.verify];
    var verifyTxt = def.isCustom ? '自定义课件（基于 2024 修订版「' + def.baseTitle + '」二次开发）' : ('教材位置核验状态：' + (vm ? vm.label : def.verify) + '。' + (def.meta.pageNote || ''));
    var comps = (def.meta.competencies && def.meta.competencies.length) ? def.meta.competencies : ['几何直观', '推理能力', '模型观念'];
    var tasks = def.meta.tasks || [], pats = def.meta.patterns || [], mists = def.meta.mistakes || [], expl = def.meta.explain || [];
    var ch = def.meta.challenge || { question: '围绕本课核心规律提出一个可以通过操作检验的问题。', options: ['结论 A', '结论 B', '结论 C'], answer: 0, analysis: '结合动态读数与理论推导检验猜想。' };
    var qz = def.meta.quiz || [];
    var stg = def.meta.steps || [];
    var alloc = allocateMinutes(M);

    // 按教师侧操作（平台按钮/参数/拖动）写具体操作指令
    var p0 = (def.params && def.params[0]) ? def.params[0] : null;
    var p0Tip = p0 ? '可将「' + p0.label + '」滑块在 ' + p0.min + '～' + p0.max + ' 之间调整（默认值 ' + p0.default + '）' : '可直接拖动画面中的高亮控制点';

    var process = [
      {
        stage: '一、情境导入与问题提出', minutes: alloc[0],
        teacher: '【情境引入】呈现下方 8 栏目中的「情境导入」与问题背景：' + (def.meta.experiment || def.meta.goal || '').slice(0, 150) + '。教师点击课件底部「情境导入」标签，先不点播放（首屏静止），提问：图中有哪些量是不变的、哪些是变化的？' + (extra ? '【教师补充要求落实】' + extra : ''),
        student: '独立阅读情境与教学目标，在导学案上写下 1 个想探究的问题；根据图形外观做出初步直觉判断（暂不要求正确）。',
        intent: '激活已有经验，制造认知悬念，明确本节课核心研究对象。'
      },
      {
        stage: '二、动手操作与自主探究', minutes: alloc[1],
        teacher: '【布置探究】切换到课堂视图「学生模式」（答案自动隐藏），点击步骤 1「' + ((stg[0] && stg[0].name) || '初始观察') + '」。巡回指导：' + p0Tip + '；提醒学生观察右侧实时读数卡片，先让学生记录 3 组不同的参数值及其对应读数。关注个体差异，对操作困难学生提供参数预设按钮。',
        student: '按照「' + group + '」组织形式，每人/每组动手拖动图形高亮点或调节参数滑块至少 4 次，在「数据观察」页点击“把当前读数记入表格”记录 3 组数据，写出发现的初步现象。',
        intent: '在做中学，通过亲手改变条件建立对变量关系的直接体验。侧重：' + FOCUS_TEXT[focus]
      },
      {
        stage: '三、合作交流与探索挑战', minutes: alloc[2],
        teacher: '【组织挑战】引导学生打开右侧「探索挑战」卡片：按“提出问题→学生猜想→动手操作→观察数据→验证猜想→规律总结”推进。题干预览：' + ch.question + '。教师先用猜想投票收集意见，暂不直接公布结论，追问持不同意见的学生“你能否在图上做出支持自己的操作？”',
        student: '在挑战第 2 步提交自己的猜想（选项或文字说明）；按挑战提示在画布上操作使条件达成，第 4 步选定选项并提交验证，与同伴比对实验读数和理论分析。',
        intent: '以可检验的挑战驱动思维碰撞，让学生经历提出猜想并被证据检验或修正的完整过程。'
      },
      {
        stage: '四、建构归纳与特例辨析', minutes: alloc[3],
        teacher: '【揭示规律】切换为「教师模式」（或点击“答案”按钮揭示规律总结），展示「规律总结」栏 3 条规律与公式框。重点追问学生此前遗漏的条件：如 k=0、a=0、三点共线、退化或不满足不等式等特殊情况，演示对应边界按钮。易错辨析：' + (mists[0] || '') + (mists[1] ? '；' + mists[1] : ''),
        student: '对照自己的操作记录修正猜想，用规范符号语言复述规律（包含适用条件与限制），并在导学案上摘抄 1 个最容易出错反例的条件。',
        intent: '完成从感性具体到抽象符号的提升，明确规律成立的前提条件。'
      },
      {
        stage: '五、分层练习与当堂检测', minutes: alloc[4],
        teacher: '【课堂练习】打开底部「课堂练习」栏，按学生层次选做第 1～' + Math.max(1, qz.length) + ' 题。学生作答后再由教师或学生代表讲解；答错题目系统自动进入「错题整理」，当堂提醒学生说明错因。题目：' + qz.map(function (q, i) { return (i + 1) + '. ' + q.q; }).join('　'),
        student: '独立在规定时间内完成所选层级练习，点击选项提交即时核对；答错时阅读解析并在错题本中标注个人易错点，完成后与同组互讲思路。',
        intent: '即时反馈学习效果，分层落实基础目标与拓展目标。'
      },
      {
        stage: '六、总结反思与课后延伸', minutes: alloc[5],
        teacher: '【总结延伸】请 2–3 名学生用一句话概括今天的收获与一个仍困惑的问题。教师对照板书补充知识体系，布置分层作业（基础层完成剩余课堂练习；拓展层尝试说明“为什么”）。',
        student: '口头总结“我学会了什么、我怎样验证的、我还要注意什么条件”，记录课后作业。',
        intent: '梳理结构化认知，形成可持续的课后探究任务。'
      }
    ];

    var stdBase = def.meta.stdRef || '与本课内容对应的图形与几何、数与代数领域内容要求与学业要求';
    var secs = {
      analysis: '【教材分析】本课选自人民教育出版社《义务教育教科书·数学》2024 年修订版（主编：王长平）' + posTxt + '。核心内容为：' + (def.meta.concept || def.meta.goal || def.title) + '。\n【新旧版本位置说明】本课件严格定位在 2024 修订版章节体系，不混用旧版章节号。' + verifyTxt + '\n【核心素养指向】' + comps.join('、') + '。\n【课程理念说明】本教案依据《义务教育数学课程标准（2022年版）》第四学段相关内容领域整理（非原文逐字引用）。',
      std: '课标关联参考（整理表述，非原文逐字引用）：' + stdBase + '。\n学业要求侧重：能在具体情境与动态操作中理解「' + def.title + '」的核心概念与性质，能进行规范表达、简单推理与迁移应用。',
      students: '【授课对象学情：' + level + '】' + LEVEL_TEXT[level] + '\n【探究组织侧重：' + focus + '】' + FOCUS_TEXT[focus] + '\n【分组方式】' + group + '：每组设操作员、记录员、汇报员（结对时两人互换角色），确保人人动手而非只看教师演示。' + (extra ? '\n【教师补充要求】' + extra : ''),
      objectives: [
        '知识与技能：理解「' + def.title + '」的核心概念与规律，能准确描述关键量之间的关系（对应教材位置：' + def.chapLabel + '）。',
        '过程与方法（侧重：' + focus + '）：经历观察、猜想、动手拖动、采集数据与验证归纳的探究全过程，体会从特殊到一般及数形结合的思想方法。',
        '核心素养发展：重点落实' + comps.join('、') + '，能结合动态图象与数值证据解释规律成立的条件。',
        '情感态度与习惯：养成先预测、再验证、关注边界与特殊情形的严谨探究习惯，在合作中清晰表达并倾听他人观点。'
      ].join('\n'),
      keypoints: '【教学重点】' + (def.meta.concept || def.meta.goal || def.title).slice(0, 120) + '，以及' + pats.slice(0, 2).join('；') + '。\n【教学难点】从动态现象的数值观察抽象出一般规律，并准确理解特殊情形/限制条件（如参数取 0、退化或临界值）对结论的影响。\n【突破策略】利用本平台首屏静止→按需播放、步进拆解（5 个预设步骤）与学生模式隐藏结论的机制，先让学生在多次变式中独立发现不变量，再通过反例讨论明确边界。',
      prep: '【教师准备】1. 提前下载本平台单文件 HTML 并双击用现代浏览器打开（无需联网、无需安装服务器），课前进入「' + def.title + '」独立课件页面测试投影效果。2. 熟悉快捷键：空格 播放/暂停、←/→ 切换步骤、R 重置、F 全屏；熟悉“学生模式/教师模式”“答案显示/隐藏”“保存课件（自动写入本地版本快照）”。3. 按「' + group + '」安排好学生操作终端或教师主屏投屏分工。\n【学生准备】直尺/三角板、铅笔与探究记录单；复习本课前置概念（详见教材 ' + def.chapLabel + ' 已学小节）。\n【素材与数据说明】课件中全部几何与函数图形均为代码实时计算的自绘矢量 SVG，不引用外部图片、不调用语音朗读。',
      process: process,
      layered: {
        basic: '【基础巩固层（全体必做）】\n① 回到课本 ' + secL + ' 对应例题，不看答案口述基本规律。\n' + (qz[0] ? '② 课堂练习第 1 题：“' + qz[0].q + '”（正确答案：' + (qz[0].options[qz[0].answer] || '') + '；解析：' + (qz[0].analysis || '') + '）。\n' : '') + '③ 打开课件默认参数，拖动主变量观察 3 次，用文字写出两个量的变化方向。',
        standard: '【能力提升层（中等及以上）】\n' + (qz[1] ? '① 课堂练习第 2 题：“' + qz[1].q + '”（答案：' + (qz[1].options[qz[1].answer] || '') + '；解析：' + (qz[1].analysis || '') + '）。\n' : '') + '② 完成探索挑战题并独立写出验证步骤：' + ch.question + '（参考结论：' + (ch.conclusion || ch.analysis || '') + '）。',
        advanced: '【拓展探究层（学有余力选做）】\n' + (qz[2] ? '① 课堂练习第 3 题：“' + qz[2].q + '”（答案：' + (qz[2].options[qz[2].answer] || '') + '；解析：' + (qz[2].analysis || '') + '）。\n' : '') + '② 利用「教师工作台 → 课件DIY / 数学参数编辑」把某参数范围扩大或把一道练习题条件改一个数字（如改系数符号或边界值），构造一道新的探究题并给出解答，说明与例题结论的异同。'
      },
      board: def.title + '\n一、核心概念与条件\n  ' + (def.meta.concept || '').split(/[。；]/)[0] + '\n二、观察发现的规律（结论在验证后板书）\n  1. ' + (pats[0] || '观察数据归纳核心数量关系') + '\n  2. ' + (pats[1] || '明确公式中各字母的意义与取值范围') + '\n三、关键公式/关系式\n  ' + (focus === '证明推理' ? '已知 → 推理依据 → 结论（完整书写推导链）' : '结合图象标注：自变量 → 对应图象要素 → 因变量变化') + '\n四、易错警示（红笔标注）\n  ' + (mists[0] || '注意定义中的限制条件与特殊取值') + '\n五、例题与练习区（右侧留白演算）',
      reflection: '（课后由教师填写：预设时间与实际用时差异 / 学生在哪一步操作出现困难 / 特殊情况的讲解是否到位 / 下次改进措施）\n\n'
    };
    var sum = process.reduce(function (a, r) { return a + r.minutes; }, 0);
    if (sum !== M) throw new Error('课时分配内部错误：环节合计 ' + sum + ' ≠ ' + M);
    return {
      meta: {
        id: id, title: (opts.title || ('《' + def.title + '》教学设计（' + M + '分钟 · ' + level + '）')), moduleId: def.id, baseId: def.baseId,
        minutes: M, level: level, focus: focus, group: group, extra: extra, createdAt: nowIso, updatedAt: nowIso,
        engine: '本地规则与模板引擎生成（未连接云端 AI）；内容依据公开教材与课标信息整理。'
      },
      sections: secs
    };
  }

  function processSum(lesson) {
    var pr = (lesson.sections && lesson.sections.process) || [];
    return pr.reduce(function (s, r) { return s + (Number(r.minutes) || 0); }, 0);
  }

  function toMarkdown(lesson) {
    var m = lesson.meta, s = lesson.sections;
    var lines = [];
    lines.push('# ' + m.title, '');
    lines.push('> 模块：' + m.moduleId + ' ｜ 课时设定：' + m.minutes + ' 分钟 ｜ 当前环节合计：' + processSum(lesson) + ' 分钟 ｜ 学情层次：' + m.level + ' ｜ 探究侧重：' + m.focus + ' ｜ 分组方式：' + m.group);
    lines.push('> 生成方式：' + m.engine, '');
    function sec(title, body) { lines.push('## ' + title, '', body || '', ''); }
    sec('一、教材分析与版本位置说明', s.analysis);
    sec('二、课程标准关联（整理表述，非逐字引用）', s.std);
    sec('三、学情分析', s.students);
    sec('四、核心素养教学目标', s.objectives);
    sec('五、教学重点、难点与突破策略', s.keypoints);
    sec('六、教学准备与素材说明', s.prep);
    lines.push('## 七、教学过程（分环节）', '', '| 教学环节 | 时间（分钟） | 教师活动与平台操作 | 学生活动与探究任务 | 设计意图 |', '| --- | --- | --- | --- | --- |');
    s.process.forEach(function (r) {
      var cell = function (x) { return String(x || '').replace(/\|/g, '｜').replace(/\n+/g, ' '); };
      lines.push('| ' + cell(r.stage) + ' | ' + r.minutes + ' | ' + cell(r.teacher) + ' | ' + cell(r.student) + ' | ' + cell(r.intent) + ' |');
    });
    lines.push('');
    sec('八、分层练习设计', '### 基础巩固层\n' + s.layered.basic + '\n\n### 能力提升层\n' + s.layered.standard + '\n\n### 拓展探究层\n' + s.layered.advanced);
    sec('九、板书设计', s.board.replace(/\n/g, '  \n'));
    sec('十、教学反思（课后填写）', s.reflection);
    return lines.join('\n');
  }

  window.MV_LESSON_ENGINE = { allocateMinutes: allocateMinutes, generate: generate, processSum: processSum, toMarkdown: toMarkdown };
})();

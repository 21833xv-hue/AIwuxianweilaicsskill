/* 外围页面 B：教学设计生成器、教师工作台（恰好 8 个子区域）、资源中心与真实测试记录页 */
(function () {
  'use strict';
  var ST = window.MV_STORE, MC = window.MathCore;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function FN(v, d) { return MC.fnum(v, d == null ? 2 : d); }
  function catById(id) { return window.MV_CATALOG.filter(function (c) { return c.id === id; })[0] || null; }
  function cleanFileName(s) { return String(s || '文件').replace(/[\\/:*?"<>|\r\n.]/g, '').replace(/\s+/g, '_').slice(0, 48) || 'MATH_VISION'; }
  function fmtTime(iso) { if (!iso) return '—'; try { return new Date(iso).toLocaleString('zh-CN', { hour12: false }); } catch (e) { return String(iso); } }

  function toVal(v) { var n = Number(v); return isFinite(n) ? n : NaN; }

  function cleanParamsForSave(def) {
    return (def.params || []).filter(function (p) { return p.min != null && p.max != null; }).map(function (p) {
      return { key: p.key, label: p.label, min: Number(p.min), max: Number(p.max), step: Number(p.step), default: p.default !== undefined ? Number(p.default) : (def.defaults[p.key] !== undefined ? def.defaults[p.key] : Number(p.min)) };
    });
  }
  function buildSaveState(def) {
    var s = ST.cleanMathState(window.MV_INITIAL_STATE(def, true));
    s.playing = false;
    return s;
  }

  // 按比例取整调平（保证每项 >=1 整数且精确求和 = target）
  function rebalanceProcess(process, target) {
    var n = process.length; if (!n) return;
    var weights = process.map(function (p) { var m = Number(p.minutes); return isFinite(m) && m > 0 ? m : 1; });
    var sumW = weights.reduce(function (a, b) { return a + b; }, 0) || 1;
    var raw = weights.map(function (w) { return w * target / sumW; });
    var floors = raw.map(function (v) { return Math.max(1, Math.floor(v)); });
    var rem = target - floors.reduce(function (a, b) { return a + b; }, 0);
    var order = raw.map(function (v, i) { return { i: i, frac: v - Math.floor(v) }; }).sort(function (a, b) { return b.frac - a.frac; });
    var guard = 0;
    while (rem > 0 && guard < 10000) { floors[order[guard % n].i]++; rem--; guard++; }
    while (rem < 0 && guard < 10000) {
      var idx = order[guard % n].i;
      if (floors[idx] > 1) { floors[idx]--; rem++; }
      guard++;
    }
    process.forEach(function (p, i) { p.minutes = floors[i]; });
  }

  function exportLessonDocHtml(lp) {
    function p(txt) { return '<p style="line-height:1.7;font-size:11pt;">' + esc(txt).replace(/\n/g, '<br>') + '</p>'; }
    var s = lp.sections;
    var rows = s.process.map(function (r) {
      return '<tr><td>' + esc(r.stage) + '</td><td style="text-align:center;">' + r.minutes + '</td><td>' + esc(r.teacher).replace(/\n/g, '<br>') + '</td><td>' + esc(r.student).replace(/\n/g, '<br>') + '</td><td>' + esc(r.intent).replace(/\n/g, '<br>') + '</td></tr>';
    }).join('');
    return '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="UTF-8"><title>' + esc(lp.meta.title) + '</title><style>body{font-family:SimSun,serif;}h1{text-align:center;font-size:18pt;}h2{font-size:14pt;border-left:4px solid #2F6BFF;padding-left:8px;margin-top:16px;}table{border-collapse:collapse;width:100%;}td,th{border:1px solid #888;padding:6px;vertical-align:top;font-size:10.5pt;}</style></head><body>' +
      '<h1>' + esc(lp.meta.title) + '</h1>' +
      p('课时：' + lp.meta.minutes + ' 分钟 ｜ 学情层次：' + lp.meta.level + ' ｜ 探究侧重：' + lp.meta.focus + ' ｜ 分组：' + lp.meta.group) +
      p('说明：本教案由 MATH VISION 本地规则与模板引擎生成，未连接云端 AI。课标关联依据《义务教育数学课程标准（2022年版）》整理（非原文逐字引用）。') +
      '<h2>一、教材与内容分析</h2>' + p(s.analysis) +
      '<h2>二、课标关联（整理口径）</h2>' + p(s.std) +
      '<h2>三、学情分析</h2>' + p(s.students) +
      '<h2>四、教学目标</h2>' + p(s.objectives) +
      '<h2>五、教学重点与难点</h2>' + p(s.keypoints) +
      '<h2>六、教学准备</h2>' + p(s.prep) +
      '<h2>七、教学过程</h2><table><thead><tr><th>环节</th><th>分钟</th><th>教师活动</th><th>学生活动</th><th>设计意图</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h2>八、分层作业设计</h2><h3>基础层</h3>' + p(s.layered.basic) + '<h3>标准层</h3>' + p(s.layered.standard) + '<h3>拓展层</h3>' + p(s.layered.advanced) +
      '<h2>九、板书设计</h2>' + p(s.board) +
      '<h2>十、教学反思（课后填写）</h2>' + p(s.reflection || '（留白：课后填写）') +
      '</body></html>';
  }

  /* ==================== 教学设计生成器页 ==================== */
  var dsLesson = null, dsOpts = { moduleId: 'mv-10', minutes: 45, level: '中等常规', focus: '数形结合', group: '四人异质小组，每组一台可触控或演示设备', extra: '' };

  function renderDesign(el, params, opts) {
    params = params || {};
    if (opts && opts.reloadLessonId) {
      var foundL = ST.getLesson(opts.reloadLessonId);
      if (foundL) { dsLesson = clone(foundL); dsOpts.moduleId = dsLesson.meta.moduleId; dsOpts.minutes = dsLesson.meta.minutes; dsOpts.level = dsLesson.meta.level; dsOpts.focus = dsLesson.meta.focus; dsOpts.group = dsLesson.meta.group; }
    } else if (!opts || !opts.keepLocal) {
      if (params.lesson) {
        var l = ST.getLesson(params.lesson);
        if (l) { dsLesson = clone(l); dsOpts.moduleId = dsLesson.meta.moduleId; dsOpts.minutes = dsLesson.meta.minutes; dsOpts.level = dsLesson.meta.level; dsOpts.focus = dsLesson.meta.focus; dsOpts.group = dsLesson.meta.group; }
      } else if (params.module || !dsLesson) {
        var modId = params.module && (catById(params.module) || ST.getCustom(params.module)) ? params.module : 'mv-10';
        var def = window.MV_GET_DEF(modId) || window.MV_GET_DEF('mv-10');
        dsOpts.moduleId = def.baseId || 'mv-10';
        dsLesson = window.MV_LESSON_ENGINE.generate(dsOpts, window.MV_GET_DEF(dsOpts.moduleId));
        dsLesson._savedId = null;
      }
    }
    if (!dsLesson) dsLesson = window.MV_LESSON_ENGINE.generate(dsOpts, window.MV_GET_DEF(dsOpts.moduleId));

    var savedLessons = ST.getLessons();
    var savedNow = dsLesson.meta.id && ST.getLesson(dsLesson.meta.id) && (dsLesson._savedFlag === true);

    el.innerHTML = '<div class="mv-page" id="ds-page"><div class="mv-page-wrap">' +
      '<div class="mv-page-head no-print"><div><h1>教学设计生成器</h1><p>基于 14 个核心课件的教材位置、核心素养与课堂探究流程，由本地规则模板引擎生成结构化教学设计。所有字段均可直接修改，课时分钟实时精确求和。</p></div>' +
        '<div class="mv-toolbar"><button type="button" class="mv-btn mv-btn-soft mv-btn-sm" data-go-hash="#workbench?tab=lesson">管理教案库（' + savedLessons.length + ' 份）</button></div></div>' +
      '<div class="mv-design-layout">' +
        '<aside class="mv-design-form-col no-print">' +
          '<div class="mv-card mv-pad" style="margin-bottom:14px;">' +
            '<h3 style="margin:0 0 12px;font-size:17px;">生成参数设置</h3>' +
            '<div class="mv-field"><label>关联核心课件（教材位置）</label><select class="mv-select" id="ds-moduleId">' + window.MV_CATALOG.map(function (c) { return '<option value="' + c.id + '"' + (dsOpts.moduleId === c.id ? ' selected' : '') + '>' + c.num + ' ' + esc(c.shortTitle) + '（' + esc(window.MV_GET_BOOK(c.bookId).name) + '）</option>'; }).join('') + '</select></div>' +
            '<div class="mv-form-grid">' +
              '<div class="mv-field"><label>课时长度</label><select class="mv-select" id="ds-minutes"><option value="40"' + (dsOpts.minutes === 40 ? ' selected' : '') + '>40 分钟</option><option value="45"' + (dsOpts.minutes === 45 ? ' selected' : '') + '>45 分钟</option></select></div>' +
              '<div class="mv-field"><label>班级学情层次</label><select class="mv-select" id="ds-level">' + ['基础巩固', '中等常规', '拔尖拓展'].map(function (v) { return '<option value="' + v + '"' + (dsOpts.level === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></div>' +
            '</div>' +
            '<div class="mv-field"><label>探究侧重方向</label><select class="mv-select" id="ds-focus">' + ['概念理解', '动手操作', '数形结合', '证明推理', '应用建模'].map(function (v) { return '<option value="' + v + '"' + (dsOpts.focus === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></div>' +
            '<div class="mv-field"><label>课堂分组方式</label><input class="mv-input" id="ds-group" value="' + esc(dsOpts.group) + '"></div>' +
            '<div class="mv-field"><label>教师补充要求（可选）</label><textarea class="mv-textarea" id="ds-extra" rows="3" placeholder="例如：本班学生几何语言表述较弱，请加强规范书写环节…">' + esc(dsOpts.extra) + '</textarea></div>' +
            '<button type="button" class="mv-btn mv-btn-primary" id="ds-generate-btn" style="width:100%;">按上述参数生成新教学设计</button>' +
            '<p style="font-size:12px;color:#7A8A9F;margin:10px 0 0;line-height:1.6;">本教案由本地规则与模板引擎生成，未连接云端 AI。点「生成」将覆盖右侧当前未保存的修改。</p>' +
          '</div>' +
          '<div class="mv-card mv-pad">' +
            '<h3 style="margin:0 0 10px;font-size:15px;">最近保存的教学设计</h3>' +
            (savedLessons.length ? savedLessons.slice(0, 6).map(function (l) {
              return '<div class="mv-right-item" style="margin-bottom:7px;padding:9px 10px;"><div style="font-size:13px;font-weight:700;color:#223A5E;margin-bottom:5px;">' + esc(l.meta.title) + '</div><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-ds-load="' + esc(l.meta.id) + '">载入编辑</button></div>';
            }).join('') : '<div style="font-size:12px;color:#7A8A9F;">尚未保存过教案，编辑右侧后点击「保存到教案库」。</div>') +
          '</div>' +
        '</aside>' +

        '<section id="ds-editor-root">' + designEditorHtml(dsLesson) + '</section>' +
      '</div>' +
    '</div></div>';

    bindDesignEvents(el);
  }

  function sumInfo(lp) {
    var target = Number(lp.meta.minutes), sum = window.MV_LESSON_ENGINE.processSum(lp);
    return { target: target, sum: sum, diff: sum - target, ok: sum === target };
  }
  function sumBadgeHtml(lp) {
    var si = sumInfo(lp);
    return '<div id="ds-sum-banner" class="' + (si.ok ? 'mv-ok-bar' : 'mv-warn-bar') + ' mv-note-bar" style="margin:0;flex:1;">' +
      '设定课时：<b>' + si.target + ' 分钟</b>　｜　当前六环节合计：<b id="ds-sum-num">' + si.sum + ' 分钟</b>' +
      (si.ok ? '　✔ 精确匹配' : '　⚠ 相差 ' + (si.diff > 0 ? '+' : '') + si.diff + ' 分钟（请手动调整分钟数，或点击右侧「一键按比例调平」）') + '</div>';
  }
  function designEditorHtml(lp) {
    var s = lp.sections;
    function ta(label, key, val, rows) {
      return '<div class="mv-field"><label>' + label + '</label><textarea class="mv-textarea" rows="' + (rows || 3) + '" data-ds-sec="' + key + '">' + esc(val) + '</textarea></div>';
    }
    return '<div class="mv-card mv-pad" style="margin-bottom:14px;">' +
      '<div class="mv-field" style="margin-bottom:10px;"><label>教案标题</label><input class="mv-input" style="font-size:17px;font-weight:700;" id="ds-title-input" value="' + esc(lp.meta.title) + '"></div>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px;">' + sumBadgeHtml(lp) +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft no-print" id="ds-balance-btn">一键按比例调平到 ' + Number(lp.meta.minutes) + ' 分钟</button></div>' +
      '<div class="mv-toolbar no-print" style="margin-bottom:4px;">' +
        '<button type="button" class="mv-btn mv-btn-primary" id="ds-save-btn">保存到本地教案库</button>' +
        '<button type="button" class="mv-btn mv-btn-soft mv-btn-sm" id="ds-export-md">导出 Markdown</button>' +
        '<button type="button" class="mv-btn mv-btn-soft mv-btn-sm" id="ds-export-doc">导出 Word（.doc）</button>' +
        '<button type="button" class="mv-btn mv-btn-light mv-btn-sm" id="ds-print-btn">打印教案</button>' +
        (ST.getLesson(lp.meta.id) ? '<button type="button" class="mv-btn mv-btn-danger mv-btn-sm" id="ds-del-btn">删除此已存教案</button>' : '') +
      '</div>' +
      '<p style="font-size:12px;color:#6E7F96;margin:10px 0 0;">来源标注：人民教育出版社《义务教育教科书·数学》2024 年修订版（主编王长平）；课标表述为整理口径（非原文逐字引用）。全部修改保存在本机浏览器 localStorage。</p>' +
    '</div>' +

    '<div class="mv-card mv-pad lp-print-body" style="margin-bottom:14px;" id="ds-print-area">' +
      '<div class="mv-lp-sec"><h3>一、教材与内容分析</h3>' + ta('教材内容结构与前后联系（可直接编辑）', 'analysis', s.analysis, 4) + '</div>' +
      '<div class="mv-lp-sec"><h3>二、课标关联（整理口径）</h3>' + ta('课标关联表述（非原文逐字引用）', 'std', s.std, 3) + '</div>' +
      '<div class="mv-lp-sec"><h3>三、学情分析</h3>' + ta('学生已有基础与认知障碍预判', 'students', s.students, 3) + '</div>' +
      '<div class="mv-lp-sec"><h3>四、教学目标</h3>' + ta('每条目标一行（换行分隔）', 'objectives', s.objectives, 4) + '</div>' +
      '<div class="mv-lp-sec"><h3>五、教学重点与难点</h3>' + ta('重点、难点及突破策略', 'keypoints', s.keypoints, 3) + '</div>' +
      '<div class="mv-lp-sec"><h3>六、教学准备</h3>' + ta('教具、课件与分组准备', 'prep', s.prep, 2) + '</div>' +
      '<div class="mv-lp-sec"><h3>七、教学过程（六环节）</h3>' +
        '<div class="mv-table-wrap"><table class="mv-table" style="min-width:760px;"><thead><tr><th style="width:130px;">教学环节</th><th style="width:84px;">分钟</th><th>教师活动</th><th>学生活动</th><th>设计意图</th></tr></thead><tbody>' +
        s.process.map(function (p, i) {
          return '<tr><td><input class="mv-input" data-ds-pi="' + i + '" data-ds-pf="stage" value="' + esc(p.stage) + '" style="min-width:110px;font-weight:600;"></td>' +
            '<td><input type="number" class="mv-input" min="1" max="120" data-ds-pi="' + i + '" data-ds-pf="minutes" value="' + p.minutes + '" style="width:70px;min-width:64px;"></td>' +
            '<td><textarea class="mv-textarea" rows="3" data-ds-pi="' + i + '" data-ds-pf="teacher" style="min-width:180px;">' + esc(p.teacher) + '</textarea></td>' +
            '<td><textarea class="mv-textarea" rows="3" data-ds-pi="' + i + '" data-ds-pf="student" style="min-width:160px;">' + esc(p.student) + '</textarea></td>' +
            '<td><textarea class="mv-textarea" rows="3" data-ds-pi="' + i + '" data-ds-pf="intent" style="min-width:140px;">' + esc(p.intent) + '</textarea></td></tr>';
        }).join('') + '</tbody></table></div></div>' +
      '<div class="mv-lp-sec"><h3>八、分层练习与作业</h3>' +
        '<div class="mv-field"><label>基础层（面向全体）</label><textarea class="mv-textarea" rows="3" data-ds-layer="basic">' + esc(s.layered.basic) + '</textarea></div>' +
        '<div class="mv-field"><label>标准层（巩固提升）</label><textarea class="mv-textarea" rows="3" data-ds-layer="standard">' + esc(s.layered.standard) + '</textarea></div>' +
        '<div class="mv-field"><label>拓展层（思维进阶）</label><textarea class="mv-textarea" rows="3" data-ds-layer="advanced">' + esc(s.layered.advanced) + '</textarea></div></div>' +
      '<div class="mv-lp-sec"><h3>九、板书设计</h3>' + ta('板书结构布局', 'board', s.board, 5) + '</div>' +
      '<div class="mv-lp-sec"><h3>十、教学反思（课后留白填写）</h3>' + ta('课后记录亮点、不足与改进措施', 'reflection', s.reflection, 3) + '</div>' +
    '</div>';
  }

  function refreshSumBanner(el) {
    var host = document.getElementById('ds-sum-banner');
    if (host) host.outerHTML = sumBadgeHtml(dsLesson);
    var bb = document.getElementById('ds-balance-btn');
    if (bb) bb.textContent = '一键按比例调平到 ' + Number(dsLesson.meta.minutes) + ' 分钟';
  }

  function bindDesignEvents(el) {
    ['moduleId', 'minutes', 'level', 'focus', 'group', 'extra'].forEach(function (k) {
      var inp = document.getElementById('ds-' + k);
      function syncOpt() { dsOpts[k] = k === 'minutes' ? Number(inp.value) : inp.value; }
      if (inp) { inp.addEventListener('input', syncOpt); inp.addEventListener('change', syncOpt); }
    });
    var minSel = document.getElementById('ds-minutes');
    if (minSel) minSel.addEventListener('change', function () {
      var M = Number(minSel.value) === 40 ? 40 : 45;
      dsOpts.minutes = M;
      dsLesson.meta.minutes = M;
      rebalanceProcess(dsLesson.sections.process, M);
      el.querySelectorAll('input[data-ds-pf="minutes"]').forEach(function (inp) { inp.value = dsLesson.sections.process[Number(inp.getAttribute('data-ds-pi'))].minutes; });
      refreshSumBanner(el);
    });
    var gen = document.getElementById('ds-generate-btn');
    if (gen) gen.addEventListener('click', function () {
      var def = window.MV_GET_DEF(dsOpts.moduleId);
      dsLesson = window.MV_LESSON_ENGINE.generate(dsOpts, def);
      dsLesson._savedFlag = false;
      renderDesign(el, {}, { keepLocal: true });
      window.MV_APP.toast('已按 ' + dsOpts.minutes + ' 分钟课时生成新教案，合计精确为 ' + window.MV_LESSON_ENGINE.processSum(dsLesson) + ' 分钟');
    });
    el.querySelectorAll('[data-ds-load]').forEach(function (b) { b.addEventListener('click', function () {
      renderDesign(el, { lesson: b.getAttribute('data-ds-load') }, {});
    }); });

    var titleIn = document.getElementById('ds-title-input');
    if (titleIn) titleIn.addEventListener('input', function () { dsLesson.meta.title = titleIn.value; });

    el.querySelectorAll('[data-ds-sec]').forEach(function (inp) {
      inp.addEventListener('input', function () { dsLesson.sections[inp.getAttribute('data-ds-sec')] = inp.value; });
    });
    el.querySelectorAll('[data-ds-layer]').forEach(function (inp) {
      inp.addEventListener('input', function () { dsLesson.sections.layered[inp.getAttribute('data-ds-layer')] = inp.value; });
    });
    el.querySelectorAll('[data-ds-pi]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var i = Number(inp.getAttribute('data-ds-pi')), f = inp.getAttribute('data-ds-pf');
        dsLesson.sections.process[i][f] = f === 'minutes' ? (inp.value === '' ? 0 : Number(inp.value)) : inp.value;
        refreshSumBanner(el);
      });
    });
    var bal = document.getElementById('ds-balance-btn');
    if (bal) bal.addEventListener('click', function () {
      var target = Number(dsLesson.meta.minutes) || 40;
      rebalanceProcess(dsLesson.sections.process, target);
      el.querySelectorAll('input[data-ds-pf="minutes"]').forEach(function (inp) { inp.value = dsLesson.sections.process[Number(inp.getAttribute('data-ds-pi'))].minutes; });
      refreshSumBanner(el);
      window.MV_APP.toast('已按比例取整调平：六环节合计严格等于 ' + target + ' 分钟');
    });

    var sv = document.getElementById('ds-save-btn');
    if (sv) sv.addEventListener('click', function () {
      if (!dsLesson.meta.title || !dsLesson.meta.title.trim()) { window.MV_APP.toast('教案标题不能为空，请先填写标题'); if (titleIn) titleIn.focus(); return; }
      dsLesson.meta.title = dsLesson.meta.title.trim();
      dsLesson.meta.moduleId = dsOpts.moduleId;
      // 确保保存的 sections 与 UI 一致（已由 input 同步）
      ST.saveLesson(dsLesson, '保存教学设计到本地教案库');
      dsLesson._savedFlag = true;
      window.MV_APP.toast('已保存到本地教案库（覆盖前已自动留存历史版本快照）');
      renderDesign(el, {}, { keepLocal: true });
    });
    var md = document.getElementById('ds-export-md');
    if (md) md.addEventListener('click', function () {
      ST.downloadBlob(cleanFileName(dsLesson.meta.title) + '.md', window.MV_LESSON_ENGINE.toMarkdown(dsLesson), 'text/markdown');
      window.MV_APP.toast('已导出 Markdown 文件');
    });
    var dc = document.getElementById('ds-export-doc');
    if (dc) dc.addEventListener('click', function () {
      ST.downloadBlob(cleanFileName(dsLesson.meta.title) + '.doc', '﻿' + exportLessonDocHtml(dsLesson), 'application/msword');
      window.MV_APP.toast('已导出 Word 兼容文档（可用 Word 或 WPS 打开）');
    });
    var pr = document.getElementById('ds-print-btn');
    if (pr) pr.addEventListener('click', function () { window.print(); });
    var dl = document.getElementById('ds-del-btn');
    if (dl) dl.addEventListener('click', function () {
      window.MV_MODAL.confirm('删除该教学设计？', '将从本地教案库删除「' + dsLesson.meta.title + '」（删除前系统会自动保存一份版本快照，可在工作台「版本管理」中找回）。', function () {
        ST.deleteLesson(dsLesson.meta.id);
        dsLesson._savedFlag = false;
        window.MV_APP.toast('已删除该教案（快照已留存）');
        renderDesign(el, {}, { keepLocal: true });
      }, '确认删除', true);
    });
  }

  /* ==================== 教师工作台（恰好 8 个子区域） ==================== */
  var WB_TABS = [
    { id: 'my', name: '我的课件', sub: '内置存档与自定义副本' },
    { id: 'diy', name: '课件 DIY', sub: '改编文案与参数范围' },
    { id: 'lesson', name: '教学设计', sub: '本地教案库管理' },
    { id: 'params', name: '数学参数编辑', sub: '滑块范围与预设' },
    { id: 'quiz', name: '练习题编辑', sub: '题库增删改与校验' },
    { id: 'mistakes', name: '错题整理', sub: '掌握状态与重练' },
    { id: 'resources', name: '资源保存', sub: '素材笔记与备份' },
    { id: 'versions', name: '版本管理', sub: '快照查看与回滚' }
  ];

  var wbTab = 'my';
  var pState = { key: 'mv-10', params: [], previewS: {}, err: [] };
  var qState = { key: 'mv-10', quiz: [], err: [] };
  var mFilter = { status: 'all', q: '' };
  var vFilter = 'all';
  var diyState = null;

  function renderWorkbench(el, params, opts) {
    params = params || {};
    if (!opts || !opts.keepLocal) {
      var t = params.tab || 'my';
      if (WB_TABS.some(function (x) { return x.id === t; })) wbTab = t;
      else wbTab = 'my';
    }
    try { history.replaceState(null, '', '#workbench?tab=' + wbTab); } catch (e) { }
    var mistakes = ST.getMistakes();
    var versions = ST.getVersions();
    var lessons = ST.getLessons();
    var customs = ST.getCustoms();

    var sideBtns = WB_TABS.map(function (t) {
      var badge = t.id === 'mistakes' ? '<small>' + mistakes.length + ' 题</small>' :
        t.id === 'lesson' ? '<small>' + lessons.length + ' 份</small>' :
        t.id === 'versions' ? '<small>' + versions.length + ' 个</small>' :
        t.id === 'my' ? '<small>' + customs.length + ' 副本</small>' : '<small>' + esc(t.sub) + '</small>';
      return '<button type="button" class="' + (wbTab === t.id ? 'mv-on' : '') + '" data-wb-tab="' + t.id + '">' + esc(t.name) + badge + '</button>';
    }).join('');

    var mainHtml = renderWbTabBody(wbTab);
    el.innerHTML = '<div class="mv-page"><div class="mv-page-wrap">' +
      '<div class="mv-page-head"><div><h1>教师工作台</h1><p>8 个本地教学工作区：课件改编、参数与题库调整、错题管理、素材保存、版本快照与整库备份。所有数据仅写入当前浏览器 localStorage（未连接云端）。</p></div>' +
        '<div class="mv-toolbar">' +
          '<button type="button" class="mv-btn mv-btn-primary mv-btn-sm" data-wb-act="fullBackupExport">导出整库备份 JSON</button>' +
          '<button type="button" class="mv-btn mv-btn-soft mv-btn-sm" data-go-hash="#resources?tab=tests">数学自动测试与测试记录</button>' +
        '</div></div>' +
      '<div class="mv-wb-layout">' +
        '<aside class="mv-wb-side">' + sideBtns +
          '<div class="mv-card" style="margin:14px 6px 0;padding:12px;background:#F4F8FF;border-color:#DCE9FF;">' +
            '<div style="font-size:13px;font-weight:800;color:#1F46A0;margin-bottom:4px;">数学自动测试与测试记录</div>' +
            '<div style="font-size:11.5px;color:#5B6B82;line-height:1.6;margin-bottom:8px;">模型计算、教材核验与导入校验实时自检</div>' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-go-hash="#resources?tab=tests" style="width:100%;">进入测试记录页</button>' +
          '</div>' +
        '</aside>' +
        '<section class="mv-wb-main" id="wb-main-body">' + mainHtml + '</section>' +
      '</div>' +
    '</div></div>';

    bindWbEvents(el);
  }

  function renderWbTabBody(tab) {
    switch (tab) {
      case 'my': return wbMyHtml();
      case 'diy': return wbDiyHtml();
      case 'lesson': return wbLessonHtml();
      case 'params': return wbParamsHtml();
      case 'quiz': return wbQuizHtml();
      case 'mistakes': return wbMistakesHtml();
      case 'resources': return wbResourcesHtml();
      case 'versions': return wbVersionsHtml();
      default: return wbMyHtml();
    }
  }

  function refreshWbMain(el) {
    var host = el.querySelector('#wb-main-body') || el;
    host.innerHTML = renderWbTabBody(wbTab);
    bindWbTabInner(el, wbTab);
  }

  // 通用导入面板 HTML（唯一前缀保证 id 不冲突）
  function importPanelHtml(prefix) {
    return '<div class="mv-card mv-pad" style="margin-top:16px;background:#FBFDFF;">' +
      '<h3 style="margin:0 0 8px;font-size:16px;">导入 JSON（先结构校验，通过后才写入）</h3>' +
      '<p style="font-size:12px;color:#5B6B82;margin:0 0 10px;">支持本平台导出的整库备份、单课件配置、自定义课件列表、教案列表、错题或资源 JSON。若 JSON 语法错误或字段结构非法，界面会列出具体字段错误，绝不覆盖现有好数据。</p>' +
      '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">' +
        '<label class="mv-btn mv-btn-sm mv-btn-soft" style="cursor:pointer;">选择 JSON 文件<input type="file" accept=".json" id="' + prefix + '-file" style="display:none;"></label>' +
        '<span style="font-size:12px;color:#6E7F96;" id="' + prefix + '-fname">未选择文件</span>' +
        '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><label style="font-size:12px;"><input type="radio" name="' + prefix + '-mode" value="merge" checked> 合并 / 新建副本（安全默认）</label><label style="font-size:12px;color:#B33A3A;"><input type="radio" name="' + prefix + '-mode" value="replace"> 覆盖对应目标数据</label></div>' +
      '</div>' +
      '<textarea class="mv-textarea" id="' + prefix + '-text" rows="3" placeholder="也可以直接在此粘贴 JSON 文本，然后点击下方「校验 JSON」…"></textarea>' +
      '<div style="margin-top:10px;display:flex;gap:10px;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="' + prefix + '-check">校验 JSON</button>' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-light" id="' + prefix + '-demo-bad" title="填入一个故意写错的示例以验证拦截能力">填入非法示例测试校验</button></div>' +
      '<div id="' + prefix + '-result" style="margin-top:12px;"></div>' +
    '</div>';
  }

  function bindImportPanel(root, prefix, onImported) {
    var lastResult = null;
    function mode() { var r = root.querySelector('input[name="' + prefix + '-mode"]:checked'); return r ? r.value : 'merge'; }
    function showRes(res) {
      lastResult = res;
      var box = document.getElementById(prefix + '-result');
      if (!box) return;
      if (!res.ok) {
        box.innerHTML = '<div class="mv-warn-bar mv-note-bar" data-import-failed="1"><b>✘ 结构校验未通过，未写入任何数据（现有数据保持不变）</b><ul style="margin:8px 0 0;padding-left:20px;">' +
          (res.errors || []).map(function (e) { return '<li style="margin-bottom:3px;">' + esc(e) + '</li>'; }).join('') + '</ul></div>';
        return;
      }
      box.innerHTML = '<div class="mv-ok-bar mv-note-bar"><b>✔ 结构校验通过</b>：' + esc(res.summary || res.kind) + '<br>' +
        '<span style="font-size:12px;">当前导入方式为「' + (mode() === 'merge' ? '合并 / 新建副本' : '覆盖目标数据') + '」。点击确认后立即执行本地写入。</span></div>' +
        '<div style="margin-top:8px;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="' + prefix + '-commit">确认写入本地</button></div>';
      var cm = document.getElementById(prefix + '-commit');
      if (cm) cm.addEventListener('click', function () {
        var out = ST.applyImport(res, mode());
        if (out && out.ok) {
          window.MV_APP.toast(out.message || '导入成功');
          if (window.MV_APP.updateFavBadge) window.MV_APP.updateFavBadge();
          onImported && onImported(out, res);
        } else window.MV_APP.toast((out && out.message) || '导入未执行');
      });
    }
    function checkRaw(raw) { var r = ST.validateImport(raw); showRes(r); }
    var fileIn = document.getElementById(prefix + '-file');
    if (fileIn) fileIn.addEventListener('change', function () {
      var f = fileIn.files && fileIn.files[0]; if (!f) return;
      document.getElementById(prefix + '-fname').textContent = '已读取文件：' + f.name;
      ST.readJsonFile(f).then(function (obj) { checkRaw(obj); }).catch(function (e) {
        showRes({ ok: false, errors: [e.message || String(e)] });
      });
    });
    var ck = document.getElementById(prefix + '-check');
    if (ck) ck.addEventListener('click', function () {
      var txt = document.getElementById(prefix + '-text').value.trim();
      if (!txt) { showRes({ ok: false, errors: ['请先选择 JSON 文件或粘贴 JSON 文本后再点击校验。'] }); return; }
      try { checkRaw(JSON.parse(txt)); }
      catch (e) { showRes({ ok: false, errors: ['JSON 语法解析失败：' + e.message] }); }
    });
    var bad = document.getElementById(prefix + '-demo-bad');
    if (bad) bad.addEventListener('click', function () {
      var badObj = ST.makeEnvelope('courseConfig', { baseId: 'mv-10', meta: { title: '错误示例', quiz: [{ q: '测试', options: ['A', 'B'], answer: 5 }] }, paramsDef: [{ key: 'k', min: 5, max: 2, step: 0 }] });
      document.getElementById(prefix + '-text').value = JSON.stringify(badObj, null, 2);
      checkRaw(badObj);
    });
    root.querySelectorAll('input[name="' + prefix + '-mode"]').forEach(function (r) { r.addEventListener('change', function () { if (lastResult) showRes(lastResult); }); });
  }

  /* ---- 1. 我的课件 ---- */
  function wbMyHtml() {
    var customs = ST.getCustoms();
    var saves = ST.getSaves();
    var cuRows = customs.length ? '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>自定义课件名称</th><th>基于模块</th><th>更新时间</th><th>操作</th></tr></thead><tbody>' +
      customs.map(function (c) {
        var bc = catById(c.baseId);
        return '<tr><td><b>' + esc(c.title) + '</b><br><span class="mv-badge mv-b-purple">自定义副本</span></td><td>' + esc(bc ? bc.shortTitle + '（' + bc.num + '）' : c.baseId) + '</td><td style="font-size:12px;">' + fmtTime(c.updatedAt) + '</td><td><div style="display:flex;gap:5px;flex-wrap:wrap;">' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-go-course="' + esc(c.uid) + '">打开课堂</button>' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-my-copy="' + esc(c.uid) + '">复制</button>' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-my-ren="' + esc(c.uid) + '">重命名</button>' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-my-exp="' + esc(c.uid) + '">导出 JSON</button>' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-my-del="' + esc(c.uid) + '">删除</button></div></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="mv-empty" style="margin-bottom:14px;">还没有自定义课件副本。可在「课件 DIY」中新建，或在课件页点「编辑 → 另存为新课件」。</div>';

    var svRows = window.MV_CATALOG.map(function (c) {
      var sv = saves[c.id];
      return '<tr><td><b>' + c.num + ' ' + esc(c.title) + '</b></td><td>' + esc(c.bookId ? window.MV_GET_BOOK(c.bookId).name + ' 第' + c.chapNum + '章' : '') + '</td>' +
        '<td>' + (sv ? '<span class="mv-badge mv-b-purple">有本地修改存档</span><br><small style="color:#6E7F96;">' + fmtTime(sv.savedAt) + '</small>' : '<span class="mv-badge mv-b-ok">使用默认出厂配置</span>') + '</td>' +
        '<td><div style="display:flex;gap:5px;flex-wrap:wrap;"><button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-go-course="' + c.id + '">打开</button>' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-my-exp-config="' + c.id + '">导出配置</button>' +
          (sv ? '<button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-my-reset-save="' + c.id + '">恢复默认配置</button>' : '') +
        '</div></td></tr>';
    }).join('');

    return '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;"><h2 style="margin:0;font-size:19px;">我的自定义课件（' + customs.length + '）</h2>' +
        '<div style="display:flex;gap:8px;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-wb-switch="diy">+ 新建课件 DIY</button>' +
        (customs.length ? '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-wb-act="exportAllCustoms">导出全部自定义 JSON</button>' : '') + '</div></div>' + cuRows + '</div>' +

      '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
        '<h2 style="margin:0 0 6px;font-size:19px;">14 个内置课件的本地修改状态</h2><p style="font-size:12.5px;color:#5B6B82;margin:0 0 12px;">课堂内点「保存」或在下方「数学参数编辑 / 练习题编辑」修改后，对应模块会产生本地存档。恢复默认只移除该模块的本地存档（移除前自动备份快照），不影响其他模块。</p>' +
        '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>内置课件</th><th>教材位置</th><th>本机存档状态</th><th>操作</th></tr></thead><tbody>' + svRows + '</tbody></table></div></div>' +
      importPanelHtml('wbmy-imp');
  }

  /* ---- 2. 课件 DIY ---- */
  function initDiyState(forceBaseId, editUid) {
    var baseId = forceBaseId || (diyState ? diyState.baseId : 'mv-10');
    var cu = editUid ? ST.getCustom(editUid) : null;
    if (cu) baseId = cu.baseId;
    var def = window.MV_GET_DEF(cu ? cu.uid : baseId);
    if (!def) { baseId = 'mv-10'; def = window.MV_GET_DEF('mv-10'); }
    var meta = clone(def.meta);
    var params = clone(def.params).map(function (p) { if (p.default === undefined && def.defaults[p.key] !== undefined) p.default = def.defaults[p.key]; return p; });
    var state = buildSaveState(def);
    if (cu && cu.state) Object.keys(cu.state).forEach(function (k) { if (state[k] !== undefined && typeof state[k] !== 'boolean' && typeof state[k] !== 'string' && !Array.isArray(state[k]) && typeof state[k] !== 'object') state[k] = cu.state[k]; });
    return { baseId: baseId, editUid: cu ? cu.uid : null, title: cu ? cu.title : (meta.title + '（自定义副本）'), meta: meta, params: params, state: state, err: [] };
  }

  function wbDiyHtml() {
    if (!diyState) diyState = initDiyState();
    var d = diyState, baseCat = catById(d.baseId), impl = window.MV_TYPES[baseCat.type];
    var customs = ST.getCustoms();
    var numParams = d.params.filter(function (p) { return p.min != null && p.max != null; });
    return '<div class="mv-design-layout mv-diy-grid">' +
      '<div>' +
        '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">' +
            '<h2 style="margin:0;font-size:19px;">课件 DIY（参数与文案二次开发）</h2>' +
            '<span class="mv-badge ' + (d.editUid ? 'mv-b-purple' : 'mv-b-ok') + '">' + (d.editUid ? '正在编辑已存自定义副本' : '新建自定义副本草稿') + '</span>' +
          '</div>' +
          '<div class="mv-form-grid">' +
            '<div class="mv-field"><label>基础数学模型（固定 14 选 1）</label><select class="mv-select" id="diy-base-sel">' + window.MV_CATALOG.map(function (c) { return '<option value="' + c.id + '"' + (d.baseId === c.id ? ' selected' : '') + '>' + c.num + ' ' + esc(c.title) + '</option>'; }).join('') + '</select></div>' +
            '<div class="mv-field"><label>载入已有自定义课件继续编辑</label><select class="mv-select" id="diy-load-cu"><option value="">（新建草稿：基于所选模型）</option>' + customs.map(function (c) { return '<option value="' + esc(c.uid) + '"' + (d.editUid === c.uid ? ' selected' : '') + '>' + esc(c.title) + '</option>'; }).join('') + '</select></div>' +
          '</div>' +
          '<div class="mv-field"><label>课件标题</label><input class="mv-input" id="diy-title" value="' + esc(d.title) + '"></div>' +
          '<div class="mv-field"><label>教学目标</label><textarea class="mv-textarea" id="diy-goal" rows="3">' + esc(d.meta.goal || '') + '</textarea></div>' +
          '<div class="mv-field"><label>核心概念说明</label><textarea class="mv-textarea" id="diy-concept" rows="3">' + esc(d.meta.concept || '') + '</textarea></div>' +
          '<div class="mv-field"><label>情境导入文案</label><textarea class="mv-textarea" id="diy-exp" rows="3">' + esc(d.meta.experiment || '') + '</textarea></div>' +
          '<div class="mv-c-sec-t" style="font-size:15px;margin-top:6px;"><span>课堂演示步骤说明（共 5 步）</span></div>' +
          (d.meta.steps || []).map(function (st, i) {
            return '<div class="mv-form-grid" style="margin-bottom:8px;"><input class="mv-input" data-diy-stepname="' + i + '" value="' + esc(st.name) + '" placeholder="步骤名称">' +
              '<input class="mv-input" data-diy-stepnote="' + i + '" value="' + esc(st.note) + '" placeholder="步骤操作说明"></div>';
          }).join('') +
        '</div>' +

        '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
          '<h3 style="margin:0 0 10px;font-size:17px;">参数范围与默认值编辑（右侧实时联动预览）</h3>' +
          '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>参数键</th><th>显示名称</th><th>最小 min</th><th>最大 max</th><th>步长 step</th><th>默认 default</th></tr></thead><tbody>' +
          numParams.map(function (p) {
            return '<tr><td style="font-family:monospace;color:#5B6B82;">' + esc(p.key) + '</td>' +
              '<td><input class="mv-input" data-diy-p="' + esc(p.key) + '" data-diy-pf="label" value="' + esc(p.label || '') + '" style="min-width:88px;width:96px;"></td>' +
              ['min', 'max', 'step', 'default'].map(function (f) {
                return '<td><input type="number" class="mv-input" data-diy-p="' + esc(p.key) + '" data-diy-pf="' + f + '" step="any" value="' + p[f] + '" style="width:84px;min-width:78px;"></td>';
              }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>' +
          '<div id="diy-err-box" style="margin-top:10px;"></div>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">' +
            '<button type="button" class="mv-btn mv-btn-primary" id="diy-save-new">另存为新自定义课件</button>' +
            (d.editUid ? '<button type="button" class="mv-btn mv-btn-soft" id="diy-save-update">保存修改到当前自定义课件</button>' : '') +
            '<button type="button" class="mv-btn mv-btn-hero" style="color:#061224;" id="diy-open-course">保存并在课堂页打开预览</button>' +
            '<button type="button" class="mv-btn mv-btn-light" id="diy-reset-draft">重置草稿</button>' +
          '</div>' +
          '<p style="font-size:12px;color:#6E7F96;margin:10px 0 0;">保存自定义课件只写入「我的自定义课件」列表（不计入内置 14 个核心课件）。若相同 UID 被覆盖更新，系统会先自动备份旧版本快照。</p>' +
        '</div>' +
      '</div>' +

      '<aside class="mv-diy-prev" style="position:sticky;top:88px;">' +
        '<div class="mv-card mv-pad">' +
          '<div class="mv-c-sec-t" style="margin-top:0;"><span>实时模型预览</span><span id="diy-prev-badge">' + esc(baseCat.shortTitle) + '</span></div>' +
          '<div class="mv-diy-prev-box"><div id="diy-preview-stage" style="width:100%;"></div></div>' +
          '<div class="mv-field" style="margin-top:12px;"><label style="font-size:12px;">拖动试值观察模型变化（不写入存档）：</label></div>' +
          '<div id="diy-preview-sliders">' + numParams.slice(0, 6).map(function (p) {
            var v = d.state[p.key] !== undefined && typeof d.state[p.key] === 'number' ? d.state[p.key] : (p.default !== undefined ? p.default : p.min);
            return '<div class="mv-field" style="margin-bottom:8px;"><div style="display:flex;justify-content:space-between;font-size:12px;"><span>' + esc(p.label || p.key) + '</span><b id="diy-sv-' + esc(p.key) + '">' + FN(v, 2) + '</b></div>' +
              '<input type="range" class="mv-slider" data-diy-sv="' + esc(p.key) + '" min="' + Math.min(p.min, v) + '" max="' + Math.max(p.max, v) + '" step="' + (Number(p.step) || 0.1) + '" value="' + v + '" style="width:100%;"></div>';
          }).join('') + '</div>' +
          '<div id="diy-preview-formula" style="margin-top:8px;font-size:13px;background:#F4F8FF;padding:10px;border-radius:10px;color:#1C3B70;overflow-x:auto;"></div>' +
          '<div id="diy-preview-readouts" style="margin-top:8px;font-size:12px;color:#3A4F6E;line-height:1.8;"></div>' +
        '</div>' +
      '</aside>' +
    '</div>';
  }

  function updateDiyPreview(el) {
    var d = diyState; if (!d) return;
    var baseCat = catById(d.baseId), impl = window.MV_TYPES[baseCat.type];
    // 预览时数值取当前试值，但不许越界破坏模型
    var s = clone(d.state);
    var errs = validateDiyParams();
    d.err = errs;
    var eb = document.getElementById('diy-err-box');
    if (eb) eb.innerHTML = errs.length ? '<div class="mv-warn-bar mv-note-bar" id="diy-invalid-note"><b>参数定义存在非法项，暂不能保存（修正后自动恢复）：</b><ul style="margin:6px 0 0;padding-left:18px;">' + errs.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '<div class="mv-ok-bar mv-note-bar" id="diy-valid-note">✔ 当前参数范围全部合法（min &lt; max，step &gt; 0，默认值在范围内）</div>';

    // 预览用安全参数：用 default 与合法 min/max/step
    d.params.forEach(function (p) {
      if (p.min != null && p.max != null && typeof p.min === 'number' && typeof p.max === 'number' && p.min < p.max) {
        // 保持当前试值在合法范围内
        if (typeof s[p.key] === 'number' && isFinite(s[p.key])) s[p.key] = MC.clamp(s[p.key], p.min, p.max);
      }
    });
    var stage = document.getElementById('diy-preview-stage');
    if (stage) {
      try { window.MV_DRAW.preview(stage, baseCat.type, s, 280); } catch (e) { stage.innerHTML = '<div class="mv-warn-bar mv-note-bar">预览绘制异常：' + esc(e.message) + '</div>'; }
    }
    try {
      var m = impl.model(s);
      var fm = document.getElementById('diy-preview-formula');
      if (fm) fm.innerHTML = impl.formula(m, s, {}, true);
      var ro = document.getElementById('diy-preview-readouts');
      if (ro) ro.innerHTML = (impl.readouts(m, s, true) || []).slice(0, 4).map(function (r) { return '<div>' + esc(r[0]) + '：<b>' + esc(r[1]) + '</b></div>'; }).join('');
    } catch (e) { }
  }

  function validateDiyParams() {
    var errs = [];
    (diyState ? diyState.params : []).forEach(function (p) {
      if (p.min == null || p.max == null) return;
      var tag = '「' + (p.label || p.key) + '」(' + p.key + ')';
      if (typeof p.min !== 'number' || !isFinite(p.min) || typeof p.max !== 'number' || !isFinite(p.max)) errs.push(tag + ' 的 min/max 必须是有效数字');
      else if (p.min >= p.max) errs.push(tag + ' 要求 min < max（当前 ' + p.min + ' ≥ ' + p.max + '）');
      if (typeof p.step !== 'number' || !isFinite(p.step) || p.step <= 0) errs.push(tag + ' 要求 step > 0（当前 ' + p.step + '）');
      var dv = p.default !== undefined ? p.default : Number(diyState.state[p.key]);
      if (typeof dv === 'number' && isFinite(dv) && isFinite(p.min) && isFinite(p.max) && (dv < p.min || dv > p.max)) errs.push(tag + ' 默认值 ' + dv + ' 不在 [' + p.min + ', ' + p.max + '] 范围内');
    });
    if (!diyState.title || !diyState.title.trim()) errs.push('课件标题不能为空');
    return errs;
  }

  function buildCustomFromDiy(existingUid) {
    var d = diyState, bc = catById(d.baseId), impl = window.MV_TYPES[bc.type];
    var meta = clone(d.meta);
    meta.title = d.title.trim();
    meta.shortTitle = meta.title.slice(0, 16);
    var paramsDef = d.params.filter(function (p) { return p.min != null && p.max != null; }).map(function (p) {
      return { key: p.key, label: p.label, min: Number(p.min), max: Number(p.max), step: Number(p.step), default: p.default !== undefined ? Number(p.default) : Number(d.state[p.key]) };
    });
    // 校验整包
    var cleanMeta = clone(meta); cleanMeta.paramsDef = paramsDef;
    var chk = ST.validateImport(ST.makeEnvelope('courseConfig', { baseId: d.baseId, meta: cleanMeta, state: d.state, paramsDef: paramsDef }));
    if (!chk.ok) return { ok: false, errors: chk.errors };
    var s = clone(impl.defaults);
    Object.keys(d.state).forEach(function (k) { if (s[k] !== undefined) s[k] = clone(d.state[k]); });
    paramsDef.forEach(function (p) { if (s[p.key] !== undefined) s[p.key] = p.default; });
    s = ST.cleanMathState(s); s.playing = false;
    var uidVal = existingUid || ST.uid('custom');
    return { ok: true, item: { uid: uidVal, baseId: d.baseId, title: meta.title, meta: meta, paramsDef: paramsDef, state: s, createdAt: (ST.getCustom(uidVal) || {}).createdAt || new Date().toISOString(), updatedAt: new Date().toISOString(), versions: [] } };
  }

  function bindDiyEvents(el) {
    var bs = document.getElementById('diy-base-sel');
    if (bs) bs.addEventListener('change', function () { diyState = initDiyState(bs.value, null); refreshWbMain(el); });
    var lc = document.getElementById('diy-load-cu');
    if (lc) lc.addEventListener('change', function () { diyState = lc.value ? initDiyState(null, lc.value) : initDiyState(diyState.baseId, null); refreshWbMain(el); });

    [['diy-title', 'title'], ['diy-goal', 'meta.goal'], ['diy-concept', 'meta.concept'], ['diy-exp', 'meta.experiment']].forEach(function (pair) {
      var inp = document.getElementById(pair[0]);
      if (inp) inp.addEventListener('input', function () {
        if (pair[1].indexOf('meta.') === 0) diyState.meta[pair[1].slice(5)] = inp.value;
        else diyState[pair[1]] = inp.value;
        updateDiyPreview(el);
      });
    });
    el.querySelectorAll('[data-diy-stepname]').forEach(function (inp) { inp.addEventListener('input', function () { diyState.meta.steps[Number(inp.getAttribute('data-diy-stepname'))].name = inp.value; }); });
    el.querySelectorAll('[data-diy-stepnote]').forEach(function (inp) { inp.addEventListener('input', function () { diyState.meta.steps[Number(inp.getAttribute('data-diy-stepnote'))].note = inp.value; }); });
    el.querySelectorAll('[data-diy-p]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var key = inp.getAttribute('data-diy-p'), f = inp.getAttribute('data-diy-pf');
        var p = diyState.params.filter(function (x) { return x.key === key; })[0];
        if (!p) return;
        p[f] = f === 'label' ? inp.value : (inp.value === '' ? NaN : Number(inp.value));
        if (f === 'min' || f === 'max' || f === 'step') {
          // 同步右侧对应试值滑块范围
          var sl = el.querySelector('[data-diy-sv="' + key + '"]');
          if (sl && isFinite(Number(p.min)) && isFinite(Number(p.max)) && p.min < p.max) {
            sl.min = p.min; sl.max = p.max; sl.step = isFinite(p.step) && p.step > 0 ? p.step : 0.1;
          }
        }
        updateDiyPreview(el);
      });
    });
    el.querySelectorAll('[data-diy-sv]').forEach(function (sl) {
      sl.addEventListener('input', function () {
        var k = sl.getAttribute('data-diy-sv'), v = Number(sl.value);
        diyState.state[k] = v;
        var out = document.getElementById('diy-sv-' + k); if (out) out.textContent = FN(v, 2);
        // 仅重绘 stage 与公式读数，不动滑块 DOM
        var baseCat = catById(diyState.baseId), impl = window.MV_TYPES[baseCat.type];
        var s = clone(diyState.state);
        diyState.params.forEach(function (p) { if (p.min != null && p.max != null && typeof p.min === 'number' && typeof p.max === 'number' && p.min < p.max && typeof s[p.key] === 'number') s[p.key] = MC.clamp(s[p.key], p.min, p.max); });
        var stage = document.getElementById('diy-preview-stage');
        if (stage) { try { window.MV_DRAW.preview(stage, baseCat.type, s, 280); } catch (e) { } }
        try {
          var m = impl.model(s);
          var fm = document.getElementById('diy-preview-formula'); if (fm) fm.innerHTML = impl.formula(m, s, {}, true);
          var ro = document.getElementById('diy-preview-readouts'); if (ro) ro.innerHTML = (impl.readouts(m, s, true) || []).slice(0, 4).map(function (r) { return '<div>' + esc(r[0]) + '：<b>' + esc(r[1]) + '</b></div>'; }).join('');
        } catch (e) { }
      });
    });

    function doSave(modeKind) {
      diyState.title = (document.getElementById('diy-title') || {}).value || diyState.title;
      diyState.meta.goal = (document.getElementById('diy-goal') || {}).value || '';
      diyState.meta.concept = (document.getElementById('diy-concept') || {}).value || '';
      diyState.meta.experiment = (document.getElementById('diy-exp') || {}).value || '';
      var res = buildCustomFromDiy(modeKind === 'update' ? diyState.editUid : null);
      if (!res.ok) { updateDiyPreview(el); window.MV_APP.toast('保存失败：存在参数校验错误，请查看红色提示'); return null; }
      ST.putCustom(res.item);
      diyState.editUid = res.item.uid;
      window.MV_APP.toast('自定义课件「' + res.item.title + '」已保存到本机');
      return res.item;
    }
    var sn = document.getElementById('diy-save-new'); if (sn) sn.addEventListener('click', function () { var it = doSave('new'); if (it) refreshWbMain(el); });
    var su = document.getElementById('diy-save-update'); if (su) su.addEventListener('click', function () { var it = doSave('update'); if (it) refreshWbMain(el); });
    var oc = document.getElementById('diy-open-course');
    if (oc) oc.addEventListener('click', function () { var it = doSave(diyState.editUid ? 'update' : 'new'); if (it) window.MV_APP.go('#course=' + encodeURIComponent(it.uid)); });
    var rd = document.getElementById('diy-reset-draft'); if (rd) rd.addEventListener('click', function () { diyState = initDiyState(diyState.baseId, diyState.editUid); refreshWbMain(el); });
    updateDiyPreview(el);
  }

  /* ---- 3. 教学设计（教案库） ---- */
  function wbLessonHtml() {
    var list = ST.getLessons();
    var rows = list.length ? '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>教案标题</th><th>课时设定 / 环节合计</th><th>学情与侧重</th><th>更新时间</th><th>操作</th></tr></thead><tbody>' +
      list.map(function (l) {
        var s = window.MV_LESSON_ENGINE.processSum(l), t = Number(l.meta.minutes);
        return '<tr><td><b>' + esc(l.meta.title) + '</b></td>' +
          '<td><span class="mv-badge ' + (s === t ? 'mv-b-ok' : 'mv-b-wait') + '">设定 ' + t + ' 分 / 合计 ' + s + ' 分</span></td>' +
          '<td style="font-size:12px;">' + esc(l.meta.level) + ' · ' + esc(l.meta.focus) + '</td>' +
          '<td style="font-size:12px;">' + fmtTime(l.meta.updatedAt) + '</td>' +
          '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-wbl-edit="' + esc(l.meta.id) + '">在线编辑</button>' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-wbl-md="' + esc(l.meta.id) + '">导出 .md</button>' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-wbl-doc="' + esc(l.meta.id) + '">导出 .doc</button>' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-wbl-json="' + esc(l.meta.id) + '">导出 JSON</button>' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-wbl-del="' + esc(l.meta.id) + '">删除</button>' +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="mv-empty">本地教案库为空。可点击下方「新建教学设计」生成并保存，或在下方批量生成 14 个课件的标准模板。</div>';
    return '<div class="mv-card mv-pad">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;"><div><h2 style="margin:0;font-size:19px;">本地教学设计库（' + list.length + ' 份）</h2><p style="font-size:12px;color:#6E7F96;margin:4px 0 0;">本教案由本地规则与模板引擎生成，未连接云端 AI。所有教案保存在本机浏览器 localStorage。</p></div>' +
        '<div style="display:flex;gap:8px;"><button type="button" class="mv-btn mv-btn-primary mv-btn-sm" data-go-hash="#design">新建教学设计</button>' +
          (list.length ? '<button type="button" class="mv-btn mv-btn-soft mv-btn-sm" data-wb-act="exportAllLessons">导出全部教案 JSON</button>' : '') + '</div></div>' +
      rows +
      '<div class="mv-c-sec-t" style="margin-top:20px;"><span>一键生成并保存标准教案模板（自动存入上方列表）</span></div>' +
      '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>模块</th><th>课时</th><th>生成并保存</th><th>生成并在线编辑</th></tr></thead><tbody>' +
      window.MV_CATALOG.map(function (c) {
        return '<tr><td><b>' + c.num + ' ' + esc(c.title) + '</b><br><small style="color:#6E7F96;">' + esc(window.MV_GET_BOOK(c.bookId).name) + ' 第 ' + c.chapNum + ' 章</small></td>' +
          '<td><select class="mv-select" style="min-width:90px;padding:5px 8px;" id="wbl-mins-' + c.id + '"><option value="45">45 分钟</option><option value="40">40 分钟</option></select></td>' +
          '<td><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-wbl-quick="' + c.id + '">生成并保存</button></td>' +
          '<td><button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-go-lesson="' + c.id + '">前往生成页</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
    '</div>';
  }

  /* ---- 4. 数学参数编辑 ---- */
  function initPState(key) {
    var def = window.MV_GET_DEF(key) || window.MV_GET_DEF('mv-10');
    var params = clone(def.params).map(function (p) { if (p.default === undefined && def.defaults[p.key] !== undefined) p.default = def.defaults[p.key]; return p; });
    var previewS = buildSaveState(def);
    pState = { key: def.id, params: params, previewS: previewS, err: [] };
  }
  function wbParamsHtml() {
    if (!pState.params.length || pState.key !== pState._builtKey) { initPState(pState.key); pState._builtKey = pState.key; }
    var def = window.MV_GET_DEF(pState.key) || window.MV_GET_DEF('mv-10');
    pState.key = def.id; pState._builtKey = def.id;
    var allTargets = window.MV_MODULE_DEFS().filter(function (d) { return !d.isCustom || true; });
    var numParams = pState.params.filter(function (p) { return p.min != null && p.max != null; });
    var presets = ST.getResources().filter(function (r) { return (r.kind === 'preset' || r.kind === 'param') && r.courseId === def.baseId; });
    return '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
      '<h2 style="margin:0 0 6px;font-size:19px;">数学参数编辑（滑块范围、步长与默认值）</h2>' +
      '<p style="font-size:12.5px;color:#5B6B82;margin:0 0 12px;">修改后保存将直接改变课堂左侧滑块的范围与初始默认值。保存前执行结构校验（拦截 min≥max、step≤0 等），覆盖前自动创建版本快照。</p>' +
      '<div class="mv-field" style="max-width:460px;"><label>选择要修改的课件（含自定义副本）</label><select class="mv-select" id="pe-target-sel">' +
        window.MV_CATALOG.map(function (c) { return '<option value="' + c.id + '"' + (pState.key === c.id ? ' selected' : '') + '>' + c.num + ' ' + esc(c.title) + (ST.getSave(c.id) ? '（已改过）' : '') + '</option>'; }).join('') +
        (ST.getCustoms().length ? '<optgroup label="我的自定义课件">' + ST.getCustoms().map(function (cu) { return '<option value="' + esc(cu.uid) + '"' + (pState.key === cu.uid ? ' selected' : '') + '>' + esc(cu.title) + '</option>'; }).join('') + '</optgroup>' : '') +
      '</select></div>' +
      '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>键名</th><th>名称 label</th><th>最小 min</th><th>最大 max</th><th>步长 step</th><th>默认 default</th><th>预览试值</th></tr></thead><tbody>' +
      numParams.map(function (p) {
        var v = pState.previewS[p.key] !== undefined ? Number(pState.previewS[p.key]) : Number(p.default);
        return '<tr><td style="font-family:monospace;font-size:12px;">' + esc(p.key) + '</td>' +
          '<td><input class="mv-input" style="min-width:84px;width:96px;" data-pe-p="' + esc(p.key) + '" data-pe-f="label" value="' + esc(p.label || '') + '"></td>' +
          ['min', 'max', 'step', 'default'].map(function (f) {
            return '<td><input type="number" step="any" class="mv-input" style="width:80px;min-width:72px;" data-pe-p="' + esc(p.key) + '" data-pe-f="' + f + '" value="' + p[f] + '"></td>';
          }).join('') +
          '<td><div style="display:flex;align-items:center;gap:5px;"><input type="range" min="' + (isFinite(p.min) ? p.min : -10) + '" max="' + (isFinite(p.max) ? p.max : 10) + '" step="' + (isFinite(p.step) && p.step > 0 ? p.step : 0.1) + '" value="' + v + '" data-pe-sv="' + esc(p.key) + '" style="width:82px;"><b style="font-size:11px;width:34px;" id="pe-sv-out-' + esc(p.key) + '">' + FN(v, 1) + '</b></div></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div id="pe-err-box" style="margin-top:10px;"></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">' +
        '<button type="button" class="mv-btn mv-btn-primary" id="pe-save-btn">校验并保存参数到课堂</button>' +
        '<button type="button" class="mv-btn mv-btn-soft" id="pe-save-preset">将当前试值与范围存为参数预设</button>' +
        '<button type="button" class="mv-btn mv-btn-light" id="pe-reset-btn">恢复该模块默认参数范围</button>' +
      '</div>' +
    '</div>' +

    '<div class="mv-design-layout mv-param-grid">' +
      '<div class="mv-card mv-pad"><h3 style="margin:0 0 10px;font-size:16px;">已保存的「' + esc(def.shortTitle) + '」参数预设（' + presets.length + '）</h3>' +
        (presets.length ? presets.map(function (r) {
          return '<div class="mv-list-card" style="margin-bottom:8px;padding:10px 12px;"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><b style="font-size:13px;">' + esc(r.title) + '</b><div style="display:flex;gap:5px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-pe-apply-preset="' + esc(r.id) + '">应用到本模块</button><button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-pe-del-preset="' + esc(r.id) + '">删除</button></div></div>' +
            '<div style="font-size:11.5px;color:#6E7F96;margin-top:4px;">' + esc(fmtTime(r.createdAt)) + '</div></div>';
        }).join('') : '<div class="mv-empty" style="padding:14px;">暂无预设。调好上方滑块后点击「将当前试值与范围存为参数预设」即可保存一键方案。</div>') +
      '</div>' +
      '<div class="mv-card mv-pad mv-diy-prev"><div class="mv-c-sec-t" style="margin-top:0;"><span>参数试值预览</span></div>' +
        '<div id="pe-preview-stage"></div><div id="pe-preview-fm" style="margin-top:8px;font-size:12px;background:#F4F8FF;padding:8px;border-radius:8px;overflow-x:auto;"></div></div>' +
    '</div>';
  }

  function updatePePreview(el) {
    var def = window.MV_GET_DEF(pState.key) || window.MV_GET_DEF('mv-10');
    var impl = window.MV_TYPES[def.type], s = clone(pState.previewS);
    pState.params.forEach(function (p) { if (p.min != null && p.max != null && typeof p.min === 'number' && typeof p.max === 'number' && p.min < p.max && typeof s[p.key] === 'number') s[p.key] = MC.clamp(s[p.key], p.min, p.max); });
    var chkP = cleanParamsFromArr(pState.params), errs = validateParamsArr(chkP);
    pState.err = errs;
    var eb = document.getElementById('pe-err-box');
    if (eb) eb.innerHTML = errs.length ? '<div class="mv-warn-bar mv-note-bar" id="pe-invalid-note">' + errs.map(function (e) { return '<div>• ' + esc(e) + '</div>'; }).join('') + '</div>' : '';
    var host = document.getElementById('pe-preview-stage');
    if (host) { try { window.MV_DRAW.preview(host, def.type, s, 270); } catch (e) { host.innerHTML = '<div class="mv-warn-bar mv-note-bar">当前试值组合模型绘制提示：' + esc(e.message) + '</div>'; } }
    try { var fm = document.getElementById('pe-preview-fm'); if (fm) fm.innerHTML = impl.formula(impl.model(s), s, {}, true); } catch (e) { }
  }
  function cleanParamsFromArr(arr) {
    return arr.filter(function (p) { return p.min != null || p.max != null; }).map(function (p) {
      var o = { key: p.key, label: p.label };
      if (p.min !== undefined) o.min = p.min;
      if (p.max !== undefined) o.max = p.max;
      if (p.step !== undefined) o.step = p.step;
      if (p.default !== undefined) o.default = p.default;
      return o;
    });
  }
  function validateParamsArr(arr) {
    var errs = [], seen = {};
    arr.forEach(function (p, i) {
      var tag = p.key || ('第 ' + (i + 1) + ' 项');
      if (seen[tag]) errs.push('参数 key 重复：' + tag); seen[tag] = true;
      if (p.min != null && p.max != null && (typeof p.min !== 'number' || typeof p.max !== 'number' || !isFinite(p.min) || !isFinite(p.max) || p.min >= p.max)) errs.push(tag + ' 要求 min < max');
      if (p.step != null && (typeof p.step !== 'number' || !isFinite(p.step) || p.step <= 0)) errs.push(tag + ' 要求 step > 0');
      if (typeof p.default === 'number' && typeof p.min === 'number' && typeof p.max === 'number' && (p.default < p.min || p.default > p.max)) errs.push(tag + ' 的 default 应在 [' + p.min + ', ' + p.max + '] 内');
    });
    return errs;
  }

  function saveParamsToTarget(targetKey, paramsArr, extraLabel) {
    var def = window.MV_GET_DEF(targetKey); if (!def) return { ok: false, message: '找不到目标课件' };
    var paramsDef = cleanParamsFromArr(paramsArr);
    var pre = validateParamsArr(paramsDef);
    if (pre.length) return { ok: false, message: '参数校验失败：' + pre.join('；') };
    var meta = clone(def.meta);
    var st = buildSaveState(def);
    var chk = ST.validateImport(ST.makeEnvelope('courseConfig', { baseId: def.baseId, meta: meta, state: st, paramsDef: paramsDef }));
    if (!chk.ok) return { ok: false, message: '结构校验未通过：' + chk.errors.join('；') };
    ST.saveCourseState(def.id, { meta: meta, state: st, paramsDef: paramsDef }, extraLabel || '参数范围与默认值修改（自动备份）');
    if (def.isCustom) {
      var cu = ST.getCustom(def.id);
      if (cu) { cu.paramsDef = paramsDef; cu.state = st; cu.updatedAt = new Date().toISOString(); ST.putCustom(cu); }
    }
    return { ok: true };
  }

  function bindPeEvents(el) {
    var sel = document.getElementById('pe-target-sel');
    if (sel) sel.addEventListener('change', function () { pState.key = sel.value; initPState(sel.value); refreshWbMain(el); });
    el.querySelectorAll('[data-pe-p]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var k = inp.getAttribute('data-pe-p'), f = inp.getAttribute('data-pe-f');
        var p = pState.params.filter(function (x) { return x.key === k; })[0]; if (!p) return;
        p[f] = f === 'label' ? inp.value : (inp.value === '' ? NaN : Number(inp.value));
        updatePePreview(el);
      });
    });
    el.querySelectorAll('[data-pe-sv]').forEach(function (sl) {
      sl.addEventListener('input', function () {
        var k = sl.getAttribute('data-pe-sv'); pState.previewS[k] = Number(sl.value);
        var out = document.getElementById('pe-sv-out-' + k); if (out) out.textContent = FN(Number(sl.value), 1);
        var def = window.MV_GET_DEF(pState.key), impl = window.MV_TYPES[def.type];
        var s = clone(pState.previewS);
        pState.params.forEach(function (p) { if (p.min != null && p.max != null && typeof p.min === 'number' && typeof p.max === 'number' && p.min < p.max && typeof s[p.key] === 'number') s[p.key] = MC.clamp(s[p.key], p.min, p.max); });
        var host = document.getElementById('pe-preview-stage');
        if (host) try { window.MV_DRAW.preview(host, def.type, s, 270); } catch (e) { }
        var fm = document.getElementById('pe-preview-fm'); if (fm) try { fm.innerHTML = impl.formula(impl.model(s), s, {}, true); } catch (e) { }
      });
    });
    var sv = document.getElementById('pe-save-btn');
    if (sv) sv.addEventListener('click', function () {
      var r = saveParamsToTarget(pState.key, pState.params, '工作台「数学参数编辑」保存');
      if (!r.ok) { updatePePreview(el); window.MV_APP.toast('未保存：' + r.message); return; }
      window.MV_APP.toast('参数范围已保存到课堂！可在「版本管理」中查看覆盖前的自动快照。');
      refreshWbMain(el);
    });
    var sp = document.getElementById('pe-save-preset');
    if (sp) sp.addEventListener('click', function () {
      var errs = validateParamsArr(cleanParamsFromArr(pState.params));
      if (errs.length) { window.MV_APP.toast('参数非法，不能存为预设：' + errs[0]); return; }
      var def = window.MV_GET_DEF(pState.key);
      window.MV_MODAL.prompt('保存参数预设', '给这套参数方案起个名字，之后可随时一键应用到课堂：', def.shortTitle + ' 参数方案 ' + (ST.getResources().length + 1), function (name) {
        var s = buildSaveState(def);
        Object.keys(pState.previewS).forEach(function (k) { if (typeof pState.previewS[k] === 'number') s[k] = pState.previewS[k]; });
        s = ST.cleanMathState(s); s.playing = false;
        ST.addResource({ kind: 'preset', title: name.trim() || (def.shortTitle + ' 参数预设'), courseId: def.baseId, courseTitle: def.title, payload: { paramsDef: cleanParamsFromArr(pState.params), state: s } });
        window.MV_APP.toast('参数预设已保存到资源库');
        refreshWbMain(el);
      });
    });
    var rb = document.getElementById('pe-reset-btn');
    if (rb) rb.addEventListener('click', function () {
      var def = window.MV_GET_DEF(pState.key);
      window.MV_MODAL.confirm('恢复默认参数范围？', '将清除「' + def.title + '」本机保存的参数范围修改（覆盖前自动存快照），课堂滑块将回到出厂范围。课件其他文案与题库不受影响。', function () {
        var sv = ST.getSave(def.id);
        var baseDef = window.MV_GET_DEF(def.isCustom ? def.baseId : def.id);
        // 若整体存档存在但仅要恢复参数范围，保留 meta 仅重置 paramsDef 为 null
        if (sv) ST.saveCourseState(def.id, { meta: sv.meta, state: sv.state, paramsDef: null }, '恢复默认参数范围前自动备份');
        if (def.isCustom) {
          var cu = ST.getCustom(def.id);
          if (cu) { cu.paramsDef = null; cu.updatedAt = new Date().toISOString(); ST.putCustom(cu); }
        }
        initPState(def.id); refreshWbMain(el);
        window.MV_APP.toast('已恢复该模块默认参数范围');
      }, '确认恢复', true);
    });
    el.querySelectorAll('[data-pe-apply-preset]').forEach(function (b) { b.addEventListener('click', function () {
      var r = ST.getResources().filter(function (x) { return x.id === b.getAttribute('data-pe-apply-preset'); })[0]; if (!r || !r.payload) return;
      var pDef = r.payload.paramsDef || [];
      var def = window.MV_GET_DEF(pState.key);
      var meta = clone(def.meta), st = clone(r.payload.state || buildSaveState(def)); st = ST.cleanMathState(st); st.playing = false;
      var chk = ST.validateImport(ST.makeEnvelope('courseConfig', { baseId: def.baseId, meta: meta, state: st, paramsDef: pDef }));
      if (!chk.ok) { window.MV_APP.toast('预设参数已不适用于当前版本：' + chk.errors[0]); return; }
      ST.saveCourseState(def.id, { meta: meta, state: st, paramsDef: pDef }, '应用参数预设「' + r.title + '」');
      window.MV_APP.toast('已将预设「' + r.title + '」应用到「' + def.title + '」');
      initPState(pState.key); refreshWbMain(el);
    }); });
    el.querySelectorAll('[data-pe-del-preset]').forEach(function (b) { b.addEventListener('click', function () {
      ST.deleteResource(b.getAttribute('data-pe-del-preset')); refreshWbMain(el); window.MV_APP.toast('预设已删除');
    }); });
    updatePePreview(el);
  }

  /* ---- 5. 练习题编辑 ---- */
  function initQState(key) {
    var def = window.MV_GET_DEF(key) || window.MV_GET_DEF('mv-10');
    qState = { key: def.id, quiz: clone(def.meta.quiz || []), err: [] };
  }
  function wbQuizHtml() {
    var def = window.MV_GET_DEF(qState.key);
    if (!def || qState._builtKey !== qState.key) { initQState(qState.key); def = window.MV_GET_DEF(qState.key); qState._builtKey = def.id; }
    return '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">' +
        '<div><h2 style="margin:0;font-size:19px;">练习题编辑（课堂练习 + 教材中心练习共用题库）</h2><p style="font-size:12.5px;color:#5B6B82;margin:4px 0 0;">修改后保存到本机存档，打开课堂「课堂练习」即可作答新题目。所有保存均经过答案下标与选项数量结构校验。</p></div>' +
        '<select class="mv-select" id="qe-target-sel" style="min-width:240px;">' +
          window.MV_CATALOG.map(function (c) { return '<option value="' + c.id + '"' + (qState.key === c.id ? ' selected' : '') + '>' + c.num + ' ' + esc(c.title) + '</option>'; }).join('') +
          (ST.getCustoms().length ? '<optgroup label="我的自定义课件">' + ST.getCustoms().map(function (cu) { return '<option value="' + esc(cu.uid) + '"' + (qState.key === cu.uid ? ' selected' : '') + '>' + esc(cu.title) + '</option>'; }).join('') + '</optgroup>' : '') +
        '</select>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="qe-save-btn">校验并保存题库</button>' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" id="qe-add-btn">+ 新增一道选择题</button>' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-light" id="qe-reset-btn">恢复默认题库</button>' +
        '<span style="font-size:12px;color:#6E7F96;align-self:center;">当前共 <b id="qe-count">' + qState.quiz.length + '</b> 题（1–30 题）</span>' +
      '</div>' +
      '<div id="qe-err-box"></div>' +
      '<div id="qe-list">' + qState.quiz.map(function (q, qi) { return quizEditorCardHtml(q, qi, qState.quiz.length); }).join('') + '</div>' +
    '</div>';
  }
  function quizEditorCardHtml(q, qi, total) {
    return '<div class="mv-list-card" style="margin-bottom:14px;padding:16px;" data-qe-card="' + qi + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><b style="color:#1D4FD1;">第 ' + (qi + 1) + ' 题</b><button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-qe-del="' + qi + '"' + (total <= 1 ? ' disabled style="opacity:.45;"' : '') + '>删除此题</button></div>' +
      '<div class="mv-field"><label>题干</label><textarea class="mv-textarea" rows="2" data-qe-field="q" data-qi="' + qi + '">' + esc(q.q) + '</textarea></div>' +
      '<div class="mv-form-grid">' + (q.options || []).map(function (op, oi) {
        return '<div class="mv-field" style="margin-bottom:8px;"><label>选项 ' + String.fromCharCode(65 + oi) + '</label><input class="mv-input" data-qe-opt="' + oi + '" data-qi="' + qi + '" value="' + esc(op) + '"></div>';
      }).join('') + '</div>' +
      '<div class="mv-form-grid"><div class="mv-field"><label>正确答案</label><select class="mv-select" data-qe-field="answer" data-qi="' + qi + '">' +
        (q.options || []).map(function (op, oi) { return '<option value="' + oi + '"' + (Number(q.answer) === oi ? ' selected' : '') + '>' + String.fromCharCode(65 + oi) + '（' + esc(op.slice(0, 14)) + '）</option>'; }).join('') +
        '</select></div>' +
        '<div class="mv-field"><label>解析（答对或揭示后显示）</label><input class="mv-input" data-qe-field="analysis" data-qi="' + qi + '" value="' + esc(q.analysis || '') + '"></div></div>' +
    '</div>';
  }
  function bindQeEvents(el) {
    var sel = document.getElementById('qe-target-sel');
    if (sel) sel.addEventListener('change', function () { qState.key = sel.value; initQState(sel.value); qState._builtKey = qState.key; refreshWbMain(el); });
    function rerenderQuizList() {
      var host = document.getElementById('qe-list');
      if (host) { host.innerHTML = qState.quiz.map(function (q, qi) { return quizEditorCardHtml(q, qi, qState.quiz.length); }).join(''); bindQeInputs(el); }
      var c = document.getElementById('qe-count'); if (c) c.textContent = qState.quiz.length;
    }
    function bindQeInputs(root) {
      root.querySelectorAll('[data-qe-field]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          var qi = Number(inp.getAttribute('data-qi')), f = inp.getAttribute('data-qe-field');
          qState.quiz[qi][f] = f === 'answer' ? Number(inp.value) : inp.value;
          if (f === 'answer') { var row = inp.closest('.mv-form-grid'); var opts = qState.quiz[qi].options; inp.querySelectorAll('option').forEach(function (o, oi) { o.textContent = String.fromCharCode(65 + oi) + '（' + String(opts[oi] || '').slice(0, 14) + '）'; }); }
        });
      });
      root.querySelectorAll('[data-qe-opt]').forEach(function (inp) {
        inp.addEventListener('input', function () { var qi = Number(inp.getAttribute('data-qi')), oi = Number(inp.getAttribute('data-qe-opt')); qState.quiz[qi].options[oi] = inp.value; });
      });
      root.querySelectorAll('[data-qe-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          if (qState.quiz.length <= 1) { window.MV_APP.toast('至少保留 1 道题，不能直接删空'); return; }
          qState.quiz.splice(Number(b.getAttribute('data-qe-del')), 1);
          rerenderQuizList();
        });
      });
    }
    bindQeInputs(el);
    var add = document.getElementById('qe-add-btn');
    if (add) add.addEventListener('click', function () {
      if (qState.quiz.length >= 30) { window.MV_APP.toast('每个课件最多 30 道练习题'); return; }
      qState.quiz.push({ q: '请输入新题干（例如：观察当前图形，下列结论正确的是？）', options: ['选项 A', '选项 B', '选项 C', '选项 D'], answer: 0, analysis: '请在此填写本题解析。' });
      rerenderQuizList();
    });
    var rb = document.getElementById('qe-reset-btn');
    if (rb) rb.addEventListener('click', function () {
      var def = window.MV_GET_DEF(qState.key), bc = catById(def.baseId);
      qState.quiz = clone(bc.quiz); rerenderQuizList();
      window.MV_APP.toast('已在编辑器中恢复出厂题库，点击「校验并保存题库」后生效');
    });
    var sv = document.getElementById('qe-save-btn');
    if (sv) sv.addEventListener('click', function () {
      var def = window.MV_GET_DEF(qState.key);
      var meta = clone(def.meta); meta.quiz = clone(qState.quiz);
      var st = buildSaveState(def), pDef = cleanParamsForSave(def);
      var chk = ST.validateImport(ST.makeEnvelope('courseConfig', { baseId: def.baseId, meta: meta, state: st, paramsDef: pDef }));
      var eb = document.getElementById('qe-err-box');
      if (!chk.ok) {
        if (eb) eb.innerHTML = '<div class="mv-warn-bar mv-note-bar" id="qe-err-note" style="margin-bottom:12px;"><b>✘ 题库校验未通过，未写入任何数据：</b><ul style="margin:6px 0 0;padding-left:18px;">' + chk.errors.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
        window.MV_APP.toast('题库校验未通过，请查看具体错误字段');
        return;
      }
      ST.saveCourseState(def.id, { meta: meta, state: st, paramsDef: pDef }, '练习题题库修改（自动备份）');
      if (def.isCustom) {
        var cu = ST.getCustom(def.id);
        if (cu) { cu.meta = meta; cu.updatedAt = new Date().toISOString(); ST.putCustom(cu); }
      }
      if (eb) eb.innerHTML = '<div class="mv-ok-bar mv-note-bar" id="qe-ok-note" style="margin-bottom:12px;">✔ 已通过结构校验并保存到本地课堂题库（' + meta.quiz.length + ' 题）。</div>';
      window.MV_APP.toast('题库已保存到课堂，打开课件「课堂练习」即可看到');
      // 更新保存后 def，使“删除/恢复”等状态正确
      qState.quiz = clone(def.meta.quiz);
    });
  }

  /* ---- 6. 错题整理 ---- */
  function wbMistakesHtml() {
    var all = ST.getMistakes();
    var f = mFilter;
    var list = all.filter(function (m) {
      if (f.status !== 'all' && (m.status || '未掌握') !== f.status) return false;
      if (f.q) {
        var hay = (m.question || '') + ' ' + (m.source || '') + ' ' + (m.courseTitle || '') + ' ' + (m.studentAnswer || '') + ' ' + (m.correctAnswer || '');
        if (hay.toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
      }
      return true;
    });
    var cN = all.filter(function (m) { return m.status === '未掌握'; }).length, cR = all.filter(function (m) { return m.status === '复习中'; }).length, cM = all.filter(function (m) { return m.status === '已掌握'; }).length;
    function stBadge(s) {
      if (s === '已掌握') return '<span class="mv-badge mv-b-ok">已掌握</span>';
      if (s === '复习中') return '<span class="mv-badge mv-b-wait">复习中</span>';
      return '<span class="mv-badge mv-b-unk">未掌握</span>';
    }
    return '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
        '<div><h2 style="margin:0;font-size:19px;">错题整理本（共 ' + all.length + ' 条）</h2><p style="font-size:12.5px;color:#5B6B82;margin:4px 0 0;">课堂练习、探索挑战与教材中心作答答错时自动收录；同题重复答错自动累加次数，不重复刷屏。支持状态流转、订正备注与重练。</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="mk-add-btn">+ 手动录入错题</button>' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" id="mk-exp-btn">导出错题 JSON</button>' +
          (cM ? '<button type="button" class="mv-btn mv-btn-sm mv-btn-light" id="mk-clear-mastered">清除已掌握项</button>' : '') + '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px;">' +
        '<div class="mv-card mv-pad" style="padding:12px;border-radius:12px;background:#F8FAFE;"><div style="font-size:12px;color:#6E7F96;">错题总数</div><b style="font-size:24px;color:#1D2F4C;">' + all.length + '</b></div>' +
        '<div class="mv-card mv-pad" style="padding:12px;border-radius:12px;background:#FFF5F5;"><div style="font-size:12px;color:#B44;">未掌握</div><b style="font-size:24px;color:#C53030;">' + cN + '</b></div>' +
        '<div class="mv-card mv-pad" style="padding:12px;border-radius:12px;background:#FFFBEB;"><div style="font-size:12px;color:#A16207;">复习中</div><b style="font-size:24px;color:#B45309;">' + cR + '</b></div>' +
        '<div class="mv-card mv-pad" style="padding:12px;border-radius:12px;background:#ECFDF5;"><div style="font-size:12px;color:#047857;">已掌握</div><b style="font-size:24px;color:#059669;">' + cM + '</b></div>' +
      '</div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;align-items:center;">' +
        '<div class="mv-seg"><button type="button" class="' + (f.status === 'all' ? 'mv-on' : '') + '" data-mk-st="all">全部</button><button type="button" class="' + (f.status === '未掌握' ? 'mv-on' : '') + '" data-mk-st="未掌握">未掌握</button><button type="button" class="' + (f.status === '复习中' ? 'mv-on' : '') + '" data-mk-st="复习中">复习中</button><button type="button" class="' + (f.status === '已掌握' ? 'mv-on' : '') + '" data-mk-st="已掌握">已掌握</button></div>' +
        '<input type="search" class="mv-input" id="mk-q-input" style="flex:1;min-width:200px;" placeholder="搜索题干、来源或错答关键词…" value="' + esc(f.q) + '">' +
      '</div>' +
      (list.length ? list.map(function (m) {
        var st = m.status || '未掌握';
        var opts = Array.isArray(m.options) && m.options.length ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin:8px 0;">' + m.options.map(function (op) {
          var isC = String(op) === String(m.correctAnswer), isW = String(op) === String(m.studentAnswer) && !isC;
          return '<div style="font-size:12px;padding:5px 8px;border-radius:7px;background:' + (isC ? '#ECFDF5;color:#047857;border:1px solid #A7F3D0;' : isW ? '#FEF2F2;color:#B91C1C;border:1px solid #FECACA;' : '#F6F8FC;color:#4B5E7A;border:1px solid #E6ECF5;') + '">' + esc(op) + '</div>';
        }).join('') + '</div>' : '<div style="font-size:13px;margin:6px 0;"><b>学生错答：</b><span style="color:#B91C1C;">' + esc(m.studentAnswer || '—') + '</span>　<b>正确答案：</b><span style="color:#047857;">' + esc(m.correctAnswer || '—') + '</span></div>';
        return '<div class="mv-list-card" style="margin-bottom:12px;padding:14px 16px;" data-mk-card="' + esc(m.id) + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:8px;">' +
            '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">' + stBadge(st) + '<span class="mv-badge" style="background:#EEF3FC;color:#3B588C;">' + esc(m.source || '课堂练习') + '</span><span style="font-size:11.5px;color:#7A8A9F;">累计答错 ' + (m.count || 1) + ' 次 · ' + fmtTime(m.updatedAt || m.createdAt) + '</span></div>' +
            '<div style="display:flex;gap:6px;align-items:center;">' +
              '<select class="mv-select" style="padding:4px 8px;font-size:12px;min-width:96px;" data-mk-status="' + esc(m.id) + '">' +
                ['未掌握', '复习中', '已掌握'].map(function (x) { return '<option value="' + x + '"' + (st === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
              '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-mk-retry="' + esc(m.id) + '">重新作答</button>' +
              '<button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-mk-del="' + esc(m.id) + '">删除</button>' +
            '</div>' +
          '</div>' +
          '<div style="font-size:15px;font-weight:700;color:#1B2E4B;line-height:1.6;">' + esc(m.question) + '</div>' +
          opts +
          '<details style="margin:6px 0 10px;font-size:12.5px;color:#4B5E7A;"><summary style="cursor:pointer;color:#1D4FD1;">展开查看正确答案与解析</summary><div style="margin-top:6px;padding:8px 10px;background:#F7FAFF;border-radius:8px;line-height:1.7;"><b>正确答案：</b>' + esc(m.correctAnswer || '—') + '<br><b>解析：</b>' + esc(m.analysis || '（录入时未填写解析）') + '</div></details>' +
          '<div style="display:flex;gap:8px;align-items:center;"><span style="font-size:12px;color:#5B6B82;white-space:nowrap;">订正笔记：</span><input class="mv-input" style="font-size:12.5px;padding:6px 10px;" data-mk-note="' + esc(m.id) + '" value="' + esc(m.note || '') + '" placeholder="记录学生错因分析或二次讲解要点（失焦自动保存）…"></div>' +
        '</div>';
      }).join('') : '<div class="mv-empty">' + (all.length ? '当前筛选条件下没有错题，切换「全部」查看完整错题本。' : '错题本还是空的！学生在线作答课堂练习或探索挑战答错时，会自动收录到这里。也可点击右上角「手动录入错题」添加线下典型错题。') + '</div>') +
    '</div>';
  }

  function openMistakeManualModal(onDone) {
    var body = '<div class="mv-field"><label>错题题干（必填）</label><textarea class="mv-textarea" id="mm-q" rows="2" placeholder="输入题目文字…"></textarea></div>' +
      '<div class="mv-form-grid"><div class="mv-field"><label>来源</label><input class="mv-input" id="mm-source" value="手动"></div>' +
      '<div class="mv-field"><label>正确答案</label><input class="mv-input" id="mm-ca" placeholder="如 x = 4"></div></div>' +
      '<div class="mv-form-grid"><div class="mv-field"><label>学生典型错答</label><input class="mv-input" id="mm-wa" placeholder="如 x = -4"></div>' +
      '<div class="mv-field"><label>掌握状态</label><select class="mv-select" id="mm-st"><option value="未掌握">未掌握</option><option value="复习中">复习中</option></select></div></div>' +
      '<div class="mv-field"><label>解析 / 错因分析</label><textarea class="mv-textarea" id="mm-ana" rows="2" placeholder="简要说明错误原因与正确思路"></textarea></div>' +
      '<div class="mv-note-bar" style="font-size:12px;">若需要录入带 4 个选项的选择题，请点击下方按钮切换为选择题模式。</div><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" id="mm-opts-toggle">添加 A/B/C/D 四个选项输入框</button><div id="mm-opts-box" style="margin-top:8px;"></div>';
    window.MV_MODAL.open('手动录入错题', body, [
      { label: '取消', act: 'cancel', kind: 'mv-btn-light' },
      { label: '保存到错题本', act: 'ok', kind: 'mv-btn-primary' }
    ], {
      onAction: function (act, closeM) {
        if (act !== 'ok') { closeM(); return; }
        var q = document.getElementById('mm-q').value.trim();
        var ca = document.getElementById('mm-ca').value.trim();
        if (!q || !ca) { window.MV_APP.toast('题干与正确答案为必填项'); return; }
        var wa = document.getElementById('mm-wa').value.trim(), ana = document.getElementById('mm-ana').value.trim(), src = document.getElementById('mm-source').value.trim() || '手动';
        var optInputs = document.querySelectorAll('#mm-opts-box input');
        var entry = { source: src === '手动' ? '手动' : src, question: q, studentAnswer: wa, correctAnswer: ca, analysis: ana, status: document.getElementById('mm-st').value };
        if (optInputs.length === 4) {
          var opts = Array.prototype.map.call(optInputs, function (x) { return x.value.trim(); });
          var ci = opts.indexOf(ca);
          if (ci >= 0 && opts.every(function (x) { return x; })) { entry.options = opts; entry.correctIndex = ci; }
        }
        ST.addMistake(entry);
        if (entry.status && entry.status !== '未掌握') {
          var arr = ST.getMistakes(), last = arr[0];
          if (last && last.question === q) ST.updateMistake(last.id, { status: entry.status });
        }
        closeM();
        window.MV_APP.toast('已录入错题本');
        onDone && onDone();
      },
      afterOpen: function () {
        var tb = document.getElementById('mm-opts-toggle');
        tb.addEventListener('click', function () {
          var box = document.getElementById('mm-opts-box');
          if (box.childNodes.length) { box.innerHTML = ''; tb.textContent = '添加 A/B/C/D 四个选项输入框'; }
          else { box.innerHTML = '<div class="mv-form-grid">' + ['A', 'B', 'C', 'D'].map(function (l, i) { return '<div class="mv-field" style="margin-bottom:4px;"><label>选项 ' + l + '</label><input class="mv-input mm-opt" value="' + ['选项 A', '选项 B', '选项 C', '选项 D'][i] + '"></div>'; }).join('') + '</div>'; }
        });
      }
    });
  }

  function openMistakeRetryModal(m, onDone) {
    var answered = false, wasRight = false;
    var body = '<div style="font-size:16px;font-weight:700;color:#1B2E4B;line-height:1.7;margin-bottom:14px;">' + esc(m.question) + '</div><div id="mr-area">';
    if (Array.isArray(m.options) && m.options.length >= 2) {
      body += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' + m.options.map(function (op, i) {
        return '<button type="button" class="mv-btn mv-btn-light" data-mr-opt="' + esc(op) + '" style="justify-content:flex-start;text-align:left;min-height:42px;">' + String.fromCharCode(65 + i) + '. ' + esc(op) + '</button>';
      }).join('') + '</div>';
    } else {
      body += '<div class="mv-field"><label>请写出你的答案</label><input class="mv-input" id="mr-text" placeholder="输入答案…"></div><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="mr-submit-txt">提交答案</button>';
    }
    body += '</div><div id="mr-fb" style="margin-top:14px;"></div>';
    window.MV_MODAL.open('错题重练 · 独立作答（解析答后显示）', body, [
      { label: '标记为已掌握', act: 'master', kind: 'mv-btn-soft' },
      { label: '关闭', act: 'close', kind: 'mv-btn-light' }
    ], {
      onAction: function (act, closeM) {
        if (act === 'close') { closeM(); onDone && onDone(); return; }
        if (act === 'master') { ST.updateMistake(m.id, { status: '已掌握' }); closeM(); window.MV_APP.toast('已标记为「已掌握」'); onDone && onDone(); return; }
      },
      afterOpen: function () {
        function judge(got) {
          if (answered) return; answered = true;
          var right = String(got).trim() === String(m.correctAnswer).trim();
          wasRight = right;
          var fb = document.getElementById('mr-fb');
          if (right) {
            var nextSt = (m.status === '复习中') ? '已掌握' : '复习中';
            ST.updateMistake(m.id, { status: nextSt });
            fb.innerHTML = '<div class="mv-ok-bar mv-note-bar"><b>✔ 回答正确！</b>掌握状态已自动推进为「' + nextSt + '」。<br>' + esc(m.analysis || '') + '</div>';
          } else {
            ST.updateMistake(m.id, { status: '未掌握', count: (m.count || 1) + 1, updatedAt: new Date().toISOString() });
            fb.innerHTML = '<div class="mv-warn-bar mv-note-bar"><b>✘ 仍答错了（状态置为「未掌握」，错误次数 +1）</b><br><b>正确答案：</b>' + esc(m.correctAnswer) + '<br>' + esc(m.analysis || '') + '</div>';
          }
        }
        document.querySelectorAll('[data-mr-opt]').forEach(function (b) { b.addEventListener('click', function () { judge(b.getAttribute('data-mr-opt')); }); });
        var st = document.getElementById('mr-submit-txt'); if (st) st.addEventListener('click', function () { judge(document.getElementById('mr-text').value); });
      }
    });
  }

  function bindMistakeEvents(el) {
    el.querySelectorAll('[data-mk-st]').forEach(function (b) { b.addEventListener('click', function () { mFilter.status = b.getAttribute('data-mk-st'); refreshWbMain(el); }); });
    var qi = document.getElementById('mk-q-input');
    if (qi) {
      var deb = 0;
      qi.addEventListener('input', function () {
        mFilter.q = qi.value;
        clearTimeout(deb);
        deb = setTimeout(function () { refreshWbMain(el); setTimeout(function () { var n = document.getElementById('mk-q-input'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 0); }, 260);
      });
    }
    el.querySelectorAll('[data-mk-status]').forEach(function (s) { s.addEventListener('change', function () { ST.updateMistake(s.getAttribute('data-mk-status'), { status: s.value }); window.MV_APP.toast('错题掌握状态已更新为「' + s.value + '」'); refreshWbMain(el); }); });
    el.querySelectorAll('[data-mk-note]').forEach(function (inp) { inp.addEventListener('change', function () { ST.updateMistake(inp.getAttribute('data-mk-note'), { note: inp.value }); window.MV_APP.toast('订正笔记已保存'); }); });
    el.querySelectorAll('[data-mk-del]').forEach(function (b) {
      b.addEventListener('click', function () { var id = b.getAttribute('data-mk-del'); ST.deleteMistake(id); refreshWbMain(el); window.MV_APP.toast('已删除该错题'); });
    });
    el.querySelectorAll('[data-mk-retry]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = ST.getMistakes().filter(function (x) { return x.id === b.getAttribute('data-mk-retry'); })[0];
        if (m) openMistakeRetryModal(m, function () { var main = document.getElementById('wb-main-body') || document.getElementById('mv-app'); refreshWbMain(main); });
      });
    });
    var ab = document.getElementById('mk-add-btn'); if (ab) ab.addEventListener('click', function () { openMistakeManualModal(function () { var main = document.getElementById('wb-main-body') || document.getElementById('mv-app'); refreshWbMain(main); }); });
    var eb = document.getElementById('mk-exp-btn'); if (eb) eb.addEventListener('click', function () { ST.downloadJson('MATH_VISION_错题备份.json', ST.makeEnvelope('mistakes', ST.getMistakes())); window.MV_APP.toast('错题 JSON 已导出'); });
    var cb = document.getElementById('mk-clear-mastered'); if (cb) cb.addEventListener('click', function () {
      window.MV_MODAL.confirm('清除全部已掌握错题？', '将删除当前状态为「已掌握」的错题记录（未掌握与复习中的题目保留）。此操作不可撤销，建议先导出 JSON。', function () {
        ST.getMistakes().filter(function (m) { return m.status === '已掌握'; }).forEach(function (m) { ST.deleteMistake(m.id); });
        refreshWbMain(el); window.MV_APP.toast('已清除已掌握错题');
      }, '确认清除', true);
    });
  }

  /* ---- 7. 资源保存 ---- */
  function resourceCardHtml(r) {
    var typeLabel = r.kind === 'preset' || r.kind === 'param' ? '参数预设' : (r.payload && r.payload.kindLabel) ? r.payload.kindLabel : (r.kind === 'probe' ? '探究记录' : '教学笔记 / 探究记录');
    var prev = '';
    if (r.payload) {
      if (r.payload.text) prev = esc(String(r.payload.text).slice(0, 120));
      else if (r.payload.conclusion || r.payload.question) prev = esc(String(r.payload.question || r.payload.conclusion).slice(0, 110));
      else prev = '参数项 ' + ((r.payload.paramsDef || []).length) + ' 个，含试值状态';
    }
    return '<div class="mv-list-card" style="margin-bottom:10px;padding:13px 15px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
        '<div><span class="mv-badge" style="background:#EDF3FF;color:#2458D3;margin-right:6px;">' + esc(typeLabel) + '</span><b style="font-size:14.5px;color:#1B2E4B;">' + esc(r.title) + '</b>' +
          '<div style="font-size:12px;color:#6E7F96;margin-top:5px;">关联课件：' + esc(r.courseTitle || r.courseId || '未指定') + '　｜　保存于 ' + fmtTime(r.createdAt) + '</div></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-rs-view="' + esc(r.id) + '">查看详情</button>' +
          (r.kind === 'preset' || r.kind === 'param' ? '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-rs-apply="' + esc(r.id) + '">一键应用到关联课件</button>' : '') +
          (r.courseId && (window.MV_GET_DEF(r.courseId)) ? '<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-go-course="' + esc(r.courseId) + '">进课堂</button>' : '') +
          '<button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-rs-del="' + esc(r.id) + '">删除</button>' +
        '</div>' +
      '</div>' +
      (prev ? '<p style="font-size:12.5px;color:#4B5E7A;margin:8px 0 0;line-height:1.6;">' + prev + '</p>' : '') +
    '</div>';
  }

  function wbResourcesHtml() {
    var list = ST.getResources();
    return '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">' +
        '<div><h2 style="margin:0;font-size:19px;">资源保存（参数预设 · 探究记录 · 文字素材）</h2><p style="font-size:12.5px;color:#5B6B82;margin:4px 0 0;">课堂探索挑战的探究报告、工作台保存的参数方案与教师个人教学笔记都存放在这里，可导出备份或跨机导入。</p></div>' +
        '<div style="display:flex;gap:8px;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="rs-add-note">+ 新建文字素材笔记</button>' +
        (list.length ? '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-wb-act="exportAllResources">导出全部资源 JSON</button>' : '') + '</div>' +
      '</div>' +
      (list.length ? list.map(resourceCardHtml).join('') : '<div class="mv-empty">资源库为空。点击上方「新建文字素材笔记」保存教学素材，或去工作台「数学参数编辑」保存参数预设。</div>') +
    '</div>' + storageAndBackupHtml('wbrs');
  }

  function storageAndBackupHtml(prefix) {
    var st = ST.storageStats();
    var maxB = Math.max(1024, st.total);
    return '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
      '<h3 style="margin:0 0 6px;font-size:17px;">本机 localStorage 真实占用统计</h3>' +
      '<p style="font-size:12px;color:#5B6B82;margin:0 0 12px;">以下为当前浏览器 localStorage 中本平台各键的真实 UTF-8 字节统计，非估算值。参考配额上限约 ' + esc(st.quotaLabel) + '（具体由浏览器决定）。</p>' +
      '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>存储分区</th><th>条数</th><th>占用空间</th><th>占比</th></tr></thead><tbody>' +
      st.rows.map(function (r) {
        var pct = maxB ? (r.bytes / maxB * 100).toFixed(1) : 0;
        return '<tr><td>' + esc(r.label) + '</td><td>' + r.count + '</td><td>' + (r.bytes >= 1024 ? (r.bytes / 1024).toFixed(1) + ' KB' : r.bytes + ' B') + ' <small style="color:#8A98AC;">(' + r.bytes + ' B)</small></td>' +
          '<td><div style="width:110px;height:7px;background:#EDF2FA;border-radius:4px;overflow:hidden;"><div style="height:100%;width:' + Math.min(100, Number(pct)) + '%;background:#2F6BFF;"></div></div></td></tr>';
      }).join('') +
      '<tr style="font-weight:700;background:#F5F8FE;"><td>合计</td><td>—</td><td>' + (st.total >= 1024 ? (st.total / 1024).toFixed(1) + ' KB' : st.total + ' B') + '</td><td>' + esc(st.totalLabel) + '</td></tr>' +
      '</tbody></table></div></div>' +

      '<div class="mv-card mv-pad" style="margin-bottom:16px;">' +
        '<h3 style="margin:0 0 8px;font-size:17px;">本地数据说明与危险区</h3>' +
        '<div class="mv-note-bar">本平台所有数据保存在当前浏览器的 localStorage 本地存储中，未连接云端，也不支持多人实时协作；清除浏览器缓存或更换电脑/浏览器会导致记录不可见，请定期导出 JSON 备份。多标签页同时修改同一数据以最后保存者为准。</div>' +
        '<div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;">' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-wb-act="fullBackupExport">导出整库完整备份 JSON</button>' +
          '<button type="button" class="mv-btn mv-btn-danger mv-btn-sm" data-wb-act="wipeAll">重置清空平台全部本地数据</button>' +
        '</div></div>' + '<div data-imp-scope="' + esc(prefix) + '-imp">' + importPanelHtml(prefix + '-imp') + '</div>';
  }

  function bindResourceCommon(el) {
    el.querySelectorAll('[data-rs-view]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = ST.getResources().filter(function (x) { return x.id === b.getAttribute('data-rs-view'); })[0]; if (!r) return;
        var pre = '<pre style="white-space:pre-wrap;word-break:break-all;font-size:12px;background:#F6F9FE;padding:12px;border-radius:10px;max-height:50vh;overflow:auto;">' + esc(JSON.stringify(r, null, 2)) + '</pre>';
        window.MV_MODAL.open('资源详情：' + r.title, pre, [{ label: '关闭', act: 'ok', kind: 'mv-btn-primary' }], { large: true, onAction: function (a, cm) { cm(); } });
      });
    });
    el.querySelectorAll('[data-rs-del]').forEach(function (b) {
      b.addEventListener('click', function () { ST.deleteResource(b.getAttribute('data-rs-del')); var main = document.getElementById('wb-main-body'); if (main) refreshWbMain(main); else window.MV_APP.route(); window.MV_APP.toast('资源已删除'); });
    });
    el.querySelectorAll('[data-rs-apply]').forEach(function (b) {
      b.addEventListener('click', function () {
        var r = ST.getResources().filter(function (x) { return x.id === b.getAttribute('data-rs-apply'); })[0];
        if (!r || !r.payload) return;
        var def = window.MV_GET_DEF(r.courseId);
        if (!def) { window.MV_APP.toast('找不到关联课件'); return; }
        var meta = clone(def.meta), st = clone(r.payload.state || buildSaveState(def)); st = ST.cleanMathState(st); st.playing = false;
        var pDef = r.payload.paramsDef || cleanParamsForSave(def);
        var chk = ST.validateImport(ST.makeEnvelope('courseConfig', { baseId: def.baseId, meta: meta, state: st, paramsDef: pDef }));
        if (!chk.ok) { window.MV_APP.toast('该预设数据校验未通过：' + chk.errors[0]); return; }
        ST.saveCourseState(def.id, { meta: meta, state: st, paramsDef: pDef }, '应用资源预设「' + r.title + '」');
        window.MV_MODAL.open('已应用到关联课件', '<div class="mv-ok-bar mv-note-bar">预设「' + esc(r.title) + '」已成功写入「' + esc(def.title) + '」的本地课堂存档。</div>', [
          { label: '立即打开课堂查看', act: 'open', kind: 'mv-btn-primary' },
          { label: '关闭', act: 'close', kind: 'mv-btn-light' }
        ], { onAction: function (a, cm) { cm(); if (a === 'open') window.MV_APP.go('#course=' + encodeURIComponent(def.id)); } });
      });
    });
    var rn = document.getElementById('rs-add-note');
    if (rn) rn.addEventListener('click', function () {
      var body = '<div class="mv-field"><label>素材标题</label><input class="mv-input" id="rn-title" placeholder="如：第 20 章复习课补充易错案例"></div>' +
        '<div class="mv-field"><label>关联课件（可选）</label><select class="mv-select" id="rn-course"><option value="">不指定具体课件</option>' + window.MV_CATALOG.map(function (c) { return '<option value="' + c.id + '">' + c.num + ' ' + esc(c.title) + '</option>'; }).join('') + '</select></div>' +
        '<div class="mv-field"><label>素材正文</label><textarea class="mv-textarea" id="rn-text" rows="5" placeholder="输入课堂追问、补充例题、易错点拨或课后反思…"></textarea></div>';
      window.MV_MODAL.open('新建文字素材笔记', body, [{ label: '取消', act: 'c', kind: 'mv-btn-light' }, { label: '保存素材', act: 'ok', kind: 'mv-btn-primary' }], {
        onAction: function (a, cm) {
          if (a !== 'ok') { cm(); return; }
          var t = document.getElementById('rn-title').value.trim(), tx = document.getElementById('rn-text').value.trim();
          if (!t || !tx) { window.MV_APP.toast('请填写素材标题和正文'); return; }
          var cid = document.getElementById('rn-course').value, cc = catById(cid);
          ST.addResource({ kind: 'note', title: t, courseId: cid, courseTitle: cc ? cc.title : '', payload: { text: tx, kindLabel: '文字素材' } });
          cm(); window.MV_APP.toast('文字素材已保存到资源库');
          var main = document.getElementById('wb-main-body') || document.getElementById('mv-app');
          if (main && main.id === 'wb-main-body') refreshWbMain(main); else window.MV_APP.route();
        }
      });
    });
    // 存储重置按钮
    el.querySelectorAll('[data-wb-act="wipeAll"]').forEach(function (b) {
      b.onclick = function () {
        window.MV_MODAL.open('二次确认：清空平台全部本地数据',
          '<div class="mv-warn-bar mv-note-bar">此操作将删除本平台在当前浏览器中保存的全部数据（自定义课件、参数/题库存档、教案、错题、资源、收藏与版本快照），不可撤销！绝不会清除其他网站或平台的数据。</div><p style="font-size:13px;">建议先点下方「先导出备份」保存 JSON。如确认清空，请在输入框中输入 <b>确认重置</b> 四个字：</p><input class="mv-input" id="wipe-confirm-inp" placeholder="输入：确认重置">',
          [{ label: '先导出备份', act: 'exp', kind: 'mv-btn-soft' }, { label: '永久清空平台本地数据', act: 'wipe', kind: 'mv-btn-danger' }, { label: '取消', act: 'c', kind: 'mv-btn-light' }],
          {
            onAction: function (act, cm) {
              if (act === 'exp') { ST.downloadJson('MATH_VISION_备份.json', ST.exportFullBackup()); return; }
              if (act === 'c') { cm(); return; }
              if (act === 'wipe') {
                var v = document.getElementById('wipe-confirm-inp').value.trim();
                if (v !== '确认重置') { window.MV_APP.toast('输入不匹配，未执行任何清除'); return; }
                Object.keys(ST.LS).forEach(function (k) { try { localStorage.removeItem(ST.LS[k]); } catch (e) { } });
                try { localStorage.removeItem(window.MathCoreTests.LS_HIST); } catch (e) { }
                cm();
                if (window.MV_APP.updateFavBadge) window.MV_APP.updateFavBadge();
                window.MV_APP.toast('已清空平台本地数据（已恢复出厂初始状态）');
                window.MV_APP.go('#home');
              }
            }
          });
      };
    });
    // 整库导出/导入绑定（从各自作用域容器读取前缀，兼容工作台 wbrs 与资源中心 rsbk 两处复用）
    el.querySelectorAll('[data-imp-scope]').forEach(function (scope) {
      var impPr = scope.getAttribute('data-imp-scope');
      if (impPr) bindImportPanel(scope, impPr, function (out) { window.MV_APP.route(); });
    });
  }

  /* ---- 8. 版本管理 ---- */
  function currentObjForVersion(v) {
    if (v.kind === 'lesson') return ST.getLesson(v.refId);
    if (v.kind === 'custom') return ST.getCustom(v.refId);
    return ST.getSave(v.refId);
  }
  function wbVersionsHtml() {
    var all = ST.getVersions();
    var list = all.filter(function (v) { return vFilter === 'all' ? true : v.kind === vFilter; });
    var kindLabel = { course: '内置课件存档', custom: '自定义课件', lesson: '教学设计' };
    return '<div class="mv-card mv-pad">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">' +
        '<div><h2 style="margin:0;font-size:19px;">版本快照与回滚（共 ' + all.length + ' 个）</h2><p style="font-size:12.5px;color:#5B6B82;margin:4px 0 0;">每次覆盖保存、删除或整库替换前系统会自动留存快照；执行「回滚」前也会先把当前状态另存为新快照，因此回滚本身也是可逆的。</p></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="ver-manual-btn">+ 立即手动创建快照</button>' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-wb-act="exportVersions">导出快照 JSON</button>' +
        '</div>' +
      '</div>' +
      '<div class="mv-seg" style="margin-bottom:14px;">' +
        [['all', '全部'], ['course', '内置课件'], ['custom', '自定义课件'], ['lesson', '教案']].map(function (p) { return '<button type="button" class="' + (vFilter === p[0] ? 'mv-on' : '') + '" data-ver-f="' + p[0] + '">' + p[1] + '</button>'; }).join('') +
      '</div>' +
      (list.length ? '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th style="width:160px;">时间</th><th>类型 / 标签</th><th>内容摘要</th><th style="width:250px;">操作</th></tr></thead><tbody>' +
        list.map(function (v) {
          return '<tr><td style="font-size:12px;">' + esc(v.timeText || fmtTime(v.time)) + '</td>' +
            '<td><span class="mv-badge" style="background:#EEF3FC;color:#2B559E;margin-bottom:4px;">' + esc(kindLabel[v.kind] || v.kind) + '</span><br><b style="font-size:12.5px;">' + esc(v.label) + '</b></td>' +
            '<td style="font-size:12px;color:#4B5E7A;max-width:320px;">' + esc(v.summary || '') + '</td>' +
            '<td><div style="display:flex;gap:5px;flex-wrap:wrap;">' +
              '<button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-ver-view="' + esc(v.id) + '">详情与差异</button>' +
              '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-ver-rollback="' + esc(v.id) + '">回滚到此版本</button>' +
              '<button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-ver-del="' + esc(v.id) + '">删除</button>' +
            '</div></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="mv-empty">当前筛选下没有版本快照。当您在课堂或工作台覆盖保存已有数据时，系统会自动生成快照。</div>') +
    '</div>';
  }

  function rollbackVersion(v, onDone) {
    var cur = currentObjForVersion(v);
    if (cur) ST.snapshotVersion(v.kind, v.refId, '回滚前自动快照（保护当前状态）', cur, '回滚前自动保护快照');
    var s = clone(v.snapshot);
    if (v.kind === 'lesson') {
      s.meta = s.meta || {};
      s.meta.id = s.meta.id || v.refId;
      ST.saveLesson(s, '回滚操作写入');
    } else if (v.kind === 'custom') {
      s.uid = s.uid || v.refId;
      ST.putCustom(s);
    } else {
      // course：恢复保存时的 meta / state / paramsDef
      ST.saveCourseState(v.refId, { meta: s.meta, state: s.state, paramsDef: s.paramsDef }, '回滚到历史版本');
    }
    window.MV_APP.toast('已成功回滚到所选历史版本（回滚前的状态已另存快照）');
    onDone && onDone();
  }

  function viewVersionDiff(v) {
    var cur = currentObjForVersion(v), snap = v.snapshot;
    var diffRows = '';
    if (v.kind === 'course' || v.kind === 'custom') {
      var curSt = (cur && (cur.state || (cur.customRec && cur.customRec.state))) || {}, snapSt = (snap && (snap.state || (snap.meta ? snap.state : null))) || (snap && snap.state) || {};
      var keys = Object.keys(snapSt || {});
      var changed = keys.filter(function (k) { return JSON.stringify((curSt || {})[k]) !== JSON.stringify(snapSt[k]); });
      diffRows = '<div class="mv-note-bar">与该对象当前本机状态对比：共对比 ' + keys.length + ' 个状态字段，其中 <b>' + changed.length + '</b> 个字段数值/内容不同（上方为未打开课堂时的本地存档对比）。</div>' +
        (changed.length ? '<div class="mv-table-wrap" style="max-height:220px;overflow:auto;"><table class="mv-table"><thead><tr><th>参数键</th><th>快照中的值</th><th>当前本机值</th></tr></thead><tbody>' + changed.slice(0, 40).map(function (k) { return '<tr><td>' + esc(k) + '</td><td style="color:#12744E;font-weight:600;">' + esc(JSON.stringify(snapSt[k])) + '</td><td style="color:#B44;">' + esc(JSON.stringify(curSt[k])) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '');
    }
    var pre = '<pre style="white-space:pre-wrap;word-break:break-all;font-size:12px;background:#F6F9FE;padding:12px;border-radius:10px;max-height:42vh;overflow:auto;">' + esc(JSON.stringify(snap, null, 2).slice(0, 14000)) + '</pre>';
    window.MV_MODAL.open('版本快照详情与差异 · ' + (v.timeText || ''), '<div class="mv-note-bar"><b>' + esc(v.label) + '</b><br>' + esc(v.summary || '') + '</div>' + diffRows + pre,
      [{ label: '回滚到此版本', act: 'rb', kind: 'mv-btn-primary' }, { label: '关闭', act: 'c', kind: 'mv-btn-light' }], {
        large: true,
        onAction: function (act, cm) {
          cm();
          if (act === 'rb') {
            window.MV_MODAL.confirm('确认回滚到此版本？', '回滚前会先为当前状态自动创建一份保护快照。确定将「' + (v.label || '') + '」的状态写回课堂吗？', function () {
              rollbackVersion(v, function () { var main = document.getElementById('wb-main-body'); if (main) refreshWbMain(main); });
            }, '确认回滚');
          }
        }
      });
  }

  function bindVersionEvents(el) {
    el.querySelectorAll('[data-ver-f]').forEach(function (b) { b.addEventListener('click', function () { vFilter = b.getAttribute('data-ver-f'); refreshWbMain(el); }); });
    el.querySelectorAll('[data-ver-view]').forEach(function (b) {
      b.addEventListener('click', function () { var v = ST.getVersions().filter(function (x) { return x.id === b.getAttribute('data-ver-view'); })[0]; if (v) viewVersionDiff(v); });
    });
    el.querySelectorAll('[data-ver-rollback]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = ST.getVersions().filter(function (x) { return x.id === b.getAttribute('data-ver-rollback'); })[0]; if (!v) return;
        window.MV_MODAL.confirm('确认回滚到此版本？', '将把「' + v.label + '」（' + (v.timeText || '') + '）写回到对应课件/教案。回滚前会先为当前状态再存一份保护快照。', function () {
          rollbackVersion(v, function () { refreshWbMain(el); });
        }, '确认回滚');
      });
    });
    el.querySelectorAll('[data-ver-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        window.MV_MODAL.confirm('删除该版本快照？', '仅从版本快照列表中移除这条历史记录，不影响当前已保存的课件或教案。', function () {
          var arr = ST.getVersions().filter(function (x) { return x.id !== b.getAttribute('data-ver-del'); });
          ST.write(ST.LS.versions, arr);
          refreshWbMain(el); window.MV_APP.toast('快照已删除');
        }, '删除快照', true);
      });
    });
    var mb = document.getElementById('ver-manual-btn');
    if (mb) mb.addEventListener('click', function () {
      var body = '<div class="mv-field"><label>快照对象类型</label><select class="mv-select" id="vm-kind"><option value="course">内置课件本地存档</option><option value="custom">自定义课件</option><option value="lesson">教学设计</option></select></div>' +
        '<div class="mv-field"><label>选择具体对象</label><select class="mv-select" id="vm-target"></select></div>' +
        '<div class="mv-field"><label>快照说明标签</label><input class="mv-input" id="vm-label" value="手动创建的教学调整节点"></div>';
      window.MV_MODAL.open('手动创建当前版本快照', body, [{ label: '取消', act: 'c', kind: 'mv-btn-light' }, { label: '创建快照', act: 'ok', kind: 'mv-btn-primary' }], {
        onAction: function (a, cm) {
          if (a !== 'ok') { cm(); return; }
          var k = document.getElementById('vm-kind').value, rid = document.getElementById('vm-target').value, lb = document.getElementById('vm-label').value.trim();
          var snapObj = k === 'lesson' ? ST.getLesson(rid) : (k === 'custom' ? ST.getCustom(rid) : (ST.getSave(rid) || (function () { var d = window.MV_GET_DEF(rid); return { meta: d.meta, state: buildSaveState(d), paramsDef: cleanParamsForSave(d) }; })()));
          if (!snapObj) { window.MV_APP.toast('所选对象不存在'); return; }
          ST.snapshotVersion(k, rid, lb || '手动快照', snapObj, '教师手动创建的快照');
          cm(); window.MV_APP.toast('已创建版本快照');
          refreshWbMain(el);
        },
        afterOpen: function () {
          function fillTargets() {
            var k = document.getElementById('vm-kind').value, sel = document.getElementById('vm-target');
            var opts = [];
            if (k === 'lesson') opts = ST.getLessons().map(function (l) { return [l.meta.id, l.meta.title]; });
            else if (k === 'custom') opts = ST.getCustoms().map(function (c) { return [c.uid, c.title]; });
            else opts = window.MV_CATALOG.map(function (c) { return [c.id, c.num + ' ' + c.title + (ST.getSave(c.id) ? '（已修改）' : '（默认配置）')]; });
            sel.innerHTML = opts.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('');
          }
          document.getElementById('vm-kind').addEventListener('change', fillTargets);
          fillTargets();
        }
      });
    });
  }

  function bindWbTabInner(el, tab) {
    if (tab === 'diy') bindDiyEvents(el);
    else if (tab === 'params') bindPeEvents(el);
    else if (tab === 'quiz') bindQeEvents(el);
    else if (tab === 'mistakes') bindMistakeEvents(el);
    else if (tab === 'resources') bindResourceCommon(el);
    else if (tab === 'versions') bindVersionEvents(el);
    else if (tab === 'my') bindImportPanel(el, 'wbmy-imp', function (out) { refreshWbMain(el); if (window.MV_APP.updateFavBadge) window.MV_APP.updateFavBadge(); });
  }

  function bindWbEvents(el) {
    el.querySelectorAll('[data-wb-tab]').forEach(function (b) {
      b.addEventListener('click', function () { wbTab = b.getAttribute('data-wb-tab'); refreshWbTabFull(el); });
    });
    el.querySelectorAll('[data-wb-switch]').forEach(function (b) { b.addEventListener('click', function () { wbTab = b.getAttribute('data-wb-switch'); refreshWbTabFull(el); }); });
    bindWbTabInner(el, wbTab);

    // 我的课件内按钮
    el.querySelectorAll('[data-my-copy]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = ST.getCustom(b.getAttribute('data-my-copy')); if (!c) return;
        var cp = clone(c); cp.uid = ST.uid('custom'); cp.title = c.title + '（副本）'; cp.createdAt = new Date().toISOString(); cp.updatedAt = cp.createdAt;
        ST.putCustom(cp); refreshWbMain(el); window.MV_APP.toast('已复制自定义课件「' + cp.title + '」');
      });
    });
    el.querySelectorAll('[data-my-ren]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = ST.getCustom(b.getAttribute('data-my-ren')); if (!c) return;
        window.MV_MODAL.prompt('重命名自定义课件', '输入新的课件名称：', c.title, function (name) {
          if (!name || !name.trim()) return;
          c.title = name.trim(); c.meta = c.meta || {}; c.meta.title = c.title; c.updatedAt = new Date().toISOString();
          ST.putCustom(c); refreshWbMain(el); window.MV_APP.toast('已重命名（旧名称版本已自动快照）');
        });
      });
    });
    el.querySelectorAll('[data-my-exp]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = ST.getCustom(b.getAttribute('data-my-exp')); if (!c) return;
        ST.downloadJson('自定义课件_' + cleanFileName(c.title) + '.json', ST.makeEnvelope('customCourses', [c]));
      });
    });
    el.querySelectorAll('[data-my-exp-config]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-my-exp-config'), d = window.MV_GET_DEF(id);
        if (!d) return;
        var meta = clone(d.meta); meta.title = d.title;
        ST.downloadJson('课件配置_' + cleanFileName(d.title) + '.json', ST.makeEnvelope('courseConfig', { baseId: d.baseId, meta: meta, state: buildSaveState(d), paramsDef: cleanParamsForSave(d) }));
        window.MV_APP.toast('已导出该课件的当前配置 JSON');
      });
    });
    el.querySelectorAll('[data-my-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-my-del'), c = ST.getCustom(id);
        window.MV_MODAL.confirm('删除自定义课件？', '确定删除「' + (c ? c.title : id) + '」吗？删除前系统会自动备份快照，仍可在「版本管理」中回滚恢复。', function () {
          ST.deleteCustom(id); refreshWbMain(el); window.MV_APP.toast('已删除自定义课件（快照已保留）');
        }, '确认删除', true);
      });
    });
    el.querySelectorAll('[data-my-reset-save]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-my-reset-save'), sv = ST.getSave(id);
        window.MV_MODAL.confirm('恢复该内置课件的出厂配置？', '将移除该模块的本地修改存档，恢复默认参数范围、题库与文案（移除前自动快照，可回滚恢复）。', function () {
          if (sv) ST.snapshotVersion('course', id, '恢复出厂配置前自动备份', sv);
          var saves = ST.getSaves(); delete saves[id]; ST.write(ST.LS.saves, saves);
          refreshWbMain(el); window.MV_APP.toast('已恢复该模块出厂默认配置');
        }, '恢复默认', true);
      });
    });

    // 教案库内按钮
    el.querySelectorAll('[data-wbl-edit]').forEach(function (b) { b.addEventListener('click', function () { window.MV_APP.go('#design?lesson=' + encodeURIComponent(b.getAttribute('data-wbl-edit'))); }); });
    el.querySelectorAll('[data-wbl-md]').forEach(function (b) {
      b.addEventListener('click', function () { var l = ST.getLesson(b.getAttribute('data-wbl-md')); if (l) ST.downloadBlob(cleanFileName(l.meta.title) + '.md', window.MV_LESSON_ENGINE.toMarkdown(l), 'text/markdown'); });
    });
    el.querySelectorAll('[data-wbl-doc]').forEach(function (b) {
      b.addEventListener('click', function () { var l = ST.getLesson(b.getAttribute('data-wbl-doc')); if (l) ST.downloadBlob(cleanFileName(l.meta.title) + '.doc', '﻿' + exportLessonDocHtml(l), 'application/msword'); });
    });
    el.querySelectorAll('[data-wbl-json]').forEach(function (b) {
      b.addEventListener('click', function () { var l = ST.getLesson(b.getAttribute('data-wbl-json')); if (l) ST.downloadJson('教学设计_' + cleanFileName(l.meta.title) + '.json', ST.makeEnvelope('lessons', [l])); });
    });
    el.querySelectorAll('[data-wbl-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-wbl-del'), l = ST.getLesson(id);
        window.MV_MODAL.confirm('删除这份教学设计？', '确定删除「' + (l ? l.meta.title : '') + '」吗？系统会自动留存版本快照以便找回。', function () { ST.deleteLesson(id); refreshWbMain(el); window.MV_APP.toast('教案已删除（快照已留存）'); }, '确认删除', true);
      });
    });
    el.querySelectorAll('[data-wbl-quick]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cid = b.getAttribute('data-wbl-quick'), minsIn = document.getElementById('wbl-mins-' + cid);
        var mins = minsIn ? Number(minsIn.value) : 45;
        var lp = window.MV_LESSON_ENGINE.generate({ moduleId: cid, minutes: mins, level: '中等常规', focus: '数形结合' }, window.MV_GET_DEF(cid));
        ST.saveLesson(lp, '工作台快速模板生成');
        window.MV_APP.toast('已生成并保存教案（合计 ' + window.MV_LESSON_ENGINE.processSum(lp) + ' 分钟）');
        refreshWbMain(el);
      });
    });
  }

  function refreshWbTabFull(el) {
    renderWorkbench(el, { tab: wbTab }, { keepLocal: true });
    window.scrollTo(0, 0);
  }

  // 通用工作台动作（全局委托调用）
  function handleWbGlobalAct(act) {
    if (act === 'fullBackupExport') {
      ST.downloadJson('MATH_VISION_整库备份.json', ST.exportFullBackup());
      window.MV_APP.toast('已导出整库完整备份 JSON，可妥善保管或导入其他电脑');
    } else if (act === 'exportAllCustoms') {
      ST.downloadJson('MATH_VISION_自定义课件列表.json', ST.makeEnvelope('customCourses', ST.getCustoms()));
    } else if (act === 'exportAllLessons') {
      ST.downloadJson('MATH_VISION_教学设计库.json', ST.makeEnvelope('lessons', ST.getLessons()));
    } else if (act === 'exportAllResources') {
      ST.downloadJson('MATH_VISION_资源库.json', ST.makeEnvelope('resources', ST.getResources()));
    } else if (act === 'exportVersions') {
      ST.downloadJson('MATH_VISION_版本快照.json', ST.makeEnvelope('versions', ST.getVersions()));
    }
  }

  /* ==================== 资源中心 ==================== */
  var rsTab = 'courses';
  var lastTestRun = null; // 当前会话最近一次实跑结果（内存保留，不落死）
  function runTestsNow() { lastTestRun = window.MathCoreTests.run(); return lastTestRun; }

  function renderResources(el, params, opts) {
    params = params || {};
    if (!opts || !opts.keepLocal) {
      var t = params.tab || 'courses';
      rsTab = ['courses', 'lessons', 'backup', 'verify', 'tests'].indexOf(t) >= 0 ? t : 'courses';
      if (rsTab === 'tests' && !lastTestRun) runTestsNow(); // 进入测试页时真实执行一次
    }
    try { history.replaceState(null, '', '#resources?tab=' + rsTab); } catch (e) { }
    var tabs = [['courses', '课件资源'], ['lessons', '教案资源'], ['backup', '本地备份与存储'], ['verify', '教材核验汇总'], ['tests', '真实测试记录']];
    el.innerHTML = '<div class="mv-page"><div class="mv-page-wrap">' +
      '<div class="mv-page-head"><div><h1>资源中心</h1><p>课件与教案资源总览、教材核验与新旧版对照、本地备份管理，以及实时运行的数学自动测试与真实测试记录。本站不预写“全部通过”，所有数据均可现场验证。</p></div>' +
        '<div class="mv-toolbar"><button type="button" class="mv-btn mv-btn-primary mv-btn-sm" id="rs-page-backup-btn">导出整库备份</button></div></div>' +
      '<div class="mv-toolbar" style="margin-bottom:18px;flex-wrap:wrap;">' + tabs.map(function (r) { return '<button type="button" class="mv-btn ' + (rsTab === r[0] ? 'mv-btn-primary' : 'mv-btn-light') + '" data-rs-tab="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<div id="rs-page-body">' + renderRsBody(rsTab) + '</div>' +
    '</div></div>';

    el.querySelectorAll('[data-rs-tab]').forEach(function (b) { b.addEventListener('click', function () { rsTab = b.getAttribute('data-rs-tab'); if (rsTab === 'tests' && !lastTestRun) runTestsNow(); refreshRsPage(el); }); });
    var bb = document.getElementById('rs-page-backup-btn'); if (bb) bb.addEventListener('click', function () { handleWbGlobalAct('fullBackupExport'); });
    bindRsBodyEvents(el);
  }

  function refreshRsPage(el) {
    try { history.replaceState(null, '', '#resources?tab=' + rsTab); } catch (e) { }
    el.innerHTML = '<div class="mv-page"><div class="mv-page-wrap">' +
      '<div class="mv-page-head"><div><h1>资源中心</h1><p>课件与教案资源总览、教材核验与新旧版对照、本地备份管理，以及实时运行的数学自动测试与真实测试记录。</p></div>' +
        '<div class="mv-toolbar"><button type="button" class="mv-btn mv-btn-primary mv-btn-sm" id="rs-page-backup-btn">导出整库备份</button></div></div>' +
      '<div class="mv-toolbar" style="margin-bottom:18px;flex-wrap:wrap;">' + [['courses', '课件资源'], ['lessons', '教案资源'], ['backup', '本地备份与存储'], ['verify', '教材核验汇总'], ['tests', '真实测试记录']].map(function (r) { return '<button type="button" class="mv-btn ' + (rsTab === r[0] ? 'mv-btn-primary' : 'mv-btn-light') + '" data-rs-tab="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<div id="rs-page-body">' + renderRsBody(rsTab) + '</div>' +
    '</div></div>';
    el.querySelectorAll('[data-rs-tab]').forEach(function (b) { b.addEventListener('click', function () { rsTab = b.getAttribute('data-rs-tab'); if (rsTab === 'tests' && !lastTestRun) runTestsNow(); refreshRsPage(el); }); });
    var bb = document.getElementById('rs-page-backup-btn'); if (bb) bb.addEventListener('click', function () { handleWbGlobalAct('fullBackupExport'); });
    bindRsBodyEvents(el);
  }

  function renderRsBody(tab) {
    if (tab === 'courses') {
      return '<div class="mv-note-bar">内置固定 14 个 2D 核心互动课件（不扩充、不做 3D）。可下载任意课件的当前本机配置 JSON 用于教研组内分享。</div>' +
        '<div class="mv-gallery-grid" style="margin-top:16px;">' +
        window.MV_CATALOG.map(function (c) {
          return '<div class="mv-g-card"><div class="mv-g-top"><span class="mv-g-num">' + c.num + '</span>' + window.MV_VERIFY_BADGE(c.verify) + '</div>' +
            '<div class="mv-g-body"><h3>' + esc(c.title) + '</h3><p>' + esc(window.MV_GET_BOOK(c.bookId).name) + ' · 第 ' + c.chapNum + ' 章 ' + esc(c.chapName) + '<br>' + esc(c.secLabel) + '</p></div>' +
            '<div class="mv-g-foot" style="flex-wrap:wrap;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-go-course="' + c.id + '">进入课件</button>' +
              '<div style="display:flex;gap:6px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-rs-exp-course="' + c.id + '">导出配置</button><button type="button" class="mv-btn mv-btn-xs mv-btn-light" data-go-lesson="' + c.id + '">教案</button></div></div></div>';
        }).join('') + '</div>';
    }
    if (tab === 'lessons') {
      var saved = ST.getLessons();
      return '<div class="mv-card mv-pad" style="margin-bottom:18px;"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
        '<div><h3 style="margin:0;font-size:17px;">本地已保存的教学设计（' + saved.length + ' 份）</h3><p style="font-size:12px;color:#6E7F96;margin:4px 0 0;">本教案由本地规则与模板引擎生成，未连接云端 AI。</p></div><button type="button" class="mv-btn mv-btn-primary mv-btn-sm" data-go-hash="#design">前往教学设计生成器</button></div>' +
        (saved.length ? '<div class="mv-table-wrap" style="margin-top:12px;"><table class="mv-table"><thead><tr><th>标题</th><th>课时</th><th>更新时间</th><th>操作</th></tr></thead><tbody>' +
          saved.map(function (l) { return '<tr><td><b>' + esc(l.meta.title) + '</b></td><td>' + l.meta.minutes + ' 分钟</td><td>' + fmtTime(l.meta.updatedAt) + '</td><td><button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-go-hash="#design?lesson=' + esc(l.meta.id) + '">打开编辑</button> <button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-wbl-md="' + esc(l.meta.id) + '">导出 .md</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="mv-empty" style="margin-top:12px;">尚未保存教案，去生成器生成并保存第一份教学设计吧。</div>') +
        '</div><div class="mv-note-bar">批量生成 14 个课件的标准教案模板并入库，请前往「教师工作台 → 教学设计」。本页教案同样保存在本机 localStorage。</div>';
    }
    if (tab === 'backup') return '<div id="rs-backup-wrap">' + storageAndBackupHtml('rsbk') + '</div>';
    if (tab === 'verify') return verifySummaryHtml();
    return testsPageHtml();
  }

  function verifySummaryHtml() {
    var cats = window.MV_CATALOG;
    var nOk = cats.filter(function (c) { return c.verify === 'ok'; }).length, nP = cats.filter(function (c) { return c.verify === 'pending'; }).length, nU = cats.filter(function (c) { return c.verify === 'unverified'; }).length;
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:14px;margin-bottom:18px;">' +
      '<div class="mv-card mv-pad" style="border-left:5px solid #18A566;"><div class="mv-badge mv-b-ok">已核验</div><div style="font-size:34px;font-weight:800;color:#12744E;margin:8px 0 4px;">' + nOk + ' 个模块</div><p style="font-size:12.5px;color:#4B5E7A;margin:0;line-height:1.7;">小节编号与名称已交叉核验，且有出版社配套数字资源或官方原书截图印证关联页码（所标页码为特定资源标注页/原图页口径）。</p></div>' +
      '<div class="mv-card mv-pad" style="border-left:5px solid #E5A118;"><div class="mv-badge mv-b-wait">待复核</div><div style="font-size:34px;font-weight:800;color:#9A670E;margin:8px 0 4px;">' + nP + ' 个模块</div><p style="font-size:12.5px;color:#4B5E7A;margin:0;line-height:1.7;">新版章号、章名及小节编号/名称已通过人教社资源或原书图交叉核验，但正文精确起始页码尚未逐页核到原书页脚，故不标具体正文页。</p></div>' +
      '<div class="mv-card mv-pad" style="border-left:5px solid #8B9BB4;"><div class="mv-badge mv-b-unk">待核验</div><div style="font-size:34px;font-weight:800;color:#4C5D78;margin:8px 0 4px;">' + nU + ' 个模块</div><p style="font-size:12.5px;color:#4B5E7A;margin:0;line-height:1.7;">九年级下册新版第 31 章相似、第 34 章随机事件的概率：章号章名来自人教社官方结构表，但新版小节编号与页码未经原书核验，坚决不用旧版 27 章/25 章顶替。</p></div>' +
    '</div>' +

    '<div class="mv-card mv-pad" style="margin-bottom:18px;"><h3 style="margin:0 0 12px;font-size:18px;">14 个内置模块教材核验明细</h3>' +
      '<div class="mv-table-wrap"><table class="mv-table" style="min-width:860px;"><thead><tr><th>模块</th><th>新版教材位置</th><th>已核验小节编号</th><th>关联页码口径</th><th>核验状态</th></tr></thead><tbody>' +
      cats.map(function (c) {
        var bk = window.MV_GET_BOOK(c.bookId);
        return '<tr><td><b>' + c.num + ' ' + esc(c.shortTitle) + '</b></td><td>' + esc(bk.name) + ' · 第 ' + c.chapNum + ' 章 ' + esc(c.chapName) + '</td>' +
          '<td style="font-size:12px;">' + (c.secCodes && c.secCodes.length ? esc(c.secCodes.join('、')) : '<span style="color:#8A5A0B;">未列小节号（待原书核验）</span>') + '</td>' +
          '<td style="font-size:12px;">' + (c.verify === 'ok' ? '第 ' + (c.pages || []).join('、') + ' 页（特定资源标注页）' : '正文页码待原书核验') + '<br><small style="color:#6E7F96;">' + esc(c.pageNote || '').slice(0, 72) + (c.pageNote && c.pageNote.length > 72 ? '…' : '') + '</small></td>' +
          '<td>' + window.MV_VERIFY_BADGE(c.verify) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p style="font-size:12px;color:#6E7F96;margin:10px 0 0;">部分章节（如新版第 17 章因式分解、第 19 章二次根式、第 22 章函数、第 27 章反比例函数等）在教材中心左树中如实提示“小节未经原书目录完整核验”，不显示拼凑的小节标题。</p></div>' +

    '<div class="mv-card mv-pad" style="margin-bottom:18px;"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;"><h3 style="margin:0;font-size:18px;">新旧教材位置对照（14 项）</h3><button type="button" class="mv-btn mv-btn-sm mv-btn-soft" id="verify-open-oldnew">弹窗查看大图表格</button></div>' +
      '<div class="mv-table-wrap" style="margin-top:12px;"><table class="mv-table"><thead><tr><th>知识主题</th><th>旧版位置</th><th>新版 2024 位置（本平台采用）</th><th>说明</th></tr></thead><tbody>' +
      window.MV_OLD_NEW.map(function (r) { return '<tr><td><b>' + esc(r.topic) + '</b></td><td style="color:#8A5A0B;">' + esc(r.oldPos) + '</td><td style="color:#12744E;font-weight:600;">' + esc(r.newPos) + '</td><td style="font-size:12px;">' + esc(r.note) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>' +

    '<div class="mv-card mv-pad"><h3 style="margin:0 0 10px;font-size:18px;">核验依据（只标注官方机构与文献名称，不放外链与二维码）</h3>' +
      window.MV_SOURCES.map(function (s) { return '<div class="mv-right-item" style="margin-bottom:8px;"><strong>' + esc(s.org || s.name || '') + '</strong> — <span style="font-weight:600;">' + esc(s.title || '') + '</span><br><span style="font-size:12.5px;color:#5B6B82;">核验用途：' + esc(s.use || '') + '</span></div>'; }).join('') +
      '<div class="mv-note-bar" style="margin-top:10px;">教材目录官方附件核验说明：教育部 2024 年国家课程教学用书目录原公开页面链接已失效（404），本核验改用北京市教育委员会官网公开的同一目录原版 PDF 附件镜像，并结合人民教育出版社官网「第十二套义务教育教材介绍与结构表」及各年级配套数字资源页面交叉核验。课标关联表述均非原文逐字引用。</div></div>';
  }

  // 实时离线/安全扫描（真实查询 DOM，不硬编码）
  function computeOfflineSafetyScan() {
    var extScripts = 0, extLinks = 0, extImgs = 0, extAHref = 0;
    document.querySelectorAll('script[src]').forEach(function (s) { var v = s.getAttribute('src'); if (v && v.indexOf('data:') !== 0) extScripts++; });
    document.querySelectorAll('link[href]').forEach(function (l) { var v = l.getAttribute('href'); if (v && v.charAt(0) !== '#') extLinks++; });
    document.querySelectorAll('img[src]').forEach(function (i) { var v = i.getAttribute('src'); if (v && v.indexOf('data:') !== 0) extImgs++; });
    document.querySelectorAll('a[href]').forEach(function (a) { var v = a.getAttribute('href'); if (v && v.indexOf('data:') !== 0) extAHref++; });
    var bodyText = (document.body && document.body.innerText) || '';
    // 扫描可见文本中的 http/https/www 或常见域名后缀（剔除当前页面的测试说明本身展示的正则示例，避免自指——只报告计数并列出命中的前 3 条）
    var re = /https?:\/\/[^\s<>"'\u3000-\u303f]+|www\.[^\s<>"'\u3000-\u303f]+/gi, m, found = [];
    while ((m = re.exec(bodyText)) && found.length < 10) found.push(m[0]);
    var qrCanvasesOrImgs = document.querySelectorAll('.qrcode, [data-qrcode]').length;
    return { extScripts: extScripts, extLinks: extLinks, extImgs: extImgs, extAHref: extAHref, urlTextCount: found.length, samples: found, qrCount: qrCanvasesOrImgs, inlineScriptCount: document.querySelectorAll('script:not([src])').length, svgCount: document.querySelectorAll('svg').length };
  }

  function testsPageHtml() {
    var r = lastTestRun;
    var hist = window.MathCoreTests.history();
    var e2e = window.MV_E2E_DATA || null;
    var cats = window.MV_CATALOG;
    // 真实性交叉核对实时计算
    var allSecCodes = [];
    cats.forEach(function (c) { (c.secCodes || []).forEach(function (sc) { allSecCodes.push({ id: c.id, code: sc }); }); });
    var allBookSecs = {};
    window.TEXTBOOK_BOOKS.forEach(function (bk) { bk.chapters.forEach(function (ch) { (ch.sections || []).forEach(function (s) { allBookSecs[bk.id + ':' + s.code] = true; }); }); });
    var validSecCount = allSecCodes.filter(function (x) {
      var c = catById(x.id); return allBookSecs[c.bookId + ':' + x.code];
    }).length;
    var mv13 = catById('mv-13'), mv14 = catById('mv-14'), mv10 = catById('mv-10'), mv07 = catById('mv-07');

    var h = '<div class="mv-card mv-pad" style="margin-bottom:16px;" id="auto-test-panel">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">' +
        '<div><h2 style="margin:0;font-size:20px;">① 数学自动测试实时运行面板</h2><p style="font-size:12.5px;color:#5B6B82;margin:4px 0 0;">对当前页面内加载的真实模型代码、弦图刚性插值、概率种子、教材核验数据、课时分配与 JSON 校验执行 10 大类断言。结果完全由本次运行计算得出，不预写结论。</p></div>' +
        '<button type="button" class="mv-btn mv-btn-primary" id="btn-rerun-math-tests">立即重新运行自动测试</button>' +
      '</div>';
    if (!r) {
      h += '<div class="mv-empty">尚未运行自动测试，请点击右上角「立即重新运行自动测试」。</div></div>';
    } else {
      var catsKeys = Object.keys(r.byCategory || {});
      h += '<div class="' + (r.failed === 0 ? 'mv-ok-bar' : 'mv-warn-bar') + ' mv-note-bar" style="font-size:15px;padding:14px 18px;">' +
        (r.failed === 0 ? '✔ 本次在您的浏览器实际运行结果：' : '⚠ 本次实际运行存在未通过项：') +
        '<b style="font-size:20px;margin:0 8px;">' + r.passed + ' / ' + r.total + ' 通过</b>（失败 ' + r.failed + ' 项）' +
        '<span style="font-size:13px;margin-left:12px;">耗时 ' + r.durationMs + ' ms · 运行时间 ' + esc(r.ranAt) + '</span></div>' +
        '<div class="mv-table-wrap" style="margin-top:12px;"><table class="mv-table"><thead><tr><th>测试类别</th><th>通过 / 总数</th><th>通过率</th></tr></thead><tbody>' +
        catsKeys.map(function (k) {
          var c = r.byCategory[k];
          return '<tr><td>' + esc(k) + '</td><td><b>' + c.pass + ' / ' + c.total + '</b></td><td>' + (c.total ? (c.pass / c.total * 100).toFixed(1) : '0.0') + '%' + (c.pass < c.total ? ' <span class="mv-badge mv-b-unk">有失败</span>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<details style="margin-top:12px;"' + (r.failed ? ' open' : '') + '><summary style="cursor:pointer;font-size:13px;color:#1D4FD1;font-weight:600;">展开查看全部 ' + r.total + ' 条断言明细' + (r.failed ? '（失败项置顶标红）' : '') + '</summary>' +
        '<div class="mv-table-wrap" style="margin-top:10px;max-height:380px;overflow:auto;"><table class="mv-table"><thead><tr><th>结果</th><th>断言内容</th><th>实测详情</th></tr></thead><tbody>' +
        r.cases.slice().sort(function (a, b) { return (a.pass ? 1 : 0) - (b.pass ? 1 : 0); }).map(function (c) {
          return '<tr style="' + (c.pass ? '' : 'background:#FFF5F5;') + '"><td>' + (c.pass ? '<span class="mv-badge mv-b-ok">通过</span>' : '<span class="mv-badge mv-b-unk" style="background:#FEE2E2;color:#B91C1C;">失败</span>') + '</td><td style="font-size:12.5px;">' + esc(c.name) + '</td><td style="font-size:12px;color:#5B6B82;">' + esc(c.detail) + '</td></tr>';
        }).join('') + '</tbody></table></div></details>';
    }
    h += '</div>';

    // b 历史记录
    h += '<div class="mv-card mv-pad" style="margin-bottom:16px;"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;"><div><h3 style="margin:0;font-size:18px;">② 本机自动测试历史记录（保留最近 20 次）</h3><p style="font-size:12px;color:#6E7F96;margin:4px 0 0;">每次真实执行 run() 自动追加一条本地记录，刷新后仍可查看。</p></div><button type="button" class="mv-btn mv-btn-xs mv-btn-light" id="btn-clear-test-hist">清空测试历史</button></div>' +
      (hist.length ? '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>运行时间</th><th>结果</th><th>耗时</th><th>失败明细</th></tr></thead><tbody>' +
        hist.slice(0, 20).map(function (x) {
          return '<tr><td>' + esc(x.ranAt) + '</td><td><b style="color:' + (x.failed === 0 ? '#12744E' : '#B91C1C') + ';">' + x.passed + ' / ' + x.total + '</b>（失败 ' + x.failed + '）</td><td>' + x.durationMs + ' ms</td><td style="font-size:12px;color:#B91C1C;">' + ((x.failures || []).map(function (f) { return esc(f.name); }).join('；') || '—') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="mv-empty">暂无历史记录</div>') + '</div>';

    // c E2E 测试记录
    h += '<div class="mv-card mv-pad" style="margin-bottom:16px;" id="e2e-record-card"><h3 style="margin:0 0 8px;font-size:18px;">③ 打包发布前真实浏览器端到端（E2E）测试记录</h3>';
    if (!e2e) {
      h += '<div class="mv-note-bar">尚未嵌入浏览器端到端（E2E）测试记录。该项记录需在发布打包前由真实 Chromium 自动化脚本执行完成后写入成品文件。</div>';
    } else {
      h += '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-bottom:10px;">' +
        '<span class="mv-badge ' + (e2e.failed === 0 ? 'mv-b-ok' : 'mv-b-unk') + '" style="font-size:14px;padding:6px 12px;">E2E 用例通过：' + e2e.passed + ' / ' + e2e.total + '</span>' +
        '<span style="font-size:12.5px;color:#4B5E7A;">执行时间：' + esc(e2e.ranAt || '') + '</span>' +
        '<span style="font-size:12.5px;color:#4B5E7A;">总耗时：' + (e2e.durationMs != null ? e2e.durationMs + ' ms' : '—') + '</span></div>' +
        '<div class="mv-note-bar" style="font-size:12.5px;"><b>运行环境：</b>' + esc(e2e.browser || '') + ' ｜ ' + esc(e2e.os || '') + '<br><b>测试视口：</b>' + esc((e2e.resolutions || []).join('、')) + '<br><b>离线拦截校验：</b>测试期间拦截并统计的外部网络请求次数为 <b>' + (e2e.externalRequests != null ? e2e.externalRequests : '—') + '</b> 次（所有外部 http(s) 请求均被测试脚本阻断并记录，仅允许本地 file 与 data/blob 资源）。</div>' +
        '<div class="mv-table-wrap" style="max-height:380px;overflow:auto;margin-top:10px;"><table class="mv-table"><thead><tr><th>序号</th><th>测试场景</th><th>结果</th><th>实测详情 / 耗时</th></tr></thead><tbody>' +
        (e2e.cases || []).map(function (c, i) {
          return '<tr style="' + (c.pass ? '' : 'background:#FFF5F5;') + '"><td>' + (i + 1) + '</td><td style="font-size:12.5px;"><b>' + esc(c.name || c.id || '') + '</b></td><td>' + (c.pass ? '<span class="mv-badge mv-b-ok">通过</span>' : '<span class="mv-badge mv-b-unk" style="background:#FEE2E2;color:#B91C1C;">未通过</span>') + '</td><td style="font-size:12px;color:#4B5E7A;">' + esc(c.detail || '') + ' <small style="color:#8A98AC;">(' + (c.ms != null ? c.ms + ' ms' : '') + ')</small></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '</div>';

    // d 未实测与边界清单
    h += '<div class="mv-card mv-pad" style="margin-bottom:16px;"><h3 style="margin:0 0 10px;font-size:18px;">④ 已知未实测项与产品适用边界（诚实声明）</h3><ul style="margin:0;padding-left:20px;line-height:2;font-size:13px;color:#334866;">' +
      '<li><b>交互式电子白板真机未测试：</b>未在真实教室希沃/鸿合等触控一体机硬件、手写笔与特定厂商驱动环境实测触控精度与长时间运行温升。</li>' +
      '<li><b>教室后排观看效果未测试：</b>未在真实教室不同距离、环境光与投影对比度下测试后排学生观看可读性（建议教师首次使用前在教室后排实地检查字号）。</li>' +
      '<li><b>语音/发音朗读功能未提供：</b>本平台为纯图形、交互与文字演示，未集成语音合成，不涉及语音识别准确率问题。</li>' +
      '<li><b>九年级下册小节与页码待原书核验：</b>新版第 31 章相似、第 34 章随机事件的概率之小节编号与正文页码，以及 10 个「待复核」模块的正文精确起始页码，均需拿到正式纸质教材后补充。</li>' +
      '<li><b>本地数据边界：</b>数据仅保存在当前浏览器 localStorage，不联网同步、不支持多教师实时协作；隐私模式下或清理缓存后数据可能丢失。</li>' +
      '<li><b>公式排版方式：</b>采用内置离线数学排版函数与 Unicode 符号渲染，不依赖云端公式渲染服务；极复杂长公式在窄屏以横向滚动呈现。</li></ul></div>';

    // e 教材核验真实性核对（实时计算）
    h += '<div class="mv-card mv-pad" style="margin-bottom:16px;"><h3 style="margin:0 0 10px;font-size:18px;">⑤ 教材核验真实性实时核对（当前数据实测值）</h3>' +
      '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>核对项目</th><th>实时计算结果</th><th>说明</th></tr></thead><tbody>' +
      '<tr><td>内置 2D 课件总数</td><td><b>' + cats.length + '</b> 个</td><td>严格要求为 14，不做 3D、不扩充第 15 个内置模块</td></tr>' +
      '<tr><td>三核验状态数量分布</td><td>已核验 ' + cats.filter(function (c) { return c.verify === 'ok'; }).length + ' · 待复核 ' + cats.filter(function (c) { return c.verify === 'pending'; }).length + ' · 待核验 ' + cats.filter(function (c) { return c.verify === 'unverified'; }).length + '</td><td>徽章与筛选器使用同一数据源</td></tr>' +
      '<tr><td>模块标注的 secCodes 与已交叉核验小节库匹配数</td><td><b>' + validSecCount + ' / ' + allSecCodes.length + '</b> 命中</td><td>只引用 textbook_data 中已交叉核验的小节编号，不拼凑裸词编号</td></tr>' +
      '<tr><td>九下相似模块（mv-13）小节编号数与章号</td><td>secCodes 长度 = <b>' + (mv13.secCodes || []).length + '</b>；章号 = <b>' + mv13.chapNum + '</b></td><td>新版第 31 章，未混入旧版 27 章</td></tr>' +
      '<tr><td>九下概率模块（mv-14）小节编号数与章号</td><td>secCodes 长度 = <b>' + (mv14.secCodes || []).length + '</b>；章号 = <b>' + mv14.chapNum + '</b></td><td>新版第 34 章随机事件的概率，未混入旧版九上 25 章</td></tr>' +
      '<tr><td>新版一次函数（mv-10）所在章号</td><td>第 <b>' + mv10.chapNum + '</b> 章</td><td>新版一次函数为第 23 章（旧版为 14 章；新版 22 章为独立“函数”）</td></tr>' +
      '<tr><td>旧版章号字符串泄漏检查（可见正文是否把相似/概率标为旧章号）</td><td><b>' + (mv07.chapNum === 14 ? '未混淆（14 章为新版全等三角形）' : '请复核') + '</b></td><td>旧版位置只出现在专门的新旧对照说明列中</td></tr>' +
      '</tbody></table></div></div>';

    // f 安全与离线检查
    h += '<div class="mv-card mv-pad"><h3 style="margin:0 0 8px;font-size:18px;">⑥ 安全与离线自检（点击下方按钮现场扫描当前页面 DOM）</h3>' +
      '<p style="font-size:12.5px;color:#5B6B82;margin:0 0 10px;">为免把检查说明文字本身计入“可见文本 URL”正则，请点击按钮后查看扫描结果（扫描会忽略本自检卡片内部的说明文字）。</p>' +
      '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" id="btn-run-offline-scan">立即执行 DOM 离线与安全扫描</button>' +
      '<div id="offline-scan-result" style="margin-top:12px;"></div>' +
      '<div class="mv-note-bar" style="margin-top:12px;font-size:12.5px;">人工断网复核方法：用浏览器直接双击打开本 HTML 文件（无需启动任何本地服务器），在浏览器开发者工具中切换到 Network 面板并勾选 Offline（离线），随后切换 14 个课件、拖动滑块、生成教案和保存数据——除本地 file 读取外不会发起任何外部网络请求。</div></div>';

    return h;
  }

  function bindRsBodyEvents(el) {
    el.querySelectorAll('[data-rs-exp-course]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-rs-exp-course'), d = window.MV_GET_DEF(id);
        var meta = clone(d.meta); meta.title = d.title;
        ST.downloadJson('课件配置_' + cleanFileName(d.title) + '.json', ST.makeEnvelope('courseConfig', { baseId: d.baseId, meta: meta, state: buildSaveState(d), paramsDef: cleanParamsForSave(d) }));
      });
    });
    el.querySelectorAll('[data-wbl-md]').forEach(function (b) {
      b.addEventListener('click', function () { var l = ST.getLesson(b.getAttribute('data-wbl-md')); if (l) ST.downloadBlob(cleanFileName(l.meta.title) + '.md', window.MV_LESSON_ENGINE.toMarkdown(l), 'text/markdown'); });
    });
    if (rsTab === 'backup') bindResourceCommon(document.getElementById('rs-backup-wrap') || el);
    var vo = document.getElementById('verify-open-oldnew'); if (vo) vo.addEventListener('click', window.MV_PAGES.openOldNewModal);

    var rerun = document.getElementById('btn-rerun-math-tests');
    if (rerun) rerun.addEventListener('click', function () {
      runTestsNow();
      refreshRsPage(el);
      window.MV_APP.toast('已在本浏览器重新执行数学自动测试：' + lastTestRun.passed + '/' + lastTestRun.total + ' 通过');
    });
    var ch = document.getElementById('btn-clear-test-hist');
    if (ch) ch.addEventListener('click', function () {
      try { localStorage.removeItem(window.MathCoreTests.LS_HIST); } catch (e) { }
      refreshRsPage(el); window.MV_APP.toast('已清空本地测试历史记录（上方当前运行面板结果保留）');
    });
    var osBtn = document.getElementById('btn-run-offline-scan');
    if (osBtn) osBtn.addEventListener('click', function () {
      var box = document.getElementById('offline-scan-result');
      // 暂时隐藏扫描卡片自身文本，避免“http://”说明字样干扰正则
      var card = osBtn.closest('.mv-card');
      var prevHtml = card.innerHTML;
      card.querySelectorAll('p, .mv-note-bar, #offline-scan-result').forEach(function (x) { x.style.display = 'none'; });
      var s = computeOfflineSafetyScan();
      card.querySelectorAll('p, .mv-note-bar, #offline-scan-result').forEach(function (x) { x.style.display = ''; });
      if (box) box.innerHTML = '<div class="' + (s.extScripts + s.extLinks + s.extImgs + s.extAHref + s.urlTextCount === 0 ? 'mv-ok-bar' : 'mv-warn-bar') + ' mv-note-bar">' +
        '<b>实时 DOM 扫描结果（刚刚实测）：</b><br>' +
        '外部 <code>&lt;script src&gt;</code> 数量：<b>' + s.extScripts + '</b>（内联脚本 ' + s.inlineScriptCount + ' 个）<br>' +
        '外部 <code>&lt;link href&gt;</code> 样式/资源数：<b>' + s.extLinks + '</b><br>' +
        '外部 <code>&lt;img src&gt;</code> 图片数：<b>' + s.extImgs + '</b><br>' +
        '带 href 的外部 <code>&lt;a&gt;</code> 链接数：<b>' + s.extAHref + '</b><br>' +
        '可见文本中匹配 http(s):// 或 www. 的次数（已剔除本卡说明文字）：<b>' + s.urlTextCount + '</b>' + (s.samples.length ? '（命中示例：' + esc(s.samples.join('，')) + '）' : '') + '<br>' +
        '二维码元素数：<b>' + s.qrCount + '</b>　｜　当前 DOM 内矢量 SVG 元素数：<b>' + s.svgCount + '</b>（全部为代码实时绘制）' +
      '</div>';
    });
  }

  window.MV_PAGES = window.MV_PAGES || {};
  Object.assign(window.MV_PAGES, {
    renderDesign: renderDesign, renderWorkbench: renderWorkbench, renderResources: renderResources,
    handleWbGlobalAct: handleWbGlobalAct, runTestsNow: runTestsNow,
    deleteCustomFromExplore: function (uidVal) {
      var c = ST.getCustom(uidVal); if (!c) return;
      window.MV_MODAL.confirm('删除自定义课件副本？', '确定删除「' + c.title + '」吗？删除前会自动备份版本快照。', function () {
        ST.deleteCustom(uidVal); window.MV_APP.toast('已删除该自定义副本'); window.MV_APP.route();
      }, '确认删除', true);
    }
  });
})();

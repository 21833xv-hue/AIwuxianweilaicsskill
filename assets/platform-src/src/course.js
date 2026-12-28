/* MATH VISION 独立互动课件课堂控制器（1920×1080 等比缩放 + 移动端自适应，首屏静止，拖动/撤销/步骤/快捷键/挑战） */
(function () {
  'use strict';
  var ST = window.MV_STORE;
  var CH_STAGES = ['提出问题', '学生猜想', '动手操作', '观察数据', '验证猜想', '规律总结'];
  var TABS = [
    { key: 'experiment', name: '情境导入' }, { key: 'concept', name: '核心概念' }, { key: 'goal', name: '教学目标' },
    { key: 'tasks', name: '探究任务' }, { key: 'patterns', name: '规律总结' }, { key: 'mistakes', name: '易错警示' },
    { key: 'explain', name: '教师讲解' }, { key: 'quiz', name: '课堂练习' }
  ];

  // 全局把手追踪包装：保证切换子场景后不残留旧把手与旧标签
  if (!window.__mvHandleWrapped && window.MV_DRAW) {
    window.__mvHandleWrapped = true;
    var origH = window.MV_DRAW.handle;
    window.MV_DRAW.handle = function (ctx, key, color, opts, posPx) {
      if (window.__mvHandleTickFn && !(opts && opts.hide) && posPx) window.__mvHandleTickFn(ctx, key, opts, posPx);
      var h = origH.apply(this, arguments);
      if (h) {
        if (opts && opts.label) h.el.setAttribute('data-mv-lab', '1');
        else if (h.el.getAttribute('data-mv-lab') === '1') {
          var t = h.el.querySelector('.bd-handle-chip text');
          if (t) t.textContent = '';
          var r = h.el.querySelector('.bd-handle-chip rect');
          if (r) r.setAttribute('width', '0');
          h.el.setAttribute('data-mv-lab', '0');
        }
      }
      return h;
    };
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function FN(v, d) { return window.MathCore.fnum(v, d == null ? 2 : d); }

  var C = null; // 当前课堂会话

  function loadMergedDef(id) {
    var def = window.MV_GET_DEF(id);
    if (!def) return null;
    // 深拷贝一份会话级定义，避免课堂临时改动污染注册表缓存
    var d = clone(def);
    d.meta = clone(def.meta);
    d.params = clone(def.params);
    var sv = ST.getSave(def.id);
    if (sv) {
      d.savedRecord = sv;
      if (sv.meta) {
        Object.keys(sv.meta).forEach(function (k) {
          if (['title', 'shortTitle', 'goal', 'concept', 'experiment', 'dataObserve', 'tasks', 'patterns', 'mistakes', 'explain', 'steps', 'challenge', 'quiz', 'stdRef', 'chapName', 'secLabel', 'pageNote'].indexOf(k) >= 0 && sv.meta[k] !== undefined) d.meta[k] = clone(sv.meta[k]);
        });
      }
      if (Array.isArray(sv.paramsDef)) {
        var pmap = {}; d.params.forEach(function (p) { pmap[p.key] = p; });
        sv.paramsDef.forEach(function (sp) {
          if (sp && pmap[sp.key] && typeof sp.min === 'number' && typeof sp.max === 'number' && sp.min < sp.max && typeof sp.step === 'number' && sp.step > 0) {
            var m = pmap[sp.key];
            m.label = sp.label || m.label; m.min = sp.min; m.max = sp.max; m.step = sp.step;
            if (typeof sp.default === 'number' && isFinite(sp.default)) m.default = sp.default;
          }
        });
      }
      d.title = d.meta.title || d.title;
    }
    d.chapLabel = '第 ' + d.chapNum + ' 章 ' + (d.meta.chapName || '');
    return d;
  }

  function newChallengeState() {
    return { step: 0, hypIdx: null, hypDraft: null, guessSaved: false, chSel: null, submitted: false, lastRight: null, fb: '', fbOk: null, showHint: false, dataRows: [], opsCount: 0, hypText: '' };
  }

  function open(courseId, opts) {
    opts = opts || {};
    close(true);
    var def = loadMergedDef(courseId);
    if (!def) { window.MV_APP.toast('未找到编号为 ' + courseId + ' 的课件，已返回动态可视化列表。'); location.hash = '#explore'; return; }
    var impl = window.MV_TYPES[def.type];
    if (!impl) { window.MV_APP.toast('该课件类型尚未注册：' + def.type); location.hash = '#explore'; return; }

    var s = window.MV_INITIAL_STATE(def, true);
    // 确保 mode / showAnswer / playing 初始规范：默认学生模式、答案隐藏、首屏静止
    var startMode = opts.mode || (opts.keepSavedMode && s.mode === 'teacher' ? 'teacher' : 'student');
    s.mode = startMode === 'teacher' ? 'teacher' : 'student';
    s.showAnswer = s.mode === 'teacher';
    s.playing = false;
    s.stepIdx = 0;
    s.auxLines = s.auxLines !== false;
    if (!s.ch || typeof s.ch !== 'object' || typeof s.ch.step !== 'number') s.ch = newChallengeState();
    var sessUid = 'sess_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
    s.trailId = sessUid + '-tr';

    C = {
      def: def, impl: impl, id: def.id, key: def.id, isCustom: !!def.isCustom,
      s: s, undo: [], redo: [], dirty: false,
      activeTab: 0, obsRows: [], quizAns: {},
      prevRoute: opts.from || '#explore',
      rafId: 0, lastTs: 0, renderQueued: false, stepCache: '',
      sessUid: sessUid, trailId: s.trailId,
      ctx: null, api: null, el: {}
    };

    document.body.classList.add('mv-course-open');
    var root = document.getElementById('mv-course-root');
    root.hidden = false;
    root.innerHTML = buildShellHTML();

    C.el.viewport = root.querySelector('.mv-cv-viewport');
    C.el.cv = root.querySelector('.mv-cv');
    C.el.svg = root.querySelector('.mv-cv-svg');
    C.el.scene = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    C.el.svg.appendChild(C.el.scene);
    C.el.leftBody = root.querySelector('#mv-cv-left-body');
    C.el.formula = root.querySelector('#mv-cv-formula');
    C.el.readouts = root.querySelector('#mv-cv-readouts');
    C.el.stateBox = root.querySelector('#mv-cv-state');
    C.el.chBody = root.querySelector('#mv-cv-ch-body');
    C.el.chActs = root.querySelector('#mv-cv-ch-acts');
    C.el.chBar = root.querySelector('#mv-cv-ch-bar');
    C.el.tabBody = root.querySelector('#mv-cv-tabbody');
    C.el.stepName = root.querySelector('#mv-cv-step-name');
    C.el.stepNote = root.querySelector('#mv-cv-step-note');
    C.el.dirtyBadge = root.querySelector('#mv-cv-dirty');

    C.api = {
      getS: function () { return C._draft || C.s; },
      set: function (patch) {
        var target = C._draft || C.s;
        Object.keys(patch || {}).forEach(function (k) { target[k] = patch[k]; });
        if (C.s.ch) C.s.ch.opsCount = (C.s.ch.opsCount || 0) + 1;
        C.dirty = true;
        queueRender(true);
      },
      pushUndo: function () { if (!C._draft) pushUndo(); },
      model: function () { return C.impl.model(C._draft || C.s); },
      setPlaying: function (v) { C.s.playing = !!v; syncPlayButton(); },
      toast: function (msg) { window.MV_APP.toast(msg); },
      getCourseCfg: function () { return C.metaCfg || {}; }
    };
    C.metaCfg = (def.customRec && def.customRec.cfg) || {};

    C.ctx = { svg: C.el.svg, scene: C.el.scene, hmap: {}, api: C.api, L: null };

    bindCourseEvents();
    scaleLayout();
    renderLeftControls();
    renderAll(true);
    startLoop();
    window.MV_APP.updateFavBadge();
  }

  function buildShellHTML() {
    var d = C.def, m = d.meta;
    var vb = d.isCustom ? '<span class="mv-badge mv-b-purple">自定义课件</span>' : window.MV_VERIFY_BADGE(d.verify);
    var tabBtns = TABS.map(function (t, i) { return '<button type="button" class="mv-cv-tab' + (i === 0 ? ' mv-on' : '') + '" data-cv-tab="' + i + '">' + t.name + '</button>'; }).join('');
    var stepBtns = (m.steps || []).map(function (st, i) { return '<button type="button" class="mv-c-btn mv-c-sm" data-cv-step="' + i + '" title="' + esc(st.name) + '" style="min-width:38px;padding:0 8px;">' + (i + 1) + '</button>'; }).join('');
    return '<div class="mv-cv-viewport">' +
      '<div class="mv-cv" role="application" aria-label="' + esc(d.title) + ' 互动课件">' +
        '<header class="mv-cv-top">' +
          '<div class="mv-cv-top-left">' +
            '<button type="button" class="mv-c-btn" data-cv="back" title="返回平台上一页">← 返回</button>' +
            '<span class="mv-cv-loc" title="' + esc(d.meta.secLabel || '') + '">' + esc(d.bookName + ' · ' + d.chapLabel) + '</span>' + vb +
            '<h1 class="mv-cv-title" id="mv-cv-title">' + esc(d.title) + '</h1>' +
            '<span class="mv-cv-dirty" id="mv-cv-dirty" hidden>未保存修改</span>' +
          '</div>' +
          '<div class="mv-cv-top-right">' +
            '<div class="mv-c-seg" role="group" aria-label="使用模式"><button type="button" data-cv="modeStudent" id="mv-cv-mode-stu">学生模式</button><button type="button" data-cv="modeTeacher" id="mv-cv-mode-tea">教师模式</button></div>' +
            '<button type="button" class="mv-c-btn" data-cv="toggleAns" id="mv-cv-ans-btn">答案：隐藏</button>' +
            '<button type="button" class="mv-c-btn" data-cv="fav" id="mv-cv-fav-btn">☆ 收藏</button>' +
            '<button type="button" class="mv-c-btn" data-cv="edit">编辑课件</button>' +
            '<button type="button" class="mv-c-btn mv-c-primary" data-cv="save">保存</button>' +
            '<button type="button" class="mv-c-btn" data-cv="fullscreen" title="快捷键 F">全屏</button>' +
          '</div>' +
        '</header>' +
        '<div class="mv-cv-main">' +
          '<aside class="mv-cv-left" aria-label="参数与步骤控制"><div id="mv-cv-left-body" style="display:flex;flex-direction:column;gap:12px;"></div></aside>' +
          '<section class="mv-cv-center" aria-label="动态实验区">' +
            '<div class="mv-mob-stage-wrap" style="flex:1 1 auto;min-height:0;display:flex;flex-direction:column;">' +
              '<div class="bd-stage mv-cv-stage"><svg class="mv-cv-svg" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(d.title) + ' 动态几何图象"></svg></div>' +
            '</div>' +
            '<div class="mv-cv-ctrl">' +
              '<div class="mv-cv-ctrl-g">' +
                '<button type="button" class="mv-c-btn mv-c-primary" id="mv-cv-play-btn" data-cv="play">▶ 播放</button>' +
                '<button type="button" class="mv-c-btn" data-cv="reset" title="快捷键 R">重置</button>' +
              '</div>' +
              '<div class="mv-cv-ctrl-g">' +
                '<button type="button" class="mv-c-btn" data-cv="prevStep" title="← 或 PageUp">← 上一步</button>' +
                '<div class="mv-cv-ctrl-g" style="gap:4px;">' + stepBtns + '</div>' +
                '<button type="button" class="mv-c-btn" data-cv="nextStep" title="→ 或 PageDown">下一步 →</button>' +
              '</div>' +
              '<div class="mv-cv-ctrl-g">' +
                '<button type="button" class="mv-c-btn" id="mv-cv-undo" data-cv="undo" title="Ctrl+Z">↶ 撤销</button>' +
                '<button type="button" class="mv-c-btn" id="mv-cv-redo" data-cv="redo" title="Ctrl+Y">↷ 重做</button>' +
                '<button type="button" class="mv-c-btn" data-cv="shortcuts" title="查看键盘快捷键">快捷键</button>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<aside class="mv-cv-right" aria-label="实时规律与探索挑战">' +
            '<div class="mv-c-card mv-insight">' +
              '<div class="mv-c-sec-t" style="gap:8px;"><span style="white-space:nowrap;">实时读数与解析式</span><small id="mv-cv-state-tag" style="max-width:44%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:inline-block;text-align:right;flex:0 1 auto;">实时同步</small></div>' +
              '<div class="mv-formula-box" id="mv-cv-formula" style="font-size:17px;white-space:normal;line-height:1.35;padding:6px 10px;max-height:118px;overflow-y:auto;"></div>' +
              '<div class="mv-data-grid" id="mv-cv-readouts"></div>' +
              '<div style="margin:0 0 5px;"><button type="button" class="mv-c-btn mv-c-sm" data-cv-act2="addObs" style="min-height:27px;font-size:12.5px;padding:0 10px;">＋ 记录当前这组读数到探究表</button></div>' +
              '<div id="mv-cv-state" style="margin-top:0;"></div>' +
            '</div>' +
            '<div class="mv-c-card mv-challenge">' +
              '<div class="mv-c-sec-t"><span>探索挑战</span><span style="display:flex;gap:6px;align-items:center;"><small id="mv-cv-ch-prog">1 / 6</small><button type="button" class="mv-c-btn mv-c-sm" data-ch-act="hint" style="min-height:28px;font-size:14px;padding:0 9px;">需要提示</button></span></div>' +
              '<div class="mv-ch-bar" id="mv-cv-ch-bar"></div>' +
              '<div id="mv-cv-ch-staget" class="mv-ch-stage-t"></div>' +
              '<div class="mv-ch-body" id="mv-cv-ch-body" style="margin-top:5px;"></div>' +
              '<div class="mv-ch-acts" id="mv-cv-ch-acts" style="margin-top:auto;margin-bottom:0;padding-top:6px;border-top:1px solid #EDF2F9;"></div>' +
            '</div>' +
          '</aside>' +
        '</div>' +
        '<section class="mv-cv-bottom" aria-label="课程教学栏目">' +
          '<div class="mv-cv-tabbar">' + tabBtns +
            '<span class="mv-c-key-hint" style="margin-left:auto;">空格 播放/暂停 ｜ ← → 切换步骤 ｜ R 重置 ｜ F 全屏 ｜ Ctrl+Z 撤销</span>' +
          '</div>' +
          '<div class="mv-cv-tabbody" id="mv-cv-tabbody"></div>' +
        '</section>' +
      '</div>' +
    '</div>';
  }

  function isMobile() { return window.innerWidth < 1024; }
  function scaleLayout() {
    if (!C || !C.el.cv) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var stage = C.el.svg ? C.el.svg.parentElement : null;
    var wrap = stage ? stage.parentElement : null;
    if (!isMobile()) {
      var sc = Math.min(vw / 1920, vh / 1080);
      C.el.cv.style.transform = 'scale(' + sc + ')';
      C.el.cv.style.left = Math.round((vw - 1920 * sc) / 2) + 'px';
      C.el.cv.style.top = Math.round((vh - 1080 * sc) / 2) + 'px';
      if (stage) stage.style.transform = '';
      if (wrap) { wrap.style.height = ''; wrap.style.overflow = ''; }
    } else {
      C.el.cv.style.left = ''; C.el.cv.style.top = ''; C.el.cv.style.transform = '';
      var s = Math.max(0.35, Math.min(1.4, (vw - 22) / 640));
      if (stage) { stage.style.transform = 'scale(' + s + ')'; stage.style.flex = 'none'; }
      if (wrap) { wrap.style.height = Math.round(480 * s) + 'px'; wrap.style.overflow = 'hidden'; wrap.style.borderRadius = '16px'; wrap.style.background = '#FFF'; wrap.style.flex = 'none'; }
    }
    // 移动端适当放大手柄热区便于手指点按
    if (C.ctx) {
      Object.keys(C.ctx.hmap).forEach(function (k) {
        var hit = C.ctx.hmap[k].el.querySelector('.bd-handle-hit');
        if (hit) hit.setAttribute('r', isMobile() ? '42' : '30');
      });
    }
  }

  /* ---------------- 参数控件区 ---------------- */
  function effectiveParams() {
    var base = (C.impl && C.impl.params) ? C.impl.params : [], saved = (C.def && C.def.params) ? C.def.params : [];
    var out = [];
    base.forEach(function (bp) {
      var sv = saved.filter(function (q) { return q.key === bp.key; })[0] || {}, p = Object.assign({}, bp);
      ['label', 'min', 'max', 'step', 'default'].forEach(function (k) { if (sv[k] !== undefined) p[k] = sv[k]; });
      out.push(p);
    });
    saved.forEach(function (sp) { if (!base.some(function (bp) { return bp.key === sp.key; })) out.push(sp); });
    return out.filter(function (p) { return !(typeof p.hideWhen === 'function' && p.hideWhen(C.s)); });
  }
  function renderLeftControls() {
    if (!C) return;
    var s = C.s, html = [];
    var customHtml = C.impl.controls ? C.impl.controls(s) : '';
    var params = effectiveParams().filter(function (p) {
      // 若模块 controls 内已自带同 key 滑块或数字框，则不重复生成
      return customHtml.indexOf('data-mv-param="' + p.key + '"') < 0;
    });
    if (params.length) {
      html.push('<div><div class="mv-c-sec-t">核心参数滑块 <small>拖动实时计算</small></div>');
      params.forEach(function (p) {
        var val = s[p.key] != null && isFinite(Number(s[p.key])) ? Number(s[p.key]) : p.default;
        var minTxt = p.min != null ? FN(p.min, 2) : '', maxTxt = p.max != null ? FN(p.max, 2) : '';
        html.push('<div class="mv-p-row">' +
          '<div class="mv-p-head"><label>' + esc(p.label) + '</label><input type="number" class="mv-p-num" data-mv-key="' + esc(p.key) + '"' + (p.min != null ? ' min="' + p.min + '"' : '') + (p.max != null ? ' max="' + p.max + '"' : '') + ' step="' + (p.step || 0.1) + '" value="' + val + '"></div>' +
          '<div class="mv-p-range-line"><span class="mv-p-minmax" style="width:28px;">' + minTxt + '</span>' +
          '<input type="range" data-mv-param="' + esc(p.key) + '" min="' + p.min + '" max="' + p.max + '" step="' + (p.step || 0.1) + '" value="' + val + '" aria-label="' + esc(p.label) + '">' +
          '<span class="mv-p-minmax" style="width:34px;">' + maxTxt + '</span></div></div>');
      });
      html.push('</div>');
    }
    if (customHtml) html.push('<div class="mv-cv-custom-ctrl">' + customHtml + '</div>');
    // 步骤说明卡（固定在左栏底部上方，始终可见）
    var stList = C.def.meta.steps || [], st = stList[C.s.stepIdx || 0] || { name: '', note: '' };
    html.push('<div class="mv-step-card" style="margin-top:auto;"><strong id="mv-cv-step-note-title">步骤 ' + ((C.s.stepIdx || 0) + 1) + '/5：' + esc(st.name) + '</strong><p id="mv-cv-step-note-text">' + esc(st.note) + '</p></div>');
    // 显示开关（辅助线）
    if ('auxLines' in s) {
      html.push('<label class="mv-check-line" style="padding:0;min-height:28px;font-size:15px;"><input type="checkbox" data-mv-check="auxLines"' + (s.auxLines ? ' checked' : '') + '>显示辅助线 / 参考线</label>');
    }
    C.el.leftBody.innerHTML = html.join('');
    syncStepButtons();
  }

  function syncLeftSliderValues() {
    if (!C || !C.el.leftBody) return;
    var inputs = C.el.leftBody.querySelectorAll('[data-mv-param]');
    inputs.forEach(function (el) {
      if (document.activeElement === el && document.activeElement.tagName === 'INPUT' && el.type === 'range' && el.matches(':active')) return;
      var k = el.getAttribute('data-mv-param');
      if (C.s[k] != null && isFinite(Number(C.s[k])) && Math.abs(Number(el.value) - Number(C.s[k])) > 1e-6) el.value = C.s[k];
      // 数字框同步（未聚焦时）
    });
    var nums = C.el.leftBody.querySelectorAll('input[type=number][data-mv-key]');
    nums.forEach(function (el) {
      if (document.activeElement === el) return;
      var k = el.getAttribute('data-mv-key');
      if (C.s[k] != null && typeof C.s[k] === 'number' && Math.abs(Number(el.value) - C.s[k]) > 1e-6) el.value = Math.round(C.s[k] * 10000) / 10000;
    });
  }

  function syncStepButtons() {
    if (!C) return;
    var cur = C.s.stepIdx || 0;
    C.el.cv.querySelectorAll('[data-cv-step]').forEach(function (b) {
      var i = Number(b.getAttribute('data-cv-step'));
      b.classList.toggle('mv-c-primary', i === cur);
    });
    var st = (C.def.meta.steps || [])[cur];
    var tEl = document.getElementById('mv-cv-step-note-title'), pEl = document.getElementById('mv-cv-step-note-text');
    if (st && tEl) { tEl.textContent = '步骤 ' + (cur + 1) + '/' + (C.def.meta.steps.length || 5) + '：' + st.name; if (pEl) pEl.textContent = st.note || ''; }
  }

  /* ---------------- 核心渲染（纯函数 model 驱动视图） ---------------- */
  function pushUndo() {
    if (!C) return;
    C.undo.push(clone(C.s));
    if (C.undo.length > 50) C.undo.shift();
    C.redo = [];
    syncUndoButtons();
  }
  function doUndo() {
    if (!C || !C.undo.length) { window.MV_APP.toast('当前没有可撤销的操作。'); return; }
    C.redo.push(clone(C.s));
    if (C.redo.length > 50) C.redo.shift();
    C.s = C.undo.pop();
    C.s.trailId = C.trailId;
    C.s.playing = false;
    C.dirty = true;
    renderLeftControls();
    renderAll(true);
    window.MV_APP.toast('已撤销上一步操作。');
  }
  function doRedo() {
    if (!C || !C.redo.length) { window.MV_APP.toast('当前没有可重做的操作。'); return; }
    C.undo.push(clone(C.s));
    C.s = C.redo.pop();
    C.s.trailId = C.trailId;
    C.s.playing = false;
    C.dirty = true;
    renderLeftControls();
    renderAll(true);
    window.MV_APP.toast('已重做恢复操作。');
  }
  function syncUndoButtons() {
    if (!C) return;
    var u = document.getElementById('mv-cv-undo'), r = document.getElementById('mv-cv-redo');
    if (u) { u.disabled = !C.undo.length; u.style.opacity = C.undo.length ? '1' : '0.45'; }
    if (r) { r.disabled = !C.redo.length; r.style.opacity = C.redo.length ? '1' : '0.45'; }
  }

  function queueRender(fullLeft) {
    if (!C) return;
    if (fullLeft) C._needLeftSync = true;
    if (C.renderQueued) return;
    C.renderQueued = true;
    requestAnimationFrame(function () {
      if (!C) return;
      C.renderQueued = false;
      if (C._needLeftSync) { C._needLeftSync = false; syncLeftSliderValues(); }
      renderAll(false);
    });
  }

  function renderStage() {
    var s = C.s, m = C.impl.model(s);
    var b = C.impl.bounds(m, s);
    var fo = Object.assign({ pad: 72 }, C.impl.fitOpts ? (C.impl.fitOpts(m, s) || {}) : {});
    var svg = C.el.svg;
    while (C.el.scene.firstChild) C.el.scene.removeChild(C.el.scene.firstChild);
    var L = fit(svg, b, fo);
    C.ctx.L = L;
    var A = C.impl.axes ? C.impl.axes(C.el.scene, L, m, s) : L;
    window.MV_DRAW._lblBoxes = [];
    C.impl.draw(C.ctx, L, A, m, s);
    // 横幅通用保护：学生模式遮挡底部结论长句（data-obs="1" 的纯测量读数除外），顶/底超宽横幅自动缩字号防左右裁断
    var rvNow = isReveal(), bLimit = L.area.y + L.area.h - 38;
    Array.prototype.forEach.call(C.el.scene.querySelectorAll('text'), function (t) {
      if (t.parentNode !== C.el.scene) return;
      var txt = t.textContent || '', yAttr = parseFloat(t.getAttribute('y') || '0');
      if (!txt) return;
      if (yAttr >= bLimit && txt.length >= 14 && !rvNow && t.getAttribute('data-obs') !== '1') {
        txt = '观察与思考：先根据图形和读数归纳规律，点上方「答案」揭晓结论';
        t.textContent = txt;
        t.style.fill = '#5B6B82';
      }
      var isBand = (yAttr >= bLimit || yAttr <= L.area.y + 50);
      if (!isBand) return;
      var bb = null;
      try { bb = t.getBBox(); } catch (e) { }
      if (bb && bb.width > L.area.w - 30) {
        var fs = 25;
        try { fs = parseFloat(getComputedStyle(t).fontSize) || 25; } catch (e2) { }
        var ns = Math.max(17, Math.floor(fs * (L.area.w - 34) / bb.width));
        t.style.setProperty('font-size', ns + 'px', 'important');
      }
    });
    var seen = {};
    window.__mvHandleTickFn = function (c, key) { if (c === C.ctx) seen[key] = true; };
    try { C.impl.syncHandles(C.ctx, L, m, s, C.api); }
    finally { window.__mvHandleTickFn = null; }
    Object.keys(C.ctx.hmap).forEach(function (k) {
      var h = C.ctx.hmap[k];
      if (!seen[k]) { h.el.style.display = 'none'; return; }
      h.el.style.display = '';
      var hit = h.el.querySelector('.bd-handle-hit');
      if (hit) hit.setAttribute('r', isMobile() ? '42' : '30');
    });
    return m;
  }

  function isReveal() { return !!C.s.showAnswer; }

  // 学生模式且答案隐藏时：各模块「结论类读数标签」锁定，直接观测量/自变量/实测角度坐标保留可见
  var MASK_LABELS = {
    numline: ['相反数 −a', '绝对值 |a|', 'a + (−a)', 'AA′ 中点坐标'],
    balance: ['数学精确解'],
    parallel: ['同旁内 ∠3+∠5'],
    coord: ['对应点连线'],
    sys2: ['行列式 D=a₁b₂−a₂b₁', '交点 / 公共解', '两线关系'],
    triang: ['内角和', '外角 / 不相邻内角和', '按角分类'],
    cong: ['有效交点数（解数）', '能否重合'],
    sym: ['连线与轴关系'],
    pyth: ['斜边 c = √(a²+b²)', '判定结果', '能否构成三角形'],
    linear: ['与 x 轴交点', '增减性', '所在象限（趋势）'],
    quad: ['顶点坐标', '对称轴', '判别式 Δ', '与 x 轴公共点', '最值'],
    circle: ['两角关系（同侧）', '两角和（异侧）', '弦长（相交时）', '位置关系'],
    homo: ['相似比 |k|', '周长之比', '面积之比'],
    prob: ['目标事件理论概率', '频率与概率之差']
  };

  // 学生模式（!reveal）下的观察版公式/解析框：只给符号式或实测值，不给推导结论；返回 null 表示沿用模块自带的安全 formula
  function formulaLockedView(type, m, s) {
    var tip = '<br><span style="font-size:12px;color:#8A5A0B;">以上仅为输入量与实测读数，规律结论待揭晓</span>';
    if (type === 'numline') return '符号式：<b>a</b> 与 <b>−a</b>　绝对值 <b>|a|</b><br>当前坐标 a = <b>' + FN(m.x, 2) + '</b>，O 到 A 距离 = ' + FN(m.distO, 2) + tip;
    if (type === 'balance') return '<b style="font-size:18px;">' + linSidePlain(s.L) + ' = ' + linSidePlain(s.R) + '</b><br>试值 x = ' + FN(s.xTrial, 2) + '：左盘 ' + FN(m.vl, 2) + '，右盘 ' + FN(m.vr, 2) + tip;
    if (type === 'parallel') {
      var a = m.angles;
      return '角度实测：∠1 = <b>' + FN(a[1], 1) + '°</b>，∠5 = <b>' + FN(a[5], 1) + '°</b><br>∠3 = <b>' + FN(a[3], 1) + '°</b>，∠6 = <b>' + FN(a[6], 1) + '°</b><br><span style="font-size:13px;color:#5B6B82;">比较两组角的大小关系，再切换平行/不平行检验</span>';
    }
    if (type === 'triang') {
      if (m.degenerate) return '<b>三点共线（退化）</b><br>三点在同一直线上时不能构成三角形。';
      return '实测：∠A = <b>' + FN(m.angles.A, 1) + '°</b>，∠B = <b>' + FN(m.angles.B, 1) + '°</b><br>∠C = <b>' + FN(m.angles.C, 1) + '°</b>' + (s.showExt ? '，外角 = <b>' + FN(m.extVal, 1) + '°</b>' : '') + tip;
    }
    if (type === 'cong') {
      if (s.congMode === 'overlap') return '叠合操作：平移 (' + FN(s.tx, 2) + ', ' + FN(s.ty, 2) + ')，旋转 ' + FN(s.rot, 1) + '°' + (s.flip ? '，已翻折' : '') + '<br><span style="font-size:13px;color:#5B6B82;">调整平移与旋转量，尝试让两个三角形完全重合</span>';
      if (s.judgeKind === 'SSA') return '已知两边及一边对角：AC = ' + FN(m.ssa.b, 2) + '，r = ' + FN(m.ssa.r, 2) + '，∠A = ' + FN(m.ssa.alpha, 1) + '°<br><span style="font-size:13px;color:#5B6B82;">观察圆规弧与射线的交点个数随 r 的变化</span>';
      if (s.judgeKind === 'AAA') return '三组内角对应标记相同；当前边长缩放倍数 = ' + FN(m.aaa.k, 2) + tip;
      return '判定条件类型：<b>' + esc(s.judgeKind || '') + '</b><br><span style="font-size:13px;color:#5B6B82;">观察尺规作图辅助虚线与第三顶点位置是否唯一</span>';
    }
    if (type === 'sym') {
      if (s.symMode === 'axis') return '对称轴倾角 = <b>' + FN(m.axDeg, 1) + '°</b><br><span style="font-size:13px;color:#5B6B82;">观察右侧各点到轴的距离读数与连线角度，归纳对称性质</span>';
      return null; // path 子场景模块 formula 已按 reveal 正确分支
    }
    if (type === 'pyth') {
      if (s.pythMode === 'squares') return '三个正方形面积：<br>蓝 <b>' + FN(m.a2, 2) + '</b>　紫 <b>' + FN(m.b2, 2) + '</b>　橙 <b>' + FN(m.c2, 2) + '</b><br><span style="font-size:12.5px;color:#5B6B82;">动手算一算蓝、紫之和与橙色面积的大小关系</span>';
      if (s.pythMode === 'puzzle') return '拼图外框边长 a + b = ' + FN(m.a + m.b, 2) + '<br><span style="font-size:13px;color:#5B6B82;">四个三角形只做刚性移动，外框总面积不变；观察空隙面积的变化</span>';
      return '三边 u = <b>' + FN(m.inv.u, 2) + '</b>，v = <b>' + FN(m.inv.v, 2) + '</b>，w = <b>' + FN(m.inv.w, 2) + '</b><br><span style="font-size:13px;color:#5B6B82;">比较两短边平方和与最大边平方，判断内角类型</span>';
    }
    if (type === 'linear') {
      return '解析式符号：<b>y = kx + b</b><br>当前 k = <b>' + FN(m.k, 2) + '</b>，b = <b>' + FN(m.b, 2) + '</b>' + (Math.abs(m.k) < 1e-9 ? '（k=0 时为水平直线）' : '') + tip;
    }
    if (type === 'quad') {
      return '一般式：<b>y = ax² + bx + c</b><br>当前 a = <b>' + FN(s.a, 2) + '</b>，b = <b>' + FN(s.b, 2) + '</b>，c = <b>' + FN(s.c, 2) + '</b>' + (Math.abs(s.a) < 1e-9 ? '（a=0 非二次函数）' : '') + tip;
    }
    if (type === 'circle') {
      if (s.cirScene === 'angle') return '圆心角（同弧）= <b>' + FN(m.centralDeg, 1) + '°</b><br>圆周角 ∠ACB（实测）= <b>' + FN(m.inscribedDeg, 1) + '°</b>' + (s.showD ? '<br>∠ADB（实测）= <b>' + FN(m.circle.otherInscribed, 1) + '°</b>' : '') + '<br><span style="font-size:12.5px;color:#5B6B82;">倍数与同弧圆周角关系由你归纳后揭晓</span>';
      return '半径 r = <b>' + FN(m.r, 2) + '</b>，圆心距 d = <b>' + FN(m.d, 2) + '</b><br><span style="font-size:13px;color:#5B6B82;">拖动 d 滑块，比较 d 与 r 的大小并数一数公共点个数</span>';
    }
    if (type === 'homo') {
      return '位似比 <b>k = ' + FN(m.k, 2) + '</b>' + (m.degenerate ? '（缩为点 O）' : '') + '<br>像周长 ÷ 原周长、像面积 ÷ 原面积可自己试算' + tip;
    }
    if (type === 'prob') {
      return '频率公式：<b>f = m / n</b><br>当前 m = ' + m.targetCount + '，n = ' + m.n + '，频率 f = <b>' + (m.targetFreq == null ? '—' : FN(m.targetFreq, 4)) + '</b><br><span style="font-size:12.5px;color:#5B6B82;">理论概率 P(A) 与频率稳定性规律已隐藏</span>';
    }
    return null;
  }

  function linSidePlain(e) {
    var k = Number(e.k) || 0, m = Number(e.m) || 0, s = '';
    if (Math.abs(k) > 1e-9) s = (k === 1 ? '' : k === -1 ? '−' : FN(k, 2)) + 'x';
    if (Math.abs(m) > 1e-9) s += (m > 0 ? (s ? ' + ' : '') : (s ? ' − ' : '−')) + FN(Math.abs(m), 2);
    return s || '0';
  }

  // 学生模式（!reveal）下的右下「实时状态」框：只描述观察任务与直接测量值，杜绝 tag/text 泄露结论
  function stateLockedView(type, m, s) {
    if (type === 'numline') return { tag: Math.abs(m.x) < 1e-9 ? '当前在原点 O' : '数轴位置与距离观察', text: '点 A 坐标为 ' + FN(m.x, 2) + '，到原点距离 ' + FN(m.distO, 2) + '。拖动橙色点 A 跨过原点，观察 A′ 与 O 的距离关系。' };
    if (type === 'balance') return { tag: m.balanced ? '观察：横梁水平平衡' : '观察：横梁发生倾斜', warn: !m.balanced, text: '试值 x = ' + FN(s.xTrial, 2) + ' 时左盘 ' + FN(m.vl, 2) + '、右盘 ' + FN(m.vr, 2) + '。调整 x 或同步改变两边，寻找让天平保持水平的条件。' };
    if (type === 'parallel') return { tag: '三线八角角度实测', text: '当前截线倾角 φ = ' + FN(s.phi, 0) + '°。右侧给出实测角度；比较平行联动开启与偏转 8° 时各组角数值的变化。' };
    if (type === 'coord') return { tag: '坐标符号与平移观察', text: s.coordMode !== 'poly' ? '点 P = (' + FN(m.px, 2) + ', ' + FN(m.py, 2) + ')，位置：' + m.pInfo.zone + '。拖动 P 经过坐标轴，观察横、纵坐标符号的变化。' : '平移量 (Δx, Δy) = (' + FN(m.dx, 2) + ', ' + FN(m.dy, 2) + ')。对比平移前后各顶点横、纵坐标分别增加了多少。' };
    if (type === 'sys2') return { tag: '动点代入检验', text: '动点 P = (' + FN(m.px, 2) + ', ' + FN(m.py, 2) + ')，代入①左−右 = ' + FN(m.r1, 3) + '，代入②左−右 = ' + FN(m.r2, 3) + '。沿直线①移动 P，观察什么位置两个值同时为 0。' };
    if (type === 'triang') return { tag: m.degenerate ? '三点共线（退化状态）' : '内角与外角实测', warn: m.degenerate, text: m.degenerate ? '把任一顶点拖离当前直线即可恢复为三角形。' : '实测三个内角如右栏；' + (s.showExt ? '当前外角实测 ' + FN(m.extVal, 1) + '°。' : '') + '拖动顶点改变形状，观察角与边关系是否变化（具体数量规律待揭晓）。' };
    if (type === 'cong') {
      if (s.congMode === 'overlap') return { tag: '刚体变换叠合探索', text: '通过平移、旋转和翻折（均为不改变图形形状大小的变换）尝试使两三角形重合。' };
      if (s.judgeKind === 'SSA') return { tag: 'SSA 反例检验', warn: true, text: '固定两边及一边对角，观察圆规弧与角一边射线的交点个数，记录能作出几个不同的三角形。' };
      return { tag: '条件组合检验：' + (s.congMode === 'judge' ? (s.judgeKind || '') : ''), text: '改变图形或按尺规辅助线观察：满足当前给定条件的三角形能否唯一确定？' };
    }
    if (type === 'sym') return s.symMode === 'axis' ? { tag: '轴对称距离实测', text: '右侧显示对应点到对称轴的距离读数；拖动蓝色顶点或改变对称轴倾角，检验对应连线的几何特征。' } : { tag: '路径长度实测', text: '当前 PA = ' + FN(m.PA, 3) + '，PB = ' + FN(m.PB, 3) + '，PA + PB = ' + FN(m.sum, 3) + '。沿直线 l 拖动 P 比较总路径变化，最小值结论待揭晓。' };
    if (type === 'pyth') {
      if (s.pythMode === 'squares') return { tag: '正方形面积对比', text: '三个正方形面积分别为 ' + FN(m.a2, 2) + '、' + FN(m.b2, 2) + '、' + FN(m.c2, 2) + '。改变 a、b 多测几组，验证你的猜想。' };
      if (s.pythMode === 'puzzle') return { tag: '拼图等积观察', text: '当前拼合进度 ' + FN((m.ptT || 0) * 100, 0) + '%。三角形移动前后面积不变，观察首尾两种拼法剩余空隙面积。' };
      return { tag: '三边平方关系检验', text: '当前三边 ' + FN(m.inv.u, 1) + ', ' + FN(m.inv.v, 1) + ', ' + FN(m.inv.w, 1) + '（' + (m.inv.triIneq ? '满足三角形不等式' : '不满足三角形不等式') + '）。比较 u²+v² 与 w² 的关系。' };
    }
    if (type === 'linear') return { tag: Math.abs(m.k) < 1e-9 ? 'k = 0（水平直线）' : '直线斜率与截距观察', warn: Math.abs(m.k) < 1e-9, text: '当前 k = ' + FN(m.k, 2) + '，b = ' + FN(m.b, 2) + '。改变 k 的正负与绝对值观察直线走向与陡峭度（增减性规律待揭晓）。' };
    if (type === 'quad') return { tag: Math.abs(s.a) < 1e-9 ? 'a = 0（退化为直线）' : '抛物线系数观察', warn: Math.abs(s.a) < 1e-9, text: Math.abs(s.a) < 1e-9 ? '二次项系数 a 为 0 时图象不是抛物线；调回非零观察。' : '当前 a = ' + FN(s.a, 2) + '，b = ' + FN(s.b, 2) + '，c = ' + FN(s.c, 2) + '。改变 a 的正负与 c 的大小观察曲线开口和位置（顶点、Δ 结论待揭晓）。' };
    if (type === 'circle') return s.cirScene === 'angle' ? { tag: '圆心角与圆周角实测', text: '圆心角 ' + FN(m.centralDeg, 1) + '°，圆周角 ∠ACB ' + FN(m.inscribedDeg, 1) + '°。拖动 C 在不含弧 AB 的圆弧上移动，观察圆周角是否改变、与圆心角成何比例。' } : { tag: 'd 与 r 大小比较', text: '当前 r = ' + FN(m.r, 2) + '，d = ' + FN(m.d, 2) + '，图中公共点 ' + m.count + ' 个。改变 d 多试几组，总结位置关系与 d、r 的比较规律。' };
    if (type === 'homo') return { tag: '位似图形测量值', text: Math.abs(m.k) < 1e-9 ? 'k = 0 时所有点缩到位似中心 O。' : '原/像周长 = ' + FN(m.origPerim, 2) + ' / ' + FN(m.imgPerim, 2) + '，原/像面积 = ' + FN(m.origArea, 2) + ' / ' + FN(m.imgArea, 2) + '。试算两个比值并与 |k|、k² 比较（结论待揭晓）。' };
    if (type === 'prob') return { tag: m.n === 0 ? '尚未开始随机试验' : '频率实时统计（n = ' + m.n + '）', text: m.n === 0 ? '点击「播放」或 10 / 100 / 1000 次快捷按钮开始试验，观察频率波动。' : '目标事件「' + m.targetLabel + '」发生 ' + m.targetCount + ' 次，频率 f = ' + (m.targetFreq == null ? '—' : FN(m.targetFreq, 4)) + '。比较 10、100、1000 次时频率的摆动幅度（理论概率待揭晓）。' };
    return null;
  }

  function renderRight(m) {
    var s = C.s, reveal = isReveal(), d = C.def.meta, mtype = C.def.type || (C.impl && C.impl.type) || '';
    var fHtml = C.impl.formula(m, s, s, reveal);
    if (!reveal) {
      var lf = formulaLockedView(mtype, m, s);
      if (lf) fHtml = lf;
      fHtml += '<div data-locked="1" style="margin-top:5px;font-size:12px;color:#7A5510;background:#FFF7E0;border:1px dashed #E8CE7A;border-radius:7px;padding:3px 7px;line-height:1.35;">结论与规律已遮挡 · 点上方「答案：隐藏」或切「教师模式」揭晓</div>';
    }
    C.el.formula.innerHTML = fHtml;
    var ros = C.impl.readouts(m, s, reveal) || [];
    var lockLabels = (!reveal && MASK_LABELS[mtype]) ? MASK_LABELS[mtype] : [];
    C.el.readouts.innerHTML = ros.slice(0, 6).map(function (r) {
      var locked = lockLabels.indexOf(r[0]) >= 0;
      if (locked) return '<div class="mv-data-item mv-locked" data-locked="1"><span>' + esc(r[0]) + '</span><b>待揭晓</b></div>';
      return '<div class="mv-data-item' + (r[2] ? ' mv-em' : '') + '"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('');
    var st = (!reveal && stateLockedView(mtype, m, s)) ? stateLockedView(mtype, m, s) : C.impl.stateInfo(m, s, reveal);
    var tagEl = C.el.readouts.parentElement.querySelector('#mv-cv-state-tag'); var fullTag = String(st.tag || '实时状态'); tagEl.textContent = fullTag.length > 15 ? fullTag.slice(0, 14) + '…' : fullTag; tagEl.title = fullTag;
    C.el.stateBox.innerHTML = (st.warn ? '<span class="mv-state-pill mv-warn" style="font-size:12px;padding:2px 7px;">注意条件 / 临界</span>' : '') + '<p class="mv-note-text" style="font-size:13px;line-height:1.38;margin:4px 0 0;">' + esc(st.text || '') + '</p>';

    // 模式与答案按钮、收藏按钮状态同步
    document.getElementById('mv-cv-mode-stu').classList.toggle('mv-on', s.mode !== 'teacher');
    document.getElementById('mv-cv-mode-tea').classList.toggle('mv-on', s.mode === 'teacher');
    var ab = document.getElementById('mv-cv-ans-btn');
    ab.textContent = s.showAnswer ? '答案：显示' : '答案：隐藏';
    ab.setAttribute('aria-pressed', s.showAnswer ? 'true' : 'false');
    var fav = ST.isFavCourse(C.id);
    var fb = document.getElementById('mv-cv-fav-btn');
    fb.textContent = fav ? '★ 已收藏' : '☆ 收藏';
    fb.classList.toggle('mv-on', fav);
    C.el.dirtyBadge.hidden = !C.dirty;
    syncUndoButtons();
    syncPlayButton();
    renderChallenge(m, ros);
  }

  function challengeReadyState() {
    var s = C.s, base = C.impl.challengeReady(s);
    var ch = C.def.meta.challenge;
    if (ch && ch.custom && (s.ch.opsCount > 0 || s.ch.dataRows.length > 0)) {
      return { ok: true, msg: (base && base.ok ? base.msg : '') + (base && base.ok ? '（同时检测到自定义挑战的动手操作记录）' : '学生已完成参数调整或画布拖动操作（自定义挑战按探究参与条件判定）。') };
    }
    return base || { ok: false, msg: '继续调整条件观察变化。' };
  }

  function renderChallenge(m, ros) {
    var s = C.s, ch = s.ch, meta = C.def.meta.challenge, reveal = isReveal();
    var step = Math.max(0, Math.min(5, ch.step || 0));
    C.el.chBar.innerHTML = CH_STAGES.map(function (_, i) {
      return '<span class="mv-ch-step' + (i < step ? ' mv-done' : i === step ? ' mv-cur' : '') + '"></span>';
    }).join('');
    document.getElementById('mv-cv-ch-prog').textContent = (step + 1) + ' / 6';
    document.getElementById('mv-cv-ch-staget').textContent = '阶段 ' + (step + 1) + '：' + CH_STAGES[step];

    var optsHtml = (reveal ? '' : '') ;
    function optsButtons(selectedIdx, modeName) {
      return '<div class="mv-ch-opts">' + meta.options.map(function (op, i) {
        var cls = 'mv-ch-opt';
        if (selectedIdx === i) cls += ' mv-sel';
        if (reveal && meta.answer === i) cls += ' mv-right-opt';
        return '<button type="button" class="' + cls + '" data-ch-opt="' + i + '" data-ch-mode="' + modeName + '">' + String.fromCharCode(65 + i) + '. ' + esc(op) + '</button>';
      }).join('') + '</div>';
    }
    var html = '';
    if (step === 0) {
      html += '<div class="mv-ch-q">' + esc(meta.question) + '</div>' +
        '<p class="mv-note-text">想一想：在这个问题里，哪些量在改变、哪些关系始终不变？先凭直觉形成初步判断，再到下一步写出你的猜想。</p>' +
        '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-ch-act="goto" data-val="1">进入「学生猜想」→</button><button type="button" class="mv-c-btn mv-c-sm" data-cv-tab-go="3">查看探究任务</button></div>';
    } else if (step === 1) {
      html += '<div class="mv-ch-q">' + esc(meta.question) + '</div>';
      if (!ch.guessSaved) {
        var draftIdx = ch.hypDraft != null ? ch.hypDraft : ch.sel;
        html += '<p class="mv-note-text" style="margin-bottom:6px;">选择你目前最倾向的猜想（此步只记录猜想，不判定对错）：</p>' + optsButtons(draftIdx, 'hyp') +
          '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-ch-act="saveGuess">提交我的猜想</button>' +
          (draftIdx == null ? '<span style="font-size:13px;color:#8A98AC;margin-left:8px;">先点选一个选项</span>' : '');
      } else {
        html += '<div class="mv-ch-fb mv-ok">已记录你的猜想：' + String.fromCharCode(65 + ch.hypIdx) + '. ' + esc(meta.options[ch.hypIdx]) + '</div>' +
          '<p class="mv-note-text" style="margin-top:6px;">接下来进入画布动手改变条件，用真实读数检验它。即使实验推翻了猜想，也是非常有价值的发现！</p>' +
          '<div style="margin-top:6px;display:flex;gap:8px;"><button type="button" class="mv-c-btn mv-c-sm" data-ch-act="editGuess">修改猜想</button><button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-ch-act="goto" data-val="2">去动手操作 →</button></div>';
      }
    } else if (step === 2) {
      var rd = challengeReadyState();
      html += '<p class="mv-note-text" style="margin-bottom:6px;">' + (ch.guessSaved ? '你最初的猜想是 <b>' + String.fromCharCode(65 + ch.hypIdx) + '</b>。现在请在画布上拖动高亮点或在左栏调节滑块验证它。' : '请先在画布上拖动高亮点或调整左栏参数进行操作。') + '</p>' +
        '<div class="mv-ch-fb ' + (rd.ok ? 'mv-ok' : '') + '" id="mv-ch-ready-box">' + (rd.ok ? '✔ 条件已达成：' : '探究提示：') + esc(rd.msg) + '</div>' +
        (ch.showHint ? '<div class="mv-ch-fb" style="margin-top:6px;background:#F0F5FF;color:#1E47A8;">操作线索：' + esc(meta.hint || '') + '</div>' : '') +
        '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;"><button type="button" class="mv-c-btn mv-c-sm" data-ch-act="checkReady">检查当前操作条件</button><button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-ch-act="goto" data-val="3">去观察数据 →</button></div>';
    } else if (step === 3) {
      html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;"><b style="font-size:14px;">关键实时读数</b><button type="button" class="mv-c-btn mv-c-sm" data-ch-act="recData" style="min-height:28px;font-size:13px;">＋ 记录一组数据</button></div>' +
        '<table class="mv-obs-tbl"><tbody>' + ros.slice(0, 4).map(function (r) { return '<tr><th>' + esc(r[0]) + '</th><td><b>' + esc(r[1]) + '</b></td></tr>'; }).join('') + '</tbody></table>';
      if (ch.dataRows.length) {
        html += '<div style="font-size:12px;color:#5B6B82;margin:4px 0 2px;">已记录 ' + ch.dataRows.length + ' 组对照数据（最新在上）：</div>' +
          ch.dataRows.slice(-3).reverse().map(function (row, i) {
            return '<div style="font-size:12px;background:#F7FAFF;border-radius:6px;padding:3px 6px;margin-top:3px;color:#2D415D;">' + row.map(function (kv) { return esc(kv[0]) + '=' + esc(kv[1]); }).join('，') + '</div>';
          }).join('');
      } else {
        html += '<p class="mv-note-text" style="margin-top:5px;font-size:13px;">改变一次条件后点击「＋ 记录一组数据」，对比两组数据更容易看出不变量。</p>';
      }
      if (ch.showHint) html += '<div class="mv-ch-fb" style="margin-top:5px;background:#F0F5FF;color:#1E47A8;">操作线索：' + esc(meta.hint || '') + '</div>';
      html += '<div style="margin-top:6px;"><button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-ch-act="goto" data-val="4">带着数据去验证 →</button></div>';
    } else if (step === 4) {
      html += '<div class="mv-ch-q" style="font-size:15px;">' + esc(meta.question) + '</div>' + optsButtons(ch.chSel, 'ans');
      html += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
        '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-ch-act="submitAns">提交验证</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-ch-act="goto" data-val="3">再看数据</button></div>';
      if (ch.fb) html += '<div class="mv-ch-fb ' + (ch.fbOk ? 'mv-ok' : 'mv-no') + '" style="margin-top:6px;">' + esc(ch.fb) + '</div>';
    } else {
      if (reveal) {
        html += '<div class="mv-ch-fb mv-ok" style="margin-bottom:6px;"><b>规律结论：</b>' + esc(meta.conclusion || (C.def.meta.patterns && C.def.meta.patterns[0]) || '') + '</div>' +
          '<div class="mv-ch-fb"><b>详细解析（正确答案 ' + String.fromCharCode(65 + meta.answer) + '）：</b>' + esc(meta.analysis || '') + '</div>' +
          '<div style="margin-top:7px;display:flex;gap:8px;"><button type="button" class="mv-c-btn mv-c-sm" data-ch-act="saveExpNote">保存探究记录到资源中心</button><button type="button" class="mv-c-btn mv-c-sm" data-ch-act="restartCh">再做一轮探究</button></div>';
      } else {
        html += '<div class="mv-locked-box" style="flex-direction:column;align-items:flex-start;padding:10px 12px;gap:8px;">' +
          '<div><strong style="font-size:15px;">规律总结暂未揭开</strong><p style="font-size:13px;margin-top:3px;">请先完成猜想与验证。老师可在右上角切换「教师模式」或点击「答案」按钮揭晓结论与解析。</p></div>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-ch-act="goto" data-val="4">返回「验证猜想」</button></div>';
      }
    }
    C.el.chBody.innerHTML = html;
    C.el.chActs.innerHTML =
      '<button type="button" class="mv-c-btn mv-c-sm" data-ch-act="prev"' + (step === 0 ? ' disabled style="opacity:.45;min-height:32px;font-size:14px;"' : ' style="min-height:32px;font-size:14px;"') + '>← 上一阶段</button>' +
      '<button type="button" class="mv-c-btn mv-c-sm" data-ch-act="next"' + (step === 5 ? ' disabled style="opacity:.45;min-height:32px;font-size:14px;"' : ' style="min-height:32px;font-size:14px;"') + '>下一阶段 →</button>' +
      '<button type="button" class="mv-c-btn mv-c-sm" data-ch-act="restartCh" style="min-height:32px;font-size:14px;margin-left:auto;">重置挑战</button>';
  }

  /* ---------------- 底部 8 栏目 ---------------- */
  function renderBottomTab() {
    C.el.cv.querySelectorAll('[data-cv-tab]').forEach(function (b) { b.classList.toggle('mv-on', Number(b.getAttribute('data-cv-tab')) === C.activeTab); });
    var i = C.activeTab, d = C.def.meta, s = C.s, reveal = isReveal(), h = '';
    if (i === 0) {
      h = '<div class="mv-tab-cols"><div><p class="mv-tab-h">实验情境与问题背景</p><p class="mv-tab-p">' + esc(d.experiment) + '</p></div>' +
        '<div><p class="mv-tab-h">教学建议（教材位置口径）</p><p class="mv-tab-p">' + esc(d.pageNote || '严格对应 2024 修订版人教版教材章节体系。') + '</p>' +
        '<p style="margin-top:4px;">' + (C.def.isCustom ? window.MV_VERIFY_BADGE('custom') : window.MV_VERIFY_BADGE(C.def.verify)) + ' <button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-cv="genLesson" style="margin-left:6px;">以此课件生成教学设计</button></p></div></div>';
    } else if (i === 1) {
      h = '<div class="mv-tab-cols"><div><p class="mv-tab-h">核心概念</p><p class="mv-tab-p">' + esc(d.concept) + '</p></div>' +
        '<div><p class="mv-tab-h">数据观察指引</p><p class="mv-tab-p">' + esc(d.dataObserve || '') + '</p><p class="mv-tab-p" style="font-size:14px;color:#5B6B82;">下方点击「数据观察」标签外也可在右侧卡片直接记录读数。</p></div></div>';
      // 若已有记录数据，优先展示记录表
      if (C.obsRows.length) {
        h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><b style="font-size:16px;">课堂实时数据记录表（' + C.obsRows.length + ' 组）</b><span><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-cv="exportObs">导出 CSV</button> <button type="button" class="mv-btn mv-btn-xs mv-btn-ghost" data-cv="clearObs">清空记录</button></span></div><div style="overflow-x:auto;"><table class="mv-obs-tbl"><thead><tr><th>序号</th><th>参数/操作快照</th><th>关键读数</th></tr></thead><tbody>' +
          C.obsRows.slice(-6).reverse().map(function (r, k) { return '<tr><td>#' + (C.obsRows.length - k) + '</td><td>' + esc(r.paramTxt) + '</td><td>' + esc(r.valTxt) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }
    } else if (i === 2) {
      var comps = (C.def.competencies && C.def.competencies.length) ? C.def.competencies.join('、') : '';
      h = '<div class="mv-tab-cols"><div><p class="mv-tab-h">教学目标</p><p class="mv-tab-p">' + esc(d.goal) + '</p>' + (comps ? '<p class="mv-tab-p" style="font-size:15px;"><b>核心素养指向：</b>' + esc(comps) + '</p>' : '') + '</div>' +
        '<div><p class="mv-tab-h">课标关联（整理表述）</p><p class="mv-tab-p" style="font-size:15px;">' + esc(d.stdRef || '对应《义务教育数学课程标准（2022年版）》第四学段相关内容领域要求。') + '</p><p class="mv-tab-p" style="font-size:13px;color:#5B6B82;">依据《义务教育数学课程标准（2022年版）》第四学段相关内容领域整理（非原文逐字引用）。</p></div></div>';
    } else if (i === 3) {
      h = '<div class="mv-tab-cols"><div><p class="mv-tab-h">分层探究任务清单</p><ol class="mv-tab-ul" style="margin:0;padding-left:22px;font-size:16px;line-height:1.5;">' + (d.tasks || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol></div>' +
        '<div><p class="mv-tab-h">推荐探究流程</p><p class="mv-tab-p">① 首屏先观察静止状态；② 按底部步骤 1→5 依次改变单一变量；③ 在右栏「探索挑战」中经历提出猜想、动手检验与规律总结；④ 随时点击右侧「＋ 记录当前这组读数到探究表」留存证据。</p>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-cv-act2="addObs">＋ 立即记录当前读数</button></div></div>';
    } else if (i === 4) {
      if (reveal) {
        h = '<div class="mv-tab-cols-even"><div><p class="mv-tab-h">已揭示的数学规律</p><ul class="mv-tab-ul" style="font-size:17px;">' + (d.patterns || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
          '<div style="background:#F4F8FF;border-radius:12px;padding:10px 14px;"><p class="mv-tab-h" style="color:#1D4FD1;">配套解析式与当前数值</p><div style="font-size:17px;color:#172B4C;">' + C.impl.formula(C.impl.model(s), s, s, true) + '</div><p class="mv-tab-p" style="font-size:14px;margin-top:4px;">提示：切换回「学生模式」或隐藏答案后，本栏目恢复为遮挡状态，方便先让学生自主归纳。</p></div></div>';
      } else {
        h = '<div class="mv-locked-box"><div><strong>规律总结已为学生模式遮挡</strong><p>建议先让学生完成探究任务与挑战验证并口头归纳，再由教师点击右上角「答案」按钮或切换「教师模式」揭晓结论。</p></div><button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-cv="revealOnce">教师揭示规律</button></div>';
      }
    } else if (i === 5) {
      h = '<div class="mv-tab-cols"><div><p class="mv-tab-h">高频易错警示</p><ul class="mv-tab-ul" style="font-size:16px;">' + (d.mistakes || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>' +
        '<div style="background:#FFFBF4;border:1px solid #F5E2C4;border-radius:12px;padding:10px 14px;"><p class="mv-tab-h" style="color:#9A5B07;">课堂即时纠正小建议</p><p class="mv-tab-p" style="font-size:15px;">遇到易错点不必直接告知答案：把参数调到反例的临界值（例如让系数变成 0、让三点共线、让 d 略大于 r），让学生亲眼看到结论不成立的时刻，再追问“原结论少了哪个前提？”</p></div></div>';
    } else if (i === 6) {
      if (reveal) {
        h = '<div class="mv-tab-cols"><div><p class="mv-tab-h">教师讲解要点</p><ol class="mv-tab-ul" style="font-size:16px;">' + (d.explain || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol></div>' +
          '<div><p class="mv-tab-h">加减消元 / 演算与操作演示</p><p class="mv-tab-p" style="font-size:15px;">' + (C.def.type === 'sys2' && C.impl.model(s).elim ? C.impl.model(s).elim.join(' ') + ' ｜ ' + C.impl.model(s).subst.join('；') : '本课讲解请配合画布上的焦点标注与右侧实时公式，逐步追问学生每个符号对应的图上元素。') + '</p></div></div>';
      } else {
        h = '<div class="mv-locked-box"><div><strong>教师讲解参考已遮挡（学生模式）</strong><p>本栏目为教师备课与课堂点拨参考。如需查看，请点击右上角「答案」按钮显示，或切换为「教师模式」。</p></div><button type="button" class="mv-c-btn mv-c-sm" data-cv="revealOnce">显示讲解参考</button></div>';
      }
    } else {
      var qz = d.quiz || [];
      var cards = qz.map(function (q, qi) {
        var stQ = C.quizAns[qi];
        var showRes = reveal || !!stQ;
        var opts = q.options.map(function (op, oi) {
          var cls = 'mv-quiz-opt';
          if (showRes && oi === q.answer) cls += ' mv-right-opt';
          else if (stQ && stQ.sel === oi && !stQ.right) cls += ' mv-wrong-opt';
          return '<button type="button" class="' + cls + '" data-quiz-q="' + qi + '" data-quiz-o="' + oi + '" style="font-size:14px;padding:5px 8px;min-height:32px;">' + String.fromCharCode(65 + oi) + '. ' + esc(op) + '</button>';
        }).join('');
        var fb = '';
        if (stQ) fb = '<div style="font-size:13px;line-height:1.4;margin-top:4px;color:' + (stQ.right ? '#146C49' : '#8A520A') + ';">' + (stQ.right ? '✔ 回答正确！' : '↺ 再想一想（已自动收入错题整理）：') + esc(q.analysis || '') + '</div>';
        else if (reveal) fb = '<div style="font-size:13px;line-height:1.4;margin-top:4px;color:#146C49;">参考答案：' + String.fromCharCode(65 + q.answer) + ' — ' + esc(q.analysis || '') + '</div>';
        return '<div style="background:#F8FAFE;border:1px solid #E6EEF8;border-radius:12px;padding:9px 11px;">' +
          '<div class="mv-quiz-q" style="font-size:15px;margin-bottom:5px;">第 ' + (qi + 1) + ' 题　' + esc(q.q) + '</div>' +
          '<div class="mv-quiz-opts" style="gap:5px;">' + opts + '</div>' + fb + '</div>';
      }).join('');
      h = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;"><span style="font-size:14px;color:#52657F;">共 ' + qz.length + ' 题 · 学生作答后立即反馈并自动收录错题 · 点击右上角「答案」可统览全部解析</span><button type="button" class="mv-btn mv-btn-xs mv-btn-ghost" data-cv="resetQuiz">重新作答本组练习</button></div>' +
        '<div class="mv-quiz-cols" style="--qz-n:' + Math.min(3, Math.max(1, qz.length)) + ';display:grid;gap:14px;align-items:start;">' + cards + '</div>';
    }
    C.el.tabBody.innerHTML = h;
  }

  function renderAll(withLeft) {
    if (!C) return;
    var m = renderStage();
    renderRight(m);
    renderBottomTab();
    syncStepButtons();
    if (withLeft) syncLeftSliderValues();
  }

  /* ---------------- 状态变更封装 ---------------- */
  function applyPatchUndoable(patch, opts) {
    if (!C) return;
    opts = opts || {};
    if (opts.undo !== false) pushUndo();
    Object.keys(patch).forEach(function (k) { C.s[k] = patch[k]; });
    if (C.s.ch) C.s.ch.opsCount = (C.s.ch.opsCount || 0) + 1;
    C.dirty = true;
    if (opts.rebuildLeft !== false) renderLeftControls();
    queueRender(true);
  }

  function runModuleAction(act, val) {
    if (!C) return false;
    var s2 = clone(C.s);
    C._draft = s2;
    var ok = false;
    try { ok = C.impl.onAction ? C.impl.onAction(s2, act, val, C.api) : false; }
    catch (e) { window.MV_APP.toast('操作未完成：' + (e.message || e)); ok = false; }
    C._draft = null;
    if (ok === true) {
      pushUndo();
      C.s = s2;
      C.s.trailId = C.trailId;
      C.s.ch.opsCount = (C.s.ch.opsCount || 0) + 1;
      C.dirty = true;
      renderLeftControls();
      renderAll(true);
      return true;
    } else {
      renderLeftControls();
      queueRender(false);
      return false;
    }
  }

  function applyStep(i) {
    if (!C) return;
    var len = (C.def.meta.steps || []).length || 5;
    i = Math.max(0, Math.min(len - 1, i));
    pushUndo();
    C.s.stepIdx = i;
    if (C.impl.stepsApply) C.impl.stepsApply(C.s, i);
    if (C.s.ch) C.s.ch.opsCount = (C.s.ch.opsCount || 0) + 1;
    C.dirty = true;
    renderLeftControls();
    renderAll(true);
  }

  function resetCourse() {
    if (!C) return;
    pushUndo();
    var fresh = window.MV_INITIAL_STATE(C.def, false);
    var mode = C.s.mode, ans = C.s.showAnswer;
    C.s = fresh;
    C.s.mode = mode; C.s.showAnswer = ans; C.s.playing = false;
    C.s.auxLines = fresh.auxLines !== false;
    C.s.stepIdx = 0;
    C.s.ch = newChallengeState();
    C.s.trailId = C.trailId;
    if (window.PLOT_TRAILS) delete window.PLOT_TRAILS[C.trailId];
    C.dirty = true;
    C.quizAns = {};
    renderLeftControls();
    renderAll(true);
    window.MV_APP.toast('课件已恢复到初始默认参数与步骤（可用「撤销」找回刚才的状态）。');
  }

  function togglePlay(force) {
    if (!C) return;
    C.s.playing = typeof force === 'boolean' ? force : !C.s.playing;
    C.lastTs = 0;
    syncPlayButton();
  }
  function syncPlayButton() {
    if (!C || !C.el.cv) return;
    var b = document.getElementById('mv-cv-play-btn');
    if (b) { b.textContent = C.s.playing ? '⏸ 暂停' : '▶ 播放'; b.setAttribute('aria-pressed', C.s.playing ? 'true' : 'false'); }
  }

  function setMode(mode) {
    if (!C) return;
    var target = mode === 'teacher' ? 'teacher' : 'student', ans = target === 'teacher';
    if (C.s.mode === target && C.s.showAnswer === ans) return;
    C.s.mode = target;
    C.s.showAnswer = ans;
    renderAll(false);
    window.MV_APP.toast(ans ? '已切换为教师模式：答案与规律总结已显示' : '已切换为学生模式：答案与规律总结已遮挡');
  }

  function addObservationRecord() {
    if (!C) return;
    var m = C.impl.model(C.s), ros = C.impl.readouts(m, C.s, true) || [];
    var paramParts = [];
    (C.def.params || []).slice(0, 4).forEach(function (p) { if (typeof C.s[p.key] === 'number') paramParts.push(p.label.split('（')[0] + '=' + FN(C.s[p.key], 2)); });
    var row = {
      time: new Date().toLocaleTimeString('zh-CN'),
      paramTxt: paramParts.join('，') || '当前图形状态',
      valTxt: ros.slice(0, 4).map(function (r) { return r[0] + '=' + r[1]; }).join('，'),
      vals: ros.slice(0, 6)
    };
    C.obsRows.push(row);
    if (C.obsRows.length > 40) C.obsRows.shift();
    C.s.ch.dataRows.push(row.vals.slice(0, 3));
    if (C.s.ch.dataRows.length > 12) C.s.ch.dataRows.shift();
    window.MV_APP.toast('已记录当前这组读数（可在「核心概念」栏目查看数据表或导出 CSV）。');
    renderAll(false);
    if (C.activeTab === 1) renderBottomTab();
  }

  /* ---------------- 存档、编辑与导出 ---------------- */
  function saveCourse() {
    if (!C) return;
    var st = ST.cleanMathState(C.s);
    st.playing = false;
    var paramsDef = C.def.params.map(function (p) {
      var o = { key: p.key, label: p.label, min: p.min, max: p.max, step: p.step, default: p.default !== undefined ? p.default : C.impl.defaults[p.key] };
      return o;
    });
    var metaToSave = clone(C.def.meta);
    metaToSave.title = C.def.title;
    ST.saveCourseState(C.key, { meta: metaToSave, state: st, paramsDef: paramsDef }, '课堂内点击保存（覆盖前自动快照）');
    if (C.isCustom) {
      var cu = ST.getCustom(C.id);
      if (cu) { cu.title = C.def.title; cu.meta = metaToSave; cu.paramsDef = paramsDef; cu.state = clone(st); cu.updatedAt = new Date().toISOString(); ST.putCustom(cu); }
    }
    C.dirty = false;
    renderAll(false);
    window.MV_APP.toast('已保存到当前浏览器的本地存储，并自动保留保存前的版本快照（可在教师工作台 → 版本管理查看或回滚）。');
  }

  function openEditorModal() {
    var d = C.def, m = clone(d.meta);
    var ch = m.challenge, quizJson = JSON.stringify(m.quiz || [], null, 2);
    var body =
      '<div class="mv-note-bar" style="margin-bottom:14px;">此处修改仅作用于当前课件；点击「保存到本机课件」写入浏览器 localStorage 并自动生成覆盖前版本快照。如需保留多个版本并存，请点击「另存为新课件」。</div>' +
      '<div class="mv-form-grid">' +
        '<div class="mv-field"><label>课件标题</label><input class="mv-input" id="ed-title" value="' + esc(d.title) + '"></div>' +
        '<div class="mv-field"><label>短标题（卡片显示）</label><input class="mv-input" id="ed-short" value="' + esc(m.shortTitle || '') + '"></div>' +
      '</div>' +
      '<div class="mv-field"><label>教学目标</label><textarea class="mv-textarea" id="ed-goal" rows="2">' + esc(m.goal) + '</textarea></div>' +
      '<div class="mv-field"><label>核心概念</label><textarea class="mv-textarea" id="ed-concept" rows="3">' + esc(m.concept) + '</textarea></div>' +
      '<div class="mv-form-grid">' +
        '<div class="mv-field"><label>情境导入</label><textarea class="mv-textarea" id="ed-exp" rows="3">' + esc(m.experiment) + '</textarea></div>' +
        '<div class="mv-field"><label>数据观察指引</label><textarea class="mv-textarea" id="ed-data" rows="3">' + esc(m.dataObserve || '') + '</textarea></div>' +
      '</div>' +
      '<div class="mv-form-grid">' +
        '<div class="mv-field"><label>探究任务（每行一条）</label><textarea class="mv-textarea" id="ed-tasks" rows="4">' + esc((m.tasks || []).join('\n')) + '</textarea></div>' +
        '<div class="mv-field"><label>规律总结（每行一条，教师揭示）</label><textarea class="mv-textarea" id="ed-pat" rows="4">' + esc((m.patterns || []).join('\n')) + '</textarea></div>' +
        '<div class="mv-field"><label>易错警示（每行一条）</label><textarea class="mv-textarea" id="ed-mis" rows="4">' + esc((m.mistakes || []).join('\n')) + '</textarea></div>' +
        '<div class="mv-field"><label>教师讲解（每行一条）</label><textarea class="mv-textarea" id="ed-exp2" rows="4">' + esc((m.explain || []).join('\n')) + '</textarea></div>' +
      '</div>' +
      '<div style="background:#F4F7FD;border-radius:14px;padding:14px;margin-top:6px;">' +
        '<div class="mv-c-sec-t">探索挑战编辑</div>' +
        '<div class="mv-field"><label>挑战题干</label><input class="mv-input" id="ed-chq" value="' + esc(ch.question) + '"></div>' +
        '<div class="mv-form-grid">' +
          '<div class="mv-field"><label>选项（每行一个，2–6 个）</label><textarea class="mv-textarea" id="ed-chops" rows="4">' + esc(ch.options.join('\n')) + '</textarea></div>' +
          '<div><div class="mv-field"><label>正确答案（选哪一项）</label><select class="mv-select" id="ed-chans">' + ch.options.map(function (_, i) { return '<option value="' + i + '"' + (i === ch.answer ? ' selected' : '') + '>选项 ' + String.fromCharCode(65 + i) + '：' + esc(ch.options[i].slice(0, 18)) + '</option>'; }).join('') + '</select></div>' +
          '<div class="mv-field"><label>规律结论（揭示时显示）</label><input class="mv-input" id="ed-chconc" value="' + esc(ch.conclusion || '') + '"></div></div>' +
        '</div>' +
        '<div class="mv-field"><label>挑战解析</label><textarea class="mv-textarea" id="ed-chana" rows="2">' + esc(ch.analysis || '') + '</textarea></div>' +
      '</div>' +
      '<div class="mv-field" style="margin-top:12px;"><label>课堂练习题库（JSON 数组，每项含 q、options 数组、answer 从 0 开始的整数下标、analysis；导入前自动校验）</label><textarea class="mv-textarea" id="ed-quiz" rows="7" style="font-family:monospace;font-size:13px;">' + esc(quizJson) + '</textarea></div>' +
      '<div id="ed-err" style="color:#B42318;font-size:14px;margin-top:6px;white-space:pre-wrap;"></div>';

    window.MV_MODAL.open('编辑课件内容 — ' + d.shortTitle, body, [
      { label: '导出此课件 JSON', act: 'expJson', kind: 'mv-btn-outline' },
      { label: '另存为新课件（自定义副本）', act: 'saveAs', kind: 'mv-btn-soft' },
      { label: '保存到本机课件', act: 'saveMain', kind: 'mv-btn-primary' }
    ], { large: true, afterOpen: function () {
      var ta = document.getElementById('ed-chops'), sel = document.getElementById('ed-chans');
      if (ta && sel) ta.addEventListener('input', function () {
        var ops = ta.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        sel.innerHTML = ops.map(function (op, i) { return '<option value="' + i + '">选项 ' + String.fromCharCode(65 + i) + '：' + esc(op.slice(0, 18)) + '</option>'; }).join('');
      });
    }, onAction: function (act, closeModal) {
      var lines = function (id) { return document.getElementById(id).value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); };
      var opts = lines('ed-chops');
      var ans = parseInt(document.getElementById('ed-chans').value, 10);
      var metaNew = clone(C.def.meta);
      metaNew.title = document.getElementById('ed-title').value.trim();
      metaNew.shortTitle = document.getElementById('ed-short').value.trim() || metaNew.shortTitle;
      metaNew.goal = document.getElementById('ed-goal').value.trim();
      metaNew.concept = document.getElementById('ed-concept').value.trim();
      metaNew.experiment = document.getElementById('ed-exp').value.trim();
      metaNew.dataObserve = document.getElementById('ed-data').value.trim();
      var tArr = lines('ed-tasks'), pArr = lines('ed-pat'), mArr = lines('ed-mis'), eArr = lines('ed-exp2');
      if (tArr.length) metaNew.tasks = tArr;
      if (pArr.length) metaNew.patterns = pArr;
      if (mArr.length) metaNew.mistakes = mArr;
      if (eArr.length) metaNew.explain = eArr;
      if (!metaNew.title) { document.getElementById('ed-err').textContent = '课件标题不能为空。'; return; }
      var chChanged = metaNew.challenge.question !== document.getElementById('ed-chq').value.trim() || metaNew.challenge.answer !== ans || metaNew.challenge.options.join('|') !== opts.join('|');
      metaNew.challenge = clone(metaNew.challenge);
      metaNew.challenge.question = document.getElementById('ed-chq').value.trim();
      metaNew.challenge.options = opts;
      metaNew.challenge.answer = ans;
      metaNew.challenge.analysis = document.getElementById('ed-chana').value.trim();
      metaNew.challenge.conclusion = document.getElementById('ed-chconc').value.trim();
      if (chChanged) metaNew.challenge.custom = true;
      var quizVal = null;
      try { quizVal = JSON.parse(document.getElementById('ed-quiz').value); }
      catch (e) { document.getElementById('ed-err').textContent = '练习题 JSON 语法有误：' + e.message; return; }
      metaNew.quiz = quizVal;
      // 结构校验（含 challenge 与 quiz 下标、字段类型）
      var chk = ST.validateImport({ app: 'MATH_VISION', kind: 'courseConfig', data: { baseId: C.def.baseId, meta: metaNew } });
      if (!chk.ok) { document.getElementById('ed-err').textContent = '结构校验未通过（未保存任何内容）：\n' + chk.errors.join('\n'); return; }
      metaNew.challenge = clone(chk.data.meta.challenge);
      metaNew.quiz = clone(chk.data.meta.quiz);

      if (act === 'expJson') {
        ST.downloadJson(C.def.id + '_课件配置.json', ST.makeEnvelope('courseConfig', { baseId: C.def.baseId, title: metaNew.title, meta: metaNew, state: ST.cleanMathState(C.s), paramsDef: C.def.params }));
        return; // 不关闭弹窗
      }
      if (act === 'saveAs') {
        var u = ST.uid('custom');
        ST.putCustom({ uid: u, baseId: C.def.baseId, title: metaNew.title + '（副本）', meta: metaNew, paramsDef: C.def.params, state: ST.cleanMathState(C.s), cfg: C.metaCfg || {}, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), versions: [] });
        closeModal();
        window.MV_APP.toast('已另存为自定义课件，正在打开副本（原课件不受影响）。');
        window.MV_APP.go('#course=' + u + '&from=workbench');
        return;
      }
      // saveMain：先存修改前存档快照
      var oldSave = ST.getSave(C.key);
      ST.saveCourseState(C.key, { meta: metaNew, state: ST.cleanMathState(C.s), paramsDef: C.def.params }, oldSave ? '课堂编辑覆盖前自动备份' : '首次编辑保存');
      if (C.isCustom) {
        var cu = ST.getCustom(C.id);
        if (cu) { cu.title = metaNew.title; cu.meta = metaNew; cu.updatedAt = new Date().toISOString(); ST.putCustom(cu); }
      }
      C.def.meta = clone(metaNew);
      C.def.title = metaNew.title;
      C.dirty = false;
      closeModal();
      document.getElementById('mv-cv-title').textContent = C.def.title;
      renderAll(true);
      window.MV_APP.toast('课件修改已保存（含挑战与练习结构校验通过），刷新页面后自动恢复。');
    } });
  }

  function saveExplorationNote() {
    var m = C.impl.model(C.s), ch = C.def.meta.challenge;
    var ros = C.impl.readouts(m, C.s, true) || [];
    ST.addResource({
      kind: 'note', title: C.def.title + ' — 探索挑战探究记录',
      courseId: C.id, courseTitle: C.def.title,
      payload: {
        question: ch.question, hypothesis: C.s.ch.hypIdx != null ? C.s.ch.hypIdx : null,
        conclusion: ch.conclusion || '', analysis: ch.analysis || '',
        dataRows: clone(C.s.ch.dataRows || []),
        finalReadouts: ros.map(function (r) { return r[0] + ': ' + r[1]; }),
        text: '探究结论：' + (ch.conclusion || '') + '。初始猜想选项：' + (C.s.ch.hypIdx != null ? String.fromCharCode(65 + C.s.ch.hypIdx) : '未记录') + '；共记录 ' + (C.s.ch.dataRows || []).length + ' 组数据。'
      }
    });
    window.MV_APP.toast('已将本组探究数据与结论保存到「资源中心」（保存在当前浏览器本地）。');
  }

  function exportObsCsv() {
    var lines = ['序号,时间,参数快照,读数快照'];
    C.obsRows.forEach(function (r, i) {
      var cell = function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; };
      lines.push([(i + 1), cell(r.time), cell(r.paramTxt), cell(r.valTxt)].join(','));
    });
    ST.downloadBlob(C.def.id + '_观察数据.csv', '﻿' + lines.join('\n'), 'text/csv');
  }

  /* ---------------- 播放循环（仅 playing 时驱动 tick，首屏静止） ---------------- */
  function startLoop() {
    stopLoop();
    function frame(ts) {
      if (!C) return;
      C.rafId = requestAnimationFrame(frame);
      if (!C.s.playing) { C.lastTs = ts; return; }
      var dt = C.lastTs ? Math.min(0.05, Math.max(0.001, (ts - C.lastTs) / 1000)) : 0.016;
      C.lastTs = ts;
      var r = null;
      try { r = C.impl.tick ? C.impl.tick(C.s, dt) : null; }
      catch (e) { C.s.playing = false; syncPlayButton(); window.MV_APP.toast('动画已暂停：' + (e.message || e)); return; }
      if (r === 'STOP_MAX') {
        C.s.playing = false;
        window.MV_APP.toast('已达到当前模拟次数上限。如需继续追加试验，请点击左栏「扩展模拟上限」按钮后再播放。');
      }
      C.dirty = true;
      renderStageAndRightOnly();
    }
    C.rafId = requestAnimationFrame(frame);
  }
  function stopLoop() { if (C && C.rafId) { cancelAnimationFrame(C.rafId); C.rafId = 0; } }

  function renderStageAndRightOnly() {
    var m = renderStage();
    renderRight(m);
    syncLeftSliderValues();
    if (C.activeTab === 1 && C.obsRows.length) { /* 不频繁重绘表格，避免闪烁 */ }
  }

  /* ---------------- 全屏与返回 ---------------- */
  function toggleFullscreen() {
    var el = C && C.el.viewport;
    if (!el) return;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().catch(function () { window.MV_APP.toast('当前浏览器环境未允许网页全屏，可使用系统窗口最大化观看。'); });
      else window.MV_APP.toast('当前浏览器不支持网页全屏接口。');
    } catch (e) { window.MV_APP.toast('切换全屏未完成：' + e.message); }
  }

  function requestBack() {
    if (!C) return;
    if (C.dirty) {
      window.MV_MODAL.open('离开前保存未存储的修改？', '<p style="font-size:16px;line-height:1.7;color:#33465F;">当前课件有尚未保存的参数或内容修改。直接离开将丢失这些未保存改动（已点击过「保存」的数据不受影响）。</p>', [
        { label: '取消，继续操作', act: 'cancel', kind: 'mv-btn-outline' },
        { label: '不保存直接离开', act: 'discard', kind: 'mv-btn-ghost' },
        { label: '保存修改并离开', act: 'saveGo', kind: 'mv-btn-primary' }
      ], { onAction: function (act, closeModal) {
        if (act === 'cancel') { closeModal(); return; }
        closeModal();
        if (act === 'saveGo') saveCourse();
        goBackNow();
      } });
    } else goBackNow();
  }
  function goBackNow() {
    var target = C.prevRoute || '#explore';
    close(false);
    if (location.hash === target) window.MV_APP.route();
    else location.hash = target;
  }

  function close(silent) {
    if (!C) return;
    stopLoop();
    Object.keys(C.ctx ? C.ctx.hmap : {}).forEach(function (k) { var h = C.ctx.hmap[k]; if (h && h.el && h.el.parentNode) h.el.parentNode.removeChild(h.el); });
    if (window.PLOT_TRAILS) {
      Object.keys(window.PLOT_TRAILS).forEach(function (k) { if (k.indexOf(C.sessUid) === 0 || k === C.trailId) delete window.PLOT_TRAILS[k]; });
    }
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', scaleLayout);
    document.body.classList.remove('mv-course-open');
    var root = document.getElementById('mv-course-root');
    root.hidden = true; root.innerHTML = '';
    C = null;
  }

  /* ---------------- 事件绑定 ---------------- */
  var sliderUndoArmed = false;
  function isFormEl(el) {
    if (!el) return false;
    var tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  function bindCourseEvents() {
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', scaleLayout);
    sliderUndoArmed = false;

    C.el.cv.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      // 1. 课堂专属按钮
      if (b.hasAttribute('data-cv')) {
        var act = b.getAttribute('data-cv');
        if (act === 'back') requestBack();
        else if (act === 'modeStudent') setMode('student');
        else if (act === 'modeTeacher') setMode('teacher');
        else if (act === 'toggleAns') { C.s.showAnswer = !C.s.showAnswer; renderAll(false); window.MV_APP.toast(C.s.showAnswer ? '已显示答案与规律总结' : '已隐藏答案与规律总结'); }
        else if (act === 'revealOnce') { C.s.showAnswer = true; renderAll(false); }
        else if (act === 'fav') { var on = ST.toggleFavCourse(C.id); window.MV_APP.updateFavBadge(); renderRight(C.impl.model(C.s)); window.MV_APP.toast(on ? '已加入收藏夹。' : '已取消收藏。'); }
        else if (act === 'edit') openEditorModal();
        else if (act === 'save') saveCourse();
        else if (act === 'fullscreen') toggleFullscreen();
        else if (act === 'play') togglePlay();
        else if (act === 'reset') resetCourse();
        else if (act === 'prevStep') applyStep((C.s.stepIdx || 0) - 1);
        else if (act === 'nextStep') applyStep((C.s.stepIdx || 0) + 1);
        else if (act === 'undo') doUndo();
        else if (act === 'redo') doRedo();
        else if (act === 'shortcuts') openShortcutsModal();
        else if (act === 'genLesson') { var mid = C.id; close(false); location.hash = '#design?module=' + mid; }
        else if (act === 'addObs') addObservationRecord();
        else if (act === 'clearObs') { C.obsRows = []; renderBottomTab(); window.MV_APP.toast('已清空本次课堂记录表（不影响已保存到资源中心的记录）。'); }
        else if (act === 'exportObs') exportObsCsv();
        else if (act === 'resetQuiz') { C.quizAns = {}; renderBottomTab(); window.MV_APP.toast('已重置本组课堂练习作答状态。'); }
        return;
      }
      if (b.hasAttribute('data-cv-act2')) {
        if (b.getAttribute('data-cv-act2') === 'addObs') addObservationRecord();
        return;
      }
      if (b.hasAttribute('data-cv-step')) { applyStep(Number(b.getAttribute('data-cv-step'))); return; }
      if (b.hasAttribute('data-cv-tab')) { C.activeTab = Number(b.getAttribute('data-cv-tab')); renderBottomTab(); return; }
      if (b.hasAttribute('data-cv-tab-go')) { C.activeTab = Number(b.getAttribute('data-cv-tab-go')); renderBottomTab(); return; }

      // 2. 探索挑战内部按钮
      if (b.hasAttribute('data-ch-opt')) {
        var idx = Number(b.getAttribute('data-ch-opt')), modeN = b.getAttribute('data-ch-mode');
        if (modeN === 'hyp') C.s.ch.hypDraft = idx; else C.s.ch.chSel = idx;
        renderRight(C.impl.model(C.s));
        return;
      }
      if (b.hasAttribute('data-ch-act')) {
        handleChallengeAction(b.getAttribute('data-ch-act'), b.getAttribute('data-val'));
        return;
      }

      // 3. 课堂练习选项
      if (b.hasAttribute('data-quiz-q')) {
        var qi = Number(b.getAttribute('data-quiz-q')), oi = Number(b.getAttribute('data-quiz-o'));
        var q = C.def.meta.quiz[qi];
        var right = oi === q.answer;
        C.quizAns[qi] = { sel: oi, right: right };
        if (!right) {
          ST.addMistake({ source: '课堂练习', courseId: C.id, courseTitle: C.def.title, question: q.q, options: q.options, studentAnswer: q.options[oi], correctAnswer: q.options[q.answer], analysis: q.analysis || '' });
        }
        renderBottomTab();
        return;
      }

      // 4. 模块自定义参数按钮 data-mv-act
      if (b.hasAttribute('data-mv-act')) {
        runModuleAction(b.getAttribute('data-mv-act'), b.getAttribute('data-val'));
      }
    });

    // 参数输入：滑块拖动中绝不重建 leftBody，只同步显示与重绘图形
    C.el.cv.addEventListener('pointerdown', function (e) {
      var t = e.target;
      if (t && t.getAttribute && t.getAttribute('data-mv-param')) {
        if (!sliderUndoArmed) { pushUndo(); sliderUndoArmed = true; }
      } else if (t && C.el.svg && C.el.svg.contains(t)) {
        // 点按画布任意位置暂停自动演示（含拖动手柄时）
        if (C.s.playing) { C.s.playing = false; syncPlayButton(); }
        sliderUndoArmed = false;
      } else {
        sliderUndoArmed = false;
      }
    }, true);

    C.el.cv.addEventListener('change', function (e) {
      var el = e.target;
      sliderUndoArmed = false;
      if (el.hasAttribute('data-mv-param')) {
        var k = el.getAttribute('data-mv-param'), v = Number(el.value);
        applyPatchUndoable((function () { var o = {}; o[k] = v; return o; })(), { undo: false });
      } else if (el.hasAttribute('data-mv-key')) {
        var k2 = el.getAttribute('data-mv-key'), v2 = Number(el.value);
        if (!isFinite(v2)) { el.value = C.s[k2]; window.MV_APP.toast('请输入有效数字。'); return; }
        var pd = (C.def.params || []).filter(function (p) { return p.key === k2; })[0];
        if (pd) { if (pd.min != null) v2 = Math.max(pd.min, v2); if (pd.max != null) v2 = Math.min(pd.max, v2); }
        applyPatchUndoable((function () { var o = {}; o[k2] = v2; return o; })(), { rebuildLeft: true });
      } else if (el.hasAttribute('data-mv-check')) {
        var k3 = el.getAttribute('data-mv-check');
        applyPatchUndoable((function () { var o = {}; o[k3] = el.checked; return o; })(), { rebuildLeft: false });
      }
    });

    C.el.cv.addEventListener('input', function (e) {
      var el = e.target;
      if (el.hasAttribute('data-mv-param')) {
        var k = el.getAttribute('data-mv-param'), v = Number(el.value);
        if (!sliderUndoArmed) { pushUndo(); sliderUndoArmed = true; }
        C.s[k] = v;
        if (C.s.ch) C.s.ch.opsCount = (C.s.ch.opsCount || 0) + 1;
        C.dirty = true;
        // 同步旁边数字框
        var numEl = C.el.leftBody.querySelector('input[type=number][data-mv-key="' + k + '"]');
        if (numEl && document.activeElement !== numEl) numEl.value = v;
        // 行内数值小提示同步（若有）
        var mm = el.parentElement.querySelector('.mv-p-minmax:last-child');
        if (mm && mm.style.width === '34px') mm.textContent = window.MathCore.fnum(v, 2);
        renderStageAndRightOnly();
      }
    });
  }

  function handleChallengeAction(act, val) {
    var ch = C.s.ch, meta = C.def.meta.challenge, s = C.s;
    var st = ch.step || 0;
    if (act === 'prev') { ch.step = Math.max(0, st - 1); renderRight(C.impl.model(s)); return; }
    if (act === 'next') { ch.step = Math.min(5, st + 1); renderRight(C.impl.model(s)); return; }
    if (act === 'goto') { ch.step = Math.max(0, Math.min(5, Number(val) || 0)); renderRight(C.impl.model(s)); return; }
    if (act === 'hint') { ch.showHint = !ch.showHint; renderRight(C.impl.model(s)); return; }
    if (act === 'saveGuess') {
      var pick = ch.hypDraft != null ? ch.hypDraft : ch.sel;
      if (pick == null) { window.MV_APP.toast('请先点选一个你倾向的选项，再提交猜想。'); return; }
      ch.hypIdx = pick; ch.hypDraft = null; ch.guessSaved = true;
      window.MV_APP.toast('猜想已记录！接下来到画布上寻找证据检验它。');
      renderRight(C.impl.model(s)); return;
    }
    if (act === 'editGuess') { ch.guessSaved = false; ch.hypDraft = ch.hypIdx; renderRight(C.impl.model(s)); return; }
    if (act === 'checkReady') {
      var rd = challengeReadyState();
      window.MV_APP.toast((rd.ok ? '条件已达成：' : '还差一步：') + rd.msg);
      renderRight(C.impl.model(s)); return;
    }
    if (act === 'recData') { addObservationRecord(); return; }
    if (act === 'submitAns') {
      if (ch.chSel == null) { window.MV_APP.toast('请先选择你的验证答案，再点击提交。'); return; }
      var right = ch.chSel === meta.answer;
      ch.submitted = true; ch.lastRight = right; ch.fbOk = right;
      if (right) {
        ch.fb = '验证正确！你选择的「' + meta.options[meta.answer] + '」与实验结果一致。' + (ch.guessSaved && ch.hypIdx === meta.answer ? '这与你最初的猜想吻合，证据支持了你的判断！' : '实验数据帮助我们修正了原有直觉，这正是数学探究的意义。');
      } else {
        ch.fb = '这次的选择还需要核对一下。建议回到「观察数据」比较关键量的变化规律（提示：' + (meta.hint || '观察特殊位置与临界值') + '），找到依据后再提交。此题已自动收入错题整理。';
        ST.addMistake({ source: '探索挑战', courseId: C.id, courseTitle: C.def.title, question: meta.question, options: meta.options, studentAnswer: meta.options[ch.chSel], correctAnswer: meta.options[meta.answer], analysis: meta.analysis || '' });
      }
      renderRight(C.impl.model(s)); return;
    }
    if (act === 'saveExpNote') { saveExplorationNote(); return; }
    if (act === 'restartCh') {
      C.s.ch = newChallengeState();
      renderRight(C.impl.model(s));
      window.MV_APP.toast('探索挑战已重置到「提出问题」阶段，可以开始新一轮探究。');
    }
  }

  function openShortcutsModal() {
    var rows = [
      ['空格 Space', '播放 / 暂停动画（输入框聚焦时不触发，不会误滚动页面）'],
      ['← / → 或 PageUp / PageDown', '切换到上一步 / 下一步教学演示步骤'],
      ['R', '重置课件参数、挑战与练习到初始状态（可撤销）'],
      ['F', '进入 / 退出白板全屏'],
      ['Ctrl + Z / Ctrl + Y（或 Ctrl + Shift + Z）', '撤销 / 重做参数与拖动操作（最多记录 50 步）'],
      ['Esc', '关闭弹窗（全屏状态下优先退出系统全屏）'],
      ['鼠标 / 手指点按画布', '立即暂停正在播放的动画；拖动橙色/蓝色高亮手柄直接改图形']
    ];
    window.MV_MODAL.open('课堂白板快捷键与操作说明', '<table class="mv-table"><thead><tr><th style="width:34%;">按键 / 操作</th><th>功能说明</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table><p style="font-size:14px;color:#5B6B82;margin-top:12px;">提示：当光标位于任何输入框、数字框或文本域内时，空格与方向键优先用于正常输入，不会触发课件播放或切步。</p>', [{ label: '知道了', act: 'ok', kind: 'mv-btn-primary' }], { onAction: function (a, closeM) { closeM(); } });
  }

  function onKeyDown(e) {
    if (!C) return;
    // 模态框打开时让模态框先处理 Esc，其余快捷键暂停
    var modalRoot = document.getElementById('mv-modal-root');
    if (modalRoot && modalRoot.children.length > 0 && modalRoot.offsetParent !== null) {
      if (e.key === 'Escape') { /* 由 MV_MODAL 处理 */ }
      return;
    }
    if (isFormEl(e.target)) return;
    var k = e.key;
    if (k === ' ') { e.preventDefault(); togglePlay(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); applyStep((C.s.stepIdx || 0) - 1); }
    else if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); applyStep((C.s.stepIdx || 0) + 1); }
    else if ((k === 'r' || k === 'R') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); resetCourse(); }
    else if ((k === 'f' || k === 'F') && !e.ctrlKey && !e.metaKey) { e.preventDefault(); toggleFullscreen(); }
    else if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'Z') && !e.shiftKey) { e.preventDefault(); doUndo(); }
    else if (((e.ctrlKey || e.metaKey) && (k === 'y' || k === 'Y')) || ((e.ctrlKey || e.metaKey) && e.shiftKey && (k === 'z' || k === 'Z'))) { e.preventDefault(); doRedo(); }
  }

  window.MV_COURSE = {
    open: open, close: close, isOpen: function () { return !!C; },
    current: function () { return C; },
    scaleLayout: scaleLayout, saveCourse: saveCourse, applyStep: applyStep,
    challengeStages: CH_STAGES
  };
})();

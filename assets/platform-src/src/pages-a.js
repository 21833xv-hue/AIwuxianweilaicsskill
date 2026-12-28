/* 外围页面 A：品牌官网首页、教材中心、动态可视化列表（含首页 4 个独立 Hero 实时预览） */
(function () {
  'use strict';
  var ST = window.MV_STORE, MC = window.MathCore;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function FN(v, d) { return MC.fnum(v, d == null ? 2 : d); }
  function catById(id) { return window.MV_CATALOG.filter(function (c) { return c.id === id; })[0]; }

  var cleanupFns = [];
  function onCleanup(fn) { cleanupFns.push(fn); }
  function cleanup() { cleanupFns.forEach(function (f) { try { f(); } catch (e) { } }); cleanupFns = []; }

  function domainMeta(name) { return (window.MV_DOMAINS || []).filter(function (d) { return d.name === name || d.id === name; })[0] || null; }

  // 通用模块卡片（浅色页）
  function moduleCardHtml(c, opts) {
    opts = opts || {};
    var fav = ST.isFavCourse(c.id), bk = window.MV_GET_BOOK(c.bookId);
    var pageShort = c.verify === 'ok' ? '出版社关联页：第 ' + (c.pages || []).join('、') + ' 页' : c.verify === 'unverified' ? '小节编号与页码均待原书核验' : '正文精确起始页待原书核验';
    return '<article class="mv-g-card" data-mod-card="' + c.id + '">' +
      (opts.preview !== false ? '<div class="mv-mod-thumb" data-thumb-type="' + c.type + '" style="height:196px;padding:8px 10px 0;background:#FFFFFF;border-bottom:1px solid #EEF3FA;"></div>' : '') +
      '<div class="mv-g-top" style="padding:14px 18px 10px;"><span class="mv-g-num">' + esc(c.num) + '</span><div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">' +
        '<span class="mv-badge" style="background:#EEF3FF;color:#2B5BC7;">' + esc(c.domain) + '</span>' + window.MV_VERIFY_BADGE(c.verify) + '</div></div>' +
      '<div class="mv-g-body" style="padding:0 18px 14px;">' +
        '<h3>' + esc(c.title) + '</h3>' +
        '<div style="font-size:12px;color:#4B658A;margin-bottom:7px;font-weight:600;">' + esc(bk ? bk.name : c.grade + c.term) + ' · 第 ' + c.chapNum + ' 章 ' + esc(c.chapName) + '</div>' +
        '<p>' + esc(c.concept.slice(0, 86)) + (c.concept.length > 86 ? '…' : '') + '</p>' +
        '<div class="mv-mod-meta" style="margin-top:auto;">' + esc(c.secLabel) + '<br><span style="color:' + (c.verify === 'ok' ? '#12744E' : '#8A5A0B') + ';">' + esc(pageShort) + '</span></div>' +
      '</div>' +
      '<div class="mv-g-foot" style="flex-wrap:wrap;">' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-go-course="' + c.id + '">进入互动课件</button>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-go-lesson="' + c.id + '">生成教案</button>' +
          '<button type="button" class="mv-btn mv-btn-xs ' + (fav ? 'mv-btn-primary' : 'mv-btn-light') + '" data-fav-toggle="' + c.id + '" aria-pressed="' + (fav ? 'true' : 'false') + '" title="收藏或取消收藏">' + (fav ? '★' : '☆') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  // 缩略图专用虚拟设计视口（固定 1000 × 按容器宽高比的虚拟高度，使图形与文字同比例缩放，不再因卡片矮导致几何过小文字过大）
  function thumbFit(svg, b, fo, boxEl) {
    var r = boxEl ? boxEl.getBoundingClientRect() : { width: 1000, height: 640 };
    var W = 1000, H = (r.width > 20 && r.height > 20) ? Math.round(Math.max(440, Math.min(720, 1000 * r.height / r.width))) : 640;
    var pad = Math.max(24, Math.min(54, Number(fo.pad) || 40)), yUp = fo.yUp !== false;
    var a = { x: 0, y: 0, w: W, h: H }, bw = b[2] - b[0], bh = b[3] - b[1];
    var unit = Math.max(1e-6, Math.min((a.w - 2 * pad) / bw, (a.h - 2 * pad) / bh));
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, mx = a.x + a.w / 2, my = a.y + a.h / 2;
    var X = function (x) { return mx + (x - cx) * unit; };
    var Y = function (y) { return yUp ? my - (y - cy) * unit : my + (y - cy) * unit; };
    var hx = (a.w / 2 - pad) / unit, hy = (a.h / 2 - pad) / unit;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    return { unit: unit, X: X, Y: Y, view: [cx - hx, cy - hy, cx + hx, cy + hy], area: a, W: W, H: H };
  }

  function cleanThumbNode(parent, n) {
    // 移除一个文字及其附属小装饰（若父 <g> 仅含该文字和少量短线/底框且不是刻度层）
    var p = n.parentNode;
    if (p && p !== parent && p.tagName === 'g' && !p.querySelector('.bd-tick') && p.children.length <= 4 && p.querySelectorAll('text').length === 1 && !p.querySelector('path')) p.parentNode.removeChild(p);
    else if (n.parentNode) n.parentNode.removeChild(n);
  }

  function cleanThumbSvg(svg, scene, L) {
    var sr = svg.getBoundingClientRect();
    if (!sr.width || !sr.height) return;
    var tickLayer = scene.querySelector('g > text.bd-tick') ? null : null;
    // 1) 去掉顶部与底部的说明横幅文字（缩略图只保留核心几何/函数图形；刻度文字不在 scene 直属 text 中）
    Array.prototype.slice.call(scene.querySelectorAll('text')).forEach(function (t) {
      var tx = (t.textContent || '').trim();
      if (!tx) { cleanThumbNode(scene, t); return; }
      var r = t.getBoundingClientRect();
      var isDirect = t.parentNode === scene;
      if (isDirect && (r.top < sr.top + sr.height * 0.09 || r.bottom > sr.bottom - sr.height * 0.14)) {
        cleanThumbNode(scene, t);
      }
    });
    // 缩略图里去掉过长的文字标签（>13 字的多为底部/顶部说明或解释性短语）
    Array.prototype.slice.call(scene.querySelectorAll('text')).forEach(function (t) {
      var tx = (t.textContent || '').trim();
      if (tx.length > 13) cleanThumbNode(scene, t);
    });
    // 2) 用屏幕坐标做文字两两重叠剔除（字母点标签优先，坐标/度数次之，轴刻度最后）并剔除出界文字
    var all = Array.prototype.slice.call(scene.querySelectorAll('text')).filter(function (t) {
      var r = t.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    });
    function prio(t) {
      var tx = (t.textContent || '').trim(), cls = t.getAttribute('class') || '';
      if (cls.indexOf('bd-tick') >= 0) return 4;
      if (/^\s*−?-?\d+(\.\d+)?\s*$/.test(tx)) return 4;
      if (tx.length <= 4) return 1;
      if (tx.length <= 11) return 2;
      return 3;
    }
    all.sort(function (a, b) { return prio(a) - prio(b) || (a.getBoundingClientRect().width * a.getBoundingClientRect().height) - (b.getBoundingClientRect().width * b.getBoundingClientRect().height); });
    var kept = [];
    all.forEach(function (t) {
      var r = t.getBoundingClientRect();
      if (r.left < sr.left + 2 || r.right > sr.right - 2 || r.top < sr.top + 2 || r.bottom > sr.bottom - 2) { cleanThumbNode(scene, t); return; }
      for (var i = 0; i < kept.length; i++) {
        var a = kept[i];
        if (!(r.right - 2 <= a.left || r.left + 2 >= a.right || r.bottom - 2 <= a.top || r.top + 2 >= a.bottom)) {
          cleanThumbNode(scene, t); return;
        }
      }
      kept.push(r);
    });
  }

  function mountThumbs(root) {
    root.querySelectorAll('[data-thumb-type]').forEach(function (box) {
      var type = box.getAttribute('data-thumb-type');
      var impl = window.MV_TYPES[type];
      if (!impl) return;
      var s = clone(impl.defaults);
      s.mode = 'student'; s.showAnswer = false; s._thumb = true;
      var m = impl.model(s), b = impl.bounds(m, s);
      var fo = Object.assign({ pad: 40 }, impl.fitOpts ? impl.fitOpts(m, s) : {});
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'mv-cv-svg');
      box.style.position = 'relative';
      box.textContent = '';
      var st = document.createElement('div');
      st.className = 'bd-stage';
      st.style.cssText = 'position:absolute;left:6px;right:6px;top:4px;bottom:4px;width:auto;height:auto;box-shadow:none;border:0;background:transparent;margin:0;border-radius:0;';
      box.appendChild(st); st.appendChild(svg);
      var L = thumbFit(svg, b, fo, st), scene = svgEl(svg, 'g', {});
      try {
        var A = impl.axes ? impl.axes(scene, L, m, s) : L;
        var ctx = { svg: svg, scene: scene, hmap: {}, api: { getS: function () { return s; }, set: function () { }, pushUndo: function () { }, model: function () { return m; }, toast: function () { } } };
        window.MV_DRAW._lblBoxes = []; impl.draw(ctx, L, A, m, s);
        cleanThumbSvg(svg, scene, L);
      } catch (e) { box.textContent = ''; }
    });
  }

  // 通用课堂练习作答块（教材中心右侧 / 其他页复用）
  function renderQuizBox(root, courseId) {
    var c = catById(courseId);
    if (!c) { root.innerHTML = '<div class="mv-empty">请先在左侧选择带有互动课件的章节。</div>'; return; }
    var ansState = root._quizState || (root._quizState = {});
    var h = '<div class="mv-note-bar">练习题来自「' + esc(c.shortTitle) + '」课件题库。点击选项立即作答；答错的题目会自动进入「教师工作台 → 错题整理」，方便课后针对性复习。</div>';
    c.quiz.forEach(function (q, qi) {
      var key = courseId + ':' + qi, stQ = ansState[key];
      h += '<div class="mv-list-card" style="padding:13px 14px;"><h4 style="font-size:14px;line-height:1.5;">第 ' + (qi + 1) + ' 题　' + esc(q.q) + '</h4>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
        q.options.map(function (op, oi) {
          var cls = 'mv-quiz-opt';
          if (stQ && oi === q.answer) cls += ' mv-right-opt';
          else if (stQ && stQ.sel === oi && !stQ.right) cls += ' mv-wrong-opt';
          return '<button type="button" class="' + cls + '" data-tb-quiz-c="' + courseId + '" data-tb-quiz-q="' + qi + '" data-tb-quiz-o="' + oi + '" style="font-size:13px;padding:6px 9px;min-height:34px;">' + String.fromCharCode(65 + oi) + '. ' + esc(op) + '</button>';
        }).join('') + '</div>' +
        (stQ ? '<p style="font-size:12px;color:' + (stQ.right ? '#146C49' : '#8A520A') + ';margin-top:8px;margin-bottom:0;line-height:1.6;">' + (stQ.right ? '✔ 回答正确！' : '↺ 再核对一下条件（已自动收录到错题本）：') + esc(q.analysis || '') + '</p>' : '') +
        '</div>';
    });
    root.innerHTML = h;
  }

  /* ==================== 1. 品牌官网首页 ==================== */
  function renderHome(el) {
    var books = window.TEXTBOOK_BOOKS;
    var domains = window.MV_DOMAINS;
    var domBgs = [
      '<svg class="mv-dom-bg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="#4D8DFF" stroke-opacity="0.35" stroke-width="2"><path d="M0 240 Q150 240 300 80 T600 30"/><path d="M0 260 C120 40 380 280 600 60"/><line x1="60" y1="20" x2="60" y2="280"/><line x1="0" y1="210" x2="600" y2="210"/><circle cx="220" cy="150" r="4" fill="#53D5D0"/></g></svg>',
      '<svg class="mv-dom-bg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="#53D5D0" stroke-opacity="0.32" stroke-width="2"><polygon points="380,50 560,240 340,240"/><polygon points="440,110 590,270 400,270" stroke-dasharray="6 6"/><circle cx="470" cy="180" r="95"/><line x1="375" y1="180" x2="565" y2="180"/></g></svg>',
      '<svg class="mv-dom-bg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice"><g fill="#53D5D0" fill-opacity="0.16"><rect x="350" y="190" width="36" height="80" rx="4"/><rect x="400" y="140" width="36" height="130" rx="4"/><rect x="450" y="90" width="36" height="180" rx="4"/><rect x="500" y="150" width="36" height="120" rx="4"/></g><polyline points="368,180 418,120 468,70 518,110 568,75" fill="none" stroke="#7FB2FF" stroke-width="3"/></svg>',
      '<svg class="mv-dom-bg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice"><g stroke="#B7A4FF" stroke-opacity="0.35" stroke-width="2" fill="rgba(183,164,255,0.12)"><line x1="370" y1="70" x2="480" y2="50"/><line x1="370" y1="70" x2="430" y2="160"/><line x1="480" y1="50" x2="550" y2="130"/><line x1="430" y1="160" x2="550" y2="130"/><line x1="430" y1="160" x2="510" y2="240"/><circle cx="370" cy="70" r="20"/><circle cx="480" cy="50" r="16"/><circle cx="430" cy="160" r="22"/><circle cx="550" cy="130" r="18"/><circle cx="510" cy="240" r="14"/></g></svg>'
    ];
    var gradeCards = [0, 1, 2].map(function (gi) {
      var b1 = books[gi * 2], b2 = books[gi * 2 + 1];
      function termBtn(bk) {
        var cnt = window.MV_CATALOG.filter(function (c) { return c.bookId === bk.id; }).length;
        var chCount = bk.chapters.filter(function (c) { return c.kind === 'chapter'; }).length;
        return '<button type="button" class="mv-book-term" data-go-hash="#textbook?book=' + bk.id + '"><strong>' + esc(bk.term) + ' →</strong><small>2024 修订 · ' + chCount + ' 章 + 综合实践<br>内置互动课件 ' + cnt + ' 个</small></button>';
      }
      return '<div class="mv-book-card">' +
        '<div class="mv-book-top"><div class="mv-book-cover b' + (gi + 7) + '"><small>义务教育教科书</small><strong>' + ['七', '八', '九'][gi] + '</strong><span>数学 · 人教版</span><small>2024 年修订</small></div>' +
        '<div class="mv-book-meta"><h3>' + ['七年级', '八年级', '九年级'][gi] + '</h3><p>人民教育出版社 · 主编 王长平</p><p>六三学制 · 上 / 下册体系</p><span class="mv-badge mv-b-ok" style="margin-top:6px;">官方章序已核验</span></div></div>' +
        '<div class="mv-book-terms">' + termBtn(b1) + termBtn(b2) + '</div></div>';
    }).join('');

    var domCards = domains.map(function (d, i) {
      var mods = window.MV_CATALOG.filter(function (c) { return c.domain === d.name; });
      return '<div class="mv-dom-card">' + domBgs[i] +
        '<div class="mv-dom-body">' +
          '<span class="mv-eyebrow" style="padding:5px 10px;font-size:11px;">0' + (i + 1) + ' · DOMAIN</span>' +
          '<h3>' + esc(d.name) + '</h3>' +
          '<div class="mv-dom-pills">' + (d.subs || []).slice(0, 5).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' +
          '<p>' + esc(d.desc || '') + '</p>' +
          (d.hasDedicatedModule === false ? '<p style="color:#FFD591;margin-bottom:14px;">说明：本领域依托跨领域建模情境与教材「综合与实践」活动开展，平台固定 14 个专属互动课件，不额外增设第 15 个模块。</p>' : '') +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
            (mods.length ? '<button type="button" class="mv-btn mv-btn-sm mv-btn-hero" data-go-hash="#explore?domain=' + encodeURIComponent(d.name) + '">进入 ' + mods.length + ' 个相关课件</button>' : '<button type="button" class="mv-btn mv-btn-sm mv-btn-hero" data-go-hash="#textbook?domain=' + encodeURIComponent(d.name) + '">查看教材建模活动</button>') +
            '<button type="button" class="mv-btn mv-btn-sm mv-btn-outline" data-go-hash="#textbook?sort=domain">按领域浏览教材</button>' +
          '</div>' +
        '</div></div>';
    }).join('');

    var flags = ['mv-10', 'mv-09', 'mv-07', 'mv-14'].map(function (id) {
      var c = catById(id);
      return '<div class="mv-flag-card">' +
        '<div class="mv-flag-prev" style="background:#FFFFFF;"><div data-flag-prev="' + id + '" style="position:absolute;inset:0;"></div></div>' +
        '<div class="mv-flag-body"><div class="mv-flag-tags">' +
          '<span class="mv-badge mv-b-ok">标杆课件 ' + c.num + '</span>' + window.MV_VERIFY_BADGE(c.verify) +
          '<span class="mv-badge" style="background:#EEF3FF;color:#2B5BC7;">' + esc(c.bookId === '9s' ? '九年级上册' : window.MV_GET_BOOK(c.bookId).name) + '</span></div>' +
        '<h3>' + esc(c.title) + '</h3><p>' + esc(c.goal.slice(0, 74)) + '…</p>' +
        '<div class="mv-flag-acts"><button type="button" class="mv-btn mv-btn-sm mv-btn-hero" data-go-course="' + c.id + '">立即进白板演示</button>' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-outline" data-go-lesson="' + c.id + '">生成配套教案</button></div></div></div>';
    }).join('');

    var allMods = window.MV_CATALOG.map(function (c) {
      var bk = window.MV_GET_BOOK(c.bookId), fav = ST.isFavCourse(c.id);
      return '<div class="mv-mod-card" style="margin-bottom:0;padding:14px;background:rgba(20,36,64,.85);border-color:rgba(120,165,240,.18);color:#F5F7FF;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;"><span style="color:#7FB2FF;font-weight:800;font-size:18px;">' + c.num + '</span>' + window.MV_VERIFY_BADGE(c.verify) + '</div>' +
        '<h3 style="color:#FFFFFF;font-size:15px;margin:0 0 6px;line-height:1.4;">' + esc(c.title) + '</h3>' +
        '<p style="color:rgba(245,247,255,.62);font-size:12px;margin:0 0 10px;line-height:1.6;">' + esc(bk ? bk.name : '') + ' · 第 ' + c.chapNum + ' 章<br>' + esc(c.domain) + '</p>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;"><button type="button" class="mv-btn mv-btn-xs mv-btn-hero" data-go-course="' + c.id + '">演示</button>' +
        '<button type="button" class="mv-btn mv-btn-xs mv-btn-outline" data-fav-toggle="' + c.id + '">' + (fav ? '★ 已藏' : '☆ 收藏') + '</button></div></div>';
    }).join('');

    el.innerHTML = '<div class="mv-home">' +
      '<section class="mv-hero" style="min-height:80vh;">' +
        '<div>' +
          '<span class="mv-eyebrow"><i></i>MATH VISION V6.0 · 人教版 2024 修订</span>' +
          '<h1>MATH VISION<span style="font-size:clamp(23px,2.05vw,35px);letter-spacing:0;margin-top:14px;">初中数学动态可视化教学平台</span></h1>' +
          '<p class="mv-hero-lead">面向初中数学课堂的 2D 动态规律实验室。14 个核心互动课件严格锚定 2024 年修订人教版六三学制章节，拖动即见规律，结论按师生模式遮挡；内嵌教材核验、本地教案生成与教师工作台，断网单文件也能完整授课。</p>' +
          '<div class="mv-hero-btns">' +
            '<button type="button" class="mv-btn mv-btn-hero" data-go-course="mv-10">立即演示一次函数 →</button>' +
            '<button type="button" class="mv-btn mv-btn-outline" data-go-hash="#textbook">进入教材中心</button>' +
            '<button type="button" class="mv-btn mv-btn-outline" data-go-hash="#workbench">教师工作台</button>' +
          '</div>' +
          '<div class="mv-hero-chips">' +
            '<span class="mv-hero-chip"><b>14 个</b>固定核心课件</span>' +
            '<span class="mv-hero-chip"><b>3 种</b>教材核验状态如实区分</span>' +
            '<span class="mv-hero-chip"><b>0 外链</b>纯自绘 SVG</span>' +
            '<span class="mv-hero-chip"><b>离线</b>双击单文件即运行</span>' +
          '</div>' +
        '</div>' +
        '<div style="border-radius:28px;padding:20px;background:linear-gradient(155deg, rgba(21,38,66,.9), rgba(11,21,40,.92));border:1px solid rgba(110,155,230,.22);box-shadow:0 30px 80px rgba(0,0,0,.4);position:relative;z-index:2;">' +
          '<div class="mv-hs-head"><div><b id="mv-hs-title" style="font-size:17px;">一次函数 y = kx + b</b><div style="font-size:12px;color:rgba(245,247,255,.55);margin-top:3px;" id="mv-hs-sub">拖动蓝色截距点与青色斜率点，或调节滑块</div></div><span class="mv-hs-live"><i></i>REAL-TIME MODEL</span></div>' +
          '<div class="mv-hs-tabs" role="tablist">' +
            '<button type="button" class="mv-hs-tab mv-on" data-hero-tab="0">一次函数</button>' +
            '<button type="button" class="mv-hs-tab" data-hero-tab="1">二次函数</button>' +
            '<button type="button" class="mv-hs-tab" data-hero-tab="2">可拖顶点三角形</button>' +
            '<button type="button" class="mv-hs-tab" data-hero-tab="3">勾股三正方形</button>' +
          '</div>' +
          '<div class="mv-hs-svg-wrap" id="mv-hs-stage"></div>' +
          '<div class="mv-hs-foot"><div class="mv-hs-controls" id="mv-hs-controls"></div>' +
            '<div style="display:flex;gap:8px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-outline" id="mv-hs-auto" aria-pressed="false">▶ 动态演示</button><button type="button" class="mv-btn mv-btn-xs mv-btn-hero" id="mv-hs-open-course">打开完整课件 →</button></div></div>' +
          '<p class="mv-hs-tip" id="mv-hs-tip">首屏静止，由教师决定何时演示；全部图形由纯函数模型实时计算。</p>' +
        '</div>' +
      '</section>' +

      '<div class="mv-metrics"><div class="mv-metrics-in">' +
        '<div class="mv-metric"><b>14</b><h3>个核心 2D 互动课件</h3><p>严格对应 2024 修订人教版，不做 3D、不扩充</p></div>' +
        '<div class="mv-metric"><b>7–9</b><h3>年级 · 六册同步</h3><p>六三学制人教版初中数学六册教材结构</p></div>' +
        '<div class="mv-metric"><b>4</b><h3>大课程领域</h3><p>数与代数、图形与几何、统计与概率、综合与实践</p></div>' +
        '<div class="mv-metric"><b>2D</b><h3>矢量模型驱动</h3><p>拖动实时重算，纯离线 SVG 不请求外部素材</p></div>' +
      '</div></div>' +

      '<section class="mv-sec mv-wrap"><div class="mv-sec-head"><div><div class="mv-sec-kicker">TEXTBOOK ALIGNMENT</div><h2 class="mv-sec-title">按 2024 修订教材章节精准定位</h2><p class="mv-sec-sub">六册官方章序与人教社结构表交叉核验，区分新版与旧版位置；页码与小节编号按三种核验状态如实呈现，绝不混用网上旧版电子资料。</p></div><button type="button" class="mv-btn mv-btn-outline" data-go-hash="#textbook">打开完整教材树 →</button></div>' +
        '<div class="mv-books-grid">' + gradeCards + '</div></section>' +

      '<section class="mv-sec mv-wrap"><div class="mv-sec-head"><div><div class="mv-sec-kicker">FOUR DOMAINS</div><h2 class="mv-sec-title">四大数学课程领域</h2><p class="mv-sec-sub">依据《义务教育数学课程标准（2022年版）》第四学段内容领域框架整理，形成结构化导航。</p></div></div>' +
        '<div class="mv-dom-grid">' + domCards + '</div></section>' +

      '<section class="mv-sec mv-wrap"><div class="mv-sec-head"><div><div class="mv-sec-kicker">FLAGSHIP MODULES</div><h2 class="mv-sec-title">四大标杆动态课件</h2><p class="mv-sec-sub">下方缩略图直接运行真实课件的模型与绘制引擎（非静态截图）。</p></div><button type="button" class="mv-btn mv-btn-outline mv-btn-sm" id="mv-flag-toggle" aria-pressed="false">⏸ 暂停缩略动画</button></div>' +
        '<div class="mv-flag-grid">' + flags + '</div></section>' +

      '<section class="mv-sec mv-wrap"><div class="mv-sec-head"><div><div class="mv-sec-kicker">ALL 14 MODULES</div><h2 class="mv-sec-title">全部 14 个核心模块</h2><p class="mv-sec-sub">点击任意模块直达独立专业白板页面；可按领域与核验状态在列表页进一步筛选。</p></div><button type="button" class="mv-btn mv-btn-outline" data-go-hash="#explore">筛选与搜索模块 →</button></div>' +
        '<div class="mv-all-grid">' + allMods + '</div></section>' +

      '<section class="mv-sec mv-wrap"><div class="mv-sec-head"><div><div class="mv-sec-kicker">WORKFLOW</div><h2 class="mv-sec-title">从备课到授课的四步闭环</h2></div></div>' +
        '<div class="mv-flow">' +
          '<button type="button" class="mv-flow-step" data-go-hash="#textbook"><div class="mv-flow-num">STEP 01</div><h3>定位与核验教材</h3><p>在教材中心选择册、章、小节，查看新版章序与核验状态，避免使用旧版章节号。</p><span class="mv-flow-arrow">进入教材中心 →</span></button>' +
          '<button type="button" class="mv-flow-step" data-go-hash="#explore"><div class="mv-flow-num">STEP 02</div><h3>白板互动演示</h3><p>进入独立课件页，学生模式先探究，教师模式揭示规律；5 步演示配合拖动与撤销。</p><span class="mv-flow-arrow">查看 14 个课件 →</span></button>' +
          '<button type="button" class="mv-flow-step" data-go-hash="#design"><div class="mv-flow-num">STEP 03</div><h3>生成与定制教案</h3><p>本地模板引擎按 40/45 分钟精确分配六环节，或在教师工作台 DIY 参数与练习题。</p><span class="mv-flow-arrow">打开教学设计 →</span></button>' +
          '<button type="button" class="mv-flow-step" data-go-hash="#workbench?tab=mistakes"><div class="mv-flow-num">STEP 04</div><h3>错题与资源沉淀</h3><p>答错自动进错题本，参数预设与观察记录存入资源中心；支持 JSON 备份与版本回滚。</p><span class="mv-flow-arrow">查看错题整理 →</span></button>' +
        '</div></section>' +

      '<div class="mv-wrap"><section class="mv-end">' +
        '<h2>一块白板，装下初中数学的规律之美</h2>' +
        '<p>MATH VISION 为单文件离线网页应用：无需安装服务器，双击 HTML 即可在教室电脑上运行。课堂修改保存在当前浏览器本地，支持随时导出 JSON 备份。</p>' +
        '<div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;"><button type="button" class="mv-btn mv-btn-hero" data-go-course="mv-09">体验勾股定理弦图拼图</button><button type="button" class="mv-btn mv-btn-outline" data-go-hash="#resources?tab=tests">查看真实测试与教材核验记录</button></div>' +
      '</section></div>' +
      '<footer class="mv-footer"><div>MATH VISION 初中数学动态可视化教学平台 · 教材版本：人民教育出版社 2024 年修订（主编：王长平，六三学制）</div>' +
      '<div>课标关联依据《义务教育数学课程标准（2022年版）》第四学段相关内容领域整理（非原文逐字引用）。全部几何、函数与统计图象均为代码自绘矢量 SVG，无外部图片、无语音朗读、不加载二维码。</div>' +
      '<div>本地数据保存在当前浏览器 localStorage，未连接云端或多人协作，清理浏览器缓存会导致本地修改丢失，请定期在资源中心导出 JSON 备份。</div></footer>' +
    '</div>';

    // 绑定 Hero 与动态缩略图
    var heroIdx = 0;
    var stopHero = initHeroPreview(0);
    el.querySelectorAll('[data-hero-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-hero-tab'));
        if (i === heroIdx) return;
        el.querySelectorAll('[data-hero-tab]').forEach(function (x) { x.classList.toggle('mv-on', x === b); });
        heroIdx = i;
        stopHero();
        stopHero = initHeroPreview(i);
      });
    });
    document.getElementById('mv-hs-open-course').addEventListener('click', function () {
      window.MV_APP.go(['#course=mv-10', '#course=mv-11', '#course=mv-06', '#course=mv-09'][heroIdx]);
    });
    onCleanup(function () { stopHero(); });

    // 4 标杆缩略动画（共享单一 rAF，离开时取消）
    var thumbObjs = [];
    ['mv-10', 'mv-09', 'mv-07', 'mv-14'].forEach(function (id) {
      var host = el.querySelector('[data-flag-prev="' + id + '"]');
      var c = catById(id), impl = window.MV_TYPES[c.type];
      host.innerHTML = '<div class="bd-stage" style="position:absolute;inset:0;width:100%;height:100%;margin:0;border:0;box-shadow:none;border-radius:0;background:#FFFFFF;"><svg class="mv-cv-svg"></svg></div>';
      var svg = host.querySelector('svg'), scene = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      svg.appendChild(scene);
      thumbObjs.push({ c: c, impl: impl, s: clone(impl.defaults), svg: svg, scene: scene, hmap: {} });
    });
    thumbObjs.forEach(function (o) {
      if (o.c.id === 'mv-09') o.s.pythMode = 'puzzle';
      if (o.c.id === 'mv-07') { o.s.congMode = 'overlap'; o.s.flip = false; }
    });
    var thumbRun = true, traf = 0, tStart = performance.now(), lastThumbDraw = 0;
    function drawThumbs(now) {
      traf = requestAnimationFrame(drawThumbs);
      if (!thumbRun || now - lastThumbDraw < 50) return;
      lastThumbDraw = now;
      var t = (now - tStart) / 1000;
      thumbObjs.forEach(function (o) {
        var s = o.s;
        if (o.c.id === 'mv-10') { s.k = Math.round((1.4 + 1.1 * Math.sin(t * 1.1)) * 10) / 10; s.b = Math.round((0.5 + 1.5 * Math.cos(t * 0.8)) * 10) / 10; }
        if (o.c.id === 'mv-09') { s.puzzleT = (Math.sin(t * 0.9 - Math.PI / 2) + 1) / 2; }
        if (o.c.id === 'mv-07') { s.tx = Math.round(((Math.sin(t * 1.3) + 1) * 1.3) * 10) / 10; s.ty = Math.round((Math.cos(t * 1.3) * 0.6) * 10) / 10; }
        if (o.c.id === 'mv-14') { s.n = Math.floor(((t * 260) % 1200)); if (s.n < 0) s.n = 0; }
        o.scene.textContent = '';
        var m = o.impl.model(s), b = o.impl.bounds(m, s);
        var fo = Object.assign({ pad: 36 }, o.impl.fitOpts ? o.impl.fitOpts(m, s) : {});
        var L = thumbFit(o.svg, b, fo, o.svg.parentElement);
        var sDraw = Object.assign({}, s, { _thumb: true, mode: 'student', showAnswer: false });
        try {
          var A = o.impl.axes ? o.impl.axes(o.scene, L, m, sDraw) : L;
          var ctx = { svg: o.svg, scene: o.scene, hmap: o.hmap, api: { getS: function () { return sDraw; }, set: function () { }, pushUndo: function () { }, model: function () { return m; }, toast: function () { } } };
          window.MV_DRAW._lblBoxes = []; o.impl.draw(ctx, L, A, m, sDraw);
          cleanThumbSvg(o.svg, o.scene, L);
        } catch (e) { }
      });
    }
    traf = requestAnimationFrame(drawThumbs);
    var ftBtn = document.getElementById('mv-flag-toggle');
    ftBtn.addEventListener('click', function () {
      thumbRun = !thumbRun;
      ftBtn.textContent = thumbRun ? '⏸ 暂停缩略动画' : '▶ 继续缩略动画';
      ftBtn.setAttribute('aria-pressed', thumbRun ? 'false' : 'true');
      if (thumbRun) tStart = performance.now();
    });
    onCleanup(function () { cancelAnimationFrame(traf); });
  }

  // 首页 4 个 Hero 预览：一次只实例化当前选中的一个
  function initHeroPreview(idx) {
    var stage = document.getElementById('mv-hs-stage');
    var ctrl = document.getElementById('mv-hs-controls');
    ctrl.innerHTML = '';
    var autoBtnInit = document.getElementById('mv-hs-auto');
    if (autoBtnInit) { autoBtnInit.textContent = '▶ 动态演示'; autoBtnInit.setAttribute('aria-pressed', 'false'); }
    var tip = document.getElementById('mv-hs-tip');
    var title = document.getElementById('mv-hs-title'), sub = document.getElementById('mv-hs-sub');
    var autoBtn = document.getElementById('mv-hs-auto');
    stage.innerHTML = '<svg class="mv-hs-svg" preserveAspectRatio="xMidYMid meet"></svg>';
    var svg = stage.querySelector('svg');

    var st, drawFn, boundsFn, raf = 0, auto = false, t0 = performance.now(), cleanups = [], active = true;
    function ns(tag, attrs, parent) {
      var e = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
      (parent || svg).appendChild(e); return e;
    }
    function drawGrid(L, bnds) {
      var x0 = Math.floor(bnds[0]), x1 = Math.ceil(bnds[2]), y0 = Math.floor(bnds[1]), y1 = Math.ceil(bnds[3]);
      for (var x = x0; x <= x1; x++) {
        ns('line', { x1: L.X(x), y1: L.Y(y0), x2: L.X(x), y2: L.Y(y1), stroke: x === 0 ? 'rgba(180,210,255,.55)' : 'rgba(130,165,225,.12)', 'stroke-width': x === 0 ? 1.8 : 1 });
      }
      for (var y = y0; y <= y1; y++) {
        ns('line', { x1: L.X(x0), y1: L.Y(y), x2: L.X(x1), y2: L.Y(y), stroke: y === 0 ? 'rgba(180,210,255,.55)' : 'rgba(130,165,225,.12)', 'stroke-width': y === 0 ? 1.8 : 1 });
      }
      var T = 'font:600 13px sans-serif; fill:#8FA5C8;';
      ns('text', { x: L.X(x1) - 10, y: L.Y(0) - 10, style: T }, svg).textContent = 'x';
      ns('text', { x: L.X(0) + 12, y: L.Y(y1) + 16, style: T }, svg).textContent = 'y';
      ns('text', { x: L.X(0) - 16, y: L.Y(0) + 20, style: T }, svg).textContent = 'O';
    }
    function pill(cx, cy, text, color, bg) {
      var w = text.length * 13 + 20;
      ns('rect', { x: cx - w / 2, y: cy - 15, width: w, height: 26, rx: 8, fill: bg || 'rgba(6,13,28,.88)', stroke: color || '#53D5D0', 'stroke-opacity': '0.4' });
      var t = ns('text', { x: cx, y: cy + 4, 'text-anchor': 'middle', style: 'font:700 13px sans-serif; fill:' + (color || '#FFFFFF') + ';' });
      t.textContent = text;
    }
    function makeDot(cx, cy, color, r, onDrag) {
      var g = ns('g', { style: 'cursor:grab;' });
      ns('circle', { cx: cx, cy: cy, r: r + 10, fill: color, 'fill-opacity': '0.16' }, g);
      ns('circle', { cx: cx, cy: cy, r: r, fill: color, stroke: '#081426', 'stroke-width': 2.5 }, g);
      ns('circle', { cx: cx, cy: cy, r: r + 12, fill: 'transparent', class: 'mv-drag' }, g);
      var cHandle = g;
      cHandle.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (auto) setAuto(false);
        var L = window.__hsL;
        function mv(ev) {
          var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
          var p = pt.matrixTransform(svg.getScreenCTM().inverse());
          onDrag(p.x, p.y, L);
          render();
        }
        function up() { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); }
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      });
      return cHandle;
    }
    function sliderRow(label, min, max, step, val, cb, color) {
      var wrap = document.createElement('label'); wrap.className = 'mv-hs-ctrl';
      var b = document.createElement('b'); b.textContent = FN(val, 2);
      var inp = document.createElement('input'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = val;
      if (color) inp.style.accentColor = color;
      wrap.appendChild(document.createTextNode(label)); wrap.appendChild(inp); wrap.appendChild(b);
      inp.addEventListener('input', function () { if (auto) setAuto(false); var v = Number(inp.value); b.textContent = FN(v, step < 0.1 ? 2 : 1); cb(v); render(); });
      ctrl.appendChild(wrap);
      return { inp: inp, b: b };
    }

    function render() {
      if (!active) return;
      svg.textContent = '';
      var bnds = boundsFn();
      var L = fit(svg, bnds, { pad: 44, yUp: true });
      window.__hsL = L;
      drawFn(L, bnds);
    }
    function setAuto(v) {
      auto = !!v;
      autoBtn.textContent = auto ? '⏸ 暂停演示' : '▶ 动态演示';
      autoBtn.setAttribute('aria-pressed', auto ? 'true' : 'false');
      if (auto) { t0 = performance.now(); loop(); } else cancelAnimationFrame(raf);
    }
    function loop() {
      if (!auto || !active) return;
      raf = requestAnimationFrame(loop);
      var t = (performance.now() - t0) / 1000;
      if (st._tick) st._tick(t);
      render();
      st._syncCtrl && st._syncCtrl();
    }

    if (idx === 0) {
      st = { k: 1.2, b: 1 };
      title.textContent = '一次函数 y = kx + b'; sub.textContent = '拖动蓝色截距点与青色斜率点，或调节滑块';
      var s1 = sliderRow('斜率 k', -3, 3, 0.1, st.k, function (v) { st.k = v; });
      var s2 = sliderRow('截距 b', -4, 4, 0.2, st.b, function (v) { st.b = v; });
      st._syncCtrl = function () { s1.inp.value = st.k; s1.b.textContent = FN(st.k, 1); s2.inp.value = st.b; s2.b.textContent = FN(st.b, 1); };
      st._tick = function (t) { st.k = Math.round((1.3 + 1.3 * Math.sin(t)) * 10) / 10; st.b = Math.round((1.6 * Math.cos(t * 0.7)) * 10) / 10; };
      boundsFn = function () { return [-7, -4.2, 7, 4.2]; };
      drawFn = function (L, bn) {
        drawGrid(L, bn);
        var f = function (x) { return st.k * x + st.b; };
        var xa = bn[0] - 1, xb = bn[2] + 1;
        // 裁剪线段到 y 边界
        var segPts = [];
        for (var xx = -20; xx <= 20.001; xx += 0.1) {
          var yy = f(xx);
          if (yy >= bn[1] - 0.3 && yy <= bn[3] + 0.3 && xx >= bn[0] - 0.3 && xx <= bn[2] + 0.3) segPts.push([L.X(xx), L.Y(yy)]);
        }
        if (segPts.length > 1) {
          ns('polyline', { points: segPts.map(function (p) { return p.join(','); }).join(' '), fill: 'none', stroke: '#4D8DFF', 'stroke-width': 4, 'stroke-linecap': 'round' });
        }
        // 斜率直角小三角
        var xA = -2, yA = f(xA), xB = 0, yB = f(xB);
        ns('path', { d: 'M' + L.X(xA) + ' ' + L.Y(yA) + ' L' + L.X(xB) + ' ' + L.Y(yA) + ' L' + L.X(xB) + ' ' + L.Y(yB) + ' Z', fill: 'rgba(83,213,208,0.12)', stroke: 'rgba(83,213,208,.55)', 'stroke-dasharray': '4 4' });
        pill(L.X(xA + 1), L.Y(yA) + 24, 'Δx = 2', '#8FE3DF');
        pill(L.X(xB) + 46, L.Y((yA + yB) / 2), 'Δy = 2k = ' + FN(2 * st.k, 1), '#8FE3DF');
        // 截距点 (0,b)
        makeDot(L.X(0), L.Y(st.b), '#4D8DFF', 8, function (px, py, LL) { st.b = Math.max(-4, Math.min(4, Math.round(((L.Y(0) - py) / (L.Y(0) - L.Y(1))) * 10) / 10)); st._syncCtrl(); });
        pill(L.X(0) + 74, L.Y(st.b) - 24, 'b = ' + FN(st.b, 1), '#9CC5FF');
        // 斜率点 (2, 2k+b)
        makeDot(L.X(2), L.Y(f(2)), '#53D5D0', 8, function (px, py) { var yv = (L.Y(0) - py) / (L.Y(0) - L.Y(1)); st.k = Math.max(-3, Math.min(3, Math.round(((yv - st.b) / 2) * 20) / 20)); st._syncCtrl(); });
        pill(L.X(2) + 78, L.Y(f(2)) + 22, 'k = ' + FN(st.k, 2), '#8FE3DF');
        var xint = Math.abs(st.k) < 1e-6 ? null : -st.b / st.k;
        if (xint != null && Math.abs(xint) <= bn[2] - 0.3) {
          ns('circle', { cx: L.X(xint), cy: L.Y(0), r: 5, fill: '#FFB36B', stroke: '#0A1426', 'stroke-width': 2 });
        }
        tip.textContent = '当前解析式：y = ' + FN(st.k, 2) + 'x + ' + FN(st.b, 2) + '　｜　' + (st.k > 0.01 ? 'y 随 x 增大而增大（从左往右上升）' : st.k < -0.01 ? 'y 随 x 增大而减小（从左往右下降）' : 'k = 0：常值函数，不是一次函数') + (xint != null ? '　｜　与 x 轴交于 x ≈ ' + FN(xint, 2) : '');
      };
    } else if (idx === 1) {
      st = { a: 0.8, h: 1, k: -2 };
      title.textContent = '二次函数 y = ax² + bx + c'; sub.textContent = '拖动紫色顶点改顶点坐标，调节 a 看开口宽窄与方向';
      var sA = sliderRow('二次项系数 a', -2, 2, 0.1, st.a, function (v) { st.a = v; });
      var sC = sliderRow('常数项偏移', -3, 3, 0.5, 0, function (v) { st.k = Math.max(-3, Math.min(3, st.k + (v - st._lastOff || 0))); st._lastOff = v; });
      st._syncCtrl = function () { sA.inp.value = st.a; sA.b.textContent = FN(st.a, 1); };
      st._tick = function (t) { st.a = Math.round((1.1 + 0.8 * Math.sin(t * 1.2)) * 10) / 10; st.h = Math.round((1.6 * Math.cos(t * 0.9)) * 10) / 10; st.k = Math.round((-1.2 + 1.4 * Math.sin(t * 0.6)) * 10) / 10; };
      boundsFn = function () { return [-6.5, -4, 6.5, 4.2]; };
      drawFn = function (L, bn) {
        drawGrid(L, bn);
        var a = st.a, h = st.h, b = -2 * a * h, c = st.k - a * h * h;
        var f = function (x) { return a * x * x + b * x + c; };
        ns('line', { x1: L.X(h), y1: L.Y(bn[3]), x2: L.X(h), y2: L.Y(bn[1]), stroke: 'rgba(183,164,255,.6)', 'stroke-dasharray': '6 5', 'stroke-width': 2 });
        var pts = [];
        for (var x = bn[0] - 1; x <= bn[2] + 1; x += 0.06) { var y = f(x); if (y > bn[1] - 1.5 && y < bn[3] + 1.5) pts.push(L.X(x) + ',' + L.Y(y)); }
        ns('polyline', { points: pts.join(' '), fill: 'none', stroke: '#B7A4FF', 'stroke-width': 4.5, 'stroke-linecap': 'round' });
        // 与 x 轴交点
        var disc = b * b - 4 * a * c;
        if (Math.abs(a) > 1e-6 && disc >= 0) {
          var sq = Math.sqrt(disc), r1 = (-b - sq) / (2 * a), r2 = (-b + sq) / (2 * a);
          [r1, r2].forEach(function (rx) { if (Math.abs(rx) < bn[2] - 0.2) { ns('circle', { cx: L.X(rx), cy: L.Y(0), r: 5, fill: '#53D5D0', stroke: '#081426', 'stroke-width': 2 }); } });
        }
        makeDot(L.X(h), L.Y(st.k), '#B7A4FF', 9, function (px, py) {
          st.h = Math.max(-4, Math.min(4, Math.round(((px - L.X(0)) / (L.X(1) - L.X(0))) * 4) / 4));
          st.k = Math.max(-3.5, Math.min(3.8, Math.round(((L.Y(0) - py) / (L.Y(0) - L.Y(1))) * 4) / 4));
          st._syncCtrl();
        });
        pill(L.X(h) + 96, L.Y(st.k) - 24, '顶点 (' + FN(h, 1) + ', ' + FN(st.k, 1) + ')', '#E3D9FF');
        tip.textContent = '当前解析式：y = ' + FN(a, 2) + 'x² ' + (b >= 0 ? '+ ' : '− ') + FN(Math.abs(b), 2) + 'x ' + (c >= 0 ? '+ ' : '− ') + FN(Math.abs(c), 2) + '　｜　' + (Math.abs(a) < 1e-6 ? 'a = 0：退化为直线（非二次函数）' : (a > 0 ? '开口向上，有最小值' : '开口向下，有最大值') + '，对称轴 x = ' + FN(h, 2));
      };
    } else if (idx === 2) {
      st = { A: [-3.6, -2], B: [3.6, -2], C: [0.9, 2.8] };
      title.textContent = '可拖顶点三角形'; sub.textContent = '直接拖动 A、B、C 三个顶点，内角和与边角关系实时计算';
      ['锐角预设', '直角预设', '钝角预设', '近共线'].forEach(function (lab, bi) {
        var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mv-btn mv-btn-xs ' + (bi === 3 ? 'mv-btn-outline' : 'mv-btn-hero'); btn.textContent = lab;
        btn.addEventListener('click', function () {
          if (auto) setAuto(false);
          if (bi === 0) Object.assign(st, { A: [-3.4, -2], B: [3.4, -2], C: [0.3, 3] });
          if (bi === 1) Object.assign(st, { A: [-3, -2], B: [3, -2], C: [-3, 2.8] });
          if (bi === 2) Object.assign(st, { A: [-3.6, -2], B: [3.4, -2], C: [-2.9, 1.3] });
          if (bi === 3) Object.assign(st, { A: [-4, -2], B: [4, -2], C: [0.2, -1.92] });
          render();
        });
        ctrl.appendChild(btn);
      });
      st._tick = function (t) { st.C = [Math.round((2.8 * Math.cos(t * 0.9)) * 20) / 20, Math.round((1.5 + 1.5 * Math.sin(t * 1.3)) * 20) / 20]; };
      boundsFn = function () { return [-6.2, -3.8, 6.2, 4.2]; };
      drawFn = function (L, bn) {
        drawGrid(L, bn);
        var m = MC.modelTriang(st);
        var P = [st.A, st.B, st.C].map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
        ns('polygon', { points: P.map(function (p) { return p.join(','); }).join(' '), fill: 'rgba(77,141,255,.24)', stroke: '#6FA5FF', 'stroke-width': 3.5, 'stroke-linejoin': 'round' });
        // 内角弧
        [['A', 0, P[1], P[2], '#53D5D0'], ['B', 1, P[2], P[0], '#7FB2FF'], ['C', 2, P[0], P[1], '#B7A4FF']].forEach(function (it) {
          var V = P[it[1]], v1 = [it[2][0] - V[0], it[2][1] - V[1]], v2 = [it[3][0] - V[0], it[3][1] - V[1]];
          var l1 = Math.hypot(v1[0], v1[1]) || 1, l2 = Math.hypot(v2[0], v2[1]) || 1, r = 30;
          var q1 = [V[0] + v1[0] / l1 * r, V[1] + v1[1] / l1 * r], q2 = [V[0] + v2[0] / l2 * r, V[1] + v2[1] / l2 * r];
          var a1 = Math.atan2(v1[1], v1[0]), a2 = Math.atan2(v2[1], v2[0]), da = a2 - a1;
          while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
          ns('path', { d: 'M' + q1[0] + ' ' + q1[1] + ' A' + r + ' ' + r + ' 0 0 ' + (da > 0 ? 1 : 0) + ' ' + q2[0] + ' ' + q2[1], fill: 'none', stroke: it[4], 'stroke-width': 2.4 });
          var midA = a1 + da / 2;
          var tx = V[0] + Math.cos(midA) * 56, ty = V[1] + Math.sin(midA) * 56;
          var lt = ns('text', { x: tx, y: ty + 5, 'text-anchor': 'middle', style: 'font:700 14px sans-serif; fill:#FFFFFF;' }); lt.textContent = FN(m.angles[it[0]], 1) + '°';
        });
        ['A', 'B', 'C'].forEach(function (k, i) {
          makeDot(P[i][0], P[i][1], i === 2 ? '#53D5D0' : '#4D8DFF', 8, function (px, py) {
            var x = ((px - L.X(0)) / (L.X(1) - L.X(0))), y = ((L.Y(0) - py) / (L.Y(0) - L.Y(1)));
            st[k] = [Math.max(-5.6, Math.min(5.6, Math.round(x * 10) / 10)), Math.max(-3.3, Math.min(3.6, Math.round(y * 10) / 10))];
          });
          pill(P[i][0], P[i][1] - 32, k, '#FFFFFF');
        });
        tip.textContent = m.degenerate ? '提示：当前三点接近或处于同一直线，三角形退化（面积为 0）。拖开一个顶点即可恢复。' : '内角和 ∠A+∠B+∠C = ' + FN(m.sumAngle, 2) + '°　｜　类型：' + m.angleKind + ' · ' + m.sideKind + '　｜　周长 ' + FN(m.perimeter, 2) + '，面积 ' + FN(m.area, 2);
      };
    } else {
      st = { a: 3, b: 4 };
      title.textContent = '勾股定理三正方形'; sub.textContent = '拖动调节直角边 a、b，观察三个正方形面积关系';
      var pa = sliderRow('直角边 a', 1.5, 5, 0.1, st.a, function (v) { st.a = v; }, '#4D8DFF');
      var pb = sliderRow('直角边 b', 1.5, 5, 0.1, st.b, function (v) { st.b = v; }, '#53D5D0');
      st._syncCtrl = function () { pa.inp.value = st.a; pa.b.textContent = FN(st.a, 1); pb.inp.value = st.b; pb.b.textContent = FN(st.b, 1); };
      st._tick = function (t) { st.a = Math.round((3.2 + 1.4 * Math.sin(t * 1.1)) * 10) / 10; st.b = Math.round((3.5 + 1.3 * Math.cos(t * 0.9)) * 10) / 10; };
      boundsFn = function () {
        var m = MC.modelPyth(st), all = m.sqA.concat(m.sqB, m.sqC);
        var xs = all.map(function (p) { return p[0]; }), ys = all.map(function (p) { return p[1]; });
        var x0 = Math.min.apply(null, xs) - 0.9, x1 = Math.max.apply(null, xs) + 0.9, y0 = Math.min.apply(null, ys) - 0.9, y1 = Math.max.apply(null, ys) + 0.9;
        return [x0, y0, x1, y1];
      };
      drawFn = function (L, bn) {
        drawGrid(L, bn);
        var m = MC.modelPyth(st);
        function sqPoly(pts, fill, stroke) {
          var pp = pts.map(function (p) { return L.X(p[0]) + ',' + L.Y(p[1]); }).join(' ');
          ns('polygon', { points: pp, fill: fill, stroke: stroke, 'stroke-width': 3 });
          var c = MC.polyCentroid(pts); return [L.X(c[0]), L.Y(c[1])];
        }
        var ca = sqPoly(m.sqA, 'rgba(77,141,255,.32)', '#6FA5FF');
        var cb = sqPoly(m.sqB, 'rgba(83,213,208,.30)', '#53D5D0');
        var cc = sqPoly(m.sqC, 'rgba(183,164,255,.36)', '#B7A4FF');
        // 直角三角形
        ns('polygon', { points: [[L.X(0), L.Y(0)], [L.X(st.a), L.Y(0)], [L.X(0), L.Y(st.b)]].map(function (p) { return p.join(','); }).join(' '), fill: 'rgba(255,255,255,.12)', stroke: '#FFFFFF', 'stroke-width': 3 });
        var u = L.X(1) - L.X(0);
        ns('polyline', { points: (L.X(0) + 12) + ',' + L.Y(0) + ' ' + (L.X(0) + 12) + ',' + (L.Y(0) - 12) + ' ' + L.X(0) + ',' + (L.Y(0) - 12), fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2 });
        pill(ca[0], ca[1], 'a² = ' + FN(m.a2, 1), '#B9D4FF');
        pill(cb[0], cb[1], 'b² = ' + FN(m.b2, 1), '#8FE3DF');
        pill(cc[0], cc[1], 'c² = ' + FN(m.c2, 1), '#E3D9FF');
        pill(L.X(st.a / 2), L.Y(0) - 22, 'a = ' + FN(st.a, 1), '#B9D4FF');
        pill(L.X(0) - 42, L.Y(st.b / 2), 'b = ' + FN(st.b, 1), '#8FE3DF');
        tip.textContent = '直角边 a = ' + FN(st.a, 2) + '，b = ' + FN(st.b, 2) + '，斜边 c = ' + FN(Math.sqrt(m.c2), 2) + '　｜　面积验证：' + FN(m.a2, 2) + ' + ' + FN(m.b2, 2) + ' = ' + FN(m.a2 + m.b2, 2) + ' = c²';
      };
    }

    render();
    autoBtn.onclick = function () { setAuto(!auto); };
    return function cleanupHero() {
      active = false;
      auto = false;
      cancelAnimationFrame(raf);
      cleanups.forEach(function (f) { f(); });
    };
  }

  /* ==================== 2. 教材中心 ==================== */
  var tbQuizAns = {};
  function parseTBParams(params) {
    var st = {
      book: params.book || '7s',
      sort: params.sort === 'domain' ? 'domain' : 'order',
      verify: ['all', 'ok', 'pending', 'unverified'].indexOf(params.verify) >= 0 ? params.verify : 'all',
      chap: params.chap || '',
      sec: params.sec || '',
      mod: params.mod || '',
      domain: params.domain || '',
      rtab: ['course', 'lesson', 'quiz', 'fav', 'std'].indexOf(params.rtab) >= 0 ? params.rtab : 'course'
    };
    if (!window.MV_GET_BOOK(st.book)) st.book = '7s';
    // 若未显式给 chap，默认选中该册第一个含内置模块的章或第 1 章
    if (!st.chap && !st.mod) {
      var bk = window.MV_GET_BOOK(st.book);
      var firstMod = window.MV_CATALOG.filter(function (c) { return c.bookId === bk.id && st.verify !== 'all' ? (st.verify === c.verify || st.verify === 'all') : true; })[0];
      st.chap = firstMod ? String(firstMod.chapNum) : (bk.chapters[0] && String(bk.chapters[0].key));
    }
    return st;
  }
  function tbHashOf(st) {
    var q = [];
    if (st.book !== '7s') q.push('book=' + st.book);
    if (st.sort !== 'order') q.push('sort=' + st.sort);
    if (st.verify !== 'all') q.push('verify=' + st.verify);
    if (st.chap) q.push('chap=' + encodeURIComponent(st.chap));
    if (st.sec) q.push('sec=' + encodeURIComponent(st.sec));
    if (st.mod) q.push('mod=' + encodeURIComponent(st.mod));
    if (st.domain) q.push('domain=' + encodeURIComponent(st.domain));
    if (st.rtab !== 'course') q.push('rtab=' + st.rtab);
    return '#textbook' + (q.length ? '?' + q.join('&') : '');
  }

  function renderTextbook(el, params, opts) {
    params = params || {};
    var st = opts && opts.keepLocal ? (el._tbState || parseTBParams(params)) : parseTBParams(params);
    el._tbState = st;

    function syncUrl() { try { history.replaceState(null, '', tbHashOf(st)); } catch (e) { } }
    if (!opts || opts.replaceUrl !== false) syncUrl();

    var books = window.TEXTBOOK_BOOKS;
    var book = window.MV_GET_BOOK(st.book);
    var chap = null;
    if (st.chap) {
      chap = book.chapters.filter(function (ch) { return String(ch.key) === String(st.chap) || String(ch.num) === String(st.chap); })[0] || null;
      if (chap && st.chap !== String(chap.key)) st.chap = String(chap.key);
    }

    function matchModToChap(c, ch) {
      if (c.bookId !== book.id) return false;
      if (c.chapNum === ch.num) return true;
      return (c.secCodes || []).some(function (sc) { return Number(String(sc).split('.')[0]) === ch.num; });
    }
    function passVerify(c) { return st.verify === 'all' || c.verify === st.verify; }

    // 左树 HTML
    var leftTree = '';
    if (st.sort === 'order') {
      leftTree = books.map(function (bk, bi) {
        var open = bk.id === book.id || (!params.book && !st.chap && bi === 0);
        // 保留已展开状态
        el._tbOpenBooks = el._tbOpenBooks || { '7s': true, '7x': true, '8s': true, '8x': true, '9s': true, '9x': true };
        var isOpen = el._tbOpenBooks[bk.id] !== undefined ? el._tbOpenBooks[bk.id] : open;
        var rows = bk.chapters.map(function (ch) {
          var mCount = window.MV_CATALOG.filter(function (c) { return matchModToChap(c, ch) && passVerify(c); }).length;
          // mCount 仅限当前册过滤
          var directM = window.MV_CATALOG.filter(function (c) { return c.bookId === bk.id && (c.chapNum === ch.num || (c.secCodes || []).some(function (sc) { return Number(String(sc).split('.')[0]) === ch.num; })) && passVerify(c); }).length;
          var sel = bk.id === book.id && String(ch.key) === String(st.chap || '');
          var secHtml = '';
          if (sel && ch.sections && ch.sections.length) {
            secHtml = '<div class="mv-tree-children">' + ch.sections.map(function (s) {
              var sSel = st.sec === s.code;
              return '<div class="mv-tree-row' + (sSel ? ' mv-sel' : '') + '" style="padding:0;"><button type="button" class="mv-tree-btn" style="font-size:12px;padding:5px 6px;" data-tb-sec="' + esc(s.code) + '" data-tb-book="' + bk.id + '" data-tb-chap="' + ch.key + '"><span>' + esc(s.code + ' ' + s.title) + '</span></button></div>';
            }).join('') + '</div>';
          }
          return '<div class="mv-tree-group" style="margin-bottom:1px;"><div class="mv-tree-row' + (sel ? ' mv-sel' : '') + '">' +
            '<button type="button" class="mv-tree-btn" data-tb-ch="' + ch.key + '" data-tb-book="' + bk.id + '" title="' + esc(ch.label) + '">' +
              '<span>' + (ch.kind === 'practice' ? '◇ ' : '') + esc(ch.kind === 'practice' ? ch.name : ('第' + ch.num + '章 ' + ch.name)) + '</span>' +
              (directM ? '<span class="mv-tree-tag" style="background:#E3EEFF;color:#1D4FD1;">' + directM + ' 课件</span>' : (ch.kind === 'practice' ? '<span class="mv-tree-tag">活动</span>' : '')) +
            '</button></div>' + secHtml + '</div>';
        }).join('');
        return '<div class="mv-tree-group" style="margin-bottom:6px;">' +
          '<div class="mv-tree-row' + (st.sort === 'order' && bk.id === book.id ? '' : '') + '" style="background:#F2F6FC;margin-bottom:2px;">' +
            '<button type="button" class="mv-tree-tog" data-tb-togbook="' + bk.id + '" aria-expanded="' + isOpen + '">' + (isOpen ? '▾' : '▸') + '</button>' +
            '<button type="button" class="mv-tree-btn" data-tb-selectbook="' + bk.id + '"><strong style="font-size:13px;">' + esc(bk.name) + '</strong><span class="mv-tree-tag">2024 修订</span></button>' +
          '</div>' +
          (isOpen ? '<div style="padding:2px 0 4px 8px;">' + rows + '</div>' : '') + '</div>';
      }).join('');
    } else {
      var dNames = ['数与代数', '图形与几何', '统计与概率', '综合与实践'];
      leftTree = dNames.map(function (dn, i) {
        var mods = window.MV_CATALOG.filter(function (c) { return c.domain === dn && passVerify(c); });
        return '<div class="mv-tree-group"><div class="mv-tree-row" style="background:#F2F6FC;margin-bottom:3px;"><div class="mv-tree-btn"><strong>' + esc(dn) + '</strong><span class="mv-tree-tag">' + mods.length + ' 课件</span></div></div>' +
          (mods.length ? mods.map(function (c) {
            var sel = st.mod === c.id;
            return '<div class="mv-tree-row' + (sel ? ' mv-sel' : '') + '"><button type="button" class="mv-tree-btn" data-tb-mod="' + c.id + '"><span>' + c.num + ' ' + esc(c.shortTitle) + '</span>' + window.MV_VERIFY_BADGE(c.verify) + '</button></div>';
          }).join('') : '<div style="font-size:12px;color:#8A98AC;padding:6px 12px;">当前核验筛选条件下本领域暂无内置模块</div>') + '</div>';
      }).join('');
    }

    // 中栏内容
    var centerHtml = '';
    var activeMod = st.mod ? window.MV_GET_DEF(st.mod) : null;
    if (activeMod && activeMod.isCustom) activeMod = null;
    if (activeMod && activeMod.isCustom) activeMod = null;
    // 若 st.mod 指向内置模块，以关联模块详情为主
    var ctxModule = activeMod && !activeMod.isCustom ? (catById(st.mod) || null) : null;

    if (st.sort === 'domain' && !chap && !ctxModule) {
      centerHtml = '<div class="mv-chap-banner" style="background:#F2F7FF;border-radius:14px;padding:14px 16px;margin-bottom:14px;"><h3 style="margin:0 0 6px;font-size:19px;color:#172B4C;">按四大课程领域浏览内置互动模块</h3><p style="margin:0;font-size:13px;color:#4B5F7B;">当前展示平台固定 14 个课件在课标四大领域下的分布；点击左侧任意模块可在右栏查看课件、教案、练习、收藏与课标关联。</p></div>' +
        ['数与代数', '图形与几何', '统计与概率', '综合与实践'].map(function (dn) {
          var ms = window.MV_CATALOG.filter(function (c) { return c.domain === dn && passVerify(c); });
          return '<div style="margin-bottom:18px;"><div class="mv-c-sec-t"><span>' + esc(dn) + '（' + ms.length + ' 个）</span></div>' +
            (ms.length ? ms.map(function (c) { return moduleCardHtml(c, { preview: false }); }).join('') : '<div class="mv-empty" style="padding:14px;">平台未为该领域单独扩充课件，保持固定 14 模块总数。</div>') + '</div>';
        }).join('');
    } else if (ctxModule) {
      // 已点选具体模块：中栏展示该模块所在章定位 + 完整课件卡
      var mcBk = window.MV_GET_BOOK(ctxModule.bookId);
      var mcCh = mcBk.chapters.filter(function (ch) { return ch.num === ctxModule.chapNum || (ctxModule.secCodes || []).some(function (sc) { return Number(String(sc).split('.')[0]) === ch.num; }); })[0];
      centerHtml = buildModuleCenterBlock(ctxModule, mcBk, mcCh, st);
      if (chap && chap !== mcCh) {
        centerHtml += '<div class="mv-note-bar" style="margin-top:10px;">左侧仍选中了「' + esc(book.name + ' ' + chap.label) + '」。点击下方按钮返回该章全部内容：<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-tb-backchap="' + esc(chap.key) + '">回到 ' + esc(chap.label) + '</button></div>';
      }
    } else if (chap) {
      centerHtml = buildChapterCenter(chap, book, st, passVerify);
    } else {
      var bkMods = window.MV_CATALOG.filter(function (c) { return c.bookId === book.id && !c.isCustom; });
      var cntOk = bkMods.filter(function (c) { return c.verify === 'ok'; }).length, cntPd = bkMods.filter(function (c) { return c.verify === 'pending'; }).length, cntUv = bkMods.filter(function (c) { return c.verify === 'unverified'; }).length;
      centerHtml = '<div class="mv-chap-banner" style="background:#F2F7FF;border:1px solid #DCE9FF;border-radius:14px;padding:16px 18px;margin-bottom:14px;">' +
        '<h3 style="margin:0 0 8px;font-size:19px;color:#172B4C;">' + esc(book.name) + ' · 全册章节目录与课件导览</h3>' +
        '<p style="margin:0;font-size:13px;color:#4B5F7B;line-height:1.65;">当前展示<b>人教版（2024 年修订）六三学制</b>本册结构。平台严格区分新旧版章节序号；本册章节数、章标题取自官方教材结构表，<b>小节起始页未核验处不作编造</b>。请点击任一章节进入详情，或在左树点选具体小节。</p>' +
        '<div style="margin-top:10px;font-size:13px;color:#33465F;">本册关联内置课件 ' + bkMods.length + ' 个：已核验 ' + cntOk + '　待复核 ' + cntPd + '　待核验 ' + cntUv + '</div></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:12px;">' + book.chapters.map(function (ch) {
          var ms = window.MV_CATALOG.filter(function (c) { return matchModToChap(c, ch) && passVerify(c); });
          var kindTag = ch.kind === 'practice' ? '综合与实践' : ('第 ' + ch.num + ' 章');
          return '<div class="mv-right-item" style="background:#FFFFFF;border:1px solid #E4ECF8;padding:12px 14px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;"><strong style="font-size:15px;">' + esc(ch.label) + '</strong><span class="mv-tree-tag">' + esc(kindTag) + '</span></div>' +
            '<div style="font-size:12px;color:#5B6B82;margin-top:5px;">小节/条目 ' + ((ch.sections || []).length) + ' 个' + (ch.pageNote ? ' · ' + esc(ch.pageNote) : '') + '</div>' +
            '<div style="margin-top:8px;">' + (ms.length ? ms.map(function (c) { return '<span style="display:inline-block;margin:0 6px 4px 0;font-size:12px;">' + window.MV_VERIFY_BADGE(c.verify) + ' ' + esc(c.shortTitle) + '</span>'; }).join('') : '<span style="font-size:12px;color:#7A889C;">本章节下无独立专属课件（可在“按领域”浏览通用模块）</span>') + '</div>' +
            '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" style="margin-top:9px;" data-tb-ch="' + esc(ch.key) + '" data-tb-book="' + book.id + '">查看本章详情与小节 →</button></div>';
        }).join('') + '</div>';
    }

    // 右栏
    var rightHtml = '';
    var favs = ST.getFavs();
    if (st.rtab === 'course') {
      if (ctxModule) {
        rightHtml = '<div class="mv-right-item"><strong>' + esc(ctxModule.title) + '</strong><br>' + esc(ctxModule.goal) + '</div>' +
          '<div class="mv-note-bar">核验状态：' + window.MV_VERIFY_BADGE(ctxModule.verify) + '<br>' + esc(ctxModule.pageNote || '') + '</div>' +
          '<button type="button" class="mv-btn mv-btn-primary" style="width:100%;margin-bottom:8px;" data-go-course="' + ctxModule.id + '">立即进入互动课件</button>' +
          '<button type="button" class="mv-btn mv-btn-soft" style="width:100%;" data-fav-toggle="' + ctxModule.id + '">' + (ST.isFavCourse(ctxModule.id) ? '★ 已收藏（点击取消）' : '☆ 收藏本课件') + '</button>';
      } else {
        var recs = (chap ? recModulesForChapter(chap, book, st.verify) : window.MV_CATALOG.filter(function (c) { return c.bookId === book.id; }).filter(passVerify));
        rightHtml = (recs.length ? '<p style="font-size:13px;color:#4D5F78;margin:0 0 10px;">当前' + (chap && chap.kind === 'practice' ? '综合与实践条目' : '章节') + '关联的可用互动课件：</p>' +
          recs.slice(0, 2).map(function (c) {
            return '<div class="mv-right-item" style="background:#F7FAFF;border:1px solid #E4ECF8;"><strong>' + esc(c.shortTitle) + '</strong> ' + window.MV_VERIFY_BADGE(c.verify) + '<br><span style="font-size:12px;">' + esc(c.posLabel || (window.MV_GET_BOOK(c.bookId).name + ' 第' + c.chapNum + '章')) + '</span><div style="margin-top:7px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-go-course="' + c.id + '">打开演示</button> <button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-tb-focusmod="' + c.id + '">在此查看详情</button></div></div>';
          }).join('') : '<div class="mv-empty">当前筛选条件下暂无直接关联课件。</div>');
      }
    } else if (st.rtab === 'lesson') {
      var targetC = ctxModule || (chap ? recModulesForChapter(chap, book, st.verify)[0] : null) || window.MV_CATALOG.filter(function (c) { return c.bookId === book.id; }).filter(passVerify)[0] || null;
      if (targetC) {
        var isCustomTmp = false;
        rightHtml = '<div class="mv-note-bar">快速为「' + esc(targetC.shortTitle) + '」生成配套教案预览（完整编辑请进入教学设计页）。</div>' +
          '<div class="mv-toolbar" style="margin-bottom:12px;"><select class="mv-select" id="tb-lp-mins" style="min-width:120px;"><option value="45">45 分钟课时</option><option value="40">40 分钟课时</option></select>' +
          '<select class="mv-select" id="tb-lp-level"><option value="中等常规">中等常规学情</option><option value="基础巩固">基础巩固</option><option value="拔尖拓展">拔尖拓展</option></select></div>' +
          '<div id="tb-lp-mini-prev"></div>' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-tb-act="miniGen" data-mid="' + targetC.id + '" style="margin-bottom:10px;">刷新预览</button> ' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-go-lesson="' + targetC.id + '">进入完整教学设计页</button>';
      } else rightHtml = '<div class="mv-empty">请先在左侧选择一个含课件的章节，再生成对应教学设计。</div>';
    } else if (st.rtab === 'quiz') {
      var qC = ctxModule || (chap ? recModulesForChapter(chap, book, st.verify)[0] : null) || window.MV_CATALOG.filter(function (c) { return c.bookId === book.id; }).filter(passVerify)[0] || null;
      rightHtml = '<div id="tb-right-quiz-host"></div>';
      setTimeout(function () {
        var h = document.getElementById('tb-right-quiz-host');
        if (h) { h._quizState = tbQuizAns; if (qC) renderQuizBox(h, qC.id); else h.innerHTML = '<div class="mv-empty">当前选中章节暂无专属题库，请选择左侧标注「X 课件」的章节作答。</div>'; }
      }, 0);
    } else if (st.rtab === 'fav') {
      var fCourseRows = favs.courses.map(function (id) {
        var d = window.MV_GET_DEF(id);
        if (!d) return '';
        return '<div class="mv-right-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><strong>' + esc(d.title) + '</strong><br><span style="font-size:12px;color:#6C7D95;">互动课件</span></div><div style="display:flex;gap:5px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-go-course="' + id + '">打开</button><button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-fav-remove="' + esc(id) + '">移除</button></div></div>';
      }).join('');
      var fChapRows = favs.chapters.map(function (key) {
        var parts = key.split(':'), bk = window.MV_GET_BOOK(parts[0]);
        if (!bk) return '';
        var ch = bk.chapters.filter(function (c) { return String(c.key) === String(parts[1]); })[0];
        if (!ch) return '';
        return '<div class="mv-right-item" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><strong>' + esc(ch.label || (ch.name)) + '</strong><br><span style="font-size:12px;color:#6C7D95;">' + esc(bk.name) + ' 章节书签</span></div><div style="display:flex;gap:5px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-go-hash="' + tbHashOf({ book: bk.id, sort: 'order', chap: String(ch.key) }) + '">定位</button><button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-fav-chap-rm="' + esc(key) + '">移除</button></div></div>';
      }).join('');
      rightHtml = '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">' +
        (ctxModule ? '<button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-fav-toggle="' + ctxModule.id + '">' + (ST.isFavCourse(ctxModule.id) ? '取消收藏当前课件' : '收藏当前课件') + '</button>' : '') +
        (chap ? '<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-fav-chap-toggle="' + esc(book.id + ':' + chap.key) + '">' + (ST.isFavChapter(book.id + ':' + chap.key) ? '移除当前章节书签' : '收藏当前章节书签') + '</button>' : '') + '</div>' +
        '<div class="mv-c-sec-t" style="font-size:13px;"><span>收藏的课件（' + favs.courses.length + '）</span></div>' + (fCourseRows || '<div class="mv-empty" style="padding:12px;">还没有收藏课件，可在任意课件卡片点击 ☆ 收藏。</div>') +
        '<div class="mv-c-sec-t" style="font-size:13px;margin-top:12px;"><span>收藏的章节书签（' + favs.chapters.length + '）</span></div>' + (fChapRows || '<div class="mv-empty" style="padding:12px;">点击上方按钮可收藏当前章作为书签。</div>');
    } else {
      var stdC = ctxModule || (chap ? recModulesForChapter(chap, book, 'all')[0] : null);
      rightHtml = '<div class="mv-note-bar">依据《义务教育数学课程标准（2022年版）》第四学段相关内容领域整理（非原文逐字引用）。</div>' +
        (stdC ? '<div class="mv-right-item"><strong>' + esc(stdC.shortTitle) + ' 对应整理条目</strong><br>' + esc(stdC.stdRef) + '</div>' +
          '<div style="margin:10px 0;"><b style="font-size:13px;">核心素养关联：</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">' + (stdC.competencies || []).map(function (cp) { return '<span class="mv-badge" style="background:#EDF3FF;color:#2458D3;">' + esc(cp) + '</span>'; }).join('') + '</div></div>' +
          '<div class="mv-mod-meta">所属领域：' + esc(stdC.domain) + ' · ' + esc(stdC.subDomain || '') + '<br>课标四大领域之一；详细学段要求请对照《义务教育数学课程标准（2022年版）》纸质原文。</div>' : '<div class="mv-empty">当前章未直接关联特定内置模块的课标条目。</div>');
    }

    // 面包屑
    var crumb = '<div class="mv-tb-crumb">' +
      '<button type="button" data-tb-crumb="books">教材总览（六册）</button><span class="sep">›</span>' +
      '<button type="button" data-tb-crumb="book">' + esc(book.name) + '（2024 修订）</button>' +
      (chap ? '<span class="sep">›</span><button type="button" data-tb-crumb="chap">' + esc(chap.label) + '</button>' : '') +
      (st.sec && chap ? '<span class="sep">›</span><span style="color:#1D4FD1;font-weight:600;">小节 ' + esc(st.sec) + '</span>' : '') +
      (ctxModule ? '<span class="sep">›</span><span style="color:#1D4FD1;font-weight:600;">' + esc(ctxModule.title) + '</span>' : '') +
      (st.sort === 'domain' ? '<span class="sep">｜</span><span>按课程领域排序视图</span>' : '') +
    '</div>';

    el.innerHTML = '<div class="mv-page"><div class="mv-page-wrap">' +
      '<div class="mv-page-head"><div><h1>教材中心 · 人教版 2024 年修订</h1><p>人民教育出版社《义务教育教科书·数学》（主编：王长平，六三学制）。严格区分新版与旧版位置；章名、小节名、页码按三种核验状态如实标注，不编造未核验内容。</p></div>' +
        '<div class="mv-toolbar">' +
          '<button type="button" class="mv-btn mv-btn-outline mv-btn-sm" data-tb-act="oldNew" style="color:#1E3A66;background:#FFFFFF;border-color:#CFE0F7;">新旧教材章节对照表</button>' +
          '<button type="button" class="mv-btn mv-btn-primary mv-btn-sm" data-go-hash="#explore">进入 14 课件库</button>' +
        '</div></div>' +
      '<div class="mv-card mv-pad" style="margin-bottom:16px;padding:14px 18px;">' +
        '<div style="display:flex;flex-wrap:wrap;gap:14px 22px;align-items:center;justify-content:space-between;">' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' +
            '<span style="font-size:13px;font-weight:700;color:#3A4F6E;">册别选择</span>' +
            '<select class="mv-select" id="tb-book-sel" style="min-width:180px;">' + books.map(function (bk) { return '<option value="' + bk.id + '"' + (bk.id === book.id ? ' selected' : '') + '>' + esc(bk.name) + ' · ' + bk.system + '</option>'; }).join('') + '</select>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span style="font-size:12px;font-weight:700;color:#3A4F6E;">排序</span>' +
            '<div class="mv-seg"><button type="button" class="' + (st.sort === 'order' ? 'mv-on' : '') + '" data-tb-sort="order">按教材顺序</button><button type="button" class="' + (st.sort === 'domain' ? 'mv-on' : '') + '" data-tb-sort="domain">按课程领域</button></div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><span style="font-size:12px;font-weight:700;color:#3A4F6E;">核验状态</span>' +
            '<div class="mv-seg"><button type="button" class="' + (st.verify === 'all' ? 'mv-on' : '') + '" data-tb-verify="all">全部</button><button type="button" class="' + (st.verify === 'ok' ? 'mv-on' : '') + '" data-tb-verify="ok">已核验</button><button type="button" class="' + (st.verify === 'pending' ? 'mv-on' : '') + '" data-tb-verify="pending">待复核</button><button type="button" class="' + (st.verify === 'unverified' ? 'mv-on' : '') + '" data-tb-verify="unverified">待核验</button></div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px 18px;margin-top:12px;padding-top:10px;border-top:1px dashed #E6EDF7;font-size:12px;color:#52657F;align-items:center;">' +
          '<span><span class="mv-badge mv-b-ok">已核验</span> 章/小节名已交叉核验，且特定关联页码获出版社数字资源或原书截图印证</span>' +
          '<span><span class="mv-badge mv-b-wait">待复核</span> 章名与小节名已核验，正文精确起始页码待原书核验</span>' +
          '<span><span class="mv-badge mv-b-unk">待核验</span> 仅章号章名获官方结构表确认，新版小节编号与页码均待原书核验</span>' +
        '</div>' +
      '</div>' +
      crumb +
      '<div class="mv-tb-grid">' +
        '<div class="mv-tb-col"><div class="mv-tb-col-head"><span>' + (st.sort === 'order' ? '六册官方章节目录树' : '按课程领域分组') + '</span><span class="mv-tree-tag">46 个官方章/活动</span></div><div class="mv-tree">' + leftTree + '</div></div>' +
        '<div class="mv-tb-col"><div class="mv-tb-center-body">' + centerHtml + '</div></div>' +
        '<div class="mv-tb-col"><div class="mv-tb-col-head" style="flex-wrap:wrap;"><span>' + (ctxModule ? '当前课件配套' : chap ? '本章学习配套' : '课程学习配套') + '</span></div>' +
          '<div style="padding:10px 12px 0;"><div class="mv-tabs" style="flex-wrap:wrap;gap:2px;">' +
            [['course', '课件'], ['lesson', '教案'], ['quiz', '练习'], ['fav', '收藏'], ['std', '课标关联']].map(function (r) { return '<button type="button" class="' + (st.rtab === r[0] ? 'mv-on' : '') + '" data-tb-rtab="' + r[0] + '" style="padding:8px 9px;font-size:13px;">' + r[1] + '</button>'; }).join('') +
          '</div></div><div class="mv-tb-right-body">' + rightHtml + '</div></div>' +
      '</div>' +
    '</div></div>';

    bindTBEvents(el, st, syncUrl);
  }

  function recModulesForChapter(chap, book, verifyFilter) {
    var direct = window.MV_CATALOG.filter(function (c) {
      return c.bookId === book.id && (c.chapNum === chap.num || (c.secCodes || []).some(function (sc) { return Number(String(sc).split('.')[0]) === chap.num; })) && (verifyFilter === 'all' || c.verify === verifyFilter);
    });
    var directAny = window.MV_CATALOG.filter(function (c) {
      return c.bookId === book.id && (c.chapNum === chap.num || (c.secCodes || []).some(function (sc) { return Number(String(sc).split('.')[0]) === chap.num; }));
    });
    if (direct.length) return direct;
    // 非 14 模块章：推荐同领域（或综合与实践跨领域）模块作工具性参考，如实说明非本章专属
    var dname = chap.domain;
    var pool = window.MV_CATALOG.filter(function (c) {
      if (verifyFilter !== 'all' && c.verify !== verifyFilter) return false;
      if (chap.kind === 'practice' || dname === '综合与实践') return c.domain === '数与代数' || c.domain === '图形与几何' || c.domain === '统计与概率';
      return c.domain === dname;
    });
    pool.sort(function (a, b) {
      var sa = a.domain === dname ? 0 : 1, sb = b.domain === dname ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (a.bookId === book.id ? 0 : 2) - (b.bookId === book.id ? 0 : 2) || Number(a.num) - Number(b.num);
    });
    pool._isRecommendation = !directAny.length;
    return pool.slice(0, 4);
  }

  function buildChapterCenter(chap, book, st, passVerify) {
    var allDirect = window.MV_CATALOG.filter(function (c) {
      return c.bookId === book.id && (c.chapNum === chap.num || (c.secCodes || []).some(function (sc) { return Number(String(sc).split('.')[0]) === chap.num; }));
    });
    var direct = allDirect.filter(passVerify);
    var h = '<div class="mv-chap-banner" style="background:linear-gradient(135deg,#EEF5FF,#F7FAFF);border:1px solid #DCE9FF;border-radius:14px;padding:15px 18px;margin-bottom:16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">' +
        '<div><div style="font-size:12px;color:#4B6BA8;font-weight:700;margin-bottom:4px;">' + esc(book.name) + ' · ' + esc(book.publisher) + ' · ' + esc(book.edition) + ' · ' + esc(book.system) + '</div>' +
        '<h2 style="margin:0 0 6px;font-size:23px;color:#142B4D;">' + esc(chap.kind === 'practice' ? chap.name : ('第 ' + chap.num + ' 章　' + chap.name)) + '</h2></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;"><span class="mv-badge mv-b-ok">章号章名官方结构表已核验</span>' + (chap.kind === 'practice' ? '<span class="mv-badge" style="background:#F3EDFF;color:#6945D6;">综合与实践</span>' : '') + '</div>' +
      '</div>' +
      '<div style="font-size:13px;color:#4B5F7B;margin-top:8px;">课程标准领域归属（整理）：' + esc(chap.domain || '综合与实践') + '　｜　平台在本章的直接专属互动课件：<b>' + allDirect.length + ' 个</b></div>' +
    '</div>';

    // 小节列表（只展示已核验小节，绝不编造）
    h += '<div style="margin-bottom:16px;"><div class="mv-c-sec-t" style="font-size:16px;"><span>已交叉核验小节目录</span><small>' + (chap.sections && chap.sections.length ? '共 ' + chap.sections.length + ' 条' : '未凑齐') + '</small></div>';
    if (chap.sections && chap.sections.length) {
      h += '<div class="mv-sec-pills">' + chap.sections.map(function (s) {
        var sel = st.sec === s.code;
        var linked = allDirect.filter(function (c) { return (c.secCodes || []).indexOf(s.code) >= 0; });
        return '<button type="button" class="mv-sec-pill" data-tb-sec="' + esc(s.code) + '" data-tb-book="' + book.id + '" data-tb-chap="' + chap.key + '" style="cursor:pointer;' + (sel ? 'background:#2F6BFF;color:#FFFFFF;border-color:#2F6BFF;' : '') + '" title="' + (linked.length ? '关联课件：' + linked.map(function (c) { return c.shortTitle; }).join('、') : '该小节无单独专属模块') + '">' + esc(s.code + ' ' + s.title) + (linked.length ? ' ●' : '') + '</button>';
      }).join('') + '</div><p style="font-size:12px;color:#6C7D95;margin:0;">带 <b style="color:#2F6BFF;">●</b> 的小节在 14 个核心课件中有直接对应模块；其余小节平台不单独扩充课件，但均属于官方教材真实结构。</p>';
    } else {
      h += '<div class="mv-warn-bar mv-note-bar" style="margin:0;">本章官方章号与章名已核验，但<b>下设小节的完整编号与准确标题尚未完成原书目录交叉核验</b>，故此处如实留空，不凭旧版教材或经验编造小节编号列表。</div>';
    }
    h += '</div>';

    // 选中具体小节时的说明
    if (st.sec) {
      var secObj = (chap.sections || []).filter(function (s) { return s.code === st.sec; })[0];
      var secMods = allDirect.filter(function (c) { return (c.secCodes || []).indexOf(st.sec) >= 0; });
      if (secObj) {
        h += '<div class="mv-note-bar" style="' + (secMods.length ? 'background:#ECF8F2;border-color:#CFF0DF;color:#166447;' : '') + '">当前选中小节：<b>' + esc(secObj.code + ' ' + secObj.title) + '</b>。' +
          (secMods.length ? '下方高亮展示该小节对应的互动课件。' : '该小节已核验存在于教材中，但<b>未单独设置专属互动课件</b>（平台固定 14 个模块不扩充）。可借用同章或同领域的相关模块辅助教学，具体参考下方推荐。') + '</div>';
      }
    }

    if (direct.length) {
      h += direct.map(function (c) { return buildModuleCardRich(c, st.sec); }).join('');
    } else {
      if (allDirect.length && st.verify !== 'all') {
        h += '<div class="mv-warn-bar mv-note-bar">本章原有 ' + allDirect.length + ' 个内置模块，但当前核验状态筛选为「' + esc(st.verify) + '」，已将其暂时隐藏。<button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-tb-verify="all" style="margin-left:6px;">清除核验筛选查看全部</button></div>';
      }
      var recs = recModulesForChapter(chap, book, 'all').filter(passVerify);
      if (!recs.length && st.verify !== 'all') recs = recModulesForChapter(chap, book, 'all');
      h += '<div class="mv-card mv-pad" style="background:#FBFCFF;margin-bottom:12px;border-style:dashed;">' +
        '<h3 style="margin:0 0 8px;font-size:17px;color:#223A5E;">本章暂无专属独立互动课件</h3>' +
        '<p style="font-size:13px;color:#52657F;line-height:1.75;margin:0 0 12px;">按照产品设计要求，MATH VISION 严格提供 <b>14 个</b>深度打磨的 2D 核心互动课件，不为凑满全部 46 个官方章节而粗制滥造额外模块。' +
        (chap.kind === 'practice' ? '本条目为教材「综合与实践」活动，课堂中可调用下述相关领域模块作为数学建模工具辅助完成活动任务。' : '建议结合下方<b>同领域（' + esc(chap.domain || '相关领域') + '）</b>已上线模块进行关联概念的可视化演示：') + '</p>' +
        '<div class="mv-c-sec-t" style="font-size:14px;"><span>可借用的同领域/关联推荐课件（非本章专属，如实说明）</span></div>' +
        (recs.length ? recs.map(function (c) { return buildModuleCardRich(c, st.sec, true); }).join('') : '<div class="mv-empty">当前核验筛选下无推荐模块，可点击上方「全部」筛选。</div>') +
      '</div>';
    }
    return h;
  }

  function buildModuleCenterBlock(c, bk, ch, st) {
    var h = '<div class="mv-chap-banner" style="background:linear-gradient(135deg,#EEF5FF,#F7FAFF);border:1px solid #DCE9FF;border-radius:14px;padding:14px 16px;margin-bottom:14px;">' +
      '<div style="font-size:12px;color:#4B6BA8;font-weight:700;">' + esc(bk.name) + ' · ' + esc(bk.edition) + ' · 当前定位到具体课件</div>' +
      '<h2 style="margin:5px 0 6px;font-size:21px;color:#142B4D;">' + esc(ch.label) + '</h2>' +
      '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><span style="font-size:13px;color:#4B5F7B;">' + esc(c.secLabel) + '</span>' + window.MV_VERIFY_BADGE(c.verify) + '</div></div>';
    return h + buildModuleCardRich(c, st.sec, false);
  }

  function buildModuleCardRich(c, highlightSec, isRec) {
    var fav = ST.isFavCourse(c.id), bk = window.MV_GET_BOOK(c.bookId);
    var secMatched = highlightSec && (c.secCodes || []).indexOf(highlightSec) >= 0;
    var pageBlock = c.verify === 'ok'
      ? '<div class="mv-ok-bar mv-note-bar" style="margin:8px 0;">已核验关联页码：第 ' + (c.pages || []).join('、') + ' 页。' + esc(c.pageNote || '') + '</div>'
      : c.verify === 'unverified'
        ? '<div class="mv-warn-bar mv-note-bar" style="margin:8px 0;">待核验说明：新版第 ' + c.chapNum + ' 章下设小节编号与页码均未获原书核验。为避免与网上旧版（如旧版 27 章相似、旧版 25 章概率）混淆，本平台只标章号章名，不虚填小节号与页码。</div>'
        : '<div class="mv-note-bar" style="margin:8px 0;">' + esc(c.pageNote || '小节名已交叉核验，正文精确起始页码待原书核验，故不虚填具体页码。') + '</div>';
    return '<div class="mv-mod-card" style="background:#FFFFFF;' + (secMatched ? 'border:2px solid #2F6BFF;box-shadow:0 6px 20px rgba(47,107,255,.1);' : '') + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;"><span class="mv-badge" style="background:#EDF3FF;color:#2458D3;">' + (isRec ? '同领域推荐 · 非本章专属' : '核心模块 ' + c.num) + '</span>' + window.MV_VERIFY_BADGE(c.verify) + '<span class="mv-tree-tag">' + esc(c.domain) + '</span></div>' +
        '<button type="button" class="mv-btn mv-btn-xs ' + (fav ? 'mv-btn-primary' : 'mv-btn-light') + '" data-fav-toggle="' + c.id + '">' + (fav ? '★ 已收藏' : '☆ 收藏') + '</button>' +
      '</div>' +
      '<h3 style="font-size:20px;margin-top:10px;">' + esc(c.title) + '</h3>' +
      '<div class="mv-mod-meta"><b>教材定位：</b>' + esc(bk.name) + ' · 第 ' + c.chapNum + ' 章 ' + esc(c.chapName) + '<br><b>对应内容：</b>' + esc(c.secLabel) + '</div>' +
      pageBlock +
      '<p style="margin:8px 0 10px;"><b style="color:#243A5A;">教学目标：</b>' + esc(c.goal) + '</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-go-course="' + c.id + '">进入互动课件</button>' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-soft" data-go-lesson="' + c.id + '">生成教学设计</button>' +
        '<button type="button" class="mv-btn mv-btn-sm mv-btn-light" data-tb-focusmod="' + c.id + '">在右侧查看练习/课标</button>' +
      '</div>' +
    '</div>';
  }

  function bindTBEvents(el, st, syncUrl) {
    function rerender(replaceUrl) { renderTextbook(el, {}, { keepLocal: true, replaceUrl: replaceUrl !== false }); }
    var selBook = document.getElementById('tb-book-sel');
    if (selBook) selBook.addEventListener('change', function () {
      st.book = selBook.value; st.chap = ''; st.sec = ''; st.mod = '';
      el._tbOpenBooks = el._tbOpenBooks || {}; el._tbOpenBooks[st.book] = true;
      rerender();
    });
    el.querySelectorAll('[data-tb-sort]').forEach(function (b) { b.addEventListener('click', function () {
      st.sort = b.getAttribute('data-tb-sort');
      if (st.sort === 'order') { st.mod = ''; var bk = window.MV_GET_BOOK(st.book); if (!chapValid(bk, st.chap)) st.chap = String(bk.chapters[0].key); }
      rerender();
    }); });
    el.querySelectorAll('[data-tb-verify]').forEach(function (b) { b.addEventListener('click', function () { st.verify = b.getAttribute('data-tb-verify'); rerender(); }); });
    el.querySelectorAll('[data-tb-rtab]').forEach(function (b) { b.addEventListener('click', function () { st.rtab = b.getAttribute('data-tb-rtab'); rerender(); }); });
    el.querySelectorAll('[data-tb-togbook]').forEach(function (b) { b.addEventListener('click', function () {
      var id = b.getAttribute('data-tb-togbook'); el._tbOpenBooks = el._tbOpenBooks || {}; el._tbOpenBooks[id] = !(el._tbOpenBooks[id] !== false); rerender();
    }); });
    el.querySelectorAll('[data-tb-selectbook]').forEach(function (b) { b.addEventListener('click', function () {
      st.book = b.getAttribute('data-tb-selectbook'); st.chap = ''; st.sec = ''; st.mod = '';
      el._tbOpenBooks = el._tbOpenBooks || {}; el._tbOpenBooks[st.book] = true;
      var bk = window.MV_GET_BOOK(st.book); st.chap = String(bk.chapters[0].key); rerender();
    }); });
    el.querySelectorAll('[data-tb-ch]').forEach(function (b) { b.addEventListener('click', function () {
      st.book = b.getAttribute('data-tb-book'); st.chap = b.getAttribute('data-tb-ch'); st.sec = ''; st.mod = '';
      el._tbOpenBooks = el._tbOpenBooks || {}; el._tbOpenBooks[st.book] = true; rerender();
    }); });
    el.querySelectorAll('[data-tb-sec]').forEach(function (b) { b.addEventListener('click', function () {
      st.book = b.getAttribute('data-tb-book'); st.chap = b.getAttribute('data-tb-chap'); st.sec = b.getAttribute('data-tb-sec'); st.mod = '';
      st.sort = 'order'; el._tbOpenBooks = el._tbOpenBooks || {}; el._tbOpenBooks[st.book] = true; rerender();
    }); });
    el.querySelectorAll('[data-tb-mod]').forEach(function (b) { b.addEventListener('click', function () {
      var id = b.getAttribute('data-tb-mod'), c = catById(id);
      st.mod = id; if (c) { st.book = c.bookId; st.chap = ''; } st.sec = '';
      rerender();
    }); });
    el.querySelectorAll('[data-tb-focusmod]').forEach(function (b) { b.addEventListener('click', function () {
      var c = catById(b.getAttribute('data-tb-focusmod'));
      if (c) { st.mod = c.id; st.book = c.bookId; st.chap = ''; st.sec = ''; st.verify = st.verify === 'all' ? 'all' : st.verify; }
      rerender();
    }); });
    el.querySelectorAll('[data-tb-backchap]').forEach(function (b) { b.addEventListener('click', function () { st.mod = ''; st.chap = b.getAttribute('data-tb-backchap'); st.sec = ''; rerender(); }); });
    el.querySelectorAll('[data-tb-crumb]').forEach(function (b) { b.addEventListener('click', function () {
      var k = b.getAttribute('data-tb-crumb');
      if (k === 'books') { st.mod = ''; st.chap = ''; st.sec = ''; st.sort = 'domain'; }
      else if (k === 'book') { st.mod = ''; st.chap = ''; st.sec = ''; }
      else if (k === 'chap') { st.mod = ''; st.sec = ''; }
      rerender();
    }); });
    el.querySelectorAll('[data-tb-act="oldNew"]').forEach(function (b) { b.addEventListener('click', openOldNewModal); });
    el.querySelectorAll('[data-tb-act="miniGen"]').forEach(function (b) { b.addEventListener('click', function () {
      var mid = b.getAttribute('data-mid');
      var mins = Number((document.getElementById('tb-lp-mins') || {}).value || 45);
      var level = (document.getElementById('tb-lp-level') || {}).value || '中等常规';
      var lp = window.MV_LESSON_ENGINE.generate({ moduleId: mid, minutes: mins, level: level });
      var host = document.getElementById('tb-lp-mini-prev');
      host.innerHTML = '<div class="mv-note-bar mv-ok-bar" style="margin-bottom:10px;">已用本地规则与模板引擎生成「' + esc(lp.meta.title) + '」，六个环节合计 ' + window.MV_LESSON_ENGINE.processSum(lp) + ' 分钟（设定 ' + mins + ' 分钟）。</div>' +
        lp.sections.process.map(function (p) { return '<div class="mv-right-item" style="margin-bottom:6px;"><strong>' + esc(p.stage) + '（' + p.minutes + ' 分钟）</strong><br>' + esc(p.teacher.slice(0, 64)) + '…</div>'; }).join('');
    }); });
    // 若当前就是教案 tab 自动渲染一次预览
    if (st.rtab === 'lesson') { var mg = el.querySelector('[data-tb-act="miniGen"]'); if (mg) mg.click(); }
    // 教材中心内练习作答：容器级事件委托只绑定一次，异步渲染与重复 rerender 均不漏绑、不重绑
    if (!el._tbQuizDelegated) {
      el._tbQuizDelegated = true;
      el.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== el && !(t.getAttribute && t.getAttribute('data-tb-quiz-c'))) t = t.parentNode;
        if (!t || t === el || !t.getAttribute || !t.getAttribute('data-tb-quiz-c')) return;
        var cid = t.getAttribute('data-tb-quiz-c'), qi = Number(t.getAttribute('data-tb-quiz-q')), oi = Number(t.getAttribute('data-tb-quiz-o'));
        var c = catById(cid);
        if (!c || !c.quiz || !c.quiz[qi]) return;
        var q = c.quiz[qi], right = oi === q.answer;
        tbQuizAns[cid + ':' + qi] = { sel: oi, right: right };
        if (!right) ST.addMistake({ source: '教材中心练习', courseId: cid, courseTitle: c.title, question: q.q, options: q.options, studentAnswer: q.options[oi], correctAnswer: q.options[q.answer], analysis: q.analysis || '' });
        var h = document.getElementById('tb-right-quiz-host');
        if (h) { h._quizState = tbQuizAns; renderQuizBox(h, cid); }
      });
    }
  }
  function bindRightQuizOnly(root) { /* 作答事件统一由容器级委托处理 */ }
  function chapValid(bk, key) { return bk.chapters.some(function (c) { return String(c.key) === String(key); }); }

  function openOldNewModal() {
    var rows = window.MV_OLD_NEW.map(function (r, i) {
      return '<tr><td><b>' + esc(r.topic) + '</b></td><td style="color:#8A5A0B;">' + esc(r.oldPos) + '</td><td style="color:#12744E;font-weight:600;">' + esc(r.newPos) + '</td><td style="font-size:12px;">' + esc(r.note) + '</td></tr>';
    }).join('');
    window.MV_MODAL.open('新旧教材章节位置严格对照（2024 修订版 vs 旧版）',
      '<div class="mv-warn-bar mv-note-bar">本平台全部课件位置均锚定 <b>人民教育出版社 2024 年修订版（六三学制）</b>。网上流传的七年级上册“第 3 章一元一次方程”、九年级“27 相似 / 25 概率初步”等多为旧版电子资料，不可与本平台新版定位混用。下表仅用于教师了解旧生转学或旧教辅对照。</div>' +
      '<div class="mv-table-wrap"><table class="mv-table"><thead><tr><th>主题</th><th>旧版常见位置</th><th>本平台采用的新版位置（2024 修订）</th><th>变化说明</th></tr></thead><tbody>' + rows + '</tbody></table></div>',
      [{ label: '我已了解，关闭', act: 'ok', kind: 'mv-btn-primary' }], { large: true, onAction: function (a, closeM) { closeM(); } });
  }

  /* ==================== 3. 动态可视化列表 ==================== */
  var exFilters = { domain: '全部', book: 'all', verify: 'all', q: '' };
  function renderExplore(el, params, opts) {
    params = params || {};
    if (!opts || !opts.keepLocal) {
      exFilters = {
        domain: params.domain || '全部',
        book: params.book || 'all',
        verify: params.verify || 'all',
        q: params.q || ''
      };
      if (exFilters.domain === 'practice') exFilters.domain = '综合与实践';
    }
    var dNames = ['全部', '数与代数', '图形与几何', '统计与概率', '综合与实践'];
    if (dNames.indexOf(exFilters.domain) < 0) exFilters.domain = '全部';
    var f = exFilters;
    var list = window.MV_CATALOG.filter(function (c) {
      if (f.domain !== '全部' && c.domain !== f.domain && !(f.domain === '综合与实践' && (c.goal + c.experiment + c.tasks.join('')).indexOf('实践') >= 0 && false)) return false;
      if (f.book !== 'all' && c.bookId !== f.book) return false;
      if (f.verify !== 'all' && c.verify !== f.verify) return false;
      if (f.q) {
        var q = f.q.toLowerCase();
        var hay = (c.title + ' ' + c.shortTitle + ' ' + c.concept + ' ' + c.goal + ' ' + c.chapName + ' ' + c.secLabel + ' ' + c.domain + ' ' + c.num).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
    var customs = ST.getCustoms();
    el.innerHTML = '<div class="mv-page"><div class="mv-page-wrap">' +
      '<div class="mv-page-head"><div><h1>动态可视化课件库</h1><p>固定 14 个深度打磨的 2D 数学互动课件（不做 3D、不扩充总数）。所有卡片上方缩略图均由真实数学模型实时绘制。</p></div>' +
        '<div class="mv-toolbar"><span class="mv-badge" style="font-size:13px;padding:6px 12px;background:#EAF1FF;color:#1D4FD1;">内置固定课件：14 个 ｜ 当前筛选命中：' + list.length + ' 个</span></div></div>' +
      '<div class="mv-card mv-pad" style="margin-bottom:18px;padding:16px 20px;">' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:12px;">' +
          '<span style="font-size:13px;font-weight:700;color:#3A4F6E;">领域</span>' +
          '<div class="mv-seg">' + dNames.map(function (dn) { return '<button type="button" class="' + (f.domain === dn ? 'mv-on' : '') + '" data-ex-domain="' + esc(dn) + '">' + esc(dn) + (dn === '综合与实践' ? '（情境融合）' : '') + '</button>'; }).join('') + '</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;">' +
          '<div style="display:flex;align-items:center;gap:8px;"><span style="font-size:13px;font-weight:700;color:#3A4F6E;">册别</span><select class="mv-select" id="ex-book-sel"><option value="all">全部六册</option>' + window.TEXTBOOK_BOOKS.map(function (b) { return '<option value="' + b.id + '"' + (f.book === b.id ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join('') + '</select></div>' +
          '<div style="display:flex;align-items:center;gap:8px;"><span style="font-size:13px;font-weight:700;color:#3A4F6E;">核验</span><div class="mv-seg"><button type="button" class="' + (f.verify === 'all' ? 'mv-on' : '') + '" data-ex-verify="all">全部</button><button type="button" class="' + (f.verify === 'ok' ? 'mv-on' : '') + '" data-ex-verify="ok">已核验</button><button type="button" class="' + (f.verify === 'pending' ? 'mv-on' : '') + '" data-ex-verify="pending">待复核</button><button type="button" class="' + (f.verify === 'unverified' ? 'mv-on' : '') + '" data-ex-verify="unverified">待核验</button></div></div>' +
          '<input type="search" class="mv-input" id="ex-q-input" placeholder="输入知识点、章节号或关键词筛选…（如 勾股 / 26.2 / 概率）" value="' + esc(f.q) + '" style="flex:1;min-width:240px;">' +
          '<button type="button" class="mv-btn mv-btn-sm mv-btn-ghost" id="ex-reset-btn">重置筛选</button>' +
        '</div>' +
        (f.domain === '综合与实践' ? '<div class="mv-note-bar" style="margin:12px 0 0;">综合与实践领域强调跨知识建模与真实情境应用。平台固定 14 个专属模块均不设“综合与实践”单独标签模块，请结合教材中心「综合与实践」官方条目与各模块的情境任务开展活动。</div>' : '') +
      '</div>' +
      (list.length ? '<div class="mv-gallery-grid" id="ex-grid">' + list.map(function (c) { return moduleCardHtml(c, { preview: true }); }).join('') + '</div>' : '<div class="mv-card mv-empty"><b>没有符合当前筛选条件的内置课件</b><br>平台固定提供 14 个核心模块，不会临时扩充。可点击「重置筛选」或更换领域查看其他模块。</div>') +
      ('<div style="margin-top:32px;"><div class="mv-c-sec-t"><span>我的自定义课件副本（来自教师工作台 DIY，不计入内置 14 个）</span><span>' + customs.length + ' 个</span></div>' + (customs.length ? '<div class="mv-gallery-grid">' +
        customs.map(function (cu) {
          var bc = catById(cu.baseId);
          return '<div class="mv-g-card"><div class="mv-g-top"><span class="mv-g-num" style="color:#D5C9FF;">DIY</span><span class="mv-badge mv-b-purple">自定义课件</span></div><div class="mv-g-body"><h3>' + esc(cu.title) + '</h3><p style="font-size:13px;color:#5B6B82;">基于内置「' + esc(bc ? bc.title : cu.baseId) + '」二次开发，包含自定义参数默认值与题目设置。</p></div><div class="mv-g-foot"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-go-course="' + esc(cu.uid) + '">打开演示</button><button type="button" class="mv-btn mv-btn-sm mv-btn-danger" data-wb-del-custom="' + esc(cu.uid) + '">删除</button></div></div>';
        }).join('') + '</div>' : '<div class="mv-card mv-empty">当前还没有自定义课件副本。进入「教师工作台 → 课件 DIY」可将任意内置课件改编为带自定义参数与题目的专属副本，保存后会自动出现在这里。<div style="margin-top:12px;"><button type="button" class="mv-btn mv-btn-sm mv-btn-primary" data-go-hash="#workbench?tab=diy">前往课件 DIY</button></div></div>') + '</div>') +
    '</div></div>';

    mountThumbs(el);
    el.querySelectorAll('[data-ex-domain]').forEach(function (b) { b.addEventListener('click', function () { exFilters.domain = b.getAttribute('data-ex-domain'); renderExplore(el, {}, { keepLocal: true }); }); });
    el.querySelectorAll('[data-ex-verify]').forEach(function (b) { b.addEventListener('click', function () { exFilters.verify = b.getAttribute('data-ex-verify'); renderExplore(el, {}, { keepLocal: true }); }); });
    var bs = document.getElementById('ex-book-sel'); if (bs) bs.addEventListener('change', function () { exFilters.book = bs.value; renderExplore(el, {}, { keepLocal: true }); });
    var qInp = document.getElementById('ex-q-input');
    if (qInp) qInp.addEventListener('input', function () {
      exFilters.q = qInp.value;
      // 局部刷新网格避免输入框失焦
      var matched = window.MV_CATALOG.filter(function (c) {
        if (exFilters.domain !== '全部' && c.domain !== exFilters.domain) return false;
        if (exFilters.book !== 'all' && c.bookId !== exFilters.book) return false;
        if (exFilters.verify !== 'all' && c.verify !== exFilters.verify) return false;
        if (exFilters.q) { var hay = (c.title + c.shortTitle + c.concept + c.goal + c.chapName + c.secLabel + c.domain + c.num).toLowerCase(); if (hay.indexOf(exFilters.q.toLowerCase()) < 0) return false; }
        return true;
      });
      var grid = document.getElementById('ex-grid');
      if (matched.length) {
        if (!grid) { renderExplore(el, {}, { keepLocal: true }); var ni = document.getElementById('ex-q-input'); if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); } }
        else { grid.innerHTML = matched.map(function (c) { return moduleCardHtml(c, { preview: true }); }).join(''); mountThumbs(grid); window.MV_APP.bindCommonActions(grid); }
      } else renderExplore(el, {}, { keepLocal: true }), setTimeout(function () { var ni = document.getElementById('ex-q-input'); if (ni) { ni.focus(); ni.setSelectionRange(ni.value.length, ni.value.length); } }, 0);
    });
    var rb = document.getElementById('ex-reset-btn'); if (rb) rb.addEventListener('click', function () { renderExplore(el, {}, { keepLocal: false }); });
  }

  window.MV_PAGES = window.MV_PAGES || {};
  Object.assign(window.MV_PAGES, {
    esc: esc, clone: clone, cleanup: cleanup, onCleanup: onCleanup,
    moduleCardHtml: moduleCardHtml, mountThumbs: mountThumbs, domainMeta: domainMeta,
    renderHome: renderHome, renderTextbook: renderTextbook, renderExplore: renderExplore, openOldNewModal: openOldNewModal
  });
})();

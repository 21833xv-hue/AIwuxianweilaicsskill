/* 平台主入口：路由、全局模态框、全局搜索、收藏夹抽屉、快捷键与外壳交互 */
(function () {
  'use strict';
  var ST = window.MV_STORE;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ---------------- 全局模态框 ---------------- */
  var activeModalClose = null;
  var MV_MODAL = {
    open: function (title, bodyHtml, buttons, opts) {
      opts = opts || {};
      var root = document.getElementById('mv-modal-root');
      if (activeModalClose) activeModalClose();
      var prevFocus = document.activeElement;
      var closed = false;
      var mask = document.createElement('div');
      mask.className = 'mv-modal-mask';
      var footHtml = '';
      if (Array.isArray(buttons) && buttons.length) {
        footHtml = '<div class="mv-modal-foot">' + buttons.map(function (b) {
          var kind = b.kind || 'mv-btn-primary';
          return '<button type="button" class="mv-btn mv-btn-sm ' + esc(kind) + '" data-mv-modal-act="' + esc(b.act) + '">' + esc(b.label) + '</button>';
        }).join('') + '</div>';
      }
      mask.innerHTML = '<div class="mv-modal' + (opts.large ? ' mv-modal-lg' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="mv-modal-head"><h2>' + esc(title) + '</h2><button type="button" class="mv-close-x" data-mv-modal-close="1" aria-label="关闭弹窗">×</button></div>' +
        '<div class="mv-modal-body">' + (bodyHtml || '') + '</div>' + footHtml + '</div>';
      root.textContent = '';
      root.appendChild(mask);

      function onKey(e) {
        if (closed) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          closeModal();
        } else if (e.key === 'Tab') {
          var focusables = mask.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
          var list = Array.prototype.filter.call(focusables, function (el) { return !el.disabled && el.offsetParent !== null; });
          if (!list.length) return;
          var first = list[0], last = list[list.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      function closeModal() {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onKey, true);
        root.textContent = '';
        if (activeModalClose === closeModal) activeModalClose = null;
        try { if (prevFocus && prevFocus.focus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true }); } catch (e) { }
      }
      activeModalClose = closeModal;
      document.addEventListener('keydown', onKey, true);

      mask.addEventListener('click', function (e) {
        if (e.target === mask) { closeModal(); return; }
        if (e.target.closest('[data-mv-modal-close]')) { closeModal(); return; }
        var b = e.target.closest('[data-mv-modal-act]');
        if (b) {
          var act = b.getAttribute('data-mv-modal-act');
          if (typeof opts.onAction === 'function') {
            var r = opts.onAction(act, closeModal);
            if (r === 'close') closeModal();
          } else closeModal();
        }
      });

      if (typeof opts.afterOpen === 'function') {
        try { opts.afterOpen(); } catch (e) { }
      }
      if (opts.autoFocus !== false && !mask.contains(document.activeElement)) {
        setTimeout(function () {
          if (closed) return;
          var f = mask.querySelector('.mv-modal-body input:not([type="radio"]):not([type="checkbox"]), .mv-modal-body textarea, .mv-modal-body select');
          if (f) f.focus(); else { var x = mask.querySelector('.mv-close-x'); if (x) x.focus(); }
        }, 0);
      }
      return closeModal;
    },
    close: function () { if (activeModalClose) activeModalClose(); },
    isOpen: function () { return !!document.querySelector('#mv-modal-root .mv-modal-mask'); },
    confirm: function (title, message, onYes, yesLabel, danger) {
      MV_MODAL.open(title, '<p style="font-size:15px;line-height:1.85;color:#2A3E5C;margin:0;">' + esc(message) + '</p>', [
        { label: '取消', act: 'cancel', kind: 'mv-btn-light' },
        { label: yesLabel || '确认', act: 'yes', kind: danger ? 'mv-btn-danger' : 'mv-btn-primary' }
      ], {
        autoFocus: false,
        onAction: function (act, closeModal) {
          closeModal();
          if (act === 'yes' && typeof onYes === 'function') onYes();
        }
      });
    },
    prompt: function (title, message, defaultVal, onOk) {
      var val = defaultVal == null ? '' : String(defaultVal);
      MV_MODAL.open(title, (message ? '<p style="font-size:14px;color:#4B5E7A;margin:0 0 10px;">' + esc(message) + '</p>' : '') + '<input class="mv-input" id="mv-prompt-inp" value="' + esc(val) + '">', [
        { label: '取消', act: 'cancel', kind: 'mv-btn-light' },
        { label: '确定', act: 'ok', kind: 'mv-btn-primary' }
      ], {
        onAction: function (act, closeModal) {
          if (act !== 'ok') { closeModal(); return; }
          var v = document.getElementById('mv-prompt-inp').value;
          closeModal();
          if (typeof onOk === 'function') onOk(v);
        },
        afterOpen: function () {
          var inp = document.getElementById('mv-prompt-inp');
          if (inp) {
            inp.focus(); inp.select();
            inp.addEventListener('keydown', function (e) {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                var btn = document.querySelector('[data-mv-modal-act="ok"]');
                if (btn) btn.click();
              }
            });
          }
        }
      });
    }
  };
  window.MV_MODAL = MV_MODAL;

  /* ---------------- 全局搜索与收藏抽屉 ---------------- */
  function buildSearchIndex(q) {
    var res = [], ql = q.toLowerCase().trim();
    function hit(text, weightBonus) {
      if (!ql) return 1;
      var t = String(text || '').toLowerCase();
      var idx = t.indexOf(ql);
      return idx < 0 ? 0 : (idx === 0 ? 3 : 2) + (weightBonus || 0);
    }
    window.MV_CATALOG.forEach(function (c) {
      var hay = c.title + ' ' + c.shortTitle + ' ' + c.concept + ' ' + c.chapName + ' ' + c.secLabel + ' ' + c.domain + ' ' + c.num;
      var sc = hit(c.title, 3) || hit(hay, 0);
      if (sc > 0) res.push({ kind: 'course', title: c.num + ' ' + c.title, sub: window.MV_GET_BOOK(c.bookId).name + ' · 第 ' + c.chapNum + ' 章 · ' + c.secLabel, hash: '#course=' + c.id, score: sc + 5, tag: '课件' });
    });
    ST.getCustoms().forEach(function (cu) {
      if (hit(cu.title + ' 自定义课件', 0) > 0) res.push({ kind: 'course', title: cu.title, sub: '自定义课件副本（基于 ' + (window.MV_BASE_CAT(cu.baseId) || {}).shortTitle + '）', hash: '#course=' + cu.uid, score: 6, tag: '自定义' });
    });
    window.TEXTBOOK_BOOKS.forEach(function (bk) {
      bk.chapters.forEach(function (ch) {
        var sc = hit(ch.name + ' ' + ch.num + ' ' + (ch.label || ''), 1);
        if (sc > 0) res.push({ kind: 'chapter', title: bk.name + ' · ' + (ch.kind === 'practice' ? ch.name : ('第' + ch.num + '章 ' + ch.name)), sub: (ch.sections && ch.sections.length ? '已核验小节 ' + ch.sections.length + ' 个' : '小节标题待原书核验') + ' · ' + (ch.domain || '综合与实践'), hash: '#textbook?book=' + bk.id + '&chap=' + encodeURIComponent(ch.key), score: sc, tag: '教材章' });
        (ch.sections || []).forEach(function (s) {
          if (ql && (s.code + ' ' + s.title).toLowerCase().indexOf(ql) >= 0) {
            res.push({ kind: 'section', title: s.code + ' ' + s.title, sub: bk.name + ' · ' + ch.label, hash: '#textbook?book=' + bk.id + '&chap=' + encodeURIComponent(ch.key) + '&sec=' + encodeURIComponent(s.code), score: sc + 2, tag: '小节' });
          }
        });
      });
    });
    ST.getLessons().forEach(function (l) {
      if (hit(l.meta.title, 0) > 0) res.push({ kind: 'lesson', title: l.meta.title, sub: '本地教学设计 · ' + l.meta.minutes + ' 分钟 · ' + l.meta.level, hash: '#design?lesson=' + encodeURIComponent(l.meta.id), score: 3, tag: '教案' });
    });
    res.sort(function (a, b) { return b.score - a.score; });
    return res.slice(0, 40);
  }

  function openSearchModal() {
    MV_MODAL.open('全局搜索（教材章、小节、14 个课件与教案）',
      '<div class="mv-field" style="margin-bottom:12px;"><input class="mv-input" id="mv-search-inp" style="font-size:17px;padding:12px 14px;" placeholder="输入关键词，如：勾股、26.2、相似、一次函数…（↑ ↓ 移动，Enter 打开）" autocomplete="off"></div>' +
      '<div style="font-size:12px;color:#6E7F96;margin-bottom:10px;">支持搜索：14 个核心课件、我的自定义课件、人教版 2024 修订六册官方章节目录、已核验小节与本地教案。快捷键 Ctrl+K 或 /。</div>' +
      '<div id="mv-search-results" style="max-height:46vh;overflow-y:auto;"></div>',
      [{ label: '关闭（Esc）', act: 'close', kind: 'mv-btn-light' }], {
        large: true, autoFocus: false,
        onAction: function (a, cm) { cm(); },
        afterOpen: function () {
          var inp = document.getElementById('mv-search-inp'), box = document.getElementById('mv-search-results');
          var items = [], cursor = 0;
          function renderList() {
            var q = inp.value;
            items = buildSearchIndex(q);
            if (!items.length) { box.innerHTML = '<div class="mv-empty" style="padding:20px;">没有找到匹配「' + esc(q) + '」的内容。试试“三角形”“函数”“概率”或章节号。</div>'; return; }
            cursor = Math.max(0, Math.min(cursor, items.length - 1));
            box.innerHTML = items.map(function (it, i) {
              return '<button type="button" class="mv-list-card mv-search-item' + (i === cursor ? ' mv-cursor' : '') + '" data-si="' + i + '" style="width:100%;text-align:left;margin-bottom:7px;padding:11px 14px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
                '<div><div style="font-weight:700;font-size:14.5px;color:#1B2E4B;">' + esc(it.title) + '</div><div style="font-size:12px;color:#667892;margin-top:3px;">' + esc(it.sub || '') + '</div></div>' +
                '<span class="mv-badge" style="background:#EDF3FF;color:#2458D3;flex:0 0 auto;">' + esc(it.tag) + '</span></button>';
            }).join('');
            box.querySelectorAll('.mv-search-item').forEach(function (b) {
              b.addEventListener('click', function () { chooseItem(Number(b.getAttribute('data-si'))); });
              b.addEventListener('mouseenter', function () { cursor = Number(b.getAttribute('data-si')); box.querySelectorAll('.mv-search-item').forEach(function (x, j) { x.classList.toggle('mv-cursor', j === cursor); }); });
            });
          }
          function chooseItem(i) {
            var it = items[i]; if (!it) return;
            MV_MODAL.close();
            window.MV_APP.go(it.hash);
          }
          inp.addEventListener('input', function () { cursor = 0; renderList(); });
          inp.addEventListener('keydown', function (e) {
            e.stopPropagation();
            if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { cursor = (cursor + 1) % items.length; renderList(); scrollCur(); } }
            else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { cursor = (cursor - 1 + items.length) % items.length; renderList(); scrollCur(); } }
            else if (e.key === 'Enter') { e.preventDefault(); chooseItem(cursor); }
          });
          function scrollCur() { var c = box.querySelector('.mv-cursor'); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); }
          renderList();
          setTimeout(function () { inp.focus(); }, 0);
        }
      });
  }

  function openFavModal() {
    var f = ST.getFavs();
    var cRows = f.courses.map(function (id) {
      var d = window.MV_GET_DEF(id); if (!d) return '';
      return '<div class="mv-list-card" style="margin-bottom:8px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
        '<div><b>' + esc(d.title) + '</b><div style="font-size:12px;color:#6E7F96;">互动课件 · ' + (d.isCustom ? '自定义副本' : esc(d.bookName)) + '</div></div>' +
        '<div style="display:flex;gap:6px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-primary" data-fav-go-course="' + esc(id) + '">打开</button><button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-fav-rm-c="' + esc(id) + '">移除</button></div></div>';
    }).join('');
    var chRows = f.chapters.map(function (key) {
      var parts = key.split(':'), bk = window.MV_GET_BOOK(parts[0]); if (!bk) return '';
      var ch = bk.chapters.filter(function (c) { return String(c.key) === String(parts[1]); })[0]; if (!ch) return '';
      return '<div class="mv-list-card" style="margin-bottom:8px;padding:11px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
        '<div><b>' + esc(ch.label || ch.name) + '</b><div style="font-size:12px;color:#6E7F96;">' + esc(bk.name) + ' · 2024 修订章节书签</div></div>' +
        '<div style="display:flex;gap:6px;"><button type="button" class="mv-btn mv-btn-xs mv-btn-soft" data-fav-go-chap="' + esc(bk.id) + '" data-ch-key="' + esc(ch.key) + '">定位</button><button type="button" class="mv-btn mv-btn-xs mv-btn-danger" data-fav-rm-ch="' + esc(key) + '">移除</button></div></div>';
    }).join('');
    var body = '<div class="mv-c-sec-t" style="margin-top:0;"><span>收藏的课件（' + f.courses.length + '）</span></div>' +
      (cRows || '<div class="mv-empty" style="padding:14px;margin-bottom:14px;">还没有收藏课件。在任何模块卡片或课件顶栏点 ☆ 即可收藏。</div>') +
      '<div class="mv-c-sec-t"><span>收藏的章节书签（' + f.chapters.length + '）</span></div>' +
      (chRows || '<div class="mv-empty" style="padding:14px;">在教材中心「收藏」标签可收藏当前章书签，方便下节课一键定位。</div>');
    MV_MODAL.open('我的收藏夹与教材书签', body, [{ label: '关闭', act: 'ok', kind: 'mv-btn-primary' }], {
      large: true,
      onAction: function (a, cm) { cm(); },
      afterOpen: function () {
        document.querySelectorAll('#mv-modal-root [data-fav-go-course]').forEach(function (b) {
          b.addEventListener('click', function () { MV_MODAL.close(); window.MV_APP.go('#course=' + encodeURIComponent(b.getAttribute('data-fav-go-course'))); });
        });
        document.querySelectorAll('#mv-modal-root [data-fav-go-chap]').forEach(function (b) {
          b.addEventListener('click', function () { MV_MODAL.close(); window.MV_APP.go('#textbook?book=' + b.getAttribute('data-fav-go-chap') + '&chap=' + encodeURIComponent(b.getAttribute('data-ch-key'))); });
        });
        document.querySelectorAll('#mv-modal-root [data-fav-rm-c]').forEach(function (b) {
          b.addEventListener('click', function () { ST.removeFav('course', b.getAttribute('data-fav-rm-c')); window.MV_APP.updateFavBadge(); openFavModal(); });
        });
        document.querySelectorAll('#mv-modal-root [data-fav-rm-ch]').forEach(function (b) {
          b.addEventListener('click', function () { ST.removeFav('chapter', b.getAttribute('data-fav-rm-ch')); window.MV_APP.updateFavBadge(); openFavModal(); });
        });
      }
    });
  }

  /* ---------------- 路由解析与分发 ---------------- */
  function parseQuery(qs) {
    var out = {};
    if (!qs) return out;
    qs.split('&').forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf('=');
      var k = i >= 0 ? pair.slice(0, i) : pair, v = i >= 0 ? pair.slice(i + 1) : '';
      try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { out[k] = v; }
    });
    return out;
  }

  var lastNonCourseHash = '#home';
  var lastCourseKey = null;

  function closeMobileMenu() {
    var m = document.getElementById('mv-mobile-menu'), btn = document.getElementById('mv-menu-btn');
    if (m) m.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function route(opts) {
    opts = opts || {};
    var raw = (location.hash || '#home').replace(/^#/, '');
    if (!raw) raw = 'home';

    // 课件独立路由 #course=mv-xx[&from=...]
    if (raw.indexOf('course=') === 0) {
      var q = parseQuery(raw.slice('course='.length).indexOf('&') >= 0 ? raw.slice(raw.indexOf('&') + 1) : '');
      var firstAmp = raw.indexOf('&');
      var eqIdx = raw.indexOf('=');
      var courseId = decodeURIComponent(firstAmp >= 0 ? raw.slice(eqIdx + 1, firstAmp) : raw.slice(eqIdx + 1));
      if (window.MV_COURSE && MV_COURSE.isOpen() && MV_COURSE.current() && MV_COURSE.current().def.id === courseId) {
        return; // 幂等：同课件已打开不重建
      }
      if (window.MV_PAGES) window.MV_PAGES.cleanup();
      closeMobileMenu();
      MV_MODAL.close();
      var fromH = q.from || lastNonCourseHash || '#explore';
      if (fromH.charAt(0) !== '#') fromH = fromH.indexOf('=') >= 0 ? '#course=' + fromH : '#' + fromH;
      lastCourseKey = courseId;
      document.title = 'MATH VISION · 互动课件';
      if (window.MV_COURSE) window.MV_COURSE.open(courseId, { from: fromH, mode: q.mode });
      return;
    }

    // 非课件路由：关闭已打开课件
    if (window.MV_COURSE && window.MV_COURSE.isOpen()) window.MV_COURSE.close();
    lastCourseKey = null;
    if (window.MV_PAGES) window.MV_PAGES.cleanup();
    closeMobileMenu();

    var qIdx = raw.indexOf('?');
    var page = qIdx >= 0 ? raw.slice(0, qIdx) : raw;
    var params = parseQuery(qIdx >= 0 ? raw.slice(qIdx + 1) : '');
    if (['home', 'textbook', 'explore', 'design', 'workbench', 'resources'].indexOf(page) < 0) page = 'home';

    document.body.classList.toggle('mv-light', page !== 'home');
    document.body.classList.remove('mv-course-open');
    document.querySelectorAll('.mv-nav-link[data-nav]').forEach(function (b) { b.classList.toggle('mv-active', b.getAttribute('data-nav') === page); });

    var appEl = document.getElementById('mv-app');
    var scrollYBefore = window.scrollY;
    if (page === 'home') {
      document.title = 'MATH VISION · 初中数学动态可视化教学平台';
      window.MV_PAGES.renderHome(appEl);
    } else if (page === 'textbook') {
      document.title = '教材中心 · MATH VISION';
      window.MV_PAGES.renderTextbook(appEl, params);
    } else if (page === 'explore') {
      document.title = '动态可视化课件库 · MATH VISION';
      window.MV_PAGES.renderExplore(appEl, params);
    } else if (page === 'design') {
      document.title = '教学设计生成器 · MATH VISION';
      window.MV_PAGES.renderDesign(appEl, params);
    } else if (page === 'workbench') {
      document.title = '教师工作台 · MATH VISION';
      window.MV_PAGES.renderWorkbench(appEl, params);
    } else if (page === 'resources') {
      document.title = '资源中心与测试记录 · MATH VISION';
      window.MV_PAGES.renderResources(appEl, params);
    }
    lastNonCourseHash = '#' + page + (qIdx >= 0 && page !== 'textbook' && page !== 'workbench' && page !== 'resources' ? raw.slice(qIdx) : '');
    updateFavBadge();
    if (!opts.keepScroll) window.scrollTo(0, 0);
    else window.scrollTo(0, scrollYBefore);
  }

  function go(hash) {
    hash = String(hash || '#home');
    if (hash.charAt(0) !== '#') hash = '#' + hash;
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  function updateFavBadge() {
    var b = document.getElementById('mv-fav-count');
    if (b) b.textContent = String(ST.favCount());
  }

  var toastTimer = 0;
  function toast(msg) {
    var wrap = document.getElementById('mv-toast-root');
    if (!wrap) return;
    var txt = String(msg);
    Array.prototype.forEach.call(wrap.querySelectorAll('.mv-toast'), function (old) {
      if (old.textContent === txt && old.parentNode) old.parentNode.removeChild(old);
    });
    var d = document.createElement('div');
    d.className = 'mv-toast';
    d.setAttribute('role', 'status');
    d.textContent = txt;
    wrap.appendChild(d);
    while (wrap.childNodes.length > 2) wrap.removeChild(wrap.firstChild);
    setTimeout(function () {
      if (d.parentNode) { d.style.opacity = '0'; d.style.transition = 'opacity .25s'; setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 260); }
    }, 2100);
  }

  function isTyping(el) {
    if (!el) return false;
    var t = el.tagName;
    return t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || el.isContentEditable;
  }

  function refreshFavButtonsInPlace(id) {
    var fav = ST.isFavCourse(id);
    document.querySelectorAll('[data-fav-toggle="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]').forEach(function (b) {
      b.setAttribute('aria-pressed', fav ? 'true' : 'false');
      var t = b.textContent || '';
      if (t.indexOf('已藏') >= 0 || t.indexOf('已收藏') >= 0 || t.indexOf('★') >= 0) {
        b.textContent = b.classList.contains('mv-btn-xs') ? (t.length > 4 ? '★ 已收藏' : '★ 已藏') : '★ 已收藏（点击取消）';
        b.classList.add('mv-btn-primary');
      } else {
        b.textContent = t.indexOf('取消') >= 0 ? '☆ 收藏本课件' : (b.classList.contains('mv-btn-xs') && t.indexOf('收藏') >= 0 ? '☆ 收藏' : '☆');
        b.classList.remove('mv-btn-primary');
      }
    });
  }

  function initGlobalDelegation() {
    document.addEventListener('click', function (e) {
      // 忽略课堂内部按钮（课堂自己绑定）与弹窗内部按钮（弹窗自己绑定），避免二次响应
      var inCourse = e.target.closest('#mv-course-root');
      var inModal = e.target.closest('#mv-modal-root');

      var navB = e.target.closest('[data-nav]');
      if (navB && !inCourse) { e.preventDefault(); go('#' + navB.getAttribute('data-nav')); return; }

      var actB = e.target.closest('[data-act]');
      if (actB && !inCourse) {
        var a = actB.getAttribute('data-act');
        if (a === 'mobile-search') { e.preventDefault(); openSearchModal(); return; }
        if (a === 'mobile-favs') { e.preventDefault(); openFavModal(); return; }
      }

      if (inCourse || inModal) return;

      var t;
      if ((t = e.target.closest('[data-go-hash]'))) { go(t.getAttribute('data-go-hash')); return; }
      if ((t = e.target.closest('[data-go-course]'))) {
        go('#course=' + encodeURIComponent(t.getAttribute('data-go-course')) + '&from=' + encodeURIComponent(lastNonCourseHash || '#explore'));
        return;
      }
      if ((t = e.target.closest('[data-go-lesson]'))) { go('#design?module=' + encodeURIComponent(t.getAttribute('data-go-lesson'))); return; }
      if ((t = e.target.closest('[data-fav-toggle]'))) {
        var id = t.getAttribute('data-fav-toggle');
        var added = ST.toggleFavCourse(id);
        updateFavBadge();
        toast(added ? '已加入收藏夹（点右上角「收藏」随时查看）' : '已取消收藏该课件');
        // 局部更新所有相关按钮文案，避免整页刷新丢失滚动与输入
        document.querySelectorAll('[data-fav-toggle]').forEach(function (b) {
          if (b.getAttribute('data-fav-toggle') !== id) return;
          var orig = b.getAttribute('data-fav-orig') || b.textContent;
          if (!b.getAttribute('data-fav-orig')) b.setAttribute('data-fav-orig', orig);
          var isStarOnly = (orig === '☆' || orig === '★');
          var isShort = /收藏$|已藏$/.test(orig) && orig.length <= 4;
          if (isStarOnly) b.textContent = added ? '★' : '☆';
          else if (isShort) b.textContent = added ? '★ 已藏' : '☆ 收藏';
          else b.textContent = added ? '★ 已收藏（点击取消）' : '☆ 收藏本课件';
          if (isStarOnly) b.classList.toggle('mv-btn-primary', added);
        });
        return;
      }
      if ((t = e.target.closest('[data-fav-remove]'))) { ST.removeFav('course', t.getAttribute('data-fav-remove')); updateFavBadge(); toast('已移除收藏'); route({ keepScroll: true }); return; }
      if ((t = e.target.closest('[data-fav-chap-rm]'))) { ST.removeFav('chapter', t.getAttribute('data-fav-chap-rm')); updateFavBadge(); toast('已移除章节书签'); route({ keepScroll: true }); return; }
      if ((t = e.target.closest('[data-fav-chap-toggle]'))) {
        var addedC = ST.toggleFavChapter(t.getAttribute('data-fav-chap-toggle'));
        updateFavBadge(); toast(addedC ? '已收藏当前章节书签' : '已移除该章节书签');
        route({ keepScroll: true }); return;
      }
      if ((t = e.target.closest('[data-wb-del-custom]'))) { window.MV_PAGES.deleteCustomFromExplore(t.getAttribute('data-wb-del-custom')); return; }
      if ((t = e.target.closest('[data-wb-act]'))) { window.MV_PAGES.handleWbGlobalAct(t.getAttribute('data-wb-act')); return; }

      if (e.target.closest('#mv-menu-btn')) {
        var m = document.getElementById('mv-mobile-menu'), b = document.getElementById('mv-menu-btn');
        m.hidden = !m.hidden;
        b.setAttribute('aria-expanded', m.hidden ? 'false' : 'true');
        return;
      }
      if (e.target.closest('#mv-open-search')) { openSearchModal(); return; }
      if (e.target.closest('#mv-open-favs')) { openFavModal(); return; }
    });

    // 全局键盘快捷键（不拦截输入框与课堂自有快捷键）
    window.addEventListener('keydown', function (e) {
      if (MV_MODAL.isOpen()) return; // 弹窗打开时交给弹窗自身处理 Esc 等
      var ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); e.stopPropagation(); openSearchModal(); return; }
      if (e.key === '/' && !isTyping(e.target) && !(window.MV_COURSE && MV_COURSE.isOpen())) { e.preventDefault(); openSearchModal(); return; }
      if (e.key === 'Escape') closeMobileMenu();
    }, true);

    window.addEventListener('scroll', function () {
      var n = document.getElementById('mv-nav');
      if (n) n.classList.toggle('mv-scrolled', window.scrollY > 18);
    }, { passive: true });

    window.addEventListener('hashchange', function () { route(); });
    window.addEventListener('resize', function () { if (window.innerWidth >= 1100) closeMobileMenu(); });
  }

  window.MV_APP = {
    go: go, route: route, toast: toast, updateFavBadge: updateFavBadge,
    bindCommonActions: function () { /* 使用全局事件委托，动态子节点自动生效 */ },
    openSearch: openSearchModal, openFavs: openFavModal
  };

  document.addEventListener('DOMContentLoaded', function () {
    initGlobalDelegation();
    updateFavBadge();
    route();
    // 若首屏就是课件路由，直接打开；空闲时再记录一次初始环境信息（不预写任何测试结论）
    window.__MV_READY__ = true;
  });
})();

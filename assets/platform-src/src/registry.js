/* 模块定义注册表：合并 14 个静态元数据、纯视图默认参数、本地存档与自定义课件 */
(function () {
  'use strict';
  var ST = window.MV_STORE;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function baseCat(id) {
    return (window.MV_CATALOG || []).filter(function (c) { return c.id === id; })[0] || null;
  }
  function getBook(id) {
    return (window.TEXTBOOK_BOOKS || []).filter(function (b) { return b.id === id; })[0] || null;
  }
  function metaFromCat(cat) {
    return {
      title: cat.title, shortTitle: cat.shortTitle, goal: cat.goal, concept: cat.concept,
      experiment: cat.experiment, dataObserve: cat.dataObserve, tasks: clone(cat.tasks),
      patterns: clone(cat.patterns), mistakes: clone(cat.mistakes), explain: clone(cat.explain),
      steps: clone(cat.steps), challenge: clone(cat.challenge), quiz: clone(cat.quiz),
      stdRef: cat.stdRef, competencies: clone(cat.competencies || []),
      chapName: cat.chapName, secLabel: cat.secLabel, pageNote: cat.pageNote
    };
  }
  function mergeParams(baseParams, savedParams, defaults) {
    var map = {};
    baseParams.forEach(function (p) { map[p.key] = Object.assign({ default: defaults[p.key] }, clone(p)); });
    if (Array.isArray(savedParams)) {
      savedParams.forEach(function (sp) {
        if (!sp || !sp.key) return;
        if (map[sp.key]) {
          var m = map[sp.key];
          m.label = sp.label != null ? String(sp.label) : m.label;
          if (typeof sp.min === 'number' && isFinite(sp.min)) m.min = sp.min;
          if (typeof sp.max === 'number' && isFinite(sp.max)) m.max = sp.max;
          if (typeof sp.step === 'number' && sp.step > 0) m.step = sp.step;
          if (sp.default !== undefined && typeof sp.default === 'number' && isFinite(sp.default)) m.default = sp.default;
          m.edited = true;
        } else if (typeof sp.min === 'number' && typeof sp.max === 'number' && sp.min < sp.max && typeof sp.step === 'number' && sp.step > 0) {
          var nd = defaults[sp.key] != null ? Number(defaults[sp.key]) : sp.min;
          map[sp.key] = { key: sp.key, label: sp.label || sp.key, min: sp.min, max: sp.max, step: sp.step, default: sp.default !== undefined ? Number(sp.default) : nd, added: true };
        }
      });
    }
    // 保留原顺序，后加的放末尾
    var order = baseParams.map(function (p) { return p.key; });
    Object.keys(map).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
    return order.map(function (k) { return map[k]; });
  }

  function buildBaseDef(cat, customRec) {
    var impl = window.MV_TYPES[cat.type];
    if (!impl) return null;
    var defaults = clone(impl.defaults);
    var def = {
      id: cat.id, baseId: cat.id, type: cat.type, isCustom: false, baseTitle: cat.title,
      num: cat.num, bookId: cat.bookId, grade: cat.grade, term: cat.term, chapNum: cat.chapNum,
      verify: cat.verify, pages: clone(cat.pages || []), secCodes: clone(cat.secCodes || []),
      domain: cat.domain, subDomain: cat.subDomain, shortTitle: cat.shortTitle, typeLabel: cat.subDomain || cat.domain,
      defaults: defaults, meta: metaFromCat(cat), params: mergeParams(impl.params || [], null, defaults),
      paramsDefExplicit: false, stateOverride: null
    };
    // 课堂内“保存课件”覆盖该模块的已存修改
    var sv = ST.getSave(cat.id);
    if (sv) {
      if (sv.meta) {
        Object.keys(sv.meta).forEach(function (k) {
          if (['title', 'shortTitle', 'goal', 'concept', 'experiment', 'dataObserve', 'tasks', 'patterns', 'mistakes', 'explain', 'steps', 'challenge', 'quiz', 'stdRef', 'chapName', 'secLabel', 'pageNote'].indexOf(k) >= 0 && sv.meta[k] !== undefined) def.meta[k] = clone(sv.meta[k]);
        });
      }
      if (sv.paramsDef) { def.params = mergeParams(impl.params || [], sv.paramsDef, defaults); def.paramsDefExplicit = true; }
      def.savedRecord = sv;
    }
    if (customRec) {
      def.id = customRec.uid; def.isCustom = true; def.baseId = customRec.baseId; def.type = baseCat(customRec.baseId).type;
      def.verify = 'custom';
      def.customRec = customRec;
      var metaKeys = ['title', 'shortTitle', 'goal', 'concept', 'experiment', 'dataObserve', 'tasks', 'patterns', 'mistakes', 'explain', 'steps', 'challenge', 'quiz', 'stdRef', 'chapName', 'secLabel', 'pageNote'];
      function mergeM(src) { if (!src) return; Object.keys(src).forEach(function (k) { if (metaKeys.indexOf(k) >= 0 && src[k] !== undefined) def.meta[k] = clone(src[k]); }); }
      mergeM(customRec.meta);
      var csv = ST.getSave(customRec.uid);
      if (csv) mergeM(csv.meta);
      var pSrc = (csv && csv.paramsDef) || customRec.paramsDef || (customRec.meta && customRec.meta.params) || null;
      if (pSrc) { def.params = mergeParams(impl.params || [], pSrc, defaults); def.paramsDefExplicit = true; }
      def.title = def.meta.title || customRec.title || cat.title;
      def.stateOverride = (csv && csv.state) || customRec.state || null;
      def.savedRecord = csv || def.savedRecord;
    }
    def.title = def.meta.title || cat.title;
    def.chapLabel = '第 ' + def.chapNum + ' 章 ' + (def.meta.chapName || cat.chapName);
    var bk = getBook(def.bookId);
    def.bookName = bk ? bk.name : (def.grade + def.term);
    def.posText = bk ? (def.bookName + ' · 人教版 2024 年修订 · ' + def.chapLabel) : (def.grade + def.term + ' · ' + def.chapLabel);
    return def;
  }

  function allDefs() {
    var list = [];
    (window.MV_CATALOG || []).forEach(function (c) { var d = buildBaseDef(c, null); if (d) list.push(d); });
    ST.getCustoms().forEach(function (cu) {
      var cat = baseCat(cu.baseId);
      if (cat) { var d = buildBaseDef(cat, cu); if (d) list.push(d); }
    });
    return list;
  }
  function getDef(id) {
    var all = allDefs();
    return all.filter(function (d) { return d.id === id || (d.customRec && d.customRec.uid === id); })[0] || null;
  }
  function initialState(def, useSaved) {
    var s = clone(def.defaults);
    def.params.forEach(function (p) { if (p.default !== undefined && s[p.key] !== undefined) s[p.key] = p.default; });
    if (def.stateOverride && typeof def.stateOverride === 'object') Object.keys(def.stateOverride).forEach(function (k) { s[k] = clone(def.stateOverride[k]); });
    if (useSaved && def.savedRecord && def.savedRecord.state) {
      var st = def.savedRecord.state;
      Object.keys(st).forEach(function (k) { s[k] = clone(st[k]); });
    }
    return s;
  }
  function verifyBadgeHtml(v, labelOverride) {
    var meta = window.MV_VERIFY_META || {};
    if (v === 'custom') return '<span class="mv-badge mv-b-purple">' + (labelOverride || '自定义课件') + '</span>';
    var m = meta[v] || meta.pending;
    return '<span class="mv-badge ' + m.badge + '" title="' + String(m.desc).replace(/"/g, '&quot;') + '">' + (labelOverride || m.label) + '</span>';
  }
  function findSectionTitles(bookId, codes) {
    var bk = getBook(bookId), out = [];
    if (!bk || !codes || !codes.length) return out;
    bk.chapters.forEach(function (ch) {
      (ch.sections || []).forEach(function (s) { if (codes.indexOf(s.code) >= 0) out.push(s.code + ' ' + s.title); });
    });
    return out;
  }

  window.MV_MODULE_DEFS = allDefs;
  window.MV_GET_DEF = getDef;
  window.MV_INITIAL_STATE = initialState;
  window.MV_VERIFY_BADGE = verifyBadgeHtml;
  window.MV_GET_BOOK = getBook;
  window.MV_BASE_CAT = baseCat;
  window.MV_SECTION_TITLES = findSectionTitles;
})();

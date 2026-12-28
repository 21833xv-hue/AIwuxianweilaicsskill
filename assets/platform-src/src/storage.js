/* 本地持久化、版本快照、JSON 结构校验与导入导出（localStorage，未连云端） */
(function () {
  'use strict';
  var LS = {
    saves: 'mv_course_saves_v1',
    customs: 'mv_courses_v1',
    versions: 'mv_versions_v1',
    lessons: 'mv_lessons_v1',
    mistakes: 'mv_mistakes_v1',
    favs: 'mv_favs_v1',
    resources: 'mv_resources_v1'
  };
  var memFallback = {};
  function uid(prefix) {
    return (prefix || 'mv') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function safeGetRaw(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return memFallback[key] || null; }
  }
  function safeSetRaw(key, val) {
    try { window.localStorage.setItem(key, val); return { ok: true }; }
    catch (e) {
      memFallback[key] = val;
      return { ok: false, error: '浏览器 localStorage 写入失败（可能空间已满或禁用了本地存储），本次仅保留在临时内存中，请及时导出 JSON 备份。' + (e && e.message ? '（' + e.message + '）' : '') };
    }
  }
  function read(key, defVal) {
    var raw = safeGetRaw(key);
    if (raw == null || raw === '') return clone(defVal);
    try { var v = JSON.parse(raw); return v == null ? clone(defVal) : v; } catch (e) { return clone(defVal); }
  }
  function write(key, val) {
    var r = safeSetRaw(key, JSON.stringify(val));
    if (!r.ok && window.MV_APP && window.MV_APP.toast) window.MV_APP.toast(r.error);
    else if (!r.ok && window.MV_TOAST) window.MV_TOAST(r.error);
    return r.ok;
  }
  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str).length;
    return unescape(encodeURIComponent(str)).length;
  }
  function bytesLabel(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(2) + ' KB';
    return (n / (1024 * 1024)).toFixed(3) + ' MB';
  }

  /* ---------- 收藏夹 ---------- */
  function getFavs() {
    var f = read(LS.favs, { courses: [], chapters: [] });
    if (!Array.isArray(f.courses)) f.courses = [];
    if (!Array.isArray(f.chapters)) f.chapters = [];
    return f;
  }
  function isFavCourse(id) { return getFavs().courses.indexOf(id) !== -1; }
  function isFavChapter(key) { return getFavs().chapters.indexOf(key) !== -1; }
  function toggleFavCourse(id) {
    var f = getFavs(), i = f.courses.indexOf(id);
    if (i >= 0) f.courses.splice(i, 1); else f.courses.push(id);
    write(LS.favs, f); return i < 0;
  }
  function toggleFavChapter(key) {
    var f = getFavs(), i = f.chapters.indexOf(key);
    if (i >= 0) f.chapters.splice(i, 1); else f.chapters.push(key);
    write(LS.favs, f); return i < 0;
  }
  function removeFav(kind, key) {
    var f = getFavs();
    if (kind === 'chapter') f.chapters = f.chapters.filter(function (x) { return x !== key; });
    else f.courses = f.courses.filter(function (x) { return x !== key; });
    write(LS.favs, f);
  }
  function favCount() { var f = getFavs(); return f.courses.length + f.chapters.length; }

  /* ---------- 课程参数/内容存档（按模块 id 或自定义 uid） ---------- */
  function getSaves() { return read(LS.saves, {}); }
  function getSave(key) { return getSaves()[key] || null; }
  function cleanMathState(s) {
    var c = clone(s);
    delete c.mode; delete c.showAnswer; delete c.trailId; delete c._sessionId;
    return c;
  }
  function saveCourseState(key, payload, label) {
    var all = getSaves();
    var prev = all[key];
    if (prev) snapshotVersion('course', key, label || '保存前自动备份', prev);
    all[key] = { key: key, meta: payload.meta, state: payload.state, paramsDef: payload.paramsDef || null, savedAt: new Date().toISOString() };
    return write(LS.saves, all);
  }

  /* ---------- 自定义课件（另存为/复制/DIY 新建） ---------- */
  function getCustoms() {
    var arr = read(LS.customs, []);
    return Array.isArray(arr) ? arr : [];
  }
  function getCustom(uidVal) { return getCustoms().filter(function (c) { return c.uid === uidVal; })[0] || null; }
  function putCustom(item) {
    var arr = getCustoms(), idx = arr.findIndex(function (c) { return c.uid === item.uid; });
    if (idx >= 0) {
      snapshotVersion('custom', item.uid, '覆盖更新前自动备份', arr[idx]);
      item.versions = (arr[idx].versions || []).concat([{ time: new Date().toISOString(), label: '更新 ' + (item.title || '') }]).slice(-30);
      arr[idx] = item;
    } else arr.unshift(item);
    write(LS.customs, arr);
    return item;
  }
  function deleteCustom(uidVal) {
    var arr = getCustoms();
    var target = arr.filter(function (c) { return c.uid === uidVal; })[0];
    if (target) snapshotVersion('custom', uidVal, '删除前自动备份', target);
    arr = arr.filter(function (c) { return c.uid !== uidVal; });
    write(LS.customs, arr);
  }

  /* ---------- 版本管理 ---------- */
  function getVersions() {
    var arr = read(LS.versions, []);
    return Array.isArray(arr) ? arr : [];
  }
  function snapshotVersion(kind, refId, label, snapshot, summaryText) {
    var arr = getVersions(), now = new Date();
    var summary = summaryText || summarizeSnapshot(snapshot);
    arr.unshift({ id: uid('ver'), kind: kind, refId: refId, time: now.toISOString(), timeText: now.toLocaleString('zh-CN'), label: label || '手动快照', snapshot: clone(snapshot), summary: summary });
    if (arr.length > 140) arr = arr.slice(0, 140);
    write(LS.versions, arr);
    return arr[0];
  }
  function summarizeSnapshot(snap) {
    if (!snap) return '空快照';
    if (snap.sections || snap.process) {
      var pr = snap.process || (snap.sections && snap.sections.process) || [];
      var sum = 0; pr.forEach(function (r) { sum += Number(r.minutes) || 0; });
      return '教案 · ' + (snap.meta ? snap.meta.minutes : '') + ' 分钟设定 · 当前环节合计 ' + sum + ' 分钟';
    }
    var meta = snap.meta || {}, st = snap.state || snap.paramsValues || {};
    var pCount = meta.params ? meta.params.length : Object.keys(st).length;
    var qCount = meta.quiz ? meta.quiz.length : (snap.quiz ? snap.quiz.length : 0);
    return '参数相关字段 ' + pCount + ' 项 · 练习 ' + qCount + ' 题 · ' + (meta.title || snap.title || '');
  }

  /* ---------- 教学设计（教案） ---------- */
  function getLessons() {
    var arr = read(LS.lessons, []);
    return Array.isArray(arr) ? arr : [];
  }
  function getLesson(id) { return getLessons().filter(function (l) { return (l.meta && l.meta.id) === id || l.id === id; })[0] || null; }
  function saveLesson(lesson, label) {
    var arr = getLessons(), id = lesson.meta.id;
    lesson.meta.updatedAt = new Date().toISOString();
    var idx = arr.findIndex(function (l) { return l.meta && l.meta.id === id; });
    if (idx >= 0) { snapshotVersion('lesson', id, label || '教案覆盖前自动备份', arr[idx]); arr[idx] = clone(lesson); }
    else { lesson.meta.createdAt = lesson.meta.createdAt || new Date().toISOString(); arr.unshift(clone(lesson)); }
    write(LS.lessons, arr);
    return lesson;
  }
  function deleteLesson(id) {
    var arr = getLessons(), target = arr.filter(function (l) { return l.meta && l.meta.id === id; })[0];
    if (target) snapshotVersion('lesson', id, '删除教案前自动备份', target);
    arr = arr.filter(function (l) { return !(l.meta && l.meta.id === id); });
    write(LS.lessons, arr);
  }

  /* ---------- 错题本 ---------- */
  function getMistakes() {
    var arr = read(LS.mistakes, []);
    return Array.isArray(arr) ? arr : [];
  }
  function addMistake(entry) {
    var arr = getMistakes(), now = new Date().toISOString();
    var keyQ = String(entry.question || '').trim(), keyA = String(entry.studentAnswer || '').trim(), keyC = String(entry.courseId || '');
    var exist = arr.filter(function (m) { return m.question === keyQ && m.courseId === keyC; })[0];
    if (exist && entry.source !== '手动') {
      exist.count = (exist.count || 1) + 1;
      exist.studentAnswer = keyA; exist.correctAnswer = entry.correctAnswer; exist.analysis = entry.analysis || exist.analysis;
      exist.updatedAt = now; exist.status = '未掌握';
    } else {
      arr.unshift({
        id: uid('err'), source: entry.source || '练习', courseId: keyC, courseTitle: entry.courseTitle || '',
        question: keyQ, options: Array.isArray(entry.options) ? entry.options.slice() : [],
        studentAnswer: keyA, correctAnswer: String(entry.correctAnswer || ''), analysis: entry.analysis || '',
        note: '', status: '未掌握', count: 1, createdAt: now, updatedAt: now
      });
    }
    if (arr.length > 500) arr = arr.slice(0, 500);
    write(LS.mistakes, arr);
  }
  function updateMistake(id, patch) {
    var arr = getMistakes();
    arr.forEach(function (m) { if (m.id === id) Object.assign(m, patch, { updatedAt: new Date().toISOString() }); });
    write(LS.mistakes, arr);
  }
  function deleteMistake(id) { write(LS.mistakes, getMistakes().filter(function (m) { return m.id !== id; })); }

  /* ---------- 资源保存（参数预设 / 观察记录 / 教学素材） ---------- */
  function getResources() {
    var arr = read(LS.resources, []);
    return Array.isArray(arr) ? arr : [];
  }
  function addResource(res) {
    var arr = getResources();
    res.id = res.id || uid('res');
    res.createdAt = res.createdAt || new Date().toISOString();
    arr.unshift(clone(res));
    write(LS.resources, arr);
    return res;
  }
  function deleteResource(id) { write(LS.resources, getResources().filter(function (r) { return r.id !== id; })); }

  /* ---------- JSON 结构校验（导入失败绝不覆盖好数据） ---------- */
  function isStr(v) { return typeof v === 'string'; }
  function isInt(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function validateChallenge(ch, tag, errs) {
    if (!ch || typeof ch !== 'object' || Array.isArray(ch)) { errs.push(tag + '.challenge 必须是对象'); return; }
    if (!isStr(ch.question) || !ch.question.trim()) errs.push(tag + '.challenge.question 必须是非空字符串');
    if (!Array.isArray(ch.options) || ch.options.length < 2 || ch.options.length > 8) errs.push(tag + '.challenge.options 必须是 2–8 项的选项数组');
    else {
      ch.options.forEach(function (op, i) { if (!isStr(op) || !op.trim()) errs.push(tag + '.challenge.options[' + i + '] 不能为空'); });
      if (!isInt(ch.answer) || ch.answer < 0 || ch.answer >= ch.options.length) errs.push(tag + '.challenge.answer 必须是选项下标 0..' + (ch.options.length - 1) + ' 的整数（当前为 ' + JSON.stringify(ch.answer) + '）');
    }
    if (ch.analysis != null && !isStr(ch.analysis)) errs.push(tag + '.challenge.analysis 必须是字符串');
    if (ch.conclusion != null && !isStr(ch.conclusion)) errs.push(tag + '.challenge.conclusion 必须是字符串');
  }
  function validateQuiz(quiz, tag, errs) {
    if (!Array.isArray(quiz) || quiz.length < 1 || quiz.length > 30) { errs.push(tag + '.quiz 必须是 1–30 题的数组'); return; }
    quiz.forEach(function (q, i) {
      var qt = tag + '.quiz[' + i + ']';
      if (!q || typeof q !== 'object') { errs.push(qt + ' 必须是对象'); return; }
      if (!isStr(q.q) || !q.q.trim()) errs.push(qt + '.q 题干必须非空');
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 8) errs.push(qt + '.options 必须是 2–8 个选项');
      else {
        q.options.forEach(function (op, j) { if (!isStr(op) || !op.trim()) errs.push(qt + '.options[' + j + '] 不能为空'); });
        if (!isInt(q.answer) || q.answer < 0 || q.answer >= q.options.length) errs.push(qt + '.answer 下标越界（当前 ' + JSON.stringify(q.answer) + '，合法范围 0..' + (q.options.length - 1) + '）');
      }
    });
  }
  function validateParamsDef(params, tag, errs) {
    if (params == null) return;
    if (!Array.isArray(params)) { errs.push(tag + '.paramsDef 必须是数组'); return; }
    var seen = {};
    params.forEach(function (p, i) {
      var pt = tag + '.paramsDef[' + i + ']';
      if (!p || typeof p !== 'object') { errs.push(pt + ' 不是对象'); return; }
      if (!isStr(p.key) || !p.key.trim()) errs.push(pt + '.key 必须是非空字段名');
      else if (seen[p.key]) errs.push(pt + '.key 重复：' + p.key);
      else seen[p.key] = true;
      if (p.label != null && !isStr(p.label)) errs.push(pt + '.label 必须是字符串');
      ['min', 'max', 'step'].forEach(function (k) { if (p[k] != null && (typeof p[k] !== 'number' || !isFinite(p[k]))) errs.push(pt + '.' + k + ' 必须是有限数字'); });
      if (typeof p.min === 'number' && typeof p.max === 'number' && p.min >= p.max) errs.push(pt + ' 要求 min < max（当前 min=' + p.min + ', max=' + p.max + '）');
      if (typeof p.step === 'number' && p.step <= 0) errs.push(pt + ' 要求 step > 0（当前 step=' + p.step + '）');
      var defVal = p.default != null ? p.default : p.value;
      if (typeof defVal === 'number' && typeof p.min === 'number' && typeof p.max === 'number' && (defVal < p.min || defVal > p.max)) errs.push(pt + ' 默认值 ' + defVal + ' 不在 [' + p.min + ', ' + p.max + '] 范围内');
    });
  }
  function validateMetaObj(meta, tag, errs) {
    if (!meta || typeof meta !== 'object' || Array.isArray(meta)) { errs.push(tag + '.meta 必须是对象'); return; }
    if (meta.title != null && (!isStr(meta.title) || !meta.title.trim())) errs.push(tag + '.meta.title 不能为空');
    ['goal', 'concept', 'experiment', 'dataObserve'].forEach(function (k) { if (meta[k] != null && !isStr(meta[k])) errs.push(tag + '.meta.' + k + ' 必须是字符串'); });
    ['tasks', 'patterns', 'mistakes', 'explain'].forEach(function (k) {
      if (meta[k] != null && (!Array.isArray(meta[k]) || meta[k].some(function (x) { return !isStr(x); }))) errs.push(tag + '.meta.' + k + ' 必须是字符串数组');
    });
    if (meta.steps != null) {
      if (!Array.isArray(meta.steps) || !meta.steps.length) errs.push(tag + '.meta.steps 必须是非空数组');
      else meta.steps.forEach(function (st, i) { if (!st || !isStr(st.name) || !st.name.trim()) errs.push(tag + '.meta.steps[' + i + '].name 不能为空'); });
    }
    if (meta.challenge) validateChallenge(meta.challenge, tag + '.meta', errs);
    if (meta.quiz) validateQuiz(meta.quiz, tag + '.meta', errs);
    validateParamsDef(meta.params || meta.paramsDef, tag + '.meta', errs);
  }
  function validBaseId(id) { return !!(window.MV_CATALOG || []).filter(function (c) { return c.id === id; })[0]; }

  // 识别导入数据类型并整体校验（返回 { ok, kind, items, errors, summary }）
  function validateImport(raw) {
    var errs = [];
    if (!raw || typeof raw !== 'object') return { ok: false, errors: ['JSON 顶层必须是对象（本平台备份格式）或数组（特定列表）。'] };
    var env = raw && typeof raw === 'object' && (raw.app === 'MATH_VISION' || raw.schemaVersion || (typeof raw.kind === 'string' && raw.data !== undefined)) ? raw : null;
    var kind = env ? env.kind : null, data = env ? env.data : raw;
    var nowIso = new Date().toISOString();

    function normCustom(c, i, errs) {
      var baseId = c.baseId || (c.meta && c.meta.baseId) || (validBaseId(c.id) ? c.id : null);
      if (!baseId || !validBaseId(baseId)) { errs.push('第 ' + (i + 1) + ' 个自定义课件缺少合法 baseId（必须是 14 个内置模块 id 之一，如 mv-01）'); return null; }
      var meta = c.meta || Object.assign({}, c);
      if (!meta.title) meta.title = '未命名自定义课件';
      validateMetaObj(meta, 'customs[' + i + ']', errs);
      if (!isStr(c.uid) || !c.uid.trim()) c.uid = uid('custom');
      return { uid: c.uid, baseId: baseId, title: meta.title || c.title || '自定义课件', meta: clone(meta), paramsDef: c.paramsDef || meta.params || null, state: clone(c.state || {}), createdAt: c.createdAt || nowIso, updatedAt: nowIso, versions: Array.isArray(c.versions) ? c.versions : [] };
    }
    function normLesson(l, i, errs) {
      var meta = l.meta || { id: l.id || uid('lp'), title: l.title || '导入的教学设计', minutes: Number(l.minutes) || 45 };
      if (!isStr(meta.id) || !meta.id) meta.id = uid('lp');
      if (!isStr(meta.title) || !meta.title.trim()) errs.push('lessons[' + i + '].title 教案标题必须非空');
      var mins = Number(meta.minutes);
      if (!isFinite(mins) || mins <= 0 || mins > 200) errs.push('lessons[' + i + '].minutes 必须是 1–200 的正数（当前 ' + meta.minutes + '）');
      var pr = l.process || (l.sections && l.sections.process);
      if (!Array.isArray(pr)) errs.push('lessons[' + i + '].process 教学过程环节必须是数组');
      else pr.forEach(function (r, j) {
        if (!r || !isStr(r.stage) || !r.stage.trim()) errs.push('lessons[' + i + '].process[' + j + '].stage 环节名不能为空');
        if (!isFinite(Number(r.minutes)) || Number(r.minutes) < 0) errs.push('lessons[' + i + '].process[' + j + '].minutes 必须是非负分钟数');
      });
      return l.meta ? clone(l) : { meta: meta, sections: l.sections || l };
    }

    if (kind === 'fullBackup' || (!kind && data && typeof data === 'object' && (data.customs || data.lessons || data.saves))) {
      var d = data || {}, out = { customs: [], saves: {}, lessons: [], versions: [], mistakes: [], resources: [], favs: { courses: [], chapters: [] } };
      (Array.isArray(d.customs) ? d.customs : []).forEach(function (c, i) { var r = normCustom(c, i, errs); if (r) out.customs.push(r); });
      if (d.saves != null && (typeof d.saves !== 'object' || Array.isArray(d.saves))) errs.push('saves 必须是对象映射');
      else if (d.saves) Object.keys(d.saves).forEach(function (k) {
        var sv = d.saves[k];
        if (!sv || typeof sv !== 'object' || (sv.meta && typeof sv.meta !== 'object')) { errs.push('saves.' + k + ' 结构非法'); return; }
        if (sv.meta) validateMetaObj(sv.meta, 'saves.' + k, errs);
        out.saves[k] = { key: k, meta: clone(sv.meta || null), state: clone(sv.state || {}), paramsDef: sv.paramsDef || null, savedAt: sv.savedAt || nowIso };
      });
      (Array.isArray(d.lessons) ? d.lessons : []).forEach(function (l, i) { out.lessons.push(normLesson(l, i, errs)); });
      if (d.versions != null) {
        if (!Array.isArray(d.versions)) errs.push('versions 必须是数组');
        else d.versions.forEach(function (v, i) {
          if (!v || typeof v !== 'object' || !v.snapshot) errs.push('versions[' + i + '] 缺少 snapshot 快照内容');
          else out.versions.push({ id: v.id || uid('ver'), kind: v.kind || 'course', refId: String(v.refId || ''), time: v.time || nowIso, timeText: v.timeText || nowIso.slice(0, 19).replace('T', ' '), label: v.label || '导入快照', snapshot: clone(v.snapshot), summary: v.summary || summarizeSnapshot(v.snapshot) });
        });
      }
      if (d.mistakes != null) {
        if (!Array.isArray(d.mistakes)) errs.push('mistakes 必须是数组');
        else d.mistakes.forEach(function (m, i) {
          if (!m || !isStr(m.question) || !m.question.trim()) errs.push('mistakes[' + i + '] 错题题干 question 不能为空');
          else out.mistakes.push({ id: m.id || uid('err'), source: m.source || '导入', courseId: m.courseId || '', courseTitle: m.courseTitle || '', question: m.question, options: Array.isArray(m.options) ? m.options.slice() : [], studentAnswer: String(m.studentAnswer || ''), correctAnswer: String(m.correctAnswer || ''), analysis: String(m.analysis || ''), note: String(m.note || ''), status: ['未掌握', '复习中', '已掌握'].indexOf(m.status) >= 0 ? m.status : '未掌握', count: Number(m.count) || 1, createdAt: m.createdAt || nowIso, updatedAt: nowIso });
        });
      }
      if (d.resources != null) {
        if (!Array.isArray(d.resources)) errs.push('resources 必须是数组');
        else d.resources.forEach(function (r, i) {
          if (!r || !isStr(r.title)) errs.push('resources[' + i + '] 资源标题 title 必须是非空字符串');
          else out.resources.push({ id: r.id || uid('res'), kind: r.kind || 'preset', title: r.title, courseId: r.courseId || '', courseTitle: r.courseTitle || '', createdAt: r.createdAt || nowIso, payload: clone(r.payload || {}) });
        });
      }
      if (d.favs && typeof d.favs === 'object') {
        out.favs.courses = Array.isArray(d.favs.courses) ? d.favs.courses.filter(function (x) { return typeof x === 'string'; }) : [];
        out.favs.chapters = Array.isArray(d.favs.chapters) ? d.favs.chapters.filter(function (x) { return typeof x === 'string'; }) : [];
      }
      return { ok: errs.length === 0, kind: 'fullBackup', data: out, errors: errs, summary: '整库备份：自定义课件 ' + out.customs.length + '、课堂存档 ' + Object.keys(out.saves).length + '、教案 ' + out.lessons.length + '、版本 ' + out.versions.length + '、错题 ' + out.mistakes.length + '、资源 ' + out.resources.length + ' 条。' };
    }

    // 单类导入
    if (kind === 'customCourses' || (!kind && Array.isArray(data) && data.length && (data[0].baseId || (data[0].meta && data[0].meta.baseId && !data[0].sections)))) {
      var arrC = Array.isArray(data) ? data : [data], list = [];
      arrC.forEach(function (c, i) { var r = normCustom(c, i, errs); if (r) list.push(r); });
      return { ok: errs.length === 0, kind: 'customCourses', data: list, errors: errs, summary: '自定义课件 ' + list.length + ' 个' };
    }
    if (kind === 'lessons' || (!kind && Array.isArray(data) && data.length && (data[0].process || data[0].sections && data[0].sections.process))) {
      var arrL = Array.isArray(data) ? data : [data], llist = [];
      arrL.forEach(function (l, i) { llist.push(normLesson(l, i, errs)); });
      return { ok: errs.length === 0, kind: 'lessons', data: llist, errors: errs, summary: '教学设计 ' + llist.length + ' 份' };
    }
    if (kind === 'courseConfig' || (!kind && data && !Array.isArray(data) && (data.meta || data.challenge || data.quiz))) {
      var meta = data.meta || data;
      validateMetaObj(meta, 'courseConfig', errs);
      var bid = data.baseId || meta.baseId || (validBaseId(data.id) ? data.id : null);
      if (!bid || !validBaseId(bid)) errs.push('courseConfig 缺少合法 baseId（需指明属于 14 个内置模块中的哪一个）');
      var paramsDef = data.paramsDef || meta.params || meta.paramsDef || null;
      validateParamsDef(paramsDef, 'courseConfig', errs);
      return {
        ok: errs.length === 0, kind: 'courseConfig',
        data: { baseId: bid, meta: clone(meta), state: clone(data.state || {}), paramsDef: clone(paramsDef) },
        errors: errs, summary: '单份课件配置（目标模块 ' + (bid || '未指定') + '）'
      };
    }
    if (kind === 'mistakes') {
      if (!Array.isArray(data)) errs.push('mistakes 数据必须是数组');
      else data.forEach(function (m, i) { if (!m || !isStr(m.question)) errs.push('mistakes[' + i + '] 缺少题干 question'); });
      return { ok: errs.length === 0, kind: 'mistakes', data: data || [], errors: errs, summary: '错题 ' + (data || []).length + ' 条' };
    }
    if (kind === 'versions') {
      if (!Array.isArray(data)) errs.push('versions 数据必须是数组');
      else data.forEach(function (v, i) { if (!v || !v.snapshot) errs.push('versions[' + i + '] 缺少 snapshot'); });
      return { ok: errs.length === 0, kind: 'versions', data: data || [], errors: errs, summary: '版本快照 ' + (data || []).length + ' 条' };
    }
    if (kind === 'resources') {
      if (!Array.isArray(data)) errs.push('resources 数据必须是数组');
      return { ok: errs.length === 0, kind: 'resources', data: data || [], errors: errs, summary: '资源 ' + (data || []).length + ' 条' };
    }
    return { ok: false, errors: ['未识别该 JSON 的类型。请导入由本平台导出的备份 JSON（带 app="MATH_VISION" 标识）或单类导出文件。'] };
  }

  function makeEnvelope(kind, data) {
    return { app: 'MATH_VISION', schemaVersion: 1, kind: kind, exportedAt: new Date().toISOString(), data: clone(data) };
  }
  function exportFullBackup() {
    return makeEnvelope('fullBackup', {
      customs: getCustoms(), saves: getSaves(), versions: getVersions(), lessons: getLessons(),
      mistakes: getMistakes(), favs: getFavs(), resources: getResources()
    });
  }
  // 合并导入（同 uid/id 覆盖并先做版本快照；不同则追加）
  function applyImport(result, mode) {
    if (!result.ok) return { ok: false, message: '校验未通过，未写入任何数据：' + result.errors.join('；') };
    var d = result.data, replace = mode === 'replace';
    if (result.kind === 'fullBackup') {
      if (replace) {
        snapshotVersion('lesson', 'ALL', '整库替换前快照（当前教案）', getLessons(), '整库替换前的教案列表备份');
        write(LS.customs, d.customs); write(LS.saves, d.saves); write(LS.lessons, d.lessons);
        write(LS.mistakes, d.mistakes); write(LS.favs, d.favs); write(LS.resources, d.resources);
        write(LS.versions, d.versions);
      } else {
        d.customs.forEach(putCustom);
        var saves = getSaves();
        Object.keys(d.saves).forEach(function (k) { if (!saves[k]) saves[k] = d.saves[k]; });
        write(LS.saves, saves);
        var lessons = getLessons();
        d.lessons.forEach(function (l) { if (!lessons.filter(function (x) { return x.meta.id === l.meta.id; })[0]) lessons.unshift(l); });
        write(LS.lessons, lessons);
        var mist = getMistakes();
        d.mistakes.forEach(function (m) { if (!mist.filter(function (x) { return x.question === m.question && x.courseId === m.courseId; })[0]) mist.push(m); });
        write(LS.mistakes, mist.slice(0, 500));
        var res = getResources();
        d.resources.forEach(function (r) { if (!res.filter(function (x) { return x.id === r.id; })[0]) res.unshift(r); });
        write(LS.resources, res);
        var fav = getFavs();
        d.favs.courses.forEach(function (c) { if (fav.courses.indexOf(c) < 0) fav.courses.push(c); });
        d.favs.chapters.forEach(function (c) { if (fav.chapters.indexOf(c) < 0) fav.chapters.push(c); });
        write(LS.favs, fav);
      }
    } else if (result.kind === 'customCourses') {
      d.forEach(function (c) {
        if (!replace && getCustom(c.uid)) c.uid = uid('custom');
        putCustom(c);
      });
    } else if (result.kind === 'courseConfig') {
      var targetKey = d.baseId;
      if (replace) { saveCourseState(targetKey, { meta: d.meta, state: d.state, paramsDef: d.paramsDef }, '导入配置覆盖'); }
      else {
        var newUid = uid('custom');
        putCustom({ uid: newUid, baseId: d.baseId, title: (d.meta.title || '导入课件') + '（导入）', meta: d.meta, paramsDef: d.paramsDef, state: d.state, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), versions: [] });
        return { ok: true, message: '已作为自定义副本导入教师工作台（未覆盖原课堂存档）。', openUid: newUid };
      }
    } else if (result.kind === 'lessons') {
      d.forEach(function (l) { if (!replace) l.meta.id = uid('lp'); saveLesson(l, '导入教案'); });
    } else if (result.kind === 'mistakes') {
      d.forEach(function (m) { if (m.question) addMistake(Object.assign({}, m, { source: m.source || '导入' })); });
    } else if (result.kind === 'versions') {
      var vers = getVersions().concat(d); write(LS.versions, vers.slice(0, 140));
    } else if (result.kind === 'resources') {
      var rs = getResources(); d.forEach(function (r) { rs.unshift(r); }); write(LS.resources, rs.slice(0, 300));
    }
    return { ok: true, message: '导入成功：' + result.summary };
  }

  /* ---------- 文件下载与读取 ---------- */
  function downloadBlob(filename, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
  }
  function downloadJson(filename, obj) { downloadBlob(filename, JSON.stringify(obj, null, 2), 'application/json'); }
  function readJsonFile(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        try { resolve(JSON.parse(String(fr.result))); }
        catch (e) { reject(new Error('文件不是合法 JSON：' + (e.message || e))); }
      };
      fr.onerror = function () { reject(new Error('读取文件失败')); };
      fr.readAsText(file, 'utf-8');
    });
  }
  function storageStats() {
    var rows = [], total = 0;
    var names = { saves: '课堂课件修改存档', customs: '自定义课件库', versions: '版本快照库', lessons: '教学设计库', mistakes: '错题整理本', favs: '收藏夹与书签', resources: '保存的资源与预设' };
    Object.keys(LS).forEach(function (k) {
      var raw = safeGetRaw(LS[k]), bytes = raw ? utf8Bytes(raw) : 0;
      total += bytes;
      rows.push({ key: LS[k], label: names[k], bytes: bytes, labelBytes: bytesLabel(bytes), count: countOf(k, raw) });
    });
    return { rows: rows, total: total, totalLabel: bytesLabel(total), quotaLabel: bytesLabel(5 * 1024 * 1024) };
  }
  function countOf(k, raw) {
    if (!raw) return 0;
    try {
      var v = JSON.parse(raw);
      if (Array.isArray(v)) return v.length;
      if (v && typeof v === 'object') return Object.keys(v).length;
      return 1;
    } catch (e) { return 0; }
  }

  window.MV_STORE = {
    LS: LS, uid: uid, clone: clone, read: read, write: write,
    getFavs: getFavs, isFavCourse: isFavCourse, isFavChapter: isFavChapter, toggleFavCourse: toggleFavCourse, toggleFavChapter: toggleFavChapter, removeFav: removeFav, favCount: favCount,
    getSaves: getSaves, getSave: getSave, cleanMathState: cleanMathState, saveCourseState: saveCourseState,
    getCustoms: getCustoms, getCustom: getCustom, putCustom: putCustom, deleteCustom: deleteCustom,
    getVersions: getVersions, snapshotVersion: snapshotVersion, summarizeSnapshot: summarizeSnapshot,
    getLessons: getLessons, getLesson: getLesson, saveLesson: saveLesson, deleteLesson: deleteLesson,
    getMistakes: getMistakes, addMistake: addMistake, updateMistake: updateMistake, deleteMistake: deleteMistake,
    getResources: getResources, addResource: addResource, deleteResource: deleteResource,
    validateImport: validateImport, makeEnvelope: makeEnvelope, exportFullBackup: exportFullBackup, applyImport: applyImport,
    downloadBlob: downloadBlob, downloadJson: downloadJson, readJsonFile: readJsonFile, storageStats: storageStats
  };
})();

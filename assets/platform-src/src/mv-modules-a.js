/* 模块 01—05：数轴、等式天平、三线八角、坐标与平移、方程组图象（拓展） */
(function () {
  'use strict';
  window.MV_TYPES = window.MV_TYPES || {};
  var MC = window.MathCore, D = window.MV_DRAW, FN = MC.fnum;

  /* ========== 01 数轴 ========== */
  MV_TYPES.numline = {
    defaults: { x: 3, showOpp: true, zoom: 1, auxLines: true, phase: 0 },
    params: [{ key: 'x', label: '点 A 坐标 x（a）', min: -6, max: 6, step: 0.1 }],
    controls: function (s) {
      return '<div class="mv-c-sec-t">图形操作 <small>两点同步反向</small></div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="xSet" data-val="-4">移到 x = −4</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="xSet" data-val="3">移到 x = 3</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="xSet" data-val="0">移到原点 0</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="xFlip">变号对称</button>' +
        '</div>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showOpp"' + (s.showOpp ? ' checked' : '') + '>显示对称点 A′（相反数 −a）</label>' +
        '<div class="mv-p-row"><div class="mv-p-head"><label>单位长度缩放</label><input type="number" class="mv-p-num" data-mv-key="zoom" min="0.6" max="1.5" step="0.1" value="' + s.zoom + '"></div>' +
        '<div class="mv-p-range-line"><input type="range" data-mv-param="zoom" min="0.6" max="1.5" step="0.05" value="' + s.zoom + '"><span class="mv-p-minmax">' + FN(s.zoom, 2) + '×</span></div></div>';
    },
    onAction: function (s, act, val) {
      if (act === 'xSet') { s.x = Number(val); return true; }
      if (act === 'xFlip') { s.x = -s.x; return true; }
      return false;
    },
    model: function (s) { return MC.modelNumline(s); },
    bounds: function (m, s) { var z = Math.min(1.6, Math.max(0.6, Number(s.zoom) || 1)), half = 7.2 / z; return [-half, -2.4, half, 2.8]; },
    fitOpts: function () { return { pad: 70, yUp: true }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
      var y0 = L.Y(0), z = Math.min(1.6, Math.max(0.6, Number(s.zoom) || 1)), half = 7.2 / z, imax = Math.max(1, Math.floor(half * 0.92));
      // 数轴主线与两端箭头
      var xL = L.X(-half * 0.95), xR = L.X(half * 0.95);
      D.arrow(g, [xL, y0], [xR + 18, y0], 'bd-main bd-ink', 'nm-dot');
      D.arrow(g, [xR, y0], [xL - 18, y0], 'bd-main bd-ink', 'nm-dot');
      var tickBoxes = [[xL, y0 - 7, xR, y0 + 7]];
      for (var i = -imax; i <= imax; i++) {
        var xx = L.X(i);
        geoLine(g, [xx, y0 - 11], [xx, y0 + 11], 'bd-ink bd-thin');
        geoReserve(S, [xx, y0 + 44], 18);
        var t = svgEl(g, 'text', { x: xx, y: y0 + 52, 'text-anchor': 'middle' }, 'bd-label bd-tick', String(i));
        t.style.fontSize = '28px';
        tickBoxes.push([xx - 20, y0 + 24, xx + 20, y0 + 62]);
      }
      // 半格短刻度
      for (var h = -2 * imax - 1; h <= 2 * imax + 1; h++) {
        if (h % 2 === 0) continue;
        var xh = L.X(h * 0.5);
        geoLine(g, [xh, y0 - 5], [xh, y0 + 5], 'bd-aux bd-guide');
      }
      // 原点 O
      var O = [L.X(0), y0];
      svgEl(g, 'circle', { cx: O[0], cy: O[1], r: 9 }, 'nm-dot');
      geoReserve(S, O, 20);
      var Apx = [L.X(m.x), y0], Bpx = [L.X(m.opp), y0];
      // 距离括号（上方）
      if (s.auxLines && !m.isZero) {
        var bx1 = Math.min(O[0], Apx[0]), bx2 = Math.max(O[0], Apx[0]);
        geoLine(g, [bx1, y0 - 26], [bx2, y0 - 26], 'bd-main bd-observe');
        geoLine(g, [bx1, y0 - 34], [bx1, y0 - 18], 'bd-main bd-observe');
        geoLine(g, [bx2, y0 - 34], [bx2, y0 - 18], 'bd-main bd-observe');
        geoSeg(S, [bx1, y0 - 26], [bx2, y0 - 26]);
        var bMid = (bx1 + bx2) / 2, bTxt = '|a| = ' + FN(m.absA, 2);
        var btEl = svgEl(g, 'text', { x: bMid, y: y0 - 40, 'text-anchor': 'middle', style: 'font:700 23px var(--font-sans); paint-order:stroke; stroke:#FFFFFF; stroke-width:7px;' }, '', bTxt);
        btEl.style.fill = '#1E47A8';
        tickBoxes.push([bMid - (bTxt.length * 13) / 2, y0 - 68, bMid + (bTxt.length * 13) / 2, y0 - 32]);
      }
      // 对称虚线连接 A 与 A′
      if (s.showOpp && Math.abs(m.x) > 1e-6) {
        if (s.auxLines) {
          geoLine(g, [Apx[0], y0 + 12], [Bpx[0], y0 + 12], 'bd-aux bd-compare bd-dash');
        }
        svgEl(g, 'circle', { cx: Bpx[0], cy: Bpx[1], r: 12 }, 'bd-dot-subject');
        geoReserve(S, Bpx, 24);
        D.safeLabel(g, Bpx, 'A′', [[0, 92, 'middle'], [-36, -38, 'end'], [36, -38, 'start'], [-42, 92, 'end'], [42, 92, 'start'], [0, -76, 'middle']], { boxes: tickBoxes, area: L.area, fill: '#1E47A8', size: 26 });
      }
      geoReserve(S, Apx, 24);
      D.safeLabel(g, O, 'O', [[-28, -42, 'end'], [28, -42, 'start'], [-30, 88, 'end'], [30, 88, 'start'], [0, -82, 'middle'], [0, 92, 'middle']], { boxes: tickBoxes, area: L.area, fill: '#334155', size: 25 });
      D.safeLabel(g, Apx, 'A', [[0, 92, 'middle'], [36, -38, 'start'], [-36, -38, 'end'], [42, 92, 'start'], [-42, 92, 'end'], [0, -76, 'middle']], { boxes: tickBoxes, area: L.area, fill: '#D95D14', size: 26 });
      // 底部观察结论条（纯观察描述）
      var rvN = s.mode === 'teacher' || !!s.showAnswer;
      var bottomText = !rvN ? ('当前点 A 横坐标 a = ' + FN(m.x) + '，到原点 O 距离 = ' + FN(m.distO, 2) + '（拖动 A 观察对称点 A′ 的变化）') : (m.isZero ? '当前 A 在原点 O：a = 0，−a = 0，|a| = 0' : 'a = ' + FN(m.x) + '，−a = ' + FN(m.opp) + '，A 与 A′ 关于 O 对称（中点坐标 ' + FN(m.midPt) + '）');
      svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 14, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:600 24px var(--font-sans); fill:#1E3A66; paint-order:stroke; stroke:#FFFFFF; stroke-width:8px;' }, '', bottomText);
    },
    syncHandles: function (ctx, L, m, s, api) {
      var y0 = L.Y(0);
      var constrain = function (px) {
        var mx = (px - L.X(0)) / (L.X(1) - L.X(0));
        mx = Math.round(MC.clamp(mx, -6, 6) * 2) / 2;
        return [L.X(mx), y0];
      };
      D.handle(ctx, 'A', 'observe', { axis: 'x', label: null }, [L.X(m.x), y0], constrain, function (px) {
        var q = constrain(px); api.set({ x: Math.round(((q[0] - L.X(0)) / (L.X(1) - L.X(0))) * 10) / 10 });
      });
      D.handle(ctx, 'B', 'subject', { hide: !s.showOpp }, [L.X(m.opp), y0], constrain, function (px) {
        var q = constrain(px); api.set({ x: -Math.round(((q[0] - L.X(0)) / (L.X(1) - L.X(0))) * 10) / 10 });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 1.25;
      s.x = Math.round(5 * Math.sin(s.phase) * 20) / 20;
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.x = 3; s.showOpp = true; }
      if (i === 1) { s.x = -3; s.showOpp = true; }
      if (i === 2) { s.x = -4.5; s.auxLines = true; }
      if (i === 3) { s.x = 4; }
      if (i === 4) { s.x = 0; }
    },
    formula: function (m) { return tex('$a=' + FN(m.x) + '$') + '，相反数 ' + tex('$−a=' + FN(m.opp) + '$') + '<br>绝对值 <b>' + tex('$|a|=' + FN(m.absA) + '$') + '</b>'; },
    readouts: function (m) {
      return [['坐标 a', FN(m.x), true], ['相反数 −a', FN(m.opp), true], ['绝对值 |a|', FN(m.absA)], ['a + (−a)', FN(m.sum)], ['O 到 A 距离', FN(m.distO)], ['AA′ 中点坐标', FN(m.midPt)]];
    },
    stateInfo: function (m, s, reveal) {
      if (m.isZero) return { tag: '特殊情况：a = 0', text: '0 的相反数仍是 0，0 的绝对值也是 0；0 既不是正数也不是负数。' + (reveal ? '绝对值最小的有理数是 0。' : '') };
      if (m.isNeg) return { tag: '负数在负半轴', warn: true, text: 'a < 0 时 A 在原点左侧，A′ 在右侧；此时 |a| = −a（正数）。' };
      return { tag: '正数在正半轴', text: 'a > 0 时 A 在原点右侧，相反数 −a 在左侧；A 到原点的距离等于 a。' };
    },
    challengeReady: function (s) {
      if (Math.abs(s.x + 4) < 1e-6) return { ok: true, msg: '已就位：A 在 −4 处，观察 A′ 与 |a| 读数后作出判断。' };
      return { ok: false, msg: '请先动手：把橙色动点 A 拖到 x = −4（当前 a = ' + FN(s.x) + '）。' };
    }
  };

  /* ========== 02 等式天平 ========== */
  function exprStr(e) {
    var ks = e.k === 0 ? '' : (e.k === 1 ? 'x' : e.k === -1 ? '−x' : FN(e.k, 3) + 'x');
    if (!ks) return FN(e.m, 3);
    if (Math.abs(e.m) < 1e-9) return ks;
    return ks + (e.m > 0 ? ' + ' + FN(e.m, 3) : ' − ' + FN(Math.abs(e.m), 3));
  }
  MV_TYPES.balance = {
    defaults: { L: { k: 2, m: 3 }, R: { k: 0, m: 11 }, ops: [], xTrial: 1, opD: 3, opM: 2, auxLines: true },
    params: [{ key: 'xTrial', label: '试值 x（给未知数赋值看平衡）', min: -6, max: 12, step: 0.1 }],
    controls: function (s) {
      return '<div class="mv-c-sec-t">当前方程 <small>两边同步操作</small></div>' +
        '<div style="font-size:21px;font-weight:800;color:#1E47A8;background:#F0F5FF;padding:8px 10px;border-radius:10px;margin-bottom:10px;">' + exprStr(s.L) + ' = ' + exprStr(s.R) + '</div>' +
        '<div class="mv-form-grid-3" style="gap:8px;margin-bottom:10px;">' +
        '<label style="font-size:14px;color:#4B5F7B;">加/减量 d<input type="number" class="mv-p-num" style="width:100%;margin-top:4px;" data-mv-key="opD" step="0.5" value="' + s.opD + '"></label>' +
        '<label style="font-size:14px;color:#4B5F7B;">乘/除倍数 m<input type="number" class="mv-p-num" style="width:100%;margin-top:4px;" data-mv-key="opM" step="0.5" value="' + s.opM + '"></label>' +
        '<div></div></div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="addD">两边同加 d</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="subD">两边同减 d</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="mulM">两边同乘 m</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="divM">两边同除以 m</button>' +
        '</div><div class="mv-c-sec-t" style="margin-top:4px;">快捷课本步骤</div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="clearConst">两边减常数项</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="toUnit">系数化为 1</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-mv-act="trySol">试值调到精确解</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="origEq">恢复初始方程</button>' +
        '</div>' +
        '<div style="font-size:14px;color:#5B6B82;line-height:1.5;">最近操作：' + (s.ops.length ? s.ops.slice(-2).join('；') : '尚未进行等式变换') + '</div>';
    },
    onAction: function (s, act, val, api) {
      var L = s.L, R = s.R, d = Number(s.opD), m = Number(s.opM);
      function rec(t) { s.ops = (s.ops || []).concat(t).slice(-12); }
      if (act === 'addD' || act === 'subD') {
        if (!isFinite(d)) return false;
        var addV = act === 'addD' ? d : -d;
        L.m += addV; R.m += addV; s.ops = s.ops || [];
        rec('两边' + (addV >= 0 ? '同加 ' : '同减 ') + Math.abs(addV));
        s.xTrial = Math.abs(L.k) > 1e-9 && Math.abs(R.m - L.m) > 1e-9 ? s.xTrial : s.xTrial;
        return true;
      }
      if (act === 'mulM' || act === 'divM') {
        if (!isFinite(m) || Math.abs(m) < 1e-9) { api.toast('乘除的 m 不能为 0，请换一个非零倍数'); return false; }
        var factor = act === 'mulM' ? m : 1 / m;
        L.k *= factor; L.m *= factor; R.k *= factor; R.m *= factor;
        rec(act === 'mulM' ? '两边同乘 ' + FN(m) : '两边同除以 ' + FN(m));
        return true;
      }
      if (act === 'clearConst') {
        var c = L.m;
        L.m = 0; R.m -= c;
        rec('两边同减 ' + FN(c) + '（消去左端常数）');
        return true;
      }
      if (act === 'toUnit') {
        var kk = L.k;
        if (Math.abs(kk) < 1e-9) { api.toast('当前左侧 x 系数已为 0，无需求系数化 1'); return false; }
        L.k /= kk; L.m /= kk; R.k /= kk; R.m /= kk;
        rec('两边同除以 ' + FN(kk) + '（系数化为 1）');
        return true;
      }
      if (act === 'trySol') {
        var mod0 = api.model();
        if (mod0.solType === 'unique') { s.xTrial = Math.round(mod0.solX * 1000) / 1000; rec('试值检验 x = ' + FN(s.xTrial, 3)); return true; }
        api.toast('当前方程无唯一解，请切换试值或恢复初始方程'); return false;
      }
      if (act === 'origEq') {
        var init = window.MV_CATALOG.find(function (c) { return c.type === 'balance'; });
        var saved = api.getCourseCfg ? api.getCourseCfg() : null;
        var eq = (saved && saved.initEq) || { Lk: 2, Lm: 3, Rk: 0, Rm: 11 };
        s.L = { k: eq.Lk, m: eq.Lm }; s.R = { k: eq.Rk, m: eq.Rm }; s.ops = []; s.xTrial = 1;
        return true;
      }
      return false;
    },
    model: function (s) { return MC.modelBalance(s); },
    bounds: function () { return [0, 0, 1, 1]; },
    fitOpts: function () { return { pad: 26, yUp: false }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, area = L.area, cx = area.x + area.w * 0.5, baseY = area.y + area.h - 92;
      var arm = Math.min(area.w * 0.28, 290), tiltDeg = MC.clamp(Number(m.tilt) || 0, -8, 8), phi = tiltDeg * Math.PI / 180;
      var cy = area.y + area.h * 0.33;
      var lx = cx - arm * Math.cos(phi), ly = cy + arm * Math.sin(phi);
      var rx = cx + arm * Math.cos(phi), ry = cy - arm * Math.sin(phi);
      // 底座与支柱、支点三角
      svgEl(g, 'rect', { x: cx - 88, y: baseY - 12, width: 176, height: 22, rx: 8 }, 'bd-ink');
      svgEl(g, 'path', { d: geoPath([[cx - 34, baseY - 12], [cx, cy + 12], [cx + 34, baseY - 12]], true) }, 'bd-fill-subject');
      // 横梁
      geoLine(g, [lx, ly], [rx, ry], 'bd-main bd-ink bd-focus');
      svgEl(g, 'circle', { cx: cx, cy: cy, r: 12 }, 'bd-fill-subject');
      // 两盘（吊线始终竖直并挂在托盘两端外侧，盘体水平；数值放在盘下方独立空带）
      [[lx, ly, s.L, '左盘（方程左边）'], [rx, ry, s.R, '右盘（方程右边）']].forEach(function (side) {
        var px = side[0], ey = side[1], e = side[2], panY = ey + 118, panW = Math.min(246, area.w * 0.25);
        var hxOff = panW / 2 - 12;
        geoLine(g, [px - hxOff, ey + 2], [px - hxOff, panY], 'bd-ink bd-thin');
        geoLine(g, [px + hxOff, ey + 2], [px + hxOff, panY], 'bd-ink bd-thin');
        svgEl(g, 'path', { d: geoPath([[px - panW / 2, panY], [px + panW / 2, panY], [px + panW / 2 - 18, panY + 20], [px - panW / 2 + 18, panY + 20]], true) }, 'bd-fill-subject nm-soft');
        // 未知块与砝码（总宽 ≤ 118px，远窄于两吊线间距，互不穿插）
        var hasK = Math.abs(e.k) > 1e-9, hasM = Math.abs(e.m) > 1e-9, bw = 54, bh = 40, ww = 52, wh = 38, gap = 10;
        var totalW = (hasK ? bw : 0) + (hasM ? ww : 0) + (hasK && hasM ? gap : 0), startX = px - totalW / 2;
        if (hasK) {
          var negK = e.k < 0;
          svgEl(g, 'rect', { x: startX, y: panY - bh, width: bw, height: bh, rx: 7, style: negK ? 'fill:#FFF0E8;stroke:var(--observe-line);stroke-width:3;stroke-dasharray:6 4;' : 'fill:var(--subject-fill);stroke:var(--subject-line);stroke-width:3;' });
          svgEl(g, 'text', { x: startX + bw / 2, y: panY - 12, 'text-anchor': 'middle', style: 'font:700 22px var(--font-sans); fill:#1F2D3D;' }, '', exprStr({ k: e.k, m: 0 }));
        }
        if (hasM) {
          var wx = startX + (hasK ? bw + gap : 0), negM = e.m < 0;
          svgEl(g, 'path', { d: geoPath([[wx + 8, panY], [wx + ww - 8, panY], [wx + ww, panY - wh + 10], [wx, panY - wh + 10]], true) + 'M' + (wx + 12) + ',' + (panY - wh) + 'h' + (ww - 24) + 'v10h' + (-(ww - 24)) + 'Z', style: negM ? 'fill:#FFF0E8;stroke:var(--observe-line);stroke-width:3;stroke-dasharray:6 4;' : 'fill:#DFE8F6;stroke:#263B59;stroke-width:3;' });
          svgEl(g, 'text', { x: wx + ww / 2, y: panY - 11, 'text-anchor': 'middle', style: 'font:700 20px var(--font-sans); fill:#1F2D3D;' }, '', FN(e.m, 2));
        }
        svgEl(g, 'text', { x: px, y: ey - 30, 'text-anchor': 'middle', style: 'font:700 24px var(--font-sans); fill:#1F2D3D; paint-order:stroke; stroke:#fff; stroke-width:7px;' }, '', side[3]);
        svgEl(g, 'text', { x: px, y: panY + 42, 'text-anchor': 'middle', style: 'font:600 19px var(--font-sans); fill:#5B6B82; paint-order:stroke; stroke:#fff; stroke-width:6px;' }, '', '式子：' + exprStr(e));
        svgEl(g, 'text', { x: px, y: panY + 88, 'text-anchor': 'middle', style: 'font:700 23px var(--font-sans); fill:#1E47A8; paint-order:stroke; stroke:#fff; stroke-width:7px;' }, '', '数值 = ' + FN(MC.exprVal(e, s.xTrial), 2));
      });
      // 顶部试值读数条（纯测量值，学生模式也保留）
      var msg = '试值 x = ' + FN(s.xTrial) + '：左盘 ' + FN(m.vl, 2) + '，右盘 ' + FN(m.vr, 2) + '，差 ' + FN(m.diff, 2);
      svgEl(g, 'text', { x: cx, y: area.y + 32, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:700 25px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:7px;' }, '', msg);
      var st2 = m.balanced ? '天平水平平衡（左右两盘当前数值相等）' : (m.diff > 0 ? '左盘较重：左盘当前数值更大（左低右高）' : '右盘较重：右盘当前数值更大（右低左高）');
      svgEl(g, 'text', { x: cx, y: area.y + area.h - 22, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:600 23px var(--font-sans); fill:' + (m.balanced ? '#137049' : '#4B658A') + '; paint-order:stroke; stroke:#fff; stroke-width:6px;' }, '', st2);
    },
    syncHandles: function () {},
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 1.1;
      var mid = (s.L.k !== 0 && s.R.k !== s.L.k) ? ((s.R.m - s.L.m) / (s.L.k - s.R.k)) : 4;
      s.xTrial = Math.round((mid + 3.5 * Math.sin(s.phase)) * 100) / 100;
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.L = { k: 2, m: 3 }; s.R = { k: 0, m: 11 }; s.ops = ['初始方程 2x + 3 = 11']; s.xTrial = 2; }
      if (i === 1) { s.L = { k: 2, m: 0 }; s.R = { k: 0, m: 8 }; s.ops = ['两边同减 3 → 2x = 8']; s.xTrial = 3; }
      if (i === 2) { s.L = { k: 1, m: 0 }; s.R = { k: 0, m: 4 }; s.ops = ['两边同除以 2 → x = 4']; s.xTrial = 4; }
      if (i === 3) { s.L = { k: 2, m: 3 }; s.R = { k: 0, m: 11 }; s.xTrial = 5; s.ops = ['试值检验：比较试值下左右两边数值']; }
      if (i === 4) { s.L = { k: 2, m: 3 }; s.R = { k: 0, m: 11 }; s.xTrial = 4; s.ops = ['检验：x = 4 时左边 2×4+3 = 11 = 右边']; }
    },
    formula: function (m, s) {
      var body = '<div style="font-size:20px;font-weight:700;margin-bottom:4px;">' + exprStr(s.L) + ' = ' + exprStr(s.R) + '</div>';
      if (m.solType === 'unique') return body + '理论解：' + tex('$x = ' + FN(m.solX, 3) + '$') + '（代数推导）';
      return body + (m.solType === 'identity' ? '两边完全相同：任意实数都是解' : '两边恒不等：无解（矛盾）');
    },
    readouts: function (m, s) {
      return [['试值 x', FN(s.xTrial), true], ['天平状态', m.balanced ? '水平平衡' : '倾斜'], ['左盘数值', FN(m.vl, 2)], ['右盘数值', FN(m.vr, 2)], ['左右差(左−右)', FN(m.diff, 2)], ['数学精确解', m.solText]];
    },
    stateInfo: function (m, s, reveal) {
      if (m.balanced) return { tag: '试值下天平平衡', text: reveal ? '当 x = ' + FN(s.xTrial) + ' 时等式左右相等，它正是方程的解。' : '左右两盘在当前试值下质量相等，横梁水平。' };
      return { tag: '试值尚未使两边相等', warn: true, text: '天平倾斜是因为左右两盘数值不等（差 ' + FN(m.diff, 2) + '）；方程的解是让两盘相等的那个特殊试值。' };
    },
    challengeReady: function (s) {
      var m = MC.modelBalance(s);
      if (m.balanced && Math.abs(s.xTrial - 4) < 1e-6) return { ok: true, msg: '试值 x = 4，天平水平平衡！请判断结论。' };
      if (m.balanced) return { ok: true, msg: '当前试值 x = ' + FN(s.xTrial) + ' 已使天平平衡（注意本题问的是方程 2x+3=11 的解）。' };
      return { ok: false, msg: '天平还在倾斜：请把“试值 x”调到让横梁水平的数值（当前试值 ' + FN(s.xTrial) + '）。' };
    }
  };
  function negKLabel() { return false; }

  /* ========== 03 平行线与截线 ========== */
  MV_TYPES.parallel = {
    defaults: { alpha1: 0, delta: 0, lockParallel: true, phi: 62, relMode: 'corresponding', auxLines: true },
    params: [
      { key: 'alpha1', label: '直线 l₁ 倾角 α₁（度）', min: -20, max: 20, step: 1 },
      { key: 'delta', label: 'l₂ 相对偏角 δ（非联动生效）', min: -20, max: 20, step: 1, hideWhen: function (s) { return s.lockParallel; } },
      { key: 'phi', label: '截线倾角 φ（度）', min: 38, max: 142, step: 1 }
    ],
    controls: function (s) {
      return '<div class="mv-c-sec-t">角关系组高亮 <small>教材编号 1–8</small></div>' +
        '<div class="mv-c-seg" style="flex-wrap:wrap;margin-bottom:10px;">' +
        [['corresponding', '同位角'], ['alternate', '内错角'], ['interior', '同旁内角'], ['none', '不高亮']].map(function (p) {
          return '<button type="button" data-mv-act="rel" data-val="' + p[0] + '" class="' + (s.relMode === p[0] ? 'mv-on' : '') + '">' + p[1] + '</button>';
        }).join('') + '</div>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="lockParallel"' + (s.lockParallel ? ' checked' : '') + '>平行联动（保持 α₂ = α₁）</label>' +
        '<div class="mv-btn-grid" style="margin-top:6px;">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="parallelOn">恢复平行</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="skew">偏转 8°（不平行）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="phi62">φ = 62°</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="phi80">φ = 80°</button>' +
        '</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'rel') { s.relMode = val; return true; }
      if (act === 'parallelOn') { s.lockParallel = true; s.delta = 0; return true; }
      if (act === 'skew') { s.lockParallel = false; s.delta = 8; return true; }
      if (act === 'phi62') { s.phi = 62; return true; }
      if (act === 'phi80') { s.phi = 80; return true; }
      return false;
    },
    model: function (s) { return MC.modelParallel(s); },
    bounds: function () { return [-6.8, -4.6, 6.8, 4.8]; },
    fitOpts: function () { return { pad: 80 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
      var c0 = [0, 0];
      var uT = [Math.cos(m.phi * Math.PI / 180), Math.sin(m.phi * Math.PI / 180)];
      var toPx = function (p) { return [L.X(p[0]), L.Y(p[1])]; };
      var Opx = toPx(c0), dSep = 2.25;
      var I1 = [-dSep * uT[0], -dSep * uT[1]], I2 = [dSep * uT[0], dSep * uT[1]];
      var I1p = toPx(I1), I2p = toPx(I2);
      // 截线沿方向裁在舞台可视矩形内（上下端完整可见，不穿边）
      var uTpx = [Math.cos(m.phi * Math.PI / 180), -Math.sin(m.phi * Math.PI / 180)];
      var tRect = [L.area.x + 22, L.area.y + 22, L.area.x + L.area.w - 22, L.area.y + L.area.h - 22];
      var tEndsPx = D.lineRectEnds(Opx, uTpx, tRect);
      geoLine(g, tEndsPx[0], tEndsPx[1], 'bd-main bd-observe nm-focus');
      geoSeg(S, tEndsPx[0], tEndsPx[1]);
      var cross1 = lineExtendClip(I1, m.alpha1, L), cross2 = lineExtendClip(I2, m.alpha2, L);
      geoLine(g, cross1[0], cross1[1], 'bd-main bd-subject'); geoSeg(S, cross1[0], cross1[1]);
      geoLine(g, cross2[0], cross2[1], 'bd-main bd-subject'); geoSeg(S, cross2[0], cross2[1]);
      // 非平行时画出延长相交方向提示
      if (!m.parallel && m.crossPt) {
        var cp = toPx(m.crossPt);
        var box = [L.area.x + 36, L.area.y + 36, L.area.x + L.area.w - 36, L.area.y + L.area.h - 36];
        if (cp[0] >= box[0] && cp[0] <= box[2] && cp[1] >= box[1] && cp[1] <= box[3]) {
          svgEl(g, 'circle', { cx: cp[0], cy: cp[1], r: 9 }, 'bd-dot-alert');
          geoReserve(S, cp, 18);
          geoName(g, S, cp, '两线交点', 90, 18);
          geoLine(g, I1p, cp, 'bd-aux bd-dash'); geoLine(g, I2p, cp, 'bd-aux bd-dash');
        } else {
          // 画边缘方向箭头指示交点方位
          var pA = I2p, dirL = MC.sub(cp, I2p), dL = Math.hypot(dirL[0], dirL[1]) || 1; dirL = [dirL[0] / dL, dirL[1] / dL];
          var q0 = [pA[0] + dirL[0] * 190, pA[1] + dirL[1] * 190], q1 = [pA[0] + dirL[0] * 258, pA[1] + dirL[1] * 258];
          if (q1[0] > L.area.x + 40 && q1[0] < L.area.x + L.area.w - 40 && q1[1] > L.area.y + 70 && q1[1] < L.area.y + L.area.h - 50) D.arrow(g, q0, q1, 'bd-aux bd-alert', 'bd-dot-alert');
          svgEl(g, 'text', { x: L.area.x + 26, y: L.area.y + 32, 'text-anchor': 'start', style: 'font:600 21px var(--font-sans); fill:#A64214; paint-order:stroke; stroke:#fff; stroke-width:7px;' }, '', '提示：两线延长交点在画面外（距 O 约 ' + FN(Math.hypot(m.crossPt[0], m.crossPt[1]), 1) + ' 单位）');
        }
      }
      // 高亮集合
      var hlNums = {}, pairList = [];
      if (m.groups[s.relMode]) {
        m.groups[s.relMode].forEach(function (pr) { hlNums[pr[0]] = true; hlNums[pr[1]] = true; pairList.push(pr); });
      }
      // 画 8 个角弧与编号：2/6 右上，1/5 左上，3/7 左下，4/8 右下
      function drawFour(ip, alpha, isTop) {
        var off = isTop ? 0 : 4;
        var info = [
          { n: 1 + off, d0: m.phi, sw: alpha + 180 - m.phi },
          { n: 2 + off, d0: alpha, sw: m.phi - alpha },
          { n: 3 + off, d0: alpha + 180, sw: m.phi - alpha },
          { n: 4 + off, d0: m.phi + 180, sw: alpha + 180 - m.phi }
        ];
        info.forEach(function (q) {
          var on = !!hlNums[q.n];
          var cls = on ? (s.relMode === 'alternate' ? 'bd-main bd-compare nm-focus' : 'bd-main bd-observe nm-focus') : 'bd-aux bd-guide';
          if (on) {
            var p0 = geoAt(ip, 50, q.d0), p1 = geoAt(ip, 50, q.d0 + q.sw);
            D.fillOnly(g, [ip, p0, geoAt(ip, 62, q.d0 + q.sw / 2), p1], s.relMode === 'alternate' ? 'var(--compare-fill)' : 'var(--observe-fill)', 0.55);
          }
          geoArc(g, ip, q.d0, q.sw, on ? 52 : 44, cls);
          if (S) geoRing(S, ip, 52, q.d0, q.sw);
          // 扇形编号放在角平分线上、弧线外侧
          var midDeg = q.d0 + q.sw / 2, lp = geoAt(ip, 88, midDeg);
          var t = svgEl(g, 'text', { x: lp[0], y: lp[1] + 10, 'text-anchor': 'middle', style: 'font:700 30px var(--font-sans); fill:' + (on ? '#1F2D3D' : '#5B6B82') + '; paint-order:stroke; stroke:#FFFFFF; stroke-width:8px;' }, '', String(q.n));
          if (S) geoReserve(S, lp, 22);
        });
      }
      // I2p 为画面上方交点（标 1–4：左上、右上、左下、右下），I1p 为下方交点（标 5–8），与 m.angles 及教材一致
      drawFour(I2p, m.alpha2, true);
      drawFour(I1p, m.alpha1, false);
      // 线与截线标签（锚点取舞台内安全位置，经 S 避让角编号）
      var tEndInner = [Opx[0] + (tEndsPx[1][0] - Opx[0]) * 0.88, Opx[1] + (tEndsPx[1][1] - Opx[1]) * 0.88];
      geoName(g, S, tEndInner, '截线 t', m.phi + 35, 12);
      var uL1 = [Math.cos(m.alpha1 * Math.PI / 180), Math.sin(m.alpha1 * Math.PI / 180)], uL2 = [Math.cos(m.alpha2 * Math.PI / 180), Math.sin(m.alpha2 * Math.PI / 180)];
      var r1 = [I1p[0] - uL1[0] * 140, I1p[1] + uL1[1] * 140];
      var r2 = [I2p[0] + uL2[0] * 140, I2p[1] - uL2[1] * 140];
      geoName(g, S, r1, 'l₁', 90, 12);
      geoName(g, S, r2, 'l₂', 90, 12);
      geoReserve(S, I1p, 16); geoReserve(S, I2p, 16);
      svgEl(g, 'circle', { cx: I1p[0], cy: I1p[1], r: 6 }, 'nm-dot');
      svgEl(g, 'circle', { cx: I2p[0], cy: I2p[1], r: 6 }, 'nm-dot');
    },
    syncHandles: function (ctx, L, m, s, api) {
      var toPx = function (p) { return [L.X(p[0]), L.Y(p[1])]; };
      var uT = [Math.cos(m.phi * Math.PI / 180), Math.sin(m.phi * Math.PI / 180)], dSep = 2.25;
      var Opx = [L.X(0), L.Y(0)];
      var I1m = [-dSep * uT[0], -dSep * uT[1]], I2m = [dSep * uT[0], dSep * uT[1]];
      var I1p = toPx(I1m), I2p = toPx(I2m);
      var radT = Math.min(L.area.w, L.area.h) * 0.36;
      var tEndPx = [Opx[0] + uT[0] * radT, Opx[1] - uT[1] * radT];
      D.handle(ctx, 'T', 'observe', { ring: true }, tEndPx, onCircle(Opx, radT), function (px, py) {
        var ang = Math.atan2(-(py - Opx[1]), px - Opx[0]) * 180 / Math.PI;
        ang = MC.mod(ang, 180);
        if (ang < 38) ang = 38; if (ang > 142) ang = 142;
        api.set({ phi: Math.round(ang) });
      });
      var u1 = [Math.cos(m.alpha1 * Math.PI / 180), Math.sin(m.alpha1 * Math.PI / 180)], u2 = [Math.cos(m.alpha2 * Math.PI / 180), Math.sin(m.alpha2 * Math.PI / 180)];
      var h1p = toPx([I1m[0] - 4.4 * u1[0], I1m[1] - 4.4 * u1[1]]);
      D.handle(ctx, 'L1', 'subject', { axis: 'x' }, h1p, null, function (px, py) {
        var deg = Math.atan2(-(py - I1p[1]), px - I1p[0]) * 180 / Math.PI;
        deg = MC.mod(deg + 90, 180) - 90;
        api.set({ alpha1: Math.round(MC.clamp(deg, -20, 20)) });
      });
      var h2p = toPx([I2m[0] + 4.4 * u2[0], I2m[1] + 4.4 * u2[1]]);
      D.handle(ctx, 'L2', 'compare', { axis: 'x' }, h2p, null, function (px, py) {
        var deg = Math.atan2(-(py - I2p[1]), px - I2p[0]) * 180 / Math.PI;
        deg = MC.mod(deg + 90, 180) - 90;
        deg = MC.clamp(deg, -20, 20);
        api.set({ lockParallel: false, delta: Math.round((deg - MC.clamp(Number(ctx.api.getS().alpha1), -20, 20)) * 10) / 10 });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 0.85;
      s.phi = Math.round(90 + 38 * Math.sin(s.phase));
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.lockParallel = true; s.alpha1 = 0; s.delta = 0; s.phi = 62; s.relMode = 'none'; }
      if (i === 1) { s.lockParallel = true; s.alpha1 = 0; s.delta = 0; s.phi = 62; s.relMode = 'corresponding'; }
      if (i === 2) { s.lockParallel = true; s.relMode = 'alternate'; }
      if (i === 3) { s.lockParallel = true; s.relMode = 'interior'; }
      if (i === 4) { s.lockParallel = false; s.delta = 9; s.relMode = 'corresponding'; }
    },
    formula: function (m, s) {
      var a = m.angles;
      if (s.relMode === 'corresponding') return '同位角：∠1 = ' + FN(a[1]) + '°，∠5 = ' + FN(a[5]) + '°<br>∠1 − ∠5 = <b>' + FN(a[1] - a[5], 2) + '°</b>';
      if (s.relMode === 'alternate') return '内错角：∠3 = ' + FN(a[3]) + '°，∠6 = ' + FN(a[6]) + '°<br>∠3 − ∠6 = <b>' + FN(a[3] - a[6], 2) + '°</b>';
      if (s.relMode === 'interior') return '同旁内角：∠3 = ' + FN(a[3]) + '°，∠5 = ' + FN(a[5]) + '°<br>∠3 + ∠5 = <b>' + FN(a[3] + a[5], 2) + '°</b>';
      return '交点角总览：∠2 = ' + FN(a[2]) + '°，∠4 = ' + FN(a[4]) + '°<br>对顶 ∠2 与 ∠3 相等（均为 ' + FN(a[2]) + '°）';
    },
    readouts: function (m, s) {
      var a = m.angles;
      return [['α₁ / α₂', FN(m.alpha1, 1) + '° / ' + FN(m.alpha2, 1) + '°'], ['截线 φ', FN(m.phi) + '°'], ['同位角 ∠1, ∠5', FN(a[1], 1) + '° , ' + FN(a[5], 1) + '°'], ['内错角 ∠3, ∠6', FN(a[3], 1) + '° , ' + FN(a[6], 1) + '°'], ['同旁内 ∠3+∠5', FN(a[3] + a[5], 1) + '°', true], ['两线位置', m.parallel ? '平行 l₁ ∥ l₂' : '不平行（相交）', true]];
    },
    stateInfo: function (m, s, reveal) {
      if (m.parallel) return { tag: '两直线平行', text: reveal ? '当前同位角相等、内错角相等、同旁内角互补，三条判定与三条性质同时成立。' : '平行状态下三组角的差与和的读数如右表，可任意转动截线 φ 继续观察。' };
      return { tag: '两线不平行：三组关系均失效', warn: true, text: '同位角之差 ≠ 0、内错角之差 ≠ 0、同旁内角之和 ≠ 180°；只要满足其中一条相等/互补条件，就能反过来判定平行。' };
    },
    challengeReady: function (s) {
      if (s.lockParallel && Math.abs(Number(s.phi) - 80) < 1e-6) return { ok: true, msg: '平行联动开启，φ 已调至 80°，∠3 与 ∠6 读数已更新。' };
      return { ok: false, msg: '请先开启“平行联动”，并把截线倾角 φ 调到 80°（当前 φ=' + FN(s.phi) + (s.lockParallel ? '' : '，且联动未开启') + '）。' };
    }
  };
  function lineExtendClip(I, alphaDeg, L) {
    var r = alphaDeg * Math.PI / 180, u = [Math.cos(r), Math.sin(r)];
    var box = [L.area.x - 40, L.area.y - 20, L.area.x + L.area.w + 40, L.area.y + L.area.h + 20];
    var pts = [];
    for (var t = -40; t <= 40; t += 0.25) {
      var mx = I[0] + u[0] * t, my = I[1] + u[1] * t, px = L.X(mx), py = L.Y(my);
      if (px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3]) pts.push([px, py]);
    }
    return pts.length >= 2 ? [pts[0], pts[pts.length - 1]] : [[L.X(I[0] - u[0] * 8), L.Y(I[1] - u[1] * 8)], [L.X(I[0] + u[0] * 8), L.Y(I[1] + u[1] * 8)]];
  }

  /* ========== 04 平面直角坐标系与平移 ========== */
  MV_TYPES.coord = {
    defaults: { coordMode: 'point', px: 2.5, py: 2, poly: [[-2, -1.5], [1, -1.5], [-0.5, 2.5]], dx: 2, dy: 1.5, auxLines: true },
    params: [
      { key: 'dx', label: '水平平移 Δx', min: -6, max: 6, step: 0.5, hideWhen: function (s) { return s.coordMode !== 'poly'; } },
      { key: 'dy', label: '竖直平移 Δy', min: -5, max: 5, step: 0.5, hideWhen: function (s) { return s.coordMode !== 'poly'; } }
    ],
    controls: function (s) {
      if (s.coordMode !== 'poly') {
        return '<div class="mv-c-sec-t">模式选择 <small>9.1 / 9.2.2</small></div>' +
          '<div class="mv-c-seg" style="margin-bottom:10px;"><button type="button" data-mv-act="cm" data-val="point" class="mv-on">单点坐标探究</button><button type="button" data-mv-act="cm" data-val="poly">图形平移</button></div>' +
          '<div class="mv-form-grid" style="margin-bottom:8px;">' +
          '<label style="font-size:14px;color:#4B5F7B;">横坐标 x<input type="number" class="mv-p-num" style="width:100%;margin-top:4px;" data-mv-key="px" step="0.5" min="-6" max="6" value="' + s.px + '"></label>' +
          '<label style="font-size:14px;color:#4B5F7B;">纵坐标 y<input type="number" class="mv-p-num" style="width:100%;margin-top:4px;" data-mv-key="py" step="0.5" min="-5" max="5" value="' + s.py + '"></label></div>' +
          '<div class="mv-c-sec-t">快速定位</div>' +
          '<div class="mv-btn-grid-3">' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pq" data-val="1">第一象限</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pq" data-val="2">第二象限</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pq" data-val="3">第三象限</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pq" data-val="4">第四象限</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pq" data-val="x">x 轴上</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pq" data-val="0">原点 O</button>' +
          '</div>';
      }
      return '<div class="mv-c-sec-t">模式选择 <small>拖动顶点或调向量</small></div>' +
        '<div class="mv-c-seg" style="margin-bottom:10px;"><button type="button" data-mv-act="cm" data-val="point">单点坐标探究</button><button type="button" data-mv-act="cm" data-val="poly" class="mv-on">图形平移</button></div>' +
        '<div class="mv-btn-grid-3">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tr" data-val="2,0">右 2</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tr" data-val="-2,0">左 2</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tr" data-val="0,2">上 2</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tr" data-val="0,-2">下 2</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-mv-act="trBack">逆向还原</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="trReset">平移清零</button>' +
        '</div><div style="font-size:14px;color:#5B6B82;line-height:1.5;">蓝色为原像 △ABC（顶点 A/B/C 可拖），橙色为平移后的像 △A′B′C′。</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'cm') { s.coordMode = val; return true; }
      if (act === 'pq') {
        var mp = { 1: [2.5, 2], 2: [-2.5, 2], 3: [-2.5, -2], 4: [2.5, -2], x: [3, 0], '0': [0, 0] };
        s.px = mp[val][0]; s.py = mp[val][1]; return true;
      }
      if (act === 'tr') { var p = val.split(',').map(Number); s.dx += p[0]; s.dy += p[1]; return true; }
      if (act === 'trBack') { s.dx = -s.dx; s.dy = -s.dy; return true; }
      if (act === 'trReset') { s.dx = 0; s.dy = 0; return true; }
      return false;
    },
    model: function (s) { return MC.modelCoord(s); },
    bounds: function () { return [-6.5, -5, 6.5, 5.6]; },
    fitOpts: function () { return { pad: 78 }; },
    axes: function (scene, L, m, s) { return axes(scene, L, { step: 1 }); },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene;
      if (s.coordMode !== 'poly') {
        var x = m.px, y = m.py, sx = L.X(x), sy = L.Y(y);
        if (s.auxLines) {
          if (Math.abs(y) > 1e-7) geoLine(g, [sx, sy], [L.X(x), L.Y(0)], 'bd-aux bd-compare bd-dash');
          if (Math.abs(x) > 1e-7) geoLine(g, [sx, sy], [L.X(0), L.Y(y)], 'bd-aux bd-compare bd-dash');
        }
        placeLabel(g, A, [sx, sy], 'P(' + FN(x, 2) + ', ' + FN(y, 2) + ')', ['ne', 'nw', 'se', 'sw'], 18);
      } else {
        var P = m.poly.map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
        var Q = m.moved.map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
        D.poly(g, P, 'var(--subject-fill)', 'bd-main bd-subject', 0.45);
        D.poly(g, Q, 'var(--observe-fill)', 'bd-main bd-observe nm-focus', 0.6);
        if (s.auxLines) {
          P.forEach(function (p, i) {
            if (Math.hypot(Q[i][0] - p[0], Q[i][1] - p[1]) > 4) D.arrow(g, p, Q[i], 'bd-aux bd-guide bd-dash', 'bd-dot-guide');
          });
          // 代表平移向量的大箭头
          var startM = [-4.5, -3.8], endM = [-4.5 + m.dx, -3.8 + m.dy];
          D.arrow(g, [L.X(startM[0]), L.Y(startM[1])], [L.X(endM[0]), L.Y(endM[1])], 'bd-main bd-observe', 'bd-dot-observe');
          placeLabel(g, A, [L.X((startM[0] + endM[0]) / 2), L.Y((startM[1] + endM[1]) / 2)], '平移向量 (' + FN(m.dx, 1) + ', ' + FN(m.dy, 1) + ')', ['s', 'n', 'w', 'e'], 18);
        }
        var names1 = ['A', 'B', 'C'], names2 = ['A′', 'B′', 'C′'];
        P.forEach(function (p, i) { placeLabel(g, A, p, names1[i], ['w', 'nw', 'sw', 'n'], 18); });
        Q.forEach(function (p, i) { placeLabel(g, A, p, names2[i], ['e', 'ne', 'se', 'n'], 18); });
      }
    },
    syncHandles: function (ctx, L, m, s, api) {
      if (s.coordMode !== 'poly') {
        D.handle(ctx, 'P', 'observe', { axis: 'xy', ring: true }, [L.X(m.px), L.Y(m.py)], function (px, py) {
          var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          x = Math.round(MC.clamp(x, -6, 6) * 2) / 2; y = Math.round(MC.clamp(y, -4.5, 5) * 2) / 2;
          return [L.X(x), L.Y(y)];
        }, function (px, py) {
          var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          api.set({ px: Math.round(MC.clamp(x, -6, 6) * 2) / 2, py: Math.round(MC.clamp(y, -4.5, 5) * 2) / 2 });
        });
        ['V0', 'V1', 'V2'].forEach(function (k) { D.handle(ctx, k, 'subject', { hide: true }); });
      } else {
        D.handle(ctx, 'P', 'observe', { hide: true });
        m.poly.forEach(function (p, i) {
          D.handle(ctx, 'V' + i, 'subject', { axis: 'xy', label: ['A', 'B', 'C'][i] }, [L.X(p[0]), L.Y(p[1])], function (px, py) {
            var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
            return [L.X(Math.round(MC.clamp(x, -6, 5) * 2) / 2), L.Y(Math.round(MC.clamp(y, -4.5, 5) * 2) / 2)];
          }, function (px, py) {
            var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
            var poly = (ctx.api.getS().poly || []).map(function (q) { return q.slice(); });
            poly[i] = [Math.round(MC.clamp(x, -6, 5) * 2) / 2, Math.round(MC.clamp(y, -4.5, 5) * 2) / 2];
            ctx.api.set({ poly: poly });
          });
        });
      }
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 1.05;
      if (s.coordMode !== 'poly') {
        s.px = Math.round(4.2 * Math.sin(s.phase) * 4) / 4;
        s.py = Math.round(3.4 * Math.sin(s.phase * 1.7 + 0.8) * 4) / 4;
      } else {
        s.dx = Math.round(3.5 * Math.sin(s.phase) * 2) / 2;
      }
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.coordMode = 'point'; s.px = 2.5; s.py = 2; }
      if (i === 1) { s.coordMode = 'point'; s.px = 0; s.py = -2; }
      if (i === 2) { s.coordMode = 'poly'; s.dx = 4; s.dy = 2; }
      if (i === 3) { s.coordMode = 'poly'; s.dx = 2.5; s.dy = 2; s.auxLines = true; }
      if (i === 4) { s.coordMode = 'poly'; s.dx = -2; s.dy = -1; }
    },
    formula: function (m, s) {
      if (s.coordMode !== 'poly') return 'P = ' + tex('$(' + FN(m.px, 2) + ', ' + FN(m.py, 2) + ')$') + '<br><span style="font-size:20px;">位置：' + m.pInfo.zone + '</span>';
      return '平移向量 (' + FN(m.dx, 2) + ', ' + FN(m.dy, 2) + ')<br><span style="font-size:20px;">(x, y) → (x + ' + FN(m.dx, 1) + ', y + ' + FN(m.dy, 1) + ')</span>';
    },
    readouts: function (m, s) {
      if (s.coordMode !== 'poly') {
        return [['点 P 坐标', '(' + FN(m.px, 2) + ', ' + FN(m.py, 2) + ')', true], ['所在位置', m.pInfo.zone, true], ['横坐标符号', m.px > 0 ? '正 (+)' : m.px < 0 ? '负 (−)' : '0'], ['纵坐标符号', m.py > 0 ? '正 (+)' : m.py < 0 ? '负 (−)' : '0'], ['到 x 轴距离', FN(Math.abs(m.py), 2)], ['到 y 轴距离', FN(Math.abs(m.px), 2)]];
      }
      return [['Δx（右正左负）', FN(m.dx, 2), true], ['Δy（上正下负）', FN(m.dy, 2), true], ['平移距离 |v|', FN(m.shiftLen, 2)], ['A 平移后', '(' + FN(m.moved[0][0], 1) + ', ' + FN(m.moved[0][1], 1) + ')'], ['B 平移后', '(' + FN(m.moved[1][0], 1) + ', ' + FN(m.moved[1][1], 1) + ')'], ['对应点连线', '互相平行且等长']];
    },
    stateInfo: function (m, s) {
      if (s.coordMode !== 'poly') return { tag: m.pInfo.zone + (m.pInfo.inQuad ? '' : '（不属于任何象限）'), warn: !m.pInfo.inQuad, text: m.pInfo.inQuad ? '点在象限内部，横、纵坐标均不为 0。' : '坐标轴和原点属于象限的分界线，不属于任何一个象限。' };
      return { tag: '平移保持形状大小不变', text: '三对对应点连线长度均为 ' + FN(m.shiftLen, 2) + '，方向一致；对应角大小不变。' };
    },
    challengeReady: function (s) {
      if (s.coordMode === 'poly' && Math.abs(s.dx - 4) < 1e-6 && Math.abs(s.dy - 2) < 1e-6) return { ok: true, msg: '图形已按向量 (4, 2) 平移到位，观察三对顶点坐标变化。' };
      return { ok: false, msg: '请先切到“图形平移”模式，并设置 Δx = 4、Δy = 2（当前 Δx=' + FN(s.dx) + '，Δy=' + FN(s.dy) + (s.coordMode === 'poly' ? '' : '，当前仍在单点模式') + '）。' };
    }
  };

  /* ========== 05 二元一次方程组（图象为拓展演示） ========== */
  MV_TYPES.sys2 = {
    defaults: { a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 0.5, auxLines: true },
    params: [
      { key: 'a1', label: '方程①系数 a₁', min: -4, max: 4, step: 0.5 },
      { key: 'b1', label: '方程①系数 b₁', min: -4, max: 4, step: 0.5 },
      { key: 'c1', label: '方程①常数 c₁', min: -8, max: 8, step: 0.5 },
      { key: 'a2', label: '方程②系数 a₂', min: -4, max: 4, step: 0.5 },
      { key: 'b2', label: '方程②系数 b₂', min: -4, max: 4, step: 0.5 },
      { key: 'c2', label: '方程②常数 c₂', min: -8, max: 8, step: 0.5 }
    ],
    controls: function (s) {
      return '<div class="mv-c-sec-t">两个方程 <small style="color:#9A5B07;">图象交点为数形结合拓展</small></div>' +
        '<div style="font-size:18px;background:#F4F7FD;padding:8px 10px;border-radius:10px;line-height:1.6;margin-bottom:10px;">① ' + eq2Str(s.a1, s.b1, s.c1) + '<br>② ' + eq2Str(s.a2, s.b2, s.c2) + '</div>' +
        '<div class="mv-c-sec-t">典型预设</div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="0">相交(2,1)</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="1">平行无解</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="2">重合无数解</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="3">含竖直线</button>' +
        '</div>' +
        '<button type="button" class="mv-c-btn mv-c-sm" style="width:100%;margin-bottom:6px;" data-mv-act="snapP">把动点 P 移到交点</button>' +
        '<div class="mv-p-row"><div class="mv-p-head"><label>直线①上动点 P 的 x</label><input type="number" class="mv-p-num" data-mv-key="px" step="0.5" value="' + FN(s.px, 2) + '"></div>' +
        '<div class="mv-p-range-line"><input type="range" data-mv-param="px" min="-5" max="5" step="0.1" value="' + s.px + '"></div></div>';
    },
    onAction: function (s, act, val, api) {
      if (act === 'preset') {
        if (val === '0') Object.assign(s, { a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 0.5 });
        if (val === '1') Object.assign(s, { a1: 1, b1: 1, c1: 2, a2: 1, b2: 1, c2: 5, px: 1 });
        if (val === '2') Object.assign(s, { a1: 1, b1: 1, c1: 2, a2: 2, b2: 2, c2: 4, px: 1 });
        if (val === '3') Object.assign(s, { a1: 1, b1: 0, c1: 2, a2: 1, b2: 1, c2: 3, px: 2 });
        return true;
      }
      if (act === 'snapP') {
        var m = api.model();
        if (m.sol) { s.px = m.sol.x; return true; }
        api.toast('当前两直线无唯一交点（无解或无数解），动点沿直线①移动'); return false;
      }
      return false;
    },
    model: function (s) { return MC.modelSys2(s); },
    bounds: function () { return [-5.5, -4.5, 5.5, 5]; },
    fitOpts: function () { return { pad: 80 }; },
    axes: function (scene, L, m, s) { return axes(scene, L, { step: 1 }); },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, rv = s.mode === 'teacher' || !!s.showAnswer;
      // 直线① subject 蓝，直线② compare 紫
      drawLin(g, L, A, m.a1, m.b1, m.c1, 'subject');
      drawLin(g, L, A, m.a2, m.b2, m.c2, m.relation === 'coincident' ? 'observe' : 'compare');
      // 两直线各自独立的线段标注 l₁、l₂（位置经 placeLabel 避开曲线、坐标轴与已有标签）
      var ringCands = [[-34, -30, 'end'], [34, -30, 'start'], [-34, 34, 'end'], [34, 34, 'start'], [0, -44, 'middle'], [0, 48, 'middle'], [56, -14, 'start'], [-56, -14, 'end'], [56, 30, 'start'], [-56, 30, 'end'], [0, -70, 'middle'], [0, 76, 'middle']];
      var aL1 = lineLabelAnchor(m.a1, m.b1, m.c1, 'left', L, A), aL2 = lineLabelAnchor(m.a2, m.b2, m.c2, 'right', L, A);
      var avoidPts = [[L.X(0), L.Y(0)], [L.X(m.px), L.Y(m.py)]];
      aL1 = lineLabelAnchor(m.a1, m.b1, m.c1, 'left', L, A, avoidPts);
      aL2 = lineLabelAnchor(m.a2, m.b2, m.c2, 'right', L, A, avoidPts);
      D.safeLabel(g, aL1, 'l₁', ringCands, { A: A, fill: '#1E47A8', size: 27 });
      D.safeLabel(g, aL2, 'l₂', ringCands, { A: A, fill: m.relation === 'coincident' ? '#D95D14' : '#6945D6', size: 27 });
      var Ppx = [L.X(m.px), L.Y(m.py)];
      var nearSol = m.sol && Math.hypot(m.px - m.sol.x, m.py - m.sol.y) < 0.65;
      if (m.sol) {
        var sx = L.X(m.sol.x), sy = L.Y(m.sol.y);
        svgEl(g, 'circle', { cx: sx, cy: sy, r: 7 }, 'bd-dot-observe');
        var solTxt = nearSol ? (rv ? ('P = 解 (' + FN(m.sol.x, 2) + ', ' + FN(m.sol.y, 2) + ')') : 'P 到达公共点') : (rv ? ('解 (' + FN(m.sol.x, 2) + ', ' + FN(m.sol.y, 2) + ')') : '公共点');
        D.safeLabel(g, [sx, sy], solTxt, ringCands, { A: A, fill: '#15803D', size: 24 });
      }
      if (!nearSol) D.safeLabel(g, Ppx, 'P', ringCands, { A: A, fill: '#D95D14', size: 27 });
    },
    syncHandles: function (ctx, L, m, s, api) {
      var p1, p2;
      if (Math.abs(m.b1) > 1e-9) { p1 = [L.X(-6), L.Y((m.c1 + 6 * m.a1) / m.b1)]; p2 = [L.X(6), L.Y((m.c1 - 6 * m.a1) / m.b1)]; }
      else { p1 = [L.X(m.c1 / m.a1), L.Y(-8)]; p2 = [L.X(m.c1 / m.a1), L.Y(8)]; }
      D.handle(ctx, 'P', 'observe', { axis: Math.abs(m.b1) > 1e-9 ? 'xy' : 'y', ring: true }, [L.X(m.px), L.Y(m.py)], onSegment(p1, p2), function (px, py) {
        var mx = (px - L.X(0)) / (L.X(1) - L.X(0));
        api.set({ px: Math.round(MC.clamp(mx, -5, 5) * 20) / 20 });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 0.9;
      s.px = Math.round(3.6 * Math.sin(s.phase) * 20) / 20;
    },
    stepsApply: function (s, i) {
      if (i === 0) Object.assign(s, { a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: -1 });
      if (i === 1) Object.assign(s, { a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 2 });
      if (i === 2) Object.assign(s, { a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 0.8 });
      if (i === 3) Object.assign(s, { a1: 1, b1: 1, c1: 2, a2: 1, b2: 1, c2: 5, px: 0.5 });
      if (i === 4) Object.assign(s, { a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 2 });
    },
    formula: function (m, s, cfg, reveal) {
      var html = '<div style="font-size:18px;font-weight:600;">① ' + eq2Str(m.a1, m.b1, m.c1) + '<br>② ' + eq2Str(m.a2, m.b2, m.c2) + '</div>';
      if (reveal) html += '<div style="font-size:17px;color:#1E47A8;margin-top:6px;">消元步骤：' + m.subst.slice(0, 2).join(' → ') + '</div>';
      else html += '<div style="font-size:16px;color:#5B6B82;margin-top:4px;">教材主要解法：代入消元法、加减消元法（图象交点为数形结合拓展演示）。</div>';
      return html;
    },
    readouts: function (m) {
      return [['行列式 D=a₁b₂−a₂b₁', FN(m.D, 2)], ['两线关系', m.relation === 'intersect' ? '相交（唯一解）' : m.relation === 'parallel' ? '平行（无解）' : m.relation === 'coincident' ? '重合（无数解）' : '方程无效', true], ['交点 / 公共解', m.sol ? '(' + FN(m.sol.x, 3) + ', ' + FN(m.sol.y, 3) + ')' : '无唯一解'], ['动点 P', '(' + FN(m.px, 2) + ', ' + FN(m.py, 2) + ')', true], ['代入①左−右', FN(m.r1, 3)], ['代入②左−右', FN(m.r2, 3), true]];
    },
    stateInfo: function (m, s, reveal) {
      if (m.relation === 'intersect') return { tag: '相交：图象上存在公共点（拓展视角）', text: '代入①残差为 ' + FN(m.r1, 3) + '，代入②残差为 ' + FN(m.r2, 3) + '；两残差同时为 0 时 P 就在交点。教材规定的主要解法为代入消元与加减消元。' };
      if (m.relation === 'parallel') return { tag: '平行：无公共点（无解）', warn: true, text: '两条直线斜率相等但不重合，永远不相交；加减消元会得到矛盾等式。' };
      return { tag: '重合：无数公共点（无数组解）', text: '两个方程表示同一条直线，满足①的点也都满足②；消元时得到 0 = 0。' };
    },
    challengeReady: function (s) {
      var m = MC.modelSys2(s);
      if (m.sol && Math.abs(m.px - m.sol.x) < 0.05 && Math.abs(m.py - m.sol.y) < 0.05) return { ok: true, msg: '动点 P 已到达交点，两个方程的代入残差都约为 0！' };
      return { ok: false, msg: '动点 P 还没到交点：请拖动 P 或把“直线①上动点 x”调到使 P=(2, 1)（当前 P=(' + FN(m.px, 2) + ', ' + FN(m.py, 2) + ')）。' };
    }
  };
  function eq2Str(a, b, c) {
    var s = '';
    if (Math.abs(a) > 1e-9) s += (a === 1 ? '' : a === -1 ? '−' : FN(a, 2)) + 'x';
    if (Math.abs(b) > 1e-9) s += (b > 0 ? (s ? ' + ' : '') : (s ? ' − ' : '−')) + (Math.abs(b) === 1 ? '' : FN(Math.abs(b), 2)) + 'y';
    if (!s) s = '0';
    return s + ' = ' + FN(c, 2);
  }
  function drawLin(g, L, A, a, b, c, color) {
    var xr = L.x || [L.view[0], L.view[2]], yr = L.y || [L.view[1], L.view[3]];
    if (Math.abs(b) > 1e-9) {
      plot(g, L, function (x) { return (c - a * x) / b; }, { color: color, label: false });
    } else if (Math.abs(a) > 1e-9) {
      var x0 = c / a;
      if (x0 >= xr[0] && x0 <= xr[1]) geoLine(g, [L.X(x0), L.Y(yr[0])], [L.X(x0), L.Y(yr[1])], 'bd-main bd-' + color + ' bd-focus');
    }
  }
  function clampNum(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lineLabelAnchor(a, b, c, side, L, A, avoid) {
    var xr = A.clip ? [A.clip[0], A.clip[2]] : [L.view[0], L.view[2]], yr = A.clip ? [A.clip[1], A.clip[3]] : [L.view[1], L.view[3]];
    var box = [L.area.x + 95, L.area.y + 64, L.area.x + L.area.w - 95, L.area.y + L.area.h - 74];
    var fr = side === 'left' ? [0.2, 0.3, 0.14, 0.38] : [0.8, 0.7, 0.86, 0.62];
    for (var i = 0; i < fr.length; i++) {
      var x, y;
      if (Math.abs(b) > 1e-6) { x = xr[0] + (xr[2] - xr[0]) * fr[i]; y = (c - a * x) / b; }
      else if (Math.abs(a) > 1e-6) { x = c / a; y = yr[0] + (yr[1] - yr[0]) * fr[i]; }
      else continue;
      var px = [L.X(x), L.Y(y)];
      if (px[0] >= box[0] && px[0] <= box[2] && px[1] >= box[1] && px[1] <= box[3]) return px;
    }
    // 采样直线在内缩框内的可见段，避开原点附近与动点 P，优先取左端/右端远离交点簇的位置
    if (Math.abs(b) > 1e-9 || Math.abs(a) > 1e-9) {
      var box2 = [L.area.x + 74, L.area.y + 86, L.area.x + L.area.w - 74, L.area.y + L.area.h - 88], cands = [];
      for (var s = 0; s <= 40; s++) {
        var f = s / 40, x2, y2;
        if (Math.abs(b) > 1e-9) { x2 = (A.clip ? A.clip[0] : -6) + ((A.clip ? A.clip[2] : 6) - (A.clip ? A.clip[0] : -6)) * f; y2 = (c - a * x2) / b; }
        else { x2 = c / a; y2 = (A.clip ? A.clip[1] : -5) + ((A.clip ? A.clip[3] : 5) - (A.clip ? A.clip[1] : -5)) * f; }
        var p2 = [L.X(x2), L.Y(y2)];
        if (p2[0] < box2[0] || p2[0] > box2[2] || p2[1] < box2[1] || p2[1] > box2[3]) continue;
        var minD = 1e9;
        (avoid || []).forEach(function (av) { minD = Math.min(minD, Math.hypot(p2[0] - av[0], p2[1] - av[1])); });
        if (minD < 115) continue;
        cands.push({ p: p2, x: p2[0] });
      }
      if (cands.length) {
        cands.sort(function (u, v) { return side === 'left' ? u.x - v.x : v.x - u.x; });
        return cands[0].p;
      }
    }
    return [MC.clamp(L.X(Math.abs(b) > 1e-6 ? 0 : (c / (a || 1))), box[0], box[2]), MC.clamp(L.Y(0), box[1], box[3])];
  }
})();

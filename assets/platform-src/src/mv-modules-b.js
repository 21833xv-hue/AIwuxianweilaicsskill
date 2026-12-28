/* 模块 06—10：三角形角与三线、全等判定、轴对称与最短路径、勾股面积拼图、一次函数 */
(function () {
  'use strict';
  window.MV_TYPES = window.MV_TYPES || {};
  var MC = window.MathCore, D = window.MV_DRAW, FN = MC.fnum;

  function autoBounds(pts, minW, minH, margin) {
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var w = Math.max(minW, x1 - x0 + 2 * margin), h = Math.max(minH, y1 - y0 + 2 * margin), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
  }
  function bisFoot(V, P, Q) {
    var vp = MC.dist(V, P), vq = MC.dist(V, Q);
    if (vp + vq < 1e-9) return MC.mid(P, Q);
    return [(vq * P[0] + vp * Q[0]) / (vp + vq), (vq * P[1] + vp * Q[1]) / (vp + vq)];
  }
  function projParam(p, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
    return ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  }
  function segLabel(g, S, aPx, bPx, text, outwardFromPx) {
    var mid = geoMix(aPx, bPx, 0.5), toward = geoDir(outwardFromPx, mid);
    geoAlong(g, S, aPx, bPx, text, toward, { gap: 10 });
  }

  /* ========== 06 三角形角与三线 ========== */
  MV_TYPES.triang = {
    defaults: {
      A: [-3.0, -1.5], B: [3.0, -1.5], C: [0.8, 2.6],
      showMedian: true, showAlt: false, showBis: false, extVertex: 'C', showExt: true, auxLines: true
    },
    params: [],
    controls: function (s) {
      return '<div class="mv-c-sec-t">三条重要线段 <small style="font-size:13px;">可叠加</small></div>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showMedian"' + (s.showMedian ? ' checked' : '') + '><span style="color:#1E47A8;">●</span> 中线（连对边中点）</label>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showAlt"' + (s.showAlt ? ' checked' : '') + '><span style="color:#6945D6;">●</span> 高（垂直对边，紫）</label>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showBis"' + (s.showBis ? ' checked' : '') + '><span style="color:#D95D14;">●</span> 角平分线（橙，关联14.3）</label>' +
        '<div class="mv-c-sec-t" style="margin-top:4px;">画外角的顶点</div>' +
        '<div class="mv-c-seg" style="margin-bottom:8px;">' + ['A', 'B', 'C'].map(function (v) { return '<button type="button" data-mv-act="extV" data-val="' + v + '" class="' + (s.extVertex === v ? 'mv-on' : '') + '">顶点 ' + v + '</button>'; }).join('') + '</div>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showExt"' + (s.showExt ? ' checked' : '') + '>显示外角及外角弧</label>' +
        '<div class="mv-c-sec-t" style="margin-top:4px;">形状预设（也可直接拖顶点）</div>' +
        '<div class="mv-btn-grid-3">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="acute">锐角</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="right">等腰直角</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="obtuse">钝角</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="iso">等腰锐角</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="flat">三点共线</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="preset" data-val="acute2">随机锐角</button>' +
        '</div>' +
        '<div style="font-size:14px;color:#5B6B82;line-height:1.5;">坐标输入（精确构造）：<br>' + ['A', 'B', 'C'].map(function (k) {
          return k + ' (' + '<input type="number" class="mv-p-num" style="width:66px;" data-mv-pt="' + k + '" data-idx="0" value="' + FN(s[k][0], 2) + '">, <input type="number" class="mv-p-num" style="width:66px;" data-mv-pt="' + k + '" data-idx="1" value="' + FN(s[k][1], 2) + '">) ';
        }).join('') + '</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'extV') { s.extVertex = val; return true; }
      if (act === 'preset') {
        if (val === 'acute') { s.A = [-3, -1.5]; s.B = [3, -1.5]; s.C = [0.8, 2.6]; }
        if (val === 'acute2') { s.A = [-2.8, -1.8]; s.B = [3.2, -1.2]; s.C = [-0.4, 3.0]; }
        if (val === 'right') { s.A = [0, -1.5]; s.B = [3.4, -1.5]; s.C = [0, 1.9]; }
        if (val === 'obtuse') { s.A = [-3.2, -1.6]; s.B = [3.2, -1.6]; s.C = [2.5, -0.35]; }
        if (val === 'iso') { s.A = [-2.8, -1.5]; s.B = [2.8, -1.5]; s.C = [0, 3.1]; }
        if (val === 'flat') { s.A = [-3, -1]; s.B = [0.2, 0.05]; s.C = [3, 1.1]; }
        return true;
      }
      return false;
    },
    model: function (s) { return MC.modelTriang(s); },
    bounds: function (m, s) { return autoBounds([s.A, s.B, s.C], 8.6, 6.4, 1.5); },
    fitOpts: function () { return { pad: 88 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
      var Ap = [L.X(s.A[0]), L.Y(s.A[1])], Bp = [L.X(s.B[0]), L.Y(s.B[1])], Cp = [L.X(s.C[0]), L.Y(s.C[1])];
      var pts = { A: Ap, B: Bp, C: Cp }, Cm = geoCenter([Ap, Bp, Cp]);
      if (m.degenerate) {
        geoLine(g, Ap, Bp, 'bd-main bd-subject'); geoLine(g, Bp, Cp, 'bd-main bd-subject');
        ['A', 'B', 'C'].forEach(function (k) { svgEl(g, 'circle', { cx: pts[k][0], cy: pts[k][1], r: 9 }, 'bd-dot-subject'); geoReserve(S, pts[k], 18); geoName(g, S, pts[k], k, 120, 20); });
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + 44, 'text-anchor': 'middle', style: 'font:700 30px var(--font-sans); fill:#A64214; paint-order:stroke; stroke:#fff; stroke-width:8px;' }, '', '三点共线：不能构成三角形（内角读数显示为“—”，不构成 NaN）');
        return;
      }
      D.poly(g, [Ap, Bp, Cp], 'var(--subject-fill)', 'bd-main bd-subject', 0.32);

      // 中线：蓝，带中点与等长记号
      if (s.showMedian) {
        var mids = { A: [MC.mid(Bp, Cp), Bp, Cp], B: [MC.mid(Ap, Cp), Ap, Cp], C: [MC.mid(Ap, Bp), Ap, Bp] };
        ['A', 'B', 'C'].forEach(function (k) {
          var V = pts[k], M = mids[k][0], p = mids[k][1], q = mids[k][2];
          geoLine(g, V, M, 'bd-main bd-subject'); geoSeg(S, V, M);
          svgEl(g, 'circle', { cx: M[0], cy: M[1], r: 6 }, 'bd-dot-subject');
          geoTicks(g, M, p, 1, 'bd-ink bd-thin');
          geoTicks(g, M, q, 1, 'bd-ink bd-thin');
        });
      }
      // 高：紫，垂足直角符号，钝角时画对边延长虚线
      if (s.showAlt) {
        var sides = { A: ['B', 'C'], B: ['A', 'C'], C: ['A', 'B'] };
        ['A', 'B', 'C'].forEach(function (k) {
          var V = pts[k], P = pts[sides[k][0]], Q = pts[sides[k][1]];
          var F = MC.footOnLine(V, P, Q), t = projParam(F, P, Q);
          if (t < -1e-6 || t > 1 + 1e-6) {
            var near = t < 0 ? P : Q, far = t < 0 ? Q : P;
            var E = [near[0] + (near[0] - F[0]) * 0.08, near[1] + (near[1] - F[1]) * 0.08];
            geoLine(g, near, F, 'bd-aux bd-dash'); geoSeg(S, near, F);
          }
          geoLine(g, V, F, 'bd-main bd-compare'); geoSeg(S, V, F);
          svgEl(g, 'circle', { cx: F[0], cy: F[1], r: 5.5 }, 'bd-dot-compare');
          var u = geoUnit(F, V), v = geoUnit(F, t < 0.5 ? Q : P);
          geoRight(g, F, u, v, 18, 'bd-ink bd-thin', S);
        });
      }
      // 角平分线：橙
      if (s.showBis) {
        var bA = bisFoot(s.A, s.B, s.C), bB = bisFoot(s.B, s.A, s.C), bC = bisFoot(s.C, s.A, s.B);
        var bList = [[Ap, [L.X(bA[0]), L.Y(bA[1])]], [Bp, [L.X(bB[0]), L.Y(bB[1])]], [Cp, [L.X(bC[0]), L.Y(bC[1])]]];
        bList.forEach(function (pr) { geoLine(g, pr[0], pr[1], 'bd-main bd-observe'); geoSeg(S, pr[0], pr[1]); });
        // 画 A 顶点的两个半角小弧标记
        var dAC = geoDir(Ap, Cp), dAB = geoDir(Ap, Bp), swA = geoMod(dAB - dAC, 360);
        if (swA > 180) { var tmp = dAC; dAC = dAB; dAB = tmp; swA = 360 - swA; }
        geoArc(g, Ap, dAC, swA / 2, 34, 'bd-main bd-observe');
        geoArc(g, Ap, dAC + swA / 2, swA / 2, 34, 'bd-main bd-observe');
      }

      // 顶点字母先占位（最靠近顶点且互不挤压），再放角弧与度数（角度数字自动避让字母）
      ['A', 'B', 'C'].forEach(function (k) {
        geoReserve(S, pts[k], 16);
        geoName(g, S, pts[k], k, geoDir(Cm, pts[k]), 20);
      });

      // 内角弧与度数
      geoSeg(S, Ap, Bp); geoSeg(S, Bp, Cp); geoSeg(S, Cp, Ap);
      var bisCands = function (V0, P1, P2) {
        var v1x = P1[0] - V0[0], v1y = P1[1] - V0[1], v2x = P2[0] - V0[0], v2y = P2[1] - V0[1];
        var l1 = Math.hypot(v1x, v1y) || 1, l2 = Math.hypot(v2x, v2y) || 1;
        var bx = v1x / l1 + v2x / l2, by = v1y / l1 + v2y / l2, bl = Math.hypot(bx, by) || 1;
        bx /= bl; by /= bl;
        return [72, 94, 56, 116, 138].map(function (rr) { return [bx * rr, by * rr, 'middle']; });
      };
      D.angle(g, S, Ap, Bp, Cp, 42, null, 'bd-main bd-ink');
      D.angle(g, S, Bp, Ap, Cp, 42, null, 'bd-main bd-ink');
      D.angle(g, S, Cp, Ap, Bp, 42, null, 'bd-main bd-ink');
      D.safeLabel(g, Ap, FN(m.angles.A, 1) + '°', bisCands(Ap, Bp, Cp), { A: A, S: S, fill: '#172B4C', size: 23 });
      D.safeLabel(g, Bp, FN(m.angles.B, 1) + '°', bisCands(Bp, Ap, Cp), { A: A, S: S, fill: '#172B4C', size: 23 });
      D.safeLabel(g, Cp, FN(m.angles.C, 1) + '°', bisCands(Cp, Ap, Bp), { A: A, S: S, fill: '#172B4C', size: 23 });

      // 外角：延长相邻一边
      if (s.showExt) {
        var v = s.extVertex, otherMap = { A: ['B', 'C'], B: ['A', 'C'], C: ['A', 'B'] };
        var o1 = pts[otherMap[v][0]], o2 = pts[otherMap[v][1]], V = pts[v];
        var dir = geoDir(o1, V), E = geoAt(V, 108, dir);
        geoLine(g, V, E, 'bd-main bd-observe bd-dash');
        geoSeg(S, V, E);
        geoName(g, S, E, 'E', dir, 12);
        D.angle(g, S, V, E, o2, 64, FN(m.extVal, 1) + '°', 'bd-main bd-observe nm-focus');
      }
      // 三边长度标注（外法向，自动避让）
      segLabel(g, S, Bp, Cp, 'a=' + FN(m.a, 2), Ap);
      segLabel(g, S, Ap, Cp, 'b=' + FN(m.b, 2), Bp);
      segLabel(g, S, Ap, Bp, 'c=' + FN(m.c, 2), Cp);
    },
    syncHandles: function (ctx, L, m, s, api) {
      ['A', 'B', 'C'].forEach(function (k) {
        var p = s[k];
        D.handle(ctx, k, k === s.extVertex && s.showExt ? 'observe' : 'subject', { axis: 'xy', ring: true }, [L.X(p[0]), L.Y(p[1])], function (px, py) {
          var x = Math.round(MC.clamp((px - L.X(0)) / (L.X(1) - L.X(0)), -8, 8) * 4) / 4;
          var y = Math.round(MC.clamp((L.Y(0) - py) / (L.Y(0) - L.Y(1)), -6, 6) * 4) / 4;
          return [L.X(x), L.Y(y)];
        }, function (px, py) {
          var x = Math.round(MC.clamp((px - L.X(0)) / (L.X(1) - L.X(0)), -8, 8) * 4) / 4;
          var y = Math.round(MC.clamp((L.Y(0) - py) / (L.Y(0) - L.Y(1)), -6, 6) * 4) / 4;
          var patch = {}; patch[k] = [x, y]; api.set(patch);
        });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 1.1;
      var ph = s.phase;
      s.C = [2.6 * Math.cos(ph) + 0.3, 2.2 * Math.sin(ph) + 1.3];
      if (Math.abs(MC.triInfo(s.A, s.B, s.C).area) < 0.5) s.C[1] += 1.2;
    },
    stepsApply: function (s, i) {
      s.A = [-3.0, -1.5]; s.B = [3.0, -1.5]; s.C = [0.8, 2.6];
      if (i === 0) { s.showMedian = false; s.showAlt = false; s.showBis = false; s.showExt = false; }
      if (i === 1) { s.showExt = true; s.extVertex = 'C'; }
      if (i === 2) { s.showMedian = true; s.showExt = false; s.showAlt = false; s.showBis = false; }
      if (i === 3) { s.A = [-3.2, -1.6]; s.B = [3.2, -1.6]; s.C = [2.5, -0.35]; s.showMedian = false; s.showAlt = true; s.showExt = false; }
      if (i === 4) { s.A = [-3.0, -1.5]; s.B = [3.0, -1.5]; s.C = [0.8, 2.6]; s.showAlt = false; s.showBis = true; s.showMedian = false; }
    },
    formula: function (m, s) {
      if (m.degenerate) return '三点共线（退化）：内角和与外角无意义（显示“—”）';
      var html = '∠A+∠B+∠C = <b>' + FN(m.sumAngle, 2) + '°</b><br>顶点 ' + m.extVertex + ' 外角 = ' + FN(m.extVal, 2) + '°<br><span style="font-size:20px;">不相邻两内角和 = ' + FN(m.adjSum, 2) + '°</span>';
      return html;
    },
    readouts: function (m) {
      return [
        ['∠A / ∠B / ∠C', m.degenerate ? '— / — / —' : FN(m.angles.A, 1) + '° / ' + FN(m.angles.B, 1) + '° / ' + FN(m.angles.C, 1) + '°'],
        ['内角和', m.degenerate ? '—' : FN(m.sumAngle, 2) + '°', true],
        ['外角 / 不相邻内角和', m.degenerate ? '—' : FN(m.extVal, 1) + '° / ' + FN(m.adjSum, 1) + '°', true],
        ['按角分类', m.angleKind, true], ['按边分类', m.sideKind], ['面积', FN(m.area, 2)]
      ];
    },
    stateInfo: function (m, s, reveal) {
      if (m.degenerate) return { tag: '三点共线，不能构成三角形', warn: true, text: '把 A、B、C 中任一顶点拖离当前直线即可恢复为三角形；面积趋于 0 时角度无定义，因此显示“—”而不产生 NaN。' };
      var tip = '';
      if (m.angleKind === '钝角三角形' && s.showAlt) tip = '钝角三角形的高有 2 条落在边的延长线上（已用虚线画出）。';
      return { tag: m.angleKind + ' · ' + m.sideKind, text: (reveal ? '外角 = 不相邻两内角之和（本图数值差 ' + FN(m.extVal - m.adjSum, 6) + '°）；内角和恒为 180°。' : '可拖动任一顶点改变形状，对比右侧内角、外角与不相邻内角和的读数。') + tip };
    },
    challengeReady: function (s) {
      var m = MC.modelTriang(s);
      if (!m.degenerate && m.maxAngle > 90.01) return { ok: true, msg: '当前为钝角三角形（最大内角 ' + FN(m.maxAngle, 1) + '°），请选出结论。' };
      return { ok: false, msg: m.degenerate ? '当前三点共线（不是三角形）：请把 C 拖高一些，并调成一个内角大于 90° 的钝角。' : '当前最大内角为 ' + FN(m.maxAngle, 1) + '°，还需大于 90°（可把 C 靠近某条边上方，让顶部角张开变钝）。' };
    }
  };

  /* ========== 07 全等三角形 ========== */
  MV_TYPES.cong = {
    defaults: {
      congMode: 'overlap', tx: 3.2, ty: 1.3, rot: 32, flip: false, judgeKind: 'SSS',
      sab: 3.0, sac: 3.4, saDeg: 42, ssaAlpha: 34, ssaB: 3.6, ssaR: 2.6, aaaK: 1.5, sssAB: 3.8, sssAC: 3.1, sssBC: 2.9, auxLines: true
    },
    params: [
      { key: 'tx', label: '水平平移 tx', min: -5, max: 5, step: 0.1, hideWhen: function (s) { return s.congMode !== 'overlap'; } },
      { key: 'ty', label: '竖直平移 ty', min: -4, max: 4, step: 0.1, hideWhen: function (s) { return s.congMode !== 'overlap'; } },
      { key: 'rot', label: '旋转角（度）', min: -180, max: 180, step: 1, hideWhen: function (s) { return s.congMode !== 'overlap'; } },
      { key: 'sab', label: '边 AB 长', min: 1.5, max: 5, step: 0.1, hideWhen: function (s) { return !(s.congMode === 'judge' && (s.judgeKind === 'SAS' || s.judgeKind === 'ASA')); } },
      { key: 'saDeg', label: '角 α（度）', min: 25, max: 110, step: 1, hideWhen: function (s) { return !(s.congMode === 'judge' && s.judgeKind === 'SAS'); } },
      { key: 'ssaAlpha', label: '已知角 α（度）', min: 20, max: 90, step: 1, hideWhen: function (s) { return !(s.congMode === 'judge' && s.judgeKind === 'SSA'); } },
      { key: 'ssaR', label: '对边长 r（圆半径）', min: 1.2, max: 4.4, step: 0.05, hideWhen: function (s) { return !(s.congMode === 'judge' && s.judgeKind === 'SSA'); } },
      { key: 'aaaK', label: '边长缩放倍数 k', min: 0.4, max: 2.4, step: 0.05, hideWhen: function (s) { return !(s.congMode === 'judge' && s.judgeKind === 'AAA'); } }
    ],
    controls: function (s) {
      if (s.congMode === 'overlap') {
        return '<div class="mv-c-sec-t">场景切换 <small>叠合 · 判定</small></div>' +
          '<div class="mv-c-seg" style="margin-bottom:10px;"><button type="button" data-mv-act="cm" data-val="overlap" class="mv-on">叠合操作</button><button type="button" data-mv-act="cm" data-val="judge">判定探究</button></div>' +
          '<div class="mv-btn-grid">' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="flip">翻折（镜像）</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="randPos">随机放偏</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-mv-act="autoFit">自动叠合归位</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="fitNow">立即完全重合</button>' +
          '</div>' +
          '<label class="mv-check-line"><input type="checkbox" data-mv-check="auxLines"' + (s.auxLines ? ' checked' : '') + '>显示对应边等长刻度线</label>' +
          '<div style="font-size:14px;color:#5B6B82;line-height:1.5;">直接拖动橙色三角形的顶点，或用滑块改变平移与旋转；紫色重合提示见右侧“重合面积比例”。</div>';
      }
      var kinds = ['SSS', 'SAS', 'ASA', 'SSA', 'AAA'];
      return '<div class="mv-c-sec-t">场景切换 <small>条件检验与反例</small></div>' +
        '<div class="mv-c-seg" style="margin-bottom:10px;"><button type="button" data-mv-act="cm" data-val="overlap">叠合操作</button><button type="button" data-mv-act="cm" data-val="judge" class="mv-on">判定探究</button></div>' +
        '<div class="mv-c-sec-t">判定条件选择</div>' +
        '<div class="mv-btn-grid-3">' + kinds.map(function (k) {
          var extra = (k === 'SSA' || k === 'AAA') ? ' ⚠' : '';
          return '<button type="button" class="mv-c-btn mv-c-sm' + (s.judgeKind === k ? ' mv-on' : '') + '" data-mv-act="jk" data-val="' + k + '">' + k + extra + '</button>';
        }).join('') + '</div>' +
        (s.judgeKind === 'SSA' ? '<div class="mv-btn-grid"><button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ssaTwo">两解反例(r<b)</button><button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ssaHL">直角特例 HL</button></div>' : '') +
        (s.judgeKind === 'SSS' ? '<div class="mv-form-grid-3" style="font-size:13px;">' +
          '<label>AB<input type="number" class="mv-p-num" style="width:100%;" data-mv-key="sssAB" step="0.1" value="' + s.sssAB + '"></label>' +
          '<label>AC<input type="number" class="mv-p-num" style="width:100%;" data-mv-key="sssAC" step="0.1" value="' + s.sssAC + '"></label>' +
          '<label>BC<input type="number" class="mv-p-num" style="width:100%;" data-mv-key="sssBC" step="0.1" value="' + s.sssBC + '"></label></div>' : '') +
        '<div style="font-size:14px;color:#5B6B82;line-height:1.5;margin-top:6px;">' + (s.judgeKind === 'SSA' || s.judgeKind === 'AAA' ? '带 ⚠ 的条件不能作为一般全等判定依据，请看反例作图！' : '给定条件后左边按尺规作图构造三角形，右边为另一同样满足条件的三角形。') + '</div>';
    },
    onAction: function (s, act, val, api) {
      if (act === 'cm') { s.congMode = val; s.autoTarget = false; return true; }
      if (act === 'flip') { s.flip = !s.flip; return true; }
      if (act === 'randPos') { s.flip = false; s.tx = 2.6; s.ty = -1.8; s.rot = -48; return true; }
      if (act === 'fitNow') { s.tx = 0; s.ty = 0; s.rot = 0; s.flip = false; s.autoTarget = false; return true; }
      if (act === 'autoFit') {
        if (s.flip) { s.flip = false; api.toast('翻折属于镜像，已先恢复不翻折姿态，再平移旋转归位'); }
        s.autoTarget = true; api.setPlaying(true); return true;
      }
      if (act === 'jk') { s.judgeKind = val; s.autoTarget = false; return true; }
      if (act === 'ssaTwo') { s.ssaAlpha = 34; s.ssaB = 3.6; s.ssaR = 2.6; return true; }
      if (act === 'ssaHL') { s.ssaAlpha = 90; s.ssaB = 3.0; s.ssaR = 4.0; return true; }
      return false;
    },
    model: function (s) {
      var m = MC.modelCong(s);
      if (s.judgeKind === 'SAS' || s.judgeKind === 'ASA') {
        var A1 = [0, 0], B1 = [s.sab, 0], C1;
        if (s.judgeKind === 'SAS') C1 = [s.sac * Math.cos(s.saDeg * Math.PI / 180), s.sac * Math.sin(s.saDeg * Math.PI / 180)];
        else {
          var beta = 20;
          // 已知夹边 AB 两端的两个内角 α=s.saDeg、β=20°：从 B 指向内部（左上方）的射线倾角为 180° - β
          var C1x = MC.lineIntersect(A1, [Math.cos(s.saDeg * Math.PI / 180) * 10, Math.sin(s.saDeg * Math.PI / 180) * 10], B1, [B1[0] + Math.cos((180 - beta) * Math.PI / 180) * 10, Math.sin((180 - beta) * Math.PI / 180) * 10]);
          C1 = C1x || [s.sab * 0.5, s.sab * 0.6];
          m.asaBeta = beta;
        }
        m.pair = { T1: [A1, B1, C1], T2: [A1, B1, C1].map(function (p) { return [p[0] + 5.2, p[1]]; }), shiftX: 5.2, alpha: s.saDeg, beta: s.judgeKind === 'ASA' ? 20 : null };
      }
      return m;
    },
    bounds: function (m, s) {
      if (s.congMode === 'overlap') {
        var all = m.T1.concat(m.T2);
        return autoBounds(all, 9.5, 7.2, 1.6);
      }
      if (s.judgeKind === 'SSA') {
        var xs = m.ssa.xs.length ? m.ssa.xs : [1, 3];
        return autoBounds([[0, 0], m.ssa.C, [m.ssa.C[0] + m.ssa.r, m.ssa.C[1]], [m.ssa.C[0] - m.ssa.r, m.ssa.C[1]]].concat(xs.map(function (x) { return [x, 0]; })), 8.6, 6.4, 1.5);
      }
      if (s.judgeKind === 'AAA') {
        var maxW = 3 * Math.max(1, m.aaa.k) + 4.8;
        return [-1, -1, maxW, 4.6];
      }
      if (s.judgeKind === 'SAS' || s.judgeKind === 'ASA') {
        if (m.pair && m.pair.T1 && m.pair.T2) return autoBounds(m.pair.T1.concat(m.pair.T2), 12, 6.4, 1.8);
        return [-1.2, -1.2, 12, 6];
      }
      return [-1.2, -1.2, Math.max(12, s.sssAB + 7.5), 5.2];
    },
    fitOpts: function () { return { pad: 86 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
      function drawTri2(ptsModel, fillVar, strokeCls, names, labelDirBase) {
        var P = ptsModel.map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
        D.poly(g, P, fillVar, strokeCls, 0.42);
        if (s.auxLines) {
          for (var i = 0; i < 3; i++) { geoTicks(g, P[i], P[(i + 1) % 3], i + 1, 'bd-ink bd-thin'); geoSeg(S, P[i], P[(i + 1) % 3]); }
        }
        if (names) P.forEach(function (p, i) { geoReserve(S, p, 18); geoName(g, S, p, names[i], geoDir(labelDirBase ? labelDirBase : geoCenter(P), p), 18); });
        return P;
      }
      if (s.congMode === 'overlap') {
        var P1 = drawTri2(m.T1, 'var(--subject-fill)', 'bd-main bd-subject', ['A', 'B', 'C']);
        var P2 = drawTri2(m.T2, 'var(--observe-fill)', 'bd-main bd-observe nm-focus', ['A′', 'B′', 'C′'], null);
        // 对应角弧标记
        for (var i = 0; i < 3; i++) {
          var a0 = P1[i], b0 = P1[(i + 1) % 3], c0 = P1[(i + 2) % 3];
          var a1 = P2[i], b1 = P2[(i + 1) % 3], c1 = P2[(i + 2) % 3];
          D.angle(g, null, a1, b1, c1, 32, null, 'bd-main bd-observe');
        }
        // 重合面积进度条（舞台底部空白）
        var bx = L.area.x + L.area.w / 2 - 210, by = L.area.y + L.area.h - 46;
        svgEl(g, 'rect', { x: bx, y: by, width: 420, height: 22, rx: 11, style: 'fill:#EAF0FA;stroke:#C9D8F0;' });
        svgEl(g, 'rect', { x: bx, y: by, width: 420 * m.overlapPct / 100, height: 22, rx: 11, style: 'fill:#4D8DFF;' });
        svgEl(g, 'text', { x: bx + 210, y: by - 12, 'text-anchor': 'middle', style: 'font:700 27px var(--font-sans); fill:#172B4C;' }, '', '两三角形重合面积比例：' + FN(m.overlapPct, 1) + '%' + (m.congruentNow ? '（已完全重合）' : ''));
        return;
      }

      if (s.judgeKind === 'SSA') {
        var C0 = m.ssa.C, Cp = [L.X(C0[0]), L.Y(C0[1])], Rpx = L.X(C0[0] + m.ssa.r) - L.X(C0[0]);
        var hVal = m.ssa.b * Math.sin(m.ssa.alpha * Math.PI / 180), projX = m.ssa.b * Math.cos(m.ssa.alpha * Math.PI / 180);
        // 已知角 α 的射线与以 C 为圆心、r 为半径的圆规圆（圆常显，相离/相切/相交一眼可见）
        var maxXr = m.ssa.xs.length ? Math.max.apply(null, m.ssa.xs) : projX;
        var rayEnd = [L.X(Math.max(6.8, maxXr + 1.8)), L.Y(0)];
        geoLine(g, [L.X(0), L.Y(0)], rayEnd, 'bd-aux bd-guide bd-dash');
        svgEl(g, 'circle', { cx: Cp[0], cy: Cp[1], r: Math.max(2, Rpx), style: 'fill:var(--compare-fill); fill-opacity:0.12; stroke:var(--compare-line); stroke-width:3.2; stroke-dasharray:10 8;' });
        if (s.auxLines) {
          var Hp = [L.X(projX), L.Y(0)];
          geoLine(g, Cp, Hp, 'bd-aux bd-guide');
          D.rightAt(g, Hp, Cp, [L.X(1), L.Y(0)], 14, S);
          geoDot(g, Hp, 'bd-dot-observe', 6);
          svgEl(g, 'text', { x: (Cp[0] + Hp[0]) / 2 + 10, y: (Cp[1] + Hp[1]) / 2, style: 'font:600 22px var(--font-sans); fill:#1D4FD1; paint-order:stroke; stroke:#fff; stroke-width:6px;' }, '', 'h=' + FN(hVal, 2));
        }
        // 有效交点对应的候选三角形（0 个则不画假三角形，只留圆规作图证据）
        m.ssa.tris.forEach(function (t, idx) {
          var col = idx === 0 ? 'var(--subject-fill)' : 'var(--compare-fill)', st = idx === 0 ? 'bd-main bd-subject' : 'bd-main bd-compare';
          var T = [[0, 0], [m.ssa.xs[idx], 0], C0].map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
          D.poly(g, T, col, st, 0.34);
          geoTicks(g, T[2], T[1], 2, 'bd-ink bd-thin');
          geoTicks(g, T[2], T[0], 1, 'bd-ink bd-thin');
          geoReserve(S, T[1], 16); geoName(g, S, T[1], m.ssa.xs.length === 1 ? 'B' : (idx === 0 ? 'B₁' : 'B₂'), -90, 16);
        });
        D.angle(g, S, [L.X(0), L.Y(0)], [L.X(Math.max(3.5, maxXr)), L.Y(0)], Cp, 46, '∠A=' + FN(m.ssa.alpha, 0) + '°', 'bd-main bd-observe');
        geoReserve(S, [L.X(0), L.Y(0)], 16); geoName(g, S, [L.X(0), L.Y(0)], 'A', -135, 18);
        geoReserve(S, Cp, 16); geoName(g, S, Cp, 'C', 90, 20);
        segLabel(g, S, [L.X(0), L.Y(0)], Cp, 'AC=' + FN(m.ssa.b, 2), [L.X(4), L.Y(2)]);
        var ssaTip = m.ssa.xs.length === 0
          ? ('无解：r = ' + FN(m.ssa.r, 2) + ' < 圆心到射线距离 h = ' + FN(hVal, 2) + '（圆与射线相离），作不出三角形！')
          : (m.ssa.hasTwo ? '两解：圆与射线交出 B₁、B₂ 两点，AC 公共、BC 相等、∠A 公共，但 AB₁ ≠ AB₂（不全等！）'
            : (m.ssa.alpha === 90 ? '直角特例 HL：斜边 r 与直角边 b 确定唯一直角三角形（只有 1 个有效交点）' : '一解：圆与正向射线只有 1 个有效交点（相切或 r ≥ b 时唯一）'));
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 20, 'text-anchor': 'middle', style: 'font:700 25px var(--font-sans); fill:' + (m.ssa.xs.length === 0 || m.ssa.hasTwo ? '#A64214' : '#172B4C') + '; paint-order:stroke; stroke:#fff; stroke-width:7px;' }, '', ssaTip);
        return;
      }
      if (s.judgeKind === 'AAA') {
        var t1 = m.aaa.T1.map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
        var t2 = m.aaa.T2.map(function (p) { return [L.X(p[0] + 4.2), L.Y(p[1])]; });
        D.poly(g, t1, 'var(--subject-fill)', 'bd-main bd-subject', 0.45);
        D.poly(g, t2, 'var(--observe-fill)', 'bd-main bd-observe', 0.45);
        for (var j = 0; j < 3; j++) { D.angle(g, S, t1[j], t1[(j + 1) % 3], t1[(j + 2) % 3], 30, null, 'bd-main bd-observe'); D.angle(g, S, t2[j], t2[(j + 1) % 3], t2[(j + 2) % 3], 30, null, 'bd-main bd-observe'); }
        t1.forEach(function (p, i) { geoReserve(S, p, 15); geoName(g, S, p, ['A', 'B', 'C'][i], 180 + i * 80, 18); });
        t2.forEach(function (p, i) { geoReserve(S, p, 15); geoName(g, S, p, ['D', 'E', 'F'][i], i * 60, 18); });
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 20, 'text-anchor': 'middle', style: 'font:700 26px var(--font-sans); fill:#172B4C;' }, '', '三个内角对应相等，但边长比 k = ' + FN(m.aaa.k, 2) + ' ≠ 1：形状相同、大小不同，不能重合');
        return;
      }
      // SSS / SAS / ASA
      var pair = m.pair, T1 = null, T2 = null;
      if (s.judgeKind === 'SAS' || s.judgeKind === 'ASA') { T1 = pair.T1; T2 = pair.T2; }
      else {
        if (m.sss.valid) {
          T1 = [[0, 0], [s.sssAB, 0], m.sss.C];
          T2 = T1.map(function (p) { return [p[0] + s.sssAB + 2.2, p[1]]; });
        }
      }
      if (s.judgeKind === 'SAS' || s.judgeKind === 'ASA') {
        // 左侧尺规作图辅助：已知角弧、射线与圆规圆
        var A1p = [L.X(T1[0][0]), L.Y(T1[0][1])], B1p = [L.X(T1[1][0]), L.Y(T1[1][1])], C1p = [L.X(T1[2][0]), L.Y(T1[2][1])];
        if (s.auxLines) {
          geoSeg(S, A1p, C1p); geoSeg(S, A1p, B1p);
          D.angle(g, S, A1p, B1p, C1p, 46, 'α=' + FN(s.saDeg, 0) + '°', 'bd-main bd-observe');
          if (s.judgeKind === 'SAS') {
            var rEnd = [L.X(Math.max(6.5, s.sac * Math.cos(s.saDeg * Math.PI / 180) + 1.5)), L.Y(0)];
            geoLine(g, A1p, rEnd, 'bd-aux bd-guide bd-dash');
            var Rlen = Math.hypot(C1p[0] - A1p[0], C1p[1] - A1p[1]);
            svgEl(g, 'circle', { cx: A1p[0], cy: A1p[1], r: Rlen, style: 'fill:none; stroke:var(--subject-line); stroke-width:2.5; stroke-dasharray:8 8; opacity:0.6;' });
          }
        }
      } else if (s.judgeKind === 'SSS' && !T1) {
        // 三边不满足三角不等式
        var x0 = L.X(0), y0 = L.Y(1.5);
        var Lb = L.X(1) - L.X(0);
        [['AB = ' + FN(s.sssAB, 2), s.sssAB, 'var(--subject-line)'], ['AC = ' + FN(s.sssAC, 2), s.sssAC, 'var(--compare-line)'], ['BC = ' + FN(s.sssBC, 2), s.sssBC, 'var(--observe-line)']].forEach(function (row, i) {
          var yy = y0 - i * 80;
          svgEl(g, 'rect', { x: x0, y: yy, width: row[1] * Lb, height: 26, rx: 6, style: 'fill:' + row[2] + '; fill-opacity:0.75;' });
          svgEl(g, 'text', { x: x0 + row[1] * Lb + 16, y: yy + 22, style: 'font:600 25px var(--font-sans); fill:#1F2D3D;' }, '', row[0]);
        });
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 20, 'text-anchor': 'middle', style: 'font:700 27px var(--font-sans); fill:#A64214;' }, '', '给定三边不满足三角形不等式：两条圆弧无交点，作不出三角形！');
        return;
      } else if (s.judgeKind === 'SSS') {
        // 画圆规弧
        var A0p = [L.X(0), L.Y(0)], B0p = [L.X(s.sssAB), L.Y(0)], r1px = L.X(s.sssAC) - L.X(0), r2px = L.X(s.sssBC) - L.X(0);
        if (s.auxLines) {
          svgEl(g, 'circle', { cx: A0p[0], cy: A0p[1], r: r1px, style: 'fill:none; stroke:var(--subject-line); stroke-width:2.5; stroke-dasharray:8 8; opacity:0.6;' });
          svgEl(g, 'circle', { cx: B0p[0], cy: B0p[1], r: r2px, style: 'fill:none; stroke:var(--compare-line); stroke-width:2.5; stroke-dasharray:8 8; opacity:0.6;' });
        }
      }
      drawTri2(T1, 'var(--subject-fill)', 'bd-main bd-subject', ['A', 'B', 'C']);
      drawTri2(T2, 'var(--observe-fill)', 'bd-main bd-observe', ['D', 'E', 'F']);
      if (s.judgeKind === 'ASA') {
        // 夹边两端的两个内角 α、β：A 顶点在 T1[0]，B 顶点在 T1[1]（注意第三顶点索引 (i+2)%3）
        [[T1, ['A', 'B', 'C']], [T2, ['D', 'E', 'F']]].forEach(function (grp, gi) {
          var T = grp[0], Px = T.map(function (p) { return [L.X(p[0]), L.Y(p[1])]; });
          var angA = Math.atan2(Px[2][1] - Px[0][1], Px[2][0] - Px[0][0]) - Math.atan2(Px[1][1] - Px[0][1], Px[1][0] - Px[0][0]);
          var degA = Math.abs(angA * 180 / Math.PI);
          var uxB = Px[0][0] - Px[1][0], uyB = Px[0][1] - Px[1][1], vxB = Px[2][0] - Px[1][0], vyB = Px[2][1] - Px[1][1];
          var cosB = (uxB * vxB + uyB * vyB) / (Math.hypot(uxB, uyB) * Math.hypot(vxB, vyB) || 1);
          var degB = Math.acos(Math.max(-1, Math.min(1, cosB))) * 180 / Math.PI;
          D.angle(g, S, Px[0], Px[1], Px[2], 36, 'α=' + FN(degA, 0) + '°', 'bd-main bd-observe');
          D.angle(g, S, Px[1], Px[0], Px[2], 36, 'β=' + FN(degB, 0) + '°', 'bd-main bd-observe');
        });
      }
      svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 20, 'text-anchor': 'middle', style: 'font:700 26px var(--font-sans); fill:#172B4C;' }, '', s.judgeKind + ' 条件满足：对应边刻度线数相同、对应角相等，平移叠合可完全重合。');
    },
    syncHandles: function (ctx, L, m, s, api) {
      if (s.congMode === 'overlap') {
        D.handle(ctx, 'T2h', 'observe', { axis: 'xy', label: '拖动 A′' }, [L.X(m.T2[0][0]), L.Y(m.T2[0][1])], null, function (px, py) {
          var mx = (px - L.X(0)) / (L.X(1) - L.X(0)), my = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          var cur = ctx.api.getS(), curM = MC.modelCong(cur);
          api.set({ tx: Math.round((cur.tx + mx - curM.T2[0][0]) * 100) / 100, ty: Math.round((cur.ty + my - curM.T2[0][1]) * 100) / 100, autoTarget: false });
        });
      } else if (s.judgeKind === 'SSA') {
        var Cp = [L.X(m.ssa.C[0]), L.Y(m.ssa.C[1])], Rpx = (L.X(m.ssa.C[0] + m.ssa.r) - L.X(m.ssa.C[0]));
        D.handle(ctx, 'R', 'observe', { axis: 'y', ring: true }, [Cp[0], Cp[1] - Rpx], function (px, py) { return [Cp[0], Math.min(Cp[1] - 30, py)]; }, function (px, py) {
          var cur = ctx.api.getS();
          var unitPx = (L.X(m.ssa.C[0] + 1) - L.X(m.ssa.C[0]));
          var r = Math.hypot((px - Cp[0]) / unitPx, (py - Cp[1]) / (-unitPx));
          api.set({ ssaR: Math.round(MC.clamp(r, 1.2, 4.4) * 20) / 20 });
        });
      } else {
        Object.keys(ctx.hmap).forEach(function (k) { ctx.hmap[k].el.style.display = 'none'; });
      }
    },
    tick: function (s, dt) {
      if (s.congMode !== 'overlap') return;
      if (s.autoTarget) {
        var f = Math.exp(-dt * 3.6);
        s.tx *= f; s.ty *= f;
        s.rot = s.rot - ((s.rot + 180) % 360 - 180) * Math.min(1, dt * 4);
        if (Math.hypot(s.tx, s.ty) < 0.015 && Math.abs(s.rot) < 0.5) { s.tx = 0; s.ty = 0; s.rot = 0; s.autoTarget = false; }
      } else {
        s.phase = (s.phase || 0) + dt * 35;
        s.tx = 0; s.ty = 0; s.flip = false;
        s.rot = ((s.phase) % 360) - 180;
      }
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.congMode = 'overlap'; s.tx = 0; s.ty = 0; s.rot = 0; s.flip = false; s.autoTarget = false; }
      if (i === 1) { s.congMode = 'overlap'; s.tx = 2.2; s.ty = 1.2; s.rot = 38; s.flip = false; }
      if (i === 2) { s.congMode = 'judge'; s.judgeKind = 'SAS'; }
      if (i === 3) { s.congMode = 'judge'; s.judgeKind = 'SSA'; s.ssaAlpha = 34; s.ssaB = 3.6; s.ssaR = 2.6; }
      if (i === 4) { s.congMode = 'judge'; s.judgeKind = 'AAA'; s.aaaK = 1.5; }
    },
    formula: function (m, s, cfg, reveal) {
      if (s.congMode === 'overlap') return '面积重合率 = <b>' + FN(m.overlapPct, 1) + '%</b><br><span style="font-size:20px;">刚体变换不改变边长与内角</span>';
      if (s.judgeKind === 'SSA') {
        var xs = m.ssa.xs;
        return '已知：AC 公共，BC₁=BC₂=r，∠A 公共<br><span style="font-size:19px;">AB₁ = ' + (xs[0] != null ? FN(xs[0], 2) : '—') + '，AB₂ = ' + (xs[1] != null ? FN(xs[1], 2) : '—') + '</span>';
      }
      if (s.judgeKind === 'AAA') return '对应角相等（同弧记号）<br>对应边之比 = ' + FN(m.aaa.k, 2) + ' ≠ 1';
      return '判定条件：<b>' + s.judgeKind + '</b><br><span style="font-size:19px;">三边/两边夹角/两角夹边对应相等</span>';
    },
    readouts: function (m, s, reveal) {
      if (s.congMode === 'overlap') return [['重合面积比', FN(m.overlapPct, 1) + '%', true], ['是否完全重合', m.congruentNow ? '完全重合' : '未重合'], ['平移量 (tx, ty)', '(' + FN(s.tx, 2) + ', ' + FN(s.ty, 2) + ')'], ['旋转角', FN(s.rot, 1) + '°'], ['镜像翻转', s.flip ? '已翻折' : '未翻折'], ['原三角形面积', FN(m.refArea, 2)]];
      if (s.judgeKind === 'SSA') {
        var hV = m.ssa.b * Math.sin(m.ssa.alpha * Math.PI / 180);
        return [['AC（公共边）', FN(m.ssa.b, 2)], ['r 与 h（比大小）', FN(m.ssa.r, 2) + ' vs ' + FN(hV, 2)], ['∠A（公共角）', FN(m.ssa.alpha, 1) + '°'], ['AB₁', m.ssa.xs[0] != null ? FN(m.ssa.xs[0], 3) : '—', true], ['AB₂', m.ssa.xs[1] != null ? FN(m.ssa.xs[1], 3) : '—', true], ['有效交点数（解数）', String(m.ssa.xs.length), true]];
      }
      if (s.judgeKind === 'AAA') return [['对应角关系', '三组均相等'], ['边长缩放比 k', FN(m.aaa.k, 2), true], ['面积比', FN(m.aaa.k * m.aaa.k, 2)], ['能否重合', Math.abs(m.aaa.k - 1) < 1e-6 ? 'k=1 时可重合' : '不能重合（大小不等）']];
      if (s.judgeKind === 'SSS') return [['AB', FN(s.sssAB, 2)], ['AC', FN(s.sssAC, 2)], ['BC', FN(s.sssBC, 2)], ['三边不等式', m.sss.valid ? '满足（可作三角形）' : '不满足（无解）', true]];
      return [['条件类型', s.judgeKind, true], ['左边 AB', FN(m.pair.T1[1][0] - m.pair.T1[0][0], 2)], ['左边 AC', FN(Math.hypot(m.pair.T1[2][0], m.pair.T1[2][1]), 2)], ['左右对应关系', '同条件尺规构造']];
    },
    stateInfo: function (m, s, reveal) {
      if (s.congMode === 'overlap') return { tag: m.congruentNow ? '已完全重合' : '叠合探索中', text: m.congruentNow ? '两三角形完全重合，说明它们全等，对应顶点 A↔A′、B↔B′、C↔C′。' : '通过平移、旋转（以及翻折后的还原）让两个三角形重合到同一个位置。' };
      if (s.judgeKind === 'SSA') {
        if (m.ssa.xs.length === 0) return { tag: 'SSA 无解：圆与射线相离', warn: true, text: reveal ? '当半径 r 小于圆心 C 到射线的垂线段长 h = b·sinα 时，圆与射线没有交点，给定边与对角无法作出三角形。' : '观察虚线圆离射线还差多少：调大 r（或减小 α）让圆碰到射线试试。' };
        if (m.ssa.hasTwo) return { tag: 'SSA 反例：两个不全等的三角形', warn: true, text: reveal ? '两边及其中一边的对角相等（SSA）不能作为一般判定定理：圆与射线交出两个点，产生 AB₁≠AB₂。' : '观察蓝色与紫色两个三角形：AC 共用、到 C 的距离都是 r、∠A 相同，唯独底边长不一样。' };
        return { tag: m.ssa.alpha === 90 ? '特殊直角情形（HL）' : '当前条件只有一解', text: m.ssa.alpha === 90 ? '当已知角为直角（90°）且斜边大于直角边时，斜边和一条直角边对应相等可判定两直角三角形全等（HL）。' : '相切（r = h）或 r ≥ b 时圆与正向射线只有一个交点；把 r 调到 h 与 b 之间会出现两解。' };
      }
      if (s.judgeKind === 'AAA') return { tag: 'AAA：形状相同不一定全等', warn: true, text: reveal ? '三角对应相等只确定形状（相似），边长可按比例缩放；只有 k = 1 时大小也相等才重合。' : '对比左右两个三角形的内角弧记号与边长数字，看看差在哪里。' };
      return { tag: s.judgeKind + ' 判定有效', text: reveal ? s.judgeKind + ' 能唯一确定三角形的形状与大小（SSA 除外；直角三角形还可用 HL）。' : '观察尺规作图辅助虚线与等长记号：给定这组条件，第三个顶点能否还有别的位置？' };
    },
    challengeReady: function (s) {
      if (s.congMode === 'judge' && s.judgeKind === 'SSA' && MC.modelCong(s).ssa.hasTwo) return { ok: true, msg: '当前正显示 SSA 两解反例（两个不全等三角形同时在画布上），请作答。' };
      return { ok: false, msg: '请先切到“判定探究”子场景并选择“SSA ⚠”（也可点“两解反例”按钮），让两个不全等的三角形同时出现在画布上。' };
    }
  };

  /* ========== 08 轴对称与最短路径 ========== */
  MV_TYPES.sym = {
    defaults: {
      symMode: 'axis', axX: 0, axY: 0, axDeg: 90, poly: [[-4.2, 1.6], [-2.2, 3.2], [-1.6, -0.4], [-4.4, -1.8]],
      A: [-2.8, 2.6], B: [2.6, 2.2], px: -2.2, lY: 0, auxLines: true, pathT: 0
    },
    params: [
      { key: 'axDeg', label: '对称轴倾角（度）', min: 20, max: 160, step: 1, hideWhen: function (s) { return s.symMode !== 'axis'; } },
      { key: 'axX', label: '对称轴位置 x', min: -3, max: 3, step: 0.2, hideWhen: function (s) { return s.symMode !== 'axis'; } }
    ],
    controls: function (s) {
      if (s.symMode === 'axis') {
        return '<div class="mv-c-sec-t">子场景 <small>15.1 / 综合与实践</small></div>' +
          '<div class="mv-c-seg" style="margin-bottom:10px;"><button type="button" data-mv-act="sm" data-val="axis" class="mv-on">轴对称性质</button><button type="button" data-mv-act="sm" data-val="path">最短路径</button></div>' +
          '<div class="mv-btn-grid">' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="axReset">竖直居中轴 x=0</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ax45">对称轴 45°</button>' +
          '</div>' +
          '<div style="font-size:14px;color:#5B6B82;line-height:1.5;">蓝色多边形顶点 A–D 可直接拖动；橙色多边形是它的轴对称像；虚线为对应点连线，轴上的点处画有垂直平分标记。</div>';
      }
      var m = MC.modelSym(s);
      return '<div class="mv-c-sec-t">子场景 <small>将军饮马模型</small></div>' +
        '<div class="mv-c-seg" style="margin-bottom:10px;"><button type="button" data-mv-act="sm" data-val="axis">轴对称性质</button><button type="button" data-mv-act="sm" data-val="path" class="mv-on">最短路径</button></div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" data-mv-act="toBest">把 P 移到最优位置</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pLeft">P 移到左侧</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pMid">P 移到中点</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="toBest">移到 P* 检验</button>' +
        '</div>' +
        '<div class="mv-p-row"><div class="mv-p-head"><label>动点 P 横坐标（限制在直线 l 上）</label><input type="number" class="mv-p-num" data-mv-key="px" step="0.1" value="' + FN(s.px, 2) + '"></div>' +
        '<div class="mv-p-range-line"><input type="range" data-mv-param="px" min="-4.5" max="4.5" step="0.05" value="' + s.px + '"></div></div>' +
        '<div style="font-size:14px;color:#5B6B82;line-height:1.5;">' + (m.sameSide ? 'A、B 在直线 l 同侧：作 A 关于 l 的对称点 A′，连接 A′B 与 l 的交点就是最优位置 P*。' : '当前 A、B 在直线 l 异侧：直接连接 AB 与 l 的交点即最优！') + '</div>';
    },
    onAction: function (s, act, val, api) {
      if (act === 'sm') { s.symMode = val; return true; }
      if (act === 'axReset') { s.axX = 0; s.axY = 0; s.axDeg = 90; return true; }
      if (act === 'ax45') { s.axX = 0; s.axY = 0; s.axDeg = 45; return true; }
      if (act === 'toBest') { var m = api.model(); if (m.bestP) s.px = Math.round(m.bestP[0] * 1000) / 1000; return true; }
      if (act === 'pLeft') { s.px = -3.5; return true; }
      if (act === 'pMid') { s.px = 0; return true; }
      return false;
    },
    model: function (s) { return MC.modelSym(s); },
    bounds: function (m, s) {
      if (s.symMode === 'axis') return autoBounds(m.poly.concat(m.refl), 9.5, 7, 1.6);
      var pts = [m.A, m.B, m.Aref]; if (m.bestP) pts.push(m.bestP);
      pts.push([m.P[0], m.lY]);
      return autoBounds(pts, 10, 7, 1.8);
    },
    fitOpts: function () { return { pad: 90 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
      var toPx = function (p) { return [L.X(p[0]), L.Y(p[1])]; };
      if (s.symMode === 'axis') {
        var a1 = toPx(m.p1), a2 = toPx(m.p2);
        // 画对称轴并裁在舞台可视矩形内
        var dir = geoDir(a1, a2), uAxS = [Math.cos(dir * Math.PI / 180), -Math.sin(dir * Math.PI / 180)];
        var axEnds = D.lineRectEnds(toPx(m.axisC), uAxS, [L.area.x + 20, L.area.y + 24, L.area.x + L.area.w - 20, L.area.y + L.area.h - 20]), aS = axEnds[0], aE = axEnds[1];
        geoLine(g, aS, aE, 'bd-main bd-observe nm-focus');
        // 网格刻度感辅助虚线（垂直方向参照）
        var orig = m.poly.map(toPx), img = m.refl.map(toPx);
        D.poly(g, img, 'var(--observe-fill)', 'bd-main bd-observe', 0.45);
        D.poly(g, orig, 'var(--subject-fill)', 'bd-main bd-subject', 0.5);
        m.pairs.forEach(function (pr, i) {
          var P = orig[i], Q = img[i], F = toPx(pr.foot);
          geoLine(g, P, Q, 'bd-aux bd-compare bd-dash');
          if (s.auxLines) {
            geoTicks(g, P, F, i === 0 ? 1 : i === 1 ? 2 : 1, 'bd-ink bd-thin');
            geoTicks(g, F, Q, i === 0 ? 1 : i === 1 ? 2 : 1, 'bd-ink bd-thin');
            if (i < 2) { var uu = geoUnit(F, P); geoRight(g, F, uu, [-uu[1], uu[0]], 15, 'bd-ink bd-thin'); }
          }
          geoReserve(S, P, 16); geoReserve(S, Q, 16);
          geoName(g, S, P, ['A', 'B', 'C', 'D'][i], geoDir([L.X(m.axisC[0]), L.Y(m.axisC[1])], P), 18);
          geoName(g, S, Q, ['A′', 'B′', 'C′', 'D′'][i], geoDir([L.X(m.axisC[0]), L.Y(m.axisC[1])], Q), 18);
        });
        // 对称轴标签放在对称轴顶端内侧空白处（靠左放右、靠右放左），避开虚线连线与顶点字母
        var topE = aS[1] < aE[1] ? aS : aE, botE = aS[1] < aE[1] ? aE : aS, nearTop = geoMix(topE, botE, 0.09);
        geoName(g, S, nearTop, '对称轴 l', nearTop[0] > L.area.x + L.area.w * 0.5 ? 180 : 0, 12);
        return;
      }
      // path 场景
      var yl = L.Y(m.lY), area = L.area;
      // 河面浅色带（在 l 下方）
      if (m.sameSide) svgEl(g, 'rect', { x: area.x, y: yl, width: area.w, height: area.y + area.h - yl, style: 'fill:var(--subject-fill); fill-opacity:0.16;' });
      // 直线 l
      geoLine(g, [area.x + 8, yl], [area.x + area.w - 8, yl], 'bd-main bd-observe nm-focus');
      // 河岸标签改在稍后与 P*、点名一起经 D.safeLabel 统一避让落位
      var Ap = toPx(m.A), Bp = toPx(m.B), Pp = toPx(m.P), Arp = toPx(m.Aref), bestPp = m.bestP ? toPx(m.bestP) : null;
      // 对称辅助线：AA′ 垂直连线与 A′B
      if (s.auxLines) {
        geoLine(g, Ap, Arp, 'bd-aux bd-guide bd-dash');
        var footAA = [Ap[0], yl];
        geoRight(g, footAA, geoUnit(footAA, Ap), [1, 0], 18, 'bd-ink bd-thin');
        geoLine(g, Arp, Bp, 'bd-aux bd-compare bd-dash');
        if (bestPp) {
          svgEl(g, 'circle', { cx: bestPp[0], cy: bestPp[1], r: 11, style: 'fill:#FFFFFF; stroke:var(--observe-line); stroke-width:4;' });
          geoReserve(S, bestPp, 14);
        }
      }
      // 实时路径 PA、PB 与对称后的 PA′
      geoLine(g, Pp, Ap, 'bd-main bd-subject nm-focus');
      geoLine(g, Pp, Bp, 'bd-main bd-subject nm-focus');
      if (s.auxLines) geoLine(g, Pp, Arp, 'bd-main bd-compare bd-dash');
      // 光点沿 A→P→B 移动
      var total = m.PA + m.PB, dNow = m.pathProgress * total;
      var bead = dNow <= m.PA ? MC.lerp(Ap, Pp, m.PA ? dNow / m.PA : 0) : MC.lerp(Pp, Bp, m.PB ? (dNow - m.PA) / m.PB : 0);
      svgEl(g, 'circle', { cx: bead[0], cy: bead[1], r: 9, style: 'fill:#FFFFFF; stroke:var(--subject-line); stroke-width:4;' });
      // 点名
      svgEl(g, 'circle', { cx: Arp[0], cy: Arp[1], r: 9 }, 'bd-dot-compare');
      geoReserve(S, Ap, 18); geoReserve(S, Bp, 18); geoReserve(S, Arp, 18); geoReserve(S, Pp, 22);
      var gcPAB = geoCenter([Ap, Bp, Pp]), mPA = geoMix(Pp, Ap, 0.5), mPB = geoMix(Pp, Bp, 0.5);
      D.safeLabel(g, Ap, 'A', [[-26, -24, 'end'], [26, -24, 'start'], [0, -38, 'middle'], [-34, 8, 'end'], [34, 8, 'start']], { A: A, S: S, fill: '#1E47A8', size: 26 });
      D.safeLabel(g, Bp, 'B', [[26, -24, 'start'], [-26, -24, 'end'], [0, -38, 'middle'], [34, 8, 'start'], [-34, 8, 'end']], { A: A, S: S, fill: '#1E47A8', size: 26 });
      D.safeLabel(g, Arp, 'A′', [[-28, -20, 'end'], [28, -20, 'start'], [0, -36, 'middle'], [-34, 12, 'end'], [34, 12, 'start']], { A: A, S: S, fill: '#6945D6', size: 26 });
      D.safeLabel(g, Pp, 'P', [[0, 54, 'middle'], [34, 44, 'start'], [-34, 44, 'end'], [-36, -26, 'end'], [36, -26, 'start']], { A: A, S: S, fill: '#D95D14', size: 27 });
      D.safeLabel(g, [area.x + area.w - 30, yl], '直线 l（河岸）', [[0, -18, 'end'], [-30, -44, 'end'], [0, 44, 'end'], [-80, -18, 'end']], { A: A, S: S, fill: '#1E47A8', size: 23 });
      if (bestPp && Math.hypot(Pp[0] - bestPp[0], Pp[1] - bestPp[1]) > 40) D.safeLabel(g, bestPp, 'P*', [[0, 54, 'middle'], [28, -32, 'start'], [-28, -32, 'end'], [0, -48, 'middle']], { A: A, S: S, fill: '#15803D', size: 25 });
      D.safeLabel(g, mPA, 'PA = ' + FN(m.PA, 2), [[geoDir(Bp, mPA) ? 0 : 0, 0, 'middle']].concat(function () { var out = geoDir(mPA, MC.add(mPA, MC.sub(mPA, gcPAB))), arr = []; [0, 15, -15, 30, -30].forEach(function (da) { var r = (out + da) * Math.PI / 180; arr.push([Math.cos(r) * 34, Math.sin(r) * 34, 'middle']); }); return arr; }()), { A: A, S: S, fill: '#1E47A8', segs: [[Pp, Ap], [Pp, Bp], [Ap, Arp], [Pp, Arp]], size: 23 });
      D.safeLabel(g, mPB, 'PB = ' + FN(m.PB, 2), (function () { var out = geoDir(mPB, MC.add(mPB, MC.sub(mPB, gcPAB))), arr = []; [0, -15, 15, -30, 30].forEach(function (da) { var r = (out + da) * Math.PI / 180; arr.push([Math.cos(r) * 34, Math.sin(r) * 34, 'middle']); }); return arr; }()), { A: A, S: S, fill: '#1E47A8', segs: [[Pp, Ap], [Pp, Bp], [Ap, Arp], [Pp, Arp]], size: 23 });
      // 顶部实时读数大字（PA、PB、PA+PB 恒显，不依赖答案开关）
      svgEl(g, 'text', { x: area.x + area.w / 2, y: area.y + 38, 'text-anchor': 'middle', style: 'font:700 30px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:8px;' }, '', '实时路径：PA = ' + FN(m.PA, 2) + '，PB = ' + FN(m.PB, 2) + '，PA + PB = ' + FN(m.sum, 2));
    },
    syncHandles: function (ctx, L, m, s, api) {
      if (s.symMode === 'axis') {
        var names = ['A', 'B', 'C', 'D'];
        m.poly.forEach(function (p, i) {
          D.handle(ctx, 'V' + i, 'subject', { axis: 'xy', ring: true }, [L.X(p[0]), L.Y(p[1])], null, function (px, py) {
            var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
            var poly = ctx.api.getS().poly.map(function (q) { return q.slice(); });
            poly[i] = [Math.round(MC.clamp(x, -8, 8) * 4) / 4, Math.round(MC.clamp(y, -6, 6) * 4) / 4];
            ctx.api.set({ poly: poly });
          });
        });
        D.handle(ctx, 'AxC', 'observe', { ring: true }, [L.X(m.axisC[0]), L.Y(m.axisC[1])], null, function (px, py) {
          var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          api.set({ axX: Math.round(MC.clamp(x, -3, 3) * 10) / 10, axY: Math.round(MC.clamp(y, -4, 4) * 10) / 10 });
        });
        D.handle(ctx, 'HA', 'subject', { hide: true }); D.handle(ctx, 'HB', 'subject', { hide: true }); D.handle(ctx, 'HP', 'observe', { hide: true });
      } else {
        for (var i = 0; i < 4; i++) D.handle(ctx, 'V' + i, 'subject', { hide: true });
        D.handle(ctx, 'AxC', 'observe', { hide: true });
        D.handle(ctx, 'HA', 'subject', { axis: 'xy' }, [L.X(m.A[0]), L.Y(m.A[1])], null, function (px, py) {
          var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          if (y > -0.4 && y < 0.4) y = 0.5;
          api.set({ A: [Math.round(MC.clamp(x, -4.5, 4.5) * 10) / 10, Math.round(MC.clamp(y, -4, 4.5) * 10) / 10] });
        });
        D.handle(ctx, 'HB', 'subject', { axis: 'xy' }, [L.X(m.B[0]), L.Y(m.B[1])], null, function (px, py) {
          var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          if (y > -0.4 && y < 0.4) y = 0.5;
          api.set({ B: [Math.round(MC.clamp(x, -4.5, 4.5) * 10) / 10, Math.round(MC.clamp(y, -4, 4.5) * 10) / 10] });
        });
        // 动点 P 被严格限制在直线 l（y = lY）上
        D.handle(ctx, 'HP', 'observe', { axis: 'x', ring: true }, [L.X(m.P[0]), L.Y(m.lY)], function (px) { return [MC.clamp(px, L.X(-4.5), L.X(4.5)), L.Y(m.lY)]; }, function (px) {
          var mx = (px - L.X(0)) / (L.X(1) - L.X(0));
          api.set({ px: Math.round(MC.clamp(mx, -4.5, 4.5) * 100) / 100 });
        });
      }
    },
    tick: function (s, dt) {
      if (s.symMode === 'axis') {
        s.axDeg = Math.round((s.axDeg + dt * 22) % 180);
        if (s.axDeg < 20) s.axDeg += 20; if (s.axDeg > 160) s.axDeg = 160;
      } else {
        s.pathT = ((s.pathT || 0) + dt * 0.38) % 1;
        s.phase = (s.phase || 0) + dt * 1.1;
        s.px = Math.round(3.4 * Math.sin(s.phase) * 50) / 50;
      }
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.symMode = 'axis'; s.axDeg = 90; s.axX = 0; s.auxLines = true; }
      if (i === 1) { s.symMode = 'axis'; s.axDeg = 90; }
      if (i === 2) { s.symMode = 'path'; s.px = -3.2; s.A = [-2.8, 2.6]; s.B = [2.6, 2.2]; }
      if (i === 3) { s.symMode = 'path'; s.auxLines = true; s.px = -1.8; }
      if (i === 4) { s.symMode = 'path'; s.auxLines = true; var m = MC.modelSym(s); if (m.bestP) s.px = m.bestP[0]; }
    },
    formula: function (m, s, cfg, reveal) {
      if (s.symMode === 'axis') return '对应点连线 ⊥ 对称轴<br>且被对称轴平分（等距）';
      if (!reveal) return '观察量恒显：PA、PB、PA+PB<br><span style="font-size:20px;">辅助线：作 A 关于 l 的对称点 A′，连 A′P（PA′ = PA）</span>';
      return '理论最小值：A′B = <b>' + FN(m.sameSide ? m.bestSum : dist2(m.A, m.B), 3) + '</b><br><span style="font-size:20px;">依据：两点之间线段最短</span>';
    },
    readouts: function (m, s, reveal) {
      if (s.symMode === 'axis') return [['AA′ 到轴距离', FN(m.pairs[0].dToAxis, 2)], ['BB′ 到轴距离', FN(m.pairs[1].dToAxis, 2)], ['AB 与 A′B′', FN(MC.dist(m.poly[0], m.poly[1]), 2) + ' / ' + FN(MC.dist(m.refl[0], m.refl[1]), 2)], ['对称轴角度', FN(m.axDeg, 0) + '°'], ['连线与轴关系', '垂直且被平分', true]];
      var r = [['PA（第一段）', FN(m.PA, 3), true], ['PB（第二段）', FN(m.PB, 3), true], ['PA + PB（总路径）', FN(m.sum, 3), true], ['P 的位置', '(' + FN(m.P[0], 2) + ', ' + FN(m.lY, 1) + ')']];
      if (reveal) {
        r.push(['理论最小值', FN(m.bestSum, 3), true], ['当前超出最小值', FN(Math.max(0, m.gap), 4)]);
      }
      return r;
    },
    stateInfo: function (m, s, reveal) {
      if (s.symMode === 'axis') return { tag: '轴对称：全等与垂直平分', text: '拖动任一蓝色顶点或移动对称轴：每一对对应点连线始终垂直于对称轴，且被对称轴平分（两侧距离相等）。' };
      if (reveal) {
        var near = m.gap != null && m.gap < 0.02;
        return { tag: near ? 'P 已位于最优位置 P*' : '路径还没拉到最直', warn: !near, text: near ? '此时 A′、P、B 三点共线，折线拉成直线段 A′B，PA+PB 取得最小值。' : '继续沿直线 l 拖动橙色光点 P，使 PA+PB 接近理论最小值；对照辅助虚线 A′B 找到 P*。' };
      }
      return { tag: '动手测一测：路径长度在变', text: '沿直线 l 拖动橙色动点 P，比较不同位置下的 PA+PB 读数（当前超出最优的差距暂未揭示，可切教师模式或点“答案”查看）' };
    },
    challengeReady: function (s) {
      var m = MC.modelSym(s);
      if (s.symMode === 'path' && m.bestP && Math.abs(s.px - m.bestP[0]) < 0.15) return { ok: true, msg: 'P 已到达使路径最短的位置 P*（PA+PB = ' + FN(m.sum, 3) + '），请作答。' };
      return { ok: false, msg: s.symMode !== 'path' ? '请先切换到“最短路径”场景。' : 'P 还没到最短位置：沿橙色直线 l 拖动 P，让 PA+PB 尽量小（当前 PA+PB = ' + FN(m.sum, 3) + '，可对照辅助虚线 A′B 与 l 的交点）。' };
    }
  };
  function dist2(a, b) { return MC.dist(a, b); }

  /* ========== 09 勾股定理与逆定理 ========== */
  MV_TYPES.pyth = {
    defaults: { pythMode: 'squares', a: 3, b: 4, puzzleT: 0, u: 3, v: 4, w: 5, auxLines: true, dirT: 1 },
    params: [
      { key: 'a', label: '直角边 a', min: 1.2, max: 6, step: 0.1, hideWhen: function (s) { return s.pythMode === 'inverse'; } },
      { key: 'b', label: '直角边 b', min: 1.2, max: 6, step: 0.1, hideWhen: function (s) { return s.pythMode === 'inverse'; } },
      { key: 'puzzleT', label: '弦图拼合进度（0→1）', min: 0, max: 1, step: 0.01, hideWhen: function (s) { return s.pythMode !== 'puzzle'; } }
    ],
    controls: function (s) {
      var tabs = '<div class="mv-c-sec-t">子场景</div><div class="mv-c-seg" style="flex-wrap:wrap;margin-bottom:10px;">' +
        [['squares', '三正方形'], ['puzzle', '弦图拼图'], ['inverse', '逆定理']].map(function (p) {
          return '<button type="button" data-mv-act="pm" data-val="' + p[0] + '" class="' + (s.pythMode === p[0] ? 'mv-on' : '') + '">' + p[1] + '</button>';
        }).join('') + '</div>';
      if (s.pythMode === 'inverse') {
        return tabs + '<div class="mv-form-grid-3" style="font-size:14px;">' +
          '<label>边 u<input type="number" class="mv-p-num" style="width:100%;" data-mv-key="u" step="0.5" value="' + s.u + '"></label>' +
          '<label>边 v<input type="number" class="mv-p-num" style="width:100%;" data-mv-key="v" step="0.5" value="' + s.v + '"></label>' +
          '<label>边 w<input type="number" class="mv-p-num" style="width:100%;" data-mv-key="w" step="0.5" value="' + s.w + '"></label></div>' +
          '<button type="button" class="mv-c-btn mv-c-sm mv-c-primary" style="width:100%;margin-bottom:8px;" data-mv-act="invDraw">构造三角形并检验</button>' +
          '<div class="mv-c-sec-t">快速检验三边</div><div class="mv-btn-grid">' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tri" data-val="3,4,5">3, 4, 5</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tri" data-val="5,12,13">5, 12, 13</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tri" data-val="4,4,5">4, 4, 5（锐）</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tri" data-val="2,3,4">2, 3, 4（钝）</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tri" data-val="1,2,3">1, 2, 3（共线）</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="tri" data-val="1,2,4">1, 2, 4（不成）</button>' +
          '</div>';
      }
      if (s.pythMode === 'puzzle') {
        return tabs + '<div class="mv-btn-grid">' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pt0">拼法一：a²+b²</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="pt1">拼法二：c²</button>' +
          '</div><div style="font-size:14px;color:#5B6B82;line-height:1.6;">4 个橙色/蓝色全等直角三角形在外框 (a+b)×(a+b) 内做<strong>刚性移动</strong>（边长始终不变），比较两种摆法剩下的空隙面积：拼法一空隙是 a² 与 b² 两块正方形，拼法二空隙是边长 c 的内斜正方形。</div>';
      }
      return tabs + '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ab" data-val="3,4">a=3, b=4</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ab" data-val="5,12">a=5, b=12</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ab" data-val="2,3">a=2, b=3</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="ab" data-val="6,8">a=6, b=8</button>' +
        '</div><div style="font-size:14px;color:#5B6B82;line-height:1.6;">拖动直角顶点两端的橙色手柄（A 沿 x 方向改 a，B 沿 y 方向改 b），蓝色正方形面积 a² 与紫色正方形面积 b² 之和始终等于斜边上的橙色正方形面积 c²。</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'pm') { s.pythMode = val; return true; }
      if (act === 'pt0') { s.puzzleT = 0; return true; }
      if (act === 'pt1') { s.puzzleT = 1; return true; }
      if (act === 'ab') { var p = val.split(',').map(Number); s.a = p[0]; s.b = p[1]; return true; }
      if (act === 'tri') { var q = val.split(',').map(Number); s.u = q[0]; s.v = q[1]; s.w = q[2]; return true; }
      if (act === 'invDraw') return true;
      return false;
    },
    model: function (s) { return MC.modelPyth(s); },
    bounds: function (m, s) {
      if (s.pythMode === 'squares') {
        var pts = m.sqA.concat(m.sqB, m.sqC, [[m.a, 0], [0, m.b], [0, 0]]);
        return autoBounds(pts, 8, 8, 0.7);
      }
      if (s.pythMode === 'puzzle') { var h = m.puzzleHull; return [Math.min(-0.5, h[0] - 0.6), Math.min(-2.0, h[1] - 1.0), Math.max(m.L + 0.5, h[2] + 0.6), Math.max(m.L + 0.7, h[3] + 0.6)]; }
      if (m.inv.triIneq && m.inv.verts) return autoBounds(m.inv.verts, 8, 7, 1.4);
      return [-1, -1, 10, 7];
    },
    fitOpts: function () { return { pad: 78 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]);
      var toPx = function (p) { return [L.X(p[0]), L.Y(p[1])]; };
      if (s.pythMode === 'squares') {
        var PA = m.sqA.map(toPx), PB = m.sqB.map(toPx), PC = m.sqC.map(toPx), T = [toPx(m.triC), toPx(m.triA), toPx(m.triB)];
        // 三个正方形填色：a² 蓝、b² 紫、c² 橙
        D.poly(g, PA, 'var(--subject-fill)', 'bd-main bd-subject', 0.75);
        D.poly(g, PB, 'var(--compare-fill)', 'bd-main bd-compare', 0.75);
        D.poly(g, PC, 'var(--observe-fill)', 'bd-main bd-observe', 0.75);
        D.poly(g, T, 'var(--surface)', 'bd-main bd-ink', 1);
        D.rightAt(g, T[0], T[1], T[2], 22, S);
        segLabel(g, S, PA[2], PA[3], 'a² = ' + FN(m.a2, 2), T[0]);
        segLabel(g, S, PB[3], PB[2], 'b² = ' + FN(m.b2, 2), T[0]);
        var cOutMid = [(PA[2][0] + PA[3][0]) / 2, (PA[2][1] + PA[3][1]) / 2];
        var outerC = MC.mid(PC[2], PC[3]), triCen = geoCenter(T);
        geoAlong(g, S, PC[2], PC[3], 'c² = ' + FN(m.c2, 2), geoDir(triCen, outerC), { gap: 12 });
        // 三角形边长标签
        segLabel(g, S, T[0], T[1], 'a = ' + FN(m.a, 1), T[2]);
        segLabel(g, S, T[0], T[2], 'b = ' + FN(m.b, 1), T[1]);
        segLabel(g, S, T[1], T[2], 'c = ' + FN(m.c, 2), T[0]);
        [T[0], T[1], T[2]].forEach(function (p, i) { geoReserve(S, p, 16); geoName(g, S, p, ['C', 'A', 'B'][i], geoDir(triCen, p), 18); });
        var rvP = s.mode === 'teacher' || !!s.showAnswer;
        var sqTop = rvP ? ('蓝 a² (' + FN(m.a2, 2) + ') ＋ 紫 b² (' + FN(m.b2, 2) + ') ＝ 橙 c² (' + FN(m.c2, 2) + ')') : ('蓝正方形面积 ' + FN(m.a2, 2) + ' ｜ 紫正方形面积 ' + FN(m.b2, 2) + ' ｜ 橙正方形面积 ' + FN(m.c2, 2));
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + 34, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:700 25px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:8px;' }, '', sqTop);
        return;
      }
      if (s.pythMode === 'puzzle') {
        var O0 = toPx([0, 0]), O1 = toPx([m.L, 0]), O2 = toPx([m.L, m.L]), O3 = toPx([0, m.L]);
        // 剩余空隙外框背景（先画空隙浅色，三角形叠在上面）
        D.poly(g, [O0, O1, O2, O3], 'var(--observe-fill)', 'bd-main bd-ink', 0.32);
        m.curTris.forEach(function (tr, i) {
          var P = tr.map(toPx);
          D.poly(g, P, i % 2 === 0 ? 'var(--subject-fill)' : 'var(--compare-fill)', i % 2 === 0 ? 'bd-main bd-subject' : 'bd-main bd-compare', 0.9);
          // 在三角形内标序号 ①-④ 和直角符号
          var gc = geoCenter(P);
          svgEl(g, 'text', { x: gc[0], y: gc[1] + 9, 'text-anchor': 'middle', style: 'font:700 26px var(--font-sans); fill:#1F2D3D;' }, '', '①②③④'[i]);
          D.rightAt(g, P[0], P[1], P[2], 14, S);
          // 标两条直角边 a（P0–P1）、b（P0–P2）
          segLabel(g, S, P[0], P[1], 'a', gc);
          segLabel(g, S, P[0], P[2], 'b', gc);
        });
        // 边界刻字
        geoAlong(g, S, O0, O1, 'a + b = ' + FN(m.L, 1), -90);
        var capY = O0[1] + 44;
        svgEl(g, 'text', { x: (O0[0] + O1[0]) / 2, y: capY, 'text-anchor': 'middle', style: 'font:700 26px var(--font-sans); fill:#172B4C;' }, '', m.ptT < 0.02 ? '拼法一：空隙是 a² 与 b² 两块正方形 → 面积 = a² + b² = ' + FN(m.a2 + m.b2, 2) : m.ptT > 0.98 ? '拼法二：空隙恰好是边长 c 的正方形 → 面积 = c² = ' + FN(m.c2, 2) : '刚性移动中（进度 ' + FN(m.ptT * 100, 0) + '%）：4 个三角形边长不变，外框总面积不变！');
        return;
      }
      // inverse
      var inv = m.inv;
      var rvInv = s.mode === 'teacher' || !!s.showAnswer;
      if (!inv.triIneq || !inv.verts) {
        // 画三条长度条对比，直观显示两短边和 vs 最长边
        var uMax = Math.max(1, inv.maxSide), xStart = L.X(0), barScale = (L.X(8) - L.X(0)) / (uMax * 1.35);
        var items = [['u = ' + FN(inv.u, 2), inv.u, 'var(--subject-fill)', 'var(--subject-line)'], ['v = ' + FN(inv.v, 2), inv.v, 'var(--compare-fill)', 'var(--compare-line)'], ['w = ' + FN(inv.w, 2), inv.w, 'var(--observe-fill)', 'var(--observe-line)']];
        items.forEach(function (it, i) {
          var yy = L.Y(4.5 - i * 1.3);
          svgEl(g, 'rect', { x: xStart, y: yy - 30, width: Math.max(0, it[1] * barScale), height: 36, rx: 8, style: 'fill:' + it[2] + '; stroke:' + it[3] + '; stroke-width:3;' });
          svgEl(g, 'text', { x: xStart + 8, y: yy - 44, style: 'font:700 27px var(--font-sans); fill:#1F2D3D;' }, '', it[0]);
        });
        var sumS = inv.s1 + inv.s2, yyS = L.Y(1.0);
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + 44, 'text-anchor': 'middle', style: 'font:700 30px var(--font-sans); fill:#A64214;' }, '', rvInv ? inv.kind : '三边长度与两边之和观察');
        svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + L.area.h - 24, 'text-anchor': 'middle', style: 'font:600 26px var(--font-sans); fill:#33465F;' }, '', '两短边之和 = ' + FN(inv.s1, 2) + ' + ' + FN(inv.s2, 2) + ' = ' + FN(sumS, 2) + '，最长边 = ' + FN(inv.maxSide, 2) + '（必须严格大于才能构成三角形）');
        return;
      }
      var V = inv.verts.map(toPx);
      D.poly(g, V, 'var(--subject-fill)', 'bd-main bd-subject', 0.42);
      // 最大角 = 顶点 C（verts[2] 对角 v 不一定是最大边！找最大边所在位置求对角）
      // 在 modelPyth 中 maxAngle 已按最大边对角计算，此处直接在 V 上找出最大边端点并求对角顶点
      var ds = [MC.dist(inv.verts[1], inv.verts[2]), MC.dist(inv.verts[0], inv.verts[2]), MC.dist(inv.verts[0], inv.verts[1])];
      var maxIdx = ds[0] > ds[1] && ds[0] > ds[2] ? 0 : (ds[1] > ds[2] ? 1 : 2); // 最大边对应的索引（ds[0]=BC对A）
      var maxVertexIdx = maxIdx; // 边 ds[i] 的对角顶点正好是 V[i]：ds[0]=B-C 对 V[0]
      var rightAngleAtV = V[maxVertexIdx], otherV1 = V[(maxVertexIdx + 1) % 3], otherV2 = V[(maxVertexIdx + 2) % 3];
      if (rvInv && Math.abs(inv.abSq - inv.cSq) < 1e-6) D.rightAt(g, rightAngleAtV, otherV1, otherV2, 24, S);
      var swInv = D.angle(g, S, rightAngleAtV, otherV1, otherV2, 42, null, 'bd-main bd-observe nm-focus');
      [V[0], V[1], V[2]].forEach(function (vv) { svgEl(g, 'circle', { cx: vv[0], cy: vv[1], r: 7 }, 'nm-dot'); geoReserve(S, vv, 16); });
      segLabel(g, S, V[0], V[1], 'v = ' + FN(inv.v, 2), V[2]);
      segLabel(g, S, V[0], V[2], 'u = ' + FN(inv.u, 2), V[1]);
      segLabel(g, S, V[1], V[2], 'w = ' + FN(inv.w, 2), V[0]);
      var dMidInv = geoDir(otherV1, rightAngleAtV), _wA = geoDir(otherV1, rightAngleAtV);
      var d1I = geoDir(rightAngleAtV, otherV1), swI = geoMod(geoDir(rightAngleAtV, otherV2) - d1I); if (swI > 180) { d1I = geoDir(rightAngleAtV, otherV2); swI = geoMod(geoDir(rightAngleAtV, otherV1) - d1I); }
      var bis = d1I + swI / 2, bc = [];
      [78, 96, 116, 140].forEach(function (rr) { [-12, 0, 12].forEach(function (da) { var p = geoAt(rightAngleAtV, rr, bis + da); bc.push([p[0] - rightAngleAtV[0], p[1] - rightAngleAtV[1], 'middle']); }); });
      if (rvInv) D.safeLabel(g, rightAngleAtV, FN(inv.maxAngle, 1) + '°', bc, { A: A, S: S, fill: '#D95D14', size: 25 });
      svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + 38, 'text-anchor': 'middle', style: 'font:700 29px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:8px;' }, '', (rvInv ? inv.kind + '｜' : '') + '两短边平方和 = ' + FN(inv.abSq, 2) + '，最大边平方 = ' + FN(inv.cSq, 2));
    },
    syncHandles: function (ctx, L, m, s, api) {
      if (s.pythMode === 'squares') {
        D.handle(ctx, 'HA', 'observe', { axis: 'x', ring: true }, [L.X(m.a), L.Y(0)], null, function (px, py) {
          var a = (px - L.X(0)) / (L.X(1) - L.X(0));
          api.set({ a: Math.round(MC.clamp(a, 1.2, 6) * 10) / 10 });
        });
        D.handle(ctx, 'HB', 'observe', { axis: 'y', ring: true }, [L.X(0), L.Y(m.b)], null, function (px, py) {
          var b = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          api.set({ b: Math.round(MC.clamp(b, 1.2, 6) * 10) / 10 });
        });
      } else { D.handle(ctx, 'HA', 'observe', { hide: true }); D.handle(ctx, 'HB', 'observe', { hide: true }); }
    },
    tick: function (s, dt) {
      if (s.pythMode === 'puzzle') {
        s.dirT = s.dirT || 1;
        s.puzzleT = (s.puzzleT || 0) + s.dirT * dt * 0.35;
        if (s.puzzleT >= 1) { s.puzzleT = 1; s.dirT = -1; }
        if (s.puzzleT <= 0) { s.puzzleT = 0; s.dirT = 1; }
      } else if (s.pythMode === 'squares') {
        s.phase = (s.phase || 0) + dt * 1.1;
        s.a = Math.round((3.2 + 1.6 * Math.sin(s.phase)) * 20) / 20;
      }
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.pythMode = 'squares'; s.a = 3; s.b = 4; }
      if (i === 1) { s.pythMode = 'squares'; s.a = 6; s.b = 8; }
      if (i === 2) { s.pythMode = 'puzzle'; s.puzzleT = 0; s.a = 3; s.b = 4; }
      if (i === 3) { s.pythMode = 'puzzle'; s.puzzleT = 1; }
      if (i === 4) { s.pythMode = 'inverse'; s.u = 2; s.v = 3; s.w = 4; }
    },
    formula: function (m, s) {
      if (s.pythMode === 'inverse') {
        var inv = m.inv;
        return '两短边平方和 = ' + FN(inv.abSq, 2) + '<br>最大边平方 = ' + FN(inv.cSq, 2) + '<br><span style="font-size:19px;">' + (inv.triIneq ? '最大内角 ≈ ' + FN(inv.maxAngle, 1) + '°' : '不满足三角形不等式') + '</span>';
      }
      return tex('$a^2 + b^2 = c^2$') + '<br><span style="font-size:21px;">' + FN(m.a2, 2) + ' + ' + FN(m.b2, 2) + ' = <b>' + FN(m.c2, 2) + '</b>（c=' + FN(m.c, 3) + '）</span>';
    },
    readouts: function (m, s) {
      if (s.pythMode === 'inverse') return [['三边 u,v,w', FN(m.inv.u, 1) + ', ' + FN(m.inv.v, 1) + ', ' + FN(m.inv.w, 1)], ['能否构成三角形', m.inv.triIneq ? '能（严格三角不等式）' : '不能', !m.inv.triIneq], ['两短边平方和', FN(m.inv.abSq, 2)], ['最大边平方', FN(m.inv.cSq, 2)], ['判定结果', m.inv.kind, true]];
      return [['直角边 a', FN(m.a, 2)], ['直角边 b', FN(m.b, 2)], ['斜边 c = √(a²+b²)', FN(m.c, 4), true], ['a²（蓝正方形）', FN(m.a2, 2)], ['b²（紫正方形）', FN(m.b2, 2)], ['c²（橙正方形）', FN(m.c2, 2), true]];
    },
    stateInfo: function (m, s, reveal) {
      if (s.pythMode === 'squares') return { tag: '面积守恒：a² + b² = c²', text: '蓝色与紫色正方形面积之和减去橙色正方形面积 = ' + FN(m.a2 + m.b2 - m.c2, 8) + '（数值精度内恒为 0）。' };
      if (s.pythMode === 'puzzle') return { tag: '等积变换（弦图证明思想）', text: '外大正方形面积 (a+b)² = ' + FN(m.L * m.L, 2) + ' 不变，4 个直角三角形面积总和 2ab = ' + FN(m.coveredArea, 2) + ' 也不变，所以剩下的空隙面积前后必然相等。' };
      if (!m.inv.triIneq) return { tag: '不能构成三角形', warn: true, text: m.inv.kind + '。构成三角形必须满足任意两边之和大于第三边（等价于两短边之和严格大于最长边）。' };
      var isR = Math.abs(m.inv.abSq - m.inv.cSq) < 1e-6;
      return { tag: m.inv.kind, warn: !isR, text: isR ? (reveal ? '由勾股定理逆定理：两短边平方和等于最大边平方，最大边所对角必为直角。' : '三边满足最大边平方 = 两短边平方和，图中最大角处画出了直角符号。') : '只有“最大边平方恰好等于两短边平方和”时才是直角三角形，大于或小于分别对应钝角与锐角。' };
    },
    challengeReady: function (s) {
      if (s.pythMode === 'inverse' && Math.abs(s.u - 3) < 1e-6 && Math.abs(s.v - 4) < 1e-6 && Math.abs(s.w - 5) < 1e-6) return { ok: true, msg: '已设置三边 u=3, v=4, w=5 并完成检验，请作答。' };
      return { ok: false, msg: '请切到“逆定理”子场景，把 u、v、w 分别设为 3、4、5（当前 ' + s.u + ', ' + s.v + ', ' + s.w + '）。' };
    }
  };

  /* ========== 10 一次函数 ========== */
  MV_TYPES.linear = {
    defaults: { k: 1, b: 1, k2: 0.5, b2: -2, showSecond: false, showSlopeTri: true, trailOn: false, auxLines: true },
    params: [
      { key: 'k', label: '斜率 k（k≠0 为一次函数）', min: -4, max: 4, step: 0.1 },
      { key: 'b', label: '截距 b（与 y 轴交点）', min: -6, max: 6, step: 0.1 },
      { key: 'k2', label: '对比函数斜率 k₂', min: -3, max: 3, step: 0.1, hideWhen: function (s) { return !s.showSecond; } },
      { key: 'b2', label: '对比函数截距 b₂', min: -5, max: 5, step: 0.1, hideWhen: function (s) { return !s.showSecond; } }
    ],
    controls: function (s) {
      return '<div class="mv-c-sec-t">图象与探究开关</div>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showSlopeTri"' + (s.showSlopeTri ? ' checked' : '') + '>显示斜率直角三角形（Δx=1, Δy=k）</label>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="showSecond"' + (s.showSecond ? ' checked' : '') + '>叠加对比函数 y = k₂x + b₂（紫）</label>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="trailOn"' + (s.trailOn ? ' checked' : '') + '>轨迹留痕（保留历史直线位置）</label>' +
        '<div class="mv-c-sec-t" style="margin-top:4px;">参数快捷场景</div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lk" data-val="1,1">k=1, b=1</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lk" data-val="3,1">k=3（变陡）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lk" data-val="-2,2">k=−2（下降）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lk" data-val="0,2">k=0（检验定义！）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lk" data-val="2,0">b=0（正比例）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lk" data-val="0.2,0">k=0.2（平缓）</button>' +
        '</div>';
    },
    onAction: function (s, act, val, api) {
      if (act === 'lk') { var p = val.split(',').map(Number); s.k = p[0]; s.b = p[1]; return true; }
      return false;
    },
    model: function (s) { return MC.modelLinear(s); },
    bounds: function () { return [-6, -5.5, 6, 6]; },
    fitOpts: function () { return { pad: 80 }; },
    axes: function (scene, L) { return axes(scene, L, { x: [-6, 6], y: [-5.5, 6], step: 1 }); },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, rv = s.mode === 'teacher' || !!s.showAnswer;
      // 斜率三角形远离原点附近放置（避免挤占原点刻度与截距标签）
      var xTri = null, yA = 0, yB = 0;
      if (s.showSlopeTri && Math.abs(m.k) > 1e-9) {
        var loY = A.clip ? A.clip[1] : -5, hiY = A.clip ? A.clip[3] : 5;
        var candsX = [2, -3, 3, -2, 2.5, -2.5, 1.5, -1.5, 0.5];
        for (var ci = 0; ci < candsX.length; ci++) {
          var xx = candsX[ci], ya = m.k * xx + m.b, yb = m.k * (xx + 1) + m.b;
          if (ya > loY + 0.4 && ya < hiY - 0.4 && yb > loY + 0.4 && yb < hiY - 0.4) { xTri = xx; yA = ya; yB = yb; break; }
        }
      }
      if (xTri != null && Math.abs(m.k) < 2.2) {
        var p0 = [L.X(xTri), L.Y(yA)], pR = [L.X(xTri + 1), L.Y(yA)], p1 = [L.X(xTri + 1), L.Y(yB)];
        D.fillOnly(g, [p0, pR, p1], 'var(--observe-fill)', 0.4);
        D.rightAt(g, pR, p0, p1, 14);
        geoLine(g, p0, pR, 'bd-aux bd-compare bd-dash');
        geoLine(g, pR, p1, 'bd-aux bd-compare bd-dash');
      }
      if (s.showSecond) plot(g, A, function (x) { return m.k2 * x + m.b2; }, { color: 'compare', label: false });
      plot(g, A, function (x) { return m.k * x + m.b; }, { color: 'observe', focus: true, label: 'y = ' + linExprClean(m.k, m.b), trail: s.trailOn ? 8 : false, id: s.trailId || 'mv10', k: 8 });
      // 点标记先画，文字统一由 D.safeLabel 避让落位，杜绝 (0,b)、根标签与 Δx/Δy 叠字
      if (m.xInt != null && Math.abs(m.xInt) < 50 && Math.hypot(m.xInt, m.b) > 0.3) mark(g, A, [m.xInt, 0], { color: 'subject', label: false });
      D.safeLabel(g, [L.X(0), L.Y(m.b)], '(0, ' + FN(m.b, 2) + ')', [[54, 44, 'start'], [-54, 44, 'end'], [54, -44, 'start'], [-54, -44, 'end'], [62, 0, 'start'], [-62, 0, 'end'], [0, 80, 'middle'], [0, -80, 'middle']], { A: A, fill: '#D95D14', size: 23 });
      if (s.showSecond && m.rel2 === 'intersect' && m.int2) mark(g, A, [m.int2.x, m.int2.y], { color: 'compare', label: '交点(' + FN(m.int2.x, 2) + ', ' + FN(m.int2.y, 2) + ')' });
      if (m.xInt != null && Math.abs(m.xInt) < 50 && Math.hypot(m.xInt, m.b) > 0.3) { var rs = m.xInt < 0 ? -1 : 1, ra = rs < 0 ? 'end' : 'start', ro = rs < 0 ? 'start' : 'end'; D.safeLabel(g, [L.X(m.xInt), L.Y(0)], rv ? ('(' + FN(m.xInt, 2) + ', 0)') : '交点', [[rs * 44, -24, ra], [rs * 44, 46, ra], [rs * 62, 4, ra], [rs * 50, -56, ra], [rs * -44, 46, ro], [rs * 46, 78, ra], [0, 90, 'middle']], { A: A, fill: '#1E47A8', size: 23 }); }
      if (xTri != null && Math.abs(m.k) < 2.2) {
        D.safeLabel(g, [L.X(xTri + 0.5), L.Y(yA)], 'Δx=1', [[0, 34, 'middle'], [0, -32, 'middle'], [24, 34, 'start'], [-24, 34, 'end'], [0, 58, 'middle'], [0, -54, 'middle']], { A: A, fill: '#6945D6', size: 22 });
        D.safeLabel(g, [L.X(xTri + 1), L.Y((yA + yB) / 2)], 'Δy=' + FN(m.k, 1), [[28, 6, 'start'], [-28, 6, 'end'], [32, -22, 'start'], [-32, -22, 'end'], [0, -34, 'middle'], [0, 38, 'middle']], { A: A, fill: '#6945D6', size: 22 });
      }
    },
    syncHandles: function (ctx, L, m, s, api) {
      // 驱动点 1：y 轴截距 (0, b) 只能沿 y 轴上下拖改 b
      var bClamp = function (px, py) {
        var y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
        y = Math.round(MC.clamp(y, -5, 5.5) * 10) / 10;
        return [L.X(0), L.Y(y)];
      };
      D.handle(ctx, 'B', 'observe', { axis: 'y', label: '拖改 b' }, [L.X(0), L.Y(m.b)], bClamp, function (px, py) {
        var q = bClamp(px, py), y = (L.Y(0) - q[1]) / (L.Y(0) - L.Y(1));
        api.set({ b: Math.round(y * 10) / 10 });
      });
      // 驱动点 2：(1, k+b) 约束在竖直线 x=1 上改 k
      var kClamp = function (px, py) {
        var y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
        y = Math.round(MC.clamp(y - (ctx.api.getS().b || 0), -4, 4) * 10) / 10;
        return [L.X(1), L.Y(y + (ctx.api.getS().b || 0))];
      };
      D.handle(ctx, 'K', 'compare', { axis: 'y', label: '斜率点(改k)' }, [L.X(1), L.Y(m.k + m.b)], kClamp, function (px, py) {
        var bNow = ctx.api.getS().b || 0, y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
        api.set({ k: Math.round(MC.clamp(y - bNow, -4, 4) * 10) / 10 });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 1.2;
      s.k = Math.round(2.6 * Math.sin(s.phase) * 20) / 20;
    },
    stepsApply: function (s, i) {
      s.showSecond = false;
      if (i === 0) { s.k = 1; s.b = 1; }
      if (i === 1) { s.k = 1; s.b = 2.5; }
      if (i === 2) { s.k = 2.4; s.b = 1; s.showSlopeTri = true; }
      if (i === 3) { s.k = -1.6; s.b = 1.5; }
      if (i === 4) { s.showSecond = true; s.k = 2; s.b = -1; s.k2 = 0.5; s.b2 = 2; }
    },
    formula: function (m, s, cfg, reveal) {
      var html = tex('$y = kx + b$') + ' → <b>y = ' + linExprClean(m.k, m.b) + '</b>';
      if (reveal !== false) html += '<br><span style="font-size:15px;color:#5B6B82;">' + m.kind + '；' + m.mono + '</span>';
      return html;
    },
    readouts: function (m, s) {
      return [['k', FN(m.k, 2), true], ['b', FN(m.b, 2), true], ['与 y 轴交点', '(0, ' + FN(m.b, 2) + ')'], ['与 x 轴交点', m.xInt != null ? '(' + FN(m.xInt, 2) + ', 0)' : 'k=0 时看水平线'], ['|k|（陡峭程度）', FN(m.steep, 2)], ['增减性', m.mono], ['所在象限（趋势）', m.quadStr]];
    },
    stateInfo: function (m, s, reveal) {
      if (!m.isLinear) return { tag: '特殊情况：k = 0，不是一次函数！', warn: true, text: '定义要求 k ≠ 0。k=0 时 y = b 是常值函数，图象是过 (0, ' + FN(m.b, 2) + ') 且平行于 x 轴（b=0 时重合）的水平直线。' };
      return { tag: m.kind + '｜k' + (m.k > 0 ? '>0（上升）' : '<0（下降）'), text: (reveal ? '性质：' + m.mono + '；|k| 越大直线越陡，b 只决定直线与 y 轴交点的高低。' : '左右拖动 k 滑块观察倾斜方向与陡峭变化，上下拖动 y 轴上的橙色点看平移。') + (m.k < 0 && m.steep > 2.5 ? '当前下降且较陡。' : '') };
    },
    challengeReady: function (s) {
      if (Math.abs(Number(s.k) - 3) < 1e-6) return { ok: true, msg: 'k 已调至 3（b = ' + FN(s.b, 1) + '），直线变陡且仍上升，请作答。' };
      return { ok: false, msg: '请把斜率 k 调到 3（当前 k = ' + FN(s.k, 2) + '），再观察直线如何变化。' };
    }
  };

  function linExprClean(k, b) {
    var ks = '', kk = Math.round(k * 100) / 100, bb = Math.round(b * 100) / 100;
    if (Math.abs(kk) > 1e-9) ks = (kk === 1 ? '' : kk === -1 ? '−' : FN(kk, 2)) + 'x';
    if (Math.abs(bb) > 1e-9) ks += (bb > 0 ? (ks ? ' + ' : '') : (ks ? ' − ' : '−')) + FN(Math.abs(bb), 2);
    return ks || '0';
  }
})();

/* 模块 11—14：二次函数、圆与圆周角/直线位置、位似、频率与概率 */
(function () {
  'use strict';
  window.MV_TYPES = window.MV_TYPES || {};
  var MC = window.MathCore, D = window.MV_DRAW, FN = MC.fnum;

  /* ========== 11 二次函数 ========== */
  MV_TYPES.quad = {
    defaults: {
      a: 1, b: -2, c: -3, compareMode: 'none', a2: 1, b2: 0, c2: 0, trailOn: false, auxLines: true
    },
    params: [
      { key: 'a', label: '二次项系数 a（可含 0 检验定义）', min: -3, max: 3, step: 0.1 },
      { key: 'b', label: '一次项系数 b', min: -6, max: 6, step: 0.1 },
      { key: 'c', label: '常数项 c（与 y 轴交点）', min: -6, max: 6, step: 0.2 },
      { key: 'a2', label: '对比曲线 a₂', min: -3, max: 3, step: 0.1, hideWhen: function (s) { return s.compareMode !== 'custom'; } },
      { key: 'b2', label: '对比曲线 b₂', min: -6, max: 6, step: 0.1, hideWhen: function (s) { return s.compareMode !== 'custom'; } },
      { key: 'c2', label: '对比曲线 c₂', min: -6, max: 6, step: 0.1, hideWhen: function (s) { return s.compareMode !== 'custom'; } }
    ],
    controls: function (s) {
      return '<div class="mv-c-sec-t">对比与留痕</div>' +
        '<div class="mv-c-seg" style="margin-bottom:8px;">' +
        '<button type="button" data-mv-act="cmp" data-val="none" class="' + (s.compareMode === 'none' ? 'mv-on' : '') + '">不对比</button>' +
        '<button type="button" data-mv-act="cmp" data-val="unit" class="' + (s.compareMode === 'unit' ? 'mv-on' : '') + '">对比 y=x²</button>' +
        '<button type="button" data-mv-act="cmp" data-val="custom" class="' + (s.compareMode === 'custom' ? 'mv-on' : '') + '">自定义</button>' +
        '</div>' +
        '<label class="mv-check-line"><input type="checkbox" data-mv-check="trailOn"' + (s.trailOn ? ' checked' : '') + '>轨迹留痕（保留历史图象对比）</label>' +
        '<div class="mv-c-sec-t" style="margin-top:4px;">特殊情况与判别式快捷按钮</div>' +
        '<div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="qk" data-val="pos">a &gt; 0 开口向上</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="qk" data-val="neg">a &lt; 0 开口向下</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="qk" data-val="d0">Δ = 0（顶点在轴）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="qk" data-val="dneg">Δ &lt; 0（无交点）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="qk" data-val="a0">a = 0（退化直线）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="qk" data-val="dpos">Δ &gt; 0（两交点）</button>' +
        '</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'cmp') { s.compareMode = val; if (val === 'custom' && s.a2 === undefined) s.a2 = 1; return true; }
      if (act === 'qk') {
        if (val === 'pos') { s.a = 1; s.b = -1; s.c = -2; }
        if (val === 'neg') { s.a = -1; s.b = 2; s.c = 3; }
        if (val === 'd0') { s.a = 1; s.b = -4; s.c = 4; }
        if (val === 'dneg') { s.a = 1; s.b = 2; s.c = 4; }
        if (val === 'a0') { s.a = 0; s.b = 2; s.c = 1; }
        if (val === 'dpos') { s.a = 1; s.b = -1; s.c = -3; }
        return true;
      }
      return false;
    },
    model: function (s) {
      var m = MC.modelQuad(s);
      m.cmp = null;
      if (s.compareMode === 'unit') m.cmp = { a: 1, b: 0, c: 0, label: '对比 y = x²' };
      else if (s.compareMode === 'custom') {
        var a2 = Number(s.a2), b2 = Number(s.b2), c2 = Number(s.c2);
        m.cmp = { a: a2, b: b2, c: c2, label: 'y = ' + quadExprClean(a2, b2, c2) };
      }
      return m;
    },
    bounds: function () { return [-6.5, -9, 6.5, 9]; },
    fitOpts: function () { return { pad: 80 }; },
    axes: function (scene, L) {
      var A = axes(scene, L, { x: [-6.5, 6.5], y: [-9, 9], step: 1 });
      // 窄网格横轴隔整数标字：保留 1 单位网格线、刻度短线与 A.ticks/A.boxes 同步一致，消除相邻数字挤压
      var ux11 = Math.abs(L.X(1) - L.X(0)), uy11 = Math.abs(L.Y(1) - L.Y(0));
      if (A.ticks) {
        A.ticks = A.ticks.filter(function (tk) {
          if ((tk.axis === 'x' || tk.axis === 'y') && (tk.axis === 'x' ? ux11 < 40 : uy11 < 32) && Math.abs(tk.v % 2) > 0.5) {
            if (tk.el && tk.el.remove) tk.el.remove();
            A.boxes = A.boxes.filter(function (bx) { return bx !== tk.box; });
            return false;
          }
          return true;
        });
      }
      return A;
    },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene;
      var f = function (x) { return m.a * x * x + m.b * x + m.c; };
      var rv = s.mode === 'teacher' || !!s.showAnswer;
      // 对称轴虚线画在曲线之前；标签锚点传「像素坐标 [L.X(m.h), ...]」置于轴顶端内侧空白
      if (m.isQuad && m.h != null) {
        var x1 = L.X(m.h), yTop = L.Y(A.clip ? A.clip[3] : 9), yBot = L.Y(A.clip ? A.clip[1] : -9);
        geoLine(g, [x1, yTop], [x1, yBot], 'bd-aux bd-compare bd-dash');
      }
      if (m.cmp) plot(g, A, function (x) { return m.cmp.a * x * x + m.cmp.b * x + m.cmp.c; }, { color: 'compare', label: m.cmp.label });
      plot(g, A, f, { color: 'observe', focus: true, label: m.isQuad ? ('y = ' + quadExprClean(m.a, m.b, m.c)) : ('y = ' + quadExprClean(0, m.b, m.c) + '（直线）'), trail: s.trailOn ? 8 : false, id: s.trailId || 'mv11', k: 8 });
      // 先画好点标记，再统一用 D.safeLabel 放文字（按真实重叠面积最小避让，杜绝中文长标签粘连）
      m.roots.forEach(function (r) { if (Math.abs(r) < 6.4) mark(g, A, [r, 0], { color: 'subject', label: false }); });
      if (m.isQuad && Math.abs(m.h) < 7 && Math.abs(m.k) < 9.5) mark(g, A, [m.h, m.k], { color: 'compare', label: false });
      if (m.isQuad && m.h != null) {
        var yTopPx = L.Y(A.clip ? A.clip[3] : 9);
        D.safeLabel(g, [L.X(m.h), yTopPx], '对称轴 x = ' + FN(m.h, 2), [[14, 66, 'start'], [-14, 66, 'end'], [14, 104, 'start'], [-14, 104, 'end'], [14, 36, 'start'], [-14, 36, 'end']], { A: A, fill: '#6945D6', size: 22 });
      }
      var rootCands = [[-22, -32, 'end'], [22, -32, 'start'], [-22, 44, 'end'], [22, 44, 'start'], [0, -50, 'middle'], [0, 62, 'middle'], [40, -32, 'start'], [-40, -32, 'end'], [0, -80, 'middle'], [0, 88, 'middle']];
      m.roots.forEach(function (r, ri) {
        if (Math.abs(r) >= 6.4) return;
        D.safeLabel(g, [L.X(r), L.Y(0)], rv ? ('(' + FN(r, 2) + ', 0)') : (m.tangency ? '切点' : (ri === 0 ? 'x₁' : 'x₂')), rootCands, { A: A, fill: '#1E47A8', size: 24 });
      });
      if (m.isQuad && Math.abs(m.h) < 7 && Math.abs(m.k) < 9.5) {
        var vCands = m.a > 0 ? [[0, 46, 'middle'], [30, 40, 'start'], [-30, 40, 'end'], [0, -42, 'middle'], [56, 24, 'start'], [-56, 24, 'end']] : [[0, -36, 'middle'], [30, -36, 'start'], [-30, -36, 'end'], [0, 50, 'middle'], [56, -24, 'start'], [-56, -24, 'end']];
        D.safeLabel(g, [L.X(m.h), L.Y(m.k)], rv ? ('(' + FN(m.h, 2) + ', ' + FN(m.k, 2) + ')') : '顶点', vCands, { A: A, fill: '#6945D6', size: 24 });
      }
      D.safeLabel(g, [L.X(0), L.Y(m.c)], '(0, ' + FN(m.c, 2) + ')', [[54, 44, 'start'], [-54, 44, 'end'], [54, -44, 'start'], [-54, -44, 'end'], [62, 0, 'start'], [-62, 0, 'end'], [0, 80, 'middle'], [0, -80, 'middle']], { A: A, fill: '#C2410C', size: 23 });
    },
    syncHandles: function (ctx, L, m, s, api) {
      // 顶点与对称轴刻意不挂 handle（拖动会同时改 a,b,c 破坏探究语义），驱动点取 y 轴上的 (0, c)
      var cClamp = function (px, py) {
        var y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
        y = Math.round(MC.clamp(y, -6, 6) * 5) / 5;
        return [L.X(0), L.Y(y)];
      };
      D.handle(ctx, 'C', 'observe', { axis: 'y', label: '截距点 (0,c)' }, [L.X(0), L.Y(m.c)], cClamp, function (px, py) {
        var y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
        api.set({ c: Math.round(MC.clamp(y, -6, 6) * 5) / 5 });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 1.1;
      s.a = Math.round(1.8 * Math.sin(s.phase) * 20) / 20;
    },
    stepsApply: function (s, i) {
      s.compareMode = 'none';
      if (i === 0) { s.a = 1; s.b = 0; s.c = 0; s.compareMode = 'unit'; }
      if (i === 1) { s.a = 0.4; s.b = 0; s.c = 0; }
      if (i === 2) { s.a = 1; s.b = -2; s.c = -3; }
      if (i === 3) { s.a = 1; s.b = 0; s.c = -2.25; }
      if (i === 4) { s.a = 0; s.b = 2; s.c = 1; }
    },
    formula: function (m, s) {
      if (!m.isQuad) return '<b>y = ' + FN(m.b, 2) + 'x + ' + FN(m.c, 2) + '</b><br><span style="font-size:19px;color:#B45309;">a = 0：不是二次函数（退化为直线）</span>';
      var Ds = m.disc < -1e-9 ? '−' + FN(-m.disc, 2) : FN(m.disc, 2);
      return '顶点 <b>(' + FN(m.h, 2) + ', ' + FN(m.k, 2) + ')</b><br>对称轴 x = −b/(2a) = ' + FN(m.h, 2) + '<br><span style="font-size:20px;">Δ = b²−4ac = ' + Ds + '</span>';
    },
    readouts: function (m) {
      return [['开口方向', m.open], ['顶点坐标', m.isQuad ? '(' + FN(m.h, 3) + ', ' + FN(m.k, 3) + ')' : '—（非二次函数）', true], ['对称轴', m.isQuad ? 'x = ' + FN(m.h, 3) : '—'], ['判别式 Δ', m.isQuad ? FN(m.disc, 3) : '—', true], ['与 x 轴公共点', m.rootInfo], ['最值', m.extrema]];
    },
    stateInfo: function (m, s, reveal) {
      if (!m.isQuad) return { tag: '特殊情况：a = 0，不是二次函数！', warn: true, text: '二次函数定义要求 a ≠ 0。当前 a=0 图象退化为' + (m.b === 0 ? '水平直线 y = ' + FN(m.c, 2) : '直线 y = ' + FN(m.b, 2) + 'x + ' + FN(m.c, 2)) + '，无顶点、无对称轴，Δ 与最值均显示“—”。' };
      var dTxt = m.disc > 1e-9 ? 'Δ > 0：图象与 x 轴有两个交点。' : Math.abs(m.disc) <= 1e-9 ? 'Δ = 0：顶点恰好落在 x 轴上，图象与 x 轴相切只有一个公共点。' : 'Δ < 0：图象与 x 轴没有公共点（一元二次方程无实数根）。';
      return { tag: m.open + (m.tangency ? '｜Δ=0 相切' : ''), warn: m.disc < -1e-9 && s.compareMode === 'none' ? false : false, text: (reveal ? dTxt : '观察曲线与 x 轴交点个数，结合右侧 Δ 读数寻找规律。') + ' 对称轴 x = ' + FN(m.h, 2) + '。' };
    },
    challengeReady: function (s) {
      var m = MC.modelQuad(s);
      if (m.isQuad && m.disc < -1e-6) return { ok: true, msg: '当前 a ≠ 0 且 Δ = ' + FN(m.disc, 2) + ' < 0，抛物线与 x 轴无交点，请作答。' };
      return { ok: false, msg: !m.isQuad ? '当前 a = 0 不是二次函数！请把 a 调为非零，再让判别式 Δ < 0（如 a=1, b=2, c=4）。' : '当前 Δ = ' + FN(m.disc, 2) + '，尚未小于 0。可把 c 调大（抛物线整体上移）或点快捷按钮“Δ < 0”。' };
    }
  };

  /* ========== 12 圆：圆周角与圆心角 / 直线与圆 ========== */
  var LC_SCALE = 96; // 固定像素/模型单位：确保模型 d=r 时像素 |dPx-Rpx|=0，且圆不动、直线随 d 平移
  function normDeg(d) { return MC.mod(d, 360); }
  MV_TYPES.circle = {
    defaults: {
      cirScene: 'angle', aDeg: 205, bDeg: 335, cDeg: 100, showD: false, dDeg: 20, showExtDiam: false,
      r: 2.5, d: 1.6, lAngle: 35, ox: 0, oy: 0, auxLines: true
    },
    params: [
      { key: 'aDeg', label: '点 A 圆周位置角（度）', min: 0, max: 359, step: 1, hideWhen: function (s) { return s.cirScene !== 'angle'; } },
      { key: 'bDeg', label: '点 B 圆周位置角（度）', min: 0, max: 359, step: 1, hideWhen: function (s) { return s.cirScene !== 'angle'; } },
      { key: 'cDeg', label: '顶点 C 圆周位置角（度）', min: 0, max: 359, step: 1, hideWhen: function (s) { return s.cirScene !== 'angle'; } },
      { key: 'r', label: '圆的半径 r', min: 1, max: 3.5, step: 0.05, hideWhen: function (s) { return s.cirScene !== 'line'; } },
      { key: 'd', label: '圆心到直线距离 d', min: 0, max: 4.8, step: 0.01, hideWhen: function (s) { return s.cirScene !== 'line'; } },
      { key: 'lAngle', label: '垂线方向角（直线倾角基准）', min: 0, max: 180, step: 1, hideWhen: function (s) { return s.cirScene !== 'line'; } }
    ],
    controls: function (s) {
      var tabs = '<div class="mv-c-sec-t">子场景</div><div class="mv-c-seg" style="margin-bottom:10px;">' +
        '<button type="button" data-mv-act="cs" data-val="angle" class="' + (s.cirScene === 'angle' ? 'mv-on' : '') + '">圆周角与圆心角</button>' +
        '<button type="button" data-mv-act="cs" data-val="line" class="' + (s.cirScene === 'line' ? 'mv-on' : '') + '">直线与圆</button></div>';
      if (s.cirScene === 'angle') {
        return tabs + '<div style="font-size:14px;color:#5B6B82;line-height:1.55;margin-bottom:8px;">拖动圆上橙色光点 <b>A、B、C</b> 改变弧与角的位置（手柄约束在圆上）。</div>' +
          '<label class="mv-check-line"><input type="checkbox" data-mv-check="showD"' + (s.showD ? ' checked' : '') + '>加第 4 点 D（探究同弧相等与互补）</label>' +
          (s.showD ? '<div style="font-size:14px;color:#5B6B82;margin:2px 0 6px;">紫色点 <b>D</b> 也可沿圆拖动：D 与 C 在弦 AB 同侧时 ∠ADB=∠ACB，异侧时互补（和 180°）。</div>' : '') +
          '<div class="mv-c-sec-t">快捷情形</div><div class="mv-btn-grid">' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="cpre" data-val="dia">AB 为直径（90°）</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="cpre" data-val="cenIn">圆心在角内</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="cpre" data-val="cenOut">圆心在角外</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="cpre" data-val="sameSide">D 与 C 同侧</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="cpre" data-val="oppSide">D 与 C 异侧</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="cpre" data-val="reset">恢复默认位置</button>' +
          '</div>';
      }
      return tabs + '<div style="font-size:14px;color:#5B6B82;line-height:1.55;margin-bottom:8px;">拖动直线上的垂足圆环（改 d）、旋转直线手柄改倾角，或直接拖圆心 O。</div>' +
        '<div class="mv-c-sec-t">快捷位置关系</div><div class="mv-btn-grid">' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lpre" data-val="inter">相交（d &lt; r）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lpre" data-val="tan">恰好相切（d = r）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lpre" data-val="out">相离（d &gt; r）</button>' +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="lpre" data-val="d0">直线过圆心 d=0</button>' +
        '</div>' +
        '<div style="font-size:13px;color:#5B6B82;line-height:1.5;margin-top:4px;">操作提示：拖动圆环靠近相切位置时会自动磁吸到精确 d = r（像素级 0 误差判定相切）。</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'cs') { s.cirScene = val; return true; }
      if (act === 'lpre') {
        s.ox = 0; s.oy = 0;
        if (val === 'inter') s.d = Math.max(0, +(s.r * 0.55).toFixed(2));
        if (val === 'tan') s.d = s.r;
        if (val === 'out') s.d = +(Math.min(4.8, s.r + 1.1)).toFixed(2);
        if (val === 'd0') s.d = 0;
        return true;
      }
      if (act === 'cpre') {
        s.showD = false;
        if (val === 'dia') { s.aDeg = 200; s.bDeg = 20; s.cDeg = 95; }
        if (val === 'cenIn') { s.aDeg = 210; s.bDeg = 330; s.cDeg = 90; }
        if (val === 'cenOut') { s.aDeg = 180; s.bDeg = 290; s.cDeg = 150; }
        if (val === 'sameSide') { s.aDeg = 205; s.bDeg = 335; s.cDeg = 100; s.showD = true; s.dDeg = 40; }
        if (val === 'oppSide') { s.aDeg = 205; s.bDeg = 335; s.cDeg = 100; s.showD = true; s.dDeg = 270; }
        if (val === 'reset') { s.aDeg = 205; s.bDeg = 335; s.cDeg = 100; }
        return true;
      }
      return false;
    },
    model: function (s) {
      var m = MC.modelCircleM(s);
      if (s.cirScene === 'angle') {
        var c = m.circle;
        c.aDeg = Number(s.aDeg), c.bDeg = Number(s.bDeg), c.cDeg = Number(s.cDeg);
        c.inscribedReal = c.realInscribed;
        (function () {
          var pr = function (d) { return [Math.cos(d * Math.PI / 180), -Math.sin(d * Math.PI / 180)]; };
          var Ap0 = pr(s.aDeg), Bp0 = pr(s.bDeg), Cp0 = pr(s.cDeg), O0 = [0, 0];
          var u0 = MC.sub(Ap0, Cp0), v0 = MC.sub(Bp0, Cp0), w0 = [0, 0], lu0 = Math.hypot(u0[0], u0[1]) || 1, lv0 = Math.hypot(v0[0], v0[1]) || 1;
          u0 = [u0[0] / lu0, u0[1] / lu0]; v0 = [v0[0] / lv0, v0[1] / lv0]; w0 = [Cp0[0] * -1, Cp0[1] * -1];
          var cu0 = u0[0] * w0[1] - u0[1] * w0[0], cv0 = w0[0] * v0[1] - w0[1] * v0[0], cuv0 = u0[0] * v0[1] - u0[1] * v0[0];
          c.position = (Math.abs(cu0) < 0.01 || Math.abs(cv0) < 0.01) ? '边上' : (cu0 * cuv0 > 0 && cv0 * cuv0 > 0) ? '内部' : '外部';
        })();
        c.chordLenR = 2 * Math.sin((Math.min(c.arc, 360 - c.arc) * Math.PI / 180) / 2); // 弦长与半径比
        if (s.showD) {
          var Dpt = [Math.cos(s.dDeg * Math.PI / 180), Math.sin(s.dDeg * Math.PI / 180)], Ap = [Math.cos(s.aDeg * Math.PI / 180), Math.sin(s.aDeg * Math.PI / 180)], Bp = [Math.cos(s.bDeg * Math.PI / 180), Math.sin(s.bDeg * Math.PI / 180)];
          var oAng = MC.angleAt(Dpt, Ap, Bp);
          // 判断 C 与 D 是否在弦 AB 同侧：到弦 AB 的有向叉积符号
          var crossSide = function (P) { return (Bp[0] - Ap[0]) * (P[1] - Ap[1]) - (Bp[1] - Ap[1]) * (P[0] - Ap[0]); };
          var Cpt = [Math.cos(s.cDeg * Math.PI / 180), Math.sin(s.cDeg * Math.PI / 180)];
          var same = crossSide(Cpt) * crossSide(Dpt) >= 0;
          c.dSameSide = same;
          c.otherInscribed = oAng;
          c.suppSum = c.inscribedReal + oAng;
          c.relationText = same ? '同弧所对圆周角相等' : '圆内接四边形对角互补';
        }
        m.arcDeg = c.arc; m.centralDeg = c.central; m.inscribedDeg = c.inscribedReal;
      }
      return m;
    },
    bounds: function (m, s) {
      if (s.cirScene === 'angle') return [-3.6, -3.6, 3.6, 3.6];
      return [-6.2, -4.8, 6.2, 4.8];
    },
    fitOpts: function () { return { pad: 78 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, area = L.area;
      var S = geoSpace([area.x + 24, area.y + 52, area.x + area.w - 24, area.y + area.h - 28]);
      if (s.cirScene === 'angle') {
        // 圆周角场景圆半径取舞台固定视觉比例（不再误用 1 单位像素），A/B/C/D 把手经 _circleAt.R 严格在同一圆上
        var Opx = [L.X(0), L.Y(0)], Rpx = Math.min(area.w, area.h) * 0.32;
        var out = circleAngles(g, Opx[0], Opx[1], { radius: Rpx, points: { A: s.aDeg, B: s.bDeg, C: s.cDeg }, show: 'inscribed', highlight: s.auxLines ? 'arc' : 'inscribed', labels: false, degrees: false, aux: !!s.showExtDiam && !s.showD });
        var Ap = out.at.A, Bp = out.at.B, Cp = out.at.C;
        geoLine(g, Ap, Bp, 'bd-main bd-subject nm-focus');
        ctx._circleAt = { O: Opx, A: Ap, B: Bp, C: Cp, R: Rpx };
        if (s.showD) {
          var Dpx = geoAt(Opx, Rpx, s.dDeg);
          ctx._circleAt.D = Dpx;
          geoLine(g, Dpx, Ap, 'bd-main bd-compare');
          geoLine(g, Dpx, Bp, 'bd-main bd-compare');
        }
        // 先预留弧环、再优先放点名（字母最贴近各点），最后只放一次角度数字（不重复画弧）
        var a0 = s.aDeg, aB0 = s.bDeg, aC0 = s.cDeg, sw0 = geoMod(aB0 - a0), startArc = a0, arcW = sw0;
        if (geoMod(aC0 - a0) < sw0) { startArc = aB0; arcW = geoMod(a0 - aB0); }
        if (arcW < 1e-9) arcW = 360;
        geoRing(S, Opx, 40, startArc, arcW);
        var dC0 = geoDir(Cp, Ap), iw0 = geoMod(geoDir(Cp, Bp) - dC0), irC = Math.max(20, Math.min(52, 0.35 * Math.min(geoLen(Cp, Ap), geoLen(Cp, Bp)))), swC = iw0;
        if (iw0 > 180) { dC0 = geoDir(Cp, Bp); swC = 360 - iw0; }
        geoRing(S, Cp, irC, dC0, swC);
        geoReserve(S, Opx, 12);
        geoName(g, S, Ap, 'A', s.aDeg, 10);
        geoName(g, S, Bp, 'B', s.bDeg, 10);
        geoName(g, S, Cp, 'C', s.cDeg, 10);
        geoName(g, S, Opx, 'O', (startArc + arcW / 2) + 180, 14);
        if (s.showExtDiam && !s.showD && out.at.D) { geoReserve(S, out.at.D, 12); geoName(g, S, out.at.D, 'D', s.cDeg + 180, 10); }
        if (s.showD) {
          geoReserve(S, Dpx, 12);
          geoDot(g, Dpx, 'bd-dot-compare', 9);
          geoName(g, S, Dpx, 'D', s.dDeg, 10);
          D.angle(g, S, Dpx, Ap, Bp, 40, FN(m.circle.otherInscribed, 1) + '°', 'bd-main bd-compare');
        }
        geoAngleName(g, S, Cp, irC, dC0, swC, FN(out.inscribed, 1) + '°');
        geoAngleName(g, S, Opx, 40, startArc, arcW, FN(out.central, 1) + '°');
        // 顶部纯测量读数横条（简洁不超长）
        var txt = ('所对弧 ' + FN(out.arc, 1) + '°｜圆心角 ' + FN(out.central, 1) + '°｜圆周角 ∠ACB = ' + FN(m.inscribedDeg, 1) + '°') + (s.showD ? ('｜∠ADB = ' + FN(m.circle.otherInscribed, 1) + '°') : '');
        svgEl(g, 'text', { x: area.x + area.w / 2, y: area.y + 34, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:700 24px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:8px;' }, '', txt);
        return;
      }
      // line 场景：固定圆心偏移（模型坐标 ox, oy 转像素），圆半径固定像素 Rpx = r*LC_SCALE
      LC_SCALE = Math.max(28, Math.min(area.w * 0.4 / 3.5, (area.h / 2 - 86) / 4.8, 74));
      var Opx2 = [area.x + area.w / 2 + (s.ox || 0) * LC_SCALE, area.y + area.h / 2 - (s.oy || 0) * LC_SCALE];
      var Rpx2 = m.r * LC_SCALE, dPx = m.d * LC_SCALE, ang = Number(s.lAngle);
      var out2 = lineCircle(g, Opx2[0], Opx2[1], { radius: Rpx2, d: dPx, angle: ang, highlight: 'd', labels: false, target: 'line' });
      ctx._lineCircle = { O: Opx2, out: out2, R: Rpx2, dPx: dPx, ang: ang };
      // 统一用外层 S 避让放置点/线标签与 d、r 标记，互不重叠
      var lDirPx = [Math.cos((ang + 90) * Math.PI / 180), -Math.sin((ang + 90) * Math.PI / 180)];
      var lEnds = D.lineRectEnds(out2.foot, lDirPx, [area.x + 50, area.y + 62, area.x + area.w - 50, area.y + area.h - 50]);
      geoLine(g, lEnds[0], lEnds[1], 'bd-main bd-subject');
      var lTop = lEnds[0][1] < lEnds[1][1] ? lEnds[0] : lEnds[1];
      geoSeg(S, lEnds[0], lEnds[1]); geoSeg(S, Opx2, out2.foot);
      var Rp2 = geoAt(Opx2, Rpx2, ang - 145);
      geoLine(g, Opx2, Rp2, 'bd-main bd-observe'); geoSeg(S, Opx2, Rp2);
      geoReserve(S, Opx2, 16);
      D.safeLabel(g, Opx2, 'O', [[-32, -26, 'end'], [32, -26, 'start'], [-32, 32, 'end'], [32, 32, 'start'], [0, -42, 'middle'], [0, 42, 'middle']], { S: S, fill: '#172B4C', size: 26 });
      D.safeLabel(g, lTop, 'l', [[16, 20, 'start'], [-16, 20, 'end'], [22, 36, 'start'], [-22, 36, 'end']], { S: S, fill: '#6945D6', size: 26 });
      var segOut = function (a, b, txt, awayPt) { var mid = geoMix(a, b, 0.5), deg = geoDir(awayPt, mid), cands = []; [-18, 0, 18].forEach(function (da) { [44, 64, 84].forEach(function (rr) { var p = geoAt(mid, rr, deg + da); cands.push([p[0] - mid[0], p[1] - mid[1], 'middle']); }); }); D.safeLabel(g, mid, txt, cands, { S: S, segs: [[a, b]], fill: '#1F2D3D', size: 23 }); };
      if (dPx > 36) segOut(Opx2, out2.foot, 'd = ' + FN(m.d, 2), Rp2);
      segOut(Opx2, Rp2, 'r = ' + FN(m.r, 2), out2.foot);
      if (out2.count === 1) {
        geoLine(g, Opx2, out2.points[0], 'bd-main bd-observe nm-focus');
        geoReserve(S, out2.points[0], 12);
        geoName(g, S, out2.points[0], 'T', geoDir(Opx2, out2.points[0]), 12);
      } else if (out2.count === 2) {
        out2.points.forEach(function (pt) { geoReserve(S, pt, 12); });
        geoName(g, S, out2.points[0], 'B', ang + 110, 12);
        geoName(g, S, out2.points[1], 'A', ang - 70, 12);
      }
      // 顶部实时读数条（不泄露右栏已遮挡的弦长推导值）
      var rvL = s.mode === 'teacher' || !!s.showAnswer;
      var topL = rvL ? ('r = ' + FN(m.r, 2) + '，d = ' + FN(m.d, 2) + ' ｜ ' + m.rel + '（公共点 ' + m.count + ' 个）') : ('r = ' + FN(m.r, 2) + '，d = ' + FN(m.d, 2) + ' ｜ 拖动垂足改变 d，观察直线与圆的公共点个数');
      svgEl(g, 'text', { x: L.area.x + L.area.w / 2, y: L.area.y + 34, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:700 25px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:8px;' }, '', topL);
    },
    syncHandles: function (ctx, L, m, s, api) {
      if (s.cirScene === 'angle') {
        var at = ctx._circleAt || { O: [L.X(0), L.Y(0)], R: L.X(1) - L.X(0), A: [L.X(1), L.Y(0)], B: [L.X(1), L.Y(0)], C: [L.X(0), L.Y(1)] };
        var mkOnCircle = function (color, pos, field) {
          var cc = onCircle(at.O, at.R);
          D.handle(ctx, field, color, { ring: true }, pos, function (px, py) { return cc(px, py); }, function (px, py) {
            var dx = px - at.O[0], dy = at.O[1] - py; // 数学角（逆时针正，与 geoAt 互逆）
            var deg = Math.round(normDeg(Math.atan2(dy, dx) * 180 / Math.PI));
            var patch = {}; patch[field] = deg; api.set(patch);
          });
        };
        mkOnCircle('subject', at.A, 'aDeg');
        mkOnCircle('subject', at.B, 'bDeg');
        mkOnCircle('observe', at.C, 'cDeg');
        if (s.showD && at.D) mkOnCircle('compare', at.D, 'dDeg');
        else D.handle(ctx, 'dDeg', 'compare', { hide: true });
        // 隐藏直线场景手柄
        ['Hfoot', 'Hang', 'HO'].forEach(function (k) { D.handle(ctx, k, 'observe', { hide: true }); });
      } else {
        ['aDeg', 'bDeg', 'cDeg', 'dDeg'].forEach(function (k) { D.handle(ctx, k, 'observe', { hide: true }); });
        var lc = ctx._lineCircle;
        if (!lc) return;
        var O = lc.O, uN = [Math.cos(lc.ang * Math.PI / 180), -Math.sin(lc.ang * Math.PI / 180)], r = m.r;
        // 垂足手柄：约束在 O 沿法线方向的射线上（0..5 单位），磁吸相切
        var footCon = function (px, py) {
          var t = (px - O[0]) * uN[0] + (py - O[1]) * uN[1];
          t = MC.clamp(t, 0, 4.8 * LC_SCALE);
          var fx = O[0] + t * uN[0], fy = O[1] + t * uN[1];
          fx = MC.clamp(fx, L.area.x + 30, L.area.x + L.area.w - 30);
          fy = MC.clamp(fy, L.area.y + 55, L.area.y + L.area.h - 45);
          // 若被方框夹紧，重新投影回射线保持共线
          var t2 = (fx - O[0]) * uN[0] + (fy - O[1]) * uN[1];
          return [O[0] + t2 * uN[0], O[1] + t2 * uN[1]];
        };
        D.handle(ctx, 'Hfoot', 'observe', { ring: true }, lc.out.foot, footCon, function (px, py) {
          var t = (px - O[0]) * uN[0] + (py - O[1]) * uN[1];
          var d = MC.clamp(t / LC_SCALE, 0, 4.8);
          if (Math.abs(d - r) * LC_SCALE < 3) { d = r; }
          api.set({ d: Math.round(d * 1000) / 1000 });
        });
        // 圆心 O 手柄：拖动 O 后重新计算 O 到当前直线的垂直距离 d（保持直线不动，几何自洽）
        var uLine = [-uN[1], uN[0]];
        D.handle(ctx, 'HO', 'subject', { axis: 'xy' }, O, function (px, py) {
          return [MC.clamp(px, L.area.x + 40, L.area.x + L.area.w - 40), MC.clamp(py, L.area.y + 40, L.area.y + L.area.h - 40)];
        }, function (px, py) {
          var dx = px - lc.out.foot[0], dy = py - lc.out.foot[1];
          var signed = dx * uN[0] + dy * uN[1]; // 沿原法向的有符号位移
          var newD = Math.abs(signed) / LC_SCALE, newAng = signed < 0 ? normDeg(lc.ang + 180) : lc.ang;
          // O 相对屏幕左下模型原点 (0,0) 的坐标
          var cxA = L.area.x + L.area.w / 2, cyA = L.area.y + L.area.h / 2; var ox = (px - cxA) / LC_SCALE, oy = (cyA - py) / LC_SCALE;
          if (newD > 4.8) {
            // 限制 d ≤ 4.8：把 O 投影回最大 d 处
            var maxDpx = 4.8 * LC_SCALE, sgn = signed < 0 ? -1 : 1;
            var limO = [lc.out.foot[0] + uN[0] * maxDpx * sgn, lc.out.foot[1] + uN[1] * maxDpx * sgn];
            px = limO[0]; py = limO[1]; newD = 4.8;
            ox = (px - cxA) / LC_SCALE; oy = (cyA - py) / LC_SCALE;
          }
          api.set({ d: Math.round(newD * 1000) / 1000, lAngle: Math.round(newAng), ox: ox, oy: oy });
        });
        // 旋转直线手柄（在直线远端）：改 lAngle 而不改 d
        var dirU = [uN[1], -uN[0]]; // geoAt(ang+90) 屏幕方向：(-sin? ) 用 geoAt 直接算最稳
        var lDirPxH = [uN[1], -uN[0]]; // uN 是屏幕法向 (cos ang, -sin ang)，直线方向垂直于法向
        lDirPxH = [-uN[1], uN[0]];
        var segH = D.lineRectEnds(lc.out.foot, lDirPxH, [L.area.x + 50, L.area.y + 62, L.area.x + L.area.w - 50, L.area.y + L.area.h - 50]);
        var endPx = segH[0][0] > segH[1][0] ? segH[0] : segH[1], rH = Math.hypot(endPx[0] - lc.out.foot[0], endPx[1] - lc.out.foot[1]) || 120;
        D.handle(ctx, 'Hang', 'compare', { ring: true }, endPx, function (px, py) {
          var vx = px - lc.out.foot[0], vy = py - lc.out.foot[1], Ln = Math.hypot(vx, vy) || 1;
          return [lc.out.foot[0] + rH * vx / Ln, lc.out.foot[1] + rH * vy / Ln];
        }, function (px, py) {
          var foot = lc.out.foot;
          // 直线方向向量 (px-foot)：法线方向角 = geoDir(F, end)+90 等价旋转：直接由直线方向反求 geoAt 法线角
          var dx = px - foot[0], dy = foot[1] - py; // 数学坐标差
          var lineAngMath = Math.atan2(dy, dx) * 180 / Math.PI;
          // 法线 = lineAngMath - 90（使 geoAt(ang) 指向 foot 所在法线一侧）
          var curFootRel = [foot[0] - O[0], foot[1] - O[1]];
          var na = lineAngMath - 90, cand1 = normDeg(na), cand2 = normDeg(na + 180);
          // 保持 O 到 foot 指向不变（选与原 uN 点积为正者）
          var dot1 = Math.cos(cand1 * Math.PI / 180) * uN[0] - Math.sin(cand1 * Math.PI / 180) * uN[1];
          api.set({ lAngle: Math.round((dot1 >= 0 ? cand1 : cand2)) });
        });
      }
    },
    tick: function (s, dt) {
      if (s.cirScene === 'angle') {
        s.cDeg = Math.round(normDeg(s.cDeg + dt * 38));
      } else {
        s.d = Math.round((Math.max(0.2, s.r * 0.85 + s.r * 0.85 * Math.sin((s.phase = (s.phase || 0) + dt * 1.4)))) * 100) / 100;
      }
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.cirScene = 'angle'; s.aDeg = 205; s.bDeg = 335; s.cDeg = 100; s.showD = false; }
      if (i === 1) { s.cirScene = 'angle'; s.cDeg = 55; s.showD = false; }
      if (i === 2) { s.cirScene = 'angle'; s.aDeg = 200; s.bDeg = 20; s.cDeg = 95; s.showD = false; }
      if (i === 3) { s.cirScene = 'angle'; s.aDeg = 205; s.bDeg = 335; s.cDeg = 100; s.showD = true; s.dDeg = 270; }
      if (i === 4) { s.cirScene = 'line'; s.ox = 0; s.oy = 0; s.d = s.r; s.lAngle = 35; }
    },
    formula: function (m, s, cfg, reveal) {
      if (s.cirScene === 'angle') {
        return '弧度数 ' + FN(m.arcDeg, 1) + '° ｜ 圆心角 ' + FN(m.centralDeg, 1) + '°<br>圆周角 ∠ACB = <b>' + FN(m.inscribedDeg, 2) + '°</b><br><span style="font-size:20px;">比值 ∠圆周 : ∠圆心 = ' + FN(m.inscribedDeg / (m.centralDeg || 1), 3) + ' : 1</span>';
      }
      return 'd = <b>' + FN(m.d, 3) + '</b>，r = <b>' + FN(m.r, 3) + '</b><br>比较 d 与 r：' + (m.d < m.r ? 'd &lt; r' : m.d === m.r ? 'd = r' : 'd &gt; r') + '<br><span style="font-size:20px;">公共点个数 = ' + m.count + '</span>';
    },
    readouts: function (m, s, reveal) {
      if (s.cirScene === 'angle') {
        var c = m.circle, r = [['同弧弧度数', FN(m.arcDeg, 1) + '°'], ['圆心角度数', FN(m.centralDeg, 1) + '°'], ['圆周角 ∠ACB（实测）', FN(m.inscribedDeg, 2) + '°', true], ['圆心相对角的位置', c.position || '随 C 自动判定']];
        if (s.showD) r.push(['∠ADB', FN(c.otherInscribed, 2) + '°'], [c.dSameSide ? '两角关系（同侧）' : '两角和（异侧）', c.dSameSide ? '相等（差 ' + FN(c.otherInscribed - m.inscribedDeg, 3) + '°）' : FN(c.suppSum, 2) + '°', true]);
        return r;
      }
      return [['半径 r', FN(m.r, 3)], ['距离 d', FN(m.d, 3), true], ['d − r', FN(m.diff, 3)], ['位置关系', m.rel, true], ['公共点个数', String(m.count)], ['弦长（相交时）', m.count === 2 ? FN(m.chordLen, 3) : '—']];
    },
    stateInfo: function (m, s, reveal) {
      if (s.cirScene === 'angle') {
        if (Math.abs(m.centralDeg - 180) < 1) return { tag: '直径所对圆周角 = 90°', text: 'AB 为直径（弧 = 180°，圆心角 = 平角 180°），此时圆周角 ∠ACB = 90°，C 构成直角三角形顶点。' };
        return { tag: '同弧：圆心角 = 2 × 圆周角', text: (reveal ? '定理：同弧所对的圆周角等于这条弧所对圆心角的一半。' : '让 C 在不含弧 AB 的圆弧上移动，观察圆周角大小是否改变！') + (s.showD ? (m.circle.dSameSide ? ' 当前 C、D 在弦 AB 同侧（同弧），∠ACB 与 ∠ADB 相等。' : ' 当前 C、D 分处弦 AB 两侧（异弧），两角之和为 ' + FN(m.circle.suppSum, 1) + '°（互补）。') : '') };
      }
      if (m.rel === '相切') return { tag: '相切：d = r（恰有 1 个公共点）', text: '切点处半径 OT 垂直于直线 l（图中直角符号与橙色 OT 连线），切线长与弦的极限情形可从数值看出。' };
      if (m.rel === '相交') return { tag: '相交：d < r（有 2 个交点）', text: '直线穿过圆内部，垂直距离 d 小于半径 r，弦长 = 2√(r² − d²) = ' + FN(m.chordLen, 3) + '。' };
      return { tag: '相离：d > r（没有公共点）', text: '圆心到直线距离 d 大于半径 r，圆上所有点都在直线同一侧，直线与圆无交点。' };
    },
    challengeReady: function (s) {
      if (s.cirScene === 'line' && s.d > 0 && Math.abs(s.d - s.r) < 0.05) {
        // 严格像素判定提示：若差值在 0.001 以上给出精确吸附提示
        return { ok: true, msg: '当前 d = ' + FN(s.d, 3) + '，r = ' + FN(s.r, 3) + (Math.abs(s.d - s.r) < 1e-9 ? '（严格相等）' : '（近似相切）') + '，请作答。' };
      }
      return { ok: false, msg: s.cirScene !== 'line' ? '请先切到“直线与圆”子场景。' : '当前 d = ' + FN(s.d, 3) + ' 与 r = ' + FN(s.r, 3) + ' 相差 ' + FN(Math.abs(s.d - s.r), 3) + '，还需调到 d ≈ r（差值小于 0.05），可点“恰好相切（d = r）”按钮精确设置。' };
    }
  };

  /* ========== 13 位似 ========== */
  MV_TYPES.homo = {
    defaults: { O: [-2.6, -1.8], tri: [[0.2, -0.4], [2.8, 0.2], [1.3, 2.4]], k: 2, auxLines: true },
    params: [
      { key: 'k', label: '位似比 k（负值反向，0 为退化点）', min: -3, max: 3, step: 0.1 }
    ],
    controls: function (s) {
      var kBtns = [[2, 'k = 2（放大）'], [0.5, 'k = 0.5（缩小）'], [-2, 'k = −2（反向）'], [-1, 'k = −1（中心对称）'], [0, 'k = 0（缩成一点）']];
      return '<div class="mv-c-sec-t">位似中心与 k 快捷设置</div>' +
        '<div class="mv-btn-grid">' +
        kBtns.map(function (it) { return '<button type="button" class="mv-c-btn mv-c-sm' + (Math.abs(s.k - it[0]) < 1e-9 ? ' mv-on' : '') + '" data-mv-act="kSet" data-val="' + it[0] + '">' + it[1] + '</button>'; }).join('') +
        '<button type="button" class="mv-c-btn mv-c-sm" data-mv-act="oOrigin">O 移到原点</button>' +
        '</div>' +
        '<div style="font-size:14px;color:#5B6B82;line-height:1.55;">蓝色三角形顶点 A、B、C 与位似中心 O 均可拖动；对应点连线 P′ = O + k(P − O) 始终共线过 O。右下条形图对比边长、周长、面积倍数。</div>';
    },
    onAction: function (s, act, val) {
      if (act === 'kSet') { s.k = Number(val); return true; }
      if (act === 'oOrigin') { s.O = [0, 0]; return true; }
      return false;
    },
    model: function (s) {
      var m = MC.modelHomo(s);
      // 面积比严格为 k²（退化时 imgArea 也为 0，不产生除零 NaN）
      m.areaRatio = Math.abs(m.k) < 1e-9 ? null : m.k * m.k;
      m.perimRatio = Math.abs(m.k) < 1e-9 ? null : Math.abs(m.k);
      return m;
    },
    bounds: function (m, s) {
      var pts = m.pts.concat(m.img, [m.O]), xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      var w = Math.max(9, x1 - x0 + 3.6), h = Math.max(7, y1 - y0 + 4.2), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + 0.3;
      return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
    },
    fitOpts: function () { return { pad: 84 }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, S = geoSpace([L.area.x, L.area.y, L.area.x + L.area.w, L.area.y + L.area.h]), area = L.area;
      var toPx = function (p) { return [L.X(p[0]), L.Y(p[1])]; };
      var Op = toPx(m.O), P = m.pts.map(toPx), Q = m.img.map(toPx);
      // 1. 对应点连线延长线（过 O 的共线虚线）
      for (var i = 0; i < 3; i++) {
        var d1 = geoDir(Op, P[i]), d2 = geoDir(Op, Q[i]);
        var far = Math.hypot(P[i][0] - Op[0], P[i][1] - Op[1]) > Math.hypot(Q[i][0] - Op[0], Q[i][1] - Op[1]) ? P[i] : Q[i];
        var rayEnd = geoAt(Op, Math.hypot(far[0] - Op[0], far[1] - Op[1]) + 90, geoDir(Op, far));
        var backEnd = geoAt(Op, 60, (geoDir(Op, far) + 180) % 360);
        geoLine(g, backEnd, rayEnd, 'bd-aux bd-guide bd-dash');
      }
      // 2. 像三角形（k=0 时三个顶点缩到 O，画实心强调圆点而不画面积假的三角形）
      if (!m.degenerate) {
        D.poly(g, Q, 'var(--observe-fill)', 'bd-main bd-observe nm-focus', 0.42);
        // 对应边平行/共线记号与内角相等弧
        var gcQ = geoCenter(Q);
        for (var j = 0; j < 3; j++) {
          var e1 = [P[(j + 1) % 3][0] - P[j][0], P[(j + 1) % 3][1] - P[j][1]], e2 = [Q[(j + 1) % 3][0] - Q[j][0], Q[(j + 1) % 3][1] - Q[j][1]];
          // 同向小箭头标在对应边中点上方
          var m1 = geoMix(P[j], P[(j + 1) % 3], 0.5), m2 = geoMix(Q[j], Q[(j + 1) % 3], 0.5);
          var un = Math.hypot(e1[0], e1[1]) || 1, tEnd1 = [m1[0] + e1[0] / un * 14, m1[1] + e1[1] / un * 14], tEnd2 = [m2[0] + e1[0] / un * 14, m2[1] + e1[1] / un * 14];
          svgEl(g, 'line', { x1: m1[0], y1: m1[1], x2: tEnd1[0], y2: tEnd1[1], style: 'stroke:#1E47A8;stroke-width:3;' });
          svgEl(g, 'line', { x1: m2[0], y1: m2[1], x2: tEnd2[0], y2: tEnd2[1], style: 'stroke:#D95D14;stroke-width:3;' });
          D.angle(g, null, Q[j], Q[(j + 1) % 3], Q[(j + 2) % 3], 28, null, 'bd-main bd-observe');
        }
      }
      // 3. 原三角形（O 字母先紧贴位似中心落位，再摆 A/B/C 与像点字母，绝不漂移认错中心）
      D.poly(g, P, 'var(--subject-fill)', 'bd-main bd-subject', 0.5);
      geoReserve(S, Op, 14);
      geoName(g, S, Op, 'O', 225, 14);
      var cenP = geoCenter(P);
      for (var e0 = 0; e0 < 3; e0++) { geoSeg(S, P[e0], P[(e0 + 1) % 3]); if (!m.degenerate) geoSeg(S, Q[e0], Q[(e0 + 1) % 3]); }
      P.forEach(function (p, i) { geoReserve(S, p, 16); geoName(g, S, p, ['A', 'B', 'C'][i], geoDir(cenP, p), 20); });
      if (!m.degenerate) { var cenQ = geoCenter(Q); Q.forEach(function (p, i) { geoReserve(S, p, 16); geoName(g, S, p, ['A′', 'B′', 'C′'][i], geoDir(cenQ, p), 20); }); }
      // 4. 底部比例条形图（图例右对齐内缩 20px，左侧比值精简，左右永不裁断也不重叠）
      if (!s._thumb) {
      var bx = area.x + 34, bwMax = Math.max(120, area.w * 0.38), by = area.y + area.h - 32;
      svgEl(g, 'rect', { x: area.x + 14, y: by - 56, width: area.w - 28, height: 82, rx: 14, style: 'fill:#F6F9FF; fill-opacity:0.94; stroke:#D9E5F7;' });
      var rvH = s.mode === 'teacher' || !!s.showAnswer;
      svgEl(g, 'text', { x: bx, y: by - 26, 'data-obs': '1', style: 'font:700 21px var(--font-sans); fill:#1E3A66;' }, '', rvH ? ('位似中心 O｜周长比 ' + (m.perimRatio == null ? '—' : FN(m.perimRatio, 2)) + '　面积比 ' + (m.areaRatio == null ? '—' : FN(m.areaRatio, 2))) : ('原周长 ' + FN(m.origPerim, 1) + ' → 像周长 ' + FN(m.imgPerim, 1) + '　｜　原面积 ' + FN(m.origArea, 1) + ' → 像面积 ' + FN(m.imgArea, 1)));
      if (rvH) {
        var pxBar = Math.min(bwMax, (m.perimRatio == null ? 0 : m.perimRatio) * 36), arBar = Math.min(bwMax, (m.areaRatio == null ? 0 : m.areaRatio) * 36);
        svgEl(g, 'rect', { x: bx, y: by - 12, width: Math.max(0, pxBar), height: 10, rx: 5, style: 'fill:#1E47A8;' });
        svgEl(g, 'rect', { x: bx, y: by + 2, width: Math.max(0, arBar), height: 10, rx: 5, style: 'fill:#D95D14;' });
        svgEl(g, 'text', { x: area.x + area.w - 34, y: by - 26, 'data-obs': '1', 'text-anchor': 'end', style: 'font:600 19px var(--font-sans); fill:#4A5B75;' }, '', '蓝条＝周长比　橙条＝面积比');
      } else {
        svgEl(g, 'text', { x: area.x + area.w - 34, y: by - 26, 'data-obs': '1', 'text-anchor': 'end', style: 'font:600 18px var(--font-sans); fill:#5B6B82;' }, '', '比值规律点上方「答案」揭晓');
      }
      }
      if (m.degenerate) {
        svgEl(g, 'circle', { cx: Op[0], cy: Op[1], r: 15, style: 'fill:var(--observe-fill); stroke:var(--observe-line); stroke-width:4;' });
      }
    },
    syncHandles: function (ctx, L, m, s, api) {
      D.handle(ctx, 'HO', 'compare', { axis: 'xy', ring: true }, [L.X(m.O[0]), L.Y(m.O[1])], null, function (px, py) {
        var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
        api.set({ O: [Math.round(MC.clamp(x, -6, 6) * 10) / 10, Math.round(MC.clamp(y, -5, 5) * 10) / 10] });
      });
      m.pts.forEach(function (p, i) {
        D.handle(ctx, 'HV' + i, 'subject', { axis: 'xy', ring: true }, [L.X(p[0]), L.Y(p[1])], null, function (px, py) {
          var x = (px - L.X(0)) / (L.X(1) - L.X(0)), y = (L.Y(0) - py) / (L.Y(0) - L.Y(1));
          var tri = ctx.api.getS().tri.map(function (q) { return q.slice(); });
          tri[i] = [Math.round(MC.clamp(x, -5, 5) * 10) / 10, Math.round(MC.clamp(y, -4, 4.5) * 10) / 10];
          api.set({ tri: tri });
        });
      });
    },
    tick: function (s, dt) {
      s.phase = (s.phase || 0) + dt * 0.9;
      var ks = [-2.5, -2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 2.5];
      var idx = Math.floor(((s.phase % 10) / 10) * ks.length) % ks.length;
      s.k = ks[idx];
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.O = [-2.6, -1.8]; s.k = 2; }
      if (i === 1) { s.k = 0.5; }
      if (i === 2) { s.k = 3; }
      if (i === 3) { s.k = -2; }
      if (i === 4) { s.k = 0; }
    },
    formula: function (m, s) {
      return 'P′ = O + k(P − O)，k = <b>' + FN(m.k, 2) + '</b><br>' + (m.degenerate ? '<span style="font-size:19px;color:#B45309;">k = 0：退化为点，比值为“—”</span>' : '相似比 |k| = ' + FN(m.simRatio, 2) + '，面积比 = ' + FN(m.areaRatio, 3));
    },
    readouts: function (m, s) {
      return [['位似比 k', FN(m.k, 2), true], ['相似比 |k|', m.simRatio == null ? '—' : FN(m.simRatio, 2)], ['周长之比', m.perimRatio == null ? '—' : FN(m.perimRatio, 3) + ' : 1', true], ['面积之比', m.areaRatio == null ? '—' : FN(m.areaRatio, 3) + ' : 1', true], ['原/像周长', FN(m.origPerim, 2) + ' / ' + FN(m.imgPerim, 2)], ['原/像面积', FN(m.origArea, 2) + ' / ' + FN(m.imgArea, 2)], ['对应边关系', m.degenerate ? '—' : (m.edgesParallel ? '平行（或共线）' : '不平行')]];
    },
    stateInfo: function (m, s, reveal) {
      if (Math.abs(m.k) < 1e-9) return { tag: '特殊情况：k = 0 缩成一个点', warn: true, text: '当 k = 0 时，A′、B′、C′ 全部与位似中心 O 重合，图形退化为一个点，不再是三角形！因此相似比、周长比、面积比均记为“—”，不会显示无效数值或无穷大。' };
      if (m.k < 0) return { tag: 'k < 0：位似中心两侧反向位似', text: (reveal ? 'k 为负时，像与原图形分别位于位似中心 O 的两侧（相当于旋转 180° 后再按 |k| 缩放），对应线段仍然平行、相似比为 |k|。' : '注意橙色三角形在中心 O 的另一侧！k = −1 时恰好是关于 O 的中心对称。') };
      if (Math.abs(m.k - 1) < 1e-6) return { tag: 'k = 1：与原图形重合', text: '位似比 k = 1 时每个点 P′ 与 P 重合，周长比与面积比均为 1。' };
      return { tag: m.k > 1 ? 'k > 1：同向放大' : '0 < k < 1：同向缩小', text: (reveal ? '位似是特殊的相似变换：对应点连线交于同一点 O，相似比 = |k|，周长比 = |k|，面积比 = k²。' : '拖动 k 滑块观察 |k|、周长比和面积比三者之间的数量关系。') };
    },
    challengeReady: function (s) {
      if (Math.abs(Number(s.k) + 2) < 1e-6) return { ok: true, msg: 'k 已调至 −2（负位似比，像在原图形另一侧），请作答。' };
      return { ok: false, msg: '请把位似比 k 调到 −2（当前 k = ' + FN(s.k, 2) + '），观察中心另一侧的图形。' };
    }
  };

  /* ========== 14 频率与概率 ========== */
  MV_TYPES.prob = {
    defaults: {
      probMode: 'dice', diceEvent: 'even', diceFace: 6, ballsR: 3, ballsY: 3, ballsB: 2,
      n: 0, maxN: 20000, seed: 2024, speed: 120, sawZero: true, peakN: 0, auxLines: true
    },
    params: [
      { key: 'n', label: '试验次数 n（可上调滑块上限）', min: 0, max: 2000, step: 1 },
      { key: 'speed', label: '连续模拟速度（次/帧）', min: 10, max: 1000, step: 10 }
    ],
    controls: function (s) {
      var quickN = '<div class="mv-c-sec-t">快捷试验次数 n</div><div class="mv-btn-grid-3" style="margin-bottom:8px;">' + [0, 1, 10, 100, 1000, 5000].map(function (nn) { return '<button type="button" class="mv-c-btn mv-c-sm' + (Number(s.n) === nn ? ' mv-on' : '') + '" data-mv-act="nQuick" data-val="' + nn + '">' + nn + '</button>'; }).join('') + '</div>';
      var pm = quickN + '<div class="mv-c-sec-t">试验模型</div><div class="mv-c-seg" style="margin-bottom:10px;">' +
        '<button type="button" data-mv-act="pm" data-val="dice" class="' + (s.probMode === 'dice' ? 'mv-on' : '') + '">掷骰子</button>' +
        '<button type="button" data-mv-act="pm" data-val="ball" class="' + (s.probMode === 'ball' ? 'mv-on' : '') + '">摸球试验</button></div>';
      if (s.probMode === 'dice') {
        return pm + '<div class="mv-c-sec-t">目标事件选择</div>' +
          '<div class="mv-btn-grid-3">' +
          '<button type="button" class="mv-c-btn mv-c-sm' + (s.diceEvent === 'even' ? ' mv-on' : '') + '" data-mv-act="ev" data-val="even">偶数点</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm' + (s.diceEvent === 'gt4' ? ' mv-on' : '') + '" data-mv-act="ev" data-val="gt4">点数&gt;4</button>' +
          '<button type="button" class="mv-c-btn mv-c-sm' + (s.diceEvent === 'face' ? ' mv-on' : '') + '" data-mv-act="ev" data-val="face">指定点</button>' +
          '</div>' +
          (s.diceEvent === 'face' ? '<div class="mv-c-sec-t">指定点数（1–6）</div><div class="mv-btn-grid-3">' + [1, 2, 3, 4, 5, 6].map(function (f) {
            return '<button type="button" class="mv-c-btn mv-c-sm' + (Number(s.diceFace) === f ? ' mv-on' : '') + '" data-mv-act="face" data-val="' + f + '">' + f + ' 点</button>';
          }).join('') + '</div>' : '');
      }
      return pm + '<div class="mv-c-sec-t">袋中球数（0–10，不放回概率口径改放回模拟）</div>' +
        [['ballsR', '红球（目标事件）', '#C92A2A'], ['ballsY', '黄球', '#E3A100'], ['ballsB', '蓝球', '#2563EB']].map(function (row) {
          return '<div class="mv-p-row"><div class="mv-p-head"><label style="color:' + row[2] + ';font-weight:700;">' + row[1] + '</label><input type="number" class="mv-p-num" data-mv-key="' + row[0] + '" min="0" max="10" step="1" value="' + s[row[0]] + '"></div>' +
            '<div class="mv-p-range-line"><input type="range" data-mv-param="' + row[0] + '" min="0" max="10" step="1" value="' + s[row[0]] + '"></div></div>';
        }).join('') +
        (mBallEmpty(s) ? '<div style="color:#B45309;font-size:14px;font-weight:600;margin-bottom:6px;">袋中当前没有球！请加球后再模拟，概率与频率显示“—”。</div>' : '') +
        '<div style="font-size:13px;color:#5B6B82;">采用有放回摸球模型（每次摸后放回，保证独立重复试验），总球数变化会改变理论概率。</div>';
    },
    onAction: function (s, act, val, api) {
      if (act === 'pm') { s.probMode = val; return true; }
      if (act === 'ev') { s.diceEvent = val; return true; }
      if (act === 'face') { s.diceFace = Number(val); return true; }
      if (act === 'nQuick') { var v = Number(val); if (v === 0) s.sawZero = true; s.n = v; s.peakN = Math.max(s.peakN || 0, v); return true; }
      if (act === 'newSeed') { s.seed = (Math.floor(Math.random() * 900000) + 100000) >>> 0; s.n = 0; s.peakN = 0; s.sawZero = true; api.setPlaying(false); api.toast('已换一批随机种子（' + s.seed + '），试验次数归零重新累积'); return true; }
      if (act === 'moreMax') { s.maxN = (s.maxN || 20000) * 2; api.toast('次数上限已扩展到 ' + s.maxN + ' 次'); return true; }
      return false;
    },
    model: function (s) { return MC.modelProb(s); },
    bounds: function () { return [-10, -6.2, 10, 6.2]; },
    fitOpts: function () { return { pad: 40, equal: false }; },
    draw: function (ctx, L, A, m, s) {
      var g = ctx.scene, area = L.area;
      var W = area.w, H = area.h, X0 = area.x, Y0 = area.y;
      // 左右分栏布局（纯像素矩形，不受坐标轴 fit 影响，避免干扰）
      var leftX = X0 + 26, leftW = W * 0.35, rightX = X0 + W * 0.40, rightW = W * 0.56;
      // ===== 左面板：装置卡 =====
      svgEl(g, 'rect', { x: leftX, y: Y0 + 16, width: leftW, height: H - 32, rx: 22, style: 'fill:#F7FAFF; stroke:#D6E3F8; stroke-width:3;' });
      svgEl(g, 'text', { x: leftX + 28, y: Y0 + 64, style: 'font:700 30px var(--font-sans); fill:#172B4C;' }, '', m.mode === 'dice' ? '公平骰子随机试验' : '摸球装置（有放回）');
      if (m.mode === 'dice') {
        // 画一枚带点数的大骰面
        var cx = leftX + leftW / 2, cy = Y0 + 245, half = 108;
        svgEl(g, 'rect', { x: cx - half, y: cy - half, width: half * 2, height: half * 2, rx: 28, style: 'fill:#FFFFFF; stroke:#2B4C7E; stroke-width:6;' });
        var pipPos = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
        if (m.lastVal != null) {
          (pipPos[m.lastVal] || []).forEach(function (p) {
            svgEl(g, 'circle', { cx: cx + p[0] * 52, cy: cy + p[1] * 52, r: 20, style: 'fill:#1E47A8;' });
          });
          svgEl(g, 'text', { x: cx, y: cy + half + 52, 'text-anchor': 'middle', style: 'font:700 32px var(--font-sans); fill:#1E47A8;' }, '', '最近一次点数：' + m.lastVal);
        } else {
          svgEl(g, 'text', { x: cx, y: cy + 14, 'text-anchor': 'middle', style: 'font:700 42px var(--font-sans); fill:#8A9BB8;' }, '', '待试验');
          svgEl(g, 'text', { x: cx, y: cy + half + 52, 'text-anchor': 'middle', style: 'font:600 28px var(--font-sans); fill:#5B6B82;' }, '', 'n = 0：尚未投掷');
        }
        // 目标事件提示卡
        var hitLast = m.lastVal != null && (s.diceEvent === 'even' ? m.lastVal % 2 === 0 : s.diceEvent === 'gt4' ? m.lastVal > 4 : m.lastVal === Number(s.diceFace));
        svgEl(g, 'rect', { x: leftX + 24, y: Y0 + 472, width: leftW - 48, height: 90, rx: 14, style: 'fill:' + (m.n === 0 ? '#EEF3FC' : hitLast ? '#E8F8F0' : '#FFF3E8') + ';' });
        svgEl(g, 'text', { x: cx, y: Y0 + 504, 'text-anchor': 'middle', style: 'font:700 24px var(--font-sans); fill:#172B4C;' }, '', '事件：' + m.targetLabel);
        svgEl(g, 'text', { x: cx, y: Y0 + 548, 'text-anchor': 'middle', style: 'font:700 25px var(--font-sans); fill:' + (hitLast ? '#15803D' : '#C2410C') + ';' }, '', m.n === 0 ? '等待第 1 次试验' : (hitLast ? '最近一次：发生 ✓' : '最近一次：未发生 ✗'));
      } else {
        // 摸球：画袋子与彩色球阵列
        var cxB = leftX + leftW / 2, topB = Y0 + 135, bagW = Math.min(leftW - 60, 340), bagH = 310;
        svgEl(g, 'path', { d: geoPath([[cxB - bagW / 2 + 30, topB], [cxB + bagW / 2 - 30, topB], [cxB + bagW / 2, topB + bagH], [cxB - bagW / 2, topB + bagH]], true) }, 'bd-fill-subject');
        svgEl(g, 'line', { x1: cxB - bagW / 2 + 25, y1: topB, x2: cxB + bagW / 2 - 25, y2: topB, style: 'stroke:#2B4C7E;stroke-width:6;stroke-linecap:round;' });
        var ballCols = [['#E03131', m.nr || 0], ['#F5B800', m.ny || 0], ['#2563EB', m.nb || 0]], shown = [];
        ballCols.forEach(function (bc) { for (var k = 0; k < bc[1]; k++) shown.push(bc[0]); });
        if (m.tot === 0) {
          svgEl(g, 'text', { x: cxB, y: topB + bagH / 2 + 10, 'text-anchor': 'middle', style: 'font:700 30px var(--font-sans); fill:#B45309;' }, '', '空袋（无球）');
        } else {
          var cols = 5;
          shown.slice(0, 30).forEach(function (col, idx) {
            var bx = cxB - Math.min(shown.length, 30) / cols * 18 + (idx % cols) * 58 - 10, by = topB + 78 + Math.floor(idx / cols) * 54;
            svgEl(g, 'circle', { cx: bx, cy: by, r: 22, style: 'fill:' + col + '; stroke:#FFFFFF; stroke-width:3;' });
          });
        }
        var bName = ['红球', '黄球', '蓝球'][m.lastIdx || 0], bCol = ['#C92A2A', '#B58900', '#2563EB'][m.lastIdx || 0];
        svgEl(g, 'text', { x: cxB, y: Y0 + 490, 'text-anchor': 'middle', style: 'font:700 28px var(--font-sans); fill:' + (m.n === 0 ? '#5B6B82' : bCol) + ';' }, '', m.n === 0 ? '尚未摸球' : ('最近一次摸到：' + bName));
        svgEl(g, 'text', { x: cxB, y: Y0 + 532, 'text-anchor': 'middle', style: 'font:600 23px var(--font-sans); fill:#33465F;' }, '', '红 ' + (m.nr || 0) + ' · 黄 ' + (m.ny || 0) + ' · 蓝 ' + (m.nb || 0) + '（共 ' + (m.tot || 0) + '）');
      }

      // ===== 右上：频数频率柱状图 + 理论概率虚线 =====
      var chartTop = Y0 + 40, chartH = Math.min(360, H * 0.48), chartBot = chartTop + chartH;
      var maxFreq = Math.max(0.65, 0.45); // 纵轴范围固定 0 ~ 0.7，稳定可比
      var yScale = function (v) { return chartBot - (v / maxFreq) * chartH; };
      svgEl(g, 'text', { x: rightX, y: Y0 + 26, style: 'font:700 25px var(--font-sans); fill:#172B4C;' }, '', '各结果频率（柱）与理论概率');
      svgEl(g, 'text', { x: rightX + rightW, y: Y0 + 26, 'text-anchor': 'end', style: 'font:600 20px var(--font-sans); fill:#111827;' }, '', '黑色虚线＝理论概率');
      // 坐标框与 0、0.5 刻度线
      geoLine(g, [rightX, chartBot], [rightX + rightW, chartBot], 'bd-ink');
      geoLine(g, [rightX, chartBot], [rightX, chartTop], 'bd-ink');
      [0, 0.2, 0.4, 0.6].forEach(function (tv) {
        var yy = yScale(tv);
        geoLine(g, [rightX, yy], [rightX + rightW, yy], 'bd-aux bd-guide bd-dash');
        svgEl(g, 'text', { x: rightX - 14, y: yy + 8, 'text-anchor': 'end', style: 'font:600 21px var(--font-sans); fill:#5B6B82;' }, '', String(tv));
      });
      var nCat = m.labels.length, slot = rightW / nCat, barW = Math.min(78, slot * 0.56);
      var colList = ['var(--subject-line)', 'var(--compare-line)', 'var(--observe-line)', '#2B8A3E', '#C92A2A', '#6D28D9'];
      var lblList = ['#1E47A8', '#6945D6', '#D95D14', '#2B8A3E', '#C92A2A', '#6D28D9'];
      var probsArr = m.probs || [], allSameP = probsArr.length > 0 && probsArr[0] != null && probsArr.every(function (pv) { return pv != null && Math.abs(pv - probsArr[0]) < 1e-9; });
      m.labels.forEach(function (lb, i) {
        var cxC = rightX + slot * (i + 0.5), fv = m.freqs[i];
        if (fv != null) {
          var hBar = (fv / maxFreq) * chartH;
          svgEl(g, 'rect', { x: cxC - barW / 2, y: chartBot - hBar, width: barW, height: Math.max(0, hBar), rx: 7, style: 'fill:' + colList[i % colList.length] + '; fill-opacity:0.78;' });
        }
        // 各结果理论概率不相等时才画分段虚线；相等时统一画一条连续虚线（不再每根柱子上重复写「理论 0.167」）
        if (!allSameP && probsArr[i] != null) {
          var ty = yScale(probsArr[i]);
          svgEl(g, 'line', { x1: cxC - slot * 0.42, y1: ty, x2: cxC + slot * 0.42, y2: ty, style: 'stroke:#111827; stroke-width:3.5; stroke-dasharray:9 7;' });
        }
        svgEl(g, 'text', { x: cxC, y: chartBot + 34, 'text-anchor': 'middle', style: 'font:700 24px var(--font-sans); fill:' + lblList[i % lblList.length] + ';' }, '', lb);
        svgEl(g, 'text', { x: cxC, y: chartBot + 66, 'text-anchor': 'middle', style: 'font:700 22px var(--font-sans); fill:#172B4C;' }, '', 'f=' + (fv == null ? '—' : FN(fv, 3)));
        svgEl(g, 'text', { x: cxC, y: chartBot + 94, 'text-anchor': 'middle', style: 'font:600 19px var(--font-sans); fill:#5B6B82;' }, '', '次数 ' + (m.counts[i] || 0));
      });
      if (allSameP) {
        var tyAll = yScale(probsArr[0]);
        svgEl(g, 'line', { x1: rightX, y1: tyAll, x2: rightX + rightW, y2: tyAll, style: 'stroke:#111827; stroke-width:3.5; stroke-dasharray:11 8;' });
      }

      // ===== 右下：目标事件频率随试验次数收敛折线 =====
      var pTop = chartBot + 142, pBot = Y0 + H - 74, pLeft = rightX + 46, pRight = rightX + rightW;
      svgEl(g, 'text', { x: pLeft, y: pTop - 14, style: 'font:700 24px var(--font-sans); fill:#172B4C;' }, '', '目标事件「' + m.targetLabel + '」频率随 n 的变化曲线');
      geoLine(g, [pLeft, pBot], [pRight, pBot], 'bd-ink');
      geoLine(g, [pLeft, pBot], [pLeft, pTop], 'bd-ink');
      var rvProb = s.mode === 'teacher' || !!s.showAnswer;
      // 固定纵轴 [0,1]，横轴 [0, max(n, 100)]；理论概率参考线仅在揭晓答案/教师模式显示
      var nSpan = Math.max(100, m.n), xMap = function (nn) { return pLeft + (nn / nSpan) * (pRight - pLeft); };
      var yMap = function (ff) { return pBot - ff * (pBot - pTop); };
      [0, 0.5, 1].forEach(function (tv) {
        var yy = yMap(tv);
        geoLine(g, [pLeft, yy], [pRight, yy], 'bd-aux bd-guide bd-dash');
        svgEl(g, 'text', { x: pLeft - 12, y: yy + 7, 'text-anchor': 'end', style: 'font:600 21px var(--font-sans); fill:#5B6B82;' }, '', String(tv));
      });
      [0, nSpan / 2, nSpan].forEach(function (nn) {
        var xx = xMap(nn);
        svgEl(g, 'text', { x: xx, y: pBot + 30, 'text-anchor': 'middle', style: 'font:600 21px var(--font-sans); fill:#5B6B82;' }, '', String(Math.round(nn)));
      });
      if (m.targetProb != null && rvProb) {
        var tyy = yMap(m.targetProb);
        svgEl(g, 'line', { x1: pLeft, y1: tyy, x2: pRight, y2: tyy, style: 'stroke:#D95D14; stroke-width:3.5; stroke-dasharray:12 8;' });
        svgEl(g, 'text', { x: pRight - 8, y: tyy - 10, 'text-anchor': 'end', style: 'font:700 23px var(--font-sans); fill:#C2410C; paint-order:stroke; stroke:#fff; stroke-width:6px;' }, '', '理论概率 P = ' + FN(m.targetProb, 3));
      }
      if (m.series.length > 1) {
        svgEl(g, 'path', { d: geoPath(m.series.map(function (pt) { return [xMap(pt.n), yMap(pt.freq)]; }), false), style: 'fill:none; stroke:#1E47A8; stroke-width:4; stroke-linejoin:round;' });
      }
      if (m.targetFreq != null) {
        var lx = xMap(m.n), ly = yMap(m.targetFreq);
        svgEl(g, 'circle', { cx: lx, cy: ly, r: 10, style: 'fill:#D95D14; stroke:#fff; stroke-width:3;' });
        svgEl(g, 'text', { x: Math.min(pRight - 110, lx + 14), y: Math.max(pTop + 24, ly - 14), style: 'font:700 25px var(--font-sans); fill:#1E47A8;' }, '', '当前频率 f = ' + FN(m.targetFreq, 4));
      }
      svgEl(g, 'text', { x: X0 + W / 2, y: Y0 + H - 12, 'data-obs': '1', 'text-anchor': 'middle', style: 'font:600 23px var(--font-sans); fill:#172B4C; paint-order:stroke; stroke:#fff; stroke-width:6px;' }, '', '目标事件「' + m.targetLabel + '」：发生 ' + m.targetCount + ' 次 / 共 ' + m.n + ' 次  →  频率 = ' + (m.targetFreq == null ? '—' : FN(m.targetFreq, 4)) + (rvProb ? '（理论概率 ' + (m.targetProb == null ? '—' : FN(m.targetProb, 4)) + '）' : ''));
    },
    syncHandles: function () { /* 本模块通过按钮、滑块与模拟控制驱动，不挂图形手柄 */ },
    tick: function (s, dt) {
      // 连续模拟受播放键驱动：每帧按速度增加试验次数，达到 maxN 自动停止并提示
      var maxN = s.maxN || 20000;
      if ((s.n || 0) >= maxN) {
        s.n = maxN;
        return 'STOP_MAX';
      }
      var add = Math.max(1, Math.round((Number(s.speed) || 120) * dt));
      var next = Math.min(maxN, (s.n || 0) + add);
      s.n = next;
      s.peakN = Math.max(s.peakN || 0, next);
      if (s.n > 0 && s.n <= 2000) s.sawZero = true; // 已经历过小样本，peakN 记录大样本
      if (next >= maxN) return 'STOP_MAX';
      return undefined;
    },
    stepsApply: function (s, i) {
      if (i === 0) { s.n = 0; s.sawZero = true; }
      if (i === 1) { s.n = 10; s.sawZero = true; s.peakN = Math.max(s.peakN || 0, 10); }
      if (i === 2) { s.n = 200; s.peakN = Math.max(s.peakN || 0, 200); }
      if (i === 3) { s.n = 2000; s.peakN = Math.max(s.peakN || 0, 2000); }
      if (i === 4) { s.n = 0; s.sawZero = true; }
    },
    formula: function (m) {
      if (!m.n) return '符号式：频率 f = m / n（m 为发生次数，n 为试验次数）<br><span style="font-size:18px;color:#B45309;">当前 n = 0（分母为 0），频率无意义，记为“—”</span><br><span style="font-size:20px;">理论概率 P(A) = ' + (m.targetProb == null ? '—' : FN(m.targetProb, 4)) + '</span>';
      return '频率 f = 发生次数 / n = ' + m.targetCount + ' / ' + m.n + '<br>当前频率 = <b>' + (m.targetFreq == null ? '—' : FN(m.targetFreq, 4)) + '</b><br><span style="font-size:20px;">理论概率 P(A) = ' + (m.targetProb == null ? '—' : FN(m.targetProb, 4)) + '</span>';
    },
    readouts: function (m, s, reveal) {
      var base = [
        ['累计试验次数 n', String(m.n), true],
        ['目标事件发生次数', String(m.targetCount)],
        ['目标事件频率', m.targetFreq == null ? '—' : FN(m.targetFreq, 4), true],
        ['目标事件理论概率', m.targetProb == null ? '—' : FN(m.targetProb, 4), true],
        ['频率与概率之差', (m.targetFreq == null || m.targetProb == null) ? '—' : FN(m.targetFreq - m.targetProb, 4)]
      ];
      if (m.mode === 'dice') base.push(['1—6 点各频数', m.counts.join('/')]);
      return base;
    },
    stateInfo: function (m, s, reveal) {
      if (m.ballEmpty) return { tag: '空袋提示：袋中没有球', warn: true, text: '袋中红、黄、蓝球数全为 0，无法进行摸球试验，频率与概率均记为“—”。请把任一种球的数量调到 1 或以上。' };
      if (m.n === 0) return { tag: 'n = 0：尚未开始随机试验', text: '点击“播放”连续模拟，或在下方选择 10、100、1000 次快捷按钮；观察频率由剧烈波动逐渐稳定的过程。' };
      var diff = Math.abs((m.targetFreq || 0) - (m.targetProb || 0));
      if (reveal) {
        return { tag: m.n >= 1000 ? '大数次试验：频率趋近概率' : '小样本波动仍较明显', text: '用频率估计概率：试验次数越多，频率通常在理论概率 ' + FN(m.targetProb, 3) + ' 附近摆动且偏差趋于减小（当前差值 ' + FN(diff, 4) + '）。注意这是概率性规律，不是严格单调靠近。' };
      }
      return { tag: '随机试验进行中（n = ' + m.n + '）', text: '对比蓝色实线（目标事件频率）与橙色虚线（理论概率）：当前二者差值 ' + FN(diff, 4) + '。试试分别做 10 次、100 次、1000 次，记录差值有什么变化趋势？（规律结论在教师模式下揭晓）' };
    },
    challengeReady: function (s) {
      var seenZero = s.sawZero || s.n === 0, peak = Math.max(s.peakN || 0, s.n || 0);
      if (seenZero && peak >= 1000 && (s.n || 0) >= 1000) return { ok: true, msg: '已观察 n=0 起点并完成 n ≥ 1000 次模拟（当前 n=' + s.n + '，峰值 n=' + peak + '），请作答。' };
      if (!seenZero) return { ok: false, msg: '请先把试验次数 n 调到 0（点下方快捷 0），再逐步增加到 1000 次以上。' };
      return { ok: false, msg: '当前 n = ' + s.n + '（本组峰值 ' + peak + '）：还需做够 1000 次以上试验（点下方“1000”或点击“播放”连续模拟）。' };
    }
  };
  function mBallEmpty(s) { return !(Number(s.ballsR) || 0) && !(Number(s.ballsY) || 0) && !(Number(s.ballsB) || 0); }

  function quadExprClean(a, b, c) {
    var s = '', aa = Math.round(a * 100) / 100, bb = Math.round(b * 100) / 100, cc = Math.round(c * 100) / 100;
    if (Math.abs(aa) > 1e-9) s += (aa === 1 ? '' : aa === -1 ? '−' : FN(aa, 2)) + 'x²';
    if (Math.abs(bb) > 1e-9) s += (bb > 0 ? (s ? ' + ' : '') : (s ? ' − ' : '−')) + (Math.abs(bb) === 1 ? '' : FN(Math.abs(bb), 2)) + 'x';
    if (Math.abs(cc) > 1e-9) s += (cc > 0 ? (s ? ' + ' : '') : (s ? ' − ' : '−')) + FN(Math.abs(cc), 2);
    return s || '0';
  }
})();

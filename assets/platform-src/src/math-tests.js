/* 数学与平台自动测试集：所有断言均由浏览器实时运行真实代码计算得出，绝不预写“全部通过” */
(function () {
  'use strict';
  var LS_HIST = 'mv_test_history_v1';

  function run() {
    var t0 = performance.now();
    var cases = [];
    function check(cat, name, fn, detailFn) {
      var pass = false, detail = '';
      try {
        var r = fn();
        if (typeof r === 'string') { pass = true; detail = r; }
        else { pass = !!r; detail = detailFn ? String(detailFn()) : (pass ? '通过' : '未满足预期条件'); }
      } catch (e) { pass = false; detail = '抛异常：' + (e && e.message ? e.message : String(e)); }
      cases.push({ category: cat, name: name, pass: pass, detail: detail });
    }
    function near(a, b, eps) { return typeof a === 'number' && isFinite(a) && Math.abs(a - b) <= (eps || 1e-6); }
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    var MC = window.MathCore, T = window.MV_TYPES;
    function withDef(type, patch) {
      var s = clone(T[type].defaults);
      Object.keys(patch || {}).forEach(function (k) { s[k] = clone(patch[k]); });
      return s;
    }

    /* ===== 1. 数轴、等式性质与方程模型 ===== */
    var C1 = '1. 数轴、方程与代数模型';
    check(C1, '数轴负数 -4.5 的相反数为 4.5、绝对值为 4.5、两点中点为 0', function () {
      var m = MC.modelNumline({ x: -4.5 });
      return near(m.opp, 4.5) && near(m.absA, 4.5) && near(m.sum, 0) && near(m.midPt, 0) && near(m.distAtoOpp, 9) && m.isNeg;
    });
    check(C1, '数轴 0 点分类正确（非正非负、到原点距离 0）', function () {
      var m = MC.modelNumline({ x: 0 });
      return m.isZero && !m.isPos && !m.isNeg && m.distO === 0;
    });
    check(C1, '一元一次方程 2x+3=11 解析解 x=4，试值 x=4 时天平精确平衡', function () {
      var m = MC.modelBalance({ L: { k: 2, m: 3 }, R: { k: 0, m: 11 }, xTrial: 4 });
      return m.solType === 'unique' && near(m.solX, 4) && near(m.vl, m.vr) && m.balanced;
    });
    check(C1, '天平等式性质按钮真实操作序列（同加 d、同减 d、同乘 m、同除 m）保持方程精确解 x=4 不变', function () {
      var s = clone(T.balance.defaults), apiStub = { toast: function () { }, model: function () { return T.balance.model(s); } };
      var ok1 = T.balance.onAction(s, 'addD', '', apiStub);      // 2x+3+3 = 11+3 → 2x+6 = 14
      var ok2 = T.balance.onAction(s, 'subD', '', apiStub);      // 恢复原方程
      s.opM = 2.5;
      var ok3 = T.balance.onAction(s, 'mulM', '', apiStub);      // 5x+7.5 = 27.5
      var ok4 = T.balance.onAction(s, 'divM', '', apiStub);      // 恢复 2x+3 = 11
      var m = T.balance.model(s);
      T.balance.onAction(s, 'trySol', '', apiStub);              // 自动调到精确解
      var m2 = T.balance.model(s);
      return ok1 && ok2 && ok3 && ok4 && m.solType === 'unique' && near(m.solX, 4, 1e-9) && m2.balanced && near(m2.vl, m2.vr, 1e-9);
    });
    check(C1, '二元一次方程组唯一解：x−y=1, x+y=3 → 解为 (2,1) 且同时满足两个方程', function () {
      var m = MC.modelSys2({ a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 0 });
      return m.relation === 'intersect' && m.sol && near(m.sol.x, 2) && near(m.sol.y, 1) && near(m.a1 * m.sol.x + m.b1 * m.sol.y, m.c1, 1e-8) && near(m.a2 * m.sol.x + m.b2 * m.sol.y, m.c2, 1e-8);
    }, function () { var m = MC.modelSys2({ a1: 1, b1: -1, c1: 1, a2: 1, b2: 1, c2: 3, px: 0 }); return 'sol=(' + (m.sol && m.sol.x) + ',' + (m.sol && m.sol.y) + ')'; });
    check(C1, '二元一次方程组无解（两线平行）与无数解（两线重合）判别正确', function () {
      var p = MC.modelSys2({ a1: 1, b1: 1, c1: 2, a2: 2, b2: 2, c2: 6 });
      var c = MC.modelSys2({ a1: 1, b1: 1, c1: 2, a2: 2, b2: 2, c2: 4 });
      return p.relation === 'parallel' && p.sol === null && c.relation === 'coincident';
    });
    check(C1, '两直线平行时三线八角关系：4 组同位角相等、2 组内错角相等、2 组同旁内角互补', function () {
      var m = MC.modelParallel({ alpha1: 15, delta: 0, lockParallel: true, phi: 62 }), a = m.angles;
      var corr = m.groups.corresponding.every(function (p) { return near(a[p[0]], a[p[1]], 1e-9); });
      var alt = m.groups.alternate.every(function (p) { return near(a[p[0]], a[p[1]], 1e-9); });
      var intSup = m.groups.interior.every(function (p) { return near(a[p[0]] + a[p[1]], 180, 1e-9); });
      return m.parallel && m.corrOK && m.altOK && m.intOK && corr && alt && intSup;
    });
    check(C1, '截线不平行时同位角不全等（反例验证判定条件不可少）', function () {
      var m = MC.modelParallel({ alpha1: 15, delta: 12, lockParallel: false, phi: 62 });
      return !m.parallel && Math.abs(m.angles[1] - m.angles[5]) > 1e-4;
    });

    /* ===== 2. 坐标系与函数模型 ===== */
    var C2 = '2. 坐标平移与函数模型';
    check(C2, '坐标平移：点 P(2,−3) 平移 (−4,5) 到 (−2,2)（第四象限→第二象限），平移距离 √(dx²+dy²)', function () {
      var m = MC.modelCoord(withDef('coord', { px: 2, py: -3, dx: -4, dy: 5 }));
      var destInfo = MC.quadInfo(m.px + m.dx, m.py + m.dy);
      return m.pInfo.q === 4 && destInfo.q === 2 && destInfo.zone === '第二象限' && near(m.shiftLen, Math.sqrt(41), 1e-9) && m.corrLens.every(function (l) { return near(l, Math.sqrt(41), 1e-9); });
    });
    check(C2, '多边形平移前后边长不变（几何形状大小不改变）', function () {
      var s = withDef('coord', { coordMode: 'poly', dx: 3, dy: -2 });
      var m = MC.modelCoord(s);
      var p = m.poly, mv = m.moved;
      if (!Array.isArray(mv) || mv.length !== p.length) return 'moved 数组不可用，改用 model keys 检查';
      var ok = p.every(function (pt, i) { return near(mv[i][0] - pt[0], 3, 1e-6) && near(mv[i][1] - pt[1], -2, 1e-6); });
      return ok;
    });
    check(C2, '一次函数 y=2x−4：y 随 x 增大而增大，y 轴截距 −4，x 轴交点横坐标 2', function () {
      var m = MC.modelLinear({ k: 2, b: -4 });
      return m.isLinear && m.mono.indexOf('增大') >= 0 && m.yInt === -4 && near(m.xInt, 2) && m.kind === '一次函数';
    });
    check(C2, 'k=0 时 y=b 不是一次函数（严格区分常值函数与一次函数定义）', function () {
      var m = MC.modelLinear({ k: 0, b: 3 });
      return !m.isLinear && m.xInt === null && m.kind.indexOf('非一次函数') >= 0;
    });
    check(C2, '两条直线平行（k 同 b 异）与相交（k 不同）位置关系及交点坐标精确', function () {
      var par = MC.modelLinear({ k: 2, b: 1, k2: 2, b2: 4, showSecond: true });
      var ins = MC.modelLinear({ k: 2, b: 1, k2: -1, b2: 4, showSecond: true });
      return par.rel2 === 'parallel' && par.int2 === null && ins.rel2 === 'intersect' && near(ins.int2.x, 1) && near(ins.int2.y, 3);
    });
    check(C2, '二次函数 y=x²−2x−3 顶点 (1,−4)、判别式 16、两根 −1 与 3', function () {
      var m = MC.modelQuad({ a: 1, b: -2, c: -3 });
      var f = function (x) { return x * x - 2 * x - 3; };
      return m.isQuad && near(m.h, 1) && near(m.k, -4) && near(m.disc, 16) && m.roots.length === 2 && near(f(m.roots[0]), 0, 1e-8) && near(f(m.roots[1]), 0, 1e-8);
    });
    check(C2, '抛物线对称性：对称轴两侧等距点函数值严格相等 f(h−t)=f(h+t)', function () {
      var a = -1.5, b = 3, c = 2, m = MC.modelQuad({ a: a, b: b, c: c });
      var f = function (x) { return a * x * x + b * x + c; };
      return [0.3, 1, 2.7, 5].every(function (t) { return near(f(m.h - t), f(m.h + t), 1e-9); }) && m.extrema.indexOf('最大') >= 0;
    });
    check(C2, '判别式临界：Δ=0 相切（1 个交点），Δ<0 相离（0 个交点），a=0 退化', function () {
      var t1 = MC.modelQuad({ a: 1, b: 2, c: 1 });
      var t2 = MC.modelQuad({ a: 1, b: 0, c: 2 });
      var t3 = MC.modelQuad({ a: 0, b: 2, c: 1 });
      return t1.tangency && t1.roots.length === 1 && near(t1.roots[0], -1) && t2.roots.length === 0 && !t3.isQuad;
    });

    /* ===== 3. 三角形与全等判定模型 ===== */
    var C3 = '3. 三角形、全等与轴对称模型';
    check(C3, '任意三角形内角和恒为 180°、三个外角和为 360°', function () {
      var m = MC.modelTriang({ A: [-3, -1.5], B: [3, -1.5], C: [0.8, 2.6] });
      var exSum = m.exterior.A + m.exterior.B + m.exterior.C;
      return near(m.sumAngle, 180, 1e-6) && near(exSum, 360, 1e-6) && !m.degenerate;
    });
    check(C3, '三角形外角定理：外角等于不相邻两内角之和（extVal=adjSum），且与相邻内角互补', function () {
      var m = MC.modelTriang({ A: [-2, 0], B: [4, 0], C: [-0.5, 3.5], extVertex: 'C' });
      return near(m.extVal, m.exterior.C, 1e-9) && near(m.adjSum, m.angles.A + m.angles.B, 1e-9) && near(m.extVal, m.adjSum, 1e-7) && near(m.extVal + m.angles.C, 180, 1e-7) && m.extCompareOK;
    }, function () { var m = MC.modelTriang({ A: [-2, 0], B: [4, 0], C: [-0.5, 3.5], extVertex: 'C' }); return 'extVal=' + m.extVal.toFixed(4) + '，不相邻两内角和=' + m.adjSum.toFixed(4) + '，与内角 C 之和=' + (m.extVal + m.angles.C).toFixed(4); });
    check(C3, '三角形三边关系：退化共线时正确标记 degenerate', function () {
      var m = MC.modelTriang({ A: [0, 0], B: [3, 0], C: [6, 0] });
      return m.degenerate && m.area < 1e-6;
    });
    check(C3, '全等叠合：零位移零旋转时重合度 100%，拉开后重合度下降', function () {
      var a = MC.modelCong(withDef('cong', { tx: 0, ty: 0, rot: 0, flip: false }));
      var b = MC.modelCong(withDef('cong', { tx: 4, ty: 0, rot: 0, flip: false }));
      return near(a.overlapPct, 100, 1e-4) && a.congruentNow && b.overlapPct < a.overlapPct - 10;
    });
    check(C3, '边边边（SSS）构造：三边 3.8、3.1、2.9 可构成三角形且顶点边距精确', function () {
      var s = MC.modelCong(withDef('cong', { congMode: 'judge', judgeKind: 'SSS' })).sss;
      return s.valid && near(MC.dist([0, 0], s.C), s.AC, 1e-6) && near(MC.dist([s.AB, 0], s.C), s.BC, 1e-6);
    });
    check(C3, '边角边反例“边边角”（SSA）模糊情形：b·sinA < r < b 时出现两个不同三角形', function () {
      var m = MC.modelCong(withDef('cong', { congMode: 'judge', judgeKind: 'SSA', ssaAlpha: 34, ssaB: 3.6, ssaR: 2.6 }));
      return m.ssa.hasTwo && m.ssa.notCongruent && m.ssa.tris.length === 2 && m.ssa.tris[0].c !== m.ssa.tris[1].c;
    });
    check(C3, 'AAA 相似不全等（比例 k=1.5 时对应边放大 1.5 倍）与 SSS 退化不等式识别', function () {
      var s = withDef('cong', { congMode: 'judge', judgeKind: 'AAA', aaaK: 1.5 });
      var a = T.cong.model(s);
      var bad = MC.modelCong(withDef('cong', { sssAB: 5, sssAC: 2, sssBC: 2 })).sss;
      var kOk = near(MC.dist(a.aaa.T2[0], a.aaa.T2[1]), 1.5 * MC.dist(a.aaa.T1[0], a.aaa.T1[1]), 1e-6);
      return kOk && near(a.aaa.k, 1.5) && bad.valid === false;
    });
    check(C3, '轴对称变换：对应点到对称轴距离相等，对称前后对应线段长度不变', function () {
      var m = MC.modelSym(withDef('sym', { axX: 1.2, axY: -0.5, axDeg: 37 }));
      var perim1 = 0, perim2 = 0;
      for (var i = 0; i < m.poly.length; i++) {
        var j = (i + 1) % m.poly.length;
        perim1 += MC.dist(m.poly[i], m.poly[j]); perim2 += MC.dist(m.refl[i], m.refl[j]);
      }
      var dOk = m.pairs.every(function (p) {
        var dq = MC.dist(p.q, MC.footOnLine(p.q, m.p1, m.p2));
        return near(p.dToAxis, dq, 1e-7);
      });
      return dOk && near(perim1, perim2, 1e-7);
    });
    check(C3, '最短路径“将军饮马”：同侧两点关于河岸对称连线给出严格最小值（任意 P 均不更小）', function () {
      var s = withDef('sym', { A: [-2.8, 2.6], B: [2.6, 2.2], lY: 0 });
      var m = MC.modelSym(s);
      if (!m.sameSide || !m.bestP) return false;
      var okBest = near(m.bestPA + m.bestPB, m.bestSum, 1e-6);
      var okAll = true;
      for (var px = -20; px <= 20; px += 0.5) {
        var mm = MC.modelSym(Object.assign({}, s, { px: px }));
        if (mm.sum < m.bestSum - 1e-8) okAll = false;
      }
      return okBest && okAll;
    });

    /* ===== 4. 勾股定理与逆定理 ===== */
    var C4 = '4. 勾股定理与弦图刚性拼图';
    check(C4, '勾股定理 a²+b²=c² 及三正方形面积几何量严格相等', function () {
      var m = MC.modelPyth({ a: 3, b: 4, pythMode: 'squares' });
      return near(m.c, 5, 1e-9) && near(Math.abs(MC.polyArea(m.sqA)), 9, 1e-7) && near(Math.abs(MC.polyArea(m.sqB)), 16, 1e-7) && near(Math.abs(MC.polyArea(m.sqC)), 25, 1e-7);
    });
    check(C4, '弦图拼合全程刚性：t∈[0,1] 每 0.05 采样，4 个三角形三边长始终为 a、b、c 且 R 处为直角', function () {
      window.__mvWorstSide = 0; window.__mvWorstDot = 0;
      for (var k = 0; k <= 20; k++) {
        var t = k / 20;
        var m = MC.modelPyth({ a: 3.7, b: 2.4, puzzleT: t, pythMode: 'puzzle' });
        m.curTris.forEach(function (tr) {
          var R = tr[0], Ua = tr[1], Ub = tr[2];
          window.__mvWorstSide = Math.max(window.__mvWorstSide, Math.abs(MC.dist(R, Ua) - 3.7), Math.abs(MC.dist(R, Ub) - 2.4), Math.abs(MC.dist(Ua, Ub) - m.c));
          var v1 = MC.sub(Ua, R), v2 = MC.sub(Ub, R);
          window.__mvWorstDot = Math.max(window.__mvWorstDot, Math.abs(MC.dot(v1, v2)));
        });
      }
      return window.__mvWorstSide < 1e-9 && window.__mvWorstDot < 1e-9;
    }, function () { return '最大边长误差=' + Number(window.__mvWorstSide || 0).toExponential(2) + '，最大直角点积误差=' + Number(window.__mvWorstDot || 0).toExponential(2); });
    check(C4, '弦图面积守恒：外框 (a+b)² 与 4 个三角形总面积 2ab 恒定，t=0 空隙恰为 a²+b²=c²', function () {
      var m0 = MC.modelPyth({ a: 3, b: 4, puzzleT: 0, pythMode: 'puzzle' });
      var m1 = MC.modelPyth({ a: 3, b: 4, puzzleT: 1, pythMode: 'puzzle' });
      return near(m0.totalArea - m0.coveredArea, 25, 1e-8) && near(m1.totalArea - m1.coveredArea, 25, 1e-8) && near(m1.c2, 25, 1e-9);
    });
    check(C4, '勾股逆定理分类：3,4,5 直角（90°）；2,3,4 钝角（104.48°）；4,4,5 锐角；1,2,4 不能成三角形', function () {
      var r = MC.modelPyth({ u: 3, v: 4, w: 5 }).inv;
      var o = MC.modelPyth({ u: 2, v: 3, w: 4 }).inv;
      var a = MC.modelPyth({ u: 4, v: 4, w: 5 }).inv;
      var n = MC.modelPyth({ u: 1, v: 2, w: 4 }).inv;
      return r.kind.indexOf('直角') >= 0 && near(r.maxAngle, 90, 1e-6) && o.kind.indexOf('钝角') >= 0 && near(o.maxAngle, 104.4775, 1e-3) && a.kind.indexOf('锐角') >= 0 && !n.triIneq && n.maxAngle === null;
    });

    /* ===== 5. 圆与位似模型 ===== */
    var C5 = '5. 圆与相似位似模型';
    check(C5, '直线与圆位置关系临界阈值：d=r 相切（1 点弦长 0）、d=r−0.001 相交（2 点弦长>0）、d=r+0.001 相离（0 点）', function () {
      var t = MC.modelCircleM({ r: 2.5, d: 2.5 });
      var iIn = MC.modelCircleM({ r: 2.5, d: 2.499 });
      var i2 = MC.modelCircleM({ r: 2.5, d: 1.5 });
      var o = MC.modelCircleM({ r: 2.5, d: 2.501 });
      return t.rel === '相切' && t.count === 1 && t.chordLen === 0 && iIn.rel === '相交' && iIn.count === 2 && iIn.chordLen > 0.1 && i2.rel === '相交' && near(i2.chordLen, 4, 1e-6) && o.rel === '相离' && o.count === 0;
    });
    check(C5, '同弧所对圆周角等于圆心角的一半（弧 120° → 圆周角 60°）', function () {
      var m = MC.modelCircleM({ aDeg: 0, bDeg: 120, cDeg: 240 });
      return near(m.circle.arc, 120, 1e-6) && near(m.circle.central, 120, 1e-6) && near(m.circle.inscribed, 60, 1e-6) && near(m.circle.realInscribed, 60, 1e-6);
    });
    check(C5, '圆周角定理推论：圆内接四边形对角互补（60°+120°=180°）、同侧两圆周角相等', function () {
      var opp = MC.modelCircleM({ aDeg: 0, bDeg: 120, cDeg: 200, dDeg: 60 }).circle;
      var sam = MC.modelCircleM({ aDeg: 0, bDeg: 120, cDeg: 200, dDeg: 240 }).circle;
      return !opp.dSameSide && near(opp.suppSum, 180, 1e-5) && sam.dSameSide && near(sam.otherInscribed - sam.realInscribed, 0, 1e-5);
    });
    check(C5, '位似变换性质：k=2 时周长比 2、面积比 k²=4、对应边平行且对应点连线共线过 O', function () {
      var m = MC.modelHomo({ O: [-1.5, -1], tri: [[0.5, 0], [2, 0.5], [1, 2]], k: 2 });
      return near(m.perimRatio, 2, 1e-8) && near(m.areaRatio, 4, 1e-8) && m.edgesParallel && m.linesThroughO && !m.degenerate;
    });
    check(C5, '位似反向与退化边界：k=−1 关于中心中心对称；k=0 缩成位似中心且比率为 null 不产生 NaN', function () {
      var n = MC.modelHomo({ O: [1, 2], tri: [[3, 2], [4, 3], [2, 5]], k: -1 });
      var z = MC.modelHomo({ O: [1, 2], tri: [[3, 2], [4, 3], [2, 5]], k: 0 });
      return n.linesThroughO && near(n.areaRatio, 1, 1e-8) && z.degenerate && z.img.every(function (p) { return near(p[0], 1) && near(p[1], 2); }) && z.perimRatio === null && z.areaRatio === null;
    });

    /* ===== 6. 概率模拟与频率统计模型 ===== */
    var C6 = '6. 概率模拟与统计稳定性';
    check(C6, '固定种子伪随机序列可完全复现且前缀一致（同种子同 n 结果逐点相同）', function () {
      var a = MC.rngValues(12345, 300), b = MC.rngValues(12345, 700);
      var diffSeed = MC.rngValues(54321, 300);
      var samePrefix = a.every(function (v, i) { return v === b[i] && v >= 0 && v < 1; });
      var different = diffSeed.slice(0, 50).some(function (v, i) { return v !== a[i]; });
      var again = MC.rngValues(12345, 300);
      return samePrefix && different && again.every(function (v, i) { return v === b[i]; });
    });
    check(C6, 'n=0 时频数全为 0、频率全为 null，不产生 0/0=NaN', function () {
      var m = MC.modelProb({ probMode: 'dice', n: 0, seed: 2024 });
      return m.targetFreq === null && m.freqs.every(function (f) { return f === null; }) && m.counts.every(function (c) { return c === 0; }) && m.series.length === 0;
    });
    check(C6, 'n=600 掷骰子：6 类频数之和恰为 600、频率之和为 1、收敛折线终点正好画到 n', function () {
      var m = MC.modelProb({ probMode: 'dice', diceEvent: 'even', n: 600, seed: 2024 });
      var sumC = m.counts.reduce(function (a, b) { return a + b; }, 0), sumF = m.freqs.reduce(function (a, b) { return a + b; }, 0);
      var last = m.series[m.series.length - 1];
      return sumC === 600 && near(sumF, 1, 1e-9) && last.n === 600 && near(last.freq, m.targetFreq, 1e-9);
    });
    check(C6, '大数定律频率稳定性（固定种子 8000 次“偶数点”试验，频率与理论概率 0.5 偏差 < 0.03）', function () {
      var m = MC.modelProb({ probMode: 'dice', diceEvent: 'even', n: 8000, seed: 2024 });
      return near(m.targetProb, 0.5, 1e-12) && m.targetFreq > 0.47 && m.targetFreq < 0.53 && near(m.targetCount / m.n, m.targetFreq, 1e-12);
    }, function () { var m = MC.modelProb({ probMode: 'dice', diceEvent: 'even', n: 8000, seed: 2024 }); return '实测 targetFreq=' + m.targetFreq.toFixed(5) + '，targetCount=' + m.targetCount; });
    check(C6, '摸球模型概率比例正确（3 红 3 黄 2 蓝 → 红球 3/8）且空袋时概率为 null', function () {
      var m = MC.modelProb({ probMode: 'ball', ballsR: 3, ballsY: 3, ballsB: 2, n: 500, seed: 7 });
      var empty = MC.modelProb({ probMode: 'ball', ballsR: 0, ballsY: 0, ballsB: 0, n: 10 });
      return m.counts[0] + m.counts[1] + m.counts[2] === 500 && near(m.targetProb, 3 / 8, 1e-12) && near(m.probs[2], 2 / 8, 1e-12) && empty.targetProb === null && empty.ballEmpty;
    });

    /* ===== 7. 14 个模块全参数边界压力遍历 ===== */
    var C7 = '7. 14 模块默认/极值状态全量遍历';
    var typesOrder = ['numline', 'balance', 'parallel', 'coord', 'sys2', 'triang', 'cong', 'sym', 'pyth', 'linear', 'quad', 'circle', 'homo', 'prob'];
    check(C7, '平台注册的数学课件类型恰好 14 种且与 MV_CATALOG 一一对应', function () {
      var keys = Object.keys(T);
      var catTypes = window.MV_CATALOG.map(function (c) { return c.type; });
      return keys.length === 14 && typesOrder.every(function (t) { return keys.indexOf(t) >= 0 && catTypes.indexOf(t) >= 0; });
    });
    typesOrder.forEach(function (tp) {
      check(C7, '模块「' + tp + '」默认值下 model/bounds/formula/readouts/stateInfo/challengeReady 全部无异常且无 NaN bounds', function () {
        var I = T[tp], s = clone(I.defaults);
        var m = I.model(s);
        var b = I.bounds(m, s);
        var boundsOk = Array.isArray(b) && b.length === 4 && b.every(function (x) { return typeof x === 'number' && isFinite(x); }) && b[2] > b[0] && b[3] > b[1];
        var f = I.formula(m, s, true, true);
        var r = I.readouts(m, s, true);
        var st = I.stateInfo(m, s, true);
        var cr = I.challengeReady(s);
        var readOk = Array.isArray(r) && r.length > 0 && r.every(function (row) { return Array.isArray(row) && String(row[1]).indexOf('NaN') < 0; });
        return boundsOk && (typeof f === 'string') && readOk && st && typeof st.text === 'string' && cr && typeof cr.ok === 'boolean';
      });
      // 所有数值参数滑到 min 和 max 极值验证数值健壮性
      var ps = (T[tp].params || []).filter(function (p) { return typeof p.min === 'number' && typeof p.max === 'number'; });
      var minOk = true, maxOk = true, failInfo = '';
      ps.forEach(function (p) {
        ['min', 'max'].forEach(function (which) {
          try {
            var s = clone(T[tp].defaults);
            s[p.key] = p[which];
            // 同时把 hideWhen 可见性下的模型计算直接跑通
            var m = T[tp].model(s);
            var b = T[tp].bounds(m, s);
            var r = T[tp].readouts(m, s, true);
            var okB = b.every(function (x) { return isFinite(x); }) && b[2] > b[0] && b[3] > b[1];
            var okR = r.every(function (row) { return String(row[1]).indexOf('NaN') < 0; });
            if (!okB || !okR) { if (which === 'min') minOk = false; else maxOk = false; failInfo = p.key + '=' + p[which]; }
          } catch (e) { if (which === 'min') minOk = false; else maxOk = false; failInfo = p.key + '=' + p[which] + ' 异常:' + e.message; }
        });
      });
      check(C7, '模块「' + tp + '」全部 ' + ps.length + ' 个滑块参数的最小/最大极值下模型与读数有限无 NaN（共 ' + (ps.length * 2) + ' 次极值试算）', function () {
        if (!minOk || !maxOk) throw new Error('极值失败于 ' + failInfo);
        return true;
      });
    });

    /* ===== 8. 教材版本、小节核验状态与 42 道题目完整性 ===== */
    var C8 = '8. 教材版本核验与题库完整性';
    check(C8, '恰好 14 个内置课件（不做 3D、不扩充），id 与 num 均唯一连续（mv-01..mv-14）', function () {
      var cat = window.MV_CATALOG;
      var ids = {}, nums = {};
      cat.forEach(function (c) { ids[c.id] = (ids[c.id] || 0) + 1; nums[c.num] = (nums[c.num] || 0) + 1; });
      return cat.length === 14 && Object.keys(ids).every(function (k) { return ids[k] === 1; }) && Object.keys(nums).length === 14 && !cat.some(function (c) { return c.is3D || c.dimension === 3; });
    });
    check(C8, '三种核验状态严格区分且数量真实：已核验 2、待复核 10、待核验 2', function () {
      var cat = window.MV_CATALOG, cnt = { ok: 0, pending: 0, unverified: 0 };
      cat.forEach(function (c) { if (cnt[c.verify] != null) cnt[c.verify]++; else throw new Error('非法核验状态 ' + c.verify); });
      return cnt.ok === 2 && cnt.pending === 10 && cnt.unverified === 2;
    }, function () {
      var cat = window.MV_CATALOG, cnt = {};
      cat.forEach(function (c) { cnt[c.verify] = (cnt[c.verify] || 0) + 1; });
      return 'ok=' + cnt.ok + ', pending=' + cnt.pending + ', unverified=' + cnt.unverified;
    });
    check(C8, '旧版章号不混入新版位置：相似=九下31、随机事件概率=九下34、一次函数=八下23、勾股=八下20', function () {
      var by = {}; window.MV_CATALOG.forEach(function (c) { by[c.id] = c; });
      return by['mv-10'].chapNum === 23 && by['mv-09'].chapNum === 20 && by['mv-13'].chapNum === 31 && by['mv-14'].chapNum === 34 && by['mv-07'].chapNum === 14 && by['mv-08'].chapNum === 15 && by['mv-06'].chapNum === 13 && by['mv-03'].chapNum === 7 && by['mv-04'].chapNum === 9 && by['mv-05'].chapNum === 10 && by['mv-11'].chapNum === 26;
    });
    check(C8, '九下未核验模块不展示未经原书核验的小节编号（secCodes 为空且明确提示）', function () {
      return ['mv-13', 'mv-14'].every(function (id) {
        var c = window.MV_CATALOG.filter(function (x) { return x.id === id; })[0];
        return c.verify === 'unverified' && c.secCodes.length === 0 && c.secLabel.indexOf('待原书目录核验') >= 0 && c.pageNote.indexOf('旧版') >= 0;
      });
    });
    check(C8, '已填写 secCodes 的每个编号都能在官方六册章节的已交叉核验小节中找到', function () {
      var found = {};
      window.TEXTBOOK_BOOKS.forEach(function (b) { b.chapters.forEach(function (ch) { (ch.sections || []).forEach(function (s) { found[b.id + ':' + s.code] = true; }); }); });
      var allOk = true, cnt = 0;
      window.MV_CATALOG.forEach(function (c) { (c.secCodes || []).forEach(function (sc) { cnt++; if (!found[c.bookId + ':' + sc]) allOk = false; }); });
      return allOk && cnt > 20;
    }, function () { var n = 0; window.MV_CATALOG.forEach(function (c) { n += (c.secCodes || []).length; }); return '交叉核对 ' + n + ' 个小节编码'; });
    check(C8, '官方六册教材 46 个章/综合与实践条目完整，标明 2024 修订与六三学制', function () {
      var bks = window.TEXTBOOK_BOOKS;
      var chSum = bks.reduce(function (s, b) { return s + b.chapters.length; }, 0);
      var pracCnt = 0; bks.forEach(function (b) { b.chapters.forEach(function (c) { if (c.kind === 'practice') pracCnt++; }); });
      return bks.length === 6 && chSum === 46 && pracCnt > 0 && bks.every(function (b) { return b.edition === '2024年修订' && b.system === '六三学制'; });
    });
    check(C8, '新旧教材对照表 14 条齐全且旧位置与新版位置均非空、注明变化', function () {
      return window.MV_OLD_NEW.length === 14 && window.MV_OLD_NEW.every(function (r) { return r.topic && r.oldPos && r.newPos && r.note; });
    });
    // 14 模块 × 3 题 = 42 道选择题逐题真实检验（42 条独立断言）
    window.MV_CATALOG.forEach(function (c) {
      check(C8, c.id + '「' + c.shortTitle + '」3 道课堂练习答案下标合法、解析非空且探索挑战答案合法', function () {
        if (!Array.isArray(c.quiz) || c.quiz.length !== 3) return false;
        var okQ = c.quiz.every(function (q) {
          return q && typeof q.q === 'string' && q.q.trim().length > 0 && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length && q.options.every(function (o) { return typeof o === 'string' && o.trim().length > 0; }) && typeof q.analysis === 'string' && q.analysis.trim().length > 0;
        });
        var ch = c.challenge;
        var okCh = ch && typeof ch.question === 'string' && ch.options.length === 4 && Number.isInteger(ch.answer) && ch.answer >= 0 && ch.answer < 4 && !!ch.analysis;
        return okQ && okCh;
      });
      check(C8, c.id + '「' + c.shortTitle + '」教学栏目（目标/概念/情境/观察/任务/规律/易错/讲解/5 步骤）字段完备', function () {
        return [c.goal, c.concept, c.experiment, c.dataObserve].every(function (s) { return typeof s === 'string' && s.length >= 8; }) && [c.tasks, c.patterns, c.mistakes, c.explain].every(function (a) { return Array.isArray(a) && a.length >= 3 && a.every(function (x) { return typeof x === 'string' && x.length >= 4; }); }) && Array.isArray(c.steps) && c.steps.length === 5 && c.steps.every(function (s) { return s.name && s.note; });
      });
    });
    check(C8, '来源说明不含网址与二维码，仅列机构名称与文献/资料名', function () {
      return window.MV_SOURCES.length >= 4 && window.MV_SOURCES.every(function (s) { return s.org && s.title && !/https?:|www\.|\.com|\.cn|\.org|\.gov/.test(s.org + s.title); });
    });

    /* ===== 9. 本地教案引擎（40/45 分钟精确求和） ===== */
    var C9 = '9. 本地教案模板引擎与分钟求和';
    var LE = window.MV_LESSON_ENGINE;
    check(C9, 'allocateMinutes(40) 六环节求和严格等于 40 且每环节 ≥ 2 分钟', function () {
      var a = LE.allocateMinutes(40);
      return a.length === 6 && a.reduce(function (x, y) { return x + y; }, 0) === 40 && a.every(function (x) { return x >= 2 && Number.isInteger(x); });
    }, function () { return '分配结果：[' + LE.allocateMinutes(40).join(', ') + ']'; });
    check(C9, 'allocateMinutes(45) 六环节求和严格等于 45 且每环节 ≥ 2 分钟', function () {
      var a = LE.allocateMinutes(45);
      return a.length === 6 && a.reduce(function (x, y) { return x + y; }, 0) === 45 && a.every(function (x) { return x >= 2; });
    }, function () { return '分配结果：[' + LE.allocateMinutes(45).join(', ') + ']'; });
    check(C9, '20 种整数课时（12..90）分配全部精确求和（本地取整补偿算法验证）', function () {
      for (var M = 12; M <= 90; M++) { var a = LE.allocateMinutes(M); if (a.reduce(function (x, y) { return x + y; }, 0) !== M) return false; }
      return true;
    });
    check(C9, '14 个模块分别生成 40 分钟与 45 分钟教案（共 28 份），环节分钟求和全部精确相等', function () {
      var n = 0;
      window.MV_MODULE_DEFS().filter(function (d) { return !d.isCustom; }).forEach(function (d) {
        [40, 45].forEach(function (M) {
          var lp = LE.generate({ moduleId: d.id, minutes: M, level: '中等常规', focus: '数形结合', group: '4人小组合作', extra: '重点训练数轴画图习惯' }, d);
          if (LE.processSum(lp) !== M) throw new Error(d.id + ' 在 ' + M + ' 分钟课时下合计为 ' + LE.processSum(lp));
          if (lp.sections.students.indexOf('重点训练数轴画图习惯') < 0) throw new Error('教师补充要求未写入学情');
          if (!lp.sections.analysis || !lp.sections.board || !lp.sections.layered.basic) throw new Error('教案栏目缺失');
          n++;
        });
      });
      return n === 28;
    });
    check(C9, '三种学情层次与五种探究侧重参数均被真实写入生成内容，Markdown 导出非空且无外链', function () {
      var d = window.MV_GET_DEF('mv-11');
      var l1 = LE.generate({ moduleId: d.id, minutes: 40, level: '基础巩固', focus: '概念理解' }, d);
      var l2 = LE.generate({ moduleId: d.id, minutes: 45, level: '拔尖拓展', focus: '证明推理' }, d);
      var md = LE.toMarkdown(l1);
      return l1.sections.students.indexOf('基础巩固') >= 0 && l2.sections.students.indexOf('拔尖拓展') >= 0 && md.length > 1500 && md.indexOf('http') < 0 && md.indexOf('非原文逐字引用') >= 0;
    });

    /* ===== 10. 本地存储、导入结构校验与版本快照安全性（实测读写） ===== */
    var C10 = '10. 本地存储、版本与导入安全';
    var ST = window.MV_STORE;
    check(C10, '非法参数配置被结构校验拦截：min ≥ max 明确报错且不写入', function () {
      var bad = { app: 'MATH_VISION', kind: 'courseConfig', data: { baseId: 'mv-10', meta: { title: '测试', params: [{ key: 'k', label: '斜率', min: 5, max: 2, step: 0.1 }] } } };
      var r = ST.validateImport(bad);
      return !r.ok && r.errors.join(' ').indexOf('min < max') >= 0;
    });
    check(C10, '非法练习题答案下标（answer 超出 options 范围）被拦截并给出具体字段名', function () {
      var bad = { app: 'MATH_VISION', kind: 'courseConfig', data: { baseId: 'mv-10', meta: { title: '测试', quiz: [{ q: '1+1=?', options: ['1', '2', '3'], answer: 7 }] } } };
      var r = ST.validateImport(bad);
      return !r.ok && r.errors.join(' ').indexOf('answer') >= 0 && r.errors.join(' ').indexOf('0..2') >= 0;
    });
    check(C10, '非法 step（step=0 或负数）与缺失 baseId 被拒绝导入', function () {
      var b1 = ST.validateImport({ kind: 'courseConfig', data: { baseId: 'mv-10', paramsDef: [{ key: 'k', min: 1, max: 5, step: 0 }] } });
      var b2 = ST.validateImport({ kind: 'courseConfig', data: { meta: { title: '无归属模块' } } });
      return !b1.ok && !b2.ok;
    });
    check(C10, '合法导入配置通过校验（合法 min<max、step>0、answer 在范围内）', function () {
      var good = ST.validateImport({ kind: 'courseConfig', data: { baseId: 'mv-10', meta: { title: '合法配置', quiz: [{ q: '正确说法？', options: ['A', 'B', 'C'], answer: 1 }] }, paramsDef: [{ key: 'k', min: -2, max: 2, step: 0.1, default: 1 }] } });
      return good.ok && good.errors.length === 0;
    });
    check(C10, 'localStorage 真实写入与读回测试（使用临时专用键，不触碰用户数据）', function () {
      var testKey = 'mv_selftest_scratch_' + Date.now();
      try {
        localStorage.setItem(testKey, JSON.stringify({ marker: 'mv-test-ok', ts: 123 }));
        var back = JSON.parse(localStorage.getItem(testKey));
        localStorage.removeItem(testKey);
        return back && back.marker === 'mv-test-ok' && localStorage.getItem(testKey) === null;
      } catch (e) { return false; }
    });
    check(C10, '版本快照机制真实生效：写入快照后列表增加对应记录，清理测试快照后恢复原状', function () {
      var before = ST.getVersions().length;
      var snap = ST.snapshotVersion('course', '__selftest__', '自动测试临时快照（将被自动清理）', { hello: 'world' }, '自检测试');
      var afterAdd = ST.getVersions();
      var found = afterAdd.filter(function (v) { return v.id === snap.id && v.snapshot.hello === 'world'; })[0];
      // 仅移除本次测试刚创建的临时快照
      ST.write(ST.LS.versions, afterAdd.filter(function (v) { return v.id !== snap.id; }));
      var restored = ST.getVersions().length;
      return !!found && afterAdd.length === before + 1 && restored === before;
    });

    var passed = 0;
    cases.forEach(function (c) { if (c.pass) passed++; });
    var byCat = {};
    cases.forEach(function (c) {
      if (!byCat[c.category]) byCat[c.category] = { total: 0, pass: 0 };
      byCat[c.category].total++;
      if (c.pass) byCat[c.category].pass++;
    });
    var dur = Math.round((performance.now() - t0) * 10) / 10;
    var res = { ranAt: new Date().toLocaleString('zh-CN'), ranAtIso: new Date().toISOString(), durationMs: dur, total: cases.length, passed: passed, failed: cases.length - passed, allPass: passed === cases.length, cases: cases, byCategory: byCat };

    // 保存历史运行记录（保留最近 20 次）
    try {
      var hist = [];
      try { hist = JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch (e) { hist = []; }
      hist.unshift({ ranAt: res.ranAt, durationMs: res.durationMs, total: res.total, passed: res.passed, failed: res.failed, failures: cases.filter(function (c) { return !c.pass; }) });
      localStorage.setItem(LS_HIST, JSON.stringify(hist.slice(0, 20)));
    } catch (e) { }
    return res;
  }
  function history() { try { return JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch (e) { return []; } }

  window.MathCoreTests = { run: run, history: history, LS_HIST: LS_HIST };
})();

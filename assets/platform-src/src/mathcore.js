/* MATH VISION 纯数学计算核心：不依赖 DOM/SVG，负责全部模型推导、几何算法与自动测试 */
(function () {
  'use strict';
  var DEG = Math.PI / 180;
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function mod(a, m) { return ((a % m) + m) % m; }
  function cleanZero(v) { return Math.abs(v) < 1e-10 ? 0 : v; }
  function fnum(v, d) {
    if (v == null || !isFinite(v)) return '—';
    d = d == null ? 2 : d;
    var s = Number(v.toFixed(d));
    return String(Object.is(s, -0) ? 0 : s);
  }
  function pt(x, y) { return [x, y]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function scale(a, k) { return [a[0] * k, a[1] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
  function cross(a, b) { return a[0] * b[1] - a[1] * b[0]; }
  function len(a) { return Math.hypot(a[0], a[1]); }
  function dist(a, b) { return len(sub(a, b)); }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function mid(a, b) { return lerp(a, b, 0.5); }
  function polyArea(pts) {
    var s = 0;
    for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(s) / 2;
  }
  function polyCentroid(pts) {
    var x = 0, y = 0;
    pts.forEach(function (p) { x += p[0]; y += p[1]; });
    return [x / pts.length, y / pts.length];
  }
  function angleAt(o, p, q) {
    var u = sub(p, o), v = sub(q, o);
    var lu = len(u), lv = len(v);
    if (lu < 1e-9 || lv < 1e-9) return null;
    return Math.atan2(Math.abs(cross(u, v)), dot(u, v)) / DEG;
  }
  function lineIntersect(p1, p2, p3, p4) {
    var d = cross(sub(p2, p1), sub(p4, p3));
    if (Math.abs(d) < 1e-9) return null;
    var t = cross(sub(p3, p1), sub(p4, p3)) / d;
    return lerp(p1, p2, t);
  }
  function footOnLine(p, a, b) {
    var ab = sub(b, a), l2 = dot(ab, ab);
    if (l2 < 1e-12) return a.slice();
    return add(a, scale(ab, dot(sub(p, a), ab) / l2));
  }
  function reflectPoint(p, a, b) {
    var f = footOnLine(p, a, b);
    return add(f, sub(f, p));
  }
  function circleCircle(c1, r1, c2, r2) {
    var d = dist(c1, c2);
    if (d < 1e-9 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return [];
    var a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h2 = r1 * r1 - a * a;
    if (h2 < -1e-7) return [];
    var h = Math.sqrt(Math.max(0, h2)), u = scale(sub(c2, c1), 1 / d), m = add(c1, scale(u, a)), n = [-u[1], u[0]];
    if (h < 1e-9) return [m];
    return [add(m, scale(n, h)), add(m, scale(n, -h))];
  }

  /* Sutherland–Hodgman 凸多边形裁剪（自动统一绕向），用于全等叠合重合面积 */
  function clipPolygon(subject, clip) {
    var sArea = 0, cArea = 0, i, j;
    for (i = 0; i < subject.length; i++) { var a = subject[i], b = subject[(i + 1) % subject.length]; sArea += cross(a, b); }
    for (j = 0; j < clip.length; j++) { var c1 = clip[j], c2 = clip[(j + 1) % clip.length]; cArea += cross(c1, c2); }
    var out = subject.slice();
    if (sArea < 0) out.reverse();
    var cl = clip.slice();
    if (cArea < 0) cl.reverse();
    function inside(p, e1, e2) { return cross(sub(e2, e1), sub(p, e1)) >= -1e-9; }
    function intersect(s, e, e1, e2) { return lineIntersect(s, e, e1, e2) || mid(s, e); }
    for (j = 0; j < cl.length; j++) {
      var A = cl[j], B = cl[(j + 1) % cl.length], input = out;
      out = [];
      if (!input.length) break;
      var prev = input[input.length - 1];
      for (i = 0; i < input.length; i++) {
        var cur = input[i];
        if (inside(cur, A, B)) {
          if (!inside(prev, A, B)) out.push(intersect(prev, cur, A, B));
          out.push(cur);
        } else if (inside(prev, A, B)) out.push(intersect(prev, cur, A, B));
        prev = cur;
      }
    }
    return out;
  }

  function triInfo(A, B, C) {
    var area2 = cross(sub(B, A), sub(C, A));
    var ab = dist(A, B), bc = dist(B, cFix(C)), ca = dist(C, A);
    var scaleMax = Math.max(ab, bc, ca, 1);
    var degenerate = Math.abs(area2) < 1e-4 * scaleMax * scaleMax || ab < 1e-6 || bc < 1e-6 || ca < 1e-6;
    var per = ab + bc + ca, area = Math.abs(area2) / 2;
    if (degenerate) return { A: A, B: B, C: C, a: bc, b: ca, c: ab, area: area, perimeter: per, degenerate: true, angles: { A: null, B: null, C: null }, exterior: { A: null, B: null, C: null }, angleKind: '退化（三点共线）', sideKind: '不构成三角形', maxAngle: null };
    var angA = angleAt(A, B, C), angB = angleAt(B, A, C), angC = angleAt(C, A, B);
    var mx = Math.max(angA, angB, angC);
    var angleKind = mx > 90.001 ? '钝角三角形' : mx > 89.999 ? '直角三角形' : '锐角三角形';
    var eq = (Math.abs(ab - bc) < 1e-6 * scaleMax), ef = (Math.abs(bc - ca) < 1e-6 * scaleMax);
    var sideKind = eq && ef ? '等边三角形' : (eq || ef || Math.abs(ca - ab) < 1e-6 * scaleMax) ? '等腰三角形' : '不等边三角形';
    return {
      A: A, B: B, C: C, a: bc, b: ca, c: ab, area: area, perimeter: per, degenerate: false,
      angles: { A: angA, B: angB, C: angC }, exterior: { A: 180 - angA, B: 180 - angB, C: 180 - angC },
      sumAngle: angA + angB + angC, angleKind: angleKind, sideKind: sideKind, maxAngle: mx,
      midAB: mid(A, B), midBC: mid(B, C), midCA: mid(C, A),
      footA: footOnLine(A, B, C), footB: footOnLine(B, A, C), footC: footOnLine(C, A, B)
    };
  }
  function cFix(x) { return x; }

  /* 1. 数轴与绝对值 */
  function modelNumline(s) {
    var a = Number(s.x) || 0, opp = -a, absA = Math.abs(a), sum = cleanZero(a + opp);
    return { x: a, opp: opp, absA: absA, sum: sum, distO: absA, distAtoOpp: 2 * absA, midPt: (a + opp) / 2, isZero: Math.abs(a) < 1e-9, isPos: a > 1e-9, isNeg: a < -1e-9 };
  }

  /* 2. 一元一次方程与天平 */
  function exprVal(e, x) { return e.k * x + e.m; }
  function modelBalance(s) {
    var L = s.L, R = s.R;
    var solType = 'unique', solX = null;
    if (Math.abs(L.k - R.k) > 1e-9) { solType = 'unique'; solX = (R.m - L.m) / (L.k - R.k); }
    else solType = Math.abs(L.m - R.m) < 1e-9 ? 'identity' : 'inconsistent';
    var vl = exprVal(L, s.xTrial), vr = exprVal(R, s.xTrial), diff = vl - vr;
    var tilt = clamp(diff * 2.2, -13, 13);
    return { L: L, R: R, vl: vl, vr: vr, diff: diff, tilt: tilt, balanced: Math.abs(diff) < 1e-6, solType: solType, solX: solX, solText: solType === 'unique' ? 'x = ' + fnum(solX, 3) : solType === 'identity' ? '任意实数（恒等）' : '无解（矛盾）' };
  }

  /* 3. 三线八角 */
  function modelParallel(s) {
    var a1 = Number(s.alpha1) || 0, a2 = s.lockParallel ? a1 : a1 + (Number(s.delta) || 0), phi = Number(s.phi) || 62;
    var v1 = phi - a1, v2 = phi - a2;
    // 左上、右下为 180-(φ-α)，右上、左下为 (φ-α)（α、φ 均为数学方向角，射线 φ 向上）
    var top1 = { 1: 180 - v1, 2: v1, 3: v1, 4: 180 - v1 };
    var bot = { 5: 180 - v2, 6: v2, 7: v2, 8: 180 - v2 };
    var angles = { 1: top1[1], 2: top1[2], 3: top1[3], 4: top1[4], 5: bot[5], 6: bot[6], 7: bot[7], 8: bot[8] };
    var groups = {
      corresponding: [[1, 5], [2, 6], [3, 7], [4, 8]],
      alternate: [[3, 6], [4, 5]],
      interior: [[3, 5], [4, 6]],
      vertical1: [[1, 4], [2, 3]]
    };
    var parallel = Math.abs(a1 - a2) < 1e-6 || Math.abs(mod(a1 - a2, 180)) < 1e-6;
    // 非平行时求两直线精确交点：线1过原点方向 (cos a1, sin a1)，线2过 (0, -3.2) 方向 (cos a2, sin a2)
    var P1 = [0, 0], P2 = [0, -3.2];
    var u1 = [Math.cos(a1 * DEG), Math.sin(a1 * DEG)], u2 = [Math.cos(a2 * DEG), Math.sin(a2 * DEG)];
    var crossPt = lineIntersect(P1, add(P1, u1), P2, add(P2, u2));
    return {
      alpha1: a1, alpha2: a2, phi: phi, delta: parallel ? 0 : a2 - a1, parallel: parallel,
      angles: angles, groups: groups,
      corrOK: groups.corresponding.every(function (pr) { return Math.abs(angles[pr[0]] - angles[pr[1]]) < 1e-6; }),
      altOK: groups.alternate.every(function (pr) { return Math.abs(angles[pr[0]] - angles[pr[1]]) < 1e-6; }),
      intOK: groups.interior.every(function (pr) { return Math.abs(angles[pr[0]] + angles[pr[1]] - 180) < 1e-6; }),
      crossPt: crossPt, P1: P1, P2: P2, u1: u1, u2: u2,
      uT: [Math.cos(phi * DEG), Math.sin(phi * DEG)]
    };
  }

  /* 4. 坐标系与平移 */
  function quadInfo(x, y) {
    var eps = 1e-7;
    if (Math.abs(x) < eps && Math.abs(y) < eps) return { zone: '原点 O', sign: '(0, 0)', inQuad: false };
    if (Math.abs(y) < eps) return { zone: x > 0 ? 'x 轴正半轴' : 'x 轴负半轴', sign: '(' + fnum(x) + ', 0)', inQuad: false };
    if (Math.abs(x) < eps) return { zone: y > 0 ? 'y 轴正半轴' : 'y 轴负半轴', sign: '(0, ' + fnum(y) + ')', inQuad: false };
    var q = x > 0 ? (y > 0 ? 1 : 4) : (y > 0 ? 2 : 3);
    return { zone: ['', '第一象限', '第二象限', '第三象限', '第四象限'][q], sign: '(' + (x > 0 ? '+' : '−') + '|' + (y > 0 ? '+' : '−') + ')', inQuad: true, q: q };
  }
  function modelCoord(s) {
    var px = Number(s.px), py = Number(s.py);
    var poly = (s.poly || [[-2, -1], [1, -1], [-0.5, 2]]).map(function (p) { return [Number(p[0]), Number(p[1])]; });
    var dx = Number(s.dx) || 0, dy = Number(s.dy) || 0;
    var moved = poly.map(function (p) { return [p[0] + dx, p[1] + dy]; });
    var lens = poly.map(function (p, i) { return dist(p, moved[i]); });
    return { px: px, py: py, pInfo: quadInfo(px, py), poly: poly, moved: moved, dx: dx, dy: dy, shiftLen: Math.hypot(dx, dy), movedInfo: moved.map(function (p) { return quadInfo(p[0], p[1]); }), corrLens: lens };
  }

  /* 5. 二元一次方程组 */
  function modelSys2(s) {
    var a1 = Number(s.a1) || 0, b1 = Number(s.b1) || 0, c1 = Number(s.c1) || 0;
    var a2 = Number(s.a2) || 0, b2 = Number(s.b2) || 0, c2 = Number(s.c2) || 0;
    var valid1 = Math.hypot(a1, b1) > 1e-9, valid2 = Math.hypot(a2, b2) > 1e-9;
    var D = a1 * b2 - a2 * b1;
    var Dx = c1 * b2 - c2 * b1, Ds = a1 * c2 - a2 * c1;
    var relation = 'invalid', sol = null;
    if (valid1 && valid2) {
      if (Math.abs(D) > 1e-8) { relation = 'intersect'; sol = { x: Dx / D, y: Ds / D }; }
      else {
        var r = c1 * b2 - c2 * b1, r2 = a1 * c2 - a2 * c1;
        if (Math.abs(r) < 1e-8 && Math.abs(r2) < 1e-8) relation = 'coincident';
        else relation = 'parallel';
      }
    }
    var px = Number(s.px) || 0, py = Number(s.py) || 0;
    if (Math.abs(b1) > 1e-9) py = (c1 - a1 * px) / b1;
    else px = valid1 ? c1 / a1 : px;
    var r1 = a1 * px + b1 * py - c1, r2 = a2 * px + b2 * py - c2;

    // 代入消元与加减消元步骤（真实数值）
    var subst = [], elim = [];
    if (relation === 'intersect' && sol) {
      if (Math.abs(b1) > 1e-9) {
        var ky = -a1 / b1, my = c1 / b1;
        subst.push('由方程①解出 y = ' + (Math.abs(ky - 1) < 1e-9 ? '' : Math.abs(ky + 1) < 1e-9 ? '−' : fnum(ky, 3)) + 'x' + (my >= 0 ? ' + ' : ' − ') + fnum(Math.abs(my), 3));
        var A2 = a2 + b2 * ky, C2 = c2 - b2 * my;
        subst.push('代入②化简：' + fnum(A2, 3) + 'x = ' + fnum(C2, 3) + '（代入后的整理结果）');
        subst.push('解得 x = ' + fnum(sol.x, 4) + '，回代得 y = ' + fnum(sol.y, 4));
      } else {
        subst.push('方程①为 ' + fnum(a1, 2) + 'x = ' + fnum(c1, 2) + '，直接得 x = ' + fnum(sol.x, 4));
        subst.push('把 x 代入②：' + fnum(b2, 2) + 'y = ' + fnum(c2 - a2 * sol.x, 4) + ' → y = ' + fnum(sol.y, 4));
      }
      var factor = Math.abs(a1) > 1e-9 ? (-a2 / a1) : 1;
      var eyB = b2 + factor * b1, eyC = c2 + factor * c1;
      elim.push('将方程①×(' + fnum(factor, 3) + ') 后与方程②相加（加减消元消去 x）：');
      elim.push(fnum(eyB, 4) + 'y = ' + fnum(eyC, 4) + ' → y = ' + fnum(sol.y, 4) + '，再代回得 x = ' + fnum(sol.x, 4));
    } else if (relation === 'parallel') {
      elim.push('消元后出现矛盾等式（如 0 = 非零数），说明原方程组无解（两线平行）。');
      subst.push('代入消元同样得到不含未知数的矛盾等式，故无解。');
    } else if (relation === 'coincident') {
      elim.push('消元后出现 0 = 0 恒等式，说明两方程同解（两线重合），方程组有无数组解。');
      subst.push('方程②与方程①等价，可任取满足①的 x 得到对应的 y，解有无数组。');
    } else {
      elim.push('方程系数不完整（不能同时为 0=0），请检查 a、b 系数输入。');
      subst.push('—');
    }
    return { a1: a1, b1: b1, c1: c1, a2: a2, b2: b2, c2: c2, D: D, Ds: Ds, Dx: Dx, relation: relation, sol: sol, px: px, py: py, r1: r1, r2: r2, subst: subst, elim: elim };
  }

  /* 6. 三角形内角、外角与三线 */
  function modelTriang(s) {
    var A = s.A.slice(), B = s.B.slice(), C = s.C.slice();
    var info = triInfo(A, B, C);
    var which = s.extVertex || 'C';
    var extOther = which === 'A' ? ['B', 'C'] : which === 'B' ? ['A', 'C'] : ['A', 'B'];
    var angBis = null;
    if (!info.degenerate) {
      var u = sub(B, A), v = sub(C, A), lu = len(u), lv = len(v);
      var dir = add(scale(u, 1 / lu), scale(v, 1 / lv));
      var bPt = lineIntersect(A, add(A, dir), B, C);
      var sideLenBC = info.a, midM = mid(B, C);
      // 角平分线分对边比例（仅作探索读数，标明非本节定理）
      var BD = dist(B, bPt || B), DC = dist(bPt || C, C);
      angBis = { hit: bPt, AD: dist(A, bPt || A), BD: BD, DC: DC, ratioABAC: dist(A, B) / dist(A, C), ratioBDDC: DC > 1e-9 ? BD / DC : null, half: info.angles.A / 2 };
    }
    return Object.assign({}, info, {
      extVertex: which, extOther: extOther,
      extVal: info.exterior[which], adjSum: info.degenerate ? null : info.angles[extOther[0]] + info.angles[extOther[1]],
      extCompareOK: info.degenerate ? null : Math.abs(info.exterior[which] - (info.angles[extOther[0]] + info.angles[extOther[1]])) < 1e-7,
      bis: angBis
    });
  }

  /* 7. 全等与判定 */
  function transformPts(pts, tx, ty, rotDeg, flip) {
    var G = polyCentroid(pts), r = (rotDeg || 0) * DEG, c = Math.cos(r), sn = Math.sin(r);
    return pts.map(function (p) {
      var x = p[0] - G[0], y = p[1] - G[1];
      if (flip) x = -x;
      return [G[0] + tx + x * c - y * sn, G[1] + ty + x * sn + y * c];
    });
  }
  function modelCong(s) {
    var T1 = (s.t1 || [[-1.2, -1], [1.8, -1], [0.2, 2.1]]).map(function (p) { return p.slice(); });
    var T2 = transformPts(T1, s.tx || 0, s.ty || 0, s.rot || 0, !!s.flip);
    var inter = clipPolygon(T2, T1);
    var iArea = polyArea(inter), refArea = polyArea(T1);
    var ratio = refArea > 1e-9 ? clamp(iArea / refArea, 0, 1) : 0;
    // SSA: A=(0,0), AC=b along ray at angle alpha, 圆心 C 半径 r 与射线 AB (正 x 轴方向) 的交点
    var alpha = Number(s.ssaAlpha) || 38, b = Number(s.ssaB) || 3.6, r = Number(s.ssaR) || 2.6;
    var C = [b * Math.cos(alpha * DEG), b * Math.sin(alpha * DEG)];
    var proj = b * Math.cos(alpha * DEG), h = b * Math.sin(alpha * DEG), disc = r * r - h * h;
    var xs = [];
    if (disc >= -1e-9) {
      var hd = Math.sqrt(Math.max(0, disc));
      if (hd < 1e-5) {
        if (proj > 1e-6) xs.push(proj);
      } else {
        if (proj - hd > 1e-6) xs.push(proj - hd);
        if (proj + hd > 1e-6) xs.push(proj + hd);
      }
    }
    var ssaTris = xs.map(function (x) { return triInfo([0, 0], [x, 0], C); });
    var kAAA = Number(s.aaaK) || 1.5;
    var AAA1 = [[0, 0], [3, 0], [0.9, 2.4]], AAA2 = transformPts(AAA1, 0, 0, 0, false).map(function (p) { return scale(p, kAAA); });
    var sssAB = Number(s.sssAB) || 3.8, sssAC = Number(s.sssAC) || 3.1, sssBC = Number(s.sssBC) || 2.9;
    var sssPts = circleCircle([0, 0], sssAC, [sssAB, 0], sssBC);
    var sssC = sssPts.length ? sssPts[0] : [0, 0];
    var sssOK = sssAB < sssAC + sssBC && Math.abs(sssAC - sssBC) < sssAB;
    return {
      T1: T1, T2: T2, overlapArea: iArea, refArea: refArea, overlapPct: ratio * 100, congruentNow: ratio > 0.99999,
      ssa: { alpha: alpha, b: b, r: r, C: C, xs: xs, tris: ssaTris, hasTwo: xs.length === 2 && Math.abs(xs[0] - xs[1]) > 1e-4, notCongruent: xs.length === 2 && Math.abs(xs[0] - xs[1]) > 1e-4 && triInfo([0, 0], [xs[0], 0], C).c !== triInfo([0, 0], [xs[1], 0], C).c },
      aaa: { T1: AAA1, T2: AAA2, k: kAAA },
      sss: { AB: sssAB, AC: sssAC, BC: sssBC, C: sssC, valid: sssOK }
    };
  }

  /* 8. 轴对称与最短路径 */
  function modelSym(s) {
    var axisC = [Number(s.axX) || 0, Number(s.axY) || 0], ang = (Number(s.axDeg) != null ? Number(s.axDeg) : 90) * DEG;
    var u = [Math.cos(ang), Math.sin(ang)], p1 = sub(axisC, scale(u, 20)), p2 = add(axisC, scale(u, 20));
    var poly = (s.poly || [[-3.2, 1.2], [-1.6, 3], [-1.2, -0.4], [-3.4, -1.5]]).map(function (p) { return p.slice(); });
    var refl = poly.map(function (p) { return reflectPoint(p, p1, p2); });
    var pairs = poly.map(function (p, i) { return { p: p, q: refl[i], dToAxis: dist(p, footOnLine(p, p1, p2)), foot: footOnLine(p, p1, p2) }; });
    var A = (s.A || [-2.8, 2.6]).slice(), B = (s.B || [2.6, 2.2]).slice(), Px = Number(s.px);
    // 对称轴/河岸直线 l 默认为 x 轴 y = lY
    var lY = Number(s.lY) || 0;
    if (!isFinite(Px)) Px = -1.2;
    var P = [Px, lY];
    var Aref = reflectPoint(A, [-20, lY], [20, lY]);
    var opt = lineIntersect(Aref, B, [-30, lY], [30, lY]);
    var sameSide = (A[1] - lY) * (B[1] - lY) >= 0;
    var directP = lineIntersect(A, B, [-30, lY], [30, lY]);
    var bestP = sameSide ? opt : directP;
    var PA = dist(P, A), PB = dist(P, B), sumNow = PA + PB;
    var bestSum = dist(Aref, B);
    var bestPA = bestP ? dist(bestP, A) : null, bestPB = bestP ? dist(bestP, B) : null;
    return {
      axisC: axisC, axDeg: Number(s.axDeg) != null ? Number(s.axDeg) : 90, p1: p1, p2: p2, u: u,
      poly: poly, refl: refl, pairs: pairs,
      A: A, B: B, P: P, lY: lY, Aref: Aref, sameSide: sameSide,
      bestP: bestP, PA: PA, PB: PB, sum: sumNow, bestSum: sameSide ? bestSum : (bestP ? dist(A, bestP) + dist(B, bestP) : null),
      bestPA: bestPA, bestPB: bestPB, gap: (sameSide ? bestSum : (bestP ? dist(A, bestP) + dist(B, bestP) : sumNow)) != null ? sumNow - (sameSide ? bestSum : dist(A, bestP) + dist(B, bestP)) : null,
      pathProgress: s.pathT != null ? clamp(s.pathT, 0, 1) : 0
    };
  }

  /* 9. 勾股定理与逆定理（含刚性弦图插值） */
  // 刚体插值：直角顶点 R 平移 + 绕 R 旋转最短角度，腿 a、b 长与直角严格恒定
  function lerpAngle(a, b, t) {
    var d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * t;
  }
  function matchRigidTri(src, dst) {
    var perms = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [0, 2, 1], [2, 1, 0], [1, 0, 2]], best = null, bestErr = Infinity;
    var srcSign = (src[1][0] - src[0][0]) * (src[2][1] - src[0][1]) - (src[1][1] - src[0][1]) * (src[2][0] - src[0][0]);
    perms.forEach(function (pm) {
      var cand = [dst[pm[0]], dst[pm[1]], dst[pm[2]]];
      var candSign = (cand[1][0] - cand[0][0]) * (cand[2][1] - cand[0][1]) - (cand[1][1] - cand[0][1]) * (cand[2][0] - cand[0][0]);
      if (srcSign * candSign <= 0) return;
      var ds = [dist(src[0], src[1]), dist(src[1], src[2]), dist(src[2], src[0])];
      var cs = [dist(cand[0], cand[1]), dist(cand[1], cand[2]), dist(cand[2], cand[0])];
      var err = Math.abs(ds[0] - cs[0]) + Math.abs(ds[1] - cs[1]) + Math.abs(ds[2] - cs[2]);
      if (err < bestErr) { bestErr = err; best = cand; }
    });
    return best || dst;
  }
  function rigidInterp(src, dstMatched, t) {
    var e = t * t * (3 - 2 * t);
    var a = dist(src[0], src[1]), b = dist(src[0], src[2]);
    var thS = Math.atan2(src[1][1] - src[0][1], src[1][0] - src[0][0]);
    var thD = Math.atan2(dstMatched[1][1] - dstMatched[0][1], dstMatched[1][0] - dstMatched[0][0]);
    var thB0 = Math.atan2(src[2][1] - src[0][1], src[2][0] - src[0][0]);
    var relB = thB0 - thS; // 恒为 ±π/2
    var th = lerpAngle(thS, thD, e);
    var x0 = src[0][0] + (dstMatched[0][0] - src[0][0]) * e, y0 = src[0][1] + (dstMatched[0][1] - src[0][1]) * e;
    return [
      [x0, y0],
      [x0 + a * Math.cos(th), y0 + a * Math.sin(th)],
      [x0 + b * Math.cos(th + relB), y0 + b * Math.sin(th + relB)]
    ];
  }
  // 四个外框角的统一顺序：右下(0)、右上(1)、左上(2)、左下(3)
  function puzzleStartEnd(a, b) {
    var L = a + b;
    // 起点（t=0）：左下角 b×b 正方形 + 右上角 a×a 正方形，其余四个三角形互不重叠；顶点顺序均为 [R, U_a, U_b]
    var start = [
      [[b, 0], [L, 0], [b, b]],
      [[L, b], [b, b], [L, 0]],
      [[0, L], [0, b], [b, L]],
      [[b, b], [b, L], [0, b]]
    ];
    // 终点（t=1）：四个角围出内斜正方形（顶点 [[a,0],[L,a],[b,L],[0,b]]），同样 [R, U_a, U_b]
    var end = [
      [[L, 0], [L, a], [a, 0]],
      [[L, L], [b, L], [L, a]],
      [[0, L], [0, b], [b, L]],
      [[0, 0], [a, 0], [0, b]]
    ];
    // 按配对 [0->0, 1->1, 2->2, 3->3] 直接为同构直角三角形一一对应（均满足 P1 距 R 为 a、P2 距 R 为 b 且同向）
    var dest = start.map(function (st, i) { return matchRigidTri(st, end[i]); });
    return { start: start, end: end, dest: dest };
  }
  function modelPyth(s) {
    var a = Math.max(0.2, Number(s.a) || 3), b = Math.max(0.2, Number(s.b) || 4), c = Math.sqrt(a * a + b * b), L = a + b;
    var C = [0, 0], A = [a, 0], B = [0, b];
    var sqA = [[0, 0], [a, 0], [a, -a], [0, -a]];
    var sqB = [[0, 0], [0, b], [-b, b], [-b, 0]];
    var sqC = [[a, 0], [0, b], [b, a + b], [a + b, a]];
    var se = puzzleStartEnd(a, b);
    var ptT = clamp(Number(s.puzzleT) || 0, 0, 1);
    var curTris = se.start.map(function (st, i) {
      return ptT >= 1 ? se.end[i].map(function (q) { return q.slice(); }) : (ptT <= 0 ? st.map(function (q) { return q.slice(); }) : rigidInterp(st, se.dest[i], ptT));
    });
    var triAreaEach = a * b / 2, covered = 4 * triAreaEach;
    var voidA = { area: a * a, label: '剩余小正方形面积 a² + b²' }, voidB = { area: c * c, label: '内斜正方形面积 c²' };
    var innerSqB = [[a, 0], [L, a], [b, L], [0, b]];
    var hX0 = 0, hY0 = 0, hX1 = L, hY1 = L;
    for (var ti = 1; ti < 20; ti++) {
      var tq = ti / 20;
      se.start.forEach(function (st, i) {
        var tr = rigidInterp(st, se.dest[i], tq);
        tr.forEach(function (q) { hX0 = Math.min(hX0, q[0]); hY0 = Math.min(hY0, q[1]); hX1 = Math.max(hX1, q[0]); hY1 = Math.max(hY1, q[1]); });
      });
    }
    var puzzleHull = [hX0, hY0, hX1, hY1];

    // 逆定理
    var u = Number(s.u), v = Number(s.v), w = Number(s.w);
    var sides = [u, v, w];
    var validNums = sides.every(function (x) { return isFinite(x) && x > 0; });
    var sorted = sides.slice().sort(function (x, y) { return x - y; });
    var maxSide = sorted[2], s1 = sorted[0], s2 = sorted[1];
    var triIneq = validNums && (s1 + s2 > maxSide + 1e-9);
    var triVerts = null, invKind = '输入无效';
    var cSq = maxSide * maxSide, abSq = s1 * s1 + s2 * s2, maxAng = null;
    if (!validNums) invKind = '边长必须为正数';
    else if (!triIneq) invKind = s1 + s2 === maxSide ? '两短边之和等于最长边：三点共线，不能构成三角形' : '两短边之和小于最长边：不能构成三角形';
    else {
      var px = (u * u + v * v - w * w) / (2 * v), py2 = u * u - px * px;
      var py = Math.sqrt(Math.max(0, py2));
      triVerts = [[0, 0], [v, 0], [px, py]];
      maxAng = angleAt([px, py], [0, 0], [v, 0]);
      var diffSq = abSq - cSq;
      if (Math.abs(diffSq) < 1e-6) invKind = '直角三角形（满足 a²+b²=c²）';
      else if (diffSq > 0) invKind = '锐角三角形（最大边平方小于两短边平方和）';
      else invKind = '钝角三角形（最大边平方大于两短边平方和）';
    }
    return {
      a: a, b: b, c: c, a2: a * a, b2: b * b, c2: c * c, L: L, triA: A, triB: B, triC: C,
      sqA: sqA, sqB: sqB, sqC: sqC, startTris: se.start, endTris: se.end, innerSqB: innerSqB, curTris: curTris, ptT: ptT, coveredArea: covered, totalArea: L * L, puzzleHull: puzzleHull,
      inv: { u: u, v: v, w: w, s1: s1, s2: s2, maxSide: maxSide, triIneq: triIneq, validNums: validNums, verts: triVerts, kind: invKind, cSq: cSq, abSq: abSq, maxAngle: triIneq ? Math.max(angleAt(triVerts[0], triVerts[1], triVerts[2]), angleAt(triVerts[1], triVerts[0], triVerts[2]), angleAt(triVerts[2], triVerts[0], triVerts[1])) : null }
    };
  }

  /* 10. 一次函数 */
  function modelLinear(s) {
    var k = Number(s.k), b = Number(s.b), k2 = Number(s.k2) || 0, b2 = Number(s.b2) || 0;
    var isLinear = Math.abs(k) > 1e-9;
    var kind = !isLinear ? '常值函数 y = ' + fnum(b) + '（非一次函数）' : Math.abs(b) < 1e-9 ? '正比例函数（特殊的一次函数）' : '一次函数';
    var mono = k > 1e-9 ? 'y 随 x 增大而增大' : k < -1e-9 ? 'y 随 x 增大而减小' : 'y 恒等于 b（无增减变化）';
    var xInt = Math.abs(k) > 1e-9 ? -b / k : null;
    var rel2 = !s.showSecond ? 'none' : Math.abs(k - k2) < 1e-7 ? (Math.abs(b - b2) < 1e-7 ? 'same' : 'parallel') : 'intersect';
    var int2 = rel2 === 'intersect' ? { x: (b2 - b) / (k - k2), y: k * (b2 - b) / (k - k2) + b } : null;
    var steep = Math.abs(k);
    var quadStr;
    if (!isLinear) quadStr = b > 0 ? '平行于 x 轴且在上方（只过第一、二象限）' : b < 0 ? '平行于 x 轴且在下方（只过第三、四象限）' : '与 x 轴重合';
    else if (k > 0 && b > 0) quadStr = '经过第一、二、三象限';
    else if (k > 0 && b < 0) quadStr = '经过第一、三、四象限';
    else if (k > 0 && Math.abs(b) < 1e-9) quadStr = '经过原点与第一、三象限';
    else if (k < 0 && b > 0) quadStr = '经过第一、二、四象限';
    else if (k < 0 && b < 0) quadStr = '经过第二、三、四象限';
    else quadStr = '经过原点与第二、四象限';
    return { k: k, b: b, k2: k2, b2: b2, isLinear: isLinear, kind: kind, mono: mono, yInt: b, xInt: xInt, quadStr: quadStr, steep: steep, rel2: rel2, int2: int2 };
  }

  /* 11. 二次函数 */
  function modelQuad(s) {
    var a = Number(s.a), b = Number(s.b), c = Number(s.c);
    var isQuad = Math.abs(a) > 1e-9;
    var disc = b * b - 4 * a * c;
    var h = isQuad ? -b / (2 * a) : null, k = isQuad ? a * h * h + b * h + c : null;
    var rootInfo = '—', roots = [], tangency = false;
    if (isQuad) {
      if (disc > 1e-9) { var r = Math.sqrt(disc); roots = [(-b - r) / (2 * a), (-b + r) / (2 * a)]; rootInfo = '2 个交点：x₁=' + fnum(roots[0], 3) + '，x₂=' + fnum(roots[1], 3); }
      else if (Math.abs(disc) <= 1e-9) { roots = [-b / (2 * a)]; tangency = true; rootInfo = '1 个公共点（相切）：x = ' + fnum(roots[0], 3); }
      else { rootInfo = '无公共点（Δ<0，无实数根）'; }
    } else {
      if (Math.abs(b) > 1e-9) { roots = [-c / b]; rootInfo = '退化为直线，与 x 轴交于 x = ' + fnum(roots[0], 3); }
      else rootInfo = c === 0 ? '退化直线与 x 轴重合' : '退化水平直线与 x 轴平行（无交点）';
    }
    var mono = !isQuad ? (b > 0 ? '沿 x 增大而增大（一次）' : b < 0 ? '沿 x 增大而减小（一次）' : '水平常值') : a > 0 ? '对称轴左侧 y 随 x 增大而减小，右侧随 x 增大而增大' : '对称轴左侧 y 随 x 增大而增大，右侧随 x 增大而减小';
    return {
      a: a, b: b, c: c, isQuad: isQuad, disc: disc, h: h, k: k, extrema: !isQuad ? '无最值（退化直线）' : a > 0 ? '最小值 k = ' + fnum(k, 3) : '最大值 k = ' + fnum(k, 3),
      open: !isQuad ? '不开口（a=0，非二次函数）' : a > 0 ? '向上开口（开口窄宽随 |a| 增大变窄）' : '向下开口',
      mono: mono, rootInfo: rootInfo, roots: roots, tangency: tangency, yInt: [0, c],
      a2: isFinite(Number(s.a2)) && s.a2 != null ? Number(s.a2) : a,
      b2: isFinite(Number(s.b2)) && s.b2 != null ? Number(s.b2) : b,
      c2: isFinite(Number(s.c2)) && s.c2 != null ? Number(s.c2) : c
    };
  }

  /* 12. 圆与直线（纯数学验证） */
  function circleArcAndAngles(aDeg, bDeg, cDeg) {
    var s = mod(bDeg - aDeg, 360), arc = s, start = aDeg;
    if (mod(cDeg - aDeg, 360) < s) { start = bDeg; arc = mod(aDeg - bDeg, 360); }
    if (arc < 1e-9) arc = 360;
    var central = arc, inscribed = arc / 2;
    var Pt = function (d) { return [Math.cos(d * DEG), Math.sin(d * DEG)]; };
    var A = Pt(aDeg), B = Pt(bDeg), C = Pt(cDeg);
    var realInscribed = angleAt(C, A, B);
    var pos = cross(sub(A, C), sub(B, C));
    return { arc: arc, start: start, central: central, inscribed: inscribed, realInscribed: realInscribed, chordRatio: dist(A, B), onMajor: Math.abs(inscribed - realInscribed) < 1e-6, posCross: pos, Cpt: C, Apt: A, Bpt: B };
  }
  function modelCircleM(s) {
    var R = Math.max(0.5, Number(s.r) || 2.5), d = Math.max(0, Number(s.d) || 0);
    var exactRel = Math.abs(d - R) < 1e-6 ? '相切' : d < R ? '相交' : '相离';
    var count = exactRel === '相切' ? 1 : exactRel === '相交' ? 2 : 0;
    var halfChord = d < R ? Math.sqrt(Math.max(0, R * R - d * d)) : 0;
    var chLen = 2 * halfChord;
    var cAng = circleArcAndAngles(s.aDeg != null ? Number(s.aDeg) : 205, s.bDeg != null ? Number(s.bDeg) : 335, s.cDeg != null ? Number(s.cDeg) : 100);
    var dDeg = s.dDeg != null ? Number(s.dDeg) : 45, CD = Pt2(dDeg), cA = Pt2(s.aDeg != null ? Number(s.aDeg) : 205), cB = Pt2(s.bDeg != null ? Number(s.bDeg) : 335);
    var otherAng = angleAt(CD, cA, cB);
    var sideC = cross(sub(cA, Pt2(s.cDeg != null ? Number(s.cDeg) : 100)), sub(cB, Pt2(s.cDeg != null ? Number(s.cDeg) : 100)));
    var sideD = cross(sub(cA, CD), sub(cB, CD));
    var sameSide = sideC * sideD > 0;
    var Cv = cAng.Cpt, distOrigin = Math.sqrt(Cv[0] * Cv[0] + Cv[1] * Cv[1]);
    var posLabel = Math.abs(distOrigin - 1) < 1e-6 ? '边上' : (distOrigin < 1 ? '内部' : '外部');
    return {
      r: R, d: d, diff: d - R, rel: exactRel, count: count, chordLen: chLen, halfChord: halfChord, angleRad: ((s.lAngle || 25) * DEG), normalDeg: s.lAngle != null ? Number(s.lAngle) : 25,
      circle: Object.assign({}, cAng, { position: posLabel, dDeg: dDeg, otherInscribed: otherAng, dSameSide: sameSide, suppSum: cAng.realInscribed + otherAng, inscribedSame: sameSide && Math.abs(cAng.realInscribed - otherAng) < 1e-4 })
    };
  }
  function Pt2(d) { return [Math.cos(d * DEG), Math.sin(d * DEG)]; }

  /* 13. 相似与位似 */
  function modelHomo(s) {
    var O = (s.O || [-1.5, -1]).slice(), pts = (s.tri || [[0.2, 0.2], [2.6, 0.4], [1.2, 2.4]]).map(function (p) { return p.slice(); });
    var k = Number(s.k);
    var img = pts.map(function (p) { return [O[0] + k * (p[0] - O[0]), O[1] + k * (p[1] - O[1])]; });
    var t0 = triInfo(pts[0], pts[1], pts[2]), t1 = triInfo(img[0], img[1], img[2]);
    var ratio = Math.abs(k);
    var edgesParallel = [0, 1, 2].every(function (i) {
      var j = (i + 1) % 3, e1 = sub(pts[j], pts[i]), e2 = sub(img[j], img[i]);
      return len(e1) < 1e-9 || len(e2) < 1e-9 || Math.abs(cross(e1, e2)) < 1e-7 * len(e1) * len(e2);
    });
    var linesThroughO = pts.every(function (p, i) {
      var v1 = sub(p, O), v2 = sub(img[i], O);
      return Math.abs(cross(v1, v2)) < 1e-7 * Math.max(1, len(v1) * len(v2));
    });
    return {
      O: O, pts: pts, img: img, k: k, degenerate: Math.abs(k) < 1e-9 || t0.degenerate,
      simRatio: k === 0 ? null : ratio, perimRatio: k === 0 ? null : (t0.perimeter > 0 ? t1.perimeter / t0.perimeter : ratio),
      areaRatio: k === 0 ? null : (t0.area > 0 ? t1.area / t0.area : k * k), k2: k * k,
      origArea: t0.area, imgArea: t1.area, origPerim: t0.perimeter, imgPerim: t1.perimeter,
      edgesParallel: edgesParallel, linesThroughO: linesThroughO, t0: t0, t1: t1
    };
  }

  /* 14. 概率与频率（固定种子、前缀可复现） */
  function makeRng(seed) {
    var a = (Number(seed) >>> 0) || 2024;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var RNG_CACHE = { seed: null, gen: null, vals: [] };
  function rngValues(seed, n) {
    if (RNG_CACHE.seed !== seed || !RNG_CACHE.gen) {
      RNG_CACHE.seed = seed;
      RNG_CACHE.gen = makeRng(seed);
      RNG_CACHE.vals = [];
    }
    while (RNG_CACHE.vals.length < n) RNG_CACHE.vals.push(RNG_CACHE.gen());
    return RNG_CACHE.vals.slice(0, n);
  }
  function modelProb(s) {
    var mode = s.probMode || 'dice';
    var n = Math.max(0, Math.floor(Number(s.n) || 0));
    var seed = (Number(s.seed) || 2024) >>> 0;
    var vals = n > 0 ? rngValues(seed, n) : [];
    var cats, labels, probs, counts = [], frequencies = [], eventCat = 0, eventCount = 0, eventProb = 0;
    var targetKind = s.diceEvent || 'even';
    if (mode === 'dice') {
      cats = 6; labels = ['1点', '2点', '3点', '4点', '5点', '6点'];
      probs = [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6];
      counts = [0, 0, 0, 0, 0, 0];
      vals.forEach(function (u) { counts[Math.min(5, Math.floor(u * 6))]++; });
      if (targetKind === 'even') { eventCat = -2; eventCount = counts[1] + counts[3] + counts[5]; eventProb = 3 / 6; }
      else if (targetKind === 'gt4') { eventCat = -3; eventCount = counts[4] + counts[5]; eventProb = 2 / 6; }
      else { var face = clamp(Number(s.diceFace) || 6, 1, 6); eventCat = face - 1; eventCount = counts[eventCat]; eventProb = 1 / 6; }
    } else {
      var nr = Math.max(0, Math.floor(Number(s.ballsR) || 0)), ny = Math.max(0, Math.floor(Number(s.ballsY) || 0)), nb = Math.max(0, Math.floor(Number(s.ballsB) || 0));
      var tot = nr + ny + nb;
      cats = 3; labels = ['红球', '黄球', '蓝球'];
      counts = [0, 0, 0];
      if (tot > 0) {
        vals.forEach(function (u) {
          var idx = u * tot < nr ? 0 : (u * tot < nr + ny ? 1 : 2);
          counts[idx]++;
        });
        probs = [nr / tot, ny / tot, nb / tot];
      } else probs = [null, null, null];
      eventCat = 0; eventCount = counts[0]; eventProb = tot > 0 ? nr / tot : null;
      return {
        mode: mode, n: n, seed: seed, labels: labels, counts: counts, probs: probs,
        freqs: n > 0 ? counts.map(function (c) { return c / n; }) : [null, null, null],
        targetLabel: tot > 0 ? '摸到红球' : '袋中无球', targetCount: eventCount, targetProb: eventProb,
        targetFreq: n > 0 && tot > 0 ? eventCount / n : null,
        lastVal: n > 0 ? vals[n - 1] : null, lastIdx: n > 0 && tot > 0 ? (vals[n - 1] * tot < nr ? 0 : (vals[n - 1] * tot < nr + ny ? 1 : 2)) : null,
        recent: vals.slice(Math.max(0, n - 14)), ballEmpty: tot === 0, nr: nr, ny: ny, nb: nb, tot: tot,
        series: sampleEvery(vals, tot, nr, ny, targetKind, eventProb, 'ball')
      };
    }
    frequencies = n > 0 ? counts.map(function (c) { return c / n; }) : [null, null, null, null, null, null];
    var targetLabel = targetKind === 'even' ? '偶数点（2,4,6）' : targetKind === 'gt4' ? '大于4的点（5,6）' : ('指定点数 ' + (s.diceFace || 6) + ' 点');
    return {
      mode: mode, n: n, seed: seed, labels: labels, counts: counts, probs: probs, freqs: frequencies,
      targetLabel: targetLabel, targetCount: eventCount, targetProb: eventProb, targetFreq: n > 0 ? eventCount / n : null,
      lastVal: n > 0 ? Math.min(5, Math.floor(vals[n - 1] * 6)) + 1 : null, lastIdx: n > 0 ? Math.min(5, Math.floor(vals[n - 1] * 6)) : null,
      recent: vals.slice(Math.max(0, n - 14)), ballEmpty: false,
      series: diceTargetSeries(vals, targetKind, s.diceFace || 6)
    };
  }
  function sampleEvery(vals, tot, nr, ny, kind, tp, mode) {
    return buildFreqSeries(vals, function (u) {
      if (tot <= 0) return -1;
      var idx = u * tot < nr ? 0 : (u * tot < nr + ny ? 1 : 2);
      return idx === 0 ? 1 : 0;
    });
  }
  function diceTargetSeries(vals, targetKind, face) {
    return buildFreqSeries(vals, function (u) {
      var f = Math.min(5, Math.floor(u * 6)) + 1;
      var ok = targetKind === 'even' ? f % 2 === 0 : targetKind === 'gt4' ? f > 4 : f === face;
      return ok ? 1 : 0;
    });
  }
  function buildFreqSeries(vals, isHit) {
    var out = [], cum = 0, N = vals.length, step = Math.max(1, Math.floor(N / 160));
    for (var i = 0; i < N; i++) {
      var h = isHit(vals[i]);
      if (h > 0) cum += h;
      if ((i + 1) % step === 0 || i === N - 1) out.push({ n: i + 1, freq: cum / (i + 1) });
    }
    return out;
  }

  window.MathCore = {
    clamp: clamp, mod: mod, fnum: fnum, dist: dist, len: len, sub: sub, add: add, scale: scale, dot: dot, cross: cross, mid: mid, lerp: lerp,
    polyArea: polyArea, polyCentroid: polyCentroid, angleAt: angleAt, lineIntersect: lineIntersect, footOnLine: footOnLine, reflectPoint: reflectPoint,
    circleCircle: circleCircle, clipPolygon: clipPolygon, triInfo: triInfo, quadInfo: quadInfo,
    exprVal: exprVal, modelNumline: modelNumline, modelBalance: modelBalance, modelParallel: modelParallel, modelCoord: modelCoord,
    modelSys2: modelSys2, modelTriang: modelTriang, modelCong: modelCong, modelSym: modelSym, modelPyth: modelPyth,
    modelLinear: modelLinear, modelQuad: modelQuad, modelCircleM: modelCircleM, circleArcAndAngles: circleArcAndAngles,
    modelHomo: modelHomo, modelProb: modelProb, rngValues: rngValues, rigidInterp: rigidInterp, puzzleStartEnd: puzzleStartEnd
  };
})();

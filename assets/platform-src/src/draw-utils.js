/* 模块视图共用绘图辅助（不覆盖任何技能全局函数，统一 mv 前缀） */
(function () {
  'use strict';
  window.MV_DRAW = {
    seg: function (g, p, q, cls) { return svgEl(g, 'line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1] }, cls || 'bd-main bd-subject'); },
    arrow: function (g, p, q, cls, headCls) {
      var dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
      if (l < 4) return null;
      var ux = dx / l, uy = dy / l, tip = q, b = [q[0] - ux * 20, q[1] - uy * 20], n = [-uy, ux];
      var L = svgEl(g, 'line', { x1: p[0], y1: p[1], x2: b[0], y2: b[1] }, cls || 'bd-main bd-observe');
      svgEl(g, 'path', { d: geoPath([tip, [b[0] + n[0] * 11, b[1] + n[1] * 11], [b[0] - n[0] * 11, b[1] - n[1] * 11]], true) }, headCls || (cls || '').replace('bd-main', 'bd-dot-').replace('bd-aux', 'bd-dot-'));
      return L;
    },
    poly: function (g, pts, fillVar, strokeCls, opacity) {
      var st = 'fill: ' + fillVar + '; fill-opacity: ' + (opacity == null ? 0.55 : opacity) + ';';
      return svgEl(g, 'polygon', { points: pts.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' '), style: st }, strokeCls || 'bd-main bd-subject');
    },
    fillOnly: function (g, pts, fillVar, opacity) {
      return svgEl(g, 'polygon', { points: pts.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' '), style: 'fill:' + fillVar + '; fill-opacity:' + (opacity == null ? 0.55 : opacity) + '; stroke:none;' }, '');
    },
    txt: function (g, x, y, text, cls, anchor) {
      return svgEl(g, 'text', { x: x, y: y, 'text-anchor': anchor || 'middle' }, cls || 'bd-label', String(text));
    },
    math: function (g, x, y, src, anchor) {
      return svgMath(g, x, y, src, 'bd-label', anchor ? { 'text-anchor': anchor } : {});
    },
    // 在顶点 o 画由 o->p 到 o->q 的内角弧（<180°）并放标注
    // 直线（点 p + t*单位向量 u）与矩形 [x0,y0,x1,y1] 的交线段端点（屏幕像素，必定在矩形内）
    lineRectEnds: function (p, u, rect) {
      var x0 = rect[0], y0 = rect[1], x1 = rect[2], y1 = rect[3], t0 = -1e9, t1 = 1e9;
      if (Math.abs(u[0]) < 1e-12) { if (p[0] < x0 || p[0] > x1) return [p, p]; }
      else { var a = (x0 - p[0]) / u[0], b = (x1 - p[0]) / u[0]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (Math.abs(u[1]) < 1e-12) { if (p[1] < y0 || p[1] > y1) return [p, p]; }
      else { var c = (y0 - p[1]) / u[1], d = (y1 - p[1]) / u[1]; t0 = Math.max(t0, Math.min(c, d)); t1 = Math.min(t1, Math.max(c, d)); }
      if (t1 < t0) { var m = (t0 + t1) / 2; return [[p[0] + m * u[0], p[1] + m * u[1]], [p[0] + m * u[0], p[1] + m * u[1]]]; }
      return [[p[0] + t0 * u[0], p[1] + t0 * u[1]], [p[0] + t1 * u[0], p[1] + t1 * u[1]]];
    },
    angle: function (g, S, o, p, q, r, text, cls) {
      var d1 = geoDir(o, p), d2 = geoDir(o, q), sw = geoMod(d2 - d1, 360), d0 = d1;
      if (sw > 180) { d0 = d2; sw = 360 - sw; }
      geoArc(g, o, d0, sw, r, cls || 'bd-main bd-observe');
      if (S) geoRing(S, o, r, d0, sw);
      if (text != null) geoAngleName(g, S, o, r, d0, sw, text);
      return sw;
    },
    rightAt: function (g, p, uPt, vPt, s, S) {
      var u = geoUnit(p, uPt), v = geoUnit(p, vPt);
      geoRight(g, p, u, v, s || 20, 'bd-ink bd-thin', S);
    },
    dot: function (g, p, cls, r) {
      return svgEl(g, 'circle', { cx: p[0], cy: p[1], r: r || 10 }, cls || 'bd-dot-subject');
    },
    card: function (g, x, y, w, h, title, lines, accentVar) {
      svgEl(g, 'rect', { x: x, y: y, width: w, height: h, rx: 16, style: 'fill:#F7FAFF; stroke:#DCE7F7; stroke-width:2;' });
      svgEl(g, 'rect', { x: x, y: y, width: 8, height: h, rx: 4, style: 'fill:' + (accentVar || 'var(--subject-line)') + ';' });
      if (title) svgEl(g, 'text', { x: x + 24, y: y + 42, style: 'font:700 28px var(--font-sans); fill:#1E3A66;' }, '', title);
      (lines || []).forEach(function (ln, i) {
        svgEl(g, 'text', { x: x + 24, y: y + (title ? 82 : 44) + i * 36, style: 'font:600 24px var(--font-sans); fill:#2D415D;' }, '', ln);
      });
    },
    // 把模型点 P 限制在直线 (a,b) 上并夹在像素框内
    onLineBox: function (a, b, box) {
      return function (x, y) {
        var dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
        var t = ((x - a[0]) * dx + (y - a[1]) * dy) / l2;
        var qx = a[0] + t * dx, qy = a[1] + t * dy;
        return [Math.max(box[0], Math.min(box[2], qx)), Math.max(box[1], Math.min(box[3], qy))];
      };
    },
    handle: function (ctx, key, color, opts, posPx, constrainFn, onMove) {
      var h = ctx.hmap[key];
      if (!posPx || (opts && opts.hide)) {
        if (h) h.el.style.display = 'none';
        return null;
      }
      if (!h) {
        h = handle(ctx.svg, color, function (x, y) {
          onMove(x, y, ctx.api.getS(), ctx.api);
        }, opts && opts.onTap ? function () { opts.onTap(ctx.api.getS(), ctx.api); } : null, opts || {});
        h.el.addEventListener('pointerdown', function () { ctx.api.pushUndo(); }, true);
        // 手柄视觉精简：细光圈 + 实心抓点，隐藏外指四三角与文字牌，避免吞掉几何字母和角标
        var ringEl = h.el.querySelector('.bd-handle-ring');
        if (ringEl) ringEl.setAttribute('r', '20');
        var haloEl = h.el.querySelector('.bd-handle-halo');
        if (haloEl) haloEl.setAttribute('r', '16');
        Array.prototype.forEach.call(h.el.querySelectorAll('.bd-handle-arrow'), function (ar) { ar.style.display = 'none'; });
        var chipEl = h.el.querySelector('.bd-handle-chip');
        if (chipEl) chipEl.style.display = 'none';
        if (opts && opts.ring) {
          var dotEl = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          dotEl.setAttribute('class', 'mv-hc-dot');
          dotEl.setAttribute('cx', '0'); dotEl.setAttribute('cy', '0'); dotEl.setAttribute('r', '7.5');
          dotEl.style.cssText = 'fill:var(--' + (color || 'subject') + '-line, #2F6BFF);stroke:#fff;stroke-width:2.5px;';
          h.el.insertBefore(dotEl, h.el.querySelector('.bd-handle-hit') || null);
        }
        ctx.hmap[key] = h;
      }
      if (constrainFn) h.constrain(constrainFn);
      else h.constrain(function (x, y) { return [x, y]; });
      if (opts && opts.label) h.label(opts.label, opts.dx, opts.dy);
      h.el.style.display = '';
      h.at(posPx[0], posPx[1]);
      return h;
    },
    // 通用预览绘制：工作台 DIY 参数/默认值实时预览（不创建任何 handle）
    preview: function (host, type, s, heightPx) {
      host.textContent = '';
      var st = document.createElement('div');
      st.className = 'bd-stage mv-diy-prev-svg';
      st.style.cssText = 'position:relative;height:' + (heightPx || 320) + 'px;margin:0;width:100%;border-radius:14px;box-shadow:none;border:1px solid #E4EBF5;';
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'mv-cv-svg');
      st.appendChild(svg);
      host.appendChild(st);
      var impl = window.MV_TYPES[type];
      if (!impl) return;
      var m = impl.model(s), b = impl.bounds(m, s);
      var fo = Object.assign({ pad: 76 }, impl.fitOpts ? impl.fitOpts(m, s) : {});
      var L = fit(svg, b, fo);
      var scene = svgEl(svg, 'g', {});
      var A = impl.axes ? impl.axes(scene, L, m, s) : L;
      window.MV_DRAW._lblBoxes = []; impl.draw({ scene: scene, svg: svg, isPreview: true }, L, A, m, s);
    }
  };
  // 抗叠字标签引擎：按真实重叠面积最小 + 曲线/线段命中最少 + 安全区内约束选取最佳落点，并注册到 A.boxes 供后续标签避让
  window.MV_DRAW.safeLabel = function (g, pt, text, cands, opts) {
    opts = opts || {};
    var DD = window.MV_DRAW, A = opts.A || null, S = opts.S || null;
    var areaObj = opts.area || (A && A.area) || (opts.rectArea ? opts.rectArea : null);
    var ax0, ay0, ax1, ay1;
    if (areaObj) {
      if (Array.isArray(areaObj)) { ax0 = areaObj[0]; ay0 = areaObj[1]; ax1 = areaObj[2]; ay1 = areaObj[3]; }
      else { ax0 = areaObj.x; ay0 = areaObj.y; ax1 = areaObj.x + areaObj.w; ay1 = areaObj.y + areaObj.h; }
      ax0 += 24; ax1 -= 24; ay0 += (opts.topPad != null ? opts.topPad : 54); ay1 -= (opts.botPad != null ? opts.botPad : 52);
    } else { ax0 = pt[0] - 360; ay0 = pt[1] - 280; ax1 = pt[0] + 360; ay1 = pt[1] + 280; }
    var size = opts.size || 24, fill = opts.fill || '#1F2D3D', weight = opts.weight || 700;
    var tg = svgEl(g, 'text', { x: 0, y: 0, 'text-anchor': 'middle', style: 'font:' + weight + ' ' + size + 'px var(--font-sans); paint-order:stroke; stroke:#FFFFFF; stroke-width:7px; stroke-linejoin:round;' }, '', String(text));
    tg.style.fill = fill;
    var tw = 0;
    try { tw = tg.getComputedTextLength(); } catch (e0) { }
    if (!tw || tw < 2) tw = String(text).length * size * 0.82;
    var W = tw + 8, H = size * 1.1;
    var list = (cands && cands.length ? cands : [[0, -36, 'middle'], [34, -26, 'start'], [-34, -26, 'end'], [40, 8, 'start'], [-40, 8, 'end'], [34, 38, 'start'], [-34, 38, 'end'], [0, 50, 'middle'], [0, -60, 'middle'], [64, -40, 'start'], [-64, -40, 'end'], [64, 50, 'start'], [-64, 50, 'end']]);
    var boxes = [], segPts = [], i, j;
    if (A && A.boxes) for (i = 0; i < A.boxes.length; i++) { var b0 = A.boxes[i]; if (b0 && !b0.off) boxes.push(b0); }
    if (DD._lblBoxes) for (i = 0; i < DD._lblBoxes.length; i++) boxes.push(DD._lblBoxes[i]);
    if (opts.boxes) for (i = 0; i < opts.boxes.length; i++) boxes.push(opts.boxes[i]);
    if (S) {
      (S.boxes || []).forEach(function (b) { boxes.push(b); });
      (S.curves || []).forEach(function (cv) { for (var q = 0; q < cv.length; q += 2) segPts.push(cv[q]); });
    }
    if (opts.segs) opts.segs.forEach(function (sg) { for (var q = 0; q <= 10; q++) segPts.push([sg[0][0] + (sg[1][0] - sg[0][0]) * q / 10, sg[0][1] + (sg[1][1] - sg[0][1]) * q / 10]); });
    if (A && A.curves) A.curves.forEach(function (cv) { for (var q = 0; q < cv.length; q += 2) segPts.push(cv[q]); });
    function ov(b1, b2) { var w = Math.min(b1[2], b2[2]) - Math.max(b1[0], b2[0]), h = Math.min(b1[3], b2[3]) - Math.max(b1[1], b2[1]); return (w > 0 && h > 0) ? w * h : 0; }
    var safeR = [ax0, ay0, ax1, ay1], dotB = [pt[0] - 18, pt[1] - 18, pt[0] + 18, pt[1] + 18], best = null;
    for (var k = 0; k < list.length; k++) {
      var c = list[k], cx = pt[0] + c[0], cy = pt[1] + c[1], anc = c[2] || 'middle';
      var l = anc === 'start' ? cx : anc === 'end' ? cx - W : cx - W / 2;
      var t = cy - size * 0.82, bb = [l, t, l + W, t + H];
      var ovSum = 0;
      for (j = 0; j < boxes.length; j++) ovSum += ov(bb, boxes[j]);
      var outArea = W * H - ov(bb, safeR);
      var hits = 0;
      for (j = 0; j < segPts.length; j++) { var p = segPts[j]; if (p[0] > bb[0] - 2 && p[0] < bb[2] + 2 && p[1] > bb[1] - 2 && p[1] < bb[3] + 2) hits++; }
      var cost = ovSum * 12 + ov(bb, dotB) * 22 + outArea * 80 + (outArea > 0 ? 5000000 : 0) + hits * 650 + Math.hypot(c[0], c[1]) * 1.4 + k * 0.5;
      if (!best || cost < best.cost) best = { cost: cost, box: bb, x: cx, y: cy, anc: anc };
    }
    tg.setAttribute('x', best.x.toFixed(1)); tg.setAttribute('y', best.y.toFixed(1)); tg.setAttribute('text-anchor', best.anc);
    DD._lblBoxes = DD._lblBoxes || [];
    DD._lblBoxes.push(best.box);
    if (A && A.boxes) A.boxes.push(best.box);
    return { el: tg, box: best.box };
  };
})();

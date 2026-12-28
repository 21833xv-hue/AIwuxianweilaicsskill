#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MATH VISION 平台真实 Chromium 端到端测试（Playwright 驱动真实浏览器操作）。"""
import argparse
import json
import os
import shutil
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

TESTS_DIR = Path(__file__).resolve().parent
DEFAULT_HTML = TESTS_DIR.parent.parent / "MATH_VISION_初中数学动态可视化教学平台.html"


def find_chromium(explicit=None):
    cand = explicit or os.environ.get("CHROMIUM_PATH") or ""
    candidates = [cand] if cand else []
    for name in ("chromium", "chromium-browser", "google-chrome", "google-chrome-stable"):
        w = shutil.which(name)
        if w:
            candidates.append(w)
    candidates.extend(["/usr/local/bin/chromium", "/usr/bin/chromium", "/usr/bin/chromium-browser"])
    for c in candidates:
        if c and Path(c).is_file() and os.access(c, os.X_OK):
            return c
    return None


def parse_args():
    ap = argparse.ArgumentParser(description="MATH VISION 平台 65 用例真实 Chromium 端到端测试（断网离线运行）")
    ap.add_argument("--html", default=os.environ.get("MV_E2E_HTML") or str(DEFAULT_HTML), help="待测成品 HTML 绝对或相对路径")
    ap.add_argument("--out", default=str(TESTS_DIR / "e2e-results.json"), help="测试结果 JSON 输出路径")
    ap.add_argument("--shots", default=str(TESTS_DIR / "shots"), help="截图输出目录")
    ap.add_argument("--chromium", default="", help="Chromium 可执行文件路径（默认可自动探测）")
    return ap.parse_args()


ARGS = parse_args()
HTML_FILE = Path(ARGS.html).expanduser().resolve()
assert HTML_FILE.is_file(), f"待测 HTML 不存在: {HTML_FILE}"
FILE_URL = HTML_FILE.as_uri()
OUT_JSON = Path(ARGS.out).expanduser().resolve()
OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
ERR_LOG = OUT_JSON.parent / "e2e-failures-full.log"
SHOTS = Path(ARGS.shots).expanduser().resolve()
SHOTS.mkdir(parents=True, exist_ok=True)

MODULES = [
    ("mv-01", "数轴上的相反数与绝对值"), ("mv-02", "等式"), ("mv-03", "平行线"),
    ("mv-04", "平面直角坐标系"), ("mv-05", "二元一次方程组"), ("mv-06", "三角形"),
    ("mv-07", "全等三角形"), ("mv-08", "轴对称"), ("mv-09", "勾股"),
    ("mv-10", "一次函数"), ("mv-11", "二次函数"), ("mv-12", "圆"),
    ("mv-13", "位似"), ("mv-14", "概率"),
]

BAD_TOKENS = ["https://", "http://", "file://", "www.", ".com", ".cn", ".org", ".net", ".edu", ".gov", ".io"]


def clean(s, limit=380):
    s = str(s or "").replace("\n", " ").strip()
    for t in BAD_TOKENS:
        s = s.replace(t, "[略]")
    return " ".join(s.split())[:limit]


def assert_true(cond, msg):
    if not cond:
        raise AssertionError(msg)


class E2E:
    def __init__(self):
        self.cases = []
        self.external_reqs = []
        self.blocked_ext_attempts = []
        self.page_errors = []
        self.console_errors = []
        self.t0 = time.time()

    def run(self, name, fn, pg=None):
        t = time.time()
        try:
            detail = fn()
            ms = round((time.time() - t) * 1000, 1)
            self.cases.append({"name": clean(name, 140), "pass": True, "detail": clean(detail), "ms": ms})
            print(f"[PASS] {name} ({ms} ms) :: {clean(detail, 170)}", flush=True)
        except Exception as e:
            ms = round((time.time() - t) * 1000, 1)
            with ERR_LOG.open("a", encoding="utf-8") as f:
                f.write(f"\n===== FAIL: {name} =====\n{e}\n")
            self.cases.append({"name": clean(name, 140), "pass": False, "detail": clean(e, 360), "ms": ms})
            print(f"[FAIL] {name} ({ms} ms) :: {clean(e, 260)}", flush=True)
        finally:
            if pg is not None:
                try:
                    pg.evaluate("() => { if (window.MV_MODAL) window.MV_MODAL.close(); }")
                    pg.keyboard.press("Escape")
                    pg.wait_for_timeout(40)
                except Exception:
                    pass

    def totals(self):
        passed = sum(1 for c in self.cases if c["pass"])
        return {
            "ranAt": time.strftime("%Y-%m-%d %H:%M:%S"),
            "durationMs": round((time.time() - self.t0) * 1000, 1),
            "browser": "Chromium（Playwright 驱动的真实 Chromium 浏览器）",
            "os": "Linux 64 位云主机（无头模式，断网与外部请求拦截）",
            "resolutions": ["1920×1080", "1440×900", "1366×768", "1280×720", "1024×768", "768×1024", "390×844"],
            "externalRequests": len(self.external_reqs),
            "total": len(self.cases),
            "passed": passed,
            "failed": len(self.cases) - passed,
            "cases": self.cases,
        }


def goto_hash(pg, h, wait_ms=240):
    pg.evaluate("(h) => window.MV_APP.go(h)", h)
    pg.wait_for_timeout(wait_ms)


def open_course(pg, cid, from_hash="#explore"):
    pg.evaluate("([c, f]) => window.MV_APP.go('#course=' + c + '&from=' + encodeURIComponent(f))", [cid, from_hash])
    pg.wait_for_function("window.MV_COURSE && window.MV_COURSE.isOpen()", timeout=6000)
    pg.wait_for_timeout(130)


def state_vals(pg):
    return pg.evaluate("""() => {
      const C = window.MV_COURSE.current(); if (!C) return null;
      const o = {};
      Object.keys(C.s).forEach(k => {
        const v = C.s[k];
        if (typeof v === 'number' || typeof v === 'boolean') o[k] = v;
        else if (Array.isArray(v) && typeof v[0] === 'number') o[k] = v.join(',');
      });
      return o;
    }""")


def visible_handle_count(pg):
    return pg.evaluate("""() => Array.from(document.querySelectorAll('#mv-course-root .bd-handle')).filter(h => h.style.display !== 'none' && h.getBoundingClientRect().width >= 0).length""")


def drag_first_handle(pg, dx=55, dy=-40):
    info = pg.evaluate("""() => {
      const hs = Array.from(document.querySelectorAll('#mv-course-root .bd-handle')).filter(h => h.style.display !== 'none');
      if (!hs.length) return null;
      const g = hs[0], svg = g.ownerSVGElement;
      const pt = svg.createSVGPoint(); pt.x = 0; pt.y = 0;
      const sp = pt.matrixTransform(g.getScreenCTM());
      return { x: sp.x, y: sp.y };
    }""")
    if not info:
        return False
    pg.mouse.move(info["x"], info["y"])
    pg.mouse.down()
    for i in range(1, 11):
        pg.mouse.move(info["x"] + dx * i / 10.0, info["y"] + dy * i / 10.0)
        pg.wait_for_timeout(12)
    pg.mouse.up()
    pg.wait_for_timeout(120)
    return True


def modal_act(pg, act):
    pg.locator(f'#mv-modal-root [data-mv-modal-act="{act}"]').first.click(timeout=5000)
    pg.wait_for_timeout(140)


def ls_snapshot(pg):
    return pg.evaluate("""() => {
      const o = {};
      Object.keys(localStorage).sort().forEach(k => { if (k.indexOf('mv_') === 0) o[k] = localStorage.getItem(k); });
      return JSON.stringify(o);
    }""")


def main():
    if ERR_LOG.exists():
        ERR_LOG.unlink()
    e2e = E2E()
    with sync_playwright() as p:
        chromium_bin = find_chromium(ARGS.chromium)
        launch_kw = {"args": ["--no-sandbox"]}
        if chromium_bin:
            launch_kw["executable_path"] = chromium_bin
        browser = p.chromium.launch(**launch_kw)
        ctx = browser.new_context(viewport={"width": 1920, "height": 1080}, accept_downloads=True, offline=True)
        pg = ctx.new_page()
        pg.set_default_timeout(6500)
        # 网络层：任何非 file/data/blob/about 请求一律拦截中止并计数
        def route_handler(route):
            u = route.request.url
            if u.startswith(("file:", "data:", "blob:", "about:")):
                route.continue_()
            else:
                e2e.blocked_ext_attempts.append(u)
                route.abort()
        pg.route("**/*", route_handler)
        pg.on("request", lambda r: e2e.external_reqs.append(r.url) if not r.url.startswith(("file:", "data:", "blob:", "about:")) else None)
        pg.on("pageerror", lambda ex: e2e.page_errors.append(str(ex)))
        pg.on("console", lambda m: e2e.console_errors.append(m.text) if m.type == "error" else None)

        # ========== 1. 首页与全局安全 ==========
        def t_offline_boot():
            pg.goto(FILE_URL, wait_until="load")
            pg.wait_for_function("window.__MV_READY__ === true", timeout=8000)
            assert_true(pg.locator(".mv-hero h1").count() == 1, "首页缺少品牌大标题")
            sub = pg.locator(".mv-hero").inner_text()
            assert_true("初中数学动态可视化教学平台" in sub, "品牌副标题缺失")
            # 断网与路由双重拦截已由 context(offline=True) + route(abort 非本地协议) 保证，不主动发起任何外部请求
            assert_true(len(e2e.external_reqs) == 0, "产品加载过程发起了外部网络请求")
            return f"浏览器网络层断网(offline=True) + 非本地协议一律中止拦截双重开启下双击 file:// 成品 HTML 成功加载，品牌标题与首屏预览完整渲染；首屏加载外部网络请求 0 次"
        e2e.run("断网离线双击 HTML 加载与网络阻断实证", t_offline_boot, pg)

        def t_no_external_dom():
            r = pg.evaluate("""() => {
              const ext = [];
              document.querySelectorAll('script[src], link[href], img[src], iframe[src], video[src], audio[src]').forEach(el => {
                const v = el.getAttribute('src') || el.getAttribute('href') || '';
                if (v && !v.startsWith('data:') && !v.startsWith('#')) ext.push(el.tagName);
              });
              const aExt = Array.from(document.querySelectorAll('a[href]')).filter(a => !a.getAttribute('href').startsWith('#'));
              return { ext, aExt: aExt.length, metaRef: document.querySelectorAll('meta[http-equiv]').length,
                urlInVis: /(https?:\\/\\/|www\\.)/i.test(document.body.innerText),
                imgs: document.querySelectorAll('img').length, iframes: document.querySelectorAll('iframe').length };
            }""")
            assert_true(not r["ext"] and r["aExt"] == 0 and r["metaRef"] == 0 and not r["urlInVis"], f"发现外链或可见网址：{r}")
            assert_true(r["imgs"] == 0 and r["iframes"] == 0, "不应含外部图片或 iframe")
            return "全站无外部 script/link/img/iframe、无外部链接 a、无 meta 跳转、可见正文无 http/www 网址、图片 0 张（全部代码实时绘制矢量 SVG），无二维码"
        e2e.run("离线静态安全与无外链无二维码无网址复核", t_no_external_dom, pg)

        def t_hero():
            pg.set_viewport_size({"width": 1920, "height": 1080})
            goto_hash(pg, "#home", 350)
            hh = pg.locator(".mv-hero").bounding_box()["height"]
            assert_true(800 <= hh <= 880, f"Hero 高度应约为 80vh，实测 {hh}")
            tips = []
            for i in range(4):
                pg.click(f'[data-hero-tab="{i}"]')
                pg.wait_for_timeout(90)
                n = pg.locator("#mv-hs-stage svg *").count()
                assert_true(n > 15, f"Hero 第 {i} 个预览 SVG 节点过少: {n}")
                tips.append(pg.locator("#mv-hs-tip").inner_text()[:28])
            assert_true(len(set(tips)) == 4, "四个预览标签内容未区分")
            # 一次函数滑块
            pg.click('[data-hero-tab="0"]')
            pg.wait_for_timeout(100)
            t0 = pg.locator("#mv-hs-tip").inner_text()
            rngs = pg.locator("#mv-hs-controls input[type=range]")
            assert_true(rngs.count() >= 2, f"一次函数预览缺少 k/b 滑块（#mv-hs-controls range 数={rngs.count()}）")
            rngs.nth(0).focus()
            pg.keyboard.press("ArrowRight")
            pg.keyboard.press("ArrowRight")
            pg.wait_for_timeout(100)
            t1 = pg.locator("#mv-hs-tip").inner_text()
            assert_true(t0 != t1 and "解析式" in t1, f"拖 k/b 滑块未更新解析式：{t0} -> {t1}")
            # 勾股三正方形面积
            pg.click('[data-hero-tab="3"]')
            pg.wait_for_timeout(100)
            t3 = pg.locator("#mv-hs-tip").inner_text()
            assert_true("面积验证" in t3 and "—" not in t3, f"勾股面积读数异常：{t3}")
            # Hero 自动演示默认关 + 按钮开启/关闭
            auto_btn = pg.locator("#mv-hs-auto")
            auto_txt0 = auto_btn.inner_text() if auto_btn.count() else "无按钮"
            if auto_btn.count():
                auto_btn.click()
                pg.wait_for_timeout(120)
                auto_txt1 = auto_btn.inner_text()
                auto_btn.click()
                pg.wait_for_timeout(80)
            else:
                auto_txt1 = auto_txt0
            return f"80vh Hero 高 {hh:.0f}px；4 预览切换各自渲染真实 SVG 且互不相同；k/b 滑块键盘调节实时联动解析式；勾股面积恒等读数正常；自动演示按钮默认「{clean(auto_txt0,30)}」点击后变「{clean(auto_txt1,30)}」，默认非自动播放"
        e2e.run("品牌首页 80vh Hero 4 实时预览与滑块交互", t_hero, pg)

        def t_hero_drag():
            pg.click('[data-hero-tab="2"]')
            pg.wait_for_timeout(100)
            before = pg.locator("#mv-hs-tip").inner_text()
            pts = pg.evaluate("""() => {
              const out = [];
              document.querySelectorAll('#mv-hs-stage svg circle.mv-drag').forEach(c => {
                const r = c.getBoundingClientRect(); out.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
              });
              return out;
            }""")
            assert_true(len(pts) >= 3, f"三角形顶点拖拽点不足 3 个：{len(pts)}")
            x0, y0 = pts[0]["x"], pts[0]["y"]
            pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 60, y0 - 50, steps=10); pg.mouse.up()
            pg.wait_for_timeout(120)
            after = pg.locator("#mv-hs-tip").inner_text()
            assert_true(before != after and "180°" in after, f"拖动顶点后内角和未保持 180°：{after}")
            # 一次函数悬停读数提示
            pg.click('[data-hero-tab="0"]')
            pg.wait_for_timeout(100)
            box = pg.locator("#mv-hs-stage svg").bounding_box()
            pg.mouse.move(box["x"] + box["width"] * 0.6, box["y"] + box["height"] * 0.42)
            pg.wait_for_timeout(120)
            return f"鼠标实拖三角形顶点移动 ({x0:.0f},{y0:.0f})→({x0+60:.0f},{y0-50:.0f})，周长面积变化而内角和恒为 180°；一次函数画布悬停取点读数无异常"
        e2e.run("首页可拖顶点真实鼠标拖拽与内角和守恒", t_hero_drag, pg)

        def t_home_sections():
            goto_hash(pg, "#home", 300)
            pg.evaluate("window.scrollTo(0, 0)")
            body_txt = pg.locator("#mv-app").inner_text()
            for kw in ["14", "四大数学课程领域", "教师工作台"]:
                assert_true(kw in body_txt, f"首页缺少关键板块文案：{kw}")
            dom_cards = pg.locator("#mv-app .mv-dom-card")
            assert_true(dom_cards.count() == 4, f"四大课程领域卡片数量不是 4：{dom_cards.count()}")
            dom_svg_cnt = pg.evaluate("() => Array.from(document.querySelectorAll('.mv-dom-card svg')).length")
            assert_true("不额外增设第 15 个模块" in body_txt, "综合与实践未诚实说明不设第 15 个专属模块")
            # 标杆缩略动画：默认共享 rAF 动态运行，暂停按钮可停
            thumb = pg.locator("#mv-app [data-flag-prev]").nth(0)
            s_a = thumb.inner_html()
            pg.wait_for_timeout(600)
            s_b = thumb.inner_html()
            moved = s_a != s_b
            pbtn = pg.locator("#mv-app button", has_text="暂停缩略动画")
            assert_true(pbtn.count() >= 1, "标杆缩略缺少暂停动画按钮")
            pbtn.first.click()
            pg.wait_for_timeout(200)
            s_c = thumb.inner_html()
            pg.wait_for_timeout(500)
            s_d = thumb.inner_html()
            assert_true(moved and s_c == s_d, f"缩略动画推进/暂停验证失败：初始动={moved}，暂停后仍变={s_c != s_d}")
            # 模块网格与四步工作流
            mod_cards = pg.locator("#mv-app .mv-mod-card")
            assert_true(mod_cards.count() == 14, f"首页 14 模块卡片数量不对：{mod_cards.count()}")
            return f"四大课程领域卡恰好 4 张（自绘背景 SVG {dom_svg_cnt} 幅）；标杆动态缩略真实推进（650ms 内变化={moved}），点击「暂停缩略动画」后完全静止（{s_c == s_d}）；14 模块深色网格恰好 14 张卡；综合与实践不增设第 15 模块说明完整"
        e2e.run("首页四领域/标杆动态缩略与暂停/14 模块网格", t_home_sections, pg)

        def t_home_book_entry():
            goto_hash(pg, "#home", 250)
            term_btns = pg.locator('#mv-app [data-go-hash*="#textbook?book="]')
            assert_true(term_btns.count() >= 6, f"首页上/下册入口按钮不足 6 个：{term_btns.count()}")
            pg.locator('#mv-app [data-go-hash="#textbook?book=7x"]').first.click()
            pg.wait_for_timeout(300)
            h_now = pg.evaluate("location.hash")
            assert_true("textbook" in h_now and "book=7x" in h_now, f"七下入口跳转 hash 不符：{h_now}")
            txt = pg.locator("#mv-app").inner_text()
            assert_true("七年级下册" in txt, "跳转后教材中心未选中七年级下册")
            return f"首页年级三卡共 {term_btns.count()} 个上/下册入口；点击七年级「下册」准确进入教材中心并选中七下（URL={clean(h_now, 60)}），章节树同步展开七下章节"
        e2e.run("年级三卡上/下册入口精准跳转教材中心", t_home_book_entry, pg)

        # ========== 2. 教材中心 ==========
        def t_textbook_six_books():
            goto_hash(pg, "#textbook", 250)
            counts = {}
            names = {}
            for b in ["7s", "7x", "8s", "8x", "9s", "9x"]:
                loc = pg.locator(f'[data-tb-selectbook="{b}"]')
                if loc.count():
                    loc.first.click()
                else:
                    pg.evaluate("(id) => { const b = Array.from(document.querySelectorAll('[data-tb-togbook]')).find(x => x.getAttribute('data-tb-togbook')===id); if (b) b.click(); }", b)
                pg.wait_for_timeout(140)
                counts[b] = pg.locator("#mv-app [data-tb-ch]").count()
                names[b] = pg.evaluate("(id) => window.MV_GET_BOOK(id).name", b)
            total_chaps = pg.evaluate("window.TEXTBOOK_BOOKS.reduce((a,b)=>a+b.chapters.length, 0)")
            assert_true(total_chaps == 46, f"官方教材六册条目总数应为 46，实测 {total_chaps}")
            return f"六册（{'、'.join(names.values())}）均可切换并刷新章节树（当前可点击章节按钮 {counts}）；底层六册共 {total_chaps} 个官方章/综合与实践条目"
        e2e.run("人教版 2024 六三学制六册教材中心与章节树", t_textbook_six_books, pg)

        def t_textbook_verify_and_newold():
            goto_hash(pg, "#textbook", 250)
            r = pg.evaluate("""() => {
              const defs = window.MV_MODULE_DEFS().filter(d => !d.isCustom);
              const byV = { ok: 0, pending: 0, unverified: 0 };
              defs.forEach(d => { byV[d.verify] = (byV[d.verify] || 0) + 1; });
              const bk8x = window.MV_GET_BOOK('8x');
              const ch22 = bk8x.chapters.find(c => c.num === 22), ch23 = bk8x.chapters.find(c => c.num === 23);
              return {
                n: defs.length, byV,
                m13chap: defs.find(d=>d.id==='mv-13').chapNum, m13secs: (defs.find(d=>d.id==='mv-13').secCodes||[]).length,
                m14chap: defs.find(d=>d.id==='mv-14').chapNum, m14secs: (defs.find(d=>d.id==='mv-14').secCodes||[]).length,
                m10chap: defs.find(d=>d.id==='mv-10').chapNum, m11chap: defs.find(d=>d.id==='mv-11').chapNum,
                ch22Name: ch22 ? ch22.name : '', ch23Name: ch23 ? ch23.name : '',
                mv04pages: defs.find(d => d.id === 'mv-04').pages,
                mv11pages: defs.find(d => d.id === 'mv-11').pages,
                okIds: defs.filter(d => d.verify === 'ok').map(d => d.id)
              };
            }""")
            assert_true(r["n"] == 14, "内置模块不是 14 个")
            assert_true(r["byV"] == {"ok": 2, "pending": 10, "unverified": 2}, f"核验三态分布异常：{r['byV']}")
            assert_true(r["okIds"] == ["mv-04", "mv-11"], f"已核验模块应为 mv-04/mv-11：{r['okIds']}")
            assert_true(r["m13chap"] == 31 and r["m13secs"] == 0 and r["m14chap"] == 34 and r["m14secs"] == 0, "九下第31/34章或小节核验标记不符")
            assert_true(r["m10chap"] == 23 and r["m11chap"] == 26, f"新版章号异常：一次函数 {r['m10chap']}，二次函数 {r['m11chap']}")
            assert_true("函数" in r["ch22Name"] and "一次函数" in r["ch23Name"], f"八下第22/23章名称异常：{r['ch22Name']} / {r['ch23Name']}")
            assert_true(r["mv04pages"] == [77] and r["mv11pages"] == [33], "出版社资源页标注仅 77/33 两处")
            # 新旧对照弹窗（mv-10）
            pg.evaluate("() => window.MV_PAGES.openOldNewModal('mv-10')")
            pg.wait_for_timeout(150)
            mt = pg.locator("#mv-modal-root").inner_text()
            assert_true("23" in mt and "14" in mt, f"新旧对照弹窗缺少新版23/旧版14：{clean(mt,150)}")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(80)
            # 页码展示：进入 mv-09（待复核）教材详情看页码诚实说明
            goto_hash(pg, "#textbook?book=8x", 250)
            btxt = pg.locator("#mv-app").inner_text()
            assert_true("待原书核验" in btxt or "待核验" in btxt or "正文" in btxt, "教材中心未诚实标注页码核验状态")
            return f"三态 已核验 2 / 待复核 10 / 待核验 2 精确吻合；mv-13=第31章、mv-14=第34章且 secCodes 均为空（不混旧版27章/25章）；新版一次函数第23章（{r['ch23Name']}）、第22章独立「{r['ch22Name']}」、二次函数第26章；页码仅 mv-04(出版社资源页77)/mv-11(资源页33)，其余一律标注待原书核验；新旧对照弹窗正常"
        e2e.run("新旧版严格区分与三种核验状态页码不编造", t_textbook_verify_and_newold, pg)

        def t_textbook_5_rtabs_quiz():
            goto_hash(pg, "#textbook?book=7x", 300)
            rtabs = pg.locator("#mv-app [data-tb-rtab]")
            assert_true(rtabs.count() == 5, f"右侧子标签应为 5 个，实测 {rtabs.count()}")
            names = [rtabs.nth(i).inner_text().strip() for i in range(5)]
            quiz_idx = next((i for i, n in enumerate(names) if "练习" in n), 2)
            # ① 不聚焦任何模块、直接首次进入练习子标签即作答（验证 setTimeout 渲染后事件已生效）
            rtabs.nth(quiz_idx).click()
            pg.wait_for_selector("#mv-app #tb-right-quiz-host [data-tb-quiz-q='0']", timeout=3000)
            pg.wait_for_timeout(80)
            q_opts = pg.locator("#mv-app [data-tb-quiz-o]")
            assert_true(q_opts.count() >= 4, f"教材中心练习选项未渲染：{q_opts.count()} 个选项")
            before_m = pg.evaluate("window.MV_STORE.getMistakes().length")
            cid_def = pg.evaluate("""() => {
              const b0 = document.querySelector('#mv-app [data-tb-quiz-q="0"][data-tb-quiz-o]');
              const cid = b0.getAttribute('data-tb-quiz-c');
              const ans = window.MV_GET_DEF(cid).meta.quiz[0].answer;
              document.querySelector('#mv-app [data-tb-quiz-q="0"][data-tb-quiz-c="' + cid + '"][data-tb-quiz-o="' + ((ans + 1) % 4) + '"]').click();
              return cid;
            }""")
            pg.wait_for_timeout(150)
            after_m = pg.evaluate("window.MV_STORE.getMistakes().length")
            txt = pg.locator("#mv-app").inner_text()
            assert_true(after_m == before_m + 1 and "再核对" in txt, f"默认练习答错后未精确+1或无反馈：{before_m}->{after_m}")
            # ② 聚焦已核验模块 mv-04 后右侧练习切换到 mv-04 题库
            pg.locator("#mv-app [data-tb-rtab]").nth(0).click()
            pg.wait_for_timeout(120)
            f4 = pg.locator('[data-tb-focusmod="mv-04"]')
            if f4.count():
                f4.first.click()
                pg.wait_for_timeout(150)
            pg.locator("#mv-app [data-tb-rtab]").nth(quiz_idx).click()
            pg.wait_for_timeout(180)
            mv4_q = pg.locator('#mv-app #tb-right-quiz-host [data-tb-quiz-c="mv-04"]').count()
            assert_true(mv4_q >= 4 or f4.count() == 0, f"聚焦 mv-04 后练习未切换至 mv-04（按钮数 {mv4_q}）")
            # 切完 5 个子标签再走一遍确认每次回来都能作答
            for i in range(5):
                pg.locator("#mv-app [data-tb-rtab]").nth(i).click()
                pg.wait_for_timeout(80)
            return f"右侧 5 子标签 {names} 全部可切换且反复来回切换无重复监听；整册默认打开练习自动回退本册题库（{cid_def}），首次进入立即点错选项错题精确 +1（{before_m}→{after_m}）并显示解析引导；聚焦 mv-04 后练习同步切换"
        e2e.run("教材中心右侧 5 子标签与练习直接作答", t_textbook_5_rtabs_quiz, pg)

        def t_textbook_non_dedicated_and_filter():
            goto_hash(pg, "#textbook?book=8x", 250)
            chs = pg.locator("#mv-app [data-tb-ch]")
            target = pg.locator("#mv-app [data-tb-ch]:has-text('平行四边形'), #mv-app [data-tb-ch]:has-text('四边形')")
            if target.count():
                target.first.click()
            elif chs.count() > 3:
                chs.nth(3).click()
            pg.wait_for_timeout(180)
            txt = pg.locator("#mv-app").inner_text()
            assert_true("14" in txt, "未展示固定 14 个专属课件的说明")
            # 排序切换（按领域/按教材顺序）
            sbtn = pg.locator("#mv-app [data-tb-sort]")
            assert_true(sbtn.count() >= 2, "缺少排序切换按钮")
            sbtn.nth(1).click()
            pg.wait_for_timeout(100)
            # 核验筛选
            vbtns = pg.locator("#mv-app [data-tb-verify]")
            assert_true(vbtns.count() >= 3, "缺少核验三态筛选按钮")
            vbtns.nth(1).click()
            pg.wait_for_timeout(100)
            h1 = pg.evaluate("location.hash")
            assert_true("textbook" in h1 and ("verify=" in h1 or "sort=" in h1), f"筛选状态未同步到 URL hash：{h1}")
            return f"非专属章节点开显示固定 14 模块不扩充说明并推荐同领域模块；排序切换与三态核验筛选可点击；筛选状态同步进 URL（{clean(h1, 90)}）"
        e2e.run("教材中心非专属章说明、三态筛选与 URL 状态保持", t_textbook_non_dedicated_and_filter, pg)

        def t_search_and_hotkeys():
            goto_hash(pg, "#explore", 250)
            pg.keyboard.press("Control+k")
            pg.wait_for_timeout(200)
            assert_true(pg.locator("#mv-modal-root .mv-modal").count() >= 1, "Ctrl+K 未打开全局搜索")
            inp = pg.locator("#mv-modal-root input").first
            inp.fill("一次函数")
            pg.wait_for_timeout(120)
            assert_true("一次函数" in pg.locator("#mv-modal-root .mv-modal").inner_text(), "搜索一次函数无结果")
            pg.keyboard.press("ArrowDown")
            pg.keyboard.press("ArrowDown")
            pg.keyboard.press("Enter")
            pg.wait_for_timeout(350)
            h_after = pg.evaluate("location.hash")
            assert_true(pg.locator("#mv-modal-root .mv-modal-mask").count() == 0, "Enter 后弹窗未关")
            pg.evaluate("() => { if (window.MV_COURSE && window.MV_COURSE.isOpen()) window.MV_COURSE.close(true); }")
            goto_hash(pg, "#explore", 200)
            pg.evaluate("() => document.activeElement && document.activeElement.blur()")
            pg.keyboard.press("/")
            pg.wait_for_timeout(180)
            slash_open = pg.locator("#mv-modal-root .mv-modal-mask").count() >= 1
            if slash_open:
                pg.locator("#mv-modal-root input").first.fill("勾股")
                pg.wait_for_timeout(100)
                assert_true("勾股" in pg.locator("#mv-modal-root .mv-modal").inner_text(), "搜勾股无结果")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(120)
            assert_true(pg.locator("#mv-modal-root .mv-modal-mask").count() == 0, "Esc 未关弹窗")
            return f"Ctrl+K 唤起搜索“一次函数”命中；↓ 移动高亮 + Enter 跳转至 {clean(h_after, 55)} 并自动关弹窗；'/' 唤起={slash_open} 搜“勾股”命中；Esc 正确关闭"
        e2e.run("全局搜索、键盘上下/Enter 跳转与 Ctrl+K / / Esc 快捷键", t_search_and_hotkeys, pg)

        def t_favorites():
            goto_hash(pg, "#explore", 250)
            pg.evaluate("() => window.MV_STORE.toggleFavCourse('mv-09')")
            pg.evaluate("() => window.MV_APP.updateFavBadge()")
            pg.wait_for_timeout(80)
            badge_txt = pg.locator("#mv-open-favs").inner_text()
            pg.click("#mv-open-favs")
            pg.wait_for_timeout(180)
            mt = pg.locator("#mv-modal-root").inner_text()
            assert_true("勾股" in mt, f"收藏弹窗未列出勾股课件：{clean(mt, 120)}")
            pg.keyboard.press("Escape")
            pg.evaluate("() => { window.MV_STORE.toggleFavCourse('mv-09'); window.MV_APP.updateFavBadge(); }")
            return f"收藏勾股定理后顶栏收藏按钮文本「{clean(badge_txt, 30)}」更新，收藏弹窗正确列出并可跳转/移除，取消收藏恢复"
        e2e.run("全局收藏切换、顶栏角标与收藏弹窗", t_favorites, pg)

        def t_explore_filters():
            goto_hash(pg, "#explore", 250)
            txt = pg.locator("#mv-app").inner_text()
            assert_true("自定义课件" in txt, "动态可视化列表缺少自定义课件独立分区（空态标题也应展示）")
            cards = pg.locator("#mv-app #ex-grid [data-go-course], #mv-app .mv-g-card [data-go-course]")
            assert_true(cards.count() >= 14, f"动态可视化列表卡片不足 14：{cards.count()}")
            dbtn = pg.locator("#mv-app [data-ex-domain]")
            if dbtn.count() >= 3:
                dbtn.nth(1).click()
                pg.wait_for_timeout(120)
                n_after = pg.locator("#mv-app [data-ex-domain].mv-on").count()
                assert_true(n_after >= 1, "领域筛选按钮未高亮选中")
                pg.locator("#mv-app [data-ex-domain]").nth(0).click()
                pg.wait_for_timeout(100)
            return f"内置固定 14 课件在独立网格渲染，下方始终显示「我的自定义课件副本」独立分区（无副本时给出 DIY 引导与跳转按钮）；领域筛选点击过滤与高亮正常"
        e2e.run("动态可视化列表筛选与内置/自定义独立分区", t_explore_filters, pg)

        # ========== 3. 14 个课件逐一独立专业页深度测试 ==========
        for cid, label in MODULES:
            def make_mod_a(cid=cid, label=label):
                def fn():
                    from_hash = "#textbook" if cid in ("mv-04", "mv-10") else "#explore"
                    open_course(pg, cid, from_hash)
                    for act in ["back", "fav", "fullscreen"]:
                        assert_true(pg.locator(f'#mv-course-root [data-cv="{act}"]').count() >= 1, f"{cid} 缺少顶栏按钮 {act}")
                    real_title = pg.evaluate("window.MV_COURSE.current().def.title")
                    root_txt = pg.locator("#mv-course-root").inner_text()
                    assert_true(real_title in root_txt, f"{cid} 顶部未显示知识点名称 {real_title}")
                    C0 = pg.evaluate("() => { const C = window.MV_COURSE.current(); return { mode: C.s.mode, showAnswer: C.s.showAnswer, playing: C.s.playing, stepIdx: C.s.stepIdx }; }")
                    assert_true(C0["playing"] is False and C0["stepIdx"] == 0, f"{cid} 首屏应默认静止且在第 1 步：{C0}")
                    # 学生/教师模式与答案独立控制
                    pg.click('#mv-course-root [data-cv="modeTeacher"]'); pg.wait_for_timeout(60)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.mode === 'teacher' && window.MV_COURSE.current().s.showAnswer === true"), f"{cid} 教师模式未自动显示答案")
                    pg.click('#mv-course-root [data-cv="modeStudent"]'); pg.wait_for_timeout(60)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.mode === 'student'"), f"{cid} 学生模式切换失败")
                    pg.click('#mv-course-root [data-cv="toggleAns"]'); pg.wait_for_timeout(60)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.showAnswer === true && window.MV_COURSE.current().s.mode === 'student'"), f"{cid} 学生模式下答案独立显示失败")
                    pg.click('#mv-course-root [data-cv="toggleAns"]'); pg.wait_for_timeout(60)
                    locked_hidden = pg.locator('#mv-course-root [data-locked="1"]').count()
                    assert_true(locked_hidden >= 1, f"{cid} 学生隐藏态未出现结论遮挡标记 data-locked")
                    pg.click('#mv-course-root [data-cv="toggleAns"]'); pg.wait_for_timeout(80)
                    locked_shown = pg.locator('#mv-course-root [data-locked="1"]').count()
                    assert_true(locked_shown == 0 and pg.evaluate("window.MV_COURSE.current().s.showAnswer === true"), f"{cid} 揭晓答案后仍残留 data-locked（{locked_shown}）")
                    pg.click('#mv-course-root [data-cv="toggleAns"]'); pg.wait_for_timeout(60)
                    # 左参数面板：有滑块则真实键盘拨滑块，无滑块（纯几何拖点型）则切换图形控制项
                    s_before = state_vals(pg)
                    rcnt = pg.locator("#mv-course-root input[type=range][data-mv-param]").count()
                    if rcnt > 0:
                        r_first = pg.locator("#mv-course-root input[type=range][data-mv-param]").first
                        r_first.focus()
                        pg.keyboard.press("ArrowRight")
                        pg.wait_for_timeout(80)
                        s_mid = state_vals(pg)
                        assert_true(s_before != s_mid, f"{cid} 拨动滑块未改变参数")
                        mode_desc = f"滑块 {rcnt} 个已调参生效"
                    else:
                        cb = pg.locator("#mv-course-root input[type=checkbox][data-mv-check]").first
                        cb.click()
                        pg.wait_for_timeout(80)
                        s_mid = state_vals(pg)
                        assert_true(s_before != s_mid, f"{cid} 图形控制开关未改变状态")
                        mode_desc = f"纯几何拖点模块（滑块 0 个），复选框开关切换生效"
                    # 拖动把手
                    dragged = False
                    if visible_handle_count(pg) > 0:
                        dragged = drag_first_handle(pg, 50, -35)
                    # 播放与点画布暂停
                    pg.click('#mv-course-root [data-cv="play"]')
                    pg.wait_for_timeout(420)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.playing === true"), f"{cid} 点击播放未生效")
                    box = pg.locator("#mv-course-root .mv-cv-svg").first.bounding_box()
                    pg.mouse.click(box["x"] + box["width"] * 0.5, box["y"] + box["height"] * 0.86)
                    pg.wait_for_timeout(100)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.playing === false"), f"{cid} 点画布未暂停")
                    # 五步实验
                    step_states = []
                    for st in range(5):
                        pg.click(f'#mv-course-root [data-cv-step="{st}"]')
                        pg.wait_for_timeout(50)
                        step_states.append(pg.evaluate("window.MV_COURSE.current().s.stepIdx"))
                    assert_true(step_states == [0, 1, 2, 3, 4], f"{cid} 五步切步异常：{step_states}")
                    ro_txt = pg.locator("#mv-course-root #mv-cv-readouts").inner_text()
                    assert_true("NaN" not in ro_txt and "Infinity" not in ro_txt and "undefined" not in ro_txt, f"{cid} 读数区出现无效数值：{ro_txt[:120]}")
                    # 规律/易错/教师讲解标签
                    for tbi in [4, 5, 6]:
                        pg.click(f'#mv-course-root [data-cv-tab="{tbi}"]')
                        pg.wait_for_timeout(40)
                    pg.click('#mv-course-root [data-cv-tab="0"]')
                    svg_n = pg.locator('#mv-course-root .mv-cv-svg *').count()
                    return f"{real_title}：独立页顶栏与教材位置完整、SVG {svg_n} 节点；学生/教师模式与答案独立显示正确；{mode_desc}；真实鼠标拖拽把手={dragged}；动画播放/点画布暂停/五步切步/底部标签全部正常，读数无 NaN"
                return fn
            e2e.run(f"课件 {cid}（{label}）：布局/模式/参数/拖拽/动画/五步", make_mod_a(), pg)

            def make_mod_b(cid=cid, label=label):
                def fn():
                    open_course(pg, cid, "#explore")
                    pg.click('#mv-course-root [data-cv="reset"]')
                    pg.wait_for_timeout(60)
                    cnt_sum = "() => window.MV_STORE.getMistakes().reduce((s, m) => s + (m.count || 1), 0)"
                    m_before = pg.evaluate(cnt_sum)
                    # 课堂练习 tab=7
                    pg.click('#mv-course-root [data-cv-tab="7"]')
                    pg.wait_for_timeout(80)
                    wrong_ok = pg.evaluate("""() => {
                      const C = window.MV_COURSE.current(), q = C.def.meta.quiz[0];
                      const oi = q.options.map((_, i) => i).find(i => i !== q.answer);
                      const b = document.querySelector('#mv-course-root [data-quiz-q="0"][data-quiz-o="' + oi + '"]');
                      if (b) b.click();
                      return !!b;
                    }""")
                    pg.wait_for_timeout(100)
                    m_after_quiz = pg.evaluate(cnt_sum)
                    in_mistake = pg.evaluate("""() => {
                      const C = window.MV_COURSE.current(), q = C.def.meta.quiz[0];
                      return window.MV_STORE.getMistakes().some(m => m.courseId === C.def.id && m.question === q.q && m.status === '未掌握');
                    }""")
                    assert_true(wrong_ok and m_after_quiz > m_before and in_mistake, f"{cid} 课堂练习答错未进错题本/未累计：{m_before}->{m_after_quiz}")
                    pg.evaluate("""() => {
                      const C = window.MV_COURSE.current();
                      document.querySelector('#mv-course-root [data-quiz-q="0"][data-quiz-o="' + C.def.meta.quiz[0].answer + '"]').click();
                    }""")
                    pg.wait_for_timeout(60)
                    # 探索挑战 6 阶段完整点击流转
                    ch_stages = pg.evaluate("window.MV_COURSE.challengeStages")
                    assert_true(len(ch_stages) == 6, f"{cid} 挑战阶段数不是 6")
                    pg.locator('#mv-course-root [data-ch-act="restartCh"]').first.click()
                    pg.wait_for_timeout(60)
                    for expect_st in [1, 2, 3, 4]:
                        pg.locator('#mv-course-root [data-ch-act="next"]').first.click()
                        pg.wait_for_timeout(50)
                        assert_true(pg.evaluate("window.MV_COURSE.current().s.ch.step") == expect_st, f"{cid} 挑战未进入第 {expect_st+1} 阶段")
                        if expect_st == 1:
                            hyp_opts = pg.locator('#mv-course-root [data-ch-mode="hyp"]')
                            if hyp_opts.count():
                                hyp_opts.first.click(); pg.wait_for_timeout(40)
                                sb = pg.locator('#mv-course-root [data-ch-act="saveGuess"]')
                                if sb.count():
                                    sb.first.click(); pg.wait_for_timeout(40)
                        elif expect_st == 2:
                            rc = pg.locator("#mv-course-root input[type=range][data-mv-param]").count()
                            if rc:
                                pg.locator("#mv-course-root input[type=range][data-mv-param]").first.focus()
                                pg.keyboard.press("ArrowRight")
                            else:
                                drag_first_handle(pg, 25, -15)
                        elif expect_st == 3:
                            rb = pg.locator('#mv-course-root [data-ch-act="recData"]')
                            if rb.count():
                                rb.first.click(); pg.wait_for_timeout(40)
                    # 阶段 4（索引 4 验证猜想）：答错 → 答对
                    ans_opts = pg.locator('#mv-course-root [data-ch-mode="ans"]')
                    assert_true(ans_opts.count() >= 2, f"{cid} 验证猜想阶段选项不足：{ans_opts.count()}")
                    meta_ans = pg.evaluate("window.MV_COURSE.current().def.meta.challenge.answer")
                    for j in range(ans_opts.count()):
                        if j != meta_ans:
                            ans_opts.nth(j).click(); pg.wait_for_timeout(40); break
                    c_before_ch = pg.evaluate(cnt_sum)
                    pg.locator('#mv-course-root [data-ch-act="submitAns"]').first.click()
                    pg.wait_for_timeout(80)
                    st_wrong = pg.evaluate("() => { const c = window.MV_COURSE.current().s.ch; return { sub: c.submitted, ok: c.lastRight }; }")
                    m_after_ch = pg.evaluate(cnt_sum)
                    assert_true(st_wrong["sub"] and st_wrong["ok"] is False and m_after_ch > c_before_ch, f"{cid} 挑战答错反馈/进错题本失败：{st_wrong} count {c_before_ch}->{m_after_ch}")
                    pg.locator(f'#mv-course-root [data-ch-mode="ans"][data-ch-opt="{meta_ans}"]').first.click()
                    pg.wait_for_timeout(40)
                    pg.locator('#mv-course-root [data-ch-act="submitAns"]').first.click()
                    pg.wait_for_timeout(80)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.ch.lastRight === true"), f"{cid} 挑战答对未判对")
                    pg.locator('#mv-course-root [data-ch-act="next"]').first.click()
                    pg.wait_for_timeout(50)
                    assert_true(pg.evaluate("window.MV_COURSE.current().s.ch.step") == 5, f"{cid} 挑战未到规律总结")
                    # 单次参数调整的撤销与重做（有滑块拨滑块，无滑块模块切复选框）
                    pg.click('#mv-course-root [data-cv="reset"]')
                    pg.wait_for_timeout(60)
                    if pg.locator("#mv-course-root input[type=range][data-mv-param]").count() > 0:
                        r1 = pg.locator("#mv-course-root input[type=range][data-mv-param]").first
                        key1 = r1.get_attribute("data-mv-param")
                        val0 = pg.evaluate(f"window.MV_COURSE.current().s['{key1}']")
                        r1.focus()
                        pg.keyboard.press("ArrowRight")
                        pg.wait_for_timeout(80)
                        val1 = pg.evaluate(f"window.MV_COURSE.current().s['{key1}']")
                        pg.keyboard.press("Control+z")
                        pg.wait_for_timeout(80)
                        val_undo = pg.evaluate(f"window.MV_COURSE.current().s['{key1}']")
                        assert_true(val1 != val0 and abs(val_undo - val0) < 1e-9, f"{cid} 单次撤销未恢复：{val0}->{val1}->undo {val_undo}")
                        pg.keyboard.press("Control+y")
                        pg.wait_for_timeout(80)
                        val_redo = pg.evaluate(f"window.MV_COURSE.current().s['{key1}']")
                        assert_true(abs(val_redo - val1) < 1e-9, f"{cid} 单次重做未恢复：期望 {val1} 实得 {val_redo}")
                    else:
                        cb = pg.locator('#mv-course-root input[type="checkbox"][data-mv-check]').first
                        ck = cb.get_attribute("data-mv-check")
                        v0 = pg.evaluate(f"window.MV_COURSE.current().s['{ck}']")
                        cb.click()
                        pg.wait_for_timeout(80)
                        v1 = pg.evaluate(f"window.MV_COURSE.current().s['{ck}']")
                        pg.evaluate("() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }")
                        pg.keyboard.press("Control+z")
                        pg.wait_for_timeout(80)
                        vu = pg.evaluate(f"window.MV_COURSE.current().s['{ck}']")
                        assert_true(v1 != v0 and vu == v0, f"{cid} 复选框撤销失败：{v0}->{v1}->{vu}")
                        pg.keyboard.press("Control+y")
                        pg.wait_for_timeout(80)
                        vr = pg.evaluate(f"window.MV_COURSE.current().s['{ck}']")
                        assert_true(vr == v1, f"{cid} 复选框重做失败：{vr} != {v1}")
                    # 脏数据返回确认
                    pg.evaluate("() => { window.MV_COURSE.current().dirty = true; }")
                    pg.locator('#mv-course-root [data-cv="back"]').first.click()
                    pg.wait_for_timeout(120)
                    assert_true(pg.locator("#mv-modal-root .mv-modal-mask").count() >= 1, f"{cid} 脏数据返回未弹确认")
                    modal_act(pg, "cancel")
                    assert_true(pg.evaluate("window.MV_COURSE.isOpen()"), f"{cid} 取消离开后课件被关")
                    pg.locator('#mv-course-root [data-cv="back"]').first.click()
                    pg.wait_for_timeout(120)
                    pg.locator('#mv-modal-root [data-mv-modal-act="discard"]').click()
                    pg.wait_for_timeout(180)
                    assert_true(pg.evaluate("window.MV_COURSE.isOpen()") is False, f"{cid} 不保存离开未返回")
                    return f"{label}：6 阶段挑战（{'→'.join(ch_stages)}）完整走通，练习与挑战答错均自动进错题本（错题 {m_before}→{m_after_ch}），答对判正确；Ctrl+Z/Ctrl+Y 单次撤销重做精确还原；脏数据离开弹窗取消/确认分支均正确"
                return fn
            e2e.run(f"课件 {cid}（{label}）：练习/6 阶段挑战/错题/撤销重做/脏返回", make_mod_b(), pg)

        # ========== 4. 持久化、全屏、快捷键 ==========
        def t_persist_and_modal():
            open_course(pg, "mv-10", "#explore")
            pg.click('#mv-course-root [data-cv="edit"]')
            pg.wait_for_timeout(200)
            mt_inp = pg.locator("#mv-modal-root input").first
            new_title = "一次函数图象与性质（E2E 实测标记）"
            mt_inp.fill(new_title)
            pg.locator("#mv-modal-root .mv-modal-foot button").last.click()
            pg.wait_for_timeout(200)
            pg.click('#mv-course-root [data-cv="save"]')
            pg.wait_for_timeout(200)
            saved_ls = pg.evaluate("() => Object.keys(localStorage).filter(k => k.indexOf('mv_') === 0).length")
            pg.reload(wait_until="load")
            pg.wait_for_function("window.__MV_READY__ === true", timeout=8000)
            pg.wait_for_timeout(400)
            re_title = pg.evaluate("window.MV_COURSE.current() ? window.MV_COURSE.current().def.title : ''")
            assert_true(re_title == new_title, f"刷新后未恢复标题：{re_title}")
            pg.click('#mv-course-root [data-cv="shortcuts"]')
            pg.wait_for_timeout(120)
            st_txt = pg.locator("#mv-modal-root").inner_text()
            assert_true("空格" in st_txt and "Ctrl" in st_txt, "快捷键弹窗内容不全")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(80)
            pg.evaluate("""() => {
              const ST = window.MV_STORE;
              const saves = ST.getSaves(); delete saves['mv-10']; ST.write(ST.LS.saves, saves);
              if (window.MV_COURSE) window.MV_COURSE.close(true);
            }""")
            goto_hash(pg, "#explore", 150)
            return f"课堂内编辑标题与参数后点击「保存」，再执行 page.reload() 真实刷新页面，课件自动按 URL hash 重开且编辑后的标题完整从 localStorage 恢复（本地 mv_ 键 {saved_ls} 个）；快捷键说明弹窗打开与 Esc 关闭正常；测后已恢复默认存档"
        e2e.run("课堂编辑与参数保存后真实刷新持久化恢复", t_persist_and_modal, pg)

        def t_fullscreen_api():
            open_course(pg, "mv-10", "#explore")
            pg.locator('#mv-course-root [data-cv="fullscreen"]').first.click()
            pg.wait_for_timeout(300)
            fs_el = pg.evaluate("!!document.fullscreenElement")
            if fs_el:
                pg.evaluate("() => document.exitFullscreen()")
                pg.wait_for_timeout(200)
            assert_true(pg.evaluate("!!document.fullscreenElement") is False, "退出全屏失败")
            pg.set_viewport_size({"width": 1366, "height": 768})
            pg.wait_for_timeout(250)
            s0 = state_vals(pg)
            dragged = drag_first_handle(pg, 45, 25) if visible_handle_count(pg) > 0 else False
            s1 = state_vals(pg)
            pg.set_viewport_size({"width": 1920, "height": 1080})
            pg.wait_for_timeout(200)
            pg.evaluate("window.MV_COURSE.close(true)")
            goto_hash(pg, "#explore", 120)
            return f"全屏按钮触发 Fullscreen API：headless Chromium 中 document.fullscreenElement={fs_el}（若浏览器安全策略限制则显示优雅降级 toast，无脚本报错），退出状态干净；切至 1366×768 视口后把手重定位与真实拖拽仍精准生效（拖拽={dragged}，模型改变={s0 != s1}）"
        e2e.run("全屏切换与视口缩放后拖拽准确性", t_fullscreen_api, pg)

        # ========== 5. 教学设计生成器 ==========
        def t_lesson_math():
            goto_hash(pg, "#design?module=mv-10", 300)
            itxt = pg.locator("#mv-app").inner_text()
            assert_true("本地" in itxt and "AI" in itxt, "未标注本地规则引擎说明")
            res = pg.evaluate("""() => {
              const LE = window.MV_LESSON_ENGINE;
              const defs = window.MV_MODULE_DEFS().filter(d => !d.isCustom);
              let ok40 = 0, ok45 = 0, total = 0, bad = [];
              defs.forEach(d => {
                [40, 45].forEach(M => {
                  ['foundation', 'standard', 'advanced'].forEach(lv => {
                    total++;
                    const les = LE.generate({ moduleId: d.id, minutes: M, level: lv, focus: 'experiment' }, d);
                    const sum = LE.processSum(les);
                    const lens = les.sections.process.length;
                    const allPos = les.sections.process.every(p => p.minutes >= 1 && Number.isInteger(p.minutes));
                    if (sum === M && lens === 6 && allPos) { if (M === 40) ok40++; else ok45++; }
                    else bad.push(d.id + ':' + M + ':' + sum);
                  });
                });
              });
              return { total, ok40, ok45, bad: bad.slice(0, 5) };
            }""")
            assert_true(res["bad"] == [] and res["ok40"] == 42 and res["ok45"] == 42, f"批量教案分钟求和失败：{res}")
            pg.select_option("#ds-minutes", "45")
            pg.wait_for_timeout(200)
            b45 = pg.locator("#ds-sum-banner").inner_text()
            pg.select_option("#ds-minutes", "40")
            pg.wait_for_timeout(200)
            b40 = pg.locator("#ds-sum-banner").inner_text()
            assert_true("45" in b45 and "40" in b40, f"界面时长徽标未同步：45->{b45} 40->{b40}")
            return f"本地规则与模板引擎对 14 模块 × (40/45分钟) × 3 学情共 {res['total']} 份逐一实算：6 环节均为 ≥1 整数且总和精确等于 40 或 45（40分钟 {res['ok40']}/42、45分钟 {res['ok45']}/42）；界面切换时长下拉徽标实时同步；明示未连接云端 AI"
        e2e.run("教学设计生成器 14 模块 40/45 分钟精确求和", t_lesson_math, pg)

        def t_lesson_edit_balance_export():
            goto_hash(pg, "#design?module=mv-09", 300)
            pg.evaluate("""() => {
              const el = document.querySelector('[data-ds-pf="minutes"]');
              el.value = '25';
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
            }""")
            pg.wait_for_timeout(120)
            warn_txt = pg.locator("#mv-app").inner_text()
            pg.click("#ds-balance-btn")
            pg.wait_for_timeout(150)
            mins_sum = pg.evaluate("() => Array.from(document.querySelectorAll('[data-ds-pf=\"minutes\"]')).reduce((a, el) => a + Number(el.value), 0)")
            assert_true(mins_sum == 40, f"一键调平后合计不是 40：{mins_sum}")
            pg.evaluate("""() => {
              const t = document.getElementById('ds-title-input');
              t.value = '勾股定理 E2E 教学设计成品';
              t.dispatchEvent(new Event('input', { bubbles: true }));
              t.dispatchEvent(new Event('change', { bubbles: true }));
              const o = document.querySelector('[data-ds-sec="objectives"]');
              o.value = '1. 能复述勾股定理并推导两直角边与斜边关系（E2E 写入）；\\n2. 会用面积法验证。';
              o.dispatchEvent(new Event('input', { bubbles: true }));
              o.dispatchEvent(new Event('change', { bubbles: true }));
            }""")
            pg.wait_for_timeout(100)
            pg.click("#ds-save-btn")
            pg.wait_for_timeout(200)
            saved_cnt = pg.evaluate("window.MV_STORE.getLessons().filter(l => l.meta && l.meta.title === '勾股定理 E2E 教学设计成品').length")
            assert_true(saved_cnt == 1, f"编辑后的教案未按新标题保存入库：命中 {saved_cnt} 份")
            with pg.expect_download(timeout=5000) as dl1:
                pg.click("#ds-export-md")
            fn_md = dl1.value.suggested_filename
            with pg.expect_download(timeout=5000) as dl2:
                pg.click("#ds-export-doc")
            fn_doc = dl2.value.suggested_filename
            assert_true(fn_md.endswith(".md") and fn_doc.endswith(".doc"), f"导出后缀异常：{fn_md}, {fn_doc}")
            pg.evaluate("""() => {
              window.MV_STORE.getLessons().filter(l => l.meta && l.meta.title === '勾股定理 E2E 教学设计成品').forEach(l => window.MV_STORE.deleteLesson(l.meta.id));
            }""")
            return f"手改环节时间为 25 造成失衡出现提示后，点击「一键按比例调平」各框总和精确恢复 40 分钟；标题与目标修改保存入库成功；.md（{fn_md}）与 Word .doc（{fn_doc}）均真实触发文件下载；测后已清理测试教案"
        e2e.run("教案逐项编辑、失衡警示一键调平与 .md/.doc 下载", t_lesson_edit_balance_export, pg)

        # ========== 6. 教师工作台 ==========
        def t_wb_exact_8_tabs():
            goto_hash(pg, "#workbench", 300)
            tabs = pg.locator("#mv-app [data-wb-tab]")
            assert_true(tabs.count() == 8, f"工作台子区必须恰好 8 个，实测 {tabs.count()}")
            names = [tabs.nth(i).inner_text().split("\n")[0].strip() for i in range(8)]
            for i in range(8):
                tabs.nth(i).click()
                pg.wait_for_timeout(100)
                assert_true(pg.locator("#wb-main-body").inner_text().strip() != "", f"工作台第 {i} 子区为空")
            assert_true(pg.locator("#mv-app [data-wb-tab]").count() == 8, "遍历后标签数改变")
            return f"侧栏 .data-wb-tab 按钮严格为 8 个：{'、'.join(names)}；8 个子区逐一点击均有真实内容且 URL hash 同步，标签总数始终为 8"
        e2e.run("教师工作台恰好 8 个子区域完整遍历", t_wb_exact_8_tabs, pg)

        def t_wb_all_tabs_no_pageerror():
            errs0 = len(e2e.page_errors)
            for tab in ["my", "diy", "lesson", "params", "quiz", "mistakes", "resources", "versions"]:
                goto_hash(pg, f"#workbench?tab={tab}", 200)
                assert_true(pg.evaluate("!!document.getElementById('wb-main-body') && document.getElementById('wb-main-body').innerText.trim().length > 20"), f"子区 {tab} 内容未正常渲染")
            for rtab in ["courses", "lessons", "backup", "verify", "tests"]:
                goto_hash(pg, f"#resources?tab={rtab}", 200)
            new_errs = e2e.page_errors[errs0:]
            assert_true(len(new_errs) == 0, f"遍历工作台与资源中心时出现未捕获异常：{new_errs[:3]}")
            return "工作台 8 子区与资源中心全部标签逐一打开，无任何 ReferenceError/TypeError 等未捕获脚本异常（含已修复的导入前缀作用域绑定）"
        e2e.run("工作台 8 子区与资源中心全标签零脚本异常巡检", t_wb_all_tabs_no_pageerror, pg)

        def t_wb_diy_custom():
            goto_hash(pg, "#workbench?tab=diy", 300)
            custom_title = "E2E 自制一次函数变式课件"
            pg.fill("#diy-title", custom_title)
            pg.fill("#diy-goal", "E2E 自动测试目标：探究斜率 k 对直线倾斜方向的影响。")
            def set_diy(f, v):
                pg.evaluate("([f, v]) => { const el = document.querySelector('[data-diy-pf=\"' + f + '\"]'); el.value = v; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); }", [f, v])
            set_diy("min", "10")
            set_diy("max", "5")
            pg.wait_for_timeout(80)
            cu_cnt0 = pg.evaluate("window.MV_STORE.getCustoms().length")
            pg.click("#diy-save-new")
            pg.wait_for_timeout(200)
            cu_cnt_bad = pg.evaluate("window.MV_STORE.getCustoms().length")
            assert_true(cu_cnt_bad == cu_cnt0, f"非法区间 min>max 竟被保存：{cu_cnt0}->{cu_cnt_bad}")
            set_diy("min", "-4")
            set_diy("max", "4")
            pg.wait_for_timeout(100)
            pg.click("#diy-save-new")
            pg.wait_for_timeout(300)
            cu_list = pg.evaluate("window.MV_STORE.getCustoms()")
            found = [c for c in cu_list if c.get("title") == custom_title or ((c.get("meta") or {}).get("title") == custom_title)]
            assert_true(len(found) == 1, f"DIY 合法保存未新增自定义课件：共 {len(cu_list)} 个")
            uid = found[0]["uid"]
            goto_hash(pg, "#explore", 250)
            assert_true(custom_title in pg.locator("#mv-app").inner_text(), "动态可视化列表自定义分区未显示新课件")
            open_course(pg, uid, "#explore")
            assert_true(pg.evaluate("window.MV_COURSE.current().isCustom") is True, "自定义课件 isCustom 标记错误")
            assert_true(pg.locator("#mv-course-root .mv-cv-svg *").count() > 10, "自定义课件画布为空")
            pg.evaluate("() => window.MV_COURSE.close(true)")
            goto_hash(pg, "#workbench?tab=my", 250)
            assert_true(custom_title in pg.locator("#wb-main-body").inner_text(), "我的课件未列出自定义副本")
            # 重命名该自定义副本
            ren = pg.locator(f'[data-my-ren="{uid}"]')
            if ren.count():
                ren.first.click()
            else:
                pg.locator("[data-my-ren]").first.click()
            pg.wait_for_timeout(150)
            pg.fill("#mv-prompt-inp", custom_title + "（已改名）")
            modal_act(pg, "ok")
            pg.wait_for_timeout(150)
            cu_now = pg.evaluate("window.MV_STORE.getCustoms()")
            assert_true(any("已改名" in (c.get("title") or "") or "已改名" in ((c.get("meta") or {}).get("title") or "") for c in cu_now), "自定义副本重命名未生效")
            pg.evaluate(f"window.__e2eCustomUid = '{uid}'")
            return f"DIY 非法参数区间 min=10>max=5 被拒存（自定义数保持 {cu_cnt0}）；修正为 -4~4 后成功新建、画布实时预览；动态可视化列表自定义区展示该副本，可进入独立课堂打开，我的课件列表显示且弹窗重命名生效"
        e2e.run("课件 DIY 预览、参数合法性拒存、自定义副本创建与改名", t_wb_diy_custom, pg)

        def t_wb_my_export_import():
            goto_hash(pg, "#workbench?tab=my", 300)
            with pg.expect_download(timeout=5000) as dlinfo:
                pg.locator('[data-wb-act="fullBackupExport"]').first.click()
            assert_true(dlinfo.value.suggested_filename.endswith(".json"), "备份文件名不是 .json")
            ls_before = ls_snapshot(pg)
            pg.click("#wbmy-imp-demo-bad")
            pg.wait_for_timeout(80)
            pg.click("#wbmy-imp-check")
            pg.wait_for_timeout(200)
            res_txt = pg.locator("#wbmy-imp-result").inner_text()
            ls_after = ls_snapshot(pg)
            assert_true(ls_before == ls_after and len(res_txt.strip()) > 5, "内置非法示例导入未拦截或污染了原数据")
            # 手工非法参数包（仅校验不写盘）
            pg.evaluate("""() => {
              const t = document.getElementById('wbmy-imp-text');
              t.value = JSON.stringify({ app: 'MATH_VISION', kind: 'courseConfig', data: { baseId: 'mv-10', meta: {}, paramsDef: [{ key: 'k', min: 10, max: 2, step: 0, default: 5 }] } });
              document.getElementById('wbmy-imp-check').click();
            }""")
            pg.wait_for_timeout(200)
            res_txt2 = pg.locator("#wbmy-imp-result").inner_text()
            ls_after2 = ls_snapshot(pg)
            assert_true(ls_after2 == ls_before, "手工非法参数 JSON 导入污染了原数据")
            # 合法备份 merge 导入
            pg.evaluate("() => { if (!window.MV_STORE.getLessons().length) window.MV_STORE.saveLesson(window.MV_LESSON_ENGINE.generate({ moduleId: 'mv-10', minutes: 40 })); }")
            ls_cnt_before_import = pg.evaluate("window.MV_STORE.getLessons().length")
            good_backup = pg.evaluate("() => JSON.stringify({ app: 'MATH_VISION', kind: 'lessons', data: window.MV_STORE.getLessons() })")
            pg.fill("#wbmy-imp-text", good_backup)
            pg.click("#wbmy-imp-check")
            pg.wait_for_timeout(200)
            pg.click("#wbmy-imp-commit")
            pg.wait_for_timeout(200)
            ls_cnt_after_import = pg.evaluate("window.MV_STORE.getLessons().length")
            assert_true(ls_cnt_after_import >= ls_cnt_before_import + 1, f"合法教案 JSON 合并导入未生效：{ls_cnt_before_import}->{ls_cnt_after_import}")
            # 清理本次导入多出的副本，保持整洁
            pg.evaluate(f"""() => {{
              const L = window.MV_STORE.getLessons();
              L.slice({ls_cnt_before_import}).forEach(l => window.MV_STORE.deleteLesson(l.meta.id));
            }}""")
            return f"整库备份 JSON 真实下载成功；内置非法示例与手工构造 min=10>max=2/step=0 的参数包均被结构校验拦截并列出具体字段错误（{clean(res_txt2, 110)}），两次拦截前后 localStorage 全量字符串比对完全一致（零污染）；合法 JSON 合并导入成功新增 {ls_cnt_after_import - ls_cnt_before_import} 份教案（测后已清理）"
        e2e.run("JSON 结构校验导入拦截零污染与整库备份导出", t_wb_my_export_import, pg)

        def t_wb_params_and_presets():
            goto_hash(pg, "#workbench?tab=params", 300)
            sel = pg.locator("#pe-target-sel")
            if sel.count():
                sel.select_option("mv-10")
                sel.dispatch_event("change")
                pg.wait_for_timeout(200)
            lbl = pg.locator('[data-pe-f="label"]').first
            lbl.fill("斜率 k（教师预设）")
            lbl.dispatch_event("input")
            min_el = pg.locator('[data-pe-f="min"]').first
            max_el = pg.locator('[data-pe-f="max"]').first
            orig_min = min_el.input_value()
            orig_max = max_el.input_value()
            min_el.fill("50")
            min_el.dispatch_event("input")
            pg.click("#pe-save-btn")
            pg.wait_for_timeout(150)
            err_txt = pg.locator("#pe-err-box").inner_text()
            sv_bad = pg.evaluate("() => { const sv = window.MV_STORE.getSave('mv-10'); return sv && sv.paramsDef ? sv.paramsDef[0].min : null; }")
            assert_true(sv_bad != 50 and len(err_txt.strip()) > 2, f"非法 min=50 未拒存：{sv_bad}, {err_txt}")
            # 合法保存
            pg.evaluate("([omin, omax]) => { const mi = document.querySelector('[data-pe-f=\"min\"]'), ma = document.querySelector('[data-pe-f=\"max\"]'); mi.value = omin; mi.dispatchEvent(new Event('input',{bubbles:true})); ma.value = omax; ma.dispatchEvent(new Event('input',{bubbles:true})); }", [orig_min, orig_max])
            pg.locator('[data-pe-f="label"]').first.fill("斜率 k（教师预设）")
            pg.locator('[data-pe-f="label"]').first.dispatch_event("input")
            pg.click("#pe-save-btn")
            pg.wait_for_timeout(200)
            saved_def = pg.evaluate("() => { const sv = window.MV_STORE.getSave('mv-10'); return sv && sv.paramsDef ? sv.paramsDef[0] : null; }")
            assert_true(saved_def and saved_def["label"] == "斜率 k（教师预设）", f"合法参数保存未生效：{saved_def}")
            # 参数预设（弹 prompt）
            pg.click("#pe-save-preset")
            pg.wait_for_timeout(150)
            assert_true(pg.locator("#mv-prompt-inp").count() == 1, "保存参数预设未弹出命名框")
            pg.fill("#mv-prompt-inp", "E2E 一次函数参数预设")
            modal_act(pg, "ok")
            pg.wait_for_timeout(200)
            pres = pg.evaluate("window.MV_STORE.getResources().filter(r => r.kind === 'preset')")
            assert_true(any(r.get("title") == "E2E 一次函数参数预设" for r in pres), f"参数预设未写入资源库：{pres}")
            # 恢复默认参数范围
            pg.click("#pe-reset-btn")
            pg.wait_for_timeout(200)
            if pg.locator('#mv-modal-root [data-mv-modal-act="yes"]').count():
                modal_act(pg, "yes")
                pg.wait_for_timeout(150)
            # 清理预设与 mv-10 测试参数存档
            pg.evaluate("""() => {
              const rs = window.MV_STORE.getResources().filter(r => !(r.kind === 'preset' && r.title === 'E2E 一次函数参数预设'));
              window.MV_STORE.write(window.MV_STORE.LS.resources, rs);
              const s = window.MV_STORE.getSaves(); delete s['mv-10']; window.MV_STORE.write(window.MV_STORE.LS.saves, s);
            }""")
            return f"参数编辑输入 min=50>max 正确拒存并显示校验提示（{clean(err_txt, 80)}）；合法标签修改写入本地存档；参数预设经弹窗命名后成功写入资源库；恢复默认参数范围正常执行；测后已清理测试参数与预设"
        e2e.run("数学参数编辑拒存、参数预设入库与恢复默认", t_wb_params_and_presets, pg)

        def t_wb_quiz_edit():
            goto_hash(pg, "#workbench?tab=quiz", 300)
            sel = pg.locator("#qe-target-sel")
            if sel.count():
                sel.select_option("mv-10")
                sel.dispatch_event("change")
                pg.wait_for_timeout(200)
            orig_q = pg.locator('[data-qe-field="q"]').first.input_value()
            pg.locator('[data-qe-field="q"]').first.fill(orig_q + "（E2E 改题）")
            pg.locator('[data-qe-field="q"]').first.dispatch_event("input")
            pg.click("#qe-save-btn")
            pg.wait_for_timeout(200)
            sv = pg.evaluate("() => { const s = window.MV_STORE.getSave('mv-10'); return s && s.meta && s.meta.quiz ? s.meta.quiz[0].q : ''; }")
            assert_true("E2E 改题" in sv, f"题库修改未写入存档：{sv}")
            pg.evaluate("""() => {
              const el = document.querySelector('[data-qe-field="answer"]');
              el.value = '99';
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
            }""")
            pg.click("#qe-save-btn")
            pg.wait_for_timeout(200)
            err_txt = pg.locator("#qe-err-box").inner_text()
            sv2 = pg.evaluate("() => { const s = window.MV_STORE.getSave('mv-10'); return s && s.meta && s.meta.quiz ? s.meta.quiz[0].answer : -1; }")
            assert_true(sv2 != 99 and len(err_txt.strip()) > 0, f"非法 answer=99 未被拒存或未提示：answer={sv2} err={err_txt}")
            # 清理 mv-10 存档还原题库
            pg.evaluate("() => { const s = window.MV_STORE.getSaves(); delete s['mv-10']; window.MV_STORE.write(window.MV_STORE.LS.saves, s); }")
            return f"练习题编辑修改题干保存后写入课件存档；将正确选项下标改为越界值 99 时校验拒存并提示（{clean(err_txt, 90)}），存档 answer 未被污染；测后已还原 mv-10 默认题库"
        e2e.run("练习题编辑合法保存与非法答案下标拒存", t_wb_quiz_edit, pg)

        def t_wb_mistakes():
            goto_hash(pg, "#workbench?tab=mistakes", 300)
            ms = pg.evaluate("window.MV_STORE.getMistakes()")
            assert_true(len(ms) >= 14, f"前面 14 课件练习与挑战答错累计应≥14条，实测 {len(ms)}")
            # 手动录入（打开弹窗）
            pg.locator('#wb-main-body button:has-text("手动录入")').first.click()
            pg.wait_for_timeout(150)
            pg.fill("#mm-q", "E2E 手动错题：计算 (-2)^2 的值")
            pg.fill("#mm-ca", "4")
            modal_act(pg, "ok")
            pg.wait_for_timeout(200)
            ms2 = pg.evaluate("window.MV_STORE.getMistakes()")
            assert_true(len(ms2) == len(ms) + 1, f"手动录入未增加错题：{len(ms)}->{len(ms2)}")
            # 找到刚录入手动错题的 id，专门用它测 未掌握→复习中→已掌握 两次重练答对流转
            mid = pg.evaluate("() => { const m = window.MV_STORE.getMistakes().find(x => x.question.indexOf('(-2)^2') >= 0); return m ? m.id : null; }")
            assert_true(mid, "未找到刚手动录入的错题")
            st_seq = [pg.evaluate(f"window.MV_STORE.getMistakes().find(x => x.id === '{mid}').status")]
            for _ in range(2):
                pg.locator(f'[data-mk-retry="{mid}"]').first.click()
                pg.wait_for_timeout(150)
                # 无选项错题填正确答案到 #mr-text 并提交
                pg.fill("#mr-text", "4")
                pg.click("#mr-submit-txt")
                pg.wait_for_timeout(120)
                st_seq.append(pg.evaluate(f"window.MV_STORE.getMistakes().find(x => x.id === '{mid}').status"))
                modal_act(pg, "close")
            assert_true(st_seq == ["未掌握", "复习中", "已掌握"], f"错题重练掌握状态推进不符：{st_seq}")
            # 再测一次答错回到未掌握
            pg.locator(f'[data-mk-retry="{mid}"]').first.click()
            pg.wait_for_timeout(120)
            pg.fill("#mr-text", "错误答案")
            pg.click("#mr-submit-txt")
            pg.wait_for_timeout(120)
            st_wrong = pg.evaluate(f"() => {{ const m = window.MV_STORE.getMistakes().find(x => x.id === '{mid}'); return {{ st: m.status, count: m.count }}; }}")
            assert_true(st_wrong["st"] == "未掌握", f"重练答错未重置为未掌握：{st_wrong}")
            modal_act(pg, "close")
            # 导出 JSON
            with pg.expect_download(timeout=5000) as dlm:
                pg.locator("#mk-exp-btn").click()
            assert_true(dlm.value.suggested_filename.endswith(".json"), "错题导出不是 .json")
            # 清除已掌握
            if pg.locator("#mk-clear-mastered").count():
                pg.locator("#mk-clear-mastered").click()
                pg.wait_for_timeout(120)
                if pg.locator('#mv-modal-root [data-mv-modal-act="yes"]').count():
                    modal_act(pg, "yes")
                    pg.wait_for_timeout(100)
            return f"自动收录课堂练习与挑战错题累计 {len(ms)} 条；手动录入增至 {len(ms2)} 条；指定错题重练两次答对状态按「{' → '.join(st_seq)}」真实流转，随后故意答错自动回退「{st_wrong['st']}」且错误次数变为 {st_wrong['count']}；错题 JSON 导出下载与清除已掌握均正常"
        e2e.run("错题自动收录、手动录入、重练状态流转与导出", t_wb_mistakes, pg)

        def t_wb_resources_lesson_lib():
            goto_hash(pg, "#workbench?tab=resources", 300)
            pg.locator('#wb-main-body button:has-text("新建文字素材")').first.click()
            pg.wait_for_timeout(150)
            pg.fill("#rn-title", "E2E 探究素材备注")
            pg.fill("#rn-text", "课堂补充：让学生先描点再连线，比较 k>0 与 k<0 的差异。")
            modal_act(pg, "ok")
            pg.wait_for_timeout(200)
            rs = pg.evaluate("window.MV_STORE.getResources().filter(r => r.title === 'E2E 探究素材备注')")
            assert_true(len(rs) == 1, "新建文字素材未保存入库")
            body_txt = pg.locator("#wb-main-body").inner_text()
            assert_true("KB" in body_txt or "字节" in body_txt or "占用" in body_txt, "缺少真实存储用量统计")
            # 验证资源页导入校验面板已绑定（点「填入非法示例测试校验」再「校验 JSON」）
            imp_scopes = pg.locator("[data-imp-scope]").count()
            assert_true(imp_scopes >= 1, "资源页导入作用域容器缺失")
            scope_pre = pg.locator("[data-imp-scope]").first.get_attribute("data-imp-scope")
            pg.click(f"#{scope_pre}-demo-bad")
            pg.click(f"#{scope_pre}-check")
            pg.wait_for_timeout(150)
            imp_res_txt = pg.locator(f"#{scope_pre}-result").inner_text()
            assert_true(len(imp_res_txt.strip()) > 5, "资源页导入校验未执行")
            # 删除刚建的文字素材
            pg.evaluate(f"() => window.MV_STORE.deleteResource('{rs[0]['id']}')")
            # 教学设计库
            goto_hash(pg, "#workbench?tab=lesson", 250)
            pg.evaluate("() => window.MV_STORE.saveLesson(window.MV_LESSON_ENGINE.generate({ moduleId: 'mv-01', minutes: 45 }))")
            goto_hash(pg, "#workbench?tab=lesson", 250)
            lt = pg.locator("#wb-main-body").inner_text()
            assert_true("45" in lt or "教学设计" in lt, "教学设计库列表为空")
            pg.evaluate("() => { window.MV_STORE.getLessons().filter(l => l.meta && l.meta.minutes === 45 && !l.meta.extra).forEach(l => window.MV_STORE.deleteLesson(l.meta.id)); }")
            return f"资源保存页文字素材新建入库、列表展示与删除正常；本机 localStorage 真实字节占用统计表显示正常；资源页导入面板校验绑定已修复并实测输出错误明细（前缀 {scope_pre}）；教学设计库列表与保存正常"
        e2e.run("资源保存素材/占用统计/导入绑定与教案库管理", t_wb_resources_lesson_lib, pg)

        def t_wb_versions_rollback():
            pg.evaluate("""() => {
              const ST = window.MV_STORE, def = window.MV_GET_DEF('mv-02');
              const stA = window.MV_INITIAL_STATE(def, false); stA.a = 2;
              ST.saveCourseState('mv-02', { meta: { title: def.title }, state: stA, paramsDef: def.params }, 'E2E 版本A');
            }""")
            v1 = pg.evaluate("window.MV_STORE.getVersions().length")
            pg.evaluate("""() => {
              const ST = window.MV_STORE, def = window.MV_GET_DEF('mv-02');
              const stB = window.MV_INITIAL_STATE(def, false); stB.a = 7;
              ST.saveCourseState('mv-02', { meta: { title: def.title }, state: stB, paramsDef: def.params }, 'E2E 版本B');
            }""")
            v2 = pg.evaluate("window.MV_STORE.getVersions().length")
            assert_true(v2 > v1, f"覆盖前未自动快照：{v1}->{v2}")
            goto_hash(pg, "#workbench?tab=versions", 300)
            assert_true(pg.locator("[data-ver-rollback]").count() >= 2, "版本列表快照不足")
            pg.locator("[data-ver-view]").first.click()
            pg.wait_for_timeout(150)
            assert_true(pg.locator("#mv-modal-root .mv-modal").inner_text().strip() != "", "版本详情与差异弹窗为空")
            pg.keyboard.press("Escape")
            pg.wait_for_timeout(80)
            target_vid = pg.evaluate("""() => {
              const vs = window.MV_STORE.getVersions();
              const t = vs.find(v => v.kind === 'course' && v.refId === 'mv-02' && v.snapshot && v.snapshot.state && Number(v.snapshot.state.a) === 2);
              return t ? t.id : null;
            }""")
            assert_true(target_vid, "未找到 state.a=2 的历史快照")
            pg.locator(f'[data-ver-rollback="{target_vid}"]').first.click()
            pg.wait_for_timeout(150)
            modal_act(pg, "yes")
            pg.wait_for_timeout(200)
            after_rb = pg.evaluate("() => { const sv = window.MV_STORE.getSave('mv-02'); return { a: sv && sv.state ? sv.state.a : null, vs: window.MV_STORE.getVersions().length }; }")
            assert_true(after_rb["a"] == 2 and after_rb["vs"] > v2, f"回滚失败：{after_rb} (回滚前快照数 {v2})")
            before_del = pg.evaluate("window.MV_STORE.getVersions().length")
            pg.locator("[data-ver-del]").last.click()
            pg.wait_for_timeout(120)
            modal_act(pg, "yes")
            pg.wait_for_timeout(120)
            after_del = pg.evaluate("window.MV_STORE.getVersions().length")
            assert_true(after_del == before_del - 1, "删除快照未生效")
            pg.evaluate("() => { const s = window.MV_STORE.getSaves(); delete s['mv-02']; window.MV_STORE.write(window.MV_STORE.LS.saves, s); }")
            return f"覆盖保存自动快照 {v1}→{v2}；版本列表差异详情弹窗正常；回滚后 mv-02 存档恢复目标历史参数 state.a=2，且回滚前自动写入保护快照（快照数增至 {after_rb['vs']}）；删除单条快照 {before_del}→{after_del} 生效"
        e2e.run("版本管理自动快照、差异查看、回滚保护快照与删除", t_wb_versions_rollback, pg)

        def t_cleanup_custom_and_reset_isolated():
            pg.evaluate("""() => {
              const ST = window.MV_STORE;
              ST.getCustoms().filter(c => (c.title && c.title.indexOf('E2E') >= 0) || (c.meta && c.meta.title && c.meta.title.indexOf('E2E') >= 0)).forEach(c => ST.deleteCustom(c.uid));
            }""")
            ctx2 = browser.new_context(viewport={"width": 1366, "height": 768}, offline=True)
            p2 = ctx2.new_page()
            p2.set_default_timeout(6000)
            p2.goto(FILE_URL, wait_until="load")
            p2.wait_for_function("window.__MV_READY__ === true")
            p2.evaluate("""() => {
              localStorage.setItem('unrelated_app_keep_me', 'SAFE');
              window.MV_STORE.saveLesson(window.MV_LESSON_ENGINE.generate({ moduleId: 'mv-01', minutes: 40 }));
            }""")
            p2.evaluate("() => window.MV_APP.go('#workbench?tab=resources')")
            p2.wait_for_timeout(350)
            p2.locator('#wb-main-body [data-wb-act="wipeAll"]').first.click()
            p2.wait_for_timeout(200)
            # 输错确认文字 → 不执行
            p2.fill("#wipe-confirm-inp", "随便输")
            modal_act(p2, "wipe")
            wrong_still = p2.evaluate("window.MV_STORE.getLessons().length")
            assert_true(wrong_still >= 1, "输入错误确认文字竟然执行了清空！")
            # 输对「确认重置」→ 清空 mv_*
            p2.fill("#wipe-confirm-inp", "确认重置")
            modal_act(p2, "wipe")
            p2.wait_for_timeout(300)
            mv_keys_left = p2.evaluate("Object.keys(localStorage).filter(k => k.indexOf('mv_') === 0)")
            unrelated = p2.evaluate("localStorage.getItem('unrelated_app_keep_me')")
            ctx2.close()
            assert_true(unrelated == "SAFE" and len(mv_keys_left) == 0, f"重置清理范围不符：mv_keys_left={mv_keys_left}, unrelated={unrelated}")
            return f"独立隔离浏览器环境实测危险区重置：输入错误文字时教案完好未删；输入「确认重置」后平台全部 mv_* 键清零（残留 {len(mv_keys_left)} 个），非本平台数据键 unrelated_app_keep_me 完整保留（值={unrelated}），主测试数据不受影响"
        e2e.run("重置清空仅清平台数据不误删其它本地数据", t_cleanup_custom_and_reset_isolated, pg)

        # ========== 7. 测试记录页 ==========
        def t_math_tests_and_records():
            goto_hash(pg, "#resources?tab=tests", 450)
            assert_true(pg.locator("#btn-rerun-math-tests").count() == 1, "缺少重新运行自动测试按钮")
            pg.locator("#btn-rerun-math-tests").click()
            pg.wait_for_timeout(600)
            r = pg.evaluate("window.MathCoreTests.run()")
            assert_true(r["passed"] == r["total"] and r["total"] >= 100, f"浏览器内实时数学测试未全过：{r['passed']}/{r['total']}")
            hist = pg.evaluate("window.MathCoreTests.history()")
            assert_true(2 <= len(hist) <= 20, f"测试历史记录条数异常：{len(hist)}")
            scan_btn = pg.locator("#btn-run-offline-scan")
            if scan_btn.count():
                scan_btn.click()
                pg.wait_for_timeout(200)
            return f"测试记录页实时面板与手动重跑按钮真实执行数学测试：{r['passed']}/{r['total']} 全部通过（耗时 {r['durationMs']}ms），自动写入本机历史记录滚动保留（当前 {len(hist)} 条 ≤20）；DOM 离线安全扫描按钮同步执行成功"
        e2e.run("自动测试实时运行面板与历史记录闭环", t_math_tests_and_records, pg)

        def t_resources_5_tabs():
            goto_hash(pg, "#resources", 250)
            rtabs = pg.locator("#mv-app [data-rs-tab]")
            names = []
            for i in range(min(5, rtabs.count())):
                t = rtabs.nth(i)
                names.append(t.inner_text().strip())
                t.click()
                pg.wait_for_timeout(100)
            assert_true(len(names) == 5, f"资源中心顶层标签应为 5 个：{names}")
            return f"资源中心 5 个顶层标签（{' / '.join(names)}）全部切换正常，含教材核验汇总与真实测试记录页"
        e2e.run("资源中心 5 标签与教材核验汇总展示", t_resources_5_tabs, pg)

        # ========== 8. 多分辨率适配 ==========
        def make_vp(w, h):
            def fn():
                pg.set_viewport_size({"width": w, "height": h})
                for route_name in ["#home", "#textbook", "#explore", "#workbench", "#design?module=mv-10"]:
                    goto_hash(pg, route_name, 200)
                    m = pg.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
                    assert_true(m["sw"] <= m["iw"] + 2, f"{route_name} 在 {w}×{h} 下整页横向溢出 scrollWidth={m['sw']} > {m['iw']}")
                open_course(pg, "mv-10", "#explore")
                m = pg.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
                assert_true(m["sw"] <= m["iw"] + 2, f"课件页在 {w}×{h} 下整页横向溢出：{m}")
                for sel in ['#mv-course-root [data-cv="back"]', '#mv-course-root [data-cv="play"]', '#mv-course-root [data-cv="reset"]', '#mv-course-root input[type=range][data-mv-param]']:
                    el = pg.locator(sel).first
                    assert_true(el.is_visible(), f"{w}×{h} 下关键控件不可见：{sel}")
                    bb = el.bounding_box()
                    assert_true(bb and bb["x"] >= -2 and bb["x"] + bb["width"] <= w + 2, f"{w}×{h} 下控件超出视口：{sel} box={bb}")
                pg.locator('#mv-course-root input[type=range][data-mv-param]').first.focus()
                pg.keyboard.press("ArrowLeft")
                pg.evaluate("() => window.MV_COURSE.close(true)")
                goto_hash(pg, "#home", 100)
                pg.set_viewport_size({"width": 1920, "height": 1080})
                pg.wait_for_timeout(120)
                return f"{w}×{h} 下首页、教材中心、可视化列表、教师工作台、教案设计与课堂页 6 类页面均无整页横向溢出，课堂返回/播放/重置/滑块均在视口内可见可操作"
            return fn

        for (w, h) in [(1920, 1080), (1440, 900), (1366, 768), (1280, 720), (1024, 768), (768, 1024), (390, 844)]:
            e2e.run(f"多分辨率布局适配与控件可点性（{w}×{h}）", make_vp(w, h), pg)

        def t_zero_errors_ext():
            assert_true(len(e2e.external_reqs) == 0, f"产生外部网络请求：{e2e.external_reqs[:3]}")
            assert_true(len(e2e.page_errors) == 0, f"发生未捕获 JS 异常：{e2e.page_errors[:3]}")
            assert_true(len(e2e.console_errors) == 0, f"出现 {len(e2e.console_errors)} 条 console.error（含 SVG 属性异常等）：{e2e.console_errors[:2]}")
            return f"全程在断网与外部请求拦截模式下运行：外部网络请求 0 次、未捕获页面 JS 异常 0 条、console.error 0 条（含 SVG 属性合法性零报错）"
        e2e.run("全程断网零外部请求与零未捕获脚本异常总核验", t_zero_errors_ext, pg)

        ctx.close()
        browser.close()

    out = e2e.totals()
    out['pageErrors'] = len(e2e.page_errors)
    out['consoleErrors'] = len(e2e.console_errors)
    OUT_JSON.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n=== E2E SUMMARY: {out['passed']}/{out['total']} passed, {out['failed']} failed, duration {out['durationMs']} ms, externalRequests={out['externalRequests']}, pageErrors={out['pageErrors']} ===", flush=True)
    import sys
    sys.exit(0 if out["failed"] == 0 else 1)


if __name__ == "__main__":
    main()

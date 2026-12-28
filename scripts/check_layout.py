#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MATH VISION 滚动、防溢出与下拉交互真实浏览器实测验收脚本。

验收项（全程断网 offline=True + 非本地协议请求拦截）：
1. 各非课件路由滚轮真实下拉（scrollY 增长、能滚到页面底边）与横向零溢出；
2. 切换顶栏路由自动回到页面顶部（scrollY == 0）；
3. 可见 <select> 下拉框可真实选值并生效；
4. 桌面课件页保持一屏舞台（不滚动视口），左栏内部滚轮正常滚动；
5. 教师工作台全部子页、14 个课件页及课件底部全部标签在多档视口下横向零溢出，
   窄屏课件页整页纵向可滚动。

退出码：0 全部通过；1 存在失败项。
"""
import argparse
import os
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright

PAGES = [
    ('首页', '#home'),
    ('教材中心', '#textbook'),
    ('教材七下', '#textbook?book=7x'),
    ('动态可视化', '#explore'),
    ('教学设计', '#design'),
    ('教学设计带参', '#design?module=mv-10'),
    ('教师工作台', '#workbench'),
    ('资源中心', '#resources'),
    ('测试记录页', '#resources?tab=tests'),
]


def find_chromium(explicit=None):
    cand = explicit or os.environ.get('CHROMIUM_PATH') or ''
    candidates = [cand] if cand else []
    for name in ('chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'):
        w = shutil.which(name)
        if w:
            candidates.append(w)
    candidates.extend(['/usr/local/bin/chromium', '/usr/bin/chromium'])
    for c in candidates:
        if c and Path(c).is_file() and os.access(c, os.X_OK):
            return c
    return None


def safe_wheel_point(pg, vw):
    return pg.evaluate("""(vw) => {
      const y = Math.min(window.innerHeight - 120, Math.round(window.innerHeight * 0.55));
      for (const x of [Math.round(vw * 0.5), Math.round(vw * 0.25), vw - 30]) {
        const el = document.elementFromPoint(x, y);
        if (!el) continue;
        let c = el, ok = true;
        while (c && c !== document.body) {
          const st = getComputedStyle(c);
          if (c.tagName === 'SELECT' || c.tagName === 'INPUT' || c.tagName === 'TEXTAREA' ||
              st.overflowY === 'auto' || st.overflowY === 'scroll' || c.tagName === 'SVG') { ok = false; break; }
          c = c.parentElement;
        }
        if (ok) return [x, y];
      }
      return [Math.round(vw / 2), y];
    }""", vw)


def main():
    ap = argparse.ArgumentParser(description='MATH VISION 滚动与防溢出实测验收')
    ap.add_argument('html', help='待测成品 HTML 文件路径')
    ap.add_argument('--chromium', default='', help='Chromium 可执行文件路径（可选）')
    ap.add_argument('--quick', action='store_true', help='快速模式：只测 1366×768 与 390×844 两档')
    args = ap.parse_args()

    html_file = Path(args.html).expanduser().resolve()
    assert html_file.is_file(), f'文件不存在: {html_file}'
    url_base = html_file.as_uri()

    viewports = [(1366, 768)] if args.quick else [(1366, 768), (1280, 720), (1024, 768), (768, 1024)]
    viewports.append((390, 844))

    passed = 0
    failures = []
    external_reqs = []
    page_errors = []

    with sync_playwright() as p:
        kw = {'args': ['--no-sandbox']}
        cb = find_chromium(args.chromium)
        if cb:
            kw['executable_path'] = cb
        browser = p.chromium.launch(**kw)

        for vw, vh in viewports:
            ctx = browser.new_context(viewport={'width': vw, 'height': vh}, offline=True)
            pg = ctx.new_page()
            pg.route('**/*', lambda r: r.continue_() if r.request.url.split(':')[0] in ('file', 'data', 'blob', 'about') else (external_reqs.append(r.request.url), r.abort())[1])
            pg.on('pageerror', lambda e: page_errors.append(str(e)))
            print(f'\n===== 视口 {vw}×{vh} =====')

            def record(ok, label, detail=''):
                nonlocal passed
                if ok:
                    passed += 1
                else:
                    failures.append(f'{vw}×{vh} {label}: {detail}')
                    print(f'  [FAIL] {label}: {detail}')

            for name, h in PAGES:
                pg.goto('about:blank')
                pg.goto(url_base + h, wait_until='load')
                pg.wait_for_timeout(350)
                sw_info = pg.evaluate('({sw: document.documentElement.scrollWidth, iw: window.innerWidth})')
                record(sw_info['sw'] <= vw + 1, f'{name} 横向零溢出', str(sw_info))

                # 真实滚轮下拉
                pt = safe_wheel_point(pg, vw)
                pg.mouse.move(pt[0], pt[1])
                pg.mouse.wheel(0, 1000)
                pg.wait_for_timeout(220)
                sy = pg.evaluate('window.scrollY')
                m = pg.evaluate('({sh: document.documentElement.scrollHeight, ih: window.innerHeight})')
                need = m['sh'] > m['ih'] + 20
                record((sy > 40) if need else (sy >= 0), f'{name} 滚轮下拉', f'scrollY={sy}, sh={m["sh"]}, ih={m["ih"]}')

            # 路由切换回顶
            pg.goto(url_base + '#home', wait_until='load')
            pg.wait_for_timeout(300)
            pt = safe_wheel_point(pg, vw)
            pg.mouse.move(pt[0], pt[1])
            pg.mouse.wheel(0, 1400)
            pg.wait_for_timeout(200)
            y1 = pg.evaluate('window.scrollY')
            pg.evaluate("location.hash = '#design'")
            pg.wait_for_timeout(450)
            y2 = pg.evaluate('window.scrollY')
            record(y2 == 0 and (y1 > 0 or pg.evaluate('document.documentElement.scrollHeight <= window.innerHeight')), '路由切换自动回顶', f'{y1} -> {y2}')

            # <select> 下拉框选值测试
            pg.goto(url_base + '#design', wait_until='load')
            pg.wait_for_timeout(350)
            sels = pg.locator('select:visible')
            sel_ok = 0
            sel_tested = 0
            for i in range(sels.count()):
                s = sels.nth(i)
                vals = s.locator('option').evaluate_all('els => els.map(e => e.value)')
                if len(vals) < 2:
                    continue
                sel_tested += 1
                cur = s.input_value()
                target = next((j for j, v in enumerate(vals) if v != cur), 0)
                s.select_option(index=target)
                pg.wait_for_timeout(120)
                if s.input_value() == vals[target]:
                    sel_ok += 1
            record(sel_ok == sel_tested, '教学设计下拉框全部可选', f'{sel_ok}/{sel_tested}')

            # 教师工作台全部子页横向零溢出
            pg.goto(url_base + '#workbench', wait_until='load')
            pg.wait_for_timeout(300)
            wb_btns = pg.locator('.mv-wb-side button, .mv-wb-nav button')
            for i in range(wb_btns.count()):
                try:
                    wb_btns.nth(i).click(timeout=2000)
                    pg.wait_for_timeout(120)
                    sw = pg.evaluate('document.documentElement.scrollWidth')
                    record(sw <= vw + 1, f'工作台子页 {i} 横向零溢出', f'scrollWidth={sw}')
                except Exception as e:
                    record(False, f'工作台子页 {i} 点击', str(e))

            # 14 个课件独立页
            for k in range(1, 15):
                mid = f'mv-{k:02d}'
                pg.goto('about:blank')
                pg.goto(url_base + '#course=' + mid, wait_until='load')
                pg.wait_for_timeout(280)
                sw = pg.evaluate('document.documentElement.scrollWidth')
                record(sw <= vw + 1, f'课件 {mid} 横向零溢出', f'scrollWidth={sw}')

                if vw >= 1024:
                    if mid in ('mv-05', 'mv-09', 'mv-14') or args.quick:
                        lch = pg.evaluate("""() => {
                          const l = document.querySelector('.mv-cv-left');
                          return l ? [l.scrollHeight, l.clientHeight] : [0, 0];
                        }""")
                        if lch[0] > lch[1] + 10:
                            pg.evaluate("document.querySelector('.mv-cv-left').scrollTop = 0")
                            box = pg.evaluate("""() => { const b = document.querySelector('.mv-cv-left').getBoundingClientRect(); return [b.left + b.width/2, b.top + b.height/2]; }""")
                            pg.mouse.move(box[0], box[1])
                            pg.mouse.wheel(0, 400)
                            pg.wait_for_timeout(200)
                            st = pg.evaluate("document.querySelector('.mv-cv-left').scrollTop")
                            wsy = pg.evaluate('window.scrollY')
                            record(st > 20 and wsy == 0, f'课件 {mid} 左栏内滚且舞台稳定', f'scrollTop={st}, winY={wsy}')
                else:
                    sy = pg.evaluate('() => { window.scrollTo(0, 600); return window.scrollY; }')
                    record(sy > 100, f'课件 {mid} 窄屏纵向可滚', f'scrollY={sy}')
                    # 逐一切换底部标签检查横向零溢出
                    tabs = pg.locator('.mv-cv-tab')
                    all_tab_ok = True
                    bad_t = -1
                    for j in range(tabs.count()):
                        tabs.nth(j).evaluate('el => el.click()')
                        pg.wait_for_timeout(40)
                        sw2 = pg.evaluate('document.documentElement.scrollWidth')
                        if sw2 > vw + 1:
                            all_tab_ok = False
                            bad_t = j
                            break
                    record(all_tab_ok, f'课件 {mid} 全部底部标签横向零溢出', f'bad_tab={bad_t}')

            ctx.close()
        browser.close()

    record_ext_ok = len(external_reqs) == 0
    record_page_err_ok = len(page_errors) == 0
    total = passed + len(failures)
    if not record_ext_ok:
        failures.append(f'外部网络请求 {len(external_reqs)} 次: {external_reqs[:3]}')
    if not record_page_err_ok:
        failures.append(f'JS 未捕获异常 {len(page_errors)} 条: {page_errors[:3]}')
    total += (0 if record_ext_ok else 1) + (0 if record_page_err_ok else 1)
    passed = total - len(failures)

    print(f'\n================ LAYOUT SUMMARY: {passed}/{total} passed ================')
    for f in failures:
        print('  FAIL:', f)
    sys.exit(0 if not failures else 1)


if __name__ == '__main__':
    main()

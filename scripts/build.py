#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""MATH VISION 平台单文件离线 HTML 打包脚本。

读取 src/ 源码，按固定依赖顺序拼接 JS/CSS，调用 interactive-teaching 技能的
scripts/inline.py 完成离线资产内联与外链安全校验。不依赖任何写死的项目绝对路径。
"""
import argparse
import glob
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

JS_ORDER = [
    'textbook_data.js',
    'data.js',
    'mathcore.js',
    'draw-utils.js',
    'mv-modules-a.js',
    'mv-modules-b.js',
    'mv-modules-c.js',
    'storage.js',
    'registry.js',
    'lesson-engine.js',
    'math-tests.js',
    'e2e-data.js',
    'course.js',
    'pages-a.js',
    'pages-b.js',
    'app.js',
]

DEFAULT_OUT_NAME = 'MATH_VISION_初中数学动态可视化教学平台.html'


def find_inline_py(explicit=None):
    """定位 interactive-teaching/scripts/inline.py。"""
    candidates = []
    if explicit:
        candidates.append(Path(explicit))
    env_p = os.environ.get('INTERACTIVE_TEACHING_SKILL')
    if env_p:
        candidates.append(Path(env_p) / 'scripts' / 'inline.py')

    # 向上遍历本脚本祖先目录，寻找 .skills 或同级技能目录下的 interactive-teaching
    here = Path(__file__).resolve()
    for anc in here.parents:
        candidates.append(anc / '.skills' / 'interactive-teaching' / 'scripts' / 'inline.py')
        candidates.append(anc / 'interactive-teaching' / 'scripts' / 'inline.py')

    home = Path.home()
    candidates.append(home / '.doubao/agent_mode/workspace/.skills/interactive-teaching/scripts/inline.py')
    candidates.extend(
        Path(p) for p in glob.glob('/home/*/.doubao/agent_mode/workspace/.skills/interactive-teaching/scripts/inline.py')
    )

    for c in candidates:
        c = c.expanduser().resolve()
        if c.is_file():
            return c
    raise FileNotFoundError(
        '未找到 interactive-teaching 技能的 scripts/inline.py。请通过 --skill-root 指定该技能目录，'
        '或设置环境变量 INTERACTIVE_TEACHING_SKILL。'
    )


def node_check(src_dir):
    node = shutil.which('node')
    if not node:
        print('[build] 未检测到 node，跳过 node --check 预检（浏览器端测试仍会兜底）')
        return
    for fn in JS_ORDER:
        p = src_dir / fn
        subprocess.run([node, '--check', str(p)], check=True)
    print('[build] node --check 16 个 JS 语法预检全部通过')


def main():
    ap = argparse.ArgumentParser(description='打包 MATH VISION 平台为单文件离线 HTML')
    default_src = Path(__file__).resolve().parents[1] / 'assets' / 'platform-src' / 'src'
    ap.add_argument('--src', default=str(default_src), help='源码 src 目录（默认使用技能内置源码）')
    ap.add_argument('--out', default=DEFAULT_OUT_NAME, help='最终输出 HTML 路径（默认当前目录下标准文件名）')
    ap.add_argument('--draft', default='', help='中间草稿 page.html 路径（默认与输出文件同目录）')
    ap.add_argument('--title', default='', help='可选：自定义页面 <title> 标题')
    ap.add_argument('--brand', default='', help='可选：自定义左上角品牌中文副标题')
    ap.add_argument('--skill-root', default='', help='interactive-teaching 技能目录（默认自动查找）')
    args = ap.parse_args()

    src_dir = Path(args.src).expanduser().resolve()
    assert (src_dir / 'template.html').is_file(), f'src 目录缺少 template.html: {src_dir}'
    out_file = Path(args.out).expanduser().resolve()
    out_file.parent.mkdir(parents=True, exist_ok=True)
    page_out = Path(args.draft).expanduser().resolve() if args.draft else out_file.parent / 'page.html'

    node_check(src_dir)

    tpl = (src_dir / 'template.html').read_text(encoding='utf-8')
    styles = (src_dir / 'styles.css').read_text(encoding='utf-8')
    assert '/*@inline styles.css*/' in tpl, 'template.html 缺少 /*@inline styles.css*/ 占位符'
    assert '<!--@mv-src-->' in tpl, 'template.html 缺少 <!--@mv-src--> 占位符'
    # 用自有 CSS 替换占位，避免 inline.py 去技能 assets 查找不存在的 styles.css
    tpl = tpl.replace('/*@inline styles.css*/', styles)

    scripts = []
    for fn in JS_ORDER:
        code = (src_dir / fn).read_text(encoding='utf-8')
        code = re.sub(r'</script', r'<\\/script', code, flags=re.I)
        scripts.append('<script>\n' + code + '\n</script>')
    tpl = tpl.replace('<!--@mv-src-->', '\n'.join(scripts))

    if args.title:
        tpl = re.sub(r'<title>.*?</title>', lambda _: '<title>' + args.title + '</title>', tpl, count=1, flags=re.S)
    if args.brand:
        tpl = re.sub(r'(<small>)初中数学动态可视化(</small>)', r'\g<1>' + args.brand + r'\g<2>', tpl, count=1)

    page_out.write_text(tpl, encoding='utf-8')
    print(f'[build] 已写出草稿 {page_out} ({len(tpl.encode("utf-8"))} bytes)')

    inline_py = find_inline_py(args.skill_root)
    cmd = [sys.executable, str(inline_py), str(page_out), '-o', str(out_file)]
    print('[build] Running:', ' '.join(cmd))
    subprocess.run(cmd, check=True)
    size_kb = out_file.stat().st_size // 1024
    print(f'BUILD_OK: {out_file} ({size_kb} KB)')


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把技能内置的 MATH VISION 工程源码释放到指定工作目录，供安全地二次开发。

不会在技能目录内直接改文件；若目标目录已有 src/，默认拒绝覆盖以防误毁用户改动。
"""
import argparse
from pathlib import Path
import shutil
import sys


def main():
    ap = argparse.ArgumentParser(description='释放 MATH VISION 工程源码到工作目录')
    ap.add_argument('--dest', required=True, help='目标工程目录（例如 /path/to/work/math-vision）')
    ap.add_argument('--force', action='store_true', help='强制覆盖目标目录中已有的 src/ 与 tests/e2e.py')
    args = ap.parse_args()

    skill_root = Path(__file__).resolve().parents[1]
    bundled_src = skill_root / 'assets' / 'platform-src' / 'src'
    bundled_tests = skill_root / 'assets' / 'platform-src' / 'tests'
    assert bundled_src.is_dir(), f'技能内置源码不存在: {bundled_src}'

    dest = Path(args.dest).expanduser().resolve()
    if (dest / 'src').exists() and not args.force:
        print(f'拒绝释放：{dest / "src"} 已存在。为防止覆盖已有修改，请换一个新目录，或确认后加 --force。', file=sys.stderr)
        sys.exit(2)

    dest.mkdir(parents=True, exist_ok=True)
    shutil.copytree(bundled_src, dest / 'src', dirs_exist_ok=True)
    (dest / 'tests').mkdir(parents=True, exist_ok=True)
    shutil.copy2(bundled_tests / 'e2e.py', dest / 'tests' / 'e2e.py')
    if (bundled_tests / 'e2e-results.json').is_file():
        shutil.copy2(bundled_tests / 'e2e-results.json', dest / 'tests' / 'e2e-results.json')

    # 生成目标目录本地的一键打包包装器，代理调用技能中的 build.py
    skill_build = Path(__file__).resolve().parent / 'build.py'
    wrapper = (
        '#!/usr/bin/env python3\n'
        '# -*- coding: utf-8 -*-\n'
        '"""本地一键重打包包装器：调用 aiwuxianweilaicsskill 技能的 build.py。"""\n'
        'import subprocess, sys\n'
        f'SKILL_BUILD = {str(skill_build)!r}\n'
        f'SRC = {str(dest / "src")!r}\n'
        f'OUT = {str(dest / "MATH_VISION_初中数学动态可视化教学平台.html")!r}\n'
        f'DRAFT = {str(dest / "page.html")!r}\n'
        'cmd = [sys.executable, SKILL_BUILD, "--src", SRC, "--out", OUT, "--draft", DRAFT] + sys.argv[1:]\n'
        'subprocess.run(cmd, check=True)\n'
    )
    (dest / 'build.py').write_text(wrapper, encoding='utf-8')
    print(f'EXPORT_OK: 工程已释放到 {dest}')
    print(f'  源码目录: {dest / "src"}')
    print(f'  一键打包: {sys.executable} {dest / "build.py"}')
    print(f'  E2E 测试: {sys.executable} {dest / "tests" / "e2e.py"} --html {dest / "MATH_VISION_初中数学动态可视化教学平台.html"} --out {dest / "tests" / "e2e-results.json"}')


if __name__ == '__main__':
    main()

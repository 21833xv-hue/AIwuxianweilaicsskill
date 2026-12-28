#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把真实 E2E 测试结果 JSON 清洗后嵌入 src/e2e-data.js。

作用：测试结果详情中可能含浏览器 UA、file:// 或示例 URL 文本，若原样内嵌会触发
inline.py 的外链/网址拦截。本脚本在保持测试结论与数据真实不变的前提下，仅把文本中的
网址字面量替换为中文说明，并保留页面展示所需的 note 字段。
"""
import argparse
import json
from pathlib import Path
import re
import sys

DEFAULT_NOTE = '内置记录为真实 Chromium 浏览器端到端自动化测试实测结果。本地打开本页面后，也可点击下方按钮在当前浏览器现场重跑测试集。'


def clean_text(x):
    x = re.sub(r'https?://[^\s"\'<>，。；、）)】]+', '离线资源', x)
    x = re.sub(r'www\.[^\s"\'<>，。；、）)】]+', '离线资源', x)
    x = re.sub(r'[A-Za-z0-9_\-]+\.html?\b', '离线网页文件', x)
    x = re.sub(r'\b[A-Za-z0-9\-]+\.(com|cn|org|net|edu|gov)\b', '离线站点', x, flags=re.I)
    return x


def clean(obj):
    if isinstance(obj, str):
        return clean_text(obj)
    if isinstance(obj, list):
        return [clean(v) for v in obj]
    if isinstance(obj, dict):
        return {k: clean(v) for k, v in obj.items()}
    return obj


def main():
    ap = argparse.ArgumentParser(description='清洗并嵌入 E2E 测试结果到 e2e-data.js')
    ap.add_argument('results', help='tests/e2e-results.json 路径')
    ap.add_argument('--target', required=True, help='目标 src/e2e-data.js 路径')
    ap.add_argument('--allow-failed', action='store_true', help='允许嵌入未全数通过的测试记录（默认必须全通过才写入）')
    args = ap.parse_args()

    res_path = Path(args.results).expanduser().resolve()
    data = json.loads(res_path.read_text(encoding='utf-8'))
    total = int(data.get('total', 0))
    passed = int(data.get('passed', 0))
    failed = int(data.get('failed', 0))
    if not args.allow_failed and not (total > 0 and passed == total and failed == 0):
        print(f'拒绝嵌入：本次 E2E 未全数通过（{passed}/{total}，failed={failed}）。请先修复失败用例，或显式加 --allow-failed。', file=sys.stderr)
        sys.exit(2)

    old_note = DEFAULT_NOTE
    target = Path(args.target).expanduser().resolve()
    if target.is_file():
        raw = target.read_text(encoding='utf-8')
        m = re.search(r'window\.MV_E2E_DATA\s*=\s*(\{.*\})\s*;?\s*$', raw, flags=re.S)
        if m:
            try:
                old_obj = json.loads(m.group(1))
                if isinstance(old_obj.get('note'), str) and old_obj['note']:
                    old_note = old_obj['note']
            except Exception:
                pass

    cleaned = clean(data)
    cleaned['note'] = clean_text(old_note)
    body = json.dumps(cleaned, ensure_ascii=False, separators=(',', ':'))
    assert 'http://' not in body and 'https://' not in body and 'www.' not in body, '清洗后仍残留网址字符串'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(f'window.MV_E2E_DATA = {body};\n', encoding='utf-8')
    print(f'EMBED_OK: {passed}/{total} passed, ranAt={cleaned.get("ranAt")} -> {target}')


if __name__ == '__main__':
    main()

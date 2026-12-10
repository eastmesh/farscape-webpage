#!/usr/bin/env python3
"""Copy the shared pieces in partials/ into every page, between <!-- partial:NAME --> markers.

Run after editing anything in partials/:   python3 tools/sync-partials.py
The pages stay plain HTML that any static host can serve; this script is the only "build" step.
"""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
parts = {p.stem: p.read_text().strip() for p in (root / 'partials').iterdir() if p.suffix in ('.html', '.svg')}
changed = 0
for page in sorted(root.glob('*.html')):
    text = page.read_text()
    def fill(m):
        name = m.group(1)
        if name not in parts:
            sys.exit(f'{page.name}: no partials/{name}.html or .svg')
        return f'<!-- partial:{name} -->\n{parts[name]}\n<!-- /partial:{name} -->'
    new = re.sub(r'<!-- partial:([\w-]+) -->.*?<!-- /partial:\1 -->', fill, text, flags=re.S)
    if new != text:
        page.write_text(new); changed += 1
        print('updated', page.name)
print(f'{changed} page(s) changed')

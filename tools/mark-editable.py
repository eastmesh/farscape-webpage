#!/usr/bin/env python3
"""Give every block of text in <main> a data-edit="N" id, so the website editor (tools/editor/server.py) can change it.

Run after adding new text to a page:   python3 tools/mark-editable.py
Existing ids are kept; new blocks get the next free number on that page. The editor saves a block by
finding its data-edit id in the page's HTML, so never reuse or renumber them by hand.

Marked: headings, paragraphs, list items, figure captions, <summary> and .eyebrow labels, when they
hold only text and inline markup. Skipped: blocks with an id (or in a list or table with one, which
the page's JavaScript fills in), and blocks holding buttons, images, form controls or other blocks.
"""
import pathlib, re, sys
from html.parser import HTMLParser

root = pathlib.Path(__file__).resolve().parent.parent
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
TARGET = {'h1', 'h2', 'h3', 'h4', 'p', 'li', 'figcaption', 'summary'}
BLOCK = {'p', 'div', 'ul', 'ol', 'li', 'pre', 'table', 'details', 'section', 'article', 'figure',
         'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'dl', 'form', 'header', 'footer', 'nav'}
CONTROL = {'button', 'img', 'input', 'select', 'textarea', 'video', 'audio', 'iframe', 'picture'}


class Node:
    def __init__(self, tag, attrs, start, raw, parent):
        self.tag, self.attrs, self.start, self.raw, self.parent = tag, dict(attrs), start, raw, parent
        self.children = []

    def descendants(self):
        for c in self.children:
            yield c
            yield from c.descendants()


class Tree(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.lines = [0]
        for m in re.finditer('\n', text):
            self.lines.append(m.end())
        self.root = Node('#root', [], 0, '', None)
        self.cur = self.root
        self.feed(text)

    def pos(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.pos(), self.get_starttag_text(), self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.pos(), self.get_starttag_text(), self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent


def is_target(n):
    if n.tag in TARGET:
        return True
    return n.tag == 'span' and 'eyebrow' in (n.attrs.get('class') or '').split()


def editable(n):
    # Lists and tables with an id are rebuilt by the page's JavaScript (release history, file lists).
    if 'id' in n.attrs or (n.parent and 'id' in n.parent.attrs and n.parent.tag in ('ul', 'ol', 'tbody', 'tr')):
        return False
    for d in n.descendants():
        if d.tag in BLOCK or d.tag in CONTROL or is_target(d):
            return False
    return True


def mark(page):
    text = page.read_text()
    tree = Tree(text)
    main = next((d for d in tree.root.descendants() if d.tag == 'main'), None)
    if not main:
        return 0
    used = [int(d.attrs['data-edit']) for d in tree.root.descendants() if (d.attrs.get('data-edit') or '').isdigit()]
    seen = set()
    for u in used:
        if u in seen:
            sys.exit(f'{page.name}: data-edit="{u}" is used twice')
        seen.add(u)
    nxt = max(used, default=0) + 1
    inserts = []

    def walk(n):
        nonlocal nxt
        for c in n.children:
            if is_target(c) and editable(c):
                if 'data-edit' not in c.attrs:
                    raw = c.raw
                    at = c.start + len(raw) - (2 if raw.endswith('/>') else 1)
                    inserts.append((at, f' data-edit="{nxt}"'))
                    nxt += 1
                continue  # never mark blocks inside a marked block
            walk(c)
    walk(main)
    for at, s in sorted(inserts, reverse=True):
        text = text[:at] + s + text[at:]
    if inserts:
        page.write_text(text)
    return len(inserts)


total = 0
for page in sorted(root.glob('*.html')):
    n = mark(page)
    total += n
    if n:
        print(f'{page.name}: marked {n} new block(s)')
print(f'{total} new block(s) marked')

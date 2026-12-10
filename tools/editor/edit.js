/*
 * Page editor, loaded only by tools/editor/server.py (never by the public site). Change any marked text
 * in place, on the real page in the look you choose. Only blocks marked data-edit="N" can be edited
 * (tools/mark-editable.py marks them).
 *
 * Changes are kept as drafts in this browser (across pages and reloads) until they are saved. Saving
 * writes every changed page back to disk through the server, and can commit and push them. Each block is
 * written back into the page's HTML by its data-edit id, so nothing outside the changed blocks is
 * touched, and a block that changed on disk since you started editing it is never overwritten.
 */
(function () {
  'use strict';

  var API = '/__editor/';
  var PAGE = decodeURIComponent(location.pathname.split('/').pop() || 'index.html');
  var DRAFTS_KEY = 'farscape-edit-drafts';

  // Inline markup an edit may contain, and the attributes each keeps. Anything else that was already in a
  // block (icons, live labels, links with ids or classes) is kept exactly as it was: an "atom".
  var INLINE = { STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', CODE: 'code', KBD: 'kbd', A: 'a', BR: 'br', SPAN: 'span' };
  var ATTRS = { a: ['href', 'rel', 'title'], span: ['class'] };
  var LABELS = { H1: 'Heading', H2: 'Heading', H3: 'Heading', H4: 'Heading', P: 'Paragraph', LI: 'List item', FIGCAPTION: 'Caption', SUMMARY: 'Summary', SPAN: 'Label' };

  var regions = {};      // id -> { el, atoms, srcAtoms, base, baseTpl, label }
  var drafts = loadDrafts();
  var srcText = null;    // this page's HTML on disk
  var info = {};         // what the server can do: { git, branch, remote }
  var ui = {};

  /* ---------- Storage ---------- */
  function loadDrafts() { try { return JSON.parse(localStorage.getItem(DRAFTS_KEY)) || {}; } catch (e) { return {}; } }
  function saveDrafts() {
    Object.keys(drafts).forEach(function (p) { if (!Object.keys(drafts[p]).length) delete drafts[p]; });
    try { localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts)); } catch (e) { /* private mode: drafts last for this page only */ }
  }
  function count() { var n = 0; Object.keys(drafts).forEach(function (p) { n += Object.keys(drafts[p]).length; }); return n; }

  /* ---------- Turning a block into clean HTML ---------- */
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;'); }
  function escAttr(s) { return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'); }
  // Write SVG children the way the pages do (<use .../>), and empty attributes as plain names (data-x).
  function tidy(html) {
    return html.replace(/<(use|path|circle|rect|line|polyline|polygon|ellipse)(\b[^>]*)><\/\1>/g, '<$1$2/>')
      .replace(/<[^>]+>/g, function (tag) { return tag.replace(/ ([\w:-]+)=""/g, ' $1'); });
  }
  // Browsers type spaces at line ends as non-breaking ones; keep only a deliberate, lone &nbsp;.
  function spaces(s) { return s.replace(/[ \u00a0]{2,}/g, function (run) { return run.indexOf(' ') >= 0 ? ' ' : run; }); }

  function isAtom(el) {
    var t = INLINE[el.tagName];
    if (!t) return true;
    var ok = ATTRS[t] || [];
    for (var i = 0; i < el.attributes.length; i++) if (ok.indexOf(el.attributes[i].name) < 0) return true;
    return false;
  }
  function atomNodes(root) {
    var out = [];
    (function walk(n) { Array.prototype.forEach.call(n.children, function (c) { if (isAtom(c)) out.push(c); else walk(c); }); })(root);
    return out;
  }
  // Mark a block's atoms and return their original HTML, in order.
  function takeAtoms(el) {
    var nodes = atomNodes(el), html = nodes.map(function (n) { return tidy(n.outerHTML); });
    nodes.forEach(function (n, i) { n.setAttribute('data-fe-atom', i); });
    return { nodes: nodes, html: html };
  }

  function ser(node, atom) {
    var out = '';
    Array.prototype.forEach.call(node.childNodes, function (c) {
      if (c.nodeType === 3) { out += esc(spaces(c.data)); return; }
      if (c.nodeType !== 1) return;
      if (c.hasAttribute('data-fe-atom')) { out += atom(+c.getAttribute('data-fe-atom')); return; }
      var t = INLINE[c.tagName];
      if (t === 'br') { out += '<br>'; return; }
      var inner = ser(c, atom);
      if (!t) { out += inner; return; }                       // markup the browser added: keep its text
      var at = '';
      (ATTRS[t] || []).forEach(function (name) { var v = c.getAttribute(name); if (v) at += ' ' + name + '="' + escAttr(v) + '"'; });
      if ((t === 'span' && !at) || (t === 'a' && !c.getAttribute('href')) || !inner) { out += inner; return; }
      out += '<' + t + at + '>' + inner + '</' + t + '>';
    });
    return out;
  }
  function clean(html) { return html.replace(/<\/(strong|em|code|kbd)><\1>/g, '').replace(/(<br>)+$/, ''); }
  function placeholder(i) { return '<fe-atom n="' + i + '"></fe-atom>'; }
  function toTpl(el) { return clean(ser(el, placeholder)); }
  function fill(tpl, atomHtml) { return tpl.replace(/<fe-atom n="(\d+)"><\/fe-atom>/g, function (m, i) { return atomHtml[+i] || ''; }); }
  // Plain text of a block, with locked parts shown by their text (on this page) or as "…".
  function textOf(tpl, atoms) {
    var d = document.createElement('div');
    d.innerHTML = tpl.replace(/<fe-atom n="(\d+)"><\/fe-atom>/g, function (m, i) { return atoms && atoms[+i] ? esc(atoms[+i].textContent) : '…'; });
    return d.textContent.replace(/\s+/g, ' ').trim();
  }

  /* ---------- Writing blocks back into a page's HTML ---------- */
  function replaceInner(text, id, inner) {
    var open = new RegExp('<([a-zA-Z][a-zA-Z0-9]*)\\b[^>]*\\sdata-edit="' + id + '"[^>]*>', 'g');
    var m = open.exec(text);
    if (!m || open.exec(text)) return null;
    var tag = m[1], start = m.index + m[0].length, depth = 1, t;
    var re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'gi');
    re.lastIndex = start;
    while ((t = re.exec(text))) {
      depth += t[1] ? -1 : 1;
      if (!depth) return text.slice(0, start) + inner + text.slice(t.index);
    }
    return null;
  }

  // Apply one page's drafts to its HTML. A block is only written if it still matches what was edited.
  function applyEdits(text, page, entries) {
    var doc = new DOMParser().parseFromString(text, 'text/html'), conflicts = [];
    Object.keys(entries).forEach(function (id) {
      var d = entries[id], el = doc.querySelector('main [data-edit="' + id + '"]');
      if (!el) { conflicts.push({ page: page, id: id, why: 'is no longer on the page' }); return; }
      var atoms = takeAtoms(el);
      if (clean(ser(el, function (i) { return atoms.html[i]; })) !== d.base) {
        conflicts.push({ page: page, id: id, why: 'was changed by someone else since you edited it' }); return;
      }
      var next = replaceInner(text, id, fill(d.tpl, atoms.html));
      if (next === null) conflicts.push({ page: page, id: id, why: 'could not be found in the page’s HTML' });
      else text = next;
    });
    return { text: text, conflicts: conflicts };
  }

  /* ---------- Setting up the page ---------- */
  function sectionName(el) {
    var sec = el.closest('section, article');
    var h = sec && sec.querySelector('h1, h2, h3');
    if (!h || h === el) return '';
    return h.textContent.replace(/\s+/g, ' ').trim();
  }

  function baseline(source) {
    var doc = source ? new DOMParser().parseFromString(source, 'text/html') : null;
    Object.keys(regions).forEach(function (id) {
      var r = regions[id], src = doc && doc.querySelector('main [data-edit="' + id + '"]');
      if (src) {
        var sa = takeAtoms(src);
        r.srcAtoms = sa.html;
        r.base = clean(ser(src, function (i) { return sa.html[i]; }));
      } else {
        r.srcAtoms = r.atoms.map(function (n) { var c = n.cloneNode(true); c.removeAttribute('data-fe-atom'); c.removeAttribute('contenteditable'); return tidy(c.outerHTML); });
        r.base = clean(ser(r.el, function (i) { return r.srcAtoms[i]; }));
      }
      r.baseTpl = toTpl(r.el);
    });
  }

  function setTpl(r, tpl) {
    r.el.innerHTML = tpl;
    Array.prototype.forEach.call(r.el.querySelectorAll('fe-atom'), function (s) {
      var a = r.atoms[+s.getAttribute('n')];
      if (a) s.parentNode.replaceChild(a, s); else s.parentNode.removeChild(s);
    });
  }

  function mark(r) {
    var d = drafts[PAGE] && drafts[PAGE][r.id];
    r.el.classList.toggle('fe-changed', !!d);
    r.el.classList.toggle('fe-stale', !!(d && d.base !== r.base));
  }

  function changed(id) {
    var r = regions[id], tpl = toTpl(r.el), page = drafts[PAGE] || (drafts[PAGE] = {});
    if (tpl === r.baseTpl) delete page[id];
    else page[id] = { base: (page[id] && page[id].base) || r.base, baseTpl: (page[id] && page[id].baseTpl) || r.baseTpl, tpl: tpl, label: r.label };
    saveDrafts(); mark(r); refreshBar();
  }

  function init() {
    document.documentElement.classList.add('fe-on');
    Array.prototype.forEach.call(document.querySelectorAll('main [data-edit]'), function (el) {
      var id = el.getAttribute('data-edit'), atoms = atomNodes(el);
      atoms.forEach(function (n, i) { n.setAttribute('data-fe-atom', i); n.setAttribute('contenteditable', 'false'); });
      var where = sectionName(el);
      regions[id] = { id: id, el: el, atoms: atoms, label: (LABELS[el.tagName] || 'Text') + (where ? ' in “' + where + '”' : '') };
      el.setAttribute('contenteditable', 'true');
      el.setAttribute('spellcheck', 'true');
    });
    buildUi();
    fetch(API + 'info', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { info = j; }, function () {});
    loadSource(PAGE).then(function (s) { return s.text; }, function () { return null; })
      .then(function (text) {
        srcText = text;
        baseline(text);
        var mine = drafts[PAGE] || {};
        Object.keys(mine).forEach(function (id) {
          var r = regions[id];
          if (!r) return;
          if (!mine[id].baseTpl) mine[id].baseTpl = r.baseTpl;
          setTpl(r, mine[id].tpl);
        });
        Object.keys(regions).forEach(function (id) { mark(regions[id]); });
        refreshBar();
        var h = /^#fe-(\d+)$/.exec(location.hash);
        if (h && regions[h[1]]) show(h[1]);
      });
    bindEditing();
  }

  /* ---------- Editing behaviour ---------- */
  function regionOf(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentNode);
    el = el && el.closest ? el.closest('main [data-edit]') : null;
    return el && regions[el.getAttribute('data-edit')] ? el : null;
  }
  function previewing() { return document.documentElement.classList.contains('fe-preview'); }

  function bindEditing() {
    document.addEventListener('input', function (e) { var el = regionOf(e.target); if (el) changed(el.getAttribute('data-edit')); });
    document.addEventListener('keydown', function (e) {
      var el = regionOf(e.target);
      if (!el || previewing()) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.shiftKey) document.execCommand('insertLineBreak');
      } else if (e.key === 'Escape') {
        el.blur(); hideTools();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault(); openLink();
      } else if (e.key === ' ' && el.tagName === 'SUMMARY') {
        e.preventDefault(); document.execCommand('insertText', false, ' ');  // don't fold the <details>
      }
    });
    document.addEventListener('paste', function (e) {
      if (!regionOf(e.target) || previewing()) return;
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData('text/plain') || '';
      document.execCommand('insertText', false, t.replace(/\s+/g, ' '));
    });
    document.addEventListener('drop', function (e) { if (regionOf(e.target)) e.preventDefault(); });
    document.addEventListener('click', function (e) {
      var el = regionOf(e.target);
      if (el && !previewing() && el.tagName === 'SUMMARY') e.preventDefault();
    }, true);
    document.addEventListener('selectionchange', placeTools);
    window.addEventListener('scroll', placeTools, { passive: true });
    window.addEventListener('resize', placeTools);
  }

  /* ---------- Formatting toolbar ---------- */
  var savedRange = null;

  function currentRange() {
    var s = window.getSelection();
    if (!s.rangeCount) return null;
    var r = s.getRangeAt(0);
    return regionOf(r.commonAncestorContainer) ? r : null;
  }
  function placeTools() {
    if (ui.linkMode) return;
    var r = currentRange();
    if (!r || previewing()) { hideTools(); return; }
    var rect = r.getBoundingClientRect();
    if (!rect.width && !rect.height) rect = regionOf(r.commonAncestorContainer).getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) { hideTools(); return; }
    var t = ui.tools;
    t.hidden = false;
    var top = rect.top - t.offsetHeight - 8;
    if (top < 8) top = rect.bottom + 8;
    t.style.top = top + 'px';
    t.style.left = Math.max(8, Math.min(window.innerWidth - t.offsetWidth - 8, rect.left + rect.width / 2 - t.offsetWidth / 2)) + 'px';
    var code = closestIn(r.startContainer, 'code');
    ui.tools.querySelector('[data-cmd="code"]').classList.toggle('on', !!code);
    ui.tools.querySelector('[data-cmd="bold"]').classList.toggle('on', document.queryCommandState('bold'));
    ui.tools.querySelector('[data-cmd="italic"]').classList.toggle('on', document.queryCommandState('italic'));
  }
  function hideTools() { if (ui.tools) { ui.tools.hidden = true; closeLink(); } }

  function closestIn(node, sel) {
    var el = node.nodeType === 1 ? node : node.parentNode, region = regionOf(node);
    while (el && el !== region) { if (el.matches && el.matches(sel)) return el; el = el.parentNode; }
    return null;
  }
  function unwrap(el) { var p = el.parentNode; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); }
  function after(node) { var el = regionOf(node); if (el) changed(el.getAttribute('data-edit')); placeTools(); }

  function toggleCode() {
    var r = currentRange();
    if (!r) return;
    var code = closestIn(r.startContainer, 'code');
    if (code) { unwrap(code); after(r.startContainer); return; }
    if (r.collapsed) return;
    var c = document.createElement('code');
    c.textContent = r.toString();
    r.deleteContents(); r.insertNode(c);
    var s = window.getSelection(); s.removeAllRanges(); var nr = document.createRange(); nr.selectNodeContents(c); s.addRange(nr);
    after(c);
  }
  function clearFormat() {
    var r = currentRange();
    if (!r) return;
    document.execCommand('removeFormat'); document.execCommand('unlink');
    var region = regionOf(r.commonAncestorContainer);
    Array.prototype.forEach.call(region.querySelectorAll('code, kbd'), function (c) { if (r.intersectsNode(c) && !c.closest('[data-fe-atom]')) unwrap(c); });
    after(region);
  }

  function openLink() {
    var r = currentRange();
    if (!r) return;
    savedRange = r.cloneRange();
    var a = closestIn(r.startContainer, 'a');
    ui.linkMode = true;
    ui.tools.classList.add('linking');
    ui.linkInput.value = a ? a.getAttribute('href') : 'https://';
    ui.linkRemove.hidden = !a;
    ui.linkInput.focus(); ui.linkInput.select();
  }
  function closeLink() { ui.linkMode = false; if (ui.tools) ui.tools.classList.remove('linking'); }
  function restore() { var s = window.getSelection(); s.removeAllRanges(); if (savedRange) s.addRange(savedRange); }
  function applyLink(remove) {
    var url = ui.linkInput.value.trim();
    restore(); closeLink();
    if (!savedRange) return;
    var a = closestIn(savedRange.startContainer, 'a');
    if (remove || !url) { if (a) unwrap(a); else document.execCommand('unlink'); }
    else if (a) a.setAttribute('href', url);
    else if (!savedRange.collapsed) {
      document.execCommand('createLink', false, url);
      var made = closestIn(window.getSelection().anchorNode, 'a');
      if (made && /^https?:/i.test(url)) made.setAttribute('rel', 'noopener');
    }
    after(savedRange.startContainer);
  }

  /* ---------- Interface ---------- */
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (html != null) e.innerHTML = html;
    return e;
  }

  function buildUi() {
    var css = h('style', {}, [
      'html.fe-on body{padding-bottom:72px}',
      'html.fe-on:not(.fe-preview) main [data-edit]{outline:1px dashed var(--border-soft);outline-offset:3px;border-radius:2px;cursor:text}',
      'html.fe-on:not(.fe-preview) main [data-edit]:hover{outline-color:var(--accent-line)}',
      'html.fe-on:not(.fe-preview) main [data-edit]:focus{outline:2px solid var(--accent);outline-offset:3px}',
      'html.fe-on:not(.fe-preview) main [data-edit].fe-changed{outline:2px solid var(--accent-line);background:var(--accent-faint)}',
      'html.fe-on:not(.fe-preview) main [data-edit].fe-stale{outline-color:#e5645c}',
      'html.fe-on main [data-edit].fe-flash{animation:fe-flash 1.2s ease}',
      '@keyframes fe-flash{0%,40%{background:var(--accent-soft)}100%{background:transparent}}',
      '.fe-ui,.fe-ui *{box-sizing:border-box;font:14px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:0;text-transform:none}',
      '.fe-ui button,.fe-ui a.fe-btn{appearance:none;border:1px solid #4a5160;background:#2a2f39;color:#eef0f4;border-radius:7px;padding:6px 12px;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px;min-height:32px}',
      '.fe-ui button:hover,.fe-ui a.fe-btn:hover{background:#363c48}',
      '.fe-ui button.fe-primary{background:#3b82f6;border-color:#3b82f6;color:#fff}.fe-ui button.fe-primary:hover{background:#2f6fd8}',
      '.fe-ui button.fe-danger{color:#ff9b93}',
      '.fe-ui button[disabled]{opacity:.5;cursor:default}',
      '.fe-ui button.on{background:#3b82f6;border-color:#3b82f6}',
      '.fe-bar{position:fixed;left:0;right:0;bottom:0;z-index:1000;background:#1b1f27;color:#eef0f4;border-top:1px solid #3a404c;box-shadow:0 -6px 24px rgba(0,0,0,.35)}',
      '.fe-bar .fe-in{max-width:1160px;margin:0 auto;padding:10px 16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.fe-bar .fe-tag{background:#3b82f6;color:#fff;border-radius:5px;padding:2px 8px;font-weight:600}',
      '.fe-bar .fe-msg{color:#b8bfcc;flex:1;min-width:180px}',
      '.fe-tools{position:fixed;z-index:1001;display:flex;gap:4px;padding:5px;background:#1b1f27;border:1px solid #3a404c;border-radius:9px;box-shadow:0 8px 24px rgba(0,0,0,.4)}',
      '.fe-tools button{min-height:30px;padding:4px 9px}',
      '.fe-tools .fe-link{display:none;gap:4px}.fe-tools.linking .fe-fmt{display:none}.fe-tools.linking .fe-link{display:flex}',
      '.fe-tools input{background:#11141a;color:#eef0f4;border:1px solid #4a5160;border-radius:6px;padding:4px 8px;width:260px}',
      '.fe-modal{position:fixed;inset:0;z-index:1002;background:rgba(0,0,0,.55);display:flex;align-items:flex-start;justify-content:center;padding:5vh 16px;overflow:auto}',
      '.fe-modal[hidden]{display:none}',
      '.fe-panel{background:#1b1f27;color:#eef0f4;border:1px solid #3a404c;border-radius:12px;width:min(820px,100%);box-shadow:0 20px 60px rgba(0,0,0,.5)}',
      '.fe-panel header{display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #3a404c}',
      '.fe-panel h2{font-size:18px;font-weight:600;margin:0}.fe-panel h3{font-size:15px;font-weight:600;margin:18px 0 8px;color:#b8bfcc}',
      '.fe-panel .fe-body{padding:4px 20px 20px}',
      '.fe-change{border:1px solid #3a404c;border-radius:8px;padding:10px 12px;margin:8px 0;background:#222731}',
      '.fe-change.stale{border-color:#e5645c}',
      '.fe-change .fe-head{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:6px;color:#b8bfcc}',
      '.fe-change .fe-acts{display:flex;gap:6px}.fe-change .fe-acts button,.fe-change .fe-acts a.fe-btn{min-height:28px;padding:3px 10px;font-size:13px}',
      '.fe-diff{white-space:pre-wrap;color:#dfe3ea}.fe-diff del{background:rgba(229,100,92,.28);color:#ffc4bf;text-decoration:line-through}.fe-diff ins{background:rgba(92,201,120,.25);color:#c8f5d2;text-decoration:none}',
      '.fe-note{color:#9aa3b2;font-size:13px}.fe-warn{color:#ff9b93}.fe-ok{color:#8fe0a5}',
      '.fe-field{display:flex;flex-direction:column;gap:4px;margin:10px 0}.fe-field input[type=text],.fe-field input[type=password]{background:#11141a;color:#eef0f4;border:1px solid #4a5160;border-radius:6px;padding:7px 10px;width:100%}',
      '.fe-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:12px}',
      '.fe-ui a{color:#8ab4ff}'
    ].join('\n'));
    document.head.appendChild(css);

    ui.bar = h('div', { class: 'fe-ui fe-bar', role: 'region', 'aria-label': 'Page editor' },
      '<div class="fe-in"><span class="fe-tag">Editing</span><span class="fe-msg"></span>' +
      '<button type="button" data-act="preview" aria-pressed="false">Preview</button>' +
      '<button type="button" class="fe-primary" data-act="review">Review &amp; save</button></div>');
    ui.msg = ui.bar.querySelector('.fe-msg');
    ui.bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'preview') togglePreview(b);
      if (act === 'review') openReview();
    });

    ui.tools = h('div', { class: 'fe-ui fe-tools', hidden: '' },
      '<div class="fe-fmt" style="display:contents">' +
      '<button type="button" data-cmd="bold" title="Bold (Ctrl+B)"><b>B</b></button>' +
      '<button type="button" data-cmd="italic" title="Italic (Ctrl+I)"><i>I</i></button>' +
      '<button type="button" data-cmd="code" title="Code">&lt;/&gt;</button>' +
      '<button type="button" data-cmd="link" title="Link (Ctrl+K)">Link</button>' +
      '<button type="button" data-cmd="clear" title="Remove formatting">Clear</button></div>' +
      '<div class="fe-link"><input type="text" aria-label="Link address" placeholder="https://…">' +
      '<button type="button" class="fe-primary" data-cmd="link-apply">Apply</button>' +
      '<button type="button" class="fe-danger" data-cmd="link-remove">Remove</button>' +
      '<button type="button" data-cmd="link-cancel">Cancel</button></div>');
    ui.linkInput = ui.tools.querySelector('input');
    ui.linkRemove = ui.tools.querySelector('[data-cmd="link-remove"]');
    // Keep the text selection when a toolbar button is pressed.
    ui.tools.addEventListener('mousedown', function (e) { if (e.target.closest('button')) e.preventDefault(); });
    ui.tools.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cmd]');
      if (!b) return;
      var cmd = b.getAttribute('data-cmd'), r = currentRange();
      if (cmd === 'bold' || cmd === 'italic') { document.execCommand(cmd); if (r) after(r.commonAncestorContainer); }
      if (cmd === 'code') toggleCode();
      if (cmd === 'clear') clearFormat();
      if (cmd === 'link') openLink();
      if (cmd === 'link-apply') applyLink(false);
      if (cmd === 'link-remove') applyLink(true);
      if (cmd === 'link-cancel') { restore(); closeLink(); placeTools(); }
    });
    ui.linkInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyLink(false); }
      if (e.key === 'Escape') { restore(); closeLink(); placeTools(); }
    });

    ui.modal = h('div', { class: 'fe-ui fe-modal', hidden: '' }, '<div class="fe-panel" role="dialog" aria-modal="true" aria-labelledby="feTitle"></div>');
    ui.modal.addEventListener('click', function (e) { if (e.target === ui.modal) closeReview(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ui.modal.hidden) closeReview(); });

    document.body.appendChild(ui.bar); document.body.appendChild(ui.tools); document.body.appendChild(ui.modal);
    refreshBar();
  }

  function refreshBar() {
    if (!ui.msg) return;
    var all = count(), here = Object.keys(drafts[PAGE] || {}).length;
    if (!all) ui.msg.textContent = 'Click any outlined text to change it. Edits stay in this browser until you save them.';
    else ui.msg.textContent = all + ' unsaved change' + (all === 1 ? '' : 's') + (all !== here ? ' (' + here + ' on this page)' : '') + '. Saved as a draft in this browser.';
  }

  function togglePreview(btn) {
    var on = !previewing();
    document.documentElement.classList.toggle('fe-preview', on);
    btn.setAttribute('aria-pressed', on); btn.classList.toggle('on', on);
    btn.textContent = on ? 'Back to editing' : 'Preview';
    Object.keys(regions).forEach(function (id) { regions[id].el.setAttribute('contenteditable', on ? 'false' : 'true'); });
    if (on) { hideTools(); window.getSelection().removeAllRanges(); }
  }

  function show(id) {
    var r = regions[id];
    if (!r) return;
    r.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    r.el.classList.remove('fe-flash'); void r.el.offsetWidth; r.el.classList.add('fe-flash');
  }

  /* ---------- Review ---------- */
  function wordDiff(a, b) {
    var x = a.match(/\s+|[^\s]+/g) || [], y = b.match(/\s+|[^\s]+/g) || [];
    if (x.length * y.length > 250000) return '<del>' + esc(a) + '</del> <ins>' + esc(b) + '</ins>';
    var n = x.length, m = y.length, L = [], i, j;
    for (i = 0; i <= n; i++) { L.push(new Uint16Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = '', del = '', ins = '';
    function flush() { if (del) out += '<del>' + esc(del) + '</del>'; if (ins) out += '<ins>' + esc(ins) + '</ins>'; del = ins = ''; }
    i = 0; j = 0;
    while (i < n && j < m) {
      if (x[i] === y[j]) { flush(); out += esc(x[i]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) del += x[i++];
      else ins += y[j++];
    }
    while (i < n) del += x[i++];
    while (j < m) ins += y[j++];
    flush();
    return out;
  }

  function pageUrl(page, id) { return encodeURI(page) + '#fe-' + id; }

  function openReview(status) {
    var panel = ui.modal.querySelector('.fe-panel'), pages = Object.keys(drafts), total = count();
    var html = '<header><h2 id="feTitle">Review changes</h2><button type="button" data-act="close">Close</button></header><div class="fe-body">';
    if (!total) html += '<p class="fe-note" style="margin-top:16px">No changes yet. Click any outlined text on the page to edit it.</p>';
    pages.sort(function (a, b) { return a === PAGE ? -1 : b === PAGE ? 1 : a.localeCompare(b); }).forEach(function (page) {
      html += '<h3>' + esc(page) + (page === PAGE ? ' (this page)' : '') + '</h3>';
      Object.keys(drafts[page]).sort(function (a, b) { return a - b; }).forEach(function (id) {
        var d = drafts[page][id], r = page === PAGE ? regions[id] : null;
        var stale = r && d.base !== r.base;
        var atoms = r && r.atoms, before = textOf(d.baseTpl || '', atoms), after = textOf(d.tpl, atoms);
        var diff = before === after
          ? '<span class="fe-note">Formatting only: </span>' + d.tpl.replace(/<fe-atom n="(\d+)"><\/fe-atom>/g, function (m, i) { return atoms && atoms[+i] ? esc(atoms[+i].textContent) : '…'; })
          : wordDiff(before, after);
        html += '<div class="fe-change' + (stale ? ' stale' : '') + '"><div class="fe-head"><span>' + esc(d.label || 'Text') + '</span><span class="fe-acts">' +
          (page === PAGE ? '<button type="button" data-show="' + id + '">Show</button>' : '<a class="fe-btn" href="' + pageUrl(page, id) + '">Open</a>') +
          '<button type="button" class="fe-danger" data-undo="' + escAttr(page) + '|' + id + '">Undo</button></span></div>' +
          '<div class="fe-diff">' + diff + '</div>' +
          (stale ? '<p class="fe-warn">This text has changed on the site since you edited it. Undo your change and make it again.</p>' : '') + '</div>';
      });
    });
    if (total) {
      html += '<h3>Save</h3>' +
        '<p class="fe-note">Writes ' + (total === 1 ? 'this change' : 'these ' + total + ' changes') + ' into the page files on the server.' +
        (info.git ? ' “Save and push” also commits them on <strong>' + esc(info.branch || '') + '</strong> and pushes' + (info.remote ? ' to <strong>' + esc(info.remote) + '</strong>' : '') + ', so the live site updates once it’s redeployed.' : '') + '</p>' +
        (info.git ? '<label class="fe-field"><span>Describe the change (the commit message)</span><input type="text" id="feMsg" value="Edit website text"></label>' : '') +
        '<div class="fe-row">' + (info.git ? '<button type="button" class="fe-primary" data-act="push">Save and push</button><button type="button" data-act="commit">Save and commit</button>' : '') +
        '<button type="button"' + (info.git ? '' : ' class="fe-primary"') + ' data-act="save">Save files only</button>' +
        '<span style="flex:1"></span><button type="button" class="fe-danger" data-act="discard">Discard all changes</button></div>';
    }
    html += '<p class="fe-status" role="status" aria-live="polite" style="margin:14px 0 0">' + (status || '') + '</p></div>';
    panel.innerHTML = html;
    panel.onclick = reviewClick;
    ui.modal.hidden = false;
    hideTools();
  }
  function closeReview() { ui.modal.hidden = true; }
  function setStatus(html) { var s = ui.modal.querySelector('.fe-status'); if (s) s.innerHTML = html; }

  function undo(page, id) {
    var d = drafts[page] && drafts[page][id];
    if (!d) return;
    if (page === PAGE && regions[id]) setTpl(regions[id], d.baseTpl || regions[id].baseTpl);
    delete drafts[page][id];
    saveDrafts();
    if (page === PAGE && regions[id]) mark(regions[id]);
    refreshBar();
  }

  function reviewClick(e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-show')) { closeReview(); show(b.getAttribute('data-show')); return; }
    if (b.hasAttribute('data-undo')) { var p = b.getAttribute('data-undo').split('|'); undo(p[0], p[1]); openReview(); return; }
    var act = b.getAttribute('data-act');
    if (act === 'close') closeReview();
    if (act === 'discard' && confirm('Discard all ' + count() + ' unsaved changes on every page?')) {
      Object.keys(drafts).forEach(function (page) { Object.keys(drafts[page]).forEach(function (id) { undo(page, id); }); });
      openReview();
    }
    if (act === 'save' || act === 'commit' || act === 'push') publish(act);
  }

  /* ---------- Saving ---------- */
  function loadSource(page) {
    return fetch(API + 'source?page=' + encodeURIComponent(page), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('Couldn’t read ' + page + ' from the server');
      var version = r.headers.get('X-Editor-Version');
      return r.text().then(function (text) { return { text: text, version: version }; });
    });
  }
  function conflictHtml(list) {
    return '<span class="fe-warn">Nothing was saved. ' + list.map(function (c) {
      var d = drafts[c.page] && drafts[c.page][c.id];
      return esc((d && d.label) || 'A block') + ' on ' + esc(c.page) + ' ' + c.why + '.';
    }).join(' ') + ' Undo those changes, reload the page and make them again.</span>';
  }
  function busy(on) { Array.prototype.forEach.call(ui.modal.querySelectorAll('button'), function (b) { b.disabled = on; }); }

  async function publish(mode) {
    var msgField = ui.modal.querySelector('#feMsg');
    var message = (msgField && msgField.value.trim()) || 'Edit website text';
    busy(true); setStatus(mode === 'push' ? 'Saving and pushing…' : 'Saving…');
    try {
      var files = [], conflicts = [], newText = {};
      for (var page of Object.keys(drafts)) {
        var src = await loadSource(page);
        var res = applyEdits(src.text, page, drafts[page]);
        conflicts = conflicts.concat(res.conflicts);
        newText[page] = res.text;
        files.push({ page: page, text: res.text, version: src.version });
      }
      if (conflicts.length) { busy(false); setStatus(conflictHtml(conflicts)); return; }
      var r = await fetch(API + 'save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Editor': '1' },
        body: JSON.stringify({ files: files, message: message, commit: mode !== 'save', push: mode === 'push' })
      });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok && !j.saved) throw new Error(j.error || ('The server answered ' + r.status));
      var n = count();
      drafts = {}; saveDrafts();
      if (newText[PAGE]) srcText = newText[PAGE];
      baseline(srcText);
      Object.keys(regions).forEach(function (id) { mark(regions[id]); });
      refreshBar();
      var done = '<span class="fe-ok">Saved ' + n + ' change' + (n === 1 ? '' : 's') + ' to ' + files.map(function (f) { return esc(f.page); }).join(', ') + '.</span>';
      if (j.commit) done += ' Committed as <code>' + esc(j.commit) + '</code>.';
      if (j.pushed) done += ' Pushed; the live site updates once it’s redeployed.';
      if (j.error) done += ' <span class="fe-warn">' + esc(j.error) + '</span>';
      openReview(done);
    } catch (err) {
      busy(false);
      setStatus('<span class="fe-warn">' + esc(err.message || String(err)) + '</span>');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

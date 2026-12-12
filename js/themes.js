/*
 * Farscape site theming.
 *
 * The colour schemes below are copied from Farscape's own stylesheet (web/index.html, "Theme surface
 * tokens"), so the site shows the same palettes the app uses. Theme styles (shape and texture) are in
 * css/site.css under [data-style="…"].
 *
 * This file is loaded in <head> without defer so the saved look is applied before the first paint.
 * It only uses features Safari 15.0 has: no color-mix(), so tints are worked out here in JS.
 */
(function () {
  'use strict';

  var STYLES = [
    { id: 'modern', label: 'Modern rounded', blurb: 'Soft corners and gentle depth.' },
    { id: 'original', label: 'Original compact', blurb: 'Tight, square-edged and dense.' },
    { id: 'logic', label: 'Logic-inspired', blurb: 'A recording-studio workstation feel with serif titles.' },
    { id: 'logic-vivid', label: 'Logic · Vivid', blurb: 'The Logic layout with bold, high-saturation message bubbles.' },
    { id: 'mixer', label: 'Old-school mixer', blurb: 'Brushed-metal header and round, knob-like buttons.' },
    { id: 'studio80', label: '’80s Studio Mixer', blurb: 'Colour-band header, neon underline and scanlines.' },
    { id: 'capsule', label: 'Capsule', blurb: 'Pill buttons and speech-bubble messages.' },
    { id: 'block', label: 'Block', blurb: 'Square, thick borders and hard offset shadows.' },
    { id: 'leaf', label: 'Leaf', blurb: 'Asymmetric, organic corners. Farscape’s default.' },
    { id: 'wire', label: 'Wire', blurb: 'Borderless, with underline-only controls.' },
    { id: 'ticket', label: 'Ticket', blurb: 'Dashed edges and monospace type.' }
  ];

  var FAMILIES = [
    { id: 'standard', label: 'Standard', blurb: 'Farscape’s own slate and teal.' },
    { id: 'aurora', label: 'Aurora', blurb: 'Deep violet and ice; a dawn-paper counterpart.' },
    { id: 'field', label: 'Field Notes', blurb: 'Forest canvas and warm expedition paper. Farscape’s default.' },
    { id: 'amber', label: 'Amber Radio', blurb: 'Warm instrument-panel glow and sunlit enamel.' },
    { id: 'ember', label: 'Ember Black', blurb: 'Near-black with an ember-orange spark.' },
    { id: 'tidepool', label: 'Tidepool', blurb: 'Deep-sea teal with a coral accent.' },
    { id: 'topo', label: 'Topo', blurb: 'Map olive and ochre, with contour-line lanes.' },
    { id: 'paper', label: 'Paper Terminal', blurb: 'Ink on paper, with ruled lanes.' },
    { id: 'blueprint', label: 'Blueprint', blurb: 'Drafting blue, with graph-paper lanes.' },
    { id: 'contrast', label: 'High Contrast', blurb: 'Flat, 2px borders and AAA text contrast.' }
  ];

  // Order of each scheme's values below.
  var KEYS = ['ink', 'muted', 'surface', 'input', 'button', 'border', 'ruler', 'track', 'lane', 'bubble', 'chat',
    'body', 'header', 'accent', 'active', 'outgoing'];

  var SCHEMES = {
    'standard-dark': ['#ebeff2', '#b8c4cd', '#202326', '#262e33', '#293238', '#52616b', '#23282b', '#17191b', '#14181a', '#171b1e', '#292f34', '#13171a', 'rgba(22,27,31,.96)', '#7cdbc2', '#294c70', '#28413d'],
    'standard-light': ['#202d35', '#4f6069', '#f8fafb', '#ffffff', '#ffffff', '#aabcc5', '#e6edf0', '#edf2f4', '#f3f6f7', '#f8fafb', '#eef3f5', '#f1f4f6', 'rgba(255,255,255,.88)', '#315f75', '#d8edf7', '#d8e9f2'],
    'aurora-dark': ['#edf3ff', '#bbc7dc', '#171c35', '#131a2e', '#26314e', '#677699', '#202844', '#1a2140', '#10172c', '#19213b', '#222b45', '#0e1428', 'linear-gradient(115deg,#25244a,#163c50 70%,#1c364d)', '#9de5ed', '#345b72', '#304d68'],
    'aurora-light': ['#202b45', '#4d5b75', '#f5f6ff', '#ffffff', '#eef1fc', '#9caac4', '#dce5f7', '#e8ecf8', '#f3f5fc', '#f7f8ff', '#e9eef9', '#e9eef8', 'linear-gradient(115deg,#ece6fa,#d9eff3 72%,#e2ecf9)', '#315f75', '#c5dce7', '#d4e7f1'],
    'field-dark': ['#edf1e3', '#c9d6c0', '#252f29', '#1c2721', '#35483c', '#778d74', '#344337', '#27382d', '#1a2920', '#25362b', '#2c3e31', '#19251d', 'linear-gradient(115deg,#293d30,#40553d)', '#c5de9a', '#4c6848', '#3c593e'],
    'field-light': ['#26362b', '#536459', '#f8f6e9', '#fffef5', '#f2f1df', '#a7b095', '#e6e8d5', '#ededdc', '#f6f5e9', '#fffef3', '#f0f1df', '#eaeede', 'linear-gradient(115deg,#e7ead4,#d3e1c7)', '#3d6947', '#d3e5c9', '#dbead1'],
    'amber-dark': ['#fff0cf', '#e0c29a', '#302620', '#241d1a', '#48372b', '#a38059', '#49382c', '#382d25', '#241d19', '#32271f', '#3e3025', '#211a16', 'linear-gradient(115deg,#483025,#604528)', '#ffd28b', '#705031', '#65462f'],
    'amber-light': ['#3d2b20', '#5f4a3d', '#fff8ea', '#fffdf7', '#f7eddd', '#c0a486', '#ead9c2', '#f1e4d1', '#f9f2e6', '#fffaf0', '#f6e9d7', '#f4eadb', 'linear-gradient(115deg,#f6e2c7,#ead1a9)', '#86512a', '#ead0ab', '#f0d9bb'],
    'ember-dark': ['#f3efe9', '#c4bcb1', '#17161a', '#121115', '#26242b', '#77717e', '#1d1b20', '#1d1b20', '#0f0e12', '#19171c', '#242128', '#0a0a0d', 'linear-gradient(115deg,#1c1a20,#2e1f16)', '#ff8a3d', '#4d2c18', '#3a2a20'],
    'ember-light': ['#26201b', '#5f554c', '#fbf6f0', '#ffffff', '#f4ebe1', '#8f7a67', '#eadfd3', '#efe4d8', '#f8f2ea', '#fffaf4', '#f3e9de', '#f1e9df', 'linear-gradient(115deg,#f4e4d4,#ecd0b6)', '#a8430a', '#f7d9c0', '#f1dcc7'],
    'tidepool-dark': ['#e6f6f3', '#a9cfca', '#0f2a2f', '#0b2328', '#17424a', '#5a9aa0', '#12353b', '#12353b', '#0a2024', '#0f2b30', '#153a40', '#08191c', 'linear-gradient(115deg,#0f3036,#175056)', '#ff7a6b', '#17515a', '#1b4b4f'],
    'tidepool-light': ['#0f2d33', '#44656a', '#f2faf8', '#ffffff', '#e4f3f0', '#558a8e', '#d3ebe7', '#dff0ed', '#eaf6f4', '#f6fcfb', '#dff0ed', '#e3f2ef', 'linear-gradient(115deg,#d6efea,#bfe3dd)', '#b83222', '#c3e6e1', '#cfeae6'],
    'topo-dark': ['#f1f0dc', '#c3c1a0', '#1f2117', '#151710', '#2d3022', '#7f8461', '#25281c', '#25281c', '#171910', '#20231a', '#2a2d20', '#12130c', 'linear-gradient(115deg,#24271a,#3a3d1f)', '#e8d44d', '#4f5224', '#3c4426'],
    'topo-light': ['#2b2a14', '#5d5b3a', '#faf7e6', '#fffdf0', '#f1edd3', '#8c8860', '#e7e3c6', '#ece8cf', '#f6f2dc', '#fffcea', '#eeead0', '#eeeacf', 'linear-gradient(115deg,#eae6c4,#d9d9a6)', '#665900', '#e6dd8f', '#e4e2b8'],
    'paper-dark': ['#eceaf5', '#b8bace', '#1c1f2b', '#11131b', '#272b3b', '#767ea3', '#202434', '#202434', '#10121a', '#1b1e2a', '#262a3b', '#14161f', 'linear-gradient(115deg,#1d2030,#2e2330)', '#ff7a5c', '#5a2b25', '#2f3350'],
    'paper-light': ['#1e2230', '#565a6a', '#fbf7ec', '#fffdf5', '#fffaf0', '#8a7d60', '#ece5d3', '#ece5d3', '#f6f0e1', '#fffdf5', '#f1ead8', '#f1ebdc', 'linear-gradient(115deg,#efe6d0,#e2d6b8)', '#b8341f', '#f2d3c7', '#e3dcc6'],
    'blueprint-dark': ['#eaf4ff', '#c6dcf1', '#0f3a63', '#0a3358', '#165088', '#78afdc', '#134575', '#134575', '#0b3053', '#0e3a66', '#145088', '#092a4a', 'linear-gradient(115deg,#0f3f6c,#14538a)', '#7fe3ff', '#1f68a5', '#1c5c94'],
    'blueprint-light': ['#0b2a4a', '#3c5f84', '#ffffff', '#ffffff', '#e6f0fa', '#5088ba', '#dbe9f6', '#e3eef8', '#f0f6fc', '#ffffff', '#e3eef8', '#f4f8fc', 'linear-gradient(115deg,#e3eefa,#cfe3f6)', '#0a5ca8', '#bcd9f1', '#d3e5f5'],
    'contrast-dark': ['#ffffff', '#e6e6e6', '#000000', '#000000', '#141414', '#ffffff', '#0d0d0d', '#0d0d0d', '#000000', '#000000', '#0d0d0d', '#000000', '#000000', '#ffe600', '#0a2fd1', '#00266e'],
    'contrast-light': ['#000000', '#262626', '#ffffff', '#ffffff', '#ffffff', '#000000', '#ececec', '#ececec', '#ffffff', '#ffffff', '#ececec', '#ffffff', '#ffffff', '#0a0acf', '#ffe14d', '#e8e8e8']
  };

  var STORAGE_KEY = 'farscape-site-appearance';
  var root = document.documentElement;
  root.setAttribute('data-js', '');  // the Theme button and panel only show when this script runs

  function hexToRgb(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgba(hex, alpha) { var c = hexToRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')'; }
  function mix(a, b, amountOfA) {
    var x = hexToRgb(a), y = hexToRgb(b), t = amountOfA;
    return 'rgb(' + Math.round(x[0] * t + y[0] * (1 - t)) + ',' + Math.round(x[1] * t + y[1] * (1 - t)) + ',' + Math.round(x[2] * t + y[2] * (1 - t)) + ')';
  }

  function isDark(id) { return /-dark$/.test(id); }
  function familyOf(id) { return id.replace(/-(dark|light)$/, ''); }

  /** The CSS custom properties for one scheme, including tints worked out here (no color-mix in Safari 15). */
  function tokens(id) {
    var v = SCHEMES[id] || SCHEMES['standard-dark'], t = {};
    for (var i = 0; i < KEYS.length; i++) t['--' + KEYS[i]] = v[i];
    var accent = t['--accent'], border = t['--border'], body = t['--body'], ink = t['--ink'];
    t['--accent-soft'] = rgba(accent, 0.16);
    t['--accent-faint'] = rgba(accent, 0.08);
    t['--accent-line'] = rgba(accent, 0.6);
    t['--border-soft'] = rgba(border, 0.5);
    t['--border-faint'] = rgba(border, 0.28);
    t['--ink-faint'] = rgba(ink, 0.08);
    t['--hover'] = mix(t['--button'], ink, 0.86);
    t['--on-accent'] = body;
    t['--glow'] = rgba(accent, 0.22);
    t['--shadow-color'] = isDark(id) ? 'rgba(0,0,0,.42)' : rgba(border, 0.35);
    t['--header-solid'] = t['--surface'];
    return t;
  }

  function applyTokens(el, id) {
    var t = tokens(id);
    for (var k in t) if (Object.prototype.hasOwnProperty.call(t, k)) el.style.setProperty(k, t[k]);
    el.setAttribute('data-scheme', id);
    el.setAttribute('data-scheme-family', familyOf(id));
    el.setAttribute('data-brightness', isDark(id) ? 'dark' : 'light');
  }

  function valid(style, scheme) { return { style: findStyle(style) ? style : null, scheme: SCHEMES[scheme] ? scheme : null }; }
  function findStyle(id) { for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i]; return null; }
  function findFamily(id) { for (var i = 0; i < FAMILIES.length; i++) if (FAMILIES[i].id === id) return FAMILIES[i]; return null; }
  function schemeLabel(id) { var f = findFamily(familyOf(id)); return (f ? f.label : id) + ' · ' + (isDark(id) ? 'Dark' : 'Light'); }
  // As in Farscape: the menu picks the scheme and the header's sun/moon button its dark or light version.
  // `family` in `mode`, or in its other version when it only has that one.
  function schemeVersion(family, mode) {
    var want = family + '-' + mode, other = family + '-' + (mode === 'light' ? 'dark' : 'light');
    return SCHEMES[want] || !SCHEMES[other] ? want : other;
  }
  function modeOf(id) { return isDark(id) ? 'dark' : 'light'; }

  function systemDefault() {
    var mm = window.matchMedia, light = false, more = false;
    try { light = mm('(prefers-color-scheme: light)').matches; more = mm('(prefers-contrast: more)').matches; } catch (e) { /* old browser */ }
    // Farscape starts new browsers on Leaf with Field Notes · Dark (web/app.js), and picks High Contrast
    // instead when the system asks for more contrast, light or dark to match the system.
    return { style: 'leaf', scheme: more ? (light ? 'contrast-light' : 'contrast-dark') : 'field-dark' };
  }

  function read() {
    var chosen = systemDefault(), saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
    if (saved) { var s = valid(saved.style, saved.scheme); if (s.style) chosen.style = s.style; if (s.scheme) chosen.scheme = s.scheme; }
    // A shared link can carry ?style=…&scheme=…
    try {
      var q = new URLSearchParams(location.search), qs = valid(q.get('style'), q.get('scheme'));
      if (qs.style) chosen.style = qs.style;
      if (qs.scheme) chosen.scheme = qs.scheme;
    } catch (e) { /* no URLSearchParams */ }
    return chosen;
  }

  var current = read();

  function apply(style, scheme, opts) {
    var v = valid(style, scheme);
    current = { style: v.style || current.style, scheme: v.scheme || current.scheme };
    root.setAttribute('data-style', current.style);
    applyTokens(root, current.scheme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', tokens(current.scheme)['--surface']);
    if (!opts || opts.save !== false) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(current)); } catch (e) { /* private mode */ }
    }
    var ev;
    try { ev = new CustomEvent('farscape:theme', { detail: current }); } catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('farscape:theme', false, false, current); }
    document.dispatchEvent(ev);
  }

  // Apply before first paint (this script runs in <head>).
  apply(current.style, current.scheme, { save: false });

  window.FarscapeThemes = {
    STYLES: STYLES, FAMILIES: FAMILIES, SCHEMES: SCHEMES,
    get: function () { return { style: current.style, scheme: current.scheme }; },
    apply: apply, applyTokens: applyTokens, tokens: tokens,
    familyOf: familyOf, isDark: isDark, schemeVersion: schemeVersion, findStyle: findStyle, findFamily: findFamily, schemeLabel: schemeLabel,
    shareUrl: function () {
      return location.href.split('#')[0].split('?')[0] + '?style=' + encodeURIComponent(current.style) + '&scheme=' + encodeURIComponent(current.scheme);
    }
  };

  // Wire up the pickers in the theme panel once the page is parsed.
  function initBar() {
    var styleSel = document.getElementById('pickStyle'), schemeSel = document.getElementById('pickScheme');
    if (!styleSel || !schemeSel) return;
    STYLES.forEach(function (s) { var o = document.createElement('option'); o.value = s.id; o.textContent = s.label; styleSel.appendChild(o); });
    FAMILIES.forEach(function (f) {
      var o = document.createElement('option'); o.value = f.id; o.textContent = f.label; schemeSel.appendChild(o);
    });
    var toggle = document.getElementById('colorModeToggle');
    function sync() {
      styleSel.value = current.style; schemeSel.value = familyOf(current.scheme);
      if (!toggle) return;
      var light = !isDark(current.scheme), other = familyOf(current.scheme) + (light ? '-dark' : '-light'), pair = !!SCHEMES[other];
      toggle.setAttribute('aria-pressed', String(light));
      toggle.disabled = !pair;
      toggle.title = pair ? 'Switch to ' + (light ? 'dark' : 'light') + ' mode' : 'This colour scheme only has a ' + (light ? 'light' : 'dark') + ' version';
    }
    styleSel.addEventListener('change', function () { apply(styleSel.value, current.scheme); });
    // Picking another scheme keeps dark or light.
    schemeSel.addEventListener('change', function () { apply(current.style, schemeVersion(schemeSel.value, modeOf(current.scheme))); });
    if (toggle) toggle.addEventListener('click', function () {
      apply(current.style, schemeVersion(familyOf(current.scheme), isDark(current.scheme) ? 'light' : 'dark'));
    });
    var shuffle = document.getElementById('shuffleTheme');
    if (shuffle) shuffle.addEventListener('click', function () {
      var s, k, mode = modeOf(current.scheme);
      do {
        s = STYLES[Math.floor(Math.random() * STYLES.length)].id;
        k = schemeVersion(FAMILIES[Math.floor(Math.random() * FAMILIES.length)].id, mode);
      } while (s === current.style && k === current.scheme);
      apply(s, k);
    });
    var reset = document.getElementById('resetTheme');
    if (reset) reset.addEventListener('click', function () {
      try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
      var d = systemDefault(); apply(d.style, d.scheme, { save: false });
    });
    document.addEventListener('farscape:theme', sync);
    sync();
    initPanel();
    // Keep other open tabs of the site in step.
    window.addEventListener('storage', function (e) {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try { var n = JSON.parse(e.newValue); apply(n.style, n.scheme, { save: false }); } catch (err) { /* ignore */ }
    });
  }
  // The theme panel pops out from the header's Theme button. It's a non-modal dialog: Escape, the close
  // button, the Theme button again, or a click or Tab outside it closes it. (No <dialog>: Safari 15.0.)
  function initPanel() {
    var toggle = document.getElementById('themeToggle'), panel = document.getElementById('themePanel');
    if (!toggle || !panel) return;
    var opener = toggle;
    function isOpen() { return !panel.hasAttribute('hidden'); }
    function open(from) {
      opener = from || toggle;
      panel.removeAttribute('hidden');
      toggle.setAttribute('aria-expanded', 'true');
      var first = document.getElementById('pickStyle');
      if (first) first.focus();
    }
    function close(returnFocus) {
      if (!isOpen()) return;
      panel.setAttribute('hidden', '');
      toggle.setAttribute('aria-expanded', 'false');
      if (returnFocus && opener && opener.focus) opener.focus();
    }
    toggle.addEventListener('click', function () { if (isOpen()) close(true); else open(toggle); });
    var closeBtn = document.getElementById('themeClose');
    if (closeBtn) closeBtn.addEventListener('click', function () { close(true); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-open-theme]'), function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); open(b); });
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && isOpen()) { e.preventDefault(); close(true); }
    });
    function outside(target) {
      return !panel.contains(target) && !toggle.contains(target) && !(target.closest && target.closest('[data-open-theme]'));
    }
    document.addEventListener('mousedown', function (e) { if (isOpen() && outside(e.target)) close(false); });
    document.addEventListener('touchstart', function (e) { if (isOpen() && outside(e.target)) close(false); }, { passive: true });
    document.addEventListener('focusin', function (e) { if (isOpen() && outside(e.target)) close(false); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initBar); else initBar();
})();

/*
 * Page behaviour shared by every page: screenshots that follow the chosen look, the scheme and style
 * galleries, "copy a link to this look", and the download button labels.
 */
(function () {
  'use strict';
  var T = window.FarscapeThemes;
  if (!T) return;

  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function lookName(look) { var s = T.findStyle(look.style); return (s ? s.label : look.style) + ' with ' + T.schemeLabel(look.scheme); }

  /* ---------- Screenshots ---------- */
  // img/shots/<mode>/<style>--<scheme>.webp exists for every built-in style and scheme.
  function shotUrl(mode, look) { return 'img/shots/' + mode + '/' + look.style + '--' + look.scheme + '.webp'; }

  var token = 0;
  function updateShots(look) {
    var mine = ++token;
    $all('img[data-shot]').forEach(function (img) {
      var url = shotUrl(img.getAttribute('data-shot'), look);
      if (img.getAttribute('src') === url) return;
      var frame = img.closest ? img.closest('.shot-frame') : null;
      // Lazy images further down the page just get the new address.
      if (img.getAttribute('loading') === 'lazy' && !img.complete) { img.src = url; return; }
      if (frame) frame.classList.add('loading');
      var pre = new Image();
      pre.onload = function () { if (mine !== token) return; img.src = url; if (frame) frame.classList.remove('loading'); };
      pre.onerror = function () { if (frame) frame.classList.remove('loading'); };
      pre.src = url;
    });
    $all('a[data-shot-link]').forEach(function (a) { a.href = shotUrl(a.getAttribute('data-shot-link'), look); });
    $all('[data-look-name]').forEach(function (el) { el.textContent = lookName(look); });
  }

  /* ---------- Galleries ---------- */
  function buildSchemes() {
    var grid = document.getElementById('schemeGrid');
    if (!grid) return;
    T.FAMILIES.forEach(function (f) {
      ['dark', 'light'].forEach(function (b) {
        var id = f.id + '-' + b, btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'swatch'; btn.setAttribute('data-pick-scheme', id);
        btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = '<span class="sw-head" aria-hidden="true"><b></b><i></i></span>' +
          '<span class="sw-lane textured" aria-hidden="true"><span class="sw-bubble"></span><span class="sw-bubble"></span><span class="sw-bubble"></span></span>' +
          '<span class="sw-name"><strong></strong><span></span><span class="sw-chips" aria-hidden="true"></span></span>';
        btn.querySelector('strong').textContent = T.schemeLabel(id);
        btn.querySelector('.sw-name > span').textContent = f.blurb;
        var tok = T.tokens(id), chips = btn.querySelector('.sw-chips');
        ['--body', '--surface', '--button', '--border', '--accent', '--ink'].forEach(function (k) {
          var i = document.createElement('i'); i.style.background = tok[k]; chips.appendChild(i);
        });
        T.applyTokens(btn, id); // the card shows its own palette
        btn.addEventListener('click', function () { T.apply(T.get().style, id); });
        grid.appendChild(btn);
      });
    });
  }

  function buildStyles() {
    var grid = document.getElementById('styleGrid');
    if (!grid) return;
    T.STYLES.forEach(function (s) {
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'style-card'; btn.setAttribute('data-style', s.id); btn.setAttribute('data-pick-style', s.id);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = '<span class="style-demo" aria-hidden="true"><span class="row"><span class="b">▶</span><span class="b on">Live</span><span class="b">1×</span></span>' +
        '<span class="m">Mei · Summit in 40 min</span><span class="m o">See you there!</span></span><strong></strong><span class="d"></span>';
      btn.querySelector('strong').textContent = s.label;
      btn.querySelector('.d').textContent = s.blurb;
      btn.addEventListener('click', function () { T.apply(s.id, T.get().scheme); });
      grid.appendChild(btn);
    });
  }

  function markPressed(look) {
    $all('[data-pick-scheme]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-pick-scheme') === look.scheme)); });
    $all('[data-pick-style]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-pick-style') === look.style)); });
  }

  /* ---------- Copy a link to this look ---------- */
  function initCopy() {
    var btn = document.getElementById('copyLook');
    if (!btn) return;
    var label = btn.querySelector('span');
    btn.addEventListener('click', function () {
      var url = T.shareUrl();
      function done(ok) {
        label.textContent = ok ? 'Link copied' : 'Copy this link: ' + url;
        setTimeout(function () { label.textContent = 'Copy a link to this look'; }, ok ? 2000 : 8000);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
  }

  /* ---------- Download labels on the home page ---------- */
  function initDownloadLabels() {
    var R = window.FarscapeReleases;
    if (!R) return;
    var names = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };
    R.detect().then(function (d) {
      if (!names[d.os]) return;
      $all('[data-os-label]').forEach(function (el) { el.textContent = 'Download for ' + names[d.os]; });
      var hero = document.getElementById('heroDownload');
      if (hero) hero.href = 'download.html#' + d.os;
    });
    if (!document.querySelector('[data-release-label],[data-release-meta]')) return;
    R.load().then(function (r) {
      if (!r.latest) return;
      var text = r.latest.tag + (r.latest.prerelease ? ' (beta)' : '') + ' · ' + R.formatDate(r.latest.published);
      $all('[data-release-label]').forEach(function (el) { el.textContent = 'Latest: ' + text; });
      $all('[data-release-meta]').forEach(function (el) { el.textContent = 'Latest release ' + text + '.'; });
    }, function () { /* keep the generic labels */ });
  }

  function onTheme(e) { var look = (e && e.detail) || T.get(); updateShots(look); markPressed(look); }

  function init() {
    buildSchemes(); buildStyles(); initCopy(); initDownloadLabels();
    $all('[data-shuffle]').forEach(function (b) { b.addEventListener('click', function () { var s = document.getElementById('shuffleTheme'); if (s) s.click(); }); });
    var here = location.pathname.split('/').pop() || 'index.html';
    $all('.nav a').forEach(function (a) { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });
    document.addEventListener('farscape:theme', onTheme);
    onTheme();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

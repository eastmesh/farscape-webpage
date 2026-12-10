/*
 * Download page: fills each platform card from the newest GitHub release (see js/config.js),
 * highlights the visitor's platform and sets the big "recommended" button.
 * If GitHub can't be reached, every button points at the releases page instead.
 */
(function () {
  'use strict';
  var R = window.FarscapeReleases, C = window.FARSCAPE_CONFIG;
  if (!R || !C) return;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(id) {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use');
    svg.setAttribute('aria-hidden', 'true'); use.setAttribute('href', '#' + id); svg.appendChild(use); return svg;
  }
  function $(id) { return document.getElementById(id); }

  function fileButton(f, primary) {
    var a = el('a', 'btn' + (primary ? ' btn-primary' : ''));
    a.href = f.url; a.setAttribute('download', '');
    a.appendChild(icon('i-download'));
    var t = el('span', 'btn-text'), head = el('span');
    head.appendChild(el('span', null, f.label)); head.appendChild(el('span', 'kind', f.kind));
    t.appendChild(head); t.appendChild(el('small', null, f.name + ' · ' + R.formatSize(f.size))); a.appendChild(t);
    return a;
  }

  // The file to put first for a platform: an installer if there is one, and the right Mac chip if known.
  function best(files, arch) {
    var order = { Installer: 0, App: 1, Portable: 2 };
    var sorted = files.slice().sort(function (a, b) {
      var k = order[a.kind] - order[b.kind];
      if (k) return k;
      if (arch) { var am = a.arch === arch ? 0 : (a.arch ? 2 : 1), bm = b.arch === arch ? 0 : (b.arch ? 2 : 1); return am - bm; }
      return 0;
    });
    return sorted;
  }

  function fillPlatform(card, files, arch, releaseUrl) {
    var box = card.querySelector('[data-files]');
    box.innerHTML = '';
    if (!files.length) {
      var a = el('a', 'btn'); a.href = releaseUrl; a.rel = 'noopener';
      a.appendChild(icon('i-github')); a.appendChild(el('span', null, 'Not in this release yet: see all releases'));
      box.appendChild(a); return;
    }
    best(files, arch).forEach(function (f, i) { box.appendChild(fileButton(f, i === 0)); });
  }

  function fallback(message) {
    $('dlStatus').textContent = message + '. The buttons below open the releases page on GitHub instead.';
    $('releaseDate').textContent = 'See GitHub for the newest version';
    Array.prototype.forEach.call(document.querySelectorAll('[data-platform]'), function (card) {
      var box = card.querySelector('[data-files]'), a = el('a', 'btn btn-primary');
      a.href = R.releasesUrl(); a.rel = 'noopener'; a.appendChild(icon('i-github'));
      a.appendChild(el('span', null, 'Download from GitHub Releases')); box.innerHTML = ''; box.appendChild(a);
    });
    $('allFiles').innerHTML = '<tr><td colspan="2"><a href="' + R.releasesUrl() + '" rel="noopener">See the files on GitHub</a></td></tr>';
    $('releaseHistory').innerHTML = '';
  }

  var names = { windows: 'Windows', macos: 'macOS', linux: 'Linux' };

  Promise.all([R.detect(), R.load().then(null, function (e) { return { error: e }; })]).then(function (res) {
    var who = res[0], data = res[1];

    if (who.os === 'ios' || who.os === 'android') $('mobileNote').hidden = false;
    if (names[who.os]) {
      var mine = document.querySelector('[data-platform="' + who.os + '"]');
      mine.classList.add('is-you'); mine.querySelector('.you').hidden = false;
      // Put the visitor's platform first.
      mine.parentNode.insertBefore(mine, mine.parentNode.firstChild);
    }

    if (data.error || !data.latest) { fallback(data.error ? (data.error.message || 'GitHub couldn’t be reached') : 'No release found'); return; }
    var rel = data.latest;

    $('releaseTag').textContent = rel.tag;
    if (rel.prerelease) { var b = el('span', 'badge warn', 'Beta'); $('releaseTag').parentNode.insertBefore(b, $('releaseTag').nextSibling); }
    $('releaseDate').textContent = 'Released ' + R.formatDate(rel.published);
    $('releaseNotes').href = rel.url;
    if (data.checksums) $('sumsLink').href = data.checksums.url;

    Object.keys(names).forEach(function (os) {
      fillPlatform(document.querySelector('[data-platform="' + os + '"]'), data.files[os], os === who.os ? who.arch : null, rel.url);
    });

    // Recommended button.
    var rec = names[who.os] && best(data.files[who.os], who.arch)[0];
    if (rec) {
      var btn = $('recommendedBtn');
      btn.href = rec.url; btn.setAttribute('download', ''); btn.removeAttribute('rel');
      $('recommendedTitle').textContent = 'Download for ' + names[who.os];
      var sub = rec.label + ' · ' + R.formatSize(rec.size);
      if (who.os === 'macos' && !who.arch && data.files.macos.some(function (f) { return f.arch; })) sub += ' · Intel Mac? See below';
      $('recommendedSub').textContent = sub;
    } else {
      $('recommendedTitle').textContent = names[who.os] ? 'No ' + names[who.os] + ' download in this release yet' : 'Choose your platform below';
      $('recommendedBtn').href = names[who.os] ? '#' + who.os : '#windows';
      $('recommendedBtn').removeAttribute('rel');
    }

    // Every file in the release.
    var tbody = $('allFiles'); tbody.innerHTML = '';
    rel.assets.forEach(function (a) {
      var tr = el('tr'), td = el('td'), link = el('a', null, a.name);
      link.href = a.url; td.appendChild(link); tr.appendChild(td); tr.appendChild(el('td', 'num', R.formatSize(a.size))); tbody.appendChild(tr);
    });

    // Recent releases.
    var list = $('releaseHistory'); list.innerHTML = '';
    data.all.slice(0, 6).forEach(function (r) {
      var li = el('li'), a = el('a', null, r.name || r.tag); a.href = r.url; a.rel = 'noopener'; li.appendChild(a);
      if (r.prerelease) li.appendChild(el('span', 'badge warn', 'Beta'));
      if (r === rel) li.appendChild(el('span', 'badge', 'Latest'));
      li.appendChild(el('span', 'date', R.formatDate(r.published)));
      list.appendChild(li);
    });
  });
})();

/*
 * Finds the newest Farscape release on GitHub and sorts its files by platform (see js/config.js).
 * Also works out which platform the visitor is on. Used by the home and download pages.
 */
(function () {
  'use strict';
  var CACHE_KEY = 'farscape-site-releases', CACHE_MS = 15 * 60 * 1000;

  function cfg() { return window.FARSCAPE_CONFIG; }

  function fetchReleases() {
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { cached = null; }
    if (cached && cached.repo === cfg().repo && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.data);
    return fetch('https://api.github.com/repos/' + cfg().repo + '/releases?per_page=20', { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub’s download list is busy right now' : 'GitHub answered ' + r.status);
        return r.json();
      })
      .then(function (list) {
        // Keep only what the pages use, so the cached copy stays small.
        var data = list.filter(function (r) { return !r.draft; }).map(function (r) {
          return {
            tag: r.tag_name, name: r.name || r.tag_name, prerelease: r.prerelease, url: r.html_url, published: r.published_at,
            assets: (r.assets || []).map(function (a) { return { name: a.name, size: a.size, url: a.browser_download_url, downloads: a.download_count }; })
          };
        });
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ repo: cfg().repo, at: Date.now(), data: data })); } catch (e) { /* full or private */ }
        return data;
      });
  }

  function pick(releases) {
    if (!releases.length) return null;
    if (cfg().includePrereleases) return releases[0];
    for (var i = 0; i < releases.length; i++) if (!releases[i].prerelease) return releases[i];
    return null;
  }

  /** { windows: [file…], macos: […], linux: […] }, each file { name, size, url, kind, label, arch }. */
  function filesByPlatform(release) {
    var out = {}, platforms = cfg().platforms;
    Object.keys(platforms).forEach(function (key) {
      var seen = {}, files = [];
      platforms[key].files.forEach(function (rule) {
        (release ? release.assets : []).forEach(function (a) {
          if (seen[a.name] || !rule.match.test(a.name)) return;
          seen[a.name] = true;
          files.push({ name: a.name, size: a.size, url: a.url, kind: rule.kind, label: rule.label, arch: rule.arch || null });
        });
      });
      out[key] = files;
    });
    return out;
  }

  function checksumFile(release) {
    if (!release) return null;
    for (var i = 0; i < release.assets.length; i++) if (cfg().checksums.test(release.assets[i].name)) return release.assets[i];
    return null;
  }

  /** Best guess at the visitor's platform: { os: 'windows'|'macos'|'linux'|'ios'|'android'|null, arch: 'arm'|'x86'|null }. */
  function detect() {
    var ua = navigator.userAgent || '', plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
    var os = null;
    if (/iPhone|iPad|iPod/.test(ua) || (plat === 'MacIntel' && navigator.maxTouchPoints > 1)) os = 'ios';
    else if (/Android/i.test(ua)) os = 'android';
    else if (/Win/i.test(plat) || /Windows/i.test(ua)) os = 'windows';
    else if (/Mac/i.test(plat) || /Mac OS X/.test(ua)) os = 'macos';
    else if (/Linux|X11|CrOS/i.test(plat + ' ' + ua)) os = 'linux';
    var result = { os: os, arch: null };
    // Chromium browsers can say whether a Mac is Apple Silicon; Safari and Firefox can't.
    if (os === 'macos' && navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      return navigator.userAgentData.getHighEntropyValues(['architecture']).then(function (v) {
        result.arch = v.architecture === 'arm' ? 'arm' : (v.architecture === 'x86' ? 'x86' : null); return result;
      }, function () { return result; });
    }
    return Promise.resolve(result);
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }
  function formatDate(iso) {
    try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }); } catch (e) { return iso.slice(0, 10); }
  }

  window.FarscapeReleases = {
    load: function () {
      return fetchReleases().then(function (all) {
        var latest = pick(all);
        return { all: all, latest: latest, files: filesByPlatform(latest), checksums: checksumFile(latest) };
      });
    },
    detect: detect, formatSize: formatSize, formatDate: formatDate,
    releasesUrl: function () { return 'https://github.com/' + cfg().repo + '/releases'; },
    latestUrl: function () { return 'https://github.com/' + cfg().repo + '/releases/latest'; }
  };
})();

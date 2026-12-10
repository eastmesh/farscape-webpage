/*
 * Download settings: the one file to edit when release files change.
 *
 * The site reads the newest release of REPO from the GitHub API and, for each platform, offers the
 * first asset whose name matches each entry in `files`, in order. Put installers first: when a
 * release has one it is offered as the main download, and the portable archive is listed under it.
 * Releases ship an archive per platform (meshcore-rust-client-<tag>-<platform>.zip/.tar.gz); from 0.9.5 each holds install scripts.
 *
 * `fallback` is used if the API can't be reached (offline, rate-limited): it should be a page that
 * always lists the newest files.
 */
window.FARSCAPE_CONFIG = {
  repo: 'eastmesh/farscape',
  themeToolRepo: 'eastmesh/farscape-theme-tool',

  // Offer pre-releases (betas) when there is no newer stable release. Every release so far is a beta.
  includePrereleases: true,

  platforms: {
    windows: {
      label: 'Windows',
      files: [
        { match: /\.msi$/i, kind: 'Installer', label: 'Windows installer (.msi)' },
        { match: /(setup|installer).*\.exe$/i, kind: 'Installer', label: 'Windows installer (.exe)' },
        { match: /windows.*\.exe$/i, kind: 'App', label: 'Windows app (.exe)' },
        { match: /windows-x86_64\.zip$/i, kind: 'Archive', label: 'Windows x86_64 (.zip)' },
        { match: /windows-(aarch64|arm64)\.zip$/i, kind: 'Archive', label: 'Windows on Arm (.zip)' }
      ]
    },
    macos: {
      label: 'macOS',
      files: [
        { match: /universal.*\.dmg$/i, kind: 'Installer', label: 'macOS universal (.dmg)' },
        { match: /(aarch64|arm64|apple-silicon).*\.dmg$/i, kind: 'Installer', label: 'Apple Silicon (.dmg)', arch: 'arm' },
        { match: /(x86_64|x64|intel).*\.dmg$/i, kind: 'Installer', label: 'Intel (.dmg)', arch: 'x86' },
        { match: /\.dmg$/i, kind: 'Installer', label: 'macOS (.dmg)' },
        { match: /\.pkg$/i, kind: 'Installer', label: 'macOS installer (.pkg)' },
        { match: /macos-aarch64\.tar\.gz$/i, kind: 'Archive', label: 'Apple Silicon (.tar.gz)', arch: 'arm' },
        { match: /macos-x86_64\.tar\.gz$/i, kind: 'Archive', label: 'Intel (.tar.gz)', arch: 'x86' }
      ]
    },
    linux: {
      label: 'Linux',
      files: [
        { match: /x86_64.*\.AppImage$/i, kind: 'App', label: 'AppImage x86_64' },
        { match: /\.AppImage$/i, kind: 'App', label: 'AppImage' },
        { match: /(amd64|x86_64).*\.deb$/i, kind: 'Installer', label: 'Debian / Ubuntu / Mint (.deb)' },
        { match: /\.rpm$/i, kind: 'Installer', label: 'Fedora / openSUSE (.rpm)' },
        { match: /linux-x86_64\.tar\.gz$/i, kind: 'Archive', label: 'Linux x86_64 (.tar.gz)' },
        { match: /linux-(aarch64|arm64)\.tar\.gz$/i, kind: 'Archive', label: 'Linux Arm64 (.tar.gz)' }
      ]
    }
  },

  checksums: /^SHA256SUMS(\.txt)?$/i
};

# Farscape website

The public website for [Farscape](https://github.com/eastmesh/farscape): what it is, screenshots of every mode, a live
preview of its themes, and a downloads page that always offers the newest GitHub release.

It's a plain static site (HTML, CSS and a little JavaScript, with no build or dependencies), so any static host works:
GitHub Pages, Netlify, Cloudflare Pages or a plain web server.

## Pages

| Page | What it has |
|---|---|
| `index.html` | What Farscape is in plain language, three setup steps, screenshots of Timeline, Chat and Phone, the theme gallery, a few key features, and download links |
| `download.html` | The downloads landing page: a recommended button for the visitor’s OS, a card each for Windows, Mac and Linux with simple install steps, and what to do next. Checksums, build-from-source, uninstalling and every file and recent release on GitHub sit in a collapsed "For advanced users" section |

## Theme preview

The bar at the top of every page has Farscape's own **Theme style** and **Colour scheme** menus (11 styles × 20 schemes).
Choosing one re-themes the whole site, and the screenshots switch to the real app in that look. The choice is
remembered across pages, and `?style=capsule&scheme=tidepool-dark` links share a look. Like Farscape, the site starts
on **Leaf** with **Field Notes · Dark** (High Contrast when the system asks for more contrast).

- `js/themes.js`: the scheme colours, copied from Farscape's `web/index.html` ("Theme surface tokens"). Update them here
  if the app's palettes change.
- `css/site.css`: the `[data-style="…"]` blocks give each theme style its shape, borders, shadows and type.
- `img/shots/<mode>/<style>--<scheme>.webp`: one real screenshot per mode, style and scheme (880 in all, about 45 MB). A
  visitor only downloads the ones for the look they choose.

## Downloads

`js/download.js` reads the newest release of `eastmesh/farscape` from the GitHub API and sorts its files by platform. Which
file counts as which platform is set in **`js/config.js`**. Installers are listed first (`.msi`, `.exe` setup, `.dmg`,
`.pkg`, `.AppImage`, `.deb`, `.rpm`), so when releases start including them they become the main download
automatically, with the portable archives still offered underneath. If a new installer's file name doesn't match a pattern
there, add one.

If GitHub can't be reached (offline, or the API's 60-requests-an-hour limit per visitor), the buttons link to the
releases page instead. Results are cached for 15 minutes per browser tab.

`includePrereleases` is `true` because every release so far is a beta. Set it to `false` once there are stable
releases, to offer only those.

## Editing

The theme bar, header, footer and icons are shared by both pages. Edit them in `partials/`, then run:

```sh
python3 tools/sync-partials.py
```

That copies them into every page between the `<!-- partial:NAME -->` markers. It's the only build step, and the
pages work without it.

Preview locally with any static server:

```sh
python3 -m http.server 8000
```

## Website editor

To change the site's text without touching HTML, run the editor. It's a small server on its own port (Python 3.8+,
nothing to install) that shows the real pages with every block of text editable in place:

```sh
python3 tools/editor/server.py          # then open http://localhost:8090/
```

- Click any outlined text and type. Select text for **Bold**, *Italic*, `Code`, **Link** and **Clear**
  (<kbd>Ctrl</kbd>+<kbd>B</kbd>, <kbd>I</kbd>, <kbd>K</kbd> work too). <kbd>Shift</kbd>+<kbd>Enter</kbd> adds a line
  break; pasting always pastes plain text.
- The page is the live site, so you see each edit in place, in any theme from the theme bar. **Preview** hides the
  outlines. Changed text is highlighted.
- Edits are kept as drafts in your browser, across both pages and reloads, until you save.
- **Review & save** lists every change as a before-and-after diff, with Show and Undo for each. Then **Save files only**,
  **Save and commit**, or **Save and push** (it uses this machine's git credentials). Only the changed blocks are
  rewritten; the rest of each file is left byte for byte. If a block changed on disk since you edited it, nothing
  is saved and the editor says which one.
- Icons, live labels (like the theme name) and links with ids or classes inside a block are locked: the text around
  them is editable, and they're written back exactly as they were.

The public site never loads the editor: the server adds it to pages only as it sends them, and the pages themselves
just carry `data-edit="N"` attributes marking what's editable. When you add new text to a page by hand, run
`python3 tools/mark-editable.py` to mark it (existing numbers are kept; never renumber them).

The editor listens on this computer only. To use it from another machine, give it a password; anyone with it can
change the site, so put it behind HTTPS if it's reachable from outside your network:

```sh
FARSCAPE_EDITOR_PASSWORD='something long' python3 tools/editor/server.py --host 0.0.0.0 --port 8090
```

`--no-git` turns off the commit and push buttons.

## Browser support

Like Farscape itself, the site works in current browsers and back to Safari 15.0 / iOS 15. It avoids `color-mix()` (tints
are worked out in `js/themes.js`), `:has()` and `<dialog>`, and prefixes CSS masks with `-webkit-`. Without JavaScript the
site shows in Field Notes · Dark, and the download buttons go to GitHub Releases.

## Regenerating the screenshots

`tools/screenshots/` has what made them:

1. Build Farscape (`cargo build --release` in the farscape repo).
2. Start the sample radio, which serves richer traffic than the repo's `tools/radio_sim.py`, over TCP on port 5055:
   `python3 tools/screenshots/sim_tcp.py`
3. Start Farscape with a throwaway home folder: `HOME=$(mktemp -d) ./target/release/meshcore-rust-client --bind 127.0.0.1:8876`
4. Connect it: `curl -X POST -H 'Origin: http://127.0.0.1:8876' -H 'Content-Type: application/json' -d '{"op":"connect","transport":"tcp","endpoint":"127.0.0.1:5055"}' http://127.0.0.1:8876/api/action`
5. `node tools/screenshots/capture.js <out-dir>` and `node tools/screenshots/fixed.js <out-dir>` (needs Playwright),
   then convert the PNGs to WebP (quality 76; phone shots resized to 520 px wide) into `img/shots/`.

## Hosting on GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / root. This repository is private: GitHub Pages for private
repositories needs a paid GitHub plan, and the published site is still public. To keep the repository free and private,
host on Netlify or Cloudflare Pages instead, or make the repository public.

## Licences

Site content: GPL-3.0-only, as Farscape. Screenshots and brand images are from Farscape. Fonts: Ubuntu Light (Ubuntu
Font Licence, `fonts/UFL.txt`) and Lora (SIL OFL 1.1, `fonts/Lora-OFL.txt`), subset to WOFF2.

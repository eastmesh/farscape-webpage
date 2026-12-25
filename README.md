# Farscape website

The public website for the Farscape family of MeshCore tools:

- **Farscape Online** at [farscape.eastmesh.app](https://farscape.eastmesh.app/) ([farscape-server](https://github.com/eastmesh/farscape-server))
- **Farscape at home**, the self-hosted install ([farscape](https://github.com/eastmesh/farscape))
- **Serenity**, firmware that puts Farscape on ESP32 radios ([serenity](https://github.com/eastmesh/serenity), formerly farscape-firmware)

It has screenshots of every mode, a live preview of the themes, and a downloads page that always offers the newest
GitHub release of the self-hosted app.

It's a plain static site (HTML, CSS and a little JavaScript, with no build or dependencies), so any static host works:
GitHub Pages, Netlify, Cloudflare Pages or a plain web server.

## Pages

| Page | What it has |
|---|---|
| `index.html` | The Farscape family in plain language: the YouTube video ("FARSCAPE - Powered by MeshCore"); a card for each of the three members; Farscape Online in detail (three steps, privacy, its address, which browsers work, hosting your own); a table comparing Online, at home and Serenity on the radio; key features; screenshots of Timeline, Chat and Phone |
| `music.html` | Strudel track instruments, timeline replay, continuous backing and troubleshooting for Farscape at home |
| `download.html` | The downloads landing page: a recommended button for the visitor’s OS, a card each for Windows, Mac and Linux with simple install steps, and what to do next. Checksums, build-from-source, uninstalling and every file and recent release on GitHub sit in a collapsed "For advanced users" section |

## Theme preview

The **Theme** button in the header of every page opens a small panel with Farscape's own **Theme style** and **Colour
scheme** menus (11 styles × 10 schemes). As in Farscape, the scheme menu lists each scheme once, and the sun/moon button
beside **Theme** switches it between its dark and light versions (20 in all); picking another scheme keeps the mode.
Choosing one re-themes the whole site, and the screenshots switch to the real app in that look. The choice is
remembered across pages, and `?style=capsule&scheme=tidepool-dark` links share a look. Like Farscape, the site starts
on **Leaf** with **Field Notes · Dark** (High Contrast when the system asks for more contrast).

- `js/themes.js`: the scheme colours, copied from Farscape's `web/index.html` ("Theme surface tokens"). Update them here
  if the app's palettes change.
- `css/site.css`: the `[data-style="…"]` blocks give each theme style its shape, borders, shadows and type.
- `img/shots/<mode>/<style>--<scheme>.webp`: one real screenshot per mode (timeline, chat, phone), style and scheme (660 in all). A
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

## Deploying, and the browser cache

The pages load `css/site.css` and `js/*.js` with a version on the end (`?v=20261212`). Cloudflare and browsers keep
those files for up to four hours, so **change the version on every affected page whenever you change
the CSS or JavaScript**, or visitors get the new pages with the old scripts and styles. Any new value works; the date
is easiest.

## Editing

The header (with its theme panel), footer and icons are shared by all pages. Edit them in `partials/`, then run:

```sh
python3 tools/sync-partials.py
```

That copies them into every page between the `<!-- partial:NAME -->` markers. It's the only build step, and the
pages work without it.

Preview locally with any static server:

```sh
python3 -m http.server 8000
```

## Browser support

Like Farscape itself, the site works in current browsers and back to Safari 15.0 / iOS 15. It avoids `color-mix()` (tints
are worked out in `js/themes.js`), `:has()` and `<dialog>`, and prefixes CSS masks with `-webkit-`. Without JavaScript the
site shows in Field Notes · Dark, and the download buttons go to GitHub Releases.

## Regenerating the screenshots

`tools/screenshots/` has what made them:

1. Build Farscape (`cargo build --release` in the farscape repo).
2. Start the sample radio, which serves richer traffic than the repo's `tools/radio_sim.py`, over TCP on port 5055:
   `python3 tools/screenshots/sim_tcp.py`
3. Start Farscape with a throwaway home folder: `HOME=$(mktemp -d) ./target/release/farscape --bind 127.0.0.1:8876`
4. Connect it: `curl -X POST -H 'Origin: http://127.0.0.1:8876' -H 'Content-Type: application/json' -d '{"op":"connect","transport":"tcp","endpoint":"127.0.0.1:5055"}' http://127.0.0.1:8876/api/action`
5. `node tools/screenshots/capture.js <out-dir>` (needs Playwright; it turns on *Use timeline bubble colours in Chat*, so
   Chat and phone shots show each sender's colour; add `chat,phone` to retake only those), then convert the timeline, chat and phone PNGs to WebP (quality 76; phone shots resized to
   520 px wide) into `img/shots/`.

## Hosting on GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / root. GitHub Pages for private
repositories needs a paid GitHub plan, and the published site is still public. To keep the repository free and private,
host on Netlify or Cloudflare Pages instead, or make the repository public.

## Licences

Site content: GPL-3.0-only, as Farscape. Screenshots and brand images are from Farscape. Fonts: Ubuntu Light (Ubuntu
Font Licence, `fonts/UFL.txt`) and Lora (SIL OFL 1.1, `fonts/Lora-OFL.txt`), subset to WOFF2.

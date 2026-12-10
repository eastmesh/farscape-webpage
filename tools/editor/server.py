#!/usr/bin/env python3
"""Farscape website editor: serves the site on its own port with an in-page text editor added.

    python3 tools/editor/server.py                     # http://127.0.0.1:8090/
    python3 tools/editor/server.py --port 9000
    FARSCAPE_EDITOR_PASSWORD=… python3 tools/editor/server.py --host 0.0.0.0

The public site never loads the editor: it is added to pages only as this server sends them. Saving
writes the edited pages back into the site folder and, if it is a git checkout, can commit and push
them (with whatever git credentials this machine already has).

It listens on 127.0.0.1 only unless --host says otherwise. Anyone who can reach it can change the
site, so listening on another address requires a password (HTTP basic auth; any user name). Put it
behind HTTPS (a reverse proxy) if it is reachable from outside your own network.

Standard library only; Python 3.8 or newer.
"""
import argparse, base64, hashlib, hmac, http.server, json, os, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
HERE = pathlib.Path(__file__).resolve().parent
PAGE_RE = re.compile(r'^[\w.-]+\.html$')
BLOCKED = ('.git', 'tools', '.github')
INJECT = '<script src="/__editor/edit.js"></script>\n'


def git(*args):
    return subprocess.run(['git', *args], cwd=ROOT, capture_output=True, text=True)


def git_info():
    if git('rev-parse', '--is-inside-work-tree').returncode != 0:
        return {'git': False}
    branch = git('rev-parse', '--abbrev-ref', 'HEAD').stdout.strip()
    upstream = git('rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}')
    return {'git': True, 'branch': branch, 'remote': upstream.stdout.strip() if upstream.returncode == 0 else 'origin'}


def page_path(name):
    if not name or not PAGE_RE.match(name):
        return None
    p = ROOT / name
    return p if p.is_file() else None


def version(data):
    return hashlib.sha256(data).hexdigest()


class Handler(http.server.SimpleHTTPRequestHandler):
    password = None
    use_git = True

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    # ----- helpers -----
    def authorised(self):
        if not self.password:
            return True
        h = self.headers.get('Authorization', '')
        if h.startswith('Basic '):
            try:
                pw = base64.b64decode(h[6:]).decode('utf-8').split(':', 1)[1]
                if hmac.compare_digest(pw.encode(), self.password.encode()):
                    return True
            except Exception:
                pass
        self.send_response(401)
        self.send_header('WWW-Authenticate', 'Basic realm="Farscape website editor"')
        self.send_header('Content-Length', '0')
        self.end_headers()
        return False

    def send(self, code, body, ctype='application/json; charset=utf-8', headers=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body)
        if isinstance(body, str):
            body = body.encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        self.send_header('X-Robots-Tag', 'noindex')
        super().end_headers()

    # ----- GET -----
    def do_GET(self):
        if not self.authorised():
            return
        path = self.path.split('?', 1)[0].split('#', 1)[0]
        if path.startswith('/__editor/'):
            return self.editor_get(path[len('/__editor/'):])
        parts = [p for p in path.split('/') if p]
        if parts and (parts[0] in BLOCKED or parts[0].startswith('.')):
            return self.send(404, 'Not found', 'text/plain')
        name = parts[-1] if parts else 'index.html'
        if len(parts) <= 1 and page_path(name):
            html = page_path(name).read_text(encoding='utf-8')
            i = html.rfind('</body>')
            html = html[:i] + INJECT + html[i:] if i >= 0 else html + INJECT
            return self.send(200, html, 'text/html; charset=utf-8')
        return super().do_GET()

    def do_HEAD(self):
        if self.authorised():
            super().do_HEAD()

    def editor_get(self, what):
        if what == 'edit.js':
            return self.send(200, (HERE / 'edit.js').read_bytes(), 'text/javascript; charset=utf-8')
        if what == 'info':
            return self.send(200, git_info() if self.use_git else {'git': False})
        if what.startswith('source'):
            from urllib.parse import parse_qs, urlsplit
            q = parse_qs(urlsplit(self.path).query)
            p = page_path((q.get('page') or [''])[0])
            if not p:
                return self.send(404, {'error': 'No such page'})
            data = p.read_bytes()
            return self.send(200, data, 'text/plain; charset=utf-8', {'X-Editor-Version': version(data)})
        return self.send(404, {'error': 'Not found'})

    # ----- POST /__editor/save -----
    def do_POST(self):
        if not self.authorised():
            return
        if self.path != '/__editor/save':
            return self.send(404, {'error': 'Not found'})
        # Custom header + JSON body: a page on another site can't send this without a CORS preflight,
        # which this server never grants.
        if self.headers.get('X-Editor') != '1' or 'application/json' not in self.headers.get('Content-Type', ''):
            return self.send(403, {'error': 'Refused'})
        try:
            req = json.loads(self.rfile.read(int(self.headers.get('Content-Length', '0'))))
            files = req['files']
        except Exception:
            return self.send(400, {'error': 'Bad request'})

        plan = []
        for f in files:
            p = page_path(f.get('page'))
            if not p or not isinstance(f.get('text'), str):
                return self.send(400, {'error': 'Unknown page: %s' % f.get('page')})
            if version(p.read_bytes()) != f.get('version'):
                return self.send(409, {'error': '%s changed on the server while you were saving. Nothing was saved; save again.' % p.name})
            plan.append((p, f['text']))
        for p, text in plan:
            with open(p, 'w', encoding='utf-8', newline='') as fh:
                fh.write(text)
        names = [p.name for p, _ in plan]
        self.log_message('saved %s', ', '.join(names))

        out = {'saved': names}
        if req.get('commit') and self.use_git and git_info()['git']:
            msg = (req.get('message') or 'Edit website text').strip()[:500]
            r = git('commit', '-m', msg, '--', *names)
            if r.returncode != 0:
                text = (r.stdout + r.stderr).strip()
                out['error'] = 'Saved, but not committed: ' + (text.splitlines()[-1] if text else 'git commit failed')
                return self.send(500, out)
            out['commit'] = git('rev-parse', '--short', 'HEAD').stdout.strip()
            if req.get('push'):
                info = git_info()
                r = git('push') if git('rev-parse', '@{u}').returncode == 0 else git('push', '-u', 'origin', info['branch'])
                if r.returncode != 0:
                    text = (r.stdout + r.stderr).strip()
                    out['error'] = 'Committed, but the push failed: ' + (text.splitlines()[-1] if text else 'git push failed')
                    return self.send(500, out)
                out['pushed'] = True
        return self.send(200, out)


def main():
    ap = argparse.ArgumentParser(description='Serve the Farscape website with its text editor.')
    ap.add_argument('--host', default='127.0.0.1', help='address to listen on (default 127.0.0.1, this computer only)')
    ap.add_argument('--port', type=int, default=8090, help='port (default 8090)')
    ap.add_argument('--password', default=os.environ.get('FARSCAPE_EDITOR_PASSWORD'),
                    help='require this password (or set FARSCAPE_EDITOR_PASSWORD); needed for any --host but 127.0.0.1/localhost')
    ap.add_argument('--no-git', action='store_true', help="only save files; don't offer to commit or push")
    a = ap.parse_args()
    if a.host not in ('127.0.0.1', 'localhost', '::1') and not a.password:
        sys.exit('Listening on %s lets other machines change the site: set a password with --password or FARSCAPE_EDITOR_PASSWORD.' % a.host)
    Handler.password = a.password
    Handler.use_git = not a.no_git
    srv = http.server.ThreadingHTTPServer((a.host, a.port), Handler)
    shown = 'localhost' if a.host in ('127.0.0.1', '::1') else a.host
    print('Farscape website editor: http://%s:%d/  (Ctrl+C to stop)' % (shown, a.port))
    print('Editing the files in', ROOT)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print()


if __name__ == '__main__':
    main()

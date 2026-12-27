#!/usr/bin/env python3
"""Previews of the site from any branch, before it is published (service werkroom-preview, http://herdr:8796/).

    /                 the list: main and every open pull request
    /main/...         the site as it is on main
    /pr/<n>/...       the site as it is in pull request <n> (its head commit)

Only pull requests from branches of this repository are previewed: a pull request from a fork
is a stranger's pages, and here they would run in a browser inside the tailnet. Those are
neither fetched, served nor commented on; look at them on GitHub.

Files are read straight out of a bare clone (git cat-file), so no copy of web/ is kept per preview.
Every two minutes it fetches main and those pull requests' heads, and leaves a comment with the
preview link on each open pull request that changes web/, once (state in the clone's directory).
Served on the tailnet only (CLIENTS: other addresses are hung up on): noindex, no caching, and the visit counter runs only on westerling.nu.
Standard library only; needs git, and gh (logged in) for the list and the comments.
"""

from __future__ import annotations

import argparse
import html
import ipaddress
import json
import mimetypes
import os
import re
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

REPO = "kallewesterling/the-werkroom"
STORE = Path.home() / "scratch" / "werkroom-preview.git"
STATE = Path.home() / "scratch" / "werkroom-preview.json"
EVERY = 120   # seconds between fetches
mimetypes.add_type("text/turtle", ".ttl")
mimetypes.add_type("application/manifest+json", ".webmanifest")

# Who may connect: this machine and the tailnet (Tailscale's address ranges). The server listens
# on every interface, because the tailnet's may not be up yet when it starts, so this is what
# keeps it "on the tailnet only" where a firewall doesn't. More ranges: WERKROOM_PREVIEW_CLIENTS="192.168.1.0/24".
CLIENTS = [ipaddress.ip_network(n) for n in
           ["127.0.0.0/8", "::1/128", "100.64.0.0/10", "fd7a:115c:a1e0::/48", *os.environ.get("WERKROOM_PREVIEW_CLIENTS", "").split()]]


def allowed_client(addr: str) -> bool:
    try:
        ip = ipaddress.ip_address(addr.split("%")[0])
    except ValueError:
        return False
    ip = getattr(ip, "ipv4_mapped", None) or ip      # ::ffff:100.64.1.2 on a dual-stack socket
    return any(ip in n for n in CLIENTS)


def git(*args: str, **kw) -> subprocess.CompletedProcess:
    return subprocess.run(["git", "--git-dir", str(STORE), *args], capture_output=True, **kw)


class Blobs:
    """One `git cat-file --batch` process, shared (under a lock) by the request threads."""

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.proc = None

    def get(self, spec: str) -> tuple[str, bytes] | None:
        """(type, content) of an object such as 'refs/pr/12:web/index.html', or None."""
        if "\n" in spec:
            return None
        with self.lock:
            if self.proc is None or self.proc.poll() is not None:
                self.proc = subprocess.Popen(["git", "--git-dir", str(STORE), "cat-file", "--batch"],
                                             stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            self.proc.stdin.write(spec.encode() + b"\n")
            self.proc.stdin.flush()
            head = self.proc.stdout.readline().decode().split()
            if len(head) != 3:            # "<spec> missing"
                return None
            _, kind, size = head
            data = self.proc.stdout.read(int(size))
            self.proc.stdout.read(1)      # the newline after the content
            return kind, data


BLOBS = Blobs()
PRS: list[dict] = []   # the open pull requests from this repository's own branches, from the last fetch
OWN: set[int] = set()  # their numbers: the only ones served


def state() -> dict:
    return json.loads(STATE.read_text()) if STATE.exists() else {"commented": []}


def fetch_loop(base: str, comment: bool = True) -> None:
    global PRS, OWN
    while True:
        try:
            out = subprocess.run(["gh", "pr", "list", "-R", REPO, "--state", "open", "--limit", "200",
                                  "--json", "number,title,headRefName,files,isCrossRepository"],
                                 capture_output=True, text=True, timeout=120)
            if out.returncode == 0:
                # never a fork's: isCrossRepository must be there and false
                PRS = sorted((p for p in json.loads(out.stdout) if p.get("isCrossRepository") is False), key=lambda p: -p["number"])
                OWN = {int(p["number"]) for p in PRS}
            git("fetch", "-q", "origin", "+refs/heads/main:refs/heads/main",
                *(f"+refs/pull/{n}/head:refs/pr/{n}" for n in sorted(OWN)), timeout=300)
            # drop what is no longer previewed (closed, or fetched before forks were left out), and its files
            have = git("for-each-ref", "--format=%(refname)", "refs/pr/", text=True).stdout.split()
            gone = [r for r in have if not (r.rsplit("/", 1)[1].isdigit() and int(r.rsplit("/", 1)[1]) in OWN)] if out.returncode == 0 else []
            for r in gone:
                git("update-ref", "-d", r)
            if gone:
                git("gc", "-q", "--prune=now", timeout=600)
            if out.returncode == 0:
                st = state()
                for p in PRS:
                    touches_web = any(f["path"].startswith("web/") for f in p.get("files") or [])
                    if comment and touches_web and p["number"] not in st["commented"]:
                        url = f"{base}pr/{p['number']}/"
                        r = subprocess.run(["gh", "pr", "comment", str(p["number"]), "-R", REPO, "--body",
                                            f"Preview (on herdr, before it is published): {url}\n\nIt follows the branch: a new push shows within two minutes."],
                                           capture_output=True, timeout=60)
                        if r.returncode == 0:
                            st["commented"].append(p["number"])
                            STATE.write_text(json.dumps(st))
        except Exception as e:   # keep serving what we have
            print("fetch failed:", e, flush=True)
        time.sleep(EVERY)


def index_page() -> bytes:
    rows = [f'<li><a href="main/">main</a> (what is published, or about to be)</li>']
    for p in PRS:
        rows.append(f'<li><a href="pr/{p["number"]}/">#{p["number"]}</a> {html.escape(p["title"])} '
                    f'<small>({html.escape(p["headRefName"])})</small></li>')
    return f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex"><title>Previews · The Werkroom</title>
<style>body{{font:16px/1.5 system-ui,sans-serif;max-width:40em;margin:2em auto;padding:0 1em}}li{{margin:.4em 0}}</style></head>
<body><h1>The Werkroom: previews</h1><p>The site as it is on each branch, before it is published.</p><ul>{''.join(rows)}</ul></body></html>""".encode()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a) -> None:
        pass

    def send(self, code: int, body: bytes, ctype: str = "text/html; charset=utf-8", extra: dict | None = None) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Robots-Tag", "noindex")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        path = unquote(urlsplit(self.path).path)
        if path == "/":
            return self.send(200, index_page())
        m = re.fullmatch(r"/(main|pr/\d+)(/.*)?", path)
        # no control characters: the path goes into a redirect's Location header below
        if not m or any(ord(c) < 32 or ord(c) == 127 for c in path):
            return self.send(404, b"Not found")
        if m[1] != "main" and int(m[1][3:]) not in OWN:
            return self.send(404, b"No preview: not an open pull request from a branch of this repository")
        ref = "refs/heads/main" if m[1] == "main" else f"refs/{m[1]}"
        rest = m[2] or ""
        if not rest:
            return self.send(301, b"", extra={"Location": f"/{m[1]}/"})
        rel = rest.lstrip("/")
        if ".." in rel.split("/"):
            return self.send(404, b"Not found")
        obj = BLOBS.get(f"{ref}:web/{rel}".rstrip("/") if rel else f"{ref}:web")
        if obj and obj[0] == "tree":
            if not path.endswith("/"):
                return self.send(301, b"", extra={"Location": path + "/"})
            rel, obj = rel + "index.html", BLOBS.get(f"{ref}:web/{rel}index.html")
        if not obj or obj[0] != "blob":
            return self.send(404, b"Not found in this branch")
        ctype = mimetypes.guess_type(rel)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json", "image/svg+xml"):
            ctype += "; charset=utf-8"
        self.send(200, obj[1], ctype)


class Server(ThreadingHTTPServer):
    def verify_request(self, request, client_address):
        return allowed_client(client_address[0])     # anyone else is hung up on, unanswered


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8796)
    ap.add_argument("--base", default="http://herdr:8796/", help="the address in the comments")
    ap.add_argument("--no-comments", action="store_true", help="don't comment on pull requests (testing)")
    a = ap.parse_args()
    if not STORE.exists():
        subprocess.run(["git", "clone", "-q", "--bare", f"https://github.com/{REPO}.git", str(STORE)], check=True)
    threading.Thread(target=fetch_loop, args=(a.base, not a.no_comments), daemon=True).start()
    Server(("", a.port), Handler).serve_forever()


if __name__ == "__main__":
    main()

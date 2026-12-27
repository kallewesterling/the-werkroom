#!/usr/bin/env python3
"""The Werkroom review queue: one question at a time, made for a phone.

    http://herdr:8795/              the page (tools/review/index.html)
    GET  /api/queue                 the items not yet answered (skipped ones last), and counts
    POST /api/answer                {"id", "value", "note"}: appended to review/answers.jsonl
    GET  /api/answers               every answer so far (the latest per item counts)

The queue is review/queue.json, made by tools/review/make_queue.py after a build. Answers
about Wikidata links are read by the build (dragrace/build.py); the rest are applied in the
next working session. value "skip" keeps an item in the queue, at the end.
"""

from __future__ import annotations

import argparse
import gzip
import ipaddress
import json
import re
import os
import socket
import threading
from datetime import datetime, timezone
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
QUEUE = ROOT / "review" / "queue.json"
ANSWERS = ROOT / "review" / "answers.jsonl"
LOCK = threading.Lock()
MAX_BODY = 64 * 1024   # an answer is a few hundred bytes
# The names this server answers to. There is no login (it is on the tailnet), so two checks keep
# other web pages open in the same browser from using it: the Host must be one of these names or
# a plain IP address (a page that points its own domain at herdr is turned away), and an answer
# must be JSON sent from this page itself (a form on another site can send neither).
# More names: WERKROOM_REVIEW_NAMES="herdr.example.ts.net other".
NAMES = {"herdr", "localhost", socket.gethostname().lower(), socket.getfqdn().lower(),
         *os.environ.get("WERKROOM_REVIEW_NAMES", "").lower().split()}

# Who may connect: this machine and the tailnet (Tailscale's address ranges). The server listens
# on every interface, because the tailnet's may not be up yet when it starts, so this is what
# keeps it "on the tailnet only" where a firewall doesn't. More ranges: WERKROOM_REVIEW_CLIENTS="192.168.1.0/24".
CLIENTS = [ipaddress.ip_network(n) for n in
           ["127.0.0.0/8", "::1/128", "100.64.0.0/10", "fd7a:115c:a1e0::/48", *os.environ.get("WERKROOM_REVIEW_CLIENTS", "").split()]]


def allowed_client(addr: str) -> bool:
    try:
        ip = ipaddress.ip_address(addr.split("%")[0])
    except ValueError:
        return False
    ip = getattr(ip, "ipv4_mapped", None) or ip      # ::ffff:100.64.1.2 on a dual-stack socket
    return any(ip in n for n in CLIENTS)


def host_name(host: str | None) -> str | None:
    """The name in a Host header (or an Origin's host), without the port; None if it can't be read."""
    try:
        u = urlsplit("//" + (host or ""))
        u.port   # raises on a port that is not a number
        return u.hostname
    except ValueError:
        return None


def known_host(host: str | None) -> bool:
    name = host_name(host)
    if not name:
        return False
    try:
        ipaddress.ip_address(name)
        return True
    except ValueError:
        return name in NAMES


def same_origin(origin: str | None, host: str | None) -> bool:
    """Whether a request's Origin is this server (browsers send Origin with every POST from a page)."""
    if origin is None:
        return True          # not a browser page (curl, a script on herdr)
    o = urlsplit(origin)
    return o.scheme == "http" and o.netloc.lower() == (host or "").lower()


def answers() -> list[dict]:
    if not ANSWERS.exists():
        return []
    return [json.loads(line) for line in ANSWERS.read_text(encoding="utf-8").splitlines() if line.strip()]


def latest() -> dict[str, dict]:
    out = {}
    for a in answers():
        out[a["id"]] = a
    return out


def queue() -> dict:
    items = json.loads(QUEUE.read_text(encoding="utf-8"))["items"] if QUEUE.exists() else []
    done = latest()
    todo = [i for i in items if i["id"] not in done or done[i["id"]]["value"] == "skip"]
    todo.sort(key=lambda i: i["id"] in done)          # skipped ones last (stable otherwise)
    # a skipped item comes back with the note left when skipping it
    todo = [{**i, "_skipped": True, "_note": done[i["id"]].get("note") or ""} if i["id"] in done else i for i in todo]
    kinds = {}
    for i in items:
        k = kinds.setdefault(i["kind"], {"total": 0, "answered": 0})
        k["total"] += 1
        k["answered"] += i["id"] in done and done[i["id"]]["value"] != "skip"
    return {"items": todo, "total": len(items), "answered": sum(k["answered"] for k in kinds.values()), "kinds": kinds}


class Handler(BaseHTTPRequestHandler):
    def send(self, status: int, body: bytes, ctype: str):
        gz = len(body) > 2048 and "gzip" in (self.headers.get("Accept-Encoding") or "")
        if gz:
            body = gzip.compress(body)
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-cache")
        if gz:
            self.send_header("Content-Encoding", "gzip")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def json(self, obj, status=200):
        self.send(status, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def do_GET(self):
        if not known_host(self.headers.get("Host")):
            return self.send(403, b"unknown host name", "text/plain")
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            return self.send(200, (HERE / "index.html").read_bytes(), "text/html; charset=utf-8")
        if path == "/api/queue":
            return self.json(queue())
        if path == "/api/answers":
            return self.json(answers())
        # the share cards, for the share_card items (web/share/{q,s}/<id>.png, nothing else)
        m = re.fullmatch(r"/share/([qs])/([a-z0-9-]+)\.png", path)
        if m:
            f = ROOT / "web" / "share" / m[1] / f"{m[2]}.png"
            if f.exists():
                return self.send(200, f.read_bytes(), "image/png")
        self.send(404, b"not found", "text/plain")

    do_HEAD = do_GET

    def do_POST(self):
        if self.path != "/api/answer":
            return self.send(404, b"not found", "text/plain")
        host = self.headers.get("Host")
        if not known_host(host) or not same_origin(self.headers.get("Origin"), host):
            return self.send(403, b"answers are taken from this page only", "text/plain")
        if (self.headers.get("Content-Type") or "").split(";")[0].strip().lower() != "application/json":
            return self.send(415, b"send JSON", "text/plain")
        try:
            size = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            size = -1
        if not 0 < size <= MAX_BODY:
            return self.send(413, b"too large (or no length given)", "text/plain")
        try:
            a = json.loads(self.rfile.read(size))
            if not isinstance(a, dict) or not isinstance(a.get("id"), str) or not isinstance(a.get("value"), str) \
                    or not isinstance(a.get("note") or "", str):
                raise ValueError("id, value and note must be text")
            items = {i["id"]: i for i in json.loads(QUEUE.read_text(encoding="utf-8"))["items"]}
            item = items[a["id"]]
            allowed = {o["value"] for o in item["options"]} | {"skip"} | ({"none"} if item.get("none") else set())
            typed = item.get("input") and re.fullmatch(item["input"]["pattern"], str(a["value"]))
            if a["value"] not in allowed and not typed:
                raise ValueError(f"not an option: {a['value']}")
        except (ValueError, KeyError, json.JSONDecodeError) as e:
            return self.json({"error": str(e)}, 400)
        row = {"id": a["id"], "kind": item["kind"], "value": a["value"], "note": (a.get("note") or "").strip() or None,
               "at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
        with LOCK:
            ANSWERS.parent.mkdir(exist_ok=True)
            with ANSWERS.open("a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
        self.json({"ok": True})

    def log_message(self, fmt, *args):
        if self.command == "POST":
            super().log_message(fmt, *args)


class Server(ThreadingHTTPServer):
    def verify_request(self, request, client_address):
        return allowed_client(client_address[0])     # anyone else is hung up on, unanswered


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--host", default=os.environ.get("WERKROOM_REVIEW_HOST", "0.0.0.0"))
    ap.add_argument("--port", type=int, default=int(os.environ.get("WERKROOM_REVIEW_PORT", 8795)))
    args = ap.parse_args()
    server = Server((args.host, args.port), partial(Handler))
    print(f"Werkroom review: http://{args.host}:{args.port}/", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()

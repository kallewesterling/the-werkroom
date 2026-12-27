"""Browser smoke test of the dashboard: every tab and the main pages, on a phone and a desktop,
light and dark. Fails on a console error, a page wider than the screen, or an axe violation.

Run locally:   uv run --with playwright python tests/smoke/smoke.py [--quick]
               (AXE=path/to/axe.min.js, CHROME=path/to/chromium if Playwright's own isn't installed)
Run in CI:     .github/workflows/smoke.yml, on every pull request that changes web/.

It serves web/ itself on a free port. Exit 0 when clean, 1 with a list of what failed.
"""

import asyncio
import functools
import http.server
import os
import socketserver
import sys
import threading
import urllib.parse
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "web"

q = urllib.parse.quote
VIEWS = [
    "?tab=overview",
    "?tab=franchises&franchise=uk",
    "?tab=seasons&season=us-05",
    "?tab=seasons&season=us-14&episode=14",
    "?tab=queens",
    "?tab=queens&queen=jinkx-monsoon",
    "?tab=queens&queen=morphae",
    "?tab=queens&find=" + q("Jinkx Monsoon vs Alaska"),
    "?tab=queens&find=" + q("won Snatch Game and won the season"),
    "?tab=songs",
    "?tab=songs&song=" + q("toxic--britney-spears"),
    "?tab=places",
    "?tab=places&where=born",
    "?tab=records",
    "?tab=trends",
    "?tab=connections",
    "?tab=stories",
    "?tab=stories&story=big-city",
    "?tab=models",
    "?tab=plain",
    "?tab=whatif&season=us-05",
    "?tab=data",
]
# things opened on top of a page: (name, page, steps)
OVERLAYS = [
    ("settings", "?tab=overview", ["click:[data-draw=settings-open]"]),
    ("search", "?tab=overview", ["click:.dr-ask-open", "type:jinkx"]),
    ("menu (phone)", "?tab=seasons", ["phone-only", "click:.dr-menu-btn"]),
    ("menu (wide)", "?tab=seasons", ["wide-only", "click:#dr-mm-b0"]),
]
CONFIGS = [(390, "light"), (1200, "light"), (1200, "dark")]
if "--quick" in sys.argv:   # a fast local look: the phone, the Overview and the Queens index
    VIEWS, OVERLAYS, CONFIGS = ["?tab=overview", "?tab=queens"], OVERLAYS[-1:], [(390, "light")]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(WEB))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/"


def axe_source():
    for p in [os.environ.get("AXE"), ROOT / "node_modules/axe-core/axe.min.js", Path.home() / "scratch/axe/axe.min.js"]:
        if p and Path(p).exists():
            return Path(p).read_text()
    sys.exit("axe-core not found: npm install axe-core, or set AXE=path/to/axe.min.js")


async def check(pg, base, view, width, steps=()):
    """Open a view, settle it, return a list of problems."""
    problems, errors = [], []
    on_err = lambda e: errors.append(str(e)[:200])
    on_console = lambda m: m.type == "error" and errors.append(m.text[:200])
    pg.on("pageerror", on_err)
    pg.on("console", on_console)
    try:
        await pg.goto(base + view, wait_until="networkidle")
        await pg.wait_for_timeout(2000)
        if not steps:
            # lazily drawn charts, then back to the top
            await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            await pg.wait_for_timeout(1000)
            await pg.evaluate("window.scrollTo(0, 0)")
        for s in steps:
            kind, _, arg = s.partition(":")
            if kind == "click":
                await pg.locator(arg).first.click()
            elif kind == "type":
                await pg.keyboard.type(arg)
            await pg.wait_for_timeout(600)
        wide = await pg.evaluate("document.documentElement.scrollWidth")
        if wide > width:
            culprit = await pg.evaluate(f"""(() => {{
              const inScroller = (e) => {{ for (let a = e.parentElement; a && a !== document.body; a = a.parentElement)
                if (getComputedStyle(a).overflowX !== 'visible') return true; return false; }};
              const out = [];
              for (const e of document.querySelectorAll('body *')) {{
                const b = e.getBoundingClientRect();
                if (b.width && b.right > {width} + 0.5 && !inScroller(e)) out.push(e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''));
              }}
              return out.slice(-3).join(', ');
            }})()""")
            problems.append(f"page is {wide}px wide on a {width}px screen ({culprit})")
        await pg.evaluate(AXE)   # not a <script> tag: the page's content security policy refuses inline scripts
        found = await pg.evaluate("""async () => (await axe.run(document)).violations.map((v) =>
            `axe ${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes[0].target.join(' ')}`)""")
        problems += found
    except Exception as e:  # a step that can't run is a failure too
        problems.append(f"could not run: {str(e).splitlines()[0][:200]}")
    finally:
        pg.remove_listener("pageerror", on_err)
        pg.remove_listener("console", on_console)
    problems += [f"console: {e}" for e in errors]
    return problems


async def main():
    httpd, base = serve()
    failures = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
        for width, scheme in CONFIGS:
            ctx = await browser.new_context(viewport={"width": width, "height": 900}, color_scheme=scheme)
            pg = await ctx.new_page()
            jobs = [(v, v, ()) for v in VIEWS] + [(n, v, s) for n, v, s in OVERLAYS]
            for name, view, steps in jobs:
                if "phone-only" in steps:
                    if width > 860:
                        continue
                    steps = [s for s in steps if s != "phone-only"]
                if "wide-only" in steps:
                    if width <= 860:
                        continue
                    steps = [s for s in steps if s != "wide-only"]
                problems = await check(pg, base, view, width, steps)
                label = f"{width}px {scheme} {urllib.parse.unquote(name)}"
                print(("FAIL " if problems else "ok   ") + label, flush=True)
                for pr in problems:
                    print("       " + pr, flush=True)
                failures += [(label, pr) for pr in problems]
            await ctx.close()
        await browser.close()
    httpd.shutdown()
    print(f"\n{len(failures)} problem(s)" if failures else "\nall clean")
    sys.exit(1 if failures else 0)


AXE = axe_source()
if __name__ == "__main__":
    asyncio.run(main())

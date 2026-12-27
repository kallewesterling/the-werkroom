"""The review server answers only to its own page (tools/review/serve.py): it has no login, so
the Host and Origin checks are what keep other web pages from saving answers."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools" / "review"))
import serve  # noqa: E402


def test_known_host():
    for ok in ("herdr:8795", "herdr", "localhost:8795", "127.0.0.1:8795", "100.64.1.2:8795", "[::1]:8795"):
        assert serve.known_host(ok), ok
    # a page that points its own domain at herdr (DNS rebinding) arrives under that domain's name
    for bad in ("rebind.evil.example:8795", "herdr.evil.example", "", None, "herdr:port"):
        assert not serve.known_host(bad), bad


def test_same_origin():
    assert serve.same_origin("http://herdr:8795", "herdr:8795")
    assert serve.same_origin(None, "herdr:8795")                      # a script, not a page
    assert not serve.same_origin("https://evil.example", "herdr:8795")
    assert not serve.same_origin("http://herdr:8796", "herdr:8795")   # the previews, next door
    assert not serve.same_origin("null", "herdr:8795")                # a sandboxed frame


def test_allowed_client():
    for ok in ("127.0.0.1", "::1", "100.64.1.2", "100.127.255.254", "fd7a:115c:a1e0::1", "::ffff:100.64.1.2"):
        assert serve.allowed_client(ok), ok
    for bad in ("192.168.1.20", "10.0.0.5", "8.8.8.8", "100.128.0.1", "2001:db8::1", "::ffff:192.168.1.20", "nonsense"):
        assert not serve.allowed_client(bad), bad

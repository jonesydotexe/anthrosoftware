"""Exercise all original engines through the local HTTP interface."""
import json
import threading
import urllib.request
import urllib.error
from serve import COMMANDS, make_server

server = make_server(0)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
base = f"http://127.0.0.1:{server.server_port}"
def get(path):
    with urllib.request.urlopen(base + path, timeout=10) as response:
        return response.read()
def post(app, op, record, token, origin=base):
    req = urllib.request.Request(base + "/demos/run",
        data=json.dumps({"app": app, "operation": op, "input": record}).encode(),
        headers={"Content-Type":"application/json", "X-Demo-Token":token, "Origin":origin})
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as exc:
        return exc.code, json.load(exc)
def check_express_assets():
    assert get("/apps/express/local.mjs")
    for app in ("express", "learn", "plan", "recall", "speak"):
        for name in ("README.md", "app.py", "tests.py"):
            path = f"/apps/{app}/{name}"
            try:
                get(path)
            except urllib.error.HTTPError as exc:
                assert exc.code == 404
            else:
                raise AssertionError("Unexpected static exposure: " + path)


try:
    check_express_assets()
    assert b'data-mode="local"' in get("/demos/")
    assert b"<title>think" in get("/apps/think/")
    for path in ("style.css", "app.mjs", "core/rose/index.mjs", "core/rose/rcca.mjs",
                 "core/rose/vocabulary.json", "core/complete/index.mjs", "core/complete/context.mjs"):
        with urllib.request.urlopen(base + "/apps/think/" + path, timeout=10) as response:
            assert response.read()
            assert "script-src 'self'" in response.headers["Content-Security-Policy"]
            if path.endswith(".mjs"):
                assert response.headers.get_content_type() == "text/javascript"
            elif path.endswith(".json"):
                assert response.headers.get_content_type() == "application/json"
    for path in ("/apps/think/README.md", "/apps/think/tests/browser.mjs", "/AGENTS.md"):
        try:
            get(path)
            raise AssertionError("Unexpected static exposure: " + path)
        except urllib.error.HTTPError as exc:
            assert exc.code == 404
    token = json.loads(get("/demos/session"))["token"]
    rows = [json.loads(line) for line in get("/demos/fixtures.jsonl").splitlines()]
    assert len(rows) == len(COMMANDS) == 125
    for row in rows:
        app, op = row["command"].split()
        assert (app, op) in COMMANDS
        status, data = post(app, op, row["input"], token)
        assert status == 200 and isinstance(data["result"], dict), (row, data)
    assert post("shell", "execute", {}, token)[0] == 400
    assert post("assess", "evaluate", {}, token)[0] == 400
    assert post("assess", "evaluate", {}, "bad")[0] == 403
    assert post("assess", "evaluate", {}, token, "https://example.com")[0] == 403
    print("125/125 HTTP operations, input rejection and origin/token gate passed")
finally:
    server.shutdown()
    server.server_close()

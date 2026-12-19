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
try:
    assert b'data-mode="local"' in get("/demos/")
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

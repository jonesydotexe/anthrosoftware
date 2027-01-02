"""Private loopback adapter. Only Command can reach the shared runner."""
from decimal import Decimal
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import secrets
import sys
from time import monotonic

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
from tools.command import TOOLS
from tools.streams import unique, reject

spec = importlib.util.spec_from_file_location("command_runner", ROOT / "demos/serve.py")
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
runner.COMMANDS = {pair for pair in runner.COMMANDS if pair[0] == "command"}
invoke = runner.invoke
examples = json.loads((ROOT / "demos/examples.json").read_text("utf8"))
routes = {name: {op: examples[name + " " + op] for op in ops}
          for name, (_, ops, _) in TOOLS.items()}
assets = {"/": ("index.html", "text/html; charset=utf-8"),
          "/command.css": ("command.css", "text/css"),
          "/command.mjs": ("command.mjs", "text/javascript")}
tickets = {}


def require(condition, message="Invalid Command request"):
    if not condition:
        raise ValueError(message)


def decimal_value(raw):
    value = float(raw)
    require(Decimal(str(value)).is_finite() and Decimal(str(value)) == Decimal(raw),
            "Use a number that round-trips exactly through the demo runner.")
    return value


def validate_row(tool, op, row):
    require(isinstance(row, dict) and row.keys() <= TOOLS[tool][2],
            "Use only the listed fields for this route.")
    if (tool, op) == ("work", "edit"):
        doc, params = row.get("document"), row.get("instructions")
        require(isinstance(doc, str) and isinstance(params, dict))
        find, replacement = params.get("find"), params.get("replace")
        require(isinstance(find, str) and find.strip() and isinstance(replacement, str))
        require(doc.count(find) * len(replacement) <= 32768, "Replacement output too large.")


def dispatch(app, action, data):
    # Handler holds the private runner's RUN_LOCK while invoking this adapter.
    require(app == "command" and isinstance(data, dict))
    if action == "direct":
        require(set(data) == {"mode", "tool", "target", "json"})
        mode, tool, target = data["mode"], data["tool"], data["target"]
        require(isinstance(tool, str) and tool in routes and isinstance(target, str)
                and target in routes[tool], "Route not permitted.")
        require(isinstance(mode, str) and ("command", mode) in runner.COMMANDS)
        require(isinstance(data["json"], str))
        try:
            args = json.loads(data["json"], object_pairs_hook=unique,
                              parse_constant=reject, parse_float=decimal_value)
        except (ValueError, ArithmeticError, RecursionError):
            raise ValueError("Check JSON, duplicate keys and numeric precision.") from None
        if mode == "execute":
            validate_row(tool, target, args)
        elif mode == "automate":
            require(isinstance(args, list) and len(args) <= 100, "Supply a list of up to 100 records.")
            for row in args:
                validate_row(tool, target, row)
        elif mode == "control":
            require(isinstance(args, dict) and set(args) == {"paused"} and
                    type(args["paused"]) is bool, "Supply a boolean paused field.")
        elif mode == "stop":
            require(isinstance(args, list), "Supply a simulated pending list.")
        else:
            require(args == {})
        route = {"tool_id": tool, "operation": target}
        details = invoke("command", "direct", route)["result"]
        record = dict(route, arguments=args)
        review = json.dumps({"command": mode, "input": record}, indent=2, ensure_ascii=True)
        require(len(json.dumps(review)) <= 32000, "Preview too large for the runner. Use fewer records.")
        if mode == "direct":
            return {"details": details, "review": review}
        now = monotonic()
        for key in list(tickets):
            if tickets[key][0] <= now:
                del tickets[key]
        if len(tickets) >= 64:
            del tickets[next(iter(tickets))]
        ticket = secrets.token_urlsafe(24)
        tickets[ticket] = (now + 120, sha256(review.encode()).digest())
        return {"details": details, "review": review, "ticket": ticket}

    require(set(data) == {"ticket", "review", "consent"} and data["consent"] is True)
    require(isinstance(data["ticket"], str) and isinstance(data["review"], str))
    entry = tickets.pop(data["ticket"], None)
    require(entry and entry[0] > monotonic() and entry[1] == sha256(data["review"].encode()).digest(),
            "Missing, changed or expired preview. Review again.")
    approved = json.loads(data["review"])
    require(action == approved["command"], "Action changed. Review again.")
    output = invoke("command", action, approved["input"])
    return {"output": json.dumps(output, indent=2)}


runner.invoke = dispatch


class Handler(runner.Handler):
    def do_GET(self):
        if not self.valid_host():
            return self.send_json(403, {"error": "Loopback host required"})
        if self.path == "/demos/session":
            return super().do_GET()
        if self.path == "/routes":
            return self.send_json(200, routes)
        if self.path not in assets:
            return self.send_json(404, {"error": "Not found"})
        name, mime = assets[self.path]
        self.send_bytes(200, (HERE / name).read_bytes(), mime)


if __name__ == "__main__":
    with runner.ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        print(f"http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

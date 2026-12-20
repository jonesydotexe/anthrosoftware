"""Optional, single-owner AnthroSoftware session. Run python3 -m tools.session."""
import io
import json
import runpy
from collections import deque
from copy import deepcopy
from decimal import Decimal
from secrets import token_hex

from tools.streams import ROOT, check, reject, unique

COMMANDS = runpy.run_path(str(ROOT / "anthro"))["COMMANDS"]
DOMAINS = {(app["name"], op): domain["product"]
           for domain in json.loads((ROOT / "core/taxonomy.json").read_text("utf8"))["domains"]
           for app in domain["categories"] for op in app["operations"]}
CODES = {"outcome": {"ok", "limit_missed", "missing_evidence", "practice_miss",
                     "schedule_conflict", "review_gap"},
         "rejected": {"invalid_binding", "invalid_record", "invalid_retry", "stale_revision"},
         "fault": {"handler_failure"}, "recovered": {"retry_ok"}}


def encode(value):
    """Preserve decimal JSON tokens on the trip through the existing stream validator."""
    if type(value) is Decimal:
        if not value.is_finite():
            raise ValueError("invalid number")
        return str(value)
    if isinstance(value, dict):
        if not all(type(k) is str for k in value):
            raise ValueError("invalid key")
        return "{" + ",".join(json.dumps(k) + ":" + encode(v) for k, v in value.items()) + "}"
    if isinstance(value, list):
        return "[" + ",".join(encode(v) for v in value) + "]"
    return json.dumps(value, allow_nan=False)


def outcome(app, op, result):
    if app == "learn" and result["feedback"].get("correct") is False:
        return "practice_miss"
    if app == "assess" and op == "evaluate" and result["findings"]["status"] == "fail":
        return "limit_missed"
    if app in ("verify", "assess") and result.get("evidence_gaps"):
        return "missing_evidence"
    if app == "plan" and result.get("conflicts"):
        return "schedule_conflict"
    if app == "review" and result.get("discrepancies"):
        return "review_gap"
    return "ok"


class Session:
    """One private workspace, serial calls only. Results and diagnostic history are separate."""
    def __init__(self, retention=256):
        if type(retention) is not int or not 1 <= retention <= 10000:
            raise ValueError("invalid retention")
        self._events = deque(maxlen=retention)
        self._latest = {}
        self._run = token_hex(16)
        self._step = self._revision = 0

    def state(self):
        return deepcopy(dict(version=1, run=self._run, revision=self._revision,
                             step=self._step, latest=self._latest))

    def events(self):
        return deepcopy(list(self._events))

    def errors(self):
        """Technical history only. A negative domain outcome is still successful execution."""
        return [e for e in self.events() if e["kind"] != "outcome"]

    def _record(self, key, kind, code, result=None, retry=None):
        if code not in CODES[kind]:
            raise ValueError("unknown event")
        app, op = key
        self._step += 1
        if result is not None:
            self._revision += 1
            self._latest[app + "." + op] = dict(step=self._step, result=result)
        event = dict(version=1, run=self._run, step=self._step, revision=self._revision,
                     source=".".join((DOMAINS[key], app, op)), kind=kind, code=code,
                     retry_of=retry)
        self._events.append(event)
        return dict(event=event.copy(), result=deepcopy(result))

    def execute(self, app, operation, record, *, expected_revision=None, retry_of=None, bindings=None):
        key = (app, operation)
        if not isinstance(app, str) or not isinstance(operation, str) or key not in DOMAINS:
            raise ValueError("unknown operation")
        if expected_revision is not None and (type(expected_revision) is not int or
                                              expected_revision != self._revision):
            return self._record(key, "rejected", "stale_revision")
        if retry_of is not None:
            event = next((e for e in self._events if e["step"] == retry_of), None)
            if (type(retry_of) is not int or not event or event["kind"] not in ("rejected","fault")
                    or event["source"] != ".".join((DOMAINS[key], app, operation))
                    or any(e["retry_of"] == retry_of and e["kind"] == "recovered"
                           for e in self._events)):
                return self._record(key, "rejected", "invalid_retry")
        if bindings is not None:
            try:
                if not isinstance(record, dict) or not isinstance(bindings, dict):
                    raise ValueError
                record = record.copy()
                for target, ref in bindings.items():
                    if (target in record or not isinstance(ref, dict)
                            or ref.keys() != {"from", "step", "field"}):
                        raise ValueError
                    prior = self._latest[ref["from"]]
                    if type(ref["step"]) is not int or prior["step"] != ref["step"]:
                        raise ValueError
                    record[target] = prior["result"][ref["field"]]
            except (KeyError, TypeError, ValueError):
                return self._record(key, "rejected", "invalid_binding", retry=retry_of)
        try:
            raw = (encode(record) + "\n").encode()
        except (ValueError, TypeError, RecursionError):
            return self._record(key, "rejected", "invalid_record", retry=retry_of)
        out = io.BytesIO()
        try:
            status = check(["inputs", app, operation], io.BytesIO(raw), out, io.StringIO(),
                           COMMANDS[app])
            if status == 3:
                return self._record(key, "rejected", "invalid_record", retry=retry_of)
            if status:
                return self._record(key, "fault", "handler_failure", retry=retry_of)
            result = json.loads(out.getvalue())
            code = outcome(app, operation, result)
        except Exception:
            # Keep exception text and payloads out of diagnostics.
            return self._record(key, "fault", "handler_failure", retry=retry_of)
        if retry_of is not None and code == "ok":
            return self._record(key, "recovered", "retry_ok", result, retry_of)
        return self._record(key, "outcome", code, result, retry_of)


def serve(source, target):
    session = Session()
    for line in source:
        try:
            req = json.loads(line.decode("utf8"), object_pairs_hook=unique, parse_constant=reject, parse_float=Decimal)
            if (not isinstance(req, dict) or type(req.get("version")) is not int or
                    req.pop("version") != 1 or not {"app","operation","record"} <= req.keys()
                    or req.keys() - {"app","operation","record","expected_revision","retry_of","bindings"}):
                raise ValueError("invalid request")
            if (not isinstance(req["record"], dict)
                    or ("bindings" in req and not isinstance(req["bindings"], dict))
                    or any(type(req[k]) is not int or req[k] < minimum
                           for k, minimum in (("expected_revision", 0), ("retry_of", 1)) if k in req)):
                raise ValueError("invalid request")
            reply = session.execute(**req)
        except (ValueError, TypeError, RecursionError):
            reply = {"version":1, "error":"invalid_envelope"}
        target.write(json.dumps(reply, allow_nan=False) + "\n")
        target.flush()


if __name__ == "__main__":
    import sys
    serve(sys.stdin.buffer, sys.stdout)

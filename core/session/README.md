# Phase 2 • Local session contract v1

Use Python 3.11 or later. Run the demo in the extracted package or a checkout. The session tests and schema generator require a full checkout.

    python3 -m tools.session < core/session/demo.jsonl
    python3 tests/session.py
    python3 tests/portfolio.py --replay

The five-line example builds Settlement, routes to the pump house using the preceding map, records a missed threshold, rejects an incomplete Think request and correlates a corrected retry with step 4. No external service or write occurs. Standard output contains full results and is private.

The existing single-operation anthro launcher stays unchanged. The session is an opt-in wrapper over the same dispatcher and validated streams. Every registered top-level operation is covered. A batch inside command.automate produces one outer event. Browser actions, direct handler calls and external projects are outside this wrapper.

## Ownership and semantics

Create a Session per trusted user and workflow. Use serial calls. Never pool sessions between users. Each process starts fresh. There is no network, database, disk persistence, background task or automatic export. Discard the session to release its data. Retention bounds event count, not input bytes. Use trusted local, bounded records. Latest results, event metadata and IDs may reveal private activity.

    from tools.session import Session
    session = Session(retention=128)
    first = session.execute("create", "build", {"brief":"Settlement"})
    route = session.execute("explore", "navigate", {"target":"p2"},
        expected_revision=1, bindings={"world_specification":{
            "from":"create.build", "step":1, "field":"world_specification"}})
    assert route["event"]["kind"] == "outcome"

state() gives a detached snapshot with run, step, revision and the latest successful output per app.operation. A binding reads one top-level result field at its exact producing step in this session. No dotted traversal, arbitrary execution or silent input overwrite. The destination operation validates the assembled record. Use explicit mappings for mismatched shapes. Expected revision guards stale requests inside a serial session, without cross-process locking.

events() gives an ordered detached history, default 256, configurable 1–10000. Opaque run plus step identifies a record. Each known operation attempt advances step. Only an accepted output advances revision and replaces a result. Rejections and faults still append an event. Malformed envelopes and unknown sources yield invalid_envelope without attribution. A failed operation has null result. The runner continues to the next line. Use finite JSON numbers and unique keys. Schema handles structure, runtime validates references and operation-specific rules.

errors() filters retained rejections, faults and recoveries. A retry names a retained failure step from the same operation. An ok retry records recovery once. Recovery confirms successful execution only. The caller must ensure the retry addresses the same underlying problem. Evicted references cannot be retried. Handler failures use a fixed code. No raw inputs, results, user messages, answers or stack traces enter these records.

Selected outcomes: missed assessment limit, missing assessment or verification evidence, practice miss, plan conflict, review gap. Other successful outputs use ok even when further interpretation is needed. Private learning outcomes stay out of the technical error log. Keep results private and pass only approved, redacted metadata into Think or Learn. No automatic escalation or telemetry.

## Contract

v1.json contains Draft 2020-12 definitions for request, reply, event, state, error and error_log. Sources use product.application.operation and are generated from core/taxonomy.json. Composite records never change the taxonomy. Regenerate after an intentional contract change with python3 core/session/schema.py > core/session/v1.json. Run python3 tests/session_schema.py with optional jsonschema 4.x to check drift. The runtime has standard-library dependencies only.

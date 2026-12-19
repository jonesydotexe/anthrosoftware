"""Compare a decision with caller-reported evidence, without changing it."""


def label(value):
    return isinstance(value, str) and bool(value.strip())


def review(operation, obj):
    decision, outcome = obj.get("decision"), obj.get("outcome")
    if not isinstance(decision, dict) or set(decision) != {"status", "option", "rationale"}:
        raise ValueError("expected decision record")
    status, target = decision["status"], decision["option"]
    if status not in ("selected", "accepted", "committed", "rejected", "deferred"):
        raise ValueError("invalid decision status")
    if not label(decision["rationale"]):
        raise ValueError("missing rationale")
    if (target is not None if status == "deferred" else not label(target)):
        raise ValueError("invalid target")
    if not isinstance(outcome, dict) or not outcome.keys() <= {"option", "goal_met"}:
        raise ValueError("invalid outcome")
    actual, goal = outcome.get("option"), outcome.get("goal_met")
    if actual is not None and not label(actual):
        raise ValueError("invalid observed option")
    if goal is not None and type(goal) is not bool:
        raise ValueError("invalid goal assessment")

    issues = []
    if "option" not in outcome:
        issues.append("option_unknown")
    elif status == "rejected":
        if actual == target:
            issues.append("rejected_option_used")
    elif actual != target:
        issues.append("acted_during_deferral" if status == "deferred" else "option_mismatch")
    if goal is None:
        issues.append("goal_unknown")
    elif not goal:
        issues.append("goal_missed")

    actions = {
        "option_unknown": "record_actual_option",
        "goal_unknown": "collect_goal_evidence",
        "rejected_option_used": "investigate_rejected_choice",
        "acted_during_deferral": "review_deferral",
        "option_mismatch": "reconcile_execution",
        "goal_missed": "revise_plan",
    }
    if operation == "check":
        return {"discrepancies": issues}
    if operation == "reflect":
        advice = {"rationale": decision["rationale"], "observed": outcome}
    elif operation == "revise":
        advice = {"actions": [actions[item] for item in issues]}
    elif operation == "confirm":
        advice = {"confirmed": not issues and status != "deferred"}
    elif operation == "reconsider":
        conflict = any(not item.endswith("_unknown") for item in issues)
        advice = {"next": "reopen" if conflict else "gather_evidence" if issues
                  else "remain_deferred" if status == "deferred" else "retain"}
    else:
        raise ValueError("unsupported operation")
    return {"discrepancies": issues, "recommendations": advice}

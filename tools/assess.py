"""Assess one numeric series per record against inclusive limits."""
from decimal import Decimal, localcontext


def number(value):
    if type(value) not in (int, Decimal):
        raise ValueError("expected number")
    x = Decimal(value)
    if not x.is_finite() or x.adjusted() > 17 or x.as_tuple().exponent < -12:
        raise ValueError("outside supported decimal range")
    return x


def assess(operation, obj):
    series = obj.get("observations")
    limits = obj.get("criteria", {})
    if not isinstance(series, list) or not isinstance(limits, dict):
        raise ValueError("invalid series or criteria")
    if set(limits) - {"min", "max"} or (operation in ("identify", "evaluate") and not limits):
        raise ValueError("invalid bounds")
    low = number(limits["min"]) if "min" in limits else None
    high = number(limits["max"]) if "max" in limits else None
    if low is not None and high is not None and low > high:
        raise ValueError("reversed bounds")

    gaps = [i for i, x in enumerate(series) if x is None]
    values = [(i, number(x)) for i, x in enumerate(series) if x is not None]
    if operation == "observe":
        result = {"total": len(series), "available": len(values)}
    elif operation in ("identify", "evaluate"):
        outside = [i for i, x in values if (low is not None and x < low)
                   or (high is not None and x > high)]
        if operation == "identify":
            result = {"outside": outside}
        else:
            status = "fail" if outside else "unknown" if gaps or not values else "pass"
            result = {"status": status}
    elif operation == "measure":
        sample = [x for _, x in values]
        result = {"min": str(min(sample)) if sample else None,
                  "max": str(max(sample)) if sample else None}
    elif operation == "estimate":
        with localcontext() as ctx:
            ctx.prec = 32 + len(str(len(values)))
            total = sum(x for _, x in values)
            ctx.prec = 28
            result = {"mean": str(total / len(values)) if values else None}
    else:
        raise ValueError("unsupported operation")
    return {"findings": result, "evidence_gaps": gaps}

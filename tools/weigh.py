"""Exact weighted comparisons with deterministic ties."""
from decimal import Decimal, localcontext
from fractions import Fraction


def number(value):
    if type(value) not in (int, Decimal):
        raise ValueError("expected number")
    x = Decimal(value)
    if not x.is_finite() or abs(x.as_tuple().exponent) > 30 or x.adjusted() > 30:
        raise ValueError("unsupported precision")
    return Fraction(x)


def display(value):
    with localcontext() as ctx:
        ctx.prec = 28
        return str(Decimal(value.numerator) / value.denominator)


def mapping(value):
    if not isinstance(value, dict) or not value or not all(k.strip() for k in value):
        raise ValueError("expected named entries")
    return value


def weigh(operation, obj):
    weights = {k: number(v) for k, v in mapping(obj.get("weights")).items()}
    total = sum(weights.values())
    if total <= 0 or min(weights.values()) < 0:
        raise ValueError("invalid weights")
    if operation in ("balance", "prioritise"):
        if "option_scores" in obj:
            raise ValueError("weights only")
        if operation == "prioritise":
            return {"ranking": sorted(weights, key=lambda k: (-weights[k], k))}
        return {"contributions": {k: display(w / total) for k, w in weights.items()}}

    scores = {}
    parts = {}
    for name, row in mapping(obj.get("option_scores")).items():
        if mapping(row).keys() != weights.keys():
            raise ValueError("incomplete or extra criteria")
        terms = {k: number(row[k]) * w / total for k, w in weights.items()}
        scores[name] = sum(terms.values())
        if operation == "value":
            parts[name] = {k: display(v) for k, v in terms.items()}
    if operation == "value":
        return {"contributions": parts}
    if operation == "score":
        return {"contributions": {k: display(v) for k, v in scores.items()}}
    if operation == "rank":
        return {"ranking": sorted(scores, key=lambda k: (-scores[k], k))}
    raise ValueError("unsupported operation")

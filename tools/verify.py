"""Local evidence checks. A matching digest establishes content equality only."""
import re
from hashlib import sha256
from tools.fields import mapping, require, strings, text


def verify(op, obj):
    claim = text(obj.get("claim"))
    evidence = mapping(obj.get("evidence"))
    mentions, exact = [], []
    positions = {"supports": [], "contradicts": [], "unassessed": []}
    references = {}
    pattern = re.compile(r"(?<!\w)" + re.escape(claim) + r"(?!\w)")
    for key in sorted(evidence):
        text(key)
        item = evidence[key]
        stance = "unassessed"
        if isinstance(item, dict):
            mapping(item, ["text", "reference", "claim", "stance"])
            require(item.get("claim") == claim)
            references[key] = text(item.get("reference"))
            stance = text(item.get("stance"))
            require(stance in positions)
            item = item.get("text")
        positions[stance].append(key)
        if pattern.search(text(item)):
            mentions.append(key)
        if item == claim:
            exact.append(key)
    criteria = mapping(obj.get("criteria", {}), ["required", "sha256"])
    required = strings(criteria.get("required", []))
    gaps = sorted(set(required) - evidence.keys())
    cites = mentions
    if op == "inspect":
        verdict = {"sources": len(evidence), "mentions": len(cites)}
    elif op == "validate":
        verdict = "sources_present" if evidence and not gaps else "missing_sources"
    elif op == "prove":
        cites = exact
        positive, negative = positions["supports"], positions["contradicts"]
        if positive and negative:
            state = "conflicting"
        elif gaps:
            state = "unresolved"
        elif positive:
            state = "reported_support"
        elif negative:
            state = "reported_contradiction"
        else:
            state = "insufficient"
        verdict = {"assessment": state, "reported_positions": positions,
                   "references": references, "basis": "caller_annotations"}
    elif op == "cite":
        verdict = "quoted" if cites else "no_match"
    else:
        cites = []
        digest = text(criteria.get("sha256")).lower()
        require(len(digest) == 64 and all(c in "0123456789abcdef" for c in digest))
        verdict = "digest_match" if sha256(claim.encode()).hexdigest() == digest else "digest_mismatch"
    return {"verdict": verdict, "citations": cites, "evidence_gaps": gaps}

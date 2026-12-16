"""Local evidence checks. A matching digest establishes content equality only."""
from hashlib import sha256
from tools.fields import mapping, require, strings, text


def verify(op, obj):
    claim = text(obj.get("claim"))
    evidence = mapping(obj.get("evidence"))
    require(all(text(k) and text(v) for k, v in evidence.items()))
    criteria = mapping(obj.get("criteria", {}), ["required", "sha256"])
    required = strings(criteria.get("required", []))
    gaps = sorted(set(required) - evidence.keys())
    cites = sorted(k for k, v in evidence.items() if claim in v)
    if op == "inspect":
        verdict = {"sources": len(evidence), "mentions": len(cites)}
    elif op == "validate":
        verdict = "complete" if evidence and not gaps else "incomplete"
    elif op == "prove":
        cites = sorted(k for k, v in evidence.items() if claim == v)
        verdict = "exact_statement" if cites and not gaps else "unestablished"
    elif op == "cite":
        verdict = "quoted" if cites else "no_match"
    else:
        digest = text(criteria.get("sha256")).lower()
        require(len(digest) == 64 and all(c in "0123456789abcdef" for c in digest))
        verdict = "digest_match" if sha256(claim.encode()).hexdigest() == digest else "digest_mismatch"
    return {"verdict": verdict, "citations": cites, "evidence_gaps": gaps}

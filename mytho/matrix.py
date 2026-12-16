"""Render the static portfolio matrix from the provisional taxonomy."""
from html import escape
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "mytho/site/index.html"
START, END = "<!-- matrix:start -->", "<!-- matrix:end -->"
CAPTIONS = {
    "choice": "decision and uncertainty",
    "adventure": "interactive worlds",
    "desk": "personal computing",
    "knowledge": "relational understanding",
    "tools": "personal agency",
}


def render(domains):
    if len(domains) != 5 or {d["product"] for d in domains} != set(CAPTIONS):
        raise ValueError("Expected five distinct products with captions")
    rows = []
    for i, (domain, colour) in enumerate(zip(domains, "rogbp"), 1):
        product = domain["product"]
        labels = "".join(f'<span>{escape(c["name"])}</span>' for c in domain["categories"])
        example = ('<p><a href="https://jonesydotexe.github.io/nlhe-poker/">nlhe.poker</a>'
                   ' · specialist hold’em training product</p>') if product == "choice" else ""
        count = sum(c["implementation"] == "prototype" for c in domain["categories"])
        rows.append(
            f'<article class="project project-{colour}"><small>{i:03} · {escape(domain["name"])}</small>'
            f'<h2>{escape(product)}</h2><p class="project-subheader">{CAPTIONS[product]}</p>'
            f'{example}<p class="tools-subheader" aria-label="Applications">{labels}</p>'
            f'<small>{count} CLI prototypes</small></article>'
        )
    return "\n".join([START, *rows, END])


def updated(page, domains):
    if page.count(START) != 1 or page.count(END) != 1 or page.index(START) >= page.index(END):
        raise ValueError("Missing or ambiguous matrix markers")
    return page.split(START)[0] + render(domains) + page.split(END)[1]


if __name__ == "__main__":
    data = json.loads((ROOT / "core/taxonomy.json").read_text(encoding="utf-8"))
    PAGE.write_bytes(updated(PAGE.read_text(encoding="utf-8"), data["domains"]).encode("utf-8"))

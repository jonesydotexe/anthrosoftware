# Shared lexical service · data-free candidate

Import createLexicalService from service.mjs. Pass a trusted ordered array of 512 rows
and a nonempty source label. Each row contains a stable RV identifier, word, cumulative
stage, sector, visual class and Boolean SVG availability. Order fixes rank. Use
the returned forThink, forCELS, forMytho and bindMatrix functions for that registry.
Keep each owner's extension packs separate. Use only bounded JSON input.

The module has no default dataset. A source label supports traceability and does
not establish permission. The CI fixture is artificial. Never ship it as course
material. No application, offline cache or publication route is wired by this patch.

Run `node tests/lexical.mjs` from the checkout root. No vocabulary downloads are needed.

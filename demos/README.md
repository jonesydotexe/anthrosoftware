# Application demonstrations (draft)

The public /demos/ route is a searchable catalog of the 25 CLI prototypes. It makes no Python execution request. All 25 CLI engines remain L3 (executable prototypes); Think additionally has a separate browser prototype. The same interface runs real engines through a **private local runner**. No duplicate computational engines, taxonomy, or fixtures.

From the repository root with Python 3.11+:

```sh
python3 demos/serve.py
```

Open the printed loopback URL (default http://127.0.0.1:8174/demos/). Stop with Ctrl+C. Use `--port 8175` if needed. Windows can use `py -3`. The browser needs no external runtime/service; the public navigation links are optional.

- All 25 apps and 125 operations: pick a registered operation, edit an example JSON object, run the unchanged CLI, inspect results or errors.
- Choice: supplier comparison using the existing five engines and explicit handoffs matching tests/choice.py. Supplied inputs and reported outcomes are not independently verified.
- Search (Ctrl+K), pointer/keyboard navigation, dark mode, reset, copy.
- The public static catalog cannot launch Python. Select **think**, then **Open structured thinking map** to launch its standalone browser prototype in a new tab. This works in both the static catalog and private local runner; the five existing Think CLI operations stay available in the runner. Native Desk remains separate. The Think browser app runs client-side, uses optional origin-scoped local storage, and makes no CLI or AI service request. See [Think documentation](../apps/think/README.md) for export boundaries. The static route requires the Think application to be present in the same checkout/deployment.

**Security boundary:** development-only loopback service; do not expose it over a network or deploy the server to Pages. Fixed operation allowlist, JSON size limit, subprocess timeout, a single in-flight run, Origin/Host/token checks; no arbitrary command surface. It is not a production sandbox or authentication system.

Tests: `python3 demos/test_demo.py`; browser acceptance test in .github/workflows/demo-acceptance.yml. The browser test verifies both the project-prefix public catalog and local execution with edited examples. Existing CI remains unchanged.

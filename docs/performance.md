# CLI performance and portability · 17 December 2026

**Recommendation:** batch records by command. Keep the Python implementations while measuring whether startup matters for actual desktop workloads.

## Baseline

[Raw samples](benchmark-windows.json) from Windows, Python 3.12.1, revision `e9f4dc4243e14109faac608df4b8f6289d236bb1`. Each cell is median elapsed milliseconds for one new process. The 1,000-record column is total time. Input is a repeated example from the portfolio suite.

| Command | 1 record | 1,000 records |
| --- | ---: | ---: |
| assess evaluate | 188.414 | 246.366 |
| explore navigate | 212.866 | 271.091 |
| plan schedule | 176.373 | 251.501 |
| infer derive | 188.020 | 189.371 |
| work calculate | 154.084 | 189.403 |

The empty Python process measured 55.323 ms. The launcher running compare match with empty input measured 210.034 ms. Startup and scheduling noise are large relative to the work in these small fixtures. Avoid interpreting differences between medians as isolated CPU costs. There is no measured Linux latency, memory profile or native comparison here.

Run `python3 scripts/benchmark.py` from a checkout. It discards one warm-up per case and alternates case order over five measured rounds. It includes process creation, imports, registry loading, pipe transfers and shutdown. Children use isolated Python with site initialisation and bytecode writes disabled. Existing bytecode caches may still be read. Output checks run outside the timer. The fixture hash identifies the example set.

## Dependency boundary

Static import inspection covered the launcher and 30 Python files under tools. The 12 external module roots were all in the standard library. The portfolio example generator also exercised all 125 operations with site packages disabled. Runtime requires Python 3.11+, its standard library, the local modules and core/taxonomy.json. This audit excludes the web portfolio, workstation pilot, CI tooling and optional browser tests. It does not assess vulnerabilities or distribution licences.

The baseline launcher imports every application at startup. It loads the taxonomy once per invocation and flushes each output record. Grouping independent records shares startup overhead. Check the process exit status before consuming a batch that must succeed as a whole.

## Migration decision

1. Keep the JSON line interface and exit codes. On Unix run `sh tests/posix.sh` from a checkout. It checks executable permissions, the interpreter lookup, multi-record piping and exit codes 2 and 3. The launcher uses env to find Python. A POSIX shell alone cannot run it.
2. Benchmark a lazy import dispatcher on the actual Linux target. Compare the same fixtures plus large, varied workloads. Keep the explicit operation allowlist. Check all 125 outputs and failures before changing defaults.
3. If processing still dominates after batching, profile the slow workload. Consider a small C implementation of a measured hot path first. Preserve Unicode handling, exact arithmetic where required, duplicate-key rejection, record boundaries and diagnostics. Include the cost of any JSON library in that decision.
4. Require parity on Linux and a BSD target before claiming native portability. A Linux shell smoke test alone cannot establish POSIX conformance.

## Deferred imports · DEV

The launcher now resolves an allowlisted application on its first valid record and reuses that function. The command dispatcher imports its three permitted tools. The [isolation test](../tests/deferred.py) checks both behaviours. The new importlib dependency is part of Python.

Windows Python 3.12.1, same fixtures and flags as above. Each column reports median elapsed milliseconds for five fresh processes after warm-up. The first run grouped launchers. The second placed each old invocation adjacent to its replacement, reversing the order each round. [Second run samples](lazy-windows.json) use the prefix old for the eager launcher. The empty launcher case uses compare match without input.

| Command / records | First eager | First lazy | Paired eager | Paired lazy |
| --- | ---: | ---: | ---: | ---: |
| launcher | 198.585 | 334.467 | 250.242 | 154.487 |
| assess evaluate/1 | 174.581 | 280.81 | 312.546 | 142.097 |
| assess evaluate/1000 | 209.074 | 302.323 | 290.283 | 236.903 |
| explore navigate/1 | 175.366 | 159.863 | 191.655 | 157.892 |
| explore navigate/1000 | 238.795 | 177.402 | 268.162 | 198.288 |
| plan schedule/1 | 171.699 | 102.488 | 198.799 | 128.407 |
| plan schedule/1000 | 368.633 | 191.922 | 307.132 | 208.684 |
| infer derive/1 | 221.022 | 151.768 | 265.219 | 141.755 |
| infer derive/1000 | 351.906 | 169.394 | 375.59 | 253.452 |
| work calculate/1 | 248.785 | 119.728 | 292.933 | 200.748 |
| work calculate/1000 | 208.145 | 153.702 | 632.774 | 239.826 |

The paired run favoured deferred loading in all ten nonempty cases. The first run showed slower assess results and slower empty startup. Individual medians varied substantially between runs. Treat the result as directional evidence on this host. Repeat on the intended Debian target before making performance guarantees.

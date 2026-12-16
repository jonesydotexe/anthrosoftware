# CommonWorks Linux workstation pilot

DEV proposal · 16 December 2026 · Phase 1 · Owner project [anthro.software](../README.md)

Can one Debian host run four concurrent browser tasks within £50 per month? Start with one disposable desktop and measure it before adding workers. No server, MCP connection or paid API access is required for the planning check.

## Operating envelope

Use [OVHcloud UK VPS-3](https://www.ovhcloud.com/en-gb/vps/vps-uk/) as the reference configuration. Confirm term, renewal price, location and VAT at checkout before committing. A different provider can supply the same resources.

| Monthly allocation | GBP |
|---|---:|
| Hosting assumption including VAT | 10.81 |
| Shared API allowance including taxes and conversion costs | 30.00 |
| Unallocated contingency | 9.19 |
| Total | 50.00 |

The API allowance buys no guaranteed runtime. Before each request, reserve a conservative upper cost bound against a shared monthly ledger, including in-flight requests. Pause when pricing is unknown or the remaining allowance is insufficient. Reconcile against billing. The check below only tests the plan.

Use decimal MB. Of 12,000 MB, allow 1,500 for Debian, the controller and SQLite, 2,000 per worker and 2,500 spare. Six shared vCores serve the entire host. Measure available RAM and disk on the actual machine before setting concurrency. Four workers leave no margin above the planned reserve.

## Execution and access

- Run a single local controller with a SQLite queue. Assign one job per worker. Store job ID, state, worker, timestamps, cost estimate and output digest. On restart, pause interrupted jobs for review to avoid repeating external actions.
- Give each rootless Podman worker a private display, Openbox session, browser profile and temporary directory. Mount only its job inputs read-only and its own output directory writable. Keep provider credentials, API keys and the container socket outside workers. Use separate VMs for mutually untrusted clients.
- Bind desktop viewing to loopback and connect through a private tunnel. Taking control pauses automated input until explicit resume. Stop cancels queued actions and releases the worker. Destroy temporary profiles after exporting approved results.
- Begin with synthetic data and local pages. Require human approval for purchases, messages, publishing and MAIN changes. Future MCP tools should expose status, assignment, pause and stop with scoped permissions. No arbitrary shell tool.

## Reproduce the planning check

Run this JavaScript with Node.js. Currency values are pence. The price test protects the agreed contingency.

```js
const assert = require('node:assert/strict')
const limit = 5000, host = 1081, api = 3000
const ram = 12000, overhead = 1500, worker = 2000, reserve = 2500
const fits = (n, price) => n * worker + overhead + reserve <= ram &&
  price + api + 919 <= limit
assert.equal(limit - host - api, 919)
assert.equal(ram - overhead - 4 * worker, reserve)
assert.ok(fits(4, host))
assert.ok(!fits(5, host))
assert.ok(!fits(4, host + 1))
console.log('PASS: four fit, five exceed RAM, price increase triggers review')
```

## Phase 2 acceptance test

Build an idempotent Debian setup script with a dry run. Test twice on a disposable VM. The second run should require no changes. Start one worker, then two, then four. At each level run a 15-minute local browser exercise with a unique marker per worker. Fill and read back a form, export the marker and repeat once per minute. Pause one worker and confirm the others continue.

Record host RAM available, CPU utilisation, disk space, job latency, failures and marker mismatches at each level. Reject a level if available RAM falls below 2,500 MB, a worker is killed, any marker crosses sessions or pause fails to block input. Use the highest passing level for a limited API trial. Measure cost per completed job before projecting monthly throughput.

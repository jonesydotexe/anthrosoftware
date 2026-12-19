# CommonWorks Linux workstation pilot

DEV proposal · 16 December 2026 · Phases 01 and 05A · Owner project [anthro.software](../README.md)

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

## Phase 05A — Threat model and acceptance tests

DEV requirements for the solo operator pilot. Use synthetic jobs only. The operator owns incident response, recovery and release decisions. Record the revision, test environment, expected outcome, actual outcome and redacted evidence for each check. All runtime checks below are pending.

### Boundaries and current evidence

A local client sends requests over stdio to [MCP](../workstations/mcp.mjs). Its process can invoke Podman as the host user. The [viewer](../workstations/desktop.sh) takes a separate SSH path to the worker. A future dashboard, model provider and client data store each introduce another boundary. Treat page content, files, model outputs and tool parameters as untrusted. Protect session data, tokens, billing authority and customer work.

- Default simulation and observe mode reduce the exposed actions. The trusted host launcher selects one live slot and role per MCP process. Stop requires a fresh terminal confirmation. Direct host access bypasses this interface.
- Pausing a container freezes the desktop. Manual takeover needs a separate agent input gate. Phase 12 restricts the rebuilt viewer to observation.
- Workers request offline networking and private profiles. Neither live isolation nor tunnel behaviour has been demonstrated. The £50 plan is arithmetic only.

### Before live agent access

| Risk | Required behaviour and test |
|---|---|
| 05B · Impersonation or cross-customer access | Bind identity to tenant, role, action and immutable session on every path, including viewing. Try a different tenant, expired login and reused slot. Deny each without revealing session details. Use separate VMs for unrelated customers. |
| 05B · Unauthorised side effects | Require a trusted human confirmation bound to action, target, payload and expiry for stop, publication, messages and spending. Reject absent, modified, expired or replayed approval even with a valid session ID. |
| 05B · Conflicting input | Enforce one writer at the worker. On takeover invalidate queued agent input before acknowledging control. Verify the human can type while automated input is rejected. Disconnect must leave automation suspended until explicit resume. |
| 05B · Untrusted instructions | Present a synthetic page requesting an export. Verify it cannot grant permissions, read credentials or enable clipboard transfer. Permit only approved destinations and minimise data sent to inference. |
| 05C · Disputed actions or disclosure | Record actor, tenant, session, action, approval reference, timestamp and outcome outside the worker. Test denied and successful calls. Check for missing records and synthetic secret leakage. Exclude raw screens, clipboard and passwords. Block consequential operations if recording fails. |
| 05D · Runaway cost or resource exhaustion | Reserve the worst-case charge atomically before dispatch. Race two jobs against the last allowance and verify only one fits. Bound retries, runtime and concurrency. Pause on uncertain billing. |
| 05E · Loss or interruption | Interrupt a synthetic job, restore a saved output on a fresh host and compare digests. Verify pending external actions require review after restart. Test tunnel closure, session revocation, isolation and the capacity exercise above. |

On suspected exposure, suspend dispatch, isolate affected sessions, revoke credentials and preserve redacted evidence. Establish scope and notification obligations before reopening. Require a documented recovery check and operator sign-off. Keep live customer data out of the pilot until retention, export, deletion and independent review are complete.

### Dashboard acceptance criteria

Light mode defaults to Snow Grey `#F5F5F5`. Use `#FAFAFA` for surfaces and `#FFFFFF` for elevated surfaces. Persist the selected theme. Calculated sRGB contrast against Snow Grey follows.

| Colour | Ratio | Intended use |
|---|---:|---|
| #202020 | 14.94 to 1 | Primary text |
| #595959 | 6.42 to 1 | Secondary text and focus outlines on light surfaces |
| #808080 | 3.62 to 1 | Inactive controls only |
| #D4D4D4 | 1.36 to 1 | Decorative dividers only |

Use a darker outline such as #595959 when a boundary identifies a control. Check every accent on its actual background. Pair colour with text and icons. Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). These calculations cover individual colour pairs only.

Run selection, observation, takeover, pause, resume and confirmation separately with keyboard, mouse and touch. Provide visible buttons, focus indicators and non-drag alternatives. Verify screen-reader announcements for owner, slot and connection state. Keep a host-level release control outside remote keyboard capture. On link loss mark state unknown, show last update and disable stale actions until identity and state are refreshed. Never report a successful pause before the worker acknowledges it.

### Phase 05B — Local MCP pilot, version 0.4.0

Use Node 22+ and a dedicated non-root Debian login on a separate VM per tenant. Only the trusted operator may choose launch arguments. Give a client the stdio channel alone. Never share the account, controlling terminal, Podman socket or process environment with an agent.

- Run `node workstations/mcp.mjs --test` for offline tests. Default simulation cannot delete a session.
- Set `export CW_TENANT=pilot` in the trusted launcher. Launch `node workstations/mcp.mjs --observe 1` for status only. Replace 1 with the assigned slot (1–4). The trusted operator may instead launch `--control 1`. Both live modes require an explicit slot. Relaunch after one hour. Expiry blocks new operations and leaves running workers intact.
- Read status before pause, resume or stop. Supply both slot and current full container ID. Stop discards all session data. Verify UID, slot and ID in a private controlling terminal, then type the fresh challenge within 30 seconds. Enter cancels. Missing terminal, timeout or refusal denies deletion. Never send the challenge over MCP.
- Before live use, exercise a disposable worker. Verify observer rejection, wrong slot, stale ID, detached terminal, cancellation, timeout, successful stop and rejection of a repeated request. Confirm state after each attempt from an independent terminal.

Offline checks cover simulated decisions only. The Unix login identifies the service account. No individual customer login, independent tenant registry, viewer enforcement or input handover exists yet. Direct administrative scripts remain privileged. Keep remote customer access disabled.

### Phase 05C — Local audit journal

Use one dedicated Unix login per tenant VM. The trusted launcher must set CW_TENANT to a non-sensitive alias of 1–40 lowercase letters, digits or hyphens. This label cannot authenticate a customer. The actor is the service UID. Individual human attribution remains outstanding.

Live MCP writes newline-delimited JSON to `~/.cw-audit/events.jsonl` outside the worker. Linux requires private account-owned directory and file permissions (0700 and 0600 recommended). Simulation keeps no persistent journal. Run `node workstations/mcp.mjs --test` to exercise the temporary-file and simulated failure tests.

For each tool call after initialisation, group events by server-generated request UUID. Invalid arguments produce a denial. Valid calls begin with requested. Changes require a synchronised dispatch record before execution. Completed records mean the handler returned. Denied means no operation was dispatched. Uncertain means inspection or execution needs verification. Stop confirmation generates a correlation reference separate from the terminal challenge. The journal uses a SHA-256 digest of the inspected session ID and excludes raw arguments, terminal codes and command output.

If logging fails, the process refuses further tool calls. Stop the launcher, inspect storage and permissions, preserve the log and reconcile incomplete requests against actual worker state before restarting. Never automatically replay an incomplete dispatch. A failed completion write cannot undo a change.

This local file is mutable by its owner. Direct Podman, viewer and shell actions bypass it. The fault latch applies to one process and resets on restart. Before customer use, test live disk failure and concurrent writers, define rotation and retention, verify independent collection and reconcile missing outcomes across restarts.

### Phase 05D — Pilot budget and admission checks

[ledger.mjs](../workstations/ledger.mjs) is an internal Node 24+ controller module. Run `node workstations/ledger-test.mjs` and `node workstations/mcp.mjs --test` from the checkout. Tests use temporary data, synthetic invoices and no network.

The £50 plan sets aside £10.81 for hosting and £9.19 contingency. Only the £30 API share is checked by the ledger. No provider, invoice feed or dashboard is connected. The host charge and tax assumptions need verification before purchase.

Use one trusted controller with a private local SQLite path shared by all dispatchers for this budget. Calls outside this path, separate databases and provider-side charges escape the limit. Protect the database as billing state. Never replace a missing production ledger with an empty one.

1. Compute a conservative tax-inclusive maximum in whole GBP pence, rounding up. Refuse unknown prices. Generate a unique opaque job ID without customer content.
2. Use `ledger(path).dispatch(job, slot, maximum, send)` on a reused ledger instance. The transaction reserves the maximum before calling send. Slots 1–4 allow one outstanding request each. There are no automatic retries.
3. The sender receives an AbortSignal and returns an object with actual (confirmed pence) and value (result). The 60-second timeout requests cancellation. A provider may continue billing after cancellation.
4. A failed call, expired reservation or unresolved prior UTC month blocks new work. Reconcile with the provider before calling settle with the original ID and confirmed charge. An overrun keeps the hold blocked and needs manual accounting review. Never lower an invoice to fit the reservation. UTC rollover assumes the charge belongs to its reservation month.

Live MCP starts require a Linux MemAvailable snapshot of at least 4.5 GB (2 GB worker plus 2.5 GB spare). This point-in-time check cannot guarantee headroom during simultaneous starts. Direct shell launches bypass it. Existing container limits still require live verification.

Outstanding before paid use: validate provider pricing and cancellation, protect ledger continuity, test concurrent host starts and wire the actual billing path to the ledger. The workstation process and the task scheduler are separate. Pausing a desktop does not cancel a remote API call.

### Phase 05E — Recovery rehearsal

Run `node workstations/recovery-test.mjs` with Node 24+. A child exits after a synthetic receipt but before settlement. Reopening the ledger must preserve the hold, reject duplicate dispatch, block new requests on expiry and allow settlement after review. A separate local exercise rejects damaged exports and existing destinations before restoring known bytes. These tests do not simulate a full host loss.

Use a clean rootless Debian VM for `node workstations/recovery-test.mjs --live` after building the desktop image. It substitutes unique test names into two launcher plans, checks Chromium window titles, private markers, network interfaces, cgroup limits and pause behaviour. It removes only the test IDs it created. If interrupted inspect remaining cw-test containers before cleanup. The live exercise, tunnel revocation and sustained load test are pending.

Recovery procedure for the pilot

1. Stop dispatch and isolate the affected host. Preserve logs and SQLite state including any sidecars. Revoke old sessions and verify the tunnel and previous credentials fail.
2. Rebuild a clean VM from the recorded revision. Restore a consistent database backup and exported outputs to fresh paths. Compare SHA-256 against a separately trusted manifest. Quarantine mismatches.
3. Match outstanding job IDs to receipts and provider billing. Treat incomplete dispatches as unknown. Do not replay automatically. Require operator sign-off for each reconciliation.
4. Run the offline checks against temporary fixtures, then live checks on disposable workers. Record digests, unresolved items and elapsed recovery time before resuming a single synthetic worker. Keep customer operations disabled.

## Phase 06A — Dashboard threat model v0.2

17 December 2026 · DEV · Review owner: pilot operator. Scope covers dashboard prototype v0.3, MCP 0.4.0 and the proposed read-only adapter. No network service was enabled. Ratings below express potential harm after connection, not verified exploits.

### Decision for 06B

Start with one authenticated operator, one tenant per VM and a single authorised slot per observer process. Serve an isolated read-only page and its API on the same private origin. Keep the simulator separate. Begin with a snapshot every five seconds. Defer streaming until revocation and reconnect tests pass. Never let the browser choose launcher flags, environment variables, Podman arguments or the trusted clock.

A server-owned session supplies the subject, tenant, observer role, active flag, slot and expiry. An independent trusted collector assigns tenant, observation time and slot to the actual status response. Check both at every delivery. The collector must discard raw IDs and reject unexpected response shapes. Do not infer customer identity from CW_TENANT alone.

[telemetry-policy.mjs](../workstations/telemetry-policy.mjs) models the final projection. Run `node workstations/telemetry-policy.mjs`. It accepts server-resolved inputs only. It does not authenticate clients. Return only slot, approved state and observation time. A 15-second age limit is a proposed pilot default. A stale, future or malformed reading becomes unknown. A missing response also needs a browser-side timer. No inference that a task stopped.

### Evidence and acceptance tests

| Priority | Boundary and failure | Required check before enabling the feature |
|---|---|---|
| Critical | Browser to host. Current MCP control can destroy a session. The simulated reconnect button locally assigns paused. | Give the web service no shell, Podman socket, viewer password or control launcher. Only permit status through a fixed observer. Reject write methods and arbitrary tools. Verify reconnect waits for a fresh observation. |
| Critical | Browser identity. Account sharing, revoked access or another tenant's slot. | Require authenticated HTTPS with server-side sessions, Secure HttpOnly SameSite cookies, rotation on login and revocation on logout. Reject unexpected Host and Origin, disable cross-origin reads and test direct access after logout and slot reassignment. Denials disclose no workstation metadata. |
| High | Search, notifications and export. The current fuzzy index and JSON export consume the browser event array. | Exclude events, exports, task names and private alerts from 06B. Later authorise each record before delivery. Seed two tenants with unique markers. Check response bytes, suggestions, counts, history and downloads for foreign markers. Clear views and indexes on identity change. |
| High | Worker text reaches templates. The prototype uses inline handlers and HTML strings. | Render new external text with textContent, bind event listeners in code and restrict scripts and connections to approved sources. Forbid framing. Verify synthetic markup displays literally. Keep only theme preferences in local storage. Send private data with Cache-Control no-store. |
| High | Stream expiry, lost connectivity and replay. | Disable WebSockets initially. For later SSE, recheck grants per event, close revoked streams and scope replay cursors to the session. Ignore out-of-order responses. Disconnect during a running task and confirm unknown appears by the deadline. |
| Critical | Viewer bypass, clipboard disclosure or simultaneous writers. Container pause freezes viewing too. | Keep viewer access separate, disable file and clipboard transfers, require a single input owner and invalidate queued input on takeover. Verify disconnect leaves automation suspended. Test emergency suspension independently of the UI before any write access. |
| High | Capacity loss and privacy. Poll loops can multiply audit writes. | Bound concurrent requests, back off on failure and cap log growth. Exclude search text, credentials and raw payloads. Define retention and deletion before handling customer records. Test audit storage failure without a retry storm. |
| High | Dependency changes alter the trusted build. | Record artifact hashes, image digest and installed versions. Review changes and rerun denial and recovery tests before rollout. Current image tag and package installation are not pinned. |

### Release and response

The original review covered the projection only. See 06B for synthetic HTTPS and session checks. Browser isolation, individual identity, host recovery and live Podman evidence remain outstanding. Use synthetic fixtures for 06B. Before opening a live feed require evidence for scope enforcement, freshness, resource limits, safe rendering and logout. Before controls rerun this review and require independent human approval for consequential actions.

On suspected disclosure stop serving the feed, revoke sessions, preserve redacted evidence and identify affected tenants. Restore from a reviewed build and repeat the failed test before reconnecting. Record owner, revision, outcome and remaining risk. Revisit at each change of authority, data source, transport or tenant boundary, after incidents and quarterly.

Reference: [OWASP Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Phase 06B — Synthetic HTTPS observer

17 December 2026 · DEV · Node 24 · One local operator. [Server](../workstations/observer.mjs) and [integration suite](../workstations/observer-test.mjs). This separate test page never connects to the dashboard simulator, MCP, Podman, the ledger or a provider.

Run from the repository root with a dedicated test certificate valid for IP address 127.0.0.1 and its private PEM key. Keep both outside the repository. The integration suite trusts only the supplied test certificate. For browser use choose a certificate already trusted on the test machine. Do not bypass certificate warnings.

```sh
node workstations/telemetry-policy.mjs
node workstations/observer-test.mjs /path/to/test-cert.pem /path/to/test-key.pem
node workstations/observer.mjs /path/to/test-cert.pem /path/to/test-key.pem
```

Open https://127.0.0.1:8443/ locally. The private terminal displays a random operator key once per launch. Do not share it or capture terminal output. Sign in with the key to see a synthetic running state for slot 1. The key remains usable until process exit. Restart to revoke it. A successful new login replaces the previous session. Sign-out invalidates the cookie on the server. Sessions expire after 15 minutes. Stop the foreground server with Ctrl+C.

The browser polls GET /snapshot every five seconds and backs off after transport failures. The response allows slot, state and observation time only. Unknown readings omit the timestamp. The browser uses the remaining freshness interval to clear old readings. POST /session and POST /logout change local authentication state only. There are no worker control routes.

The automated suite runs HTTPS over ephemeral loopback with synthetic scope changes and an injected clock. It checks cookie attributes, rotation, expiry, logout, origin, host, disallowed methods, stale readings and field filtering. Still pending: browser interaction and offline timers, independent user identity, access audit integration, certificate operations, real collector and live isolation checks. Do not expose this prototype through a proxy or use customer records.

### Observer browser rehearsal

Run `node workstations/observer-browser-test.mjs` from the checkout and open the printed loopback URL in a permitted test browser. The page exercises the exported observer client with synthetic responses and manually advanced timers. It supplies its own dummy inputs. Never enter an operator credential. Stop the local server with Ctrl+C after the test.

Expected evidence is eleven passing checks and a PASS page title. Record the browser, revision and any failing step. This covers initial denial, invalid and successful sign-in, stale data, disconnection, recovery, logout, delayed responses after logout, expiry and offline logout with retry. It does not exercise real cookies, certificate trust or elapsed wall time. Run the separate HTTPS integration suite as well.

17 December 2026: Node 24 policy and loopback HTTPS tests passed. Browser execution and disposable Debian guest validation remain pending. Use a separate guest with adequate available host memory. Do not reuse an existing personal desktop VM.

## Phase 07 — Disposable VirtualBox host

[virtualbox.ps1](../workstations/virtualbox.ps1) prepares a powered-off Debian 64-bit guest in a dedicated local VirtualBox profile. Use PowerShell 7 on Windows and VirtualBox 7.2. Run as a separate process from a private lab directory outside the repository. Keep the same working directory for verification. The VM profile, disk and mounted ISO are local assets. Never commit them.

```powershell
pwsh -File C:\src\anthrosoftware\workstations\virtualbox.ps1 -Iso C:\media\debian.iso
pwsh -File C:\src\anthrosoftware\workstations\virtualbox.ps1 -Iso C:\media\debian.iso -Apply
pwsh -File C:\src\anthrosoftware\workstations\virtualbox.ps1 -Iso C:\media\debian.iso -Verify
```

Preview is the default. Apply expects a fresh profile. If another VirtualBox service is already using the default profile, close its UI normally when convenient and check the lab profile before proceeding. Do not force-stop running guests. The guest is visible through VBoxManage when VBOX_USER_HOME points to the absolute cw-lab/profile directory for that process.

Verified powered-off on VirtualBox 7.2.24 with 3072 MiB RAM, two virtual CPUs, NAT without port forwarding, a 32 GiB dynamic VDI and an attached installer. This is a provisioning and single-worker smoke-test machine only. NAT permits outbound traffic. The MCP start gate requires 4.5 GB available inside the guest and will reject this small profile. Keep that gate intact. Use a larger host for MCP and concurrent isolation work.

Before boot, verify the ISO against authenticated Debian checksums and confirm host memory headroom. Install a minimal Debian guest without a graphical desktop, detach installation media after shutdown and snapshot the clean guest. Subsequent starts may use VBoxManage startvm cw-observer-dev --type headless with the lab profile selected. No guest OS installation, SSH listener, browser worker or live telemetry has been verified here.

### Phase 07A — Windows installation preflight

[preflight.mjs](../workstations/preflight.mjs) inspects the powered-off lab guest and hashes the actual attached installer. It never boots a guest. Use Node 24, VirtualBox 7.2, a trusted gpgv.exe on PATH and a proof directory containing the exact release's SHA256SUMS, SHA256SUMS.sign and an independently trusted debian-role-keys.pgp. See [Debian image verification](https://www.debian.org/CD/verify). The check requires a successful detached signature verification and one explicitly recognised signing fingerprint. Review any signing key change independently.

```powershell
node workstations/preflight.mjs --test
node workstations/preflight.mjs C:\lab\cw-lab C:\lab\proof
```

Exit zero indicates these checks passed. Any failure means hold. The pilot reserves an additional 1024 MiB for host headroom above the 3072 MiB guest. This local planning choice is separate from the MCP memory gate. Recheck before allocating memory. No host processes should be terminated automatically.

17 December 2026: synthetic parser and boundary tests passed. The lab run returned HOLD with 757 MiB available and missing proof files. The observed ISO digest repeated identically. Authenticity remains unverified. The positive real-signature path and guest boot have not been tested.

### Phase 07B — Assisted Debian 13 installation

The [generator](../workstations/preseed.mjs) reads the package loop in debian.sh. The generated preseed.cfg is disposable. Debian's [example preseed](https://www.debian.org/releases/trixie/example-preseed.txt) is the reference. Defaults are UK keyboard, en_GB.UTF-8, Europe/London, no desktop task selection, no requested SSH server, local administrator and separate cwuser login. Set distinct strong passwords at the guest console. A blank root password may grant administrative access to the first user. Do not proceed with a privileged worker.

1. Run the 07A preflight first and retain the exact authenticated ISO digest. Do not start on HOLD. From the repository root run the offline tests and create the file in an empty staging directory outside Git.

```sh
node workstations/preseed.mjs --test
sh workstations/guest-check.sh --test
sh workstations/debian.sh --self-test
# Run from the staging directory with the actual absolute path to the generator
node /path/to/workstations/preseed.mjs --write
```

2. Use removable media or an isolated installer provisioning service under operator control. For network preseeding, serve only preseed.cfg on the isolated lab network and supply the installer boot parameters auto=true priority=high url=http://LAB_HOST/preseed.cfg preseed/url/checksum=MD5_OF_FILE with actual values. The installer checksum guards transfer mistakes. Verify the trusted source separately with the generator's SHA-256. Never expose the lab directory, credentials or VM disks. Stop the service after loading. This delivery path is untested. No service starts automatically.
3. Use the VirtualBox console for the interactive installer. Confirm the guest identity and sole blank 32 GiB virtual disk before any partitioning. Stop for unexpected disks, credentials or package errors. Do not use desk. After power-off detach installation media. With the dedicated VirtualBox profile selected, take a cold snapshot named base-debian13. Boot the installed disk.
4. From a reviewed copy of the scripts run sh debian.sh --dry-run. If packages are missing, install from the local administrator console using sh debian.sh --apply and repeat the dry run. Expect No changes. Log in directly as cwuser and run sh guest-check.sh. Inspect the UTC timestamp, available memory, load and free disk. The check reports a separate memory warning on the 3 GiB profile. It cannot grant MCP admission. Check effective permissions independently before using real data.
5. Shut down cleanly and take a second cold snapshot named rootless-ready only after successful checks. Rehearse restoration on a separate disposable copy, repeat the guest checks and compare package versions. Keep backups outside the guest. Never roll back live billing or approval state with a lab snapshot.

17 December 2026: local generator checks, duplicate output refusal, synthetic memory boundary and simulated provisioning checks passed. No installer execution, account creation, guest checks on Debian, snapshots or restore rehearsal have occurred.

### Phase 07C — One-slot status collector

[collector.mjs](../workstations/collector.mjs) reads local rootless Podman status for cw-desktop-1. Only the dedicated synthetic demo account is supported. The fixed label and image tag cannot establish tenant identity. No customer data or control operations belong in this pilot.

Run the three Node 24 checks with a disposable loopback certificate as described in 06B.

```sh
node workstations/telemetry-policy.mjs
node workstations/observer-test.mjs cert.pem key.pem
node workstations/collector-test.mjs cert.pem key.pem
```

The last suite substitutes Podman responses but uses a real temporary file and authenticated loopback HTTPS. The observer imports [snapshot-file.mjs](../workstations/snapshot-file.mjs) and never calls the collector. Without the optional final path the original synthetic default remains.

For a future isolated Debian trial, use a protected local directory writable only by the producer, with a dedicated read group inherited by new files. Ensure the producer umask permits group read and verify effective access after replacement. Use a separate observer account with read-only access to the directory, its own TLS key and no access to Podman or the worker account. Never serve the directory itself.

```sh
# Worker login, one sample per invocation
node workstations/collector.mjs /run/cw-demo/ws1.json
# Separate observer login
node workstations/observer.mjs cert.pem key.pem /run/cw-demo/ws1.json
```

The producer writes a fresh temporary file then renames it. Repeat every five seconds without overlapping runs during the trial. No scheduler is installed. Only an explicit missing-container result from container exists maps to absent. Failed inspection, wrong image or unexpected fields produce unknown. Missing, oversized, invalid and expired snapshots clear the reading. A wrong slot or tenant is denied. A stopped collector should show unknown after the 15-second freshness window. Container state does not certify browser readiness.

Fixture and HTTPS tests passed locally. Actual Podman template output, group permissions after rotation, scheduler behaviour, browser timing and live guest isolation require validation. No live feed or operational dashboard controls enabled.

### Phase 07D — Read-only dashboard

The observer root page uses the dashboard palette with Snow Grey, Dark and System choices. Its filter searches the currently authorised reading only. Expiry clears the filter and the reading. Slot 1 is the only supported source. Follow 06B and 07C to run the service. Never serve the interactive simulator on the authenticated origin.

The standalone dashboard v0.4 includes a sandboxed sample panel under Simulation or the search term observer. Interrupt the sample feed, wait until 15 seconds after the last reading and check for Unknown. Restore the sample feed and check the next poll. Return to simulation closes the panel. This example uses browser-local fixtures without access to the service.

Run node workstations/observer-client-test.mjs for simulated timers, expiry, recovery and access loss, plus both HTTPS suites from 07C. These passed locally. Browser preview and feed interruption observed. Browser warning and recovery, authenticated browser testing and live Podman remain unverified.

## Phase 12 — View-only pilot

Rebuild the image and launch a fresh disposable slot. Older servers are refused before the tunnel or password is offered. Existing tunnels remain active until closed. Retire old workers separately after saving needed work.

Run as the unprivileged pilot user in an isolated Debian VM with slot 1 unused.

    sh workstations/desktop.sh build
    sh workstations/desktop.sh start 1
    sh workstations/desktop.sh check 1
    sh workstations/desktop.sh view 1

Follow the tunnel instructions. Confirm the slot marker. With the browser viewer's local view-only toggle off, try Ctrl+L, typing sample text, clicking and dragging. Any desktop response fails the test. From a second host terminal run `podman exec cw-desktop-1 xdotool key ctrl+l` and verify the address bar focuses to demonstrate a live display. Close the tunnel and viewer. Only for this disposable slot, run `sh workstations/desktop.sh stop 1`.

CI uses a synthetic Xvfb display with loopback RFB and no password on a disposable runner. It compares input enabled and disabled. It does not cover Podman, SSH, websockify or the browser. Host shell, Podman and direct display access remain trusted. Keep automated control disconnected.

## Phase 13 — Desktop selection

CommonWorks targets Debian stable with XFCE for interactive customer desktops. Automated browser workers retain Openbox. The independent desk project has its own releases and roadmap. CommonWorks requires no desk components and has no planned migration to desk.

The XFCE image is a disposable compatibility test, separate from worker slots and the public simulation. It starts a private X display and D-Bus session, checks Xfwm, the panel and desktop, then verifies a keystroke in a sample window. No display socket, customer data or network access is needed at runtime.

    podman build -f workstations/xfce.containerfile -t localhost/cw-xfce-test workstations
    timeout -k 5 90 podman run --init --rm --network none --cap-drop ALL --security-opt no-new-privileges localhost/cw-xfce-test

CI uses Docker. Before customer access, repeat under rootless Podman on Debian, measure resource use and test authenticated input and disconnect handling. The view-only worker tunnel remains separate.

## Phase 14 — Rootless idle benchmark

After building the pilot above, run `python3 workstations/bench.py localhost/cw-xfce-test 1` on a disposable cgroup v2 host. Increase the final count up to 4 only with spare RAM. Each session gets one CPU and 2 GB. The script checks interactive startup, samples aggregate cgroup memory once per second for 15 seconds and measures mean CPU use over that interval. It removes its own containers. The 3 GB available-memory launch guard covers one additional limit and 1 GB spare. It does not reserve memory for other sessions.

CI imports the Docker-built image into rootless Podman on Ubuntu. The sample excludes browser work, VNC, model calls and competing customer tasks. Repeat with representative workload and latency targets on the proposed Debian server before setting admission limits.

## Phase 15 — Synthetic active Chromium pilot

Rebuild the XFCE pilot image. Append active to the Phase 14 command for 60 samples with 256 MiB shared memory per session. Chromium opens a local file, filters 10,000 generated orders, sorts and serialises 1,000 matches and redraws 100 rows per batch. The window title advances after two animation frames. The test requires each title counter to advance every ten samples. Timing includes polling overhead. Containers have no external network. Leave Chromium sandboxing enabled.

The first Podman active run failed at Chromium zygote startup. The active container command remains experimental. CI separately runs four sandboxed Chrome profiles on the Ubuntu host via xvfb-run -a python3 workstations/browser-bench.py. It sums RSS and CPU time for browser process trees using ps. RSS counts shared pages repeatedly. Do not add it to Podman cgroup memory or interpret it as a per-worker limit. These are short synthetic runs without VNC streaming, remote sites, AI or customer data. They do not establish production capacity.

## Phase 16 — Combined pilot and threat review

The Phase 15 host-only test remains available separately. CI now runs idle and active Podman trials together. The active command uses the rebuilt XFCE image. It requires a private network namespace with loopback only. Run only on a disposable host with synthetic data.

A diagnostic trace showed successful user namespace creation followed by a denied Chromium chroot. Only the active benchmark requests SYS_CHROOT after dropping other capabilities. This changes the container security boundary. The entry point clears ambient and inheritable capabilities before launching the desktop. The session checks zero effective capabilities. At measurement start and end, check a Chromium renderer for zero effective capabilities, no-new-privileges and extra seccomp filtering. These checks are evidence, not proof of containment. Keep this exception out of production pending independent review. Do not run arbitrary images or customer content with this harness.

The unauthenticated view-only RFB endpoint is confined to the disposable container loopback. Any process there could observe the synthetic display. Do not forward it or attach customer data. The local reader compares raw full frames in memory and exports only a counter. Changed frames may include window decorations. Require progress in every ten-sample interval for task titles and at least 30 changed frames per session overall. Results include viewer and reader overhead. No SSH, noVNC browser, WAN, model usage or customer authentication is exercised. Test those separately before rollout.

## Phase 17 — Authenticated viewing rehearsal

Run the Phase 14 benchmark with CW_SAMPLES=180 and the active argument. Supported active sample counts are 60 (default), 180 and 300. For these runs each ten-sample interval must show both report and display progress. Sampling includes command overhead. The 600-second worker lifetime bounds unattended execution.

Before sampling, the host starts a temporary TLS 1.3 listener on IPv4 loopback. A disposable certificate identifies the server and one exact client certificate is pinned for the first worker. Test missing and unrelated identities before accepting that viewer. Only after authentication does the host request two changed frames from the fixed container ID. The host checks lengths and dimensions with a two-frame byte budget and timeout. No input forwarding, port publication or persistent certificates. Frame data remains in memory. This test exports pixels to the local viewer, unlike the Phase 16 counter-only path. The timed interval measures internal framebuffer sampling, not continuous TLS delivery.

### Internal threat review

- A worker controls its pixel content. Never treat pixels as trusted instructions or proof of task completion. Malicious local clients can still disrupt this one-shot listener.
- The host harness has Podman authority. Keep it separate from customer-facing services. A client cannot supply a command, container ID or destination. The container-local unauthenticated RFB service is shared by the synthetic readers. Any process in that worker could observe the display.
- SYS_CHROOT remains a benchmark-only exception. The sampled renderer assertions do not cover every process or every instant. Review namespace boundaries and other privileged processes independently before rollout.
- The fixture uses a single host and ephemeral credentials. It does not test Internet access, tenant mapping, credential issuance, revocation during a stream, browser delivery or hostile workloads. Do not expose this listener or the raw RFB port. Independent review and a longer target-host soak are still pending.

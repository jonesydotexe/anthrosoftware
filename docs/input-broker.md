# Phase 09 — Desktop input threat model

DEV review scope covers the in-process gate and broker only. No listener, live sink or dashboard write route is installed.

## Authority

A trusted host must bind one inputBroker to one immutable worker generation. Authenticate and authorise the operator outside this module before connect. Only the operator holds the session controls. Give automation only its current send function. Never deserialise a caller-supplied role or worker ID into authority. Treat browser content and model output as untrusted. The observer remains read-only.

## Threats and residual risk

- Competing operators and delayed resume. Reject a second connection. Takeover supersedes a pending resume. A later explicit resume from the current operator is allowed. A future transport must reject stale control requests itself.
- Replay and flooding. Each grant starts at sequence 1. Reject gaps, duplicates and more than 32 outstanding actions. Apply transport size and rate limits separately. A false result does not guarantee zero side effects. Never retry a disputed click automatically.
- Input injection. Accept only Tab, Escape, Enter and primary click within the fixed 1280 by 720 display. Even Enter can confirm a purchase. Require separate approval for external side effects.
- Lost connection. The transport must call disconnect on loss or lease expiry. Reconnecting grants no writer. Retire before replacing a worker. Await drain before reuse. A hung sink blocks handoff. Quarantine that worker and verify termination before replacement.
- Bypass. desktop.sh starts interactive x11vnc. SSH, direct X11 clients and host Podman access bypass the gate. MCP pause freezes the container. Keep this pilot isolated from customer work. Before live use require server-side view-only VNC, restrict display and host access, and demonstrate that direct viewer input cannot reach the desktop.
- Cancellation. The sink must settle only after input stops and held keys/buttons are released. Abort cannot undo delivered events. Record role, generation, sequence and outcome without recording typed content or session secrets.

## Review checks

Run from the repository root with Node 24.

    node workstations/input-gate-test.mjs
    node workstations/input-broker-test.mjs

Both passed with simulated sinks on Windows. Live acceptance still requires a disposable Linux worker, a real operator transport, disconnect during held input, worker replacement, an attempted second viewer and confirmation that observer access cannot issue writes. Repeat the threat review before exposing a network endpoint or using customer credentials.

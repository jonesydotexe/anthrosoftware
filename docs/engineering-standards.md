# Engineering standards

These standards apply to every application in the anthrosoftware 5×5 matrix and to shared components used by those applications.

They are architectural requirements, not a later portability exercise.

## 1. POSIX and Unix compatibility

- Prefer POSIX interfaces and utilities for operating-system interaction.
- Target POSIX.1-2024 where the target systems and toolchains support it; document any compatibility constraint or deliberate extension.
- Keep operating-system-specific code behind small, explicit interfaces.
- Do not assume Linux-only facilities, GNU-only command options, or systemd are available.
- Check portability on Linux and at least one BSD target when practical.

POSIX compliance applies to the relevant system-facing layer. A browser interface may use web-platform APIs, but it must not make the browser the only possible implementation of an application's core behaviour.

## 2. Unix design

- Keep programs small, focused, and independently useful.
- Prefer composition over monolithic applications.
- Use standard input, standard output, standard error, exit status, pipes, and ordinary files for process interfaces where appropriate.
- Prefer documented, line-oriented text formats for configuration, interchange, logs, and inspectable state.
- Make failure explicit: meaningful exit statuses, useful diagnostics on standard error, and no silent data loss.

## 3. Suckless principles

Use suckless as an engineering discipline, not as a branding exercise:

- Minimise dependencies and runtime services.
- Keep source code small enough to understand and audit.
- Prefer simple configuration and predictable behaviour.
- Avoid frameworks or abstractions that do not solve a demonstrated problem.
- Keep resource use and startup cost proportionate to the task.

A dependency is acceptable when it materially improves correctness, security, portability, or maintainability. Record why it is needed.

## 4. Implementation choices

- Use C for low-level utilities and portable system components when it is the clearest fit.
- Use POSIX shell for straightforward orchestration.
- Other languages are permitted when they serve the application well; they must not quietly introduce avoidable platform lock-in.
- Keep web and graphical interfaces as optional presentation layers where feasible.
- Keep shared semantic engines and data formats usable independently of a particular interface.

## 5. Security and data

- Apply least privilege and request only the permissions an operation needs.
- Do not execute user-provided text as shell or program code.
- Validate inputs at trust boundaries and make command execution explicit and reviewable.
- Prefer local, user-owned, inspectable data.
- Do not require network access for core functions unless network access is intrinsic to the application.
- Document sensitive operations, data flows, and external dependencies.

## 6. Portability and quality gates

Every application should document:

1. Supported operating systems and minimum requirements.
2. Required compiler, interpreter, and build tools.
3. POSIX interfaces used and known deviations.
4. Runtime dependencies and the reason for each.
5. Build, test, install, and uninstall procedures.

Tests should include, as applicable:

- A clean build with warnings enabled.
- Functional tests that do not depend on network access.
- Tests for malformed input, failure paths, and safe handling of user data.
- Shell checks using a POSIX shell rather than relying on Bash-only syntax.
- Portability checks for non-standard APIs and command options.
- Linux and BSD execution or build checks where feasible.

A passing browser test does not establish POSIX compliance. A passing Linux build does not establish BSD portability.

## 7. Exceptions

Exceptions must be explicit, scoped to the affected application or component, and recorded with:

- the requirement that cannot be met;
- the technical reason;
- the affected platforms;
- the alternative chosen; and
- whether the exception is temporary or permanent.

Do not weaken the standard globally to accommodate one application's constraint.

## 8. Release principle

An application is not considered complete merely because its interface renders. Its core behaviour, data handling, tests, dependencies, and portability claims must be documented and independently verifiable.

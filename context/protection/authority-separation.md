# Development authority separation

Status: DEV proposal; blocked on independent authentication. Reviewed 2026-12-19.
No account, credential, permission, app installation or repository setting was changed in this stage.

## Verified boundary

- MAIN and DEV remain protected; the four integrity rulesets are active.
- The connected development actor resolves to the repository owner and has administrative permissions. A separate operational identity has not been established.
- The existing owner-promotion and owner-star-creation templates must remain disabled until a non-owner identity and recoverable owner bypass are verified.
- A draft PR is not a substitute for an enforceable identity boundary. Do not merge PRs to MAIN without the owner's explicit approval.

## Minimum design

| Capability | Owner | Development actor |
| --- | --- | --- |
| Read designated repositories | yes | yes |
| Write experimental refs | yes | yes |
| Propose pull requests | yes | yes |
| Update MAIN/STAR | owner via PR and applicable validation | denied |
| Create STAR refs | owner | denied |
| Modify rulesets or repository settings | owner | denied |
| Manage credentials and installations | owner | denied |

GitHub collaborator access is repository-level, not branch-scoped. Denials must be enforced by active server-side rules. The owner bypass must be limited to the separate promotion/creation gate, never the history/CI rules. Never rely on an agent's own prompt to enforce this security boundary.

## Authentication routes

1. **Recommended for the existing managed connector: machine user.** The owner manually creates one dedicated automation account (suggested name `anthrosoftware-dev`, subject to availability). Invite it to a disposable repository first, connect the GitHub integration while authenticated as that account, inspect the actual connected identity and confirm no admin rights. Validate support for repository access and PR creation before switching the production connection. The account must have access only to explicitly approved repositories. Do not disconnect the owner or change permissions until the replacement path works and the owner approves cutover.
2. **Alternative for a controlled local/hosted runner: private GitHub App.** Register a private app, no webhook unless needed, no organization/account permissions, repository metadata/read, contents/read-write and pull requests/read-write; Actions/read and checks/read only if inspection requires them. No administration, secrets, deployments, workflows, statuses/write, checks/write, or protected-branch bypass. Grant access only to the test repository initially. Authenticate with short-lived installation tokens issued outside the agent-facing context. Never persist private keys or tokens in Git, logs, prompts, or this file. Workflow edits with this identity are intentionally excluded unless separately approved.
3. Creating a private GitHub App does not establish compatibility with the managed ChatGPT connector. Its documented connection flow installs/authorizes the ChatGPT app; no supported custom installation-token binding was identified. A separate CLI/runner or custom authenticated integration is a distinct deployment decision, not a completed feature.

## Acceptance / cutover

With test-only refs and credentials:

- Owner verifies independent administrative access and recovery, then confirms which owner actor can be selected.
- Agent actor differs from owner; repository metadata reports no administrative permission. Establish the exact authenticated identity by an attributed test PR and API read; do not rely on commit author text.
- Agent can read, create a DEV/FORK test ref, commit and open a PR.
- Agent cannot modify rulesets, directly update test MAIN/STAR, merge to test MAIN/STAR, create test STAR, rewrite protected history or delete a protected ref.
- Owner can approve/merge a disposable PR after required checks and create test STAR; force-push/deletion/CI gates remain non-bypassable.
- Confirm required checks match the intended GitHub Actions source and validate the current base. A non-owner actor with workflow-write permissions could modify the code that CI runs; owner review remains essential.
- Only after all observations pass, activate the owner-only gates in AnthroSoftware. Reverify live settings and retain rollback procedure (owner disables only the new gate if access is unintentionally blocked; do not disable integrity/CI protections).
- Owner disconnects/revokes privileged AI access after the replacement path is proven and explicitly approved. Owner browser sessions and owner credential material must not remain accessible to routine AI development.
- Leave private CommonWorks unchanged until eligible repository protections can be applied. Do not purchase a subscription or make it public.

No destructive negative tests against actual MAIN, DEV or STAR. Use a disposable repository with equivalent rules; negative results must be recorded with the actor, expected denial, actual response and target ref. No migration is considered successful merely because registration or authentication completed.

## References

- https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- https://help.openai.com/en/articles/11145903-connecting-github-to-chatgpt
- https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt

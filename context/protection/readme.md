# Repository protection activation checklist

**DEV templates, not a live settings snapshot.** See the [activation evidence](evidence/activation-2026-12-18.json) for the original active rulesets and [required-check verification](evidence/required-checks-2026-12-18.json) for the subsequent strict MAIN CI gate and remaining gates. The [authority separation plan](authority-separation.md) records the blocked independent-identity migration. These JSON files use GitHub's branch-ruleset
shape. Import is supported on eligible plans; the files default to disabled so
an import cannot accidentally lock contributors out. Their acceptance by the
live import UI has not yet been tested.

## Order

1. Confirm sole owner login and independent access to repository Settings.
   GitHub owner account ID 255946328 was returned for jonesydotexe. Never grant
   a GitHub App or all repository admins the owner-specific bypass merely for
   convenience. If the User actor cannot be selected, pause the owner gates.
2. Import main-integrity, dev-history, fork-history and star-integrity separately.
   Review targeted refs and rule previews. Activate only after confirming each.
   The main and star integrity rules have no bypass list and require PRs;
   no required approval count or last-push review is imposed on a solo maintainer.
   Force-push and deletion protection are not bypassable by those actor lists.
3. Only after verifying the agent cannot act as the owner, import owner-promotion
   and owner-star-creation. The first restricts updates to the owner through PRs;
   the second restricts creation of STAR refs to the owner. Keeping these
   separate from integrity rules avoids using the owner bypass to bypass history
   protection. Never activate a ruleset if the intended owner bypass cannot
   be independently confirmed. An admin can still edit settings; branch rules
   alone are not a security boundary against admin credentials.
4. After Actions has successfully reported the `context-integrity` and existing
   `validate` jobs for an exact relevant revision and the checks are available
   for PRs to main, add them as required status checks. Do not require unavailable
   jobs or require independent PR approval without a real reviewer.
5. Verify in Settings and by read-only GitHub API inspection. For enforcement,
   use a disposable test repository or branch with identical rules and a
   non-bypass identity: attempt a direct update, force-push and deletion; verify
   rejection; then verify an authorised PR path. Do not test destructive operations
   against the actual MAIN or STAR branches. Record results and rollback settings
   changes using the repository owner account if needed.

## Scope

MAIN: PR-only, no deletion or non-fast-forward updates, owner-controlled promotion.
DEV: direct work allowed; no deletion or non-fast-forward updates.
FORK: isolated experiments; no non-fast-forward updates; deletion remains allowed.
STAR: protected references; owner-controlled creation and PR updates.
The slash patterns include one-level and nested names. No artificial branches
are created. A STAR entry in a registry does not require a Git branch.

Private repositories may require GitHub Pro or another eligible plan. No
visibility change, subscription purchase, credential change or merge is
authorised by these files.

Official references:
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository
- https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- https://docs.github.com/en/rest/repos/rules

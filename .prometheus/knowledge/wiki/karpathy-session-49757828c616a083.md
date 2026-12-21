---
type: SessionRecord
id: karpathy-session-49757828c616a083
title: Karpathy session 49757828c616
tags:
- karpathy
- session-learning
sources:
- resource: session:1ef6ee7f-b925-4453-a4ab-02942687dad7
generated:
  by: pk/1.11.0
  at: 2026-12-20T16:16:21.562413+00:00
created_at: 2026-12-20T16:16:21.562413+00:00
updated_at: 2026-12-20T16:16:21.562413+00:00
revision: 0
---

## Delta

All 16 scenarios in the adopted contract now have a PASS verdict with evidence, and the rebuilt app is installed. The phase cannot be recorded and closed until you sign the amendment, because the runtime rejects the currently bound contract as incomplete.

## What changed

- **UX-1: PASS.** Focus now moves to the new panel's heading after "Edit settings", "Back to deploy" and Save. The independent review returned PASS with no blocking findings.
  - Three new tests failed before the fix; all 27 in the dialog test file pass after it, plus 287 in the neighbouring share tests.
  - `pnpm typecheck` and `pnpm guard` both exit 0.
  - Four non-blocking findings are recorded in `39-ux1-final-review.md` and not addressed.
- **Rebuild installed.** The build exited 0, passed the codesign check, and contains all three repairs. It is in `/Applications/KnowDesign.app` and running with a visible window.
  - The previous app is backed up at `~/Applications/KnowDesign pre-build19 backup.app`.
  - The IPFS config is unchanged and still configured.
- **TPL-1R: PASS.** In the desktop app the generated prototype's preview shows the three books with covers. Add, the empty-title error, edit and delete all work, with no page errors.
- **Installed dialog checked.** In the new build, focus lands on the settings heading, then the deploy heading, then back on Share after Cancel. Nothing was published.

## Things you should know

- **How the TPL-1R add/edit/delete check was run.** The preview frame cannot be scripted from outside, so I ran those steps in a second frame with the same sandbox and the same page the app builds for the preview. The visible preview itself was only checked for the list. The log `41-tpl1r-desktop-build19.log` states this limit.
- **A value I chose in the amendment.** Adoption requires `budgets.firstRunFailures`, which the contract never had. I set it to 3, because GW-1, TPL-1R and UX-1 failed their first run. Your signature approves that number, so say if you want a different one.
- **A process I left running.** The Codex app had started a KnowDesign helper from the old bundle. I did not stop it; restart Codex if its KnowDesign tools misbehave.
- **The amendment's two added scenarios have no recorded verdict yet.** `OG-1` and `IPNS-1` rely on the 2026-12-18 evidence and today's IPNS deploy; I assign their verdicts when I record the rest.

## What is left

Nothing is committed yet. Once the signature exists I will:
1. Adopt the amended contract.
2. Record the verdicts in the runtime and write `boundary-results.json`.
3. Make the local commit, with no push.
4. Run `/kbd-reflect` and give you the closing status.

The amendment now has `repairAttempts` at 4, lints clean with 18 scenarios, and has digest `ba9a60f7…`. To sign it, run this from the repository root:

```
! ssh-keygen -Y sign -f ~/.ssh/id_ed25519 -n prometheus-kbd-scope-amendment .kbd-orchestrator/phases/ipfs-deploy-ui-and-d008-gate/authority/amend-contract-post-contract-scope.json
```

`~/.ssh/id_ed25519` is the key your signer list trusts for this.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 1ef6ee7f-b925-4453-a4ab-02942687dad7
- Captured: 2026-12-20T16:10:18.291789Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

---
type: SessionRecord
id: karpathy-session-d26b69dc2e746b7a
title: Karpathy session d26b69dc2e74
tags:
- karpathy
- session-learning
sources:
- resource: session:1ef6ee7f-b925-4453-a4ab-02942687dad7
generated:
  by: pk/1.11.0
  at: 2026-12-21T22:24:23.014733+00:00
created_at: 2026-12-21T22:24:23.014733+00:00
updated_at: 2026-12-21T22:24:23.014733+00:00
revision: 0
---

## Delta

The phase is closed and everything is merged: PR 6 is in `main` on `GQAdonis/know-design` (merge commit `9bb8a718ba`, merged 18:29 UTC today). I just rechecked this against GitHub and the KBD runtime.

**Phase `ipfs-deploy-ui-and-d008-gate`**
- Disposition is CLOSED with all 18 scenarios passing.
- All five changes are verified and archived, and the reflection is written.
- The position reminder still reads "Stage: execute, IN_PROGRESS". That is a stale projection, because no execute stage transition was recorded; the runtime disposition is the authority.

**Git**
- `origin/main` has the merge on top of the two phase commits.
- Your local checkout is still on `feat/htmx-prototypes-ipfs-deploy`, and local `main` is 10 commits behind `origin/main`.
- The remote feature branch still exists.
- 175 uncommitted paths remain in the working tree, all outside this phase (older phases' progress files, `.kimi-code` deletions, `.prometheus` knowledge logs, `openspec/config.yaml`). I left them alone.

**Still open**
- **Docker image build is broken on `main`.** `deploy/Dockerfile` does not copy `design-templates/` into the build stage, so the web typecheck fails. This predates the PR and blocks any hosted deployment.
- **The `ci` workflow cannot run on the fork.** It waits for a `nexu-runners-small` runner that does not exist there, so the full test suites have not run anywhere; only my focused local runs cover the change.
- **Reviews skipped at close:** the adversarial review and the refine-validate pass were not run.
- **IPFS password rotation:** the password appears in the chat history of two older projects in the packaged app's data, so I suggest rotating it.
- **Minor leftovers:**
  - Four non-blocking UX findings are recorded in `39-ux1-final-review.md`.
  - The backup app is still at `~/Applications/KnowDesign pre-build19 backup.app`.
  - 30 `pk` promotion candidates are still pending your review.
- **Next phase:** starting a successor needs your signed start-successor manifest.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 1ef6ee7f-b925-4453-a4ab-02942687dad7
- Captured: 2026-12-21T22:24:07.195616Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

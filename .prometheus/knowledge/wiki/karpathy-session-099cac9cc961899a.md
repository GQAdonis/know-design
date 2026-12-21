---
type: SessionRecord
id: karpathy-session-099cac9cc961899a
title: Karpathy session 099cac9cc961
tags:
- karpathy
- session-learning
sources:
- resource: session:1ef6ee7f-b925-4453-a4ab-02942687dad7
generated:
  by: pk/1.11.0
  at: 2026-12-21T18:41:50.630400+00:00
created_at: 2026-12-21T18:41:50.630400+00:00
updated_at: 2026-12-21T18:41:50.630400+00:00
revision: 0
---

## Delta

The branch is pushed and PR 6 is merged into `main` on `GQAdonis/know-design` with a merge commit (`9bb8a718ba`), but it was merged without green CI.

- **`ci` workflow never ran.** It was still queued after 50 minutes, waiting for a `nexu-runners-small` runner that this fork does not have. Every earlier `ci` run on the fork has failed or been cancelled.
- **Docker image smoke build failed.** `deploy/Dockerfile` does not copy `design-templates/` into the build stage, but `apps/web/tests/design-templates/od-mock.test.ts` imports from it, so the web build's typecheck fails. Both files were already like this on `main` before this PR.
- **Two smaller checks passed:** the plugin preview bake and the catalog producer unit tests.

Things to know after the merge:

- **The Docker image cannot currently be built from `main`.** This blocks any hosted deployment, including the Kubernetes work in `deploy-web-to-knowme-k8s`. The fix is probably a one-line `COPY design-templates` in the build stage, or excluding tests from the web build's typecheck; I have not made it.
- **The repo is public.** The pushed evidence contains no IPFS password or auth token. It does contain your signer email and the IPFS user name, both of which were already on public `main`.
- **Full test suites have still not run anywhere**, since `ci` cannot run on the fork. Only my focused local runs cover this change.
- **Local checkout:** you are still on `feat/htmx-prototypes-ipfs-deploy`; local `main` is not updated and the remote feature branch is not deleted. The uncommitted files outside the phase are untouched.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 1ef6ee7f-b925-4453-a4ab-02942687dad7
- Captured: 2026-12-21T18:30:13.567090Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

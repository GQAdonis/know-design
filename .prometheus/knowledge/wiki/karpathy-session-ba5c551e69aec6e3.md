---
type: SessionRecord
id: karpathy-session-ba5c551e69aec6e3
title: Karpathy session ba5c551e69ae
tags:
- karpathy
- session-learning
sources:
- resource: session:5acda4f9-cfd5-4403-9e0e-2693531a3f4a
generated:
  by: pk/1.11.0
  at: 2026-11-14T20:02:08.001271+00:00
created_at: 2026-11-14T20:02:08.001271+00:00
updated_at: 2026-11-14T20:02:08.001271+00:00
revision: 0
---

## Delta

A prototype's `vendor/` folder now shows up in the file panel, and it's included in "Download as .zip". Before this, the zip quietly left out the runtime, so a downloaded prototype couldn't run.

**What changed:** I didn't remove `vendor` from the ignore list outright. For imported folders it hides real dependency trees, like PHP, Go or Ruby `vendor/` directories, which can hold thousands of files. Instead, a `vendor/` folder stays visible only when it contains both files the template writes there, `MANIFEST.json` and `od-mock.js`. Other `vendor/` folders stay hidden as before.
- **Where the rule lives:** [project-ignored-dirs.ts](apps/daemon/src/project-ignored-dirs.ts). The ignore list itself is unchanged.
- **Where it applies:** the file list, the folder list and the zip export in [projects.ts](apps/daemon/src/projects.ts).
- **What I left alone:** the file watcher, the collaboration sync adapter, and the rule that skips artifact manifests for HTML inside ignored folders. Nothing there needs the runtime files.

**Testing:**
- The new test [project-prototype-vendor.test.ts](apps/daemon/tests/project-prototype-vendor.test.ts) failed on all three prototype cases before the fix and passes now. It also checks that a plain dependency `vendor/` stays hidden.
- The existing folder-import test, which expects a plain `vendor/` to be hidden, still passes.
- 25 daemon test files that touch listings and archives were run, and `pnpm guard` and the daemon typecheck pass. One test in `chat-route.test.ts` failed, but it fails the same way without this change and passes once `ANTHROPIC_BASE_URL` is unset in this shell, so it's a local environment issue.

**Not checked in the app:** the running packaged KnowDesign still has the old daemon, so the file panel there won't show `vendor/` until the app is rebuilt from this branch. I logged the change in the upstream-sync notes, since both files are upstream-owned.

The fix is committed and pushed to [GQAdonis/know-design#5](https://github.com/GQAdonis/know-design/pull/5), where Auto-fix is watching CI.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 5acda4f9-cfd5-4403-9e0e-2693531a3f4a
- Captured: 2026-11-14T20:02:05.742264Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

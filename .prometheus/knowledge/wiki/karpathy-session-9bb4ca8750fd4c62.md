---
type: SessionRecord
id: karpathy-session-9bb4ca8750fd4c62
title: Karpathy session 9bb4ca8750fd
tags:
- karpathy
- session-learning
sources:
- resource: session:fcd97002-f438-4a27-9989-78cba6dd26f2
generated:
  by: pk/1.11.0
  at: 2026-12-18T19:02:57.853208+00:00
created_at: 2026-12-18T19:02:57.853208+00:00
updated_at: 2026-12-18T19:02:57.853208+00:00
revision: 0
---

## Delta

I fixed the image size in the link preview tags and rebuilt the app; the new build isn't installed yet.

The tags now declare the screenshot's actual pixel size, so a Retina capture is listed as 2400×1260 instead of 1200×630. If the screenshot step ever returns something that isn't a PNG, the image is skipped and the dialog says why; the site still publishes with text-only preview tags.

The tests for the change pass (37/37), along with typecheck and the repo's guard. The packaged build succeeded and its code signature checks out. The evidence README has these results.

Your deploy from a few minutes ago keeps its old tags (1200×630). The next deploy with "Add a link preview" checked will get the correct size.

Installing works as before: I back up the current app, quit KnowDesign, copy in the new build and relaunch it.

Want me to quit the running KnowDesign app and install this new build into /Applications?

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: fcd97002-f438-4a27-9989-78cba6dd26f2
- Captured: 2026-12-18T18:59:58.825781Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

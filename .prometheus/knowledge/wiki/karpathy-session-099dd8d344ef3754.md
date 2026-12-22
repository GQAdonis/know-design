---
type: SessionRecord
id: karpathy-session-099dd8d344ef3754
title: Karpathy session 099dd8d344ef
tags:
- karpathy
- session-learning
sources:
- resource: session:1ef6ee7f-b925-4453-a4ab-02942687dad7
generated:
  by: pk/1.11.0
  at: 2026-12-22T04:10:53.827712+00:00
created_at: 2026-12-22T04:10:53.827712+00:00
updated_at: 2026-12-22T04:10:53.827712+00:00
revision: 0
---

## Delta

Everything is committed and pushed: `main` on `GQAdonis/know-design` is now at `0aac3a1f35`, matching your local `main`, and the working tree was clean right after the push.

**What went up**
- The upstream merge (`3b76425ee8`) and its two upstream commits.
- A new commit (`0aac3a1f35`) with the 11 leftover files under `.prometheus/knowledge`: session notes, the wiki index and log, and prompt snapshots. It contains no app code, so the installed build still matches `main`.

**Public repo:** I scanned those 11 files before committing. They contain no credentials that I could find, and your IPFS password isn't in them. The snapshots do include your `tribehealthsolutions.com` email address, which was already in 75 files on the public `main`.

**These files will keep coming back:** the knowledge hooks write new ones as you work, so the tree will soon show changes again. Each snapshot is about 1.6 MB, and this commit added four. They also publish your session notes each time they're committed.

Do you want me to add `.prometheus/knowledge/.prompt-snapshots/` to `.gitignore` and stop tracking the snapshots already in the repo? Your local copies would stay, but the old versions, including the email address, would remain in the public git history.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 1ef6ee7f-b925-4453-a4ab-02942687dad7
- Captured: 2026-12-22T04:10:46.636451Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

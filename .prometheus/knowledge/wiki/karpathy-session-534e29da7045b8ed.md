---
type: SessionRecord
id: karpathy-session-534e29da7045b8ed
title: Karpathy session 534e29da7045
tags:
- karpathy
- session-learning
sources:
- resource: session:4eb6602b-f3c8-4b78-9881-a1bd048a0afd
generated:
  by: pk/1.11.0
  at: 2026-12-07T22:56:10.673464+00:00
created_at: 2026-12-07T22:56:10.673464+00:00
updated_at: 2026-12-07T22:56:10.673464+00:00
revision: 0
---

## Delta

KnowDesign 0.27.4 is installed in `/Applications`, replacing 0.27.2, and it's running again with your data. The daemon is up and lists all 17 of your projects.

- **Main updated first:** origin/main didn't have the upstream merge, so I merged the feature branch into main and pushed it (`8a19edef63`). I did it without checking out main, so your uncommitted files weren't touched. The result is identical to the feature branch I'd already tested.
- **Build:** a KnowDesign `.app` built from main, version 0.27.4. It uses the same bundle ID and the same `knowdesign` namespace as the old app, so it opens the same data folder: `.tmp/tools-pack/runtime/mac/namespaces/knowdesign` in the repo.
- **Install:** I quit KnowDesign, replaced the app and relaunched it. The code signature checks out, and the launcher reports 0.27.4 as the active version and the last version that started successfully.
- **Rollback:** the old 0.27.2 app is saved at `.tmp/app-backups/KnowDesign-0.27.2.app`. Copying it back into `/Applications` restores it.

**Things to know:**
- **Restart KnowDesign's MCP connection in Codex.** Codex (inside the ChatGPT app) had started KnowDesign's MCP server, and I left that process running instead of killing another app's process. It's still running code from the old app, so restart that MCP server in Codex to pick up the new version.
- **This build is tied to this machine.** It stores your data in the repo's `.tmp` folder on the T7 drive, the same as the old build, so it needs that drive mounted. A `--portable` build would store data in the standard user location, but it would start with no projects unless your data is moved over.
- **Not tested:** this build isn't notarized and has no DMG. In-app updates are turned off for it. Beyond confirming it starts and lists your projects, I didn't test the app itself.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 4eb6602b-f3c8-4b78-9881-a1bd048a0afd
- Captured: 2026-12-07T22:43:49.845921Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

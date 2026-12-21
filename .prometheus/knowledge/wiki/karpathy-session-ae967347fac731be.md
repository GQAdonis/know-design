---
type: SessionRecord
id: karpathy-session-ae967347fac731be
title: Karpathy session ae967347fac7
tags:
- karpathy
- session-learning
sources:
- resource: session:fcd97002-f438-4a27-9989-78cba6dd26f2
generated:
  by: pk/1.11.0
  at: 2026-12-18T17:43:21.155088+00:00
created_at: 2026-12-18T17:43:21.155088+00:00
updated_at: 2026-12-18T17:43:21.155088+00:00
revision: 0
---

## Delta

The new build is installed and running, but the first live deploy found a real defect. I've stopped to check with you, because someone was using the app as I took the first screenshot.

**Installed:** the app was quit and the new build is in `/Applications/KnowDesign.app`. It's signed, reports the `knowdesign` build profile, and contains this phase's code. Before deploying anything, I backed up your IPFS settings file to `~/.knowdesign/ipfs-kubo.json.bak-20261218`, kept private and out of the repo.

**A deploy happened that I didn't start.** At 17:42 UTC the project "Polished Clickable Knowdesign Prototype Randy Jesberg" was deployed to IPFS from the desktop app. My first screenshot shows that deploy's dialog already open. If that was you, it was a useful test:
- **Pinning worked:** it returned a CIDv1, and the gateway link returns 200.
- **The IPNS name failed:** "The IPFS node at rpc.prometheusags.ai did not respond within 30 s." The cause is a bug in this phase's timeout code. The 30-second wait for the node's first reply also applies to IPNS publishing, and the node only replies once publishing has finished, which often takes longer. The 2-minute limit meant for those calls never gets a chance. UI-DESK-1 therefore fails: the goal requires an IPNS name.
- **The fallback behaved as designed:** the CID was kept, the warning appeared, and "Retry IPNS" is offered.
- **Two visual defects:** the "Also publish a stable IPNS link" checkbox is oversized and centred, and the unrelated "Team ID / Team slug" fields show for IPFS.

All of this is in the boundary README, with the screenshot in `screens/00-launch.png`.

**Proposed repair (needs your approval):**
1. Let IPNS and key calls wait up to their 2-minute limit for the node's reply, and keep the 30-second limit only for the upload, with a test that covers a slow publish.
2. Fix the checkbox size.
3. Hide the Team ID and Team slug fields for IPFS.

After that I'd rebuild, reinstall, and continue the live scenarios.

**Which project to deploy:** none of the existing projects is an HTMX template project. My plan is to use TPL-1R, a fresh project generated from the `htmx-alpine-prototype` template in the app, as the deploy target for the desktop, web and CLI runs. That keeps your client projects, like the one above, off public IPFS.

Was the 17:42 deploy of the "Randy Jesberg" project yours?

Should I make the three repairs (the IPNS timeout, the checkbox size, and hiding the Team fields for IPFS), then rebuild and reinstall the app?

Should the deploy tests use a new project generated from the htmx-alpine-prototype template?

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: fcd97002-f438-4a27-9989-78cba6dd26f2
- Captured: 2026-12-18T17:43:16.211398Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- .kbd-orchestrator/current-waypoint.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/backend-complete-replacement/children/identity-and-collaboration/children/knowdesign-brand/children/uar-acp-runtime/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/backend-complete-replacement/children/identity-and-collaboration/children/knowdesign-brand/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/backend-complete-replacement/children/identity-and-collaboration/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/backend-complete-replacement/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/backend-complete-replacement/tasks.md
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/commerce-removal/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/commerce-removal/tasks.md
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/hosted-publish-and-review/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/identity-and-collaboration/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/knowdesign-brand/children/hosted-publish-and-review/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/knowdesign-brand/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/children/uar-acp-runtime/progress.json
- .kbd-orchestrator/phases/deploy-web-to-knowme-k8s/progress.json
- .kbd-orchestrator/phases/htmx-prototypes-and-ipfs-deploy/progress.json
- .kbd-orchestrator/phases/htmx-prototypes-and-ipfs-deploy/tasks.md
- .kbd-orchestrator/phases/upstream-fixes-and-skill-integration/progress.json
- .kbd-orchestrator/position-reminder.txt
- .kbd-orchestrator/position.json
- .kimi-code/skills/openspec-apply-change/SKILL.md
- .kimi-code/skills/openspec-archive-change/SKILL.md
- .kimi-code/skills/openspec-bulk-archive-change/SKILL.md
- .kimi-code/skills/openspec-continue-change/SKILL.md
- .kimi-code/skills/openspec-explore/SKILL.md
- .kimi-code/skills/openspec-ff-change/SKILL.md
- .kimi-code/skills/openspec-new-change/SKILL.md
- .kimi-code/skills/openspec-onboard/SKILL.md
- .kimi-code/skills/openspec-propose/SKILL.md
- .kimi-code/skills/openspec-sync-specs/SKILL.md
- .kimi-code/skills/openspec-update-change/SKILL.md
- .kimi-code/skills/openspec-verify-change/SKILL.md
- apps/daemon/src/cli.ts
- apps/daemon/src/deploy/ipfs.ts
- apps/daemon/src/routes/deploy.ts
- apps/daemon/src/server.ts
- apps/daemon/tests/cli-deploy.test.ts
- apps/daemon/tests/deploy-ipfs.test.ts
- apps/web/src/components/FileViewer.tsx
- apps/web/src/components/IpfsDeployFields.module.css
- apps/web/src/components/IpfsDeployFields.tsx

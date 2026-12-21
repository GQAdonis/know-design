---
type: SessionRecord
id: karpathy-session-d7273c802309b22c
title: Karpathy session d7273c802309
tags:
- karpathy
- session-learning
sources:
- resource: session:4eb6602b-f3c8-4b78-9881-a1bd048a0afd
generated:
  by: pk/1.11.0
  at: 2026-12-07T16:14:31.047694+00:00
created_at: 2026-12-07T16:14:31.047694+00:00
updated_at: 2026-12-07T16:14:31.047694+00:00
revision: 0
---

## Delta

Yes, the KnowDesign branding is in place. A few upstream Open Design links remain, which I list below.

**What's in place**
- **One brand file controls the app's identity** (`packages/release/src/brand.ts`). That covers the bundle id `ai.prometheusags.knowdesign`, the product and exe names, the `knowdesign://` URL scheme, data folders, IPC naming, the daemon port, the MCP name, the CLI and the installer names.
- **The brand is built into packaged apps.** A DMG opened from Finder with no `OD_BUILD_PROFILE` set starts as KnowDesign (`apps/packaged/src/build-profile.ts`). This was proven by a packaged end-to-end test on a real DMG, with a signed certification receipt.
- **The web app** has its own design tokens (`apps/web/src/styles/tokens-knowdesign.css`), and the page title and loading screen take their text from the brand file (`apps/web/src/brand/`).
- **Assets and runtime:** the "Family Letter" D app icon, the KnowDesign wordmark on the startup splash, branded CLI error and usage labels, and the profile built into the container image.
- **Repo and docs:** the repo is now `GQAdonis/know-design`, and the upstream sync runbook is `docs/knowdesign-upstream-sync.md`.
- **Phase status:** all 4 changes in the `knowdesign-brand` phase are done, and the latest `knowdesign-brand-final` certification gate passed.

**Still showing Open Design in source** (I didn't check whether the KnowDesign build hides these at runtime):
- The contact email `support@open-design.ai` in `apps/web/src/components/EntryNavRail.tsx:154`.
- The clipper link in `LibrarySection.tsx:1146`, the enterprise base URL in `enterpriseUrl.ts:7`, and the Cloud dashboard link in `amr-guidance.ts:25`.
- The style catalog loads its assets from `repo-assets.open-design.ai`.
- The phase review also said some updater menu text and the support and Discord links were still unbranded.

**Other known gaps from the phase review:**
- `tools-pack` has no `knowdesign` CLI shim. The daemon package always installs a `knowdesign` bin alias next to `od`.
- The Linux `--headless` launch doesn't read the built-in profile.
- Publishing the image to `ghcr.io/gqadonis/knowdesign` hasn't been tested.
- The upstream-merge runbook has never been tried on a real merge.

I can sweep the remaining `open-design.ai` links through the brand file so the KnowDesign build swaps or hides them. That would be a small, separate change.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 4eb6602b-f3c8-4b78-9881-a1bd048a0afd
- Captured: 2026-12-07T16:14:18.751811Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

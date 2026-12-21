---
type: SessionRecord
id: karpathy-session-e5a9daac235b6fc2
title: Karpathy session e5a9daac235b
tags:
- karpathy
- session-learning
sources:
- resource: session:1ef6ee7f-b925-4453-a4ab-02942687dad7
generated:
  by: pk/1.11.0
  at: 2026-12-20T13:50:15.200736+00:00
created_at: 2026-12-20T13:50:15.200736+00:00
updated_at: 2026-12-20T13:50:15.200736+00:00
revision: 0
---

## Delta

The repair worked and GW-1 now passes, but the independent UI review (UX-1) came back BLOCK, so I have stopped again under the same rule. Repair budget is 2 of 3 used.

| Scenario | Verdict | What happened |
|---|---|---|
| GW-1 | PASS | After the fix, the generated prototype deploys, and list, add, empty-title error, edit and delete all work at the gateway URL in Chrome. |
| REFL-1 | PASS | The predecessor `reflection.md` now has a dated correction with TPL-1 PASS, D-008 option A, and goals 1–6 MET, each with a working evidence link. |
| UX-1 | FAIL | Two blocking keyboard-focus findings (below). |
| TPL-1R | FAIL (partial), unchanged | Still waiting on your preview decision. |

**The repair.** `resolveReferencedPath` in `apps/daemon/src/deploy.ts` now ignores references that still contain a `{{placeholder}}`. Two new tests failed before the fix and pass after it; the four deploy test files pass (139 tests). `pnpm guard` and the full `pnpm typecheck` have not been run on this change.

**Limit on the GW-1 pass.** The rerun used a daemon started from source, because the installed build 18 does not contain the fix. The packaged app will still refuse this deploy until it is rebuilt.

## UX-1 blocking findings

1. **Focus drops out of the dialog during a deploy and after a retryable error.** Pressing "Deploy to IPFS" disables every control including itself, and only success and the credentials error move focus back. After "Can't reach the IPFS node", or after pressing Retry, the next Tab lands on the page behind the dialog. This is in `apps/web/src/components/share/IpfsDeployFlow.tsx`.
2. **The dialog does not take focus when it opens or return it when it closes**, and it has no accessible name. The dialog shell in `FileViewer.tsx` is upstream code, but the new IPFS action is what leads into it.

The review passed AA contrast in both themes, target sizes, input labels, reduced motion and all 19 locales.

It also listed non-blocking items; the full review is in `29-ux1-review.md`. The two most relevant ones:
- The provider dropdown stays enabled during a deploy and can interrupt it.
- The checkbox tick renders as a chevron in Arabic and Persian.

## Proposed repair (would use attempt 3 of 3, the last one)

- **Finding 1:** move focus to the error's action button (or the error message) on every error, and keep the Deploy button focusable while busy.
- **Finding 2:** inside the IPFS branch only, focus the dialog heading on open, return focus to Share on close, and name the dialog.
- **Two small non-blocking fixes in the same pass:** disable the provider dropdown during a deploy and fix the RTL tick.
- **Confirmation:** web tests that fail first, then one re-review.

I added decision-log entries D-010 and D-011. Tasks 12 (TPL-1R) and 13 (UX-1) are open in the ledger. The IPFS config is unchanged, the test daemon is stopped, and nothing is committed.

Two decisions are needed:

1. Do you authorize the last repair attempt for the UX-1 focus fixes in `IpfsDeployFlow.tsx` and the IPFS branch of `FileViewer.tsx`, followed by one re-review?
2. For TPL-1R, should I record the web-UI preview as a known limit and wait for you to open KnowDesign with a visible window for the desktop check, or treat the preview error as something to fix in a later phase?

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 1ef6ee7f-b925-4453-a4ab-02942687dad7
- Captured: 2026-12-20T13:21:01.200347Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

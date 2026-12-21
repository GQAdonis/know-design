# Decision log — ipfs-deploy-ui-and-d008-gate

D-008 · On the hosted web surface, IPFS deploy requires a gate-verified member; the desktop app and the od CLI need no sign-in [spec gate · 2026-12-18]
- TL;DR: Option A, a minimal slice of the planned identity design. `OD_DEPLOYMENT_SURFACE=desktop|web` (default desktop; unknown values fail closed). On `web`, the principal is a member only when the request carries `X-Flint-User-Id` plus a shared secret equal to `OD_GATE_SHARED_SECRET`, compared in constant time. Otherwise the daemon returns 403 `IPFS_DEPLOY_SIGN_IN_REQUIRED`.
- Why: no member identity exists in this fork (identity-and-collaboration is SKIPPED). This is the smallest slice that the planned Principal/resolveCapabilities matrix extends rather than replaces.
- Alternatives: B, deny IPFS deploy on web for everyone; C, drop D-008.
- Risk: anyone holding the gate secret can assert any user. This is acceptable only while the gate is the sole ingress, as the parent invariant requires.
- Decided by: Travis James (operator), 2026-12-18.

D-009 · The IPFS RPC URL is configurable and defaults to `https://rpc.prometheusags.ai` [spec gate · 2026-12-18]
- The daemon derives the Kubo API base by appending `/api/v0` when the URL has no path. Saved `…/api/v0` URLs keep working.
- Decided by: Travis James (operator), 2026-12-18.

D-010 · The predecessor reflection is corrected in place with a dated correction section [execute · 2026-12-20]
- TL;DR: `htmx-prototypes-and-ipfs-deploy/reflection.md` now records TPL-1 PASS, D-008 option A implemented, and goals 1-6 MET, each with an evidence link. Original wording stays in git history.
- Why: the reflection predated the TPL-1 run (2026-11-15) and the D-008 decision (2026-12-18), so it understated what was delivered.
- Still open: the external-browser preview decision (predecessor corrective action 3). TPL-1R on build 18 reproduced it with a different error.

D-011 · Deploy ignores references that still hold an unrendered `{{placeholder}}` [B5 repair 2 of 3 · 2026-12-20]
- TL;DR: `resolveReferencedPath` returns no path for such a reference, so od-mock response templates like `<img src="{{item.cover}}">` no longer block a deploy as "missing files". Applies to every provider.
- Why: GW-1 could not deploy the prototype generated in TPL-1R. Found only by the live boundary run.
- Evidence: `review/boundary-2026-12-18/26-repair2-red.log`, `27-repair2-green.log`, `28-repair2-gw1-rerun.log`.
- Authorized by: Travis James (operator), 2026-12-20.

D-012 · The IPFS dialog keeps keyboard focus inside it [B5 repairs 3 and 4 · 2026-12-20]
- TL;DR: focus enters the dialog on open and returns to Share on close; Tab wraps; during a deploy focus waits on the progress line; after an error it moves to the recovery button or the message; when "Edit settings", "Back to deploy" or Save replaces the panel it moves to the new panel heading. The provider select is locked during an IPFS deploy and the check mark no longer mirrors in RTL.
- Why: UX-1 independent review blocked twice on focus dropping to the page body (WCAG 2.4.3). Repair 3 fixed open, deploy, error and close; repair 4 fixed the view changes.
- Evidence: `review/boundary-2026-12-18/29-ux1-review.md` (BLOCK), `34-ux1-rereview.md` (BLOCK, one path left), `39-ux1-final-review.md` (PASS); tests `30`–`31b`, `35`–`36b`; `37-typecheck.log`, `38-guard.log`.
- Not done: the non-blocking findings in `39-ux1-final-review.md` (Import/Save buttons disabled while busy, provider switch moving focus, focus-ring verification).
- Authorized by: Travis James (operator), 2026-12-20 (repair 3, then repair 4).

D-013 · Repair budget raised from 3 to 4 for this phase [execute · 2026-12-20]
- TL;DR: the operator approved a fourth B5 repair attempt for the remaining UX-1 focus path. The amended contract sets `budgets.repairAttempts` to 4; it takes effect in the runtime when the operator signs `authority/amend-contract-post-contract-scope.json`.
- Why: the remaining fault was small and in one file; closing with it open would leave the goal unmet for keyboard users.
- Decided by: Travis James (operator), 2026-12-20.

D-014 · The htmx prototype preview in an external browser is a known limit of this phase [execute · 2026-12-20]
- TL;DR: in the web UI opened in an ordinary browser, the sandboxed `about:srcdoc` preview of an htmx prototype stays empty (htmx throws "Failed to construct 'URL': Invalid base URL"). The prototype itself works at its raw URL and on IPFS. The fix moves to a later phase.
- Why: outside this phase's goals; found by TPL-1R. The desktop preview is the supported path and is checked separately.
- Recommended by the agent; the operator accepted the recommendation on 2026-12-20.

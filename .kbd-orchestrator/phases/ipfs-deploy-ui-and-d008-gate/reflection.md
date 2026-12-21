# Phase Reflection: ipfs-deploy-ui-and-d008-gate

Disposition: CLOSED, verdict PASS, 18 of 18 scenarios (runtime revision after close; evidence `boundary-results.json` sha256 `e3a2e152…`; contract `376269ea…`, binding revision 2). Tasks 29/29 in runtime, projection and backend; 5 of 5 changes complete and archived. Reflected 2026-12-21.

## Delta

- Three scenarios failed their first run and needed repairs: GW-1 (deploy refused a generated prototype), UX-1 (keyboard focus lost in the IPFS dialog, two repair rounds) and TPL-1R (preview empty in an external browser; closed on the desktop preview, the external-browser case recorded as a known limit).
- The plan budgeted 3 repair attempts. The phase used 4; the owner raised the budget by signed amendment.
- Scope grew after contract adoption (link preview, 2-minute IPNS wait, dialog fixes). It was built first and covered by a signed amendment afterwards, with two added scenarios (OG-1, IPNS-1).
- The contract as first adopted could not be used to record verdicts: the readiness check reported it malformed (no ownerTask, fixtures or tokenFallback per scenario). Recording waited for the amendment.
- The amendment needed two owner signatures. The first manifest was hand-written and the contract missed two required fields; adoption refused it.
- B4 step 5 (cumulative refine-validate and cross-model adversarial review of the phase diff) was not run. The owner's run order did not include it. UX-1 was reviewed independently three times.
- TPL-1R generation ran with the codex agent; the Claude Code agent in the packaged app failed sign-in ("login reached its time limit").
- UI-DESK-1 rests on the owner's 2026-12-18 verification. It was not repeated with a live publish on the 2026-12-20 rebuild.

## Root Cause

- GW-1: the deploy reference walk treated `{{item.cover}}` inside od-mock response templates as a missing project file. No test deployed a generated prototype with templated asset references; only the live run did.
- UX-1: the dialog was built without a rule for where focus goes when a control disables or removes itself. Repair 3 fixed the paths the first review named and missed the view changes, because the fix followed the findings list instead of enumerating every self-removing control.
- Amendment friction: the agent asked for a signature before running `kbd-contract-adopt.sh --lint-only --require-status` and wrote the manifest by hand instead of using `kbd-scope-authority-template.sh`.
- Recurred from the recalled lessons: "Boundary gates must launch the packaged artifact" — GW-1's rerun used a source daemon because the installed build predated the fix; the rebuilt app was installed afterwards and checked only for the dialog and the preview.

## Corrective Actions

1. Before asking for any contract signature, run the strict pre-sign lint and generate the manifest with the template script. Done from 2026-12-21 onward.
2. Fix the external-browser preview of htmx prototypes (decision-log D-014): next phase.
3. Address the four non-blocking findings in `review/boundary-2026-12-18/39-ux1-final-review.md`: next phase.
4. Run the adversarial review and refine-validate over the phase diff before this branch is published.
5. Owner: rotate the IPFS password; it sits in chat history of two older projects in the packaged app data.

## Recalled Lessons

- Applied: "Preserve production evidence in dated review folders" — all evidence is numbered in one dated folder and nothing was overwritten.
- Applied: "Use a control to prove interception" — SEC-1 planted a control string and found it; CLI-1 and D008-1 ran negative controls.
- Applied: "Ask once at phase boundary for operator-only actions" — install, quit and signature were asked as single questions.
- Recurred (partly): "Boundary gates must launch the packaged artifact" — see Root Cause.
- Not relevant this phase: the lock, Codex SessionStart and installer-dispatch lessons.

## Goals

| Goal | Result | Evidence |
|---|---|---|
| 1. IPFS deploy as a visible Share action in the packaged desktop app and the web UI, with settings, progress, results, localized errors, 19 locales, password never returned | MET | UI-DESK-1, UI-WEB-1, CLI-1, GW-1, ERR-1..3, SHARE-1, I18N-1, SEC-1, URL-1, UX-1, OG-1, IPNS-1 in `boundary-results.json` |
| 2. D-008 option A: surface gate for deploy.ipfs, desktop and CLI unaffected, decision recorded | MET | D008-1; `decision-log.md` D-008 |
| 3. Re-confirm TPL-1 on the post-merge packaged build and correct the closed phase reflection | MET, with one limit | TPL-R-1, REFL-1; external-browser preview not fixed (D-014) |

## Delivered Changes

tests-authored, ipfs-daemon-url-errors, d008-surface-gate, ipfs-share-ui, boundary-and-records (all archived 2026-12-21). Post-contract: link preview, 2-minute IPNS wait, dialog fixes. Repairs: deploy ignores `{{placeholder}}` references (D-011); dialog keyboard focus (D-012). Packaged app rebuilt and installed 2026-12-20.

## Contract accuracy (VLBV)

| Metric | Value |
| --- | --- |
| Contract amendments after adoption | 1 (post-contract scope, repair budget, missing fields; signed) |
| BLOCKED caused by the contract | 1 (verdict recording refused until per-scenario ownerTask/fixtures and tokenFallback were added) |
| NOT_EXERCISED scenarios | 0 |
| Repair attempts used / allowed | 4 / 4 (allowed raised from 3) |
| First-run failures / ceiling | 3 / 3 (GW-1, TPL-1R, UX-1) |
| Post-closure escapes | 0 known at reflection time |
| Static QA / review findings at B4 step 5 | not run |

## Artifact Quality Summary

No artifact-refiner run for this phase. UX-1: three independent review passes (BLOCK, BLOCK, PASS). `pnpm guard`, `pnpm typecheck` and `pnpm lint:craft` exit 0. Full daemon and web suites not run locally (project rule).

## Technical Debt

- Four non-blocking UI findings: Import/Save buttons disabled while busy may drop focus in some engines; switching the provider to IPFS moves focus to the dialog; a failed status without a message is not announced; focus rings on shared controls not verified.
- htmx prototype preview is empty in an external browser (D-014).
- The TPL-R-1 CRUD check drove a second frame with the same shell, sandbox and HTML, not the visible preview frame.
- The task-boundary progress hook fails on this machine (`python3` shim); hooks log the failure and continue.
- The tracked `.kimi-code` vs OpenSpec refresh conflict from the previous phase is still open.

## Architecture Integrity

Web and daemon meet only through `/api/*` and `packages/contracts`; UI and `od` CLI both expose IPFS deploy and the link-preview option; new tests live under `tests/`; new UI styles are CSS Modules; all 19 locales carry the new keys. No root scripts added.

## Lessons captured

- [GLOBAL] Before asking an owner to sign a KBD contract amendment, run `kbd-contract-adopt.sh <contract> --lint-only --require-status` and generate the manifest with `kbd-scope-authority-template.sh amend-contract`; a hand-written manifest or an unlinted contract costs a second signature.
- [GLOBAL] In `boundary-results.json` the budget classes the runtime accepts are `measured` and `estimate`; `estimated` is treated as unmeasured and the close is refused.
- [GLOBAL] When fixing a focus-loss finding in a dialog, list every control that disables or removes itself and give each a focus destination; fixing only the paths a review names leaves the others for the next review.
- A deploy that walks HTML references must skip references that still hold an unrendered `{{placeholder}}`; generated htmx prototypes carry them inside mock response templates.
- The KnowDesign desktop preview is a sandboxed blob shell activated by `od:srcdoc-transport-activate`; to check behaviour inside it, mount a second frame with the same shell and sandbox and the host-built HTML plus a driver that posts results to the parent.
- `tools-pack mac install` installs into the namespace root, not `/Applications`; replacing the user's app is a manual backup-and-swap, and an MCP helper started by another app from the old bundle keeps running.

## Codify as Skill?

A pre-sign checklist for contract amendments (strict lint, template manifest, signer key lookup) would have saved one signature round. It fits inside the existing kbd-execute or kbd-contract tooling better than a new skill.

## Next Phase Seed

- Fix the external-browser preview of htmx prototypes (D-014).
- Clear the four non-blocking UI findings from the final UX-1 review.
- Run the adversarial review and refine-validate over this phase's diff before publishing the branch.
- Repeat UI-DESK-1 with one live publish on the rebuilt app if the owner wants fresh evidence.
- Carried over: the `.kimi-code` refresh conflict; the JSON variant of the Axum export.
- A successor phase needs the owner's signed start-successor manifest.

<!-- kbd:first-run-failures:begin -->
## First-run failures

Phase <code>ipfs-deploy-ui-and-d008-gate</code> recorded **0** distinct first-run failures.
Adopted ceiling: 3.

Scenarios blocked by a failed build: 0.
<!-- kbd:first-run-failures:end -->

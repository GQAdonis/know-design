# Reflection — htmx-prototypes-and-ipfs-deploy

Date: 2026-11-14. Branch `feat/htmx-prototypes-ipfs-deploy` (8 commits, not pushed). Contract `adopted-contract.json` (digest `f0197e0e…`). Evidence: `review/boundary-2026-11-14/README.md`.

## Correction — 2026-12-20

This reflection was written on 2026-11-14 before three items were settled. The phase `ipfs-deploy-ui-and-d008-gate` settled them; the rows below are corrected in place and marked "corrected". The original wording is in git history.

| Item | 2026-11-14 | Now | Evidence |
|---|---|---|---|
| TPL-1 | Not run | PASS (run 2026-11-15 in the packaged app) | [boundary README, TPL-1 row](review/boundary-2026-11-14/README.md), [tpl1/](review/boundary-2026-11-14/tpl1/) |
| D-008 | Not implemented, awaiting ratification | Option A decided by the operator 2026-12-18 and implemented | [decision-log D-008](../ipfs-deploy-ui-and-d008-gate/decision-log.md), [live hosted run](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/21-d008-hosted-live.log) |
| Goal 1 | PARTIAL | MET | UI clicked in the packaged app and web UI: [boundary README](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/README.md) (UI-DESK-1, UI-WEB-1), [screens/](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/screens/) |
| Goal 3 | MET / PARTIAL | MET | TPL-1 PASS as above |

Still open, carried by the successor phase and not by this reflection: the 2026-12-20 re-confirmation on build 18 (TPL-1R) generated and validated a prototype, but the web-UI preview in an external browser shows an empty list ([findings](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/25-tpl1r-gw1-findings.log)). That is corrective action 3 below, still undecided.

## Delta: plan vs delivery

| Planned | Delivered | Delta |
|---|---|---|
| D-008: IPFS deploy requires a signed-in member on the hosted web surface | Corrected: implemented in the successor phase as option A | `OD_DEPLOYMENT_SURFACE=desktop\|web`; on `web` a gate-verified member is required, otherwise 403 `IPFS_DEPLOY_SIGN_IN_REQUIRED`. Desktop and the `od` CLI are unaffected. [Live run](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/21-d008-hosted-live.log). |
| One multipart `add` with `wrap-with-directory=true` | Directory parts under a `site/` root, CID from the `site` entry | Layout copied from the operator's working locus script; same result, proven live. |
| od-mock tests via `node --test` in the template | `apps/web/tests/design-templates/*` with vitest + jsdom against real htmx 2.0.8 | No DOM harness at the repo root; the web app is the preview host. Boundary command amended in practice. |
| TPL-1: validate a real generation run | Corrected: PASS | Claude Code run on OD Next 3.3.8 in the packaged app on 2026-11-15; output validates, vendor matches the template, flows work at the daemon URL and on IPFS. [Evidence](review/boundary-2026-11-14/tpl1/). |
| MOCK-1: CRUD in the preview iframe | PASS in jsdom, top-level Chromium and packaged-app renderer; FAIL for web UI in an external browser on a loopback daemon | Chromium Local Network Access blocks loopback scripts in opaque sandboxed frames. Packaged app disables that check. Found only by the boundary's real-browser run. |
| od-mock feature set | Added `data-od-when` / `data-od-when-not` guards and `data-od-item` | Needed by the example (validation state, edit-in-place); found while writing it. |
| Axum export as LLM-guided scenario | Deterministic exporter + generic data-driven server | No per-prototype Rust codegen; reproducible AXUM-1. |
| Skill PRs read the manifest | convert-htmx-react: real `--manifest` code (hooks + annotations); mini-app-module: documentation only | Hybrid change is documentation, as the plan allowed. |

## Goal achievement

| Goal | Status | Basis |
|---|---|---|
| 1. IPFS deploy from UI and `od`, CID + optional IPNS, saved config + env import | MET (corrected) | Live CLI deploy with IPNS, gateway 200s, packaged-app login-shell import and deploy PASS ([2026-11-14](review/boundary-2026-11-14/README.md)). UI clicked in the packaged desktop app and the web UI, and the D-008 gate verified live ([2026-12-18/20](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/README.md)). |
| 2. Vendored htmx 2.0.8 + Alpine + extensions + od-mock | MET | [MOCK-1](review/boundary-2026-11-14/mock1/). Vendored with sha256/licenses; 13 od-mock tests with real htmx; works on HTTP, IPFS, and Axum backend mode. |
| 3. Template + craft rule | MET (corrected) | Scanner loads it; craft lint passes ([log](../ipfs-deploy-ui-and-d008-gate/review/boundary-2026-12-18/20-lint-craft.log)); TPL-1 generation PASS ([evidence](review/boundary-2026-11-14/tpl1/)). |
| 4. od-prototype.json manifest | MET | [validate-manifest.log](review/boundary-2026-11-14/validate-manifest.log). Schema, validator with negative control, preflight warning, SKILL.md emission step. |
| 5. Axum export | MET | [boundary README](review/boundary-2026-11-14/README.md), AXUM-1 row. AXUM-1 end to end in Chromium against the exported server. |
| 6. React/Flutter conversion specs + skill updates | MET | [boundary README](review/boundary-2026-11-14/README.md). Spec doc; PRs Prometheus-AGS/prometheus-skills-mini#86, Know-Me-Tools/hybrid-mobile-architecture-skill#28 (open, unmerged). |

## Artifact Quality Summary

| Metric | Value |
|---|---|
| Changes with QA (focused tests + typecheck + guard) | 6/6 |
| Artifact-refiner QA | Not run (no `.refiner/artifacts` logs) |
| Adversarial review | Assess: round 1 BLOCK (3 CRITICAL evidence gaps, fixed), round 2 unavailable (upstream 524 / invalid MiniMax output). Plan: round 1 BLOCK (1 CRITICAL, fixed), round 2 unavailable (524). Diff review of the code: not run. |
| Defects found at the boundary that unit tests missed | 3: minijinja `True`/`False` casing (fixed), example's ambiguous check glyph (fixed), srcdoc Local Network Access (host issue, documented) |

### Recurring constraint violations

None in the code. Process: twice I discarded `prometheus kbd` command output, hiding failed task transitions until a status check.

## Recalled Lessons

- **Applied:** "External integrations require at least one real-service test" → live deploy to rpc.prometheusags.ai (IPFS-4). "Boundary gates must launch the packaged artifact" → packaged build launched; found the import path works with an empty daemon env. "Collect zero-question approvals at dispatch" → one approvals question; no later interruptions. "Verify stale lock PIDs before modifying lock files" → checked `lsof`/processes before removing `.git/index.lock` three times; left another tool's stuck `cargo` processes alone.
- **Recurred:** stale `.git/index.lock` files (three times this session) and the OpenSpec refresh deleting `.kimi-code/skills` (recurring every refresh). Root cause of the second: OpenSpec 2.0.0's Kimi Code integration force-update removes that folder; restored manually each commit.

## Technical debt introduced

- ~10 additive branch edits in upstream-owned files (deploy, routes, contracts, FileViewer, cli, tests), all listed in `docs/knowdesign-upstream-sync.md`.
- Route-set extraction duplicated between the daemon preflight and the standalone validator (intentional; validator runs in agent cwds).
- `od-mock.js` is a compiled artifact checked in; rebuilding needs the documented esbuild command.
- Exported Axum server returns fragments only; React hooks expect JSON (gap recorded).
- `better-sqlite3` rebuilt for Node 24 in `node_modules`; Node 26 test runs need a rebuild.

## Corrective actions

1. Done 2026-12-18: operator chose D-008 option A; implemented and verified.
2. Done 2026-11-15: TPL-1 PASS.
3. Decide how to handle the external-browser preview: accept (desktop-first), inline vendor scripts for srcdoc, or serve previews from a non-opaque origin.
4. Fix the OpenSpec refresh vs tracked `.kimi-code` conflict (untrack or pin the integration).

## Lessons captured

- [GLOBAL] Sandboxed opaque-origin iframes in Chromium cannot load scripts from loopback addresses when Local Network Access checks are on; test previews that load local assets in the real host browser, not only top-level or in jsdom.
- [GLOBAL] minijinja renders booleans as `True`/`False`; set a formatter when templates must match JavaScript output.
- minijinja 3.x removed the `loader` feature and `Value::from_serialize`; use a closure loader and `Value::from(Serde(..))` with the `serde` feature.
- Never discard `prometheus kbd` transition output; tasks must go pending → in-progress → complete, and a rejected edge fails silently when stderr is dropped.
- Cut skill-repo PR branches in isolated worktrees from a fresh `origin/main` when the main checkout has uncommitted work.

## Codify as Skill?

The IPFS publish flow (Kubo multipart directory add + IPNS key reuse) now exists in three scripts plus this provider; a small shared skill or package could replace the per-project scripts.

## Next Phase Seed

Close the open items before new scope: D-008 decision, TPL-1 generation run in the packaged app, the external-browser preview decision, and the `.kimi-code` refresh conflict. Then consider the JSON variant of the Axum export so the React hooks have a server.

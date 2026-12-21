# B4 boundary — ipfs-deploy-ui-and-d008-gate — 2026-12-18 (run 1, stopped on FAIL)

Run once against the uncommitted working tree on branch feat/htmx-prototypes-ipfs-deploy after implementation. Logs for each step are in this directory.

| Step | Command | Exit | Seconds |
|---|---|---|---|
| 01-install | see 01-install.log | 0 | 22 |
| 02-contracts-build | see 02-contracts-build.log | 0 | 4 |
| 03-guard | see 03-guard.log | 0 | 64 |
| 04-typecheck | see 04-typecheck.log | 0 | 24 |
| 05-contracts-tests | see 05-contracts-tests.log | 0 | 4 |
| 06-daemon-tests | see 06-daemon-tests.log | 0 | 53 |
| 07-web-tests | see 07-web-tests.log | 1 | 12 |
| 08-template | see 08-template.log | 0 | 3 |

## Scenario verdicts

| Scenario | Verdict | Evidence |
|---|---|---|
| URL-1 (daemon and contracts part) | PASS | 05, 06 (ipfs-rpc-url, deploy-ipfs, cli-deploy) |
| ERR-2 (unreachable → IPFS_UNREACHABLE, daemon and CLI) | PASS | 06 |
| ERR-3 (pin failure and IPNS failure) | **FAIL** (UI part); daemon and CLI part PASS | 07: `FileViewer.ipfs-share-action.test.tsx` "ERR-3 UI" found two links to the gateway URL in the deploy dialog |
| SEC-1 (static and test part) | PASS | 06 (sentinel test) |
| D008-1 | PASS | 05 capabilities (every surface × principal cell), 06 deploy-surface-gate, including anonymous GET config → 403 |
| SHARE-1 | PASS | 07: every SHARE-1 test passed |
| I18N-1 | PASS | 07 ipfs-deploy-keys, 04 typecheck |
| REG-1 | FAIL | 07 exit 1 (the ERR-3 UI test) |
| UI-DESK-1, UI-WEB-1, CLI-1 (live), GW-1, ERR-1, TPL-1R, UX-1, REFL-1 | NOT_EXERCISED | The boundary stopped on FAIL before the packaged build and the live publishes |

## Observation (retained)

After an IPFS deploy whose IPNS publish failed, the deploy dialog renders the gateway URL twice:
1. `IpfsDeploymentDetails` result row (new, with a copy button): `<a class="_value_…" dir="ltr">`.
2. The legacy generic `deploy-social-share__url` block, which every provider shows after a deploy.

The new IPFS result already shows the URL with a copy action, so the generic share block repeats it. Nothing is broken functionally: the CID is kept, the warning appears and Retry IPNS is present. The repeated link is a UI defect, and it makes the test's single-link query ambiguous.

## Proposed bounded B5 repair (needs owner authorization)

- In `FileViewer.tsx`, hide the generic `deploy-social-share` URL row when `deployProviderId === 'ipfs-kubo'`. Keep the social share buttons if they exist, or hide the whole block for IPFS. The test stays as it is.
- Re-run only step 07 and REG-1, then continue the boundary: packaged build, install, then the live scenarios (UI-DESK-1, UI-WEB-1, CLI-1, GW-1, ERR-1, ERR-2 live, TPL-1R, SEC-1 live scan), then UX-1 and REFL-1.

One extra fix was applied before B4 (static, part of implementation): the review found that `GET /api/deploy/config?providerId=ipfs-kubo` was readable without the D-008 gate on the web surface. It is now gated and tested.


## B5 repair run — 2026-12-18 (owner-authorized: hide the duplicate gateway link)

Change: `apps/web/src/components/FileViewer.tsx` — the generic `deploy-social-share` block is not rendered when the deploy provider is IPFS (IpfsDeployFlow already shows the gateway/CID/IPNS with copy buttons).

| Step | Log | Exit | Result |
|---|---|---|---|
| 04b web typecheck | 04b-web-typecheck-b5.log | 0 | pass |
| 07b web tests (run as the FULL web suite, wider than the original focused 07 packet) | 07b-web-tests-b5.log | 1 | 1436/1438 files pass; 11 tests fail in 2 files |

- **ERR-3 (UI part): PASS.** `FileViewer.ipfs-share-action.test.tsx` passes all 15 tests, including the ERR-3 UI test that failed in run 1.
- **REG-1: FAIL (new observation).** `FileViewer.share-tab-extraction.test.tsx` fails 4 tests ("… closes and reopens without changing publication"). The test asserts that the Share panel heading is immediately followed by `.chrome-unified-panel--share`. The approved SHARE-1 design puts the top-level IPFS row (`IpfsShareAction`) between the panel header and `ShareTab`, so the adjacency assertion now finds the IPFS row. This was not caused by the B5 repair: the same 4 tests fail with or without it. It was not seen in run 1 because that file was not in the focused 07 packet.
- `InlineModelSwitcher.test.tsx` (7 tests) failed only inside the full-suite run; run alone (together with the share files) it passes. It is outside this phase's scope and is treated as a full-suite interaction, not a regression from this phase.

Owner decision needed (outside the authorized B5 scope):
- A. Update the structural assertion in `share-tab-extraction.test.tsx` to accept the approved IPFS row between header and panel (the spec placement stands), or
- B. Move `IpfsShareAction` below `ShareTab` so the existing upstream layout contract holds (IPFS stays top-level and visible, but lower in the panel), or
- C. Close REG-1 unmet.

Not run (stopped at this FAIL): packaged build/install, UI-DESK-1, UI-WEB-1, CLI-1 live, GW-1, ERR-1, ERR-2 live, TPL-1R, SEC-1 live, UX-1, REFL-1.

Checker snapshot: `kbd-contract-adopt.sh` refused (exit 2) to write `adopted/<digest>.json` because `adopted-contract.json` fails its structural validation (missing releaseClaim.currentCapabilities, status.implementationComplete; scenario-id-pattern; scenario-fields-missing; tokenBudget UNKNOWN without fallback). Nothing was written. Fixing those fields changes the bound digest, which KBD treats as an amendment needing an operator-signed amend-contract manifest.


## REG-1 owner decision — option A (2026-12-18)

The owner kept the approved SHARE-1 layout. `FileViewer.share-tab-extraction.test.tsx` now asserts the approved structure: the element after the Share header contains `ipfs-share-action`, and the share panel follows it directly. 07c-share-tests-a.log: share-tab-extraction + ipfs-share-action, 2 files, 49/49 pass. REG-1: PASS for the web packet (InlineModelSwitcher full-suite interaction noted above, outside phase scope).


## Packaged build + install — 2026-12-18

- 09-packaged-build.log: `OD_BUILD_PROFILE=knowdesign pnpm tools-pack mac build --namespace knowdesign --to all` exit 0. Prior app backed up to `~/Applications/KnowDesign pre-ipfs-ui backup.app`; IPFS config backed up to `~/.knowdesign/ipfs-kubo.json.bak-20261218` (0600, outside the repo).
- Installed to /Applications/KnowDesign.app (0.27.4, codesign verify ok); bundle contains rpc.prometheusags.ai default, IPFS_DEPLOY_SIGN_IN_REQUIRED, OD_DEPLOYMENT_SURFACE. Health: buildProfile=knowdesign.
- GET /api/deploy/config?providerId=ipfs-kubo on desktop: configured, passwordMask placeholder, no password (SEC-1 live, partial).

## Live observation — UI-DESK-1 (not initiated by the agent)

A desktop deploy of project 42bae541… (index.html) completed at 2026-12-18T17:42:03Z while the agent was only screenshotting (screens/00-launch.png):
- Pinned CIDv1 bafybeigmjfx4zn45udgted6a7jdedkf7vau6wtpulmz6425aaamu36quui; gateway https://ipfs.prometheusags.ai/ipfs/<cid>/ → HTTP 200.
- **IPNS FAILED**: "IPNS publish failed: The IPFS node at rpc.prometheusags.ai did not respond within 30 s." Cause: `IPFS_RPC_RESPONSE_TIMEOUT_MS` (30 s to response headers) also governs `name/publish`, which Kubo answers only when publishing finishes; the 2-minute call budget never applies. UI-DESK-1 oracle (IPNS name returned) → **FAIL**. ERR-3 UI behaviour (CID kept, warning, Retry IPNS) works as designed.
- UX defects visible in screens/00-launch.png (UX-1 input): the "Also publish a stable IPNS link" checkbox renders oversized and centred; generic "Team ID / Team slug" fields are shown for the IPFS provider.

## Owner request 2026-12-18 (18:00Z): IPNS wait, checkbox, Team fields, OpenGraph preview

Changes:
- IPNS name/publish now waits up to the 2-minute call budget for response headers. The 30 s header window applies only to add.
- Checkboxes in the IPFS dialog are fixed: 16px, with a visible border when unchecked. Global .deploy-form input and .modal label rules were overriding them.
- The Vercel Team ID / Team slug fields are hidden in the IPFS dialog.
- New option, off by default: "Add a link preview". When it is on, the daemon:
  1. renders the root page to a 1200x630 PNG through the desktop renderer;
  2. uploads the PNG with the same credentials;
  3. writes og:/twitter: tags into index.html (through html-injection-points);
  4. uploads the site.
- od deploy --opengraph does the same from the CLI.
- With no renderer (hosted web), the page gets text tags only and the response carries ogImageError.
- 5 new i18n keys, translated in all 19 locales.

Boundary runs:
- 10 contracts build: 0
- 11 guard: 1. The HTML structural boundary rule flagged hand-rolled head lookups. Fixed; 11b: 0.
- 12 typecheck: 0
- 13 contracts tests: 33/33
- 14 daemon tests: 1 failure, an ERR-3 regression. Moving the key lookup ahead of the upload created an IPNS key even when the pin failed. Fixed: the key is resolved early only when OpenGraph needs the URL.
  - 14b: setup timeout, run concurrently with guard.
  - 14c: 92/92.
- 15 web tests: 1719/1719
- 16 packaged build: 0. The bundle contains the OG code; codesign ok.

## Live OG + IPNS deploy from the packaged app (owner click-through, 2026-12-18 ~18:39Z)
- Installed: the new build. Backups: ~/Applications/KnowDesign pre-opengraph backup.app and ~/.knowdesign/ipfs-kubo.json.bak-20261218-og (0600). Health: buildProfile knowdesign.
- Dialog screenshot: screens/10-relaunch-og.png. Both checkboxes are visible, and the Team fields are hidden.
- CID bafybeiddgjmvegtiobmkmzra2d3rmqaakpaamdyqk5jlp3mxyuyazf5b3e
  - index 200; app.js, composer.js, core.js, data.js, styles.css and views.js all 200.
- IPNS k51qzi5uqu5dghtg7u7jzpofcnb7ew2bhpaw4m6qejd1g547iok7694c6rsill
  - 200, byte-identical to the CID index. This is the first IPNS publish that succeeded.
- og:image bafybeib3rvbsndyjxtsqdhlu5owqam2rkeaejuynqvemudmeh3v3e3h2i4/og-image.png
  - 200, image/png, 209 KB. A real render of the Overview screen (og-live/og-image.png).
- Tags in the served index.html: og:type/title/description/url/image(+secure_url,type,width,height,alt) and twitter:card=summary_large_image/title/description/image/alt (og-live/index.html).
- Defect found: the PNG is 2400x1260 (2x device scale), but the tags declare 1200x630. The aspect ratio is the same, so previews still render.

## Fix: declared og:image size (owner approved 2026-12-18)
- The og:image:width/height tags now take the real size from the PNG IHDR. A non-PNG renderer result is reported as ogImageError, and nothing is uploaded.
- 17 tests: 37/37. Typecheck: 0. Guard: 0.
- 18 packaged build: 0, codesign ok. Not installed yet.
- Installed build 18 at 2026-12-18 ~19:03Z. Backups: ~/Applications/KnowDesign pre-og-size backup.app and ipfs-kubo.json.bak-20261218-ogsize (0600). Daemon health ok (buildProfile knowdesign); the IPFS config is still configured with the password masked.

## Owner verification (2026-12-18 ~19:15Z)
- Owner statement: "I already verified that the ipfs upload with preview works." This covers UI-DESK-1 with IPNS and OpenGraph, consistent with the 18:39Z deploy evidence above.
- The newest ipfs-kubo deployment on record is still the 18:39Z one; it was built before the size fix and declares 1200x630. The declared-size fix (build 18) is covered by unit tests (17) but not yet by a live deploy.

## CLI-1: od deploy --provider ipfs-kubo --ipns --opengraph (2026-12-18 ~21:35Z)
- Command: `od deploy 7307940c-… --file index.html --provider ipfs-kubo --ipns --opengraph --json`, against the installed build 18 daemon. Project: "Mock Up Signup Flow", the same project the owner deployed at 18:39Z. Exit 0 in 43 s. Raw output: 19-cli-deploy-ipns-og.json. No password field in the output.
- CID bafybeihkzuabytuj6m77cmopnxpjr2q5q2j7ccbc4h3gqxfy4fsoqtdabe: index, app.js, composer.js, core.js, data.js, styles.css and views.js all 200 from ipfs.prometheusags.ai.
- IPNS k51qzi5uqu5dghtg7u7jzpofcnb7ew2bhpaw4m6qejd1g547iok7694c6rsill (key kd-7307940c-…): the same name as the UI deploy, now resolving to the new CID. 200 and byte-identical to the CID index.
- og:image bafybeidphnsdbvuchkcyxthlmknnxupgs2lr5diviwrewi5l6h3dxe3mku/og-image.png: 200, 2400x1260 (og-live/cli-og-image.png).
- The tags now declare og:image:width 2400 and height 1260, matching the image. This is the first live run of the build-18 size fix. Served page: og-live/cli-index.html.
- Verdict: CLI-1 PASS, and the declared-size fix is confirmed live.


## 2026-12-20 — live runs (owner-authorized)

One run per scenario. Password never printed; IPFS config backed up and restored (sha256 9364fb5f… before and after, mode 0600).

| Scenario | Verdict | Evidence |
|---|---|---|
| pnpm lint:craft | PASS | `20-lint-craft.log` (exit 0) |
| UI-WEB-1 | PASS | Packaged web sidecar in Chrome, Share > Deploy to IPFS with IPNS: CID `bafybeih44e2xih5nub5slm67o6rnqom2brz6sdndcfyu55oecaieukwiuy`, IPNS name equal to UI-DESK-1. `screens/20-web-ipfs-dialog.png`, `screens/21-web-ipfs-result.png` |
| D008-1 (hosted, live) | PASS | `21-d008-hosted-live.log`: unknown surface refuses to start; web surface: anonymous / unsigned / wrong secret → 403 IPFS_DEPLOY_SIGN_IN_REQUIRED with 0 Kubo calls; member → 200 with 1 add call; od CLI without gate headers exits 1 |
| GW-1 | FAIL (partial) | `22-gw1.log`: 8/8 files 200 at the CID URL, 404 for a non-uploaded path, name/resolve and /ipns/ match. The od-mock CRUD check at a CID URL did not run: the daemon refused to deploy the generated htmx prototype. `25-tpl1r-gw1-findings.log` item 1 |
| ERR-1 | PASS | `23-err1-err2.log`, `screens/22-err1-wrong-password.png`: "Your IPFS node rejected these credentials.", focus on Edit settings, role=alert, rows 0 → 0, API 400 IPFS_AUTH_FAILED. Run in the packaged web UI (desktop window not running) |
| CLI-1 negative control | PASS | od deploy with wrong password: exit 1, IPFS_AUTH_FAILED |
| ERR-2 | PASS | `screens/23-err2-unreachable.png`: "Can't reach the IPFS node at ipfs-unreachable.invalid." with Retry; API 502 IPFS_UNREACHABLE; rows 0 |
| SEC-1 | PASS | `24-sec1-leak-scan.log`: 0 hits in responses, CLI output, uploaded files, logs, evidence, git tree; planted control found. Adjacent: the password is in plaintext chat history of two earlier projects (operator typed it into prompts) |
| TPL-1R | FAIL (partial) | `tpl1r/README.md`, `25-tpl1r-gw1-findings.log`: generation, validate-manifest and vendor match pass; negative control passes; CRUD passes at the top-level URL; the web UI srcdoc preview shows an empty list (htmx throws "Invalid base URL"); desktop preview not exercised |
| UX-1, REFL-1 | NOT_EXERCISED | Stopped on the FAILs above, per the run rules |

Stopped for an owner decision. Repair budget: 1 of 3 used.

### 2026-12-20, after the owner authorized repair 2 of 3

| Scenario | Verdict | Evidence |
|---|---|---|
| GW-1 (rerun of the od-mock CRUD check only) | PASS | `26-repair2-red.log`, `27-repair2-green.log`, `28-repair2-gw1-rerun.log`, `screens/26-gw1-cid-crud.png`. Deployed through a source daemon with the fix (build 18 does not contain it): list, add, empty-title error, edit, delete all work at the gateway URL; cover images load |
| REFL-1 | PASS | Predecessor `reflection.md` corrected with a dated section and evidence links; `decision-log.md` D-010, D-011 |
| UX-1 | FAIL | `29-ux1-review.md`: independent review BLOCK, 2 blocking focus findings |
| TPL-1R | FAIL (partial), unchanged | Preview decision still open |

Stopped for an owner decision. Repair budget: 2 of 3 used.

### 2026-12-20, after the owner authorized repair 3 of 3 (UX-1)

- Fix: focus moves to the progress line during a deploy, to the recovery button or message on any error, into the dialog on open and back to Share on close; Tab wraps inside the dialog; provider select locked during an IPFS deploy; check mark no longer mirrors in RTL. Dialog now has an accessible name.
- Tests: `30-repair3-red.log` (5 new tests fail), `31-repair3-green.log` (24 pass), `31b-repair3-neighbours.log` (107 pass), `32-typecheck.log` (exit 0), `33-guard.log` (exit 0).
- Confirmation re-review: `34-ux1-rereview.md` — BLOCK. Both original findings resolved. One remaining blocker of the same kind: "Edit settings", "Back to deploy" and Save unmount themselves and focus drops to the page body.

| Scenario | Verdict |
|---|---|
| UX-1 | FAIL (2 of 3 blocking findings resolved) |
| TPL-1R | FAIL (partial): web-UI preview recorded as a known limit; desktop preview not exercised |

Repair budget: 3 of 3 used. Contract amendment prepared, unsigned: `authority/proposed-adopted-contract.json`, `authority/amend-contract-post-contract-scope.json` (lint clean, 18 scenarios).

### 2026-12-20, after the owner approved a fourth repair attempt (UX-1)

- Owner decision: raise the repair budget from 3 to 4 and fix the remaining focus path (decision-log D-013).
- Fix: when "Edit settings" (header or error alert), "Back to deploy" or Save replaces the panel, focus moves to the new panel heading (`IpfsDeployFlow.tsx`); the heading shows a focus ring.
- Tests: `35-repair4-red.log` (3 new tests fail, 24 pass), `36-repair4-green.log` (27 pass), `36b-repair4-neighbours.log` (21 files, 287 pass), `37-typecheck.log` (exit 0), `38-guard.log` (exit 0).
- Final confirmation review: `39-ux1-final-review.md` — PASS, no blocking findings; four non-blocking findings recorded, not addressed.

| Scenario | Verdict |
|---|---|
| UX-1 | PASS |

Repair budget: 4 of 4 used. Amendment regenerated (repairAttempts 4, firstRunFailures 3), unsigned: digest `ba9a60f7ff9d84590d8284b442c32bc7ee0968199bdd849bc934d51d4e5e8d8e`.

### 2026-12-20 16:07Z, packaged rebuild installed; TPL-1R desktop preview

- `40-packaged-build.log`: `OD_BUILD_PROFILE=knowdesign pnpm tools-pack mac build --namespace knowdesign --to all` exit 0, codesign ok. The bundle contains repairs 2, 3 and 4.
- Installed to `/Applications/KnowDesign.app`. Backups: `~/Applications/KnowDesign pre-build19 backup.app`, `~/.knowdesign/ipfs-kubo.json.bak-20261220-build19` (0600). IPFS config sha256 unchanged (`9364fb5f…`), still configured.
- The headless KnowDesign that was running (not started by the agent) was quit with the owner's approval. A KnowDesign MCP helper started by the Codex app was left running.
- `41-tpl1r-desktop-build19.log`: desktop preview renders the list with covers; add, empty-title error, edit and delete all work in the sandboxed blob preview document; no page errors. Limit recorded in the log.
- The installed build's IPFS dialog shows the repaired focus behaviour (same log, step 3).

| Scenario | Verdict | Evidence |
|---|---|---|
| TPL-1R (TPL-R-1 in the amended contract) | PASS | generation, `validate-manifest`, vendor match and negative control from `25-tpl1r-gw1-findings.log`; desktop preview CRUD from `41-tpl1r-desktop-build19.log`, `screens/27`, `screens/29` |

Known limit (decision-log D-014): the preview in an external browser stays empty for htmx prototypes.

### 2026-12-21, contract amended and verdicts recorded

- Amended contract adopted with the owner's signature: digest `376269ea810cda23147de1e708653fb817092fe05e9e131f16b1ad586bbfee0c`, binding revision 2, decision `contract-adoption-ipfs-deploy-ui-and-d008-gate-376269ea`. A first signature (digest `ba9a60f7…`) was not usable: adoption needed two more contract fields and a manifest generated by the template script; kept as `authority/superseded-ba9a60f7.sig`.
- `boundary-results.json`: 18 scenarios, all PASS. Repair attempts 4 of 4.
- Not run: the cumulative refine-validate and the cross-model adversarial review of the phase diff (B4 step 5); full daemon and web suites (project rule: CI).

| Scenario | Verdict | Run |
|---|---|---|
| UI-DESK-1 | PASS | 2026-12-18 |
| UI-WEB-1 | PASS | 2026-12-20 |
| CLI-1 | PASS | 2026-12-18 and 2026-12-20 |
| GW-1 | PASS | 2026-12-20 |
| ERR-1 | PASS | 2026-12-20 |
| ERR-2 | PASS | 2026-12-20 |
| ERR-3 | PASS | 2026-12-18 |
| SHARE-1 | PASS | 2026-12-20 |
| I18N-1 | PASS | 2026-12-18 and 2026-12-20 |
| SEC-1 | PASS | 2026-12-20 |
| D008-1 | PASS | 2026-12-20 |
| TPL-R-1 | PASS | 2026-12-20 |
| URL-1 | PASS | 2026-12-18 |
| REG-1 | PASS | 2026-12-18 |
| UX-1 | PASS | 2026-12-20 |
| REFL-1 | PASS | 2026-12-20 |
| OG-1 | PASS | 2026-12-18 |
| IPNS-1 | PASS | 2026-12-18 and 2026-12-20 |

# Specification — Finish htmx-prototypes-and-ipfs-deploy (IPFS deploy UI + D-008 + TPL-1 re-confirmation)

Goal: `finish-htmx-ipfs-deploy` · Source phase: `htmx-prototypes-and-ipfs-deploy` (CLOSED pass, awaiting successor) · Branch: `feat/htmx-prototypes-ipfs-deploy` @ `8d1a97a984` (includes upstream merge).

## Intended outcome and why it matters

The operator designs in KnowDesign and needs to publish a design to their own IPFS node (`https://rpc.prometheusags.ai`) from wherever they work: the **packaged desktop app** (primary) and the **web UI**. Today the capability exists in the daemon and CLI, but in the UI it sits under Share → "More sharing options", the result has no copy actions, and "node unreachable" and "pin failed" fail with the same generic error. The hosted-web rule D-008 was planned but never built. When this goal is finished, the operator can publish from the app without the CLI and get a link they can share, and the phase record says truthfully what holds.

## Evidence baseline (observed 2026-12-18 in source)

| Fact | Evidence |
|---|---|
| IPFS is one of `DEPLOY_PROVIDER_OPTIONS`. In the Share panel it appears only inside `ShareMoreMenu` | `apps/web/src/components/FileViewer.tsx:719,17952` |
| The Share panel renders only when `rawCanShare` (= `isShareableArtifact`) | `FileViewer.tsx:15825,17945` |
| No desktop/web-specific gating of deploy exists | grep of `apps/web/src`, `apps/desktop`, `apps/packaged` |
| The settings form has RPC URL, username, password, gateway, IPNS default and "Import from shell". The result has CID and IPNS links but no copy buttons | `IpfsDeployFields.tsx` (144 lines) |
| Daemon errors: 401/403 → `IPFS_AUTH_FAILED`; transport failure → 502 **with no code**; any other non-2xx (including a pin failure) or a missing root CID → 502 **with no code**; bad URL → `IPFS_RPC_URL_INVALID`. These codes are plain `DeployError` strings; `IPFS_AUTH_FAILED` is **not** in `packages/contracts/src/errors.ts` `API_ERROR_CODES` | `apps/daemon/src/deploy/ipfs.ts:318-345,406-415`; `packages/contracts/src/errors.ts:4` |
| An IPNS publish failure is a **successful deployment**: `providerMetadata.ipnsError` is set, and `statusMessage` reads "… IPNS publish failed: …" | `ipfs.ts:63,270,282` |
| Defaults: `DEFAULT_IPFS_RPC_URL = https://rpc.prometheusags.ai/api/v0`. Import-env reads **only** `IPFS_RPC_USER` and `IPFS_RPC_PASSWORD`. Config GET returns `passwordMask` (sentinel `saved-ipfs-password` when a password is saved) and never the password | `ipfs.ts:22-25,135-137,149-172` |
| The packaged app runs a web sidecar on a loopback HTTP URL (`currentWebUrl()`) against the same daemon as the desktop window. `od` accepts `--daemon-url` / `OD_DAEMON_URL` | `apps/packaged/src/sidecars.ts:117,390`; `apps/daemon/src/cli.ts:488` |
| D-008 already has a planned design: pure-TS `Principal` and `resolveCapabilities(surface, principal, grants)` in `packages/contracts`, plus `OD_DEPLOYMENT_SURFACE` (unknown fails closed; the desktop principal is all-allowed). The web principal comes **only** from verified flint-gate headers, never raw client headers | `phases/deploy-web-to-knowme-k8s/children/identity-and-collaboration/plan.md` changes 6–7 (phase SKIPPED, not built) |
| Progress state is `deployPhase: idle \| deploying \| preparing-link` | `FileViewer.tsx:7975` |
| Deploy is authorized by `authorizeProjectRequest(..., {mode:'write', capability:'writeFiles'})`, the same as Vercel/Cloudflare | `apps/daemon/src/routes/deploy.ts:157-161,321-325` |
| **No deployment-surface mechanism and no member identity exist.** `OD_DEPLOYMENT_SURFACE` appears nowhere. Member authority existed only for `OD_WORKSPACE_CONTEXT_SOURCE=vela` (removed by commerce-removal). The phase `identity-and-collaboration` is SKIPPED. The only hosted guard is: non-loopback `OD_BIND_HOST` requires `OD_API_TOKEN` (Bearer or Basic) unless `OD_DISABLE_API_AUTH=1` | `server.ts:3250-3272,8987` |
| TPL-1 already PASSED in a packaged app on 2026-11-14, but `reflection.md` still says "Not run" | `review/boundary-2026-11-14/README.md` row TPL-1 vs `reflection.md` |
| Credentials: `IPFS_RPC_USER` and `IPFS_RPC_PASSWORD` are in the operator's login shell. The RPC endpoint is `rpc.prometheusags.ai` (`console.` returns 403) | memory `ipfs-publish-endpoint`, IPFS-3 evidence |

## Business rules

| ID | Actor / condition | Expected outcome | Exceptions / unknowns |
|---|---|---|---|
| BR-1 | A user viewing a shareable HTML artifact opens **Share** | "Deploy to IPFS" is a **top-level, labelled action** in the Share panel, visible without opening "More sharing options". The other providers keep their current placement | Disabled (with the existing reason tooltip) while generating or when view-only, as today |
| BR-2 | No IPFS credentials are saved yet (`username` empty or `passwordMask` empty) | Choosing the action opens IPFS settings first: RPC URL (default `https://rpc.prometheusags.ai`, see BR-2b), username, password, gateway URL, IPNS default, and **Import from shell**. When credentials are saved, the action goes straight to the deploy confirmation, which has an "Edit settings" link | Import reads `IPFS_RPC_USER` and `IPFS_RPC_PASSWORD` only (existing `POST /api/deploy/config/import-env`). No URL import (out of scope) |
| BR-2b (owner, 2026-12-18) | Any surface (UI settings, `od`, config file) | The IPFS RPC URL is **configurable** and its default is `https://rpc.prometheusags.ai` (bare host). The daemon derives the Kubo API base by appending `/api/v0` when the configured URL has no path (or only `/`), and uses an explicit path as given. Existing saved configs holding `https://rpc.prometheusags.ai/api/v0` keep working unchanged. The settings field shows the configured value, and the UI offers "Reset to default". `od` can set the URL (CLI parity) | Owner-added requirement at the spec gate |
| BR-3 | The user starts a deploy | An honest **indeterminate** progress state (no invented steps): "Uploading and pinning to <host>…", or "Uploading, pinning and publishing the IPNS name…" when IPNS is on. It has an elapsed-time counter and is announced via `aria-live`. Deploy and Cancel-dismiss are disabled until the request settles | The daemon does upload, pin and IPNS in one POST. Step-level progress would need a server channel (non-goal) |
| BR-4 | The deploy succeeds | The result shows the CIDv1, the gateway URL and (if requested) the IPNS URL. **Each has a copy button** that puts the exact value on the clipboard and confirms it accessibly ("Copied", `aria-live`). Links open in the system browser on desktop and in a new tab on the web | If `providerMetadata.ipnsError` is set: CID and gateway are shown as success, plus a localized warning "The IPNS name could not be updated" with **Retry IPNS** (re-runs the deploy with IPNS on). `od deploy` prints the same warning, and `--json` exposes `ipnsError` |
| BR-5 | The node rejects the credentials (401/403) | A localized message says the credentials were rejected and offers "Edit settings". No deployment row is written | Existing code `IPFS_AUTH_FAILED` |
| BR-6 | The node cannot be reached (DNS, connect, TLS) **or does not respond within a bounded time** | Daemon returns code `IPFS_UNREACHABLE` (502). UI shows a localized "can't reach the IPFS node at <host>" message with Retry | New code. Requires a new daemon request timeout: connect/first-byte 30 s, and an overall cap of 10 min for `add` (`call()` has no AbortSignal today, `ipfs.ts:315-322`). `IPFS_AUTH_FAILED` keeps its existing HTTP 400 |
| BR-7 | The node answers `add` with non-2xx, or returns no root CID | Daemon returns code `IPFS_PIN_FAILED` (502) with a short, credential-free excerpt. UI shows a localized "upload or pin failed" message with Retry. No deployment row is written | New code. IPNS failure is **not** an error (see BR-4) |
| BR-8 | Any API response, log line, uploaded file, analytics event or error excerpt | Never contains the IPFS password. Config GET keeps the existing `passwordMask` sentinel. No shape change | Carried over from IPFS-2 |
| BR-9 | Every user-facing string added or changed | Exists in `apps/web/src/i18n/types.ts` and all 19 locales. It is translated (not an English copy) and keeps `{placeholders}`. RTL locales (`ar`, `fa`) lay out correctly | AGENTS.md i18n rule |
| BR-10 (D-008) | The daemon's deployment surface is `web` (hosted) | IPFS deploy, IPFS config writes and import-env are allowed only for a **member** principal. Otherwise 403 `IPFS_DEPLOY_SIGN_IN_REQUIRED` and no request to the node. The UI shows a localized "Sign in to deploy to IPFS" message on the action. `od deploy` against such a daemon prints the code and exits non-zero | **Owner decision OQ-1** sets how "surface" and "member" are determined |
| BR-11 | Packaged desktop app (loopback daemon) and `od` CLI | No sign-in is required. Behaviour is unchanged | — |
| BR-12 | The same project (same `projectId`, same daemon) is deployed from the desktop window, from the **web UI of the same packaged app** opened in Chromium at its web sidecar URL, and from `od --daemon-url <packaged daemon>` | Each produces a pinned CIDv1. With IPNS, all three reuse key `kd-<projectId>` and resolve to the **same IPNS name** | A separate tools-dev daemon has its own data root and project ids, so it is not used for the same-name check (data-dir contract) |
| BR-13 | A real `htmx-alpine-prototype` generation in the packaged app built from the current branch | Produces `index.html` with working od-mock CRUD, `vendor/` identical to the template manifest, and an `od-prototype.json` that `validate-manifest.ts` accepts | Re-confirms TPL-1 on the post-merge build |
| BR-14 | Phase record | `reflection.md` is corrected: TPL-1 PASS (with evidence), D-008 as decided, goals 1–6 MET with evidence links. A `decision-log.md` records D-008 | Goal 6's PRs are open but not merged. MET stays as defined in the plan: "skill updates authored". Merging is operator-only |

### OQ-1 — D-008 definition (owner decision required at the spec→creation gate)

No member identity exists in this fork. The planned design (identity-and-collaboration changes 6–7) is not built.

- **(A, recommended) Minimal slice of the planned design.** In `packages/contracts` (pure TS): `DeploymentSurface = 'desktop' | 'web'`, `Principal = {kind:'local'} | {kind:'member', userId} | {kind:'anonymous'}`, and `resolveCapabilities(surface, principal)`, implemented for the single capability `deploy.ipfs` and shaped so the later full matrix extends it rather than replacing it. The daemon reads `OD_DEPLOYMENT_SURFACE` once (unset → `desktop`; any unknown value → refuse to start, fail closed). Packaged and tools-dev leave it unset. On `web`, the principal is `member` **only** when the request carries flint-gate `X-Flint-User-Id` **and** a shared secret matching `OD_GATE_SHARED_SECRET` (constant-time compare). If the secret is absent from the daemon config, nobody is a member, so deploy is denied (fail closed). Raw client `X-Flint-*` headers without the secret are ignored. Risk: anyone holding the gate secret can assert any user. That is acceptable only because the gate is the sole ingress, which is the parent invariant.
- **(B)** On `web`, deny IPFS deploy for everyone (no principal work). On `desktop`, allow.
- **(C)** Drop D-008 for this fork. Record the rationale and remove it from `requiredSafetyChecks` via a signed amendment.

Data-path rule for all options: no new data roots. Config stays under `RUNTIME_DATA_DIR`.

## Contract changes

- `packages/contracts/src/errors.ts` `API_ERROR_CODES`: register `IPFS_AUTH_FAILED` (existing, currently unregistered), `IPFS_RPC_URL_INVALID` (existing), `IPFS_UNREACHABLE`, `IPFS_PIN_FAILED` and `IPFS_DEPLOY_SIGN_IN_REQUIRED`. Deploy request and response shapes are unchanged. `providerMetadata.ipnsError` already exists.
- Option A only: `DeploymentSurface`, `Principal` and `resolveCapabilities` in `packages/contracts` (no Node or browser deps; `pnpm guard`).
- `od deploy`: `--json` errors carry the same codes; human output prints them and the IPNS warning (CLI parity).

## Acceptance criteria → proposed creation scenarios

The pre-merge scenarios (IPFS-1..4, MOCK-1/2, TPL-1, MAN-1, AXUM-1, CONV-1) are now stale-sourced, so the checker reports them NOT_EXERCISED. REG-1 re-runs their automated parts on the final commit. The live parts are covered by UI-DESK-1, UI-WEB-1, CLI-1, GW-1 and TPL-1R.

| ID | Rule(s) | Criterion | Verifiable by (B4 boundary, single run) |
|---|---|---|---|
| UI-DESK-1 | BR-1..4, BR-12 | **Freshly built** `/Applications/KnowDesign.app` (`OD_BUILD_PROFILE=knowdesign`, built from the goal's final commit; the previous bundle is backed up), launched from Finder. Real clicks on an existing HTMX prototype project P: Share → **Deploy to IPFS** (top level, no "More" menu) → settings → Import from shell (shows "imported from login shell" and a masked password) → Save → IPNS on → Deploy → progress state → result with `bafy…` CIDv1, gateway URL and IPNS URL. Each copy button's clipboard content equals the displayed value | Screenshots per step; `pbpaste` after each copy; Kubo RPC `pin/ls?arg=<cid>&type=recursive` lists the CID; CID and IPNS name saved |
| UI-WEB-1 | BR-1..4, BR-12 | Chromium opened at the same app's web sidecar URL. Same flow on P (settings already saved) → a pinned CIDv1, and the IPNS name **equals** UI-DESK-1's | Screenshots, CID, IPNS name equality |
| CLI-1 | BR-11, BR-12, BR-4 | `od deploy <P> --file index.html --provider ipfs-kubo --ipns --json --daemon-url <packaged daemon>` exits 0. The IPNS name equals UI-DESK-1's | JSON output |
| GW-1 | BR-4 | For the final CID: every uploaded file returns 200 at `https://ipfs.prometheusags.ai/ipfs/<cid>/…` (up to 5 tries over 2 min each). A path that was not uploaded returns 404. Node-side RPC `name/resolve` of the IPNS name returns `/ipfs/<cid>` (else FAIL). The gateway IPNS root returns 200 within 10 min (polled every 30 s); if only the gateway lags beyond that while `name/resolve` is correct, record **BLOCKED** with evidence (gateway propagation), not PASS. The od-mock CRUD (list, validation error, create, edit, delete) works at the CID URL in Chromium | curl status table, resolve output, screenshots |
| ERR-1 | BR-5 | **Run order:** ERR-1 and ERR-2 run on a throwaway project after UI-DESK-1, UI-WEB-1 and CLI-1. The IPFS config file is backed up first and restored byte-identically afterwards (checksum recorded). Desktop UI with a wrong password against the real node → localized "credentials rejected" message with Edit settings (focus moves to it). No new deployment row | Screenshot; `deployments` row count before and after |
| ERR-2 | BR-6 | RPC URL `https://ipfs-unreachable.invalid/api/v0` → API code `IPFS_UNREACHABLE` and the localized message with Retry | Screenshot, API body |
| ERR-3 | BR-7, BR-4 | Fake-Kubo returning 500 on `add` → `IPFS_PIN_FAILED` and no row. Fake-Kubo failing `name/publish` → success response with `ipnsError`; UI shows CID + IPNS warning + Retry IPNS; CLI prints the warning | `apps/daemon/tests/deploy-ipfs.test.ts` (extended), `apps/daemon/tests/cli-deploy.test.ts` (extended), `apps/web/tests/components/ipfs-deploy-fields.test.tsx` and a new `apps/web/tests/components/FileViewer.ipfs-share-action.test.tsx` |
| SHARE-1 | BR-1 | The top-level IPFS action is disabled with the existing reason while generating and for view-only users; it is absent for non-shareable artifacts; it is reachable by Tab from the Share panel's first control and activates with Enter or Space | `FileViewer.ipfs-share-action.test.tsx` |
| I18N-1 | BR-9 | `pnpm typecheck` passes. `apps/web/tests/i18n/ipfs-deploy-keys.test.ts` asserts every new or changed IPFS key is non-empty in all 19 locales, differs from `en` in the 18 others (term allow-list: IPFS, IPNS, CID, Kubo, RPC; plus a reviewed per-key/per-locale exemption list for strings that are legitimately identical), and keeps the same `{placeholders}`. Screenshots of the Share panel and result in `de` and `ar` (RTL) show no clipping or overflow | Test output, screenshots |
| SEC-1 | BR-8 | IPFS-2 leak scan rerun with the real password as sentinel over: config GET/PUT, import-env, deploy (success, auth failure, unreachable, pin failure, IPNS failure), deployments list, `od deploy --json` output, daemon/desktop/web logs, and uploaded files. A negative control (planted sentinel) is detected | Scan output |
| D008-1 | BR-10, BR-11 | Per the OQ-1 decision. For (A): `apps/daemon/tests/deploy-surface-gate.test.ts` and `packages/contracts/tests/capabilities.test.ts` cover the surface × principal table (desktop/local allowed; web/anonymous, web/raw-headers-without-secret and web/wrong-secret denied with 403 `IPFS_DEPLOY_SIGN_IN_REQUIRED` and no node call; web/member-with-secret allowed; unknown surface refuses to start). Live: a daemon started with `OD_DEPLOYMENT_SURFACE=web` + `OD_API_TOKEN` and fake-Kubo: `od deploy` without gate headers exits non-zero printing the code. The loopback packaged app and CLI need no sign-in (UI-DESK-1, CLI-1). For (B)/(C): the corresponding subset | Test output, CLI transcript |
| TPL-1R | BR-13 | On the UI-DESK-1 build: a new project from `htmx-alpine-prototype`, a real agent generation; od-mock CRUD works in the desktop preview; `vendor/` matches the template MANIFEST; `od-prototype.json` passes `validate-manifest.ts` | Evidence dir like the 2026-11-14 TPL-1 |
| URL-1 | BR-2b | Unit tests in `apps/daemon/tests/deploy-ipfs.test.ts`: default config → requests go to `https://rpc.prometheusags.ai/api/v0/add`; `https://node.example/` → `/api/v0` appended; `https://node.example/custom/api/v0` → used as given; legacy saved `…/api/v0` unchanged; http only for localhost (existing rule). The UI settings field changes the URL, persists it, and "Reset to default" restores the bare host (web component test). `od` sets the URL and `od` reads it back without the password. UI-DESK-1 runs with the **default** URL | Test output, UI-DESK-1 evidence |
| REG-1 | — | Original focused suites (`deploy-ipfs`, `deploy-ipfs-env-import`, `deploy-prototype-manifest`, `ipfs-deploy-fields`, od-mock, `validate-manifest`, `pnpm lint:craft`) plus all new and changed tests above pass; `pnpm guard` and `pnpm typecheck` exit 0 | Command exit codes |
| UX-1 | BR-1..7 | `prometheus-ui-review` on the final diff: no blocking finding. Specifically checked: keyboard path Share → Deploy to IPFS → Deploy; visible focus; focus moves to the result heading on success and to "Edit settings" on auth failure; `aria-live` for progress and "Copied"; WCAG AA contrast of the warning and error states; RTL mirroring in `ar` | Review report + SHARE-1/I18N-1 evidence |
| REFL-1 | BR-14 | `reflection.md` and `decision-log.md` updated as specified | File diff |

## Safety and approval constraints (carried over from the adopted contract)

- **Live IPFS publishing** (UI-DESK-1, UI-WEB-1, CLI-1, GW-1, ERR-1, TPL-1R) runs only after explicit operator approval at the creation gate. If approval is not given, record those scenarios BLOCKED. No fake substitutes.
- Packaged build and install into `/Applications/KnowDesign.app`: back up the current bundle first. Do not stop processes the agent did not start.
- Commits carry no `Co-authored-by` trailers. Nothing is pushed without the operator asking.
- UI work goes through `prometheus-ui-ux` and finishes with `prometheus-ui-review`. New component styles use CSS Modules and `@open-design/components` primitives.

## Non-goals

- No KnowMe/Ory sign-in system (that is identity-and-collaboration). D-008 only uses the existing auth surfaces.
- No unpin or delete-deployment UI. No multi-node or provider pools.
- No change to Vercel or Cloudflare placement or behaviour.
- No merge of the external skill PRs (prometheus-skills-mini#86, hybrid-mobile-architecture-skill#28). That is operator-only.
- No fix to the Chromium Local Network Access limit on scripts in sandboxed previews over a loopback daemon in an external browser (documented). The web-UI deploy flow does not depend on it.

## Unresolved assumptions

1. OQ-1 (D-008 meaning) — owner decision.
2. The owner approves live publishes to their node (one pinned CID per deploy, IPNS key `kd-<projectId>` reused).
3. The agent CLI configured in the packaged app can complete a generation for TPL-1R. Otherwise TPL-1R is BLOCKED, not faked.
4. The packaged web sidecar URL accepts normal API calls (deploy) from Chromium without the desktop auth token. Only folder import was seen to require it. If it does not, UI-WEB-1 falls back to tools-dev against a fresh data root and the same-IPNS check is dropped for that surface. UI-WEB-1 is then recorded **PARTIAL (NOT PASS)**, and the stop condition needs an explicit owner waiver for BR-12 on the web surface.

## Gate decision (2026-12-18, operator)

Approved. D-008 = **option A**. Live publishing with real credentials is approved for the listed scenarios. BR-2b and URL-1 were added at the gate.

## Phase registration

Creation runs as a **successor KBD phase** (proposed id `ipfs-deploy-ui-and-hosted-gate`), created via `/kbd-new-phase` with an operator-signed successor run, because `htmx-prototypes-and-ipfs-deploy` is CLOSED. Its adopted contract carries the scenarios above. `reflection.md` of the closed phase is corrected as part of REFL-1 (documentation-only).

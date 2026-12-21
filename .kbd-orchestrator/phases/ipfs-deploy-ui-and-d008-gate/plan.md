# Plan — ipfs-deploy-ui-and-d008-gate

Contract: `adopted-contract.json` (digest `4b60f966350d5b3ec14197c2aae60149f500983836fa9b74ff787f92d5c48f08`). VLBV: implement the whole increment without running generated code, then run one B4 boundary.

## Changes (ordered)

1. **ipfs-daemon-url-errors**: URL derivation (bare host default, `/api/v0` appended when no path), request timeouts (30 s connect/first byte, 10 min overall), `IPFS_UNREACHABLE` and `IPFS_PIN_FAILED`, codes registered in `packages/contracts/src/errors.ts`, `od` parity (URL set/read, codes, IPNS warning). Scenarios: URL-1, ERR-2, ERR-3, CLI-1, SEC-1.
2. **d008-surface-gate**: `packages/contracts` `DeploymentSurface`, `Principal` and `resolveCapabilities` for `deploy.ipfs`. The daemon resolves `OD_DEPLOYMENT_SURFACE` once (unknown → refuse start), checks the gate secret `OD_GATE_SHARED_SECRET` with `X-Flint-User-Id`, and enforces it on IPFS deploy, config writes and import-env. Scenarios: D008-1.
3. **ipfs-share-ui**: a top-level Deploy to IPFS action; settings with Reset to default; indeterminate progress with elapsed time; result with copy buttons; IPNS warning with Retry IPNS; localized errors with focus handling; 19 locales. Routed through prometheus-ui-ux. Scenarios: SHARE-1, I18N-1, UX-1, UI-DESK-1, UI-WEB-1, ERR-1.
4. **tests-authored**: new and extended tests named in the contract (authored now, executed at B4).
5. **boundary-and-records**: packaged build and install, live runs, TPL-1R, GW-1, SEC-1, prometheus-ui-review, reflection and decision-log corrections. Scenarios: TPL-1R, GW-1, REG-1, REFL-1.

# Shared interface brief — ipfs-deploy-ui-and-d008-gate

Read first: .kbd-orchestrator/goals/finish-htmx-ipfs-deploy/SPEC.md (approved) and .kbd-orchestrator/phases/ipfs-deploy-ui-and-d008-gate/adopted-contract.json (scenarios). Repo rules: AGENTS.md (root + apps/ + packages/ + the touched package's AGENTS.md).

## VLBV rule (MANDATORY)
Implement statically. Do NOT run tests, builds, typecheck, lint, or pnpm guard, and do not start the app. Use reading and editor diagnostics only. All execution happens once at the B4 boundary, run by the orchestrator. Do not commit. Do not touch files owned by the other agent.

## Ownership
- Agent SERVER owns: packages/contracts/**, apps/daemon/**, and their tests.
- Agent UI owns: apps/web/**, packages/components/** if a primitive is needed, and their tests.

## Fixed contract (both agents code against this)
1. `packages/contracts` exports (from its public index):
   - `DEFAULT_IPFS_RPC_URL = 'https://rpc.prometheusags.ai'` (bare host, the operator-chosen default).
   - `ipfsRpcApiBase(rpcUrl: string): string`: a pure function. It returns `<origin>/api/v0` when the URL path is empty or `/`, and the URL without a trailing slash otherwise. No URL validation (the daemon validates).
   - In `API_ERROR_CODES` (packages/contracts/src/errors.ts): `IPFS_AUTH_FAILED`, `IPFS_RPC_URL_INVALID`, `IPFS_UNREACHABLE`, `IPFS_PIN_FAILED`, `IPFS_DEPLOY_SIGN_IN_REQUIRED`.
   - D-008 slice: `type DeploymentSurface = 'desktop' | 'web'`; `type Principal = { kind: 'local' } | { kind: 'member'; userId: string } | { kind: 'anonymous' }`; `type Capability = 'deploy.ipfs'`; `resolveCapabilities(surface, principal): ReadonlySet<Capability>`, where desktop + any principal → {deploy.ipfs}, web + member → {deploy.ipfs}, and web + local/anonymous → {}. Also `parseDeploymentSurface(raw: string | undefined): DeploymentSurface | null`, which returns 'desktop' for undefined or empty and null for an unknown value. Pure TS, no Node or browser APIs.
2. Daemon HTTP behaviour (existing routes, shapes unchanged):
   - Config GET `/api/deploy/config?providerId=ipfs-kubo` returns `rpcUrl` as saved. A fresh config's default is `DEFAULT_IPFS_RPC_URL` (bare). `passwordMask` is unchanged.
   - Deploy errors use the existing error envelope with `code` ∈ {IPFS_AUTH_FAILED (HTTP 400, existing), IPFS_RPC_URL_INVALID (400), IPFS_UNREACHABLE (502), IPFS_PIN_FAILED (502), IPFS_DEPLOY_SIGN_IN_REQUIRED (403)}.
   - An IPNS publish failure stays a SUCCESS response with `providerMetadata.ipnsError` (existing).
   - On surface `web` without a gate-verified member, the daemon returns 403 `IPFS_DEPLOY_SIGN_IN_REQUIRED` for: IPFS deploy, IPFS config PUT, and import-env. It makes no request to the node.
3. UI behaviour: see SPEC BR-1..BR-9 and scenarios SHARE-1, I18N-1, UX-1, ERR-1..3, URL-1 (UI part).

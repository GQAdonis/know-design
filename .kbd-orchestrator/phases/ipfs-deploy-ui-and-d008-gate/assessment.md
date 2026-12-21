# Assessment — ipfs-deploy-ui-and-d008-gate

The evidence baseline in SPEC.md is the assessment. Two independent reviews (spec-review-1 FAIL, spec-review-2 PASS) verified its source claims.

Gaps to close:
1. IPFS appears only inside "More sharing options" (`FileViewer.tsx:17952`).
2. Unreachable-node and pin failures return an uncoded 502, and requests have no timeout (`ipfs.ts:315-333`).
3. The RPC URL default is `…/api/v0`. The operator wants the bare host `https://rpc.prometheusags.ai` as default, still configurable.
4. Results have no copy buttons, and the IPNS warning is shown only as status text.
5. D-008 has no mechanism: no `OD_DEPLOYMENT_SURFACE` and no principal.
6. `reflection.md` misstates TPL-1. Pre-merge evidence is stale-sourced.

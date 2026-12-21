# Goals — ipfs-deploy-ui-and-d008-gate

Spec of record: `.kbd-orchestrator/goals/finish-htmx-ipfs-deploy/SPEC.md` (approved by the operator 2026-12-18).

- IPFS deploy is a visible top-level Share action that works in the packaged KnowDesign desktop app and the web UI: configurable RPC URL (default https://rpc.prometheusags.ai), credentials with shell import, honest progress, CID/gateway/IPNS results with copy, localized errors for bad credentials, unreachable node and failed pin, all 19 locales; password never returned
- D-008 option A: OD_DEPLOYMENT_SURFACE + contracts Principal/resolveCapabilities slice for deploy.ipfs; web surface requires a gate-verified member, desktop and od CLI unaffected; decision recorded in decision-log.md
- Re-confirm TPL-1 on the post-merge packaged build and correct the closed phase reflection so goals 1-6 are MET with evidence

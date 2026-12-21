# Derived method context

Method: VLBV (pack-default); phase: ipfs-deploy-ui-and-d008-gate; revision: 620; status: RESOLVED_REFERENCES.

This is a recovery index, not execution permission. Resolve current canonical decisions and contract before dependent action.

```json
{
  "schemaVersion": 1,
  "kind": "kbd.derived-method-context",
  "generatedAt": "2026-12-21T16:52:43.155Z",
  "authority": "derived-read-only-index; canonical signed decisions, phase binding, contract and governing host policy remain authority",
  "projectId": "a8c368f8-482a-4e04-80fc-3bca9a14e864",
  "runId": "deploy-web-to-knowme-k8s-20260914T102437Z",
  "phaseId": "ipfs-deploy-ui-and-d008-gate",
  "sourceRevision": 620,
  "phaseDirectory": ".kbd-orchestrator/phases/ipfs-deploy-ui-and-d008-gate",
  "contract": {
    "path": ".kbd-orchestrator/phases/ipfs-deploy-ui-and-d008-gate/adopted-contract.json",
    "observation": "observed",
    "sha256": "78e6446d1948c4512e0c0e8a8d69fa7f3f2e7b869436a179f5651bd7c8e020b0",
    "contractDigest": "376269ea810cda23147de1e708653fb817092fe05e9e131f16b1ad586bbfee0c",
    "binding": {
      "contractPath": ".kbd-orchestrator/phases/ipfs-deploy-ui-and-d008-gate/adopted-contract.json",
      "contractDigest": "376269ea810cda23147de1e708653fb817092fe05e9e131f16b1ad586bbfee0c",
      "scenarioDigests": {
        "CLI-1": "9f661b5a76e74c0605be6baff6b62f0920b3fce65fa78d604e65984c91e066e7",
        "D008-1": "14330aa4a4aa2cd4465832921fb28dc260203a7072fde8ab6bd3ec1711650baa",
        "ERR-1": "90087a2b1d84583e126b8c6f420f720679cdcfc9bda4d83a386bf5792f66e79d",
        "ERR-2": "740c7d16d9d548ce04199148ecb72927985c9b70def77a832a49cc16b59e968a",
        "ERR-3": "3e2806dc6278c20224711592e75ed16b1140644a41e6b5eb4d5efae3fb840ca6",
        "GW-1": "e61f94afd0f28a79cb730e64315c570b50990b3850d708f5d57e1a97b57c7849",
        "I18N-1": "2d488aee8c0dba2d6735aeb84130f675bd05479c91c2172115f7f33b0b0714b1",
        "IPNS-1": "cd51838ea60518e78d686cc27994125cc8d40a32963a2a136ccad2facb4dce0a",
        "OG-1": "e448782989ea7c6e8861b03f8379de0c928a02063fa8ee3199b3309f07f956c4",
        "REFL-1": "c2d04af49bd7ec56b43d723639e72860779b800b6dfffd13be76c38b8400e756",
        "REG-1": "23cb5005caf2b81189f6b8d57967cc755d993d965b80a1c135752d2d15ff6e9b",
        "SEC-1": "e5e35a971a9d7a8b107bdab05872d773a92503cd4c6edb79fbcfbaaf45e0fede",
        "SHARE-1": "5e2883a21f157b33d6214724b45cc4c87e764db55bca89b354f4bb3b8fe2b4bf",
        "TPL-R-1": "34b2a405f72879dfdfd58acc5d450e2eed91e0463a2ab54cf7d09ba819925cd4",
        "UI-DESK-1": "5d27e5ad2e4a14d72cdf8dc4e592a0f06d88ec989c581432f1565f13a997c9ec",
        "UI-WEB-1": "e28e7dbe42910b5d768f0236dad114b15216f1a311544e1d5995bed838b5a486",
        "URL-1": "e8c38e2c6b84528e75246d69bf2ef56b4210cfc340519f2aeaaa485597ca1f31",
        "UX-1": "1021fe727a210690160691cce4e55a23cb1d97e7802b83ff856ac73666881aa1"
      },
      "planRevision": 7,
      "adoptionDecisionId": "contract-adoption-ipfs-deploy-ui-and-d008-gate-376269ea",
      "bindingRevision": 2,
      "amendedScenarios": [
        "CLI-1",
        "D008-1",
        "ERR-1",
        "ERR-2",
        "ERR-3",
        "GW-1",
        "I18N-1",
        "IPNS-1",
        "OG-1",
        "REFL-1",
        "REG-1",
        "SEC-1",
        "SHARE-1",
        "TPL-R-1",
        "UI-DESK-1",
        "UI-WEB-1",
        "URL-1",
        "UX-1"
      ],
      "authority": {
        "manifestRaw": "{\"action\":\"amend-contract\",\"approver\":\"travis@tribehealthsolutions.com\",\"contractPath\":\".kbd-orchestrator/phases/ipfs-deploy-ui-and-d008-gate/adopted-contract.json\",\"kind\":\"kbd.scope-authority\",\"namespace\":\"prometheus-kbd-scope-amendment\",\"newContractDigest\":\"376269ea810cda23147de1e708653fb817092fe05e9e131f16b1ad586bbfee0c\",\"nonce\":\"9179c5be287500b710ea7662371f63b8\",\"phaseId\":\"ipfs-deploy-ui-and-d008-gate\",\"previousContractDigest\":\"4b60f966350d5b3ec14197c2aae60149f500983836fa9b74ff787f92d5c48f08\",\"projectId\":\"a8c368f8-482a-4e04-80fc-3bca9a14e864\",\"reason\":\"Add the post-contract scope (link preview, 2-minute IPNS wait, IPFS dialog fixes) and B5 repairs 2-4; raise budgets.repairAttempts from 3 to 4 (owner approval 2026-12-20); set budgets.firstRunFailures to 3 (GW-1, TPL-1R and UX-1 failed their first run); add ownerTask, fixtures and budgets.tokenFallback; rename TPL-1R to TPL-R-1 to satisfy the scenario-id rule; add releaseClaim.currentCapabilities and status.implementationComplete=true (required by adoption)\",\"runId\":\"deploy-web-to-knowme-k8s-20260914T102437Z\",\"scenarioChanges\":{\"added\":[\"IPNS-1\",\"OG-1\",\"TPL-R-1\"],\"modified\":[\"CLI-1\",\"D008-1\",\"ERR-1\",\"ERR-2\",\"ERR-3\",\"GW-1\",\"I18N-1\",\"REFL-1\",\"REG-1\",\"SEC-1\",\"SHARE-1\",\"UI-DESK-1\",\"UI-WEB-1\",\"URL-1\",\"UX-1\"],\"removed\":[\"TPL-1R\"]},\"schemaVersion\":\"1\",\"timestamp\":\"2026-12-21T16:44:37Z\"}",
        "manifestSha256": "d896d830d224bad939eb70750e8f1024f8303fdf2e45062661db413115bb4ff3",
        "signature": "-----BEGIN SSH SIGNATURE-----\nU1NIU0lHAAAAAQAAADMAAAALc3NoLWVkMjU1MTkAAAAgsgqOvzJMpDfEY0CKRyfxixLl97\nUxT+bg/r6Jl4BBHFcAAAAecHJvbWV0aGV1cy1rYmQtc2NvcGUtYW1lbmRtZW50AAAAAAAA\nAAZzaGE1MTIAAABTAAAAC3NzaC1lZDI1NTE5AAAAQPzVA5WptUTLBDUfuG/htwqCi598Rd\nvBmZoqLMmKhnhbN6qgZxP+6cXE4rAI5ott6Ny9QyIyL8Mpjf22l+lK8gc=\n-----END SSH SIGNATURE-----\n",
        "approver": "travis@tribehealthsolutions.com",
        "namespace": "prometheus-kbd-scope-amendment",
        "allowedSignersSha256": "4c32adefb70e281e6c78f3ecb562088ef82209c54a9a01b1ed630ba3ed78a573"
      }
    },
    "identity": {
      "projectId": "a8c368f8-482a-4e04-80fc-3bca9a14e864",
      "runId": "deploy-web-to-knowme-k8s-20260914T102437Z",
      "phaseId": "ipfs-deploy-ui-and-d008-gate",
      "planRevision": 7,
      "contractDigest": "376269ea810cda23147de1e708653fb817092fe05e9e131f16b1ad586bbfee0c"
    }
  },
  "selectedMethod": "VLBV",
  "methodSource": "pack-default",
  "deviation": null,
  "methodDecision": null,
  "retiredMethods": [],
  "references": [],
  "includedValue": [
    "Top-level Deploy to IPFS share action with settings, progress, results with copy, localized errors",
    "Configurable RPC URL with bare-host default and /api/v0 derivation",
    "Daemon request timeouts and error codes IPFS_UNREACHABLE, IPFS_PIN_FAILED; codes registered in contracts",
    "D-008 option A: OD_DEPLOYMENT_SURFACE, Principal/resolveCapabilities slice for deploy.ipfs, gate shared secret",
    "od CLI parity: URL setting, error codes, IPNS warning",
    "TPL-1 re-confirmation and phase record corrections",
    "Post-contract (owner request 2026-12-18): optional link preview for IPFS deploys (1200x630 screenshot plus OpenGraph tags), UI checkbox and od deploy --opengraph",
    "Post-contract (owner request 2026-12-18): IPNS name/publish waits up to the 2-minute call budget",
    "Post-contract (owner request 2026-12-18): IPFS dialog fixes (checkbox styling, Vercel team fields hidden for IPFS)",
    "B5 repair 2 (2026-12-20): deploy ignores references holding an unrendered {{placeholder}}",
    "B5 repair 3 (2026-12-20): keyboard focus stays inside the IPFS dialog (open, deploy, error, close), provider locked during an IPFS deploy, check mark not mirrored in RTL",
    "B5 repair 4 (2026-12-20, owner-authorized budget increase from 3 to 4): keyboard focus moves to the new panel heading when Edit settings, Back to deploy or Save replaces the panel in the IPFS dialog"
  ],
  "exclusions": [
    "Full identity-and-collaboration (Kratos/flint-gate deployment, owner scoping)",
    "Vercel/Cloudflare placement changes",
    "Merging external skill PRs",
    "Chromium LNA limit for sandboxed previews on loopback in external browsers"
  ],
  "stage": "execute",
  "stageAuthority": {
    "operations": [
      "author agreed production without generated-code verification"
    ],
    "implementationComplete": true,
    "verificationAuthority": "separately authorized whole-value-phase boundary required; this index grants none",
    "executableTestAuthoring": "governed by host policy; where that policy is production-first, defer until the complete agreed production work"
  },
  "governingInstructions": [
    {
      "path": "AGENTS.md",
      "observation": "observed",
      "sha256": "9584b9dc7d863771d8c69233bfd63c66856965c09c8c8d4238228bce01cde4d8"
    },
    {
      "path": "CLAUDE.md",
      "observation": "observed",
      "sha256": "336cc4fbf19beaada7ccf9986414fa91851a8d7a07dfb3ccbe800a69eed0ab49"
    },
    {
      "path": ".kbd-orchestrator/constraints.md",
      "observation": "observed",
      "sha256": "64541c10b264a6e45174a77ae556a0978c81d7e134aba7d4cdab026662dce77c"
    }
  ],
  "effectiveRules": {
    "harness": null,
    "profile": "not-found",
    "files": [
      "AGENTS.md",
      "CLAUDE.md",
      ".kbd-orchestrator/constraints.md"
    ],
    "shadowing": null
  },
  "policyConflicts": [],
  "candidateAndEvidence": {
    "freshness": "Evidence is keyed by contract digest, HEAD at the boundary and the Kubo RPC host. Only evidence whose key changed is invalidated.",
    "paths": [
      "review/boundary-<date>/README.md with commands, exit codes, CIDs, IPNS name, status tables, screenshots"
    ]
  },
  "budgets": {
    "adopted": {
      "timeMinutes": 900,
      "toolCalls": 900,
      "repairAttempts": 4,
      "noProgressLimit": 3,
      "tokenBudget": "UNKNOWN",
      "exhaustion": "checkpoint + BLOCKED; never silent PASS.",
      "tokenFallback": "Token usage is not metered on the operator subscription; timeMinutes and toolCalls govern.",
      "firstRunFailures": 3
    },
    "consumption": {
      "noProgress": 0,
      "repairAttempts": 4,
      "timeMinutes": 700,
      "toolCalls": 650
    }
  },
  "unresolved": {
    "boundaryObligations": {
      "phase:htmx-prototypes-and-ipfs-deploy": {
        "key": "phase:htmx-prototypes-and-ipfs-deploy",
        "receiptId": "e7b7437a25bac590111168d85c83ee20fb0da3415a76c38d7052b9ab763686b2",
        "boundary": "phase",
        "subject": "htmx-prototypes-and-ipfs-deploy",
        "sourceRevision": 386,
        "exactSignal": "Starting phase 3 out of 3: htmx-prototypes-and-ipfs-deploy"
      },
      "phase:knowdesign-brand::hosted-publish-and-review": {
        "key": "phase:knowdesign-brand::hosted-publish-and-review",
        "receiptId": "d7b78b773ec0c6feda3cdc0828faa3a91acc6825823ad2419b34040d24f2baea",
        "boundary": "phase",
        "subject": "knowdesign-brand::hosted-publish-and-review",
        "sourceRevision": 348,
        "exactSignal": "Starting phase 1 out of 1: hosted-publish-and-review"
      }
    },
    "blockers": [],
    "instruction": "Unknown side effects require reconciliation before retry, not a fresh attempt assumption."
  },
  "preserve": [
    "latest non-superseded method decision and retiredMethods; old commands/memory are context only",
    "original contract snapshots, evidence and source/build/configuration/fixture/assertion identity",
    "all budget consumption/high-water marks, including UNKNOWN prior usage; never reset on recovery",
    "unresolved effects and cleanup/receipt obligations; reconcile uncertain effects before retry"
  ],
  "hostCapabilities": {
    "platform": "darwin",
    "nodeVersion": "v24.21.0",
    "observedInterfaces": [
      "canonical status",
      "typed phase disposition",
      "project-owned file identity"
    ],
    "executionInterception": "not provided by this helper",
    "commandInventoryIsPermission": false
  },
  "control": {
    "mode": "instruction-only",
    "observed": [
      "canonical references and file identities"
    ],
    "enforced": [
      "only named existing signed runtime mutations; no generic shell/tool interception claimed"
    ],
    "unsupported": [
      "universal model obedience or arbitrary tool interception"
    ]
  },
  "status": "RESOLVED_REFERENCES",
  "blockers": []
}
```

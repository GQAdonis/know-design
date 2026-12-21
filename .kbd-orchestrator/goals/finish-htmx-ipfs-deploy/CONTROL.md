# Goal Control — Finish htmx-prototypes-and-ipfs-deploy so every phase goal is fully met in the shipped KnowDesign product. (1) Deploy to IPFS from the UI is easy to find and fully works in BOTH the packaged KnowDesign desktop app and the web UI. Make 'Deploy to IPFS' a visible Share action, not one buried under 'More sharing options'. The IPFS settings take the RPC URL (https://rpc.prometheusags.ai) plus a username and password, with one-click import of IPFS_RPC_USER and IPFS_RPC_PASSWORD from the login shell. Show progress, then the CID, gateway link and optional per-project IPNS name, each with a copy button. Show clear messages for bad credentials, a node that can't be reached, and failed pins. All 19 languages. The password is never sent back to the browser. (2) D-008: IPFS deploy on the hosted web surface needs a signed-in member; the local desktop app and the od CLI do not. Implement it through the deployment-surface mechanism and record the decision in decision-log.md. (3) Confirm TPL-1 against the current build: a real htmx-alpine-prototype generation in the packaged app gives a working od-mock prototype and a valid od-prototype.json, and reflection.md is corrected to say so. Route the UI work through prometheus-ui-ux and finish with prometheus-ui-review.

- owner: kbd
- tool: claude-code
- mode: native-goal-supervised
- native_goal_supported: true
- evaluator_mode: native-goal+position-stop-gate
- stop_guard: position-stop-gate
- decision_source: kbd-goal-check (portable)

## Invariants

1. KBD owns the durable state in `.kbd-orchestrator/goals/finish-htmx-ipfs-deploy/`.
2. Run the installed kbd-goal-check before scheduling a turn and on resume.
   Print its output in the transcript, including canonical readiness.
3. CONTINUE authorizes only its named action. PASS ends a satisfied goal. STOP
   ends the session and preserves the reason, owner, and required decision.
4. If the controller cannot express both terminal outcomes, use the current
   session directly. Only separately granted owner authority can open a repair.

## Resume

- resume command: `/kbd-goal --resume finish-htmx-ipfs-deploy`
- state file: `.kbd-orchestrator/goals/finish-htmx-ipfs-deploy/STATE.md`
- durable handoff: the checker's `record` field

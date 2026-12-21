---
type: SessionRecord
id: karpathy-session-27cdd05476148f14
title: Karpathy session 27cdd0547614
tags:
- karpathy
- session-learning
sources:
- resource: session:30ccc26a-bebd-401f-bb8a-30cfbdfd0f87
generated:
  by: pk/1.11.0
  at: 2026-12-05T14:02:29.441556+00:00
created_at: 2026-12-05T14:02:29.441556+00:00
updated_at: 2026-12-05T14:02:29.441556+00:00
revision: 0
---

## Delta

<od-done key="d1bf4053d14181e7"/>

I've redesigned the ASSET Validation Intelligence prototype as a calmer three-part workspace modelled on Codex desktop. The evidence flow and the rev B refusal behave as before.

I ran a scripted check in a browser and all 21 checks passed:
- **Happy path:** open the case, locate DQ17 → U14 pad B7, link the SourcePoint traces, compare the evidence, host review with all three citations, then the receipt and the copied recap.
- **Rev B:** the join is refused, the board highlight is removed and you can't continue to compare or review. Restoring rev C links everything again.
- **Web pane tools:** the tool pages register their tools, and a tool call is answered in the conversation.
- **Layout:** nothing scrolls sideways at 1024, 768 or 375 px, and the right pane becomes a full-height sheet on a phone.
- **Clean run:** no JavaScript errors and no network requests.

**What changed**
- **Left sidebar:** cases and installed modules, like the Codex sidebar. The other cases are placeholders without evidence. Settings holds light/dark theme, the bundle details and Reset.
- **Centre conversation:** the case reads as a short thread. Each step is one card with one main button, and finished steps fold into a single line. Suggestion buttons sit above the message box, and a **Fixture** picker in the message box switches between rev C and the wrong rev B.
- **The message box is scripted.** It recognises a few phrases ("why was it refused?", "what is still unknown?", "ask the SourcePoint page for its trace window") and answers from the saved records. It doesn't call any AI model.
- **Right pane** (resizable, expandable, closable):
  - **Artifact:** the board, the side-by-side evidence view with its timeline, and the receipt.
  - **Web:** a locked-down frame that hosts two simulated tool pages, a ScanWorks result viewer and a SourcePoint trace viewer. A WebMCP badge lists the tools each page offers, with Run buttons, and every call shows up in the conversation. Clicking a citation opens that record here.
  - **Document:** the conformance mapping, how the module fits the host, the manifest, lock and handoff schema, and the case records.
- **The in-app presenter guide is gone.** It was removed under the plan's no-demo-controls rule, so you'll need to walk people through from your own notes.

**Limits to know about**
- **WebMCP is a local stand-in.** Browsers don't ship the real interface (`navigator.modelContext`) yet. The pages are written against the draft shape and would also register with a real one if a browser provided it.
- **The Web pane only shows the two bundled pages.** Pages from the internet would need a real server and permission settings, which this offline prototype doesn't have.
- **Two build steps.** In Chromium, a locked-down frame opened straight from a file can't load neighbouring files. So each tool page is built as a single self-contained file from its source in `web/src/`, and a second script copies the documents into the page for the Document tab. If the fixtures or documents change, rerun `tools/build-web.py` and `tools/build-docs.py`.
- **The README's "Product-owner review" and "Visual walkthrough" sections still describe the old layout**, including the presenter guide. They came from an earlier edit outside this session and I didn't rewrite them. The README's other sections and the conformance file are updated.

Files are in `prototypes/asset-validation-intelligence-praxis/`:
- index.html
- assets/app.js
- assets/app.css
- assets/webmcp-mock.js
- assets/docs.js
- web/scanworks-result.html
- web/sourcepoint-trace.html
- web/src/
- tools/build-web.py
- tools/build-docs.py

<od-next key="d1bf4053d14181e7" value="Add a third web page for the lab bench queue with its own WebMCP tools"/>
<od-next key="d1bf4053d14181e7" value="Tune the dark theme so the board and timeline match the light theme's polish"/>
<od-next key="d1bf4053d14181e7" value="Rewrite the README walkthrough sections for the new

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 30ccc26a-bebd-401f-bb8a-30cfbdfd0f87
- Captured: 2026-12-05T14:02:25.092689Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- .kimi-code/skills/openspec-apply-change/SKILL.md
- .kimi-code/skills/openspec-archive-change/SKILL.md
- .kimi-code/skills/openspec-bulk-archive-change/SKILL.md
- .kimi-code/skills/openspec-continue-change/SKILL.md
- .kimi-code/skills/openspec-explore/SKILL.md
- .kimi-code/skills/openspec-ff-change/SKILL.md
- .kimi-code/skills/openspec-new-change/SKILL.md
- .kimi-code/skills/openspec-onboard/SKILL.md
- .kimi-code/skills/openspec-propose/SKILL.md
- .kimi-code/skills/openspec-sync-specs/SKILL.md
- .kimi-code/skills/openspec-update-change/SKILL.md
- .kimi-code/skills/openspec-verify-change/SKILL.md

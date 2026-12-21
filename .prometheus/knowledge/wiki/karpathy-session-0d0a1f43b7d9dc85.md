---
type: SessionRecord
id: karpathy-session-0d0a1f43b7d9dc85
title: Karpathy session 0d0a1f43b7d9
tags:
- karpathy
- session-learning
sources:
- resource: session:9e1b353f-b354-4c8a-afa6-0f1b443bbd96
generated:
  by: pk/1.11.0
  at: 2026-11-18T19:21:22.286450+00:00
created_at: 2026-11-18T19:21:22.286450+00:00
updated_at: 2026-11-18T19:21:22.286450+00:00
revision: 0
---

## Delta

I've read both sources. The spec (working edition 0.3, 18 Nov) and the brand guide correct the earlier build in four places:

- **Workflow:** the earlier build had none from the client. The spec now defines it.
- **Brand colours:** the primary is red **#BE1E2D**. The orange I used, #C74300, is only the accent and hover colour.
- **Logo:** the guide supplies its own source logo.
- **Typefaces:** headings are Droid Serif, approximated with Georgia, and body text is Arial/Helvetica, not Bodoni and Inter.

## Plan: rebuild KnowLaw around the spec's onboarding slice

**What you'll get**, all in the same `know-law` folder:

1. **`index.html`, the rebuilt prototype.** Synthetic data, no live writes, nothing published. Every screen carries a "Prototype · simulated" label.
2. **`docs/praxis-retrieval-evidence.md`, rewritten.** It will cite the spec (FR-01–FR-12, §11) and the brand guide as the requirements, not assumptions. It maps each requirement and B01–B16 scenario to the screen that shows it, and keeps the Praxis retrieval record.
3. **`docs/validation.md`, plus screenshots.** I'll capture 390, 768 and 1440 px, walk each scenario in a real browser, and record pass, fail or not exercised for each. No unit tests.
4. **`od-prototype.json` and `assets/credits.json`, updated.** These cover the new routes and entities, and the brand guide's logo.

**The main flow, one engagement moving through stages:**

1. **Intake.** The source text sits beside the structured fields, and each value shows where it came from. Client, contact, invoice recipient and adverse parties are kept separate. Low-confidence values stay unresolved. A duplicate-client candidate must be confirmed as reuse or distinct; it is never merged on name alone.
2. **Approved engagement.** The attorney picks a template version (transactional or trial variant). The engagement canvas shows each field next to its source and highlights any departure from the template. The attorney then approves the engagement.
3. **Signed engagement.** Signing is a separate, explicit step, and the canvas shows the signed version. The signed letter is shown as stored in SharePoint/OneDrive, with its item ID, version and link.
4. **Review effects.** Each LeanLaw write is listed for a person to approve or reject:
   - Reuse or create the client.
   - Create the matter, with its numbering policy.
   - A **conditional fixed-fee charge**, if one was agreed.

   The matter's **billing type is a separate field and stays Hourly by default, so time tracking stays on.** The fee charge never switches it. The approval is tied to the exact values shown, so changing the fee or destination afterwards voids it and requires a fresh review.
5. **Progress and readback.** Each step shows its own receipt (prepared, awaiting decision, executing, confirmed, failed or uncertain), then a readback of the client, matter and fee as LeanLaw would report them.
6. **Recovery.** One scenario has the matter step time out. It shows as *uncertain*; you reconcile it and resume with the already-confirmed client, without creating a duplicate.

**Ownership is shown, not implied.** LeanLaw owns clients, matters, time and billing. SharePoint/OneDrive owns documents. KnowLaw only prepares, asks and records.

**Separate gates.** Five distinct checks, each with its own status and its own failure message, which you can switch on or off in Settings to show the flow failing closed:
- LeanLaw operator sign-in
- the agent's firm-level permission
- sandbox readiness
- Microsoft document access
- human approval

**Matters I worked on (report).**
- **Selection:** pick a synthetic timekeeper. The list of matters comes from that person's recorded work (including year-old work), not from assignment. Each matter appears once, however many time entries it has.
- **Invoices and payments:** shown per matter, with the person's own contribution kept separate from the matter's total.
- **Labelled uncertainty:**
  - A mixed-matter invoice is marked "allocation 

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 9e1b353f-b354-4c8a-afa6-0f1b443bbd96
- Captured: 2026-11-18T19:20:44.612183Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

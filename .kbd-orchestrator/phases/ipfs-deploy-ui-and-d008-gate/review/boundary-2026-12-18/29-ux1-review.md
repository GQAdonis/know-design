# UX-1 independent UI review — 2026-12-20

Reviewer: separate read-only context (a11y reviewer agent). Verdict: BLOCK.

## Blocking
1. Focus is lost to BODY when Deploy is pressed and after a retryable error. apps/web/src/components/share/IpfsDeployFlow.tsx:140-158, 173-183. While deploying, every focusable control including the pressed button is disabled; only success (82-86) and the credentials error (90-92) move focus. Retry unmounts when pressed. The dialog has no focus trap, so the next Tab lands behind the modal. WCAG 2.4.3.
2. Opening the dialog does not move focus into it and closing does not return it. apps/web/src/components/FileViewer.tsx ~15048 (openDeployModal) and ~19034 (dialog div). The dialog is role=dialog aria-modal=true without aria-labelledby, initial focus, Tab containment or focus restore. The modal shell is upstream code; the IPFS entry now leads into it. WCAG 2.4.3, 4.1.2.

## Non-blocking
- Provider <select> (FileViewer.tsx ~19103) stays enabled during an IPFS deploy; changing it clears the close lock and unmounts the flow mid-deploy.
- RTL: checkmark drawn with border-inline-start/border-block-end + rotate (IpfsDeployFields.module.css:79-80, IpfsDeployFlow.module.css:83-84) renders as a chevron in ar/fa. Use physical borders.
- Copy button shows "Copied!" while its accessible name stays "Copy CID" (IpfsDeployFields.tsx:201-202). WCAG 2.5.3.
- Live regions mounted together with their text may not be announced (IpfsDeployFields.tsx:106, :268; IpfsDeployFlow.tsx:174).
- "leave blank to keep" is placeholder-only (IpfsDeployFields.tsx:146).
- Legacy Open Design light theme: amber status border 2.57:1, red 3.63:1 (text carries the meaning). KnowDesign tokens fine.
- Shared Button focus ring is 1px; IpfsShareAction uses 2px.

## Passed
Contrast AA in KnowDesign light/dark and Open Design light/dark (muted text 6.4-8.3:1, strong text 11-16:1). Target sizes. Input labels and password autocomplete. Share entry is a native button. Escape closes except during a deploy. Success focuses the result heading; credentials error focuses Edit settings. Reduced motion and easing follow AGENTS.md. All 46 fileViewer.ipfs* keys exist in 19 locales with placeholders kept. Shared primitives and CSS Modules used.

## Not checked
Real screen reader output; rendered RTL and dark-theme screenshots; .icon-spin under reduced motion; focus obscured by the footer; 400% zoom / 320px reflow; Tab order through the Share popover.

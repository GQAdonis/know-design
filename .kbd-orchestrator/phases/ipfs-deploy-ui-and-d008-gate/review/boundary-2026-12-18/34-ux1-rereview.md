# UX-1 confirmation re-review — 2026-12-20 (after B5 repair 3 of 3)

Verdict: BLOCK. Both original findings resolved; one focus-loss path of the same kind remains.

## Original findings
1. Focus lost on Deploy / retryable error: RESOLVED (IpfsDeployFlow.tsx:84-102, 175; dialog-focus.ts:23-26).
2. No initial focus, name or focus return: RESOLVED (FileViewer.tsx:8003-8017, 19053-19064; dialog-focus.ts:29-35). Provider select disabled during a deploy (19130).
RTL check mark: fixed.

## Remaining blocking defect (present before the correction, not introduced by it)
Changing view inside the flow drops focus to <body>: "Edit settings" (error alert and header), "Back to deploy" (IpfsDeployFlow.tsx:111-114, 131, 150) and Save (141-143) unmount themselves and nothing takes focus. The dialog's onKeyDown cannot recover because it does not fire with focus on <body>. WCAG 2.4.3.
Small fix: on each view change focus the new panel heading; optionally listen for Tab on the document while the dialog is open.

## Non-blocking
- Switching the provider select to IPFS moves focus from the select to the dialog.
- Other providers' dialog has no Tab containment or focus return (upstream modal, out of scope).
- Focusable selector does not skip hidden/inert elements.
- Progress line receives focus as a plain div without role or name.
- Tests do not cover Shift+Tab wrap, the all-disabled case, or focus after Edit settings / Back / Save.

## Not checked
Real browser behaviour for Tab after the focused control is removed; real screen readers; Share button mounted in every toolbar layout. Tests were not re-run by the reviewer (log read: 24 passing).

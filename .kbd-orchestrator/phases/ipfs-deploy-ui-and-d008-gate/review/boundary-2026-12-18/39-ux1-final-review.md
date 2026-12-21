# UX-1 final confirmation review — 2026-12-20 (after B5 repair 4 of 4)

Independent read-only reviewer context (code-reviewer agent). The reviewer read the code and the diff; it ran no tests, builds or browsers.

Verdict: PASS

## Previous blocker: resolved
Every view change inside the flow moves focus to the new panel heading: "Edit settings" in the header and in the error alert (openSettings -> showView('settings')), "Back to deploy" and Save success (showView('confirm')). showView sets the flag only when the view changes; the [view] effect focuses panelHeadingRef. (apps/web/src/components/share/IpfsDeployFlow.tsx:109-130, 147, 157-159)

## Paths traced without focus loss
Open, close, Tab/Shift+Tab, Deploy, success, each error kind, Retry and Retry IPNS, Save failure, switching provider away from IPFS.

## Blocking findings
None confirmed.

## Non-blocking findings
1. Import from shell, and Save when the view does not change (IpfsDeployFields.tsx:102, 161): the clicked button is disabled while busy and nothing refocuses it. In engines that blur a focused element when it becomes disabled, focus would land on <body>. Not verified in a real browser. Cheap fix: aria-disabled or refocus in finally.
2. Switching the provider select to IPFS by keyboard moves focus from the select to the dialog container (FileViewer.tsx:8014).
3. A deployment with failed status and no error message leaves focus on the progress element with nothing announced.
4. Focus rings on the shared Button/Input styles, the progress element and the alert were not verified.

## Not checked
Tests, builds, browsers; the two 36* logs; shared Button/Input focus styles; the UX-1 test bodies.

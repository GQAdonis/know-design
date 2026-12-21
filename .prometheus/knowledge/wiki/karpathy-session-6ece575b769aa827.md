---
type: SessionRecord
id: karpathy-session-6ece575b769aa827
title: Karpathy session 6ece575b769a
tags:
- karpathy
- session-learning
sources:
- resource: session:9e1b353f-b354-4c8a-afa6-0f1b443bbd96
generated:
  by: pk/1.11.0
  at: 2026-11-18T20:38:06.516219+00:00
created_at: 2026-11-18T20:38:06.516219+00:00
updated_at: 2026-11-18T20:38:06.516219+00:00
revision: 0
---

## Delta

The KnowLaw package is live on IPFS. All 46 files load from the public gateway, and the prototype works there: I opened it in a browser and it showed no errors.

**Share this link** (stable IPNS, can point to later versions):
https://ipfs.prometheusags.ai/ipns/k51qzi5uqu5djvvb9sof8r365bc0ikdt8cwf3lskudovcaerudk383c0m4bx4r/

**Fixed address of this exact version:**
https://ipfs.prometheusags.ai/ipfs/bafybeic3pfj6dxerblyzik5t6ooqklmmm7q5l3ngqgcyydqrv4dzaizrna/

**Preview image:** https://ipfs.prometheusags.ai/ipfs/bafkreibwatudmimd4i7djxd4vsx2mqfhwxdbmvhjxemsqcjttl4rideqga

**What I did, in order**
1. **Preview image:** took a 1200×630 screenshot of the prototype's home screen and uploaded it on its own.
2. **Link-preview tags:** added them to `index.html` using that image's address, so the page shows a title, description and image when shared. Its canonical address is the IPNS link above. `index.html` is the only HTML page in the package, so no other page needed tags.
3. **Upload:** sent the whole package as one directory and pinned it on your node, with the image also saved as `og-image.png` in the package. Pages, styles, scripts, logo, screenshots and documents all resolve from the one address.
4. **IPNS name:** created a new name, `knowlaw-fulton-jeang`, and pointed it at the directory. Your existing know-meet name was not touched.

**Redaction, as you chose.** The published evidence file is marked "public redacted copy". It omits the specification's text, its Drive location and the Praxis excerpts; requirement IDs and memory record IDs are kept. I also changed local folder paths in the published walkthrough script to relative ones. The full, unredacted versions remain only in this project.

**Changed in the project:** `docs/design/index.html` now carries the same preview tags, and `docs/design/og-image.png` was added.

**Worth knowing**
- **Logo:** the published package includes the Fulton Jeang logo, which the firm hasn't yet approved for use.
- **Search indexing:** the page asks search engines not to index it. That doesn't block link previews.
- **Credentials:** my first upload attempt was rejected because loading your whole `~/.bash_profile` leaves the credentials empty. Loading just the two credential lines fixed it, and I've noted that for future uploads.

## Root Cause

No explicit root-cause section was captured; preserve this as a session record, not an inferred diagnosis.

## Corrective Actions

Review and promote only reusable findings.

## Session Metadata

- Harness: claude-code
- Session: 9e1b353f-b354-4c8a-afa6-0f1b443bbd96
- Captured: 2026-11-18T20:37:52.483196Z
- Project: /Volumes/T7/Projects/references/open-design

## Changed Paths

- No changed paths detected.

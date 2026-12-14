# Teledenizio 0.6.22 — direct media-library URLs

Updated: 2026-12-14.

## What changed

- Settings now accept a full HTTP(S) media-library URL, while retaining the legacy `portal::…/vportal` source.
- Format detection reads the response: the observed Media24 XML shape (`<items><channel>`) or a standard grouped M3U list.
- Media24 XML category links are fetched only after the user opens a category. Records with `stream_url` play through the shared player; `adult` metadata and adult names use the existing parental PIN gate.
- M3U `group-title`/`EXTGRP` groups become browseable folders. Direct items play their listed URL.
- The source URL, OTT ID, M3U token, titles and response bodies are never written to diagnostics.
- The app fetched the supplied index plus three same-host category documents for schema inspection. It did not request any returned stream or poster URLs, and no provider content or credential was saved in the project.

## Observed provider structure

- Index response: HTTP 200, XML, root `items`, 8 `channel` records with `title`, `description`, `logo_30x30`, `playlist_url`, and optional `adult`.
- A nested category response had 28 records with the same folder/link fields.
- One further list contained 416 playable records, each with `title`, `description`, `logo_30x30`, and `stream_url`.
- This is a VOD catalog, not XMLTV EPG. No real titles, URLs, OTT ID, or stream host are included here.

## Local checks

- `npm test`: 83 tests passed, including synthetic Media24 XML index/category/item navigation, M3U group parsing, adult-category PIN gating, and source URL/token redaction.
- Unsigned WGT: `build/teledenizio-0.6.22-local.wgt` (39 entries, metadata version 0.6.22).
- These tests do not prove browser CORS access, remote playback, or Samsung TV behavior.

## Next test

In the existing local browser app, paste the full Media24 URL from the user's account into **Settings → Media Library** and save. Check that the shortcut appears, open a category, then try one item. If the browser blocks the request, use the local diagnostic entry; it must not include the URL or OTT ID. Test TV only after the local browser flow succeeds.

## Open items

- The tokenized movie M3U URL shown as a second OTT Navigator source has not been inspected or added to the app.
- CORS and remote focus behavior remain unverified in Chrome and on the Samsung TV.
- No real media item has been played from this XML source; actual browser/player codec support and stream authorization are still unknown.
- Search, series/season grouping for XML records, artwork rendering, and persistent catalog caching remain future work.
- The old VPortal endpoint still returns numeric JSON `422`; its request contract is unresolved and remains available as a separate source option.

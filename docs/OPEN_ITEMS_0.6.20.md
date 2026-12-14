# Teledenizio 0.6.20 — VPortal media library prototype

Superseded for diagnostic details by [0.6.21 notes](OPEN_ITEMS_0.6.21.md).

Updated: 2026-12-14.

## Implemented

- Settings accept the `portal::[key:…]https://…` source, retain it locally, and validate it with a VPortal JSON POST request.
- The key is sent in the request body, not the URL. Provider error bodies and credentials are not displayed or logged.
- The top-bar media icon appears only after a recognized catalog response.
- The media screen browses category/page rows and requests stream details only when a user selects an item.
- Resolved URLs are handed to the shared player. Settings contain connection status only; no catalog preview is rendered there.
- New labels are present in Russian, English, Lithuanian and Latvian.

## Local verification

- `npm test`: 76 tests passed, including mocked VPortal validation, browsing, stream resolution, credential redaction and translation coverage.
- These tests do not access the user's private portal or prove real endpoint compatibility, Samsung remote navigation, codec support, or playback stability.

## Samsung TV test checklist

1. In Settings > Media Library, enter the portal link and save. Confirm a connection status appears and the media icon becomes visible only after a successful response.
2. Open the media icon, enter a category and page through available items. Confirm settings never show a catalog preview.
3. Select a playable item and confirm the shared player starts it; use Back to return to the previous screen.
4. If connection or playback fails, capture the generic status and local error-console entry. Redact the portal key and any full link before sharing.

## Known limitations / follow-up

- The real Sharavoz VPortal endpoint has not been tested with the user's private link. The request contract is based on the public Open OTT Play VPortal convention and must be confirmed on-device.
- Direct requests from a normal browser may be blocked by provider CORS policy; local mocked tests bypass the network.
- Verify remote-control focus, real catalog pagination, protected URL lifetime, codecs, back navigation and memory usage on the Samsung QE65S90CATXXU.
- Search, Xtream VOD ingestion, artwork/descriptions, season/episode navigation and catalog caching are not included.

See [SHARAVOZ_MEDIA_LIBRARY_ANALYSIS.md](SHARAVOZ_MEDIA_LIBRARY_ANALYSIS.md) for the protocol research and source notes.

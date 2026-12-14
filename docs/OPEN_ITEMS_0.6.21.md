# Teledenizio 0.6.21 — media-library diagnostics

Updated: 2026-12-14.

## Finding from the user's browser test

- The UI displayed a generic connection failure and the prior media-library code did not write XHR failures to the in-app error console. This is why the user saw no useful diagnostic entry.
- A direct POST to the supplied portal endpoint, using the user-provided key, returned HTTP 200 with JSON numeric body `422`; it did not return the expected catalog object. The meaning of `422` is not documented, so this alone cannot distinguish an invalid key from a different API contract or provider-specific error.
- The user's local browser console independently confirmed the same result: `HTTP 200; JSON number response code 422`.
- The user reports that OTT Navigator works with the provider's library. The subsequent screenshot confirms it uses provider-generated XML/M3U URLs, not Teledenizio's `portal::…/vportal` source.
- The documented OTV JSON array is a media-library **file format** (`name`, `video`, `seasons`, `info`, etc.), separate from the dynamic `portal::` request/response transport. Treating a VPortal numeric response as OTV would not be correct.
- A diagnostic retry with the documented OTT Navigator User-Agent still returned numeric JSON `422`; User-Agent alone does not explain the difference.
- Screenshot now confirms two Navigator sources: a tokenized `/movie/token=…` URL on `m3u.admuspeh.my` and a Media24 XML URL shaped like `/xml/{OTT_ID}/c.xml`. Neither is the VPortal URL Teledenizio currently accepts. The Navigator XML source is a VOD library, not XMLTV EPG.
- Public Sharavoz setup references describe player-specific Media Library forms such as Xtream Codes and do not document this VPortal endpoint contract. See [Sharavoz analysis](SHARAVOZ_MEDIA_LIBRARY_ANALYSIS.md).

## 0.6.21 change

- Safe diagnostics now record HTTP status and response shape (including numeric JSON response codes), plus separate network-error and timeout events.
- No URL, portal key, response body, title, or catalog content is written to diagnostics.
- A recognizable but invalid response has a distinct localized status in RU/EN/LT/LV.

## Local verification

- `npm test`: 79 tests passed (including numeric-response, network-error, timeout and credential-redaction cases).
- The tests use mock XHR for deterministic failure paths. They do not prove provider catalog compatibility or Samsung playback.
- The separate HTML5 `NotAllowedError` entry is a browser autoplay restriction and is not the VPortal response; a browser requires playback to start from a user gesture.

## Next implementation step

Replace the single portal-only source field with support for complete provider URLs and automatic format detection. Preserve VPortal as one adapter; add direct XML and M3U media-library adapters after inspecting sanitized fixtures. The screenshot's Media24 XML is a VOD library, not XMLTV EPG. Keep OTT IDs and movie tokens out of code, logs and documentation. Verify parsers with local tests before TV playback tests.

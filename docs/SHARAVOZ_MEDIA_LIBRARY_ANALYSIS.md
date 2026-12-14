# Sharavoz Media Library / VPortal analysis

Status: direct full-URL source support added in Teledenizio 0.6.22 for the observed Media24 XML format and standard M3U; VPortal remains supported. No provider credential or private link is stored in this report.

Update 0.6.23: the catalog is now shown in the shared three-pane TV workspace. Item focus updates the details panel using available artwork/description/metadata fields; folders are still fetched on demand. Favorites (maximum 100) and Recently watched (default 10, configurable 1–100) are stored locally per device. The root catalog is fetched again whenever the user opens the media library. Real provider behavior and poster field coverage still need confirmation in the user's local browser session.

## Summary

Sharavoz exposes separate resources for live TV, EPG, and its Media Library. The Media Library is the films/series catalog; it is separate from TV catch-up/archive. Sharavoz's player setup page lists Media Library and EPG as distinct items, and says player/device-specific playlist links can carry player-compatible setup. Compatibility still depends on the player implementation.

The supplied link has this redacted shape:

```text
portal::[key:<REDACTED>]http://app.media24.cc/vportal
```

This is a **VPortal cabinet link**, not an M3U/M3U8 URL and not, by itself, the Xtream Codes setup documented for Televizo. The prefix identifies a portal-style source; the bracketed key is an access credential; the remaining HTTP URL identifies the portal service. The public Open OTT Play documentation describes a generic VPortal request/response convention, but does not establish that Sharavoz's endpoint implements it.

## Publicly documented Sharavoz setup paths

### Televizo (official Sharavoz help)

Sharavoz's current Televizo instructions say to add a separate **Xtream Codes playlist** for the Media Library. Enter the OTT ID as both username and password, paste the Media Library link shown in the Sharavoz account, and turn off **Enable Channels** before saving. The live playlist remains a separate source. The same instructions say the proper Televizo live-playlist link can set up archive and EPG automatically; for a standard M3U link, they recommend archive type Flussonic and six days. These archive instructions do not define VPortal.

### Other player-specific links

Sharavoz's general setup page separates “Playlist links”, “Media Library”, and “TV guide (EPG)”. A third-party walkthrough documents an Xtream-style Televizo configuration and an OTT Navigator-specific XML URL with an OTT ID. These are player-specific representations; they should not be assumed interchangeable with the `portal::[key:…]` VPortal cabinet link.

## What this means for Teledenizio

Teledenizio 0.6.21 puts the VPortal link field under Settings > Media Library, separate from Live TV groups, EPG and catch-up. It stores the private value locally and submits the parsed key only in a POST JSON body; it never places the credential in diagnostics or visible error details. Saving validates the source against a VPortal catalog response. Only a successful, recognized catalog response reveals the top-level icon. The portal screen renders categories and streams on demand; selecting a stream resolves its playback URL and hands it to the shared player. Settings show connection status only, without catalog previews. Existing M3U/M3U8 live-playlist settings remain separate. Failed requests now record only safe response metadata, such as HTTP status, response kind, or a numeric provider code; network failure and timeout are distinct diagnostics.

This client follows the public Open OTT Play VPortal request envelope (`app: "ott-play"`, `key`, plus request parameters) as an interoperability hypothesis. A diagnostic POST and the user's subsequent browser test both returned HTTP 200 with a JSON numeric body `422` rather than a VPortal catalog. This confirms the browser UI's previous generic status concealed useful failure detail; it does not establish whether the provider rejects the key, expects another app/request contract, or returns a provider-specific error code. Public Sharavoz setup material describes separate player-specific media-library forms (for example Xtream Codes), and does not document this VPortal endpoint contract. Browser CORS may also prevent direct requests in ordinary Chrome; actual device compatibility remains unverified.

The user reports that OTT Navigator works with the provider's library. Their screenshot showed a distinct XML URL rather than the VPortal source Teledenizio originally tried, so this does **not** establish that the VPortal key/endpoint is valid. A retry with OTT Navigator's documented default User-Agent to VPortal still returned numeric JSON `422`; User-Agent alone does not explain that response. OTV is a separate **file format**, not the `portal::…/vportal` transport: official Navigator docs describe OTV as a JSON array/file with movie or series entries. Do not parse the VPortal numeric response as an OTV catalog.

The direct XML source was inspected using bounded, same-provider GET requests. It returned HTTP 200 and `text/xml`; the root is `items` with `channel` records. The root index has 8 records, each with a title, description, logo URL, nested `playlist_url`, and an optional `adult` flag. Following a category on the same host returned another `items` index (28 records); one further nested list contained 416 playable records, each with title, description, logo and `stream_url`. The stream URLs point to a separate media host, and no stream or poster URL was requested. Credentials and all content values were excluded from output and the repository.

Teledenizio 0.6.22 accepts a complete HTTP(S) source URL, detects this Media24 XML hierarchy or a standard grouped M3U response, and retains the legacy VPortal adapter. XML category links are followed only when the user opens a category. Adult-marked categories/items invoke the existing PIN gate. Tests use synthetic fixtures; the real provider source has not yet been loaded through the app or played.

Remaining work: local-browser testing against the real URL (CORS may still block browser requests), then test navigation and stream playback in the local app before Samsung TV testing. Determine what the second tokenized movie M3U URL contains and whether the user wants it as another source. Search, richer series navigation, artwork/descriptions and catalog caching can follow.

## Current conclusion and unresolved items

- Confirmed: Sharavoz treats live playlist, EPG, archive and Media Library as distinct configuration concepts.
- Confirmed: official Sharavoz Televizo instructions use a separate Xtream Codes playlist and disable its live-channel toggle for the library.
- Confirmed: `portal::[key:…]…` matches the VPortal link convention used by third-party VPortal-capable players.
- Observed: the tested endpoint returned HTTP 200 and numeric JSON `422` for the generic VPortal request; meaning is unknown.
- Screenshot confirms OTT Navigator uses a provider-generated XML library URL and a separate tokenized movie M3U URL; neither is the VPortal source Teledenizio originally tried.
- Implemented in 0.6.20: direct VPortal catalog validation, conditional home shortcut, category/page navigation, on-demand stream resolution, and playback handoff. No catalog preview is shown in settings.
- Implemented in 0.6.21: safe error-console diagnostics for response shape/status, network failure and timeout; no response body or credential is logged.
- Implemented in 0.6.22: direct full-URL source support, Media24 `<items><channel>` parsing, category links loaded on demand, grouped M3U parsing, and parental PIN gates for adult-marked content.
- Not yet verified: compatibility with the actual Sharavoz endpoint, TV network/CORS behavior, remote focus/navigation, codecs, protected playback URLs, paging edge cases, and long-session memory use.
- Not implemented: Xtream API ingestion, persistent catalog cache, season/episode-specific UI, catalog search, artwork rendering and descriptions.
- Local unit tests use fake provider responses. They do not prove the real portal contract or Samsung TV playback.
- One authenticated diagnostic request was made to the exact endpoint supplied by the user. The credential itself is intentionally absent from the repository documentation.

## OTT Navigator screenshot finding (2026-12-14)

The screenshot shows two separate user-provided library sources in OTT Navigator:

1. A token-protected movie URL on `m3u.admuspeh.my` with a `/movie/token=…` path.
2. A Media24 XML URL shaped like `https://app.media24.cc/xml/{OTT_ID}/c.xml`.

The screenshot's OTT ID and movie token are credentials; they are deliberately omitted. The working Navigator setup shown is **not** the `portal::…/vportal` source currently accepted by Teledenizio. Sharavoz's Navigator instructions say to add a user-provided source in the `json, m3u, otv, xml` section and reload it; the Navigator-specific Media24 XML link is the movie/series library source, not XMLTV EPG. Sharavoz separately describes a second link for karaoke. [Sharavoz Navigator instructions](https://sharavoz.tv/faq?article=64), [OTT Navigator media-library docs](https://faq.ott-nav.com/features/media-library).

OTT Navigator supports user-provided library files in JSON, M3U, OTV and XML, but its public documentation does not specify the XML schema used by this provider. The `m3u.admuspeh.my/movie/token=…` source is another distinct provider export. Before 0.6.22, Teledenizio accepted only `portal::…/vportal` and POSTed a VPortal JSON request; it could not load the screenshot's direct XML/M3U sources. The old VPortal response `422` remains unexplained.

The user prefers entering the complete provider-generated URL instead of manually constructing a `portal::` wrapper. That direction was implemented in 0.6.22 for the observed Media24 XML index and grouped M3U lists. Do not treat `.xml` alone as sufficient evidence of XMLTV; Media24 VOD XML is recognized by its `items/channel` fields. Tests use synthetic fixtures and do not claim the real provider was loaded through the app.

## Sources

- [Official Sharavoz Televizo setup guide](https://sharavoz.tv/en/faq?article=63) — separate Media Library setup via Xtream Codes, OTT ID credentials and a Sharavoz-provided library link; archive/EPG instructions are separate.
- [Official Sharavoz general setup FAQ](https://sharavoz.tv/en/faq?article=74) — separates playlist, Media Library and EPG links; notes player compatibility depends on implementation.
- [Third-party Sharavoz Media Library walkthrough](https://tv-ch.ru/sharavoz-tv-media-library/) — examples for Televizo, OTT Navigator, TiviMate and OTTPlayer; useful corroboration, not an API specification.
- [Open OTT Play VPortal documentation](https://github.com/open-ott-play/ottplay-foss/blob/main/docs/m3u-vportal.md) — documents the generic `portal::[key:…]…` VPortal link convention in that open-source player. It describes that player's integration, not Sharavoz's guaranteed API contract.


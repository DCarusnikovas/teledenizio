# Sharavoz Media Library / VPortal analysis

Status: VPortal entry point started in Teledenizio 0.6.0. Catalog transport and playback are not yet implemented; no provider credentials or private links are stored in this report.

## Summary

Sharavoz exposes separate resources for live TV, EPG, and its Media Library. The Media Library is the films/series catalog; it is separate from TV catch-up/archive. Sharavoz's player setup page lists Media Library and EPG as distinct items, and says player/device-specific playlist links can carry player-compatible setup. Compatibility still depends on the player implementation.

The supplied link has this redacted shape:

```text
portal::[key:<REDACTED>]http://app.media24.cc/vportal
```

This is a **VPortal cabinet link**, not an M3U/M3U8 URL and not, by itself, the Xtream Codes setup documented for Televizo. The prefix identifies a portal-style source; the bracketed key is an access credential; the remaining HTTP URL identifies the portal service. The exact request protocol, response schema, pagination, playback resolution, and whether this exact endpoint is intended for a particular player are not specified by the public Sharavoz instructions found in this review. Do not strip the wrapper and treat the remainder as an ordinary JSON/XML endpoint without a provider/player specification.

## Publicly documented Sharavoz setup paths

### Televizo (official Sharavoz help)

Sharavoz's current Televizo instructions say to add a separate **Xtream Codes playlist** for the Media Library. Enter the OTT ID as both username and password, paste the Media Library link shown in the Sharavoz account, and turn off **Enable Channels** before saving. The live playlist remains a separate source. The same instructions say the proper Televizo live-playlist link can set up archive and EPG automatically; for a standard M3U link, they recommend archive type Flussonic and six days. These archive instructions do not define VPortal.

### Other player-specific links

Sharavoz's general setup page separates “Playlist links”, “Media Library”, and “TV guide (EPG)”. A third-party walkthrough documents an Xtream-style Televizo configuration and an OTT Navigator-specific XML URL with an OTT ID. These are player-specific representations; they should not be assumed interchangeable with the `portal::[key:…]` VPortal cabinet link.

## What this means for Teledenizio

Teledenizio 0.6.5 puts the VPortal link field under Settings > Media Library, separate from Live TV groups, EPG and catch-up. It stores the value locally and validates only the wrapper shape; it never sends the value to diagnostics. The top-level icon is hidden unless the catalog adapter explicitly marks the catalog ready. No code currently validates or loads a Sharavoz catalog, so saving a well-formed link still reports that the catalog is not connected. Existing M3U/M3U8 live-playlist settings remain separate. Pasting a VPortal link into the live-playlist field is unsupported.

The clean future design is an independent media-library provider alongside live TV:

1. Add a separate source type/provider setting (`VPortal` or `Xtream Media Library`), with its own URL and credential fields. Keep it independent of the active M3U playlist, EPG and catch-up settings.
2. Store credentials locally, mask them in the UI and diagnostics, and never write full links or authorization values to logs.
3. Implement a provider adapter only after obtaining its supported request/response contract. Parse categories, movies, series, seasons, episodes, artwork, descriptions, IDs and playback references into a provider-neutral catalog model.
4. Load categories and catalog pages asynchronously with bounded memory and cancellation; show loading/error/progress state and keep live playback usable.
5. Implement a VPortal client adapter from a verified request/response contract. Add bounded, cancellable category and catalog fetching; do not load an unbounded full catalog into TV memory.
6. Add Films/Series navigation and use the existing Tizen player only for resolved playable media URLs. Validate codecs, redirects, authorization headers and URL lifetime on the actual TV.

Avoid guessing the VPortal API from the wrapper or probing the supplied credential. The safe next technical input is a **redacted** example of the provider's public setup instructions or a player-export/config screen that shows field labels and URL shape (with the key, OTT ID, usernames, passwords and query tokens removed). Another useful input is a sanitized network/API specification from the provider. A working private link is not needed for documenting the integration contract.

## Current conclusion and unresolved items

- Confirmed: Sharavoz treats live playlist, EPG, archive and Media Library as distinct configuration concepts.
- Confirmed: official Sharavoz Televizo instructions use a separate Xtream Codes playlist and disable its live-channel toggle for the library.
- Confirmed: `portal::[key:…]…` matches the VPortal link convention used by third-party VPortal-capable players.
- Not established: the exact API contract behind this Sharavoz VPortal URL, any endpoint paths beyond the supplied base, request parameters, catalog pagination, playback URL resolution, or whether the user's intended TV player supports this exact VPortal link.
- Implemented in 0.6.0 and reorganized in 0.6.5: separate Media Library settings pane, local private link storage, basic shape validation, and a top-level shortcut gated on explicit catalog readiness.
- Not implemented: VPortal network requests, catalog/categories, search/filtering, local catalog cache, Xtream VOD ingestion, and VOD playback flow.
- The saved-link UI is a setup scaffold, not confirmation that the provider accepted the URL or that a catalog loaded.
- No authenticated request was made and the supplied key is intentionally absent from the repository documentation.

## Sources

- [Official Sharavoz Televizo setup guide](https://sharavoz.tv/en/faq?article=63) — separate Media Library setup via Xtream Codes, OTT ID credentials and a Sharavoz-provided library link; archive/EPG instructions are separate.
- [Official Sharavoz general setup FAQ](https://sharavoz.tv/en/faq?article=74) — separates playlist, Media Library and EPG links; notes player compatibility depends on implementation.
- [Third-party Sharavoz Media Library walkthrough](https://tv-ch.ru/sharavoz-tv-media-library/) — examples for Televizo, OTT Navigator, TiviMate and OTTPlayer; useful corroboration, not an API specification.
- [Open OTT Play VPortal documentation](https://github.com/open-ott-play/ottplay-foss/blob/main/docs/m3u-vportal.md) — documents the generic `portal::[key:…]…` VPortal link convention in that open-source player. It describes that player's integration, not Sharavoz's guaranteed API contract.


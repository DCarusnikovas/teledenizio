# OTTPlayer reference analysis

**Reviewed:** 2026-12-13  
**Scope:** Public OTTPlayer web pages and help material for `widget.ottplayer.tv`; no account sign-in, private API traffic capture, or proprietary source extraction.

## What the public material confirms

OttPlayer's browser player uses the same account as its website. The published setup flow is: create/sign in to an account, add a playlist by URL or upload, sign in on the device, then enable that device for the playlist in the web cabinet. A device is registered after its first app sign-in. [Browser-player page](https://ottplayer.tv/soft/web), [help: getting started and devices](https://ottplayer.tv/support).

The cabinet is the central configuration surface. It supports M3U/M3U8, XML and XSPF sources; preserves groups; permits group/channel ordering and reassignment; and supports hiding groups while retaining their channels in the playlist. A playlist URL can be refreshed from its source. [Help: playlists and groups](https://ottplayer.tv/support).

EPG has a library-based channel association. The help page says a channel can be matched against the service's channel library and assigned the library's icon and EPG; custom icons are available when there is no suitable library entry. A 2015 product note says the visible channel logo indicates a library match and that EPG sources can then be managed for that channel. This is evidence for a per-channel library mapping workflow, not evidence that the player guesses every provider's IDs automatically. [Help: channel metadata and EPG](https://ottplayer.tv/support), [EPG-source management note](https://ottplayer.tv/news/detail/epg_manage).

There is a provider API that creates an account and playlist from a JSON structure containing a name, update URL and groups/channels. This reinforces the account/backend-centered design. It is aimed at playlist providers rather than a local phone-to-TV settings page. [Provider API documentation](https://ottplayer.tv/support/api).

## Architecture that can be inferred

The documented workflow is consistent with a cloud-managed control plane: accounts own playlists; devices register to the account; playlists are assigned to devices; the cabinet stores edits, ordering and EPG/library choices; and clients load the configuration associated with their account/device. This is an architectural inference from the published workflow, not a verified description of the private implementation.

The public pages do not disclose the web player's JavaScript framework, internal component tree, playback engine, buffering strategy, audio-track selection, resolution switching, catch-up URL rules, API endpoints used by the client, or its caching behavior. The `widget.ottplayer.tv` runtime could not be inspected interactively during this review because the browser reported `ERR_CERT_COMMON_NAME_INVALID`; the certificate warning was not bypassed. Search-indexed official pages and help documentation remain available, so the findings above are limited to those sources.

## Useful ideas for Teledenizio

1. Keep playlist ownership and playback local as requested, but offer a manual per-channel EPG override when automatic ID/name matching cannot decide correctly.
2. Keep the playlist editor as the main place to choose the active source and refresh it; preserve provider group names and channel ordering.
3. If phone configuration is revisited, OTTPlayer's cabinet demonstrates a full account/server approach. That is a different product architecture from the desired temporary local-only TV service, so it should not be copied as a dependency.
4. Treat the EPG library mapping as a useful fallback concept. Do not copy OTTPlayer logos, channel data, private APIs, or client code.
5. Do not infer support for audio tracks, alternate resolutions, catch-up, or a particular playback engine from the public help pages; those require direct product testing or public technical documentation.

## Comparison with the current Teledenizio design

| Area | OTTPlayer public workflow | Teledenizio |
| --- | --- | --- |
| Playlist configuration | Web cabinet and account | Settings stored locally on the TV |
| Device access | Sign-in, device registration and per-playlist assignment | One locally selected active playlist |
| Playlist formats | M3U/M3U8, XML, XSPF | M3U/M3U8 currently implemented |
| Groups | Preserved, reordered, reassigned and hidden in cabinet | Imported from playlist; local visibility controls |
| EPG matching | Service channel-library association; per-channel EPG control after a match | Selectable ID/name strategies plus HD/SD fallback; no per-channel manual ID editor yet |
| Updates | Refresh URL source from cabinet | TV refresh schedule and local channel cache |

The strongest missing capability suggested by this comparison is **manual per-channel EPG assignment**, especially as a diagnostic override after auto matching. It is a later feature candidate; the current selectable matching modes and diagnostic log should be exercised on the TV first.

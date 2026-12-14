# Teledenizio — current open items after 0.4.17

Updated: 2026-12-13. This is the current action list. Older version notes in `plan for APK to Tizen.md` are historical snapshots and may describe items that have since changed.

## First: validate the current build on QE65S90CATXXU

The WGT is built, but emulator/unit tests cannot confirm the Samsung remote, AVPlay, provider streams or performance on the physical TV. Check these together before adding another large feature:

- Install/sign `build/teledenizio-0.4.17.wgt` through Samsung to App.
- In fullscreen, tap ←/→ repeatedly and hold each direction. Verify the configured step (10 seconds by default), the faster repeat, OK pause/resume and Back leaving fullscreen.
- With **live seeking disabled**, verify direct channels do not seek. Enable it and try a channel known to offer DVR; test both buffer edges. A channel without DVR should show the unavailable message.
- Select a past EPG item and check archive seeking, then select a live channel and confirm the player returns to live mode.
- Verify remote focus/navigation in the playback settings and the groups/channels search controls.

## Recommended next development tasks

### 1. Make EPG multiple-source behavior explicit

Current behavior: all enabled, due EPG sources are loaded; for each channel the matching logic chooses the first eligible match (ID matching has priority over name matching). Programs from two sources are **not merged** for the same channel. A later source can supply a channel absent from an earlier source, but it does not fill missing time slots for a channel already matched.

Suggested improvement: add an explicit per-playlist policy such as **First matching source** (current behavior) and **Merge schedules**. Under Merge, combine entries by start/stop time, discard exact duplicates, and let the earlier source win when time ranges conflict. Keep source order visible and log which source supplied each entry. Test with overlapping and non-overlapping sample XMLTV feeds before TV validation.

Manual per-channel XMLTV ID/source assignment remains a separate fallback if the selectable matching modes and diagnostics still leave mismatches.

### 2. Finish provider-specific catch-up handling

- Archive URLs can be generated from playlist metadata or known Flussonic/Xtream patterns, but channel/server support is not confirmed before playback.
- Add user-defined `catchup-source` and a visible `shift` archive option only when a real provider sample needs them.
- Improve failure recovery so a failed archive attempt returns to the previous live channel without losing its state.
- Validate live DVR and catch-up on the television; server availability, time range and provider authorization are not inferable from EPG alone.

### 3. Sharavoz Media Library / VPortal

No VOD catalog or VPortal client exists yet. The `portal::[key:…]…` link is not an M3U URL. Obtain a public or redacted protocol/configuration example before implementing the provider adapter; never put the personal key into diagnostics or documentation. Keep VOD independent from live TV, EPG and catch-up.

### 4. Additional playback features

- Audio-track selection using AVPlay's available track information, shown only when the stream has alternatives. The supplied playlists have no audio-track metadata; one inspected HD HLS manifest declared no alternate audio renditions. See `docs/PLAYLIST_AUDIO_QUALITY_ANALYSIS.md`.
- Adaptive quality policy (Auto / limit / preferred starting quality). The inspected HD stream advertised one 1920×1080 rendition only; do not promise arbitrary resolution selection if a channel exposes no alternate rendition.
- Optional video preview while browsing channels is a separate experiment: the current player has one playback surface, so simultaneous preview/PIP is not implemented.

### 5. Lower-priority settings and performance

- Refresh timers while the app remains open. Current playlist/EPG intervals are checked on launch or manual refresh.
- Conditional EPG and playlist requests using ETag/Last-Modified, if the provider responds correctly; current code avoids unnecessary parsing/storage after download but still downloads.
- Persistent EPG cache for more than the currently selected channel, with an explicit memory limit.
- User-Agent setting and local playlist-file import, if the provider requires them.
- Finish translating remaining static settings labels into RU/EN/LT/LV packs.
- Measure large playlist rendering, XMLTV loading and channel switching on the TV before choosing further preloading or worker-based parsing.

### 6. Parent controls and optional future work

Parent PIN, adult-group/channel classification and blocked-channel behavior are not implemented. Companion phone access and recording were deferred. Backup/restore stays out of the settings menu until implemented, as requested.

## Completed in 0.4.17

- M3U/M3U8 live playlists, EPG source settings and selectable matching modes.
- Streaming XMLTV processing, progress and diagnostics.
- Playlist-defined and known-pattern archive URL generation.
- Per-channel hide/show and bulk hide/show from search.
- Fullscreen seek controls; configurable 10–60 second step; optional live DVR seek.
- Playlist-scoped favorites/history and per-playlist group/channel visibility.
- Regression suite: `npm test` — 22 tests passing locally.

The current package is `build/teledenizio-0.4.17.wgt`. Physical TV validation remains open.

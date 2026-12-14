# Teledenizio 0.6.11 — recent startup and archive resume

Updated: 2026-12-14.

## Changes

- On later launches, the app opens **Recently viewed** and selects/plays the latest channel. Fresh installation keeps the existing empty Favorites start. If Recent is disabled or the saved channel is no longer available, startup falls back to All Channels.
- Recent and last-channel identities now include `tvg-id`, channel name, and group, keeping HD/SD variants distinct. Existing ID-only/name-only recent and last-channel entries are migrated by matching the first corresponding playlist entry. Existing guide cache entries using the old identity format are still accepted.
- Favorite edit mode now stays in the current group and row. It updates the star and Favorites count without resetting the channel view. Saving keeps that group; if it no longer exists, the app falls back to All Channels.
- Selecting a past EPG programme stores its channel, programme interval, title and playback position locally. No stream URL or authorization token is persisted. Position is sampled every five seconds and before the app stops playback.
- On launch, the app attempts archive resume only when the saved programme is still present in the cached guide and inside the playlist's archive window. It rebuilds the catch-up URL from current playlist data, then seeks to the saved position. If the programme, URL, or seek window is unavailable, the stale archive state is discarded and the latest channel plays live.
- Added absolute seek support to HTML5/HLS and AVPlay players.

## Local verification

- `npm test`: 58 tests passed, including group-preserving favorite edit, Recent startup selection, unique HD/SD recents, HTML5 timeline restore, and AVPlay millisecond seek restore.
- TV-specific archive playback, app restart, and fallback require testing on the Samsung television. Provider catch-up implementations may expose different seek timelines; fallback starts live if a usable timeline does not appear within 20 seconds.

## Remaining

- Confirm the launch flow on TV with an already-populated Recent list and with a clean install.
- Test archive resume with a programme whose provider catch-up stream reports a seekable duration, then test an expired or unavailable programme and verify live fallback.
- Verify favorite edit mode from a Baltic group and confirm the group and current row remain in place after saving.

Superseded by version 0.6.12; see [OPEN_ITEMS_0.6.12.md](OPEN_ITEMS_0.6.12.md).

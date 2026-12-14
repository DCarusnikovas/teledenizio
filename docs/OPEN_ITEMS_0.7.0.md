# Teledenizio 0.7.0 — Media Library playback and navigation

## Changes

- Promoted the Media Library work to the 0.7.0 minor version.
- Added a TV icon in the top bar. Clicking it returns to Live TV. Clicking the Media Library icon a second time also exits the library.
- Favorites and Recently watched now open as nested views. Their left-side navigation remains visible, `Up` returns to the catalog view that was open before, and Escape follows the same back path. Escape at the library root closes it.
- Media-library keyboard handling now lets player transport keys pass to the shared player. Fullscreen Escape works in that mode, double-clicking the video toggles fullscreen, and a Stop control is available beside Play/Pause while fullscreen controls are shown.
- Provider HTML descriptions are parsed into safe plain text. The view extracts HTTPS/HTTP poster images and common year, genre, duration and rating fields without inserting provider markup into the app DOM.
- Added a VOD audio-track selector. It appears when the active player reports two or more audio tracks.
- Updated all language packs, tests and docs.

## Player capability status

- **Audio/language:** HTML5 can select browser-exposed `audioTracks`; HLS.js can select alternate manifest audio tracks; Tizen AVPlay uses its audio-track API. Actual availability depends on the stream and player. VOD now exposes the same audio selector.
- **Video quality:** AVPlay has a starting-bitrate setting. HLS.js reports variant bitrates in the adapter, but the application has no runtime quality-choice UI yet.
- **Subtitles:** no subtitle-track selection UI or player-adapter methods are currently implemented. HLS.js includes subtitle support internally, but this app does not expose it; AVPlay subtitles are likewise not wired up.

## Verification

- `npm test`: 87 passed. Built unsigned `build/teledenizio-0.7.0-local.wgt` (39 entries, 1,219,725 bytes; widget metadata 0.7.0).
- Browser playback, remote-control interaction and provider-specific subtitle/audio tracks still need confirmation in local Chromium and on Samsung Tizen.

## Remaining work

- Add runtime quality selection for HLS variants and a subtitle selector for HTML5/HLS/AVPlay where the stream exposes those tracks.
- Media-library full-catalog search is still open; currently loaded-folder filtering is easy, while whole-catalog search needs provider support or an indexing strategy.
- Direct-link expiration cannot be automatically distinguished from a playback failure yet; request-backed saved items can be re-resolved before playback.

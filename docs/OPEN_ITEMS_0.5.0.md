# Teledenizio — previous-version open items after 0.5.0

Updated: 2026-12-13. Retained as the previous-version snapshot. Current verification items are in `OPEN_ITEMS_0.5.1.md`.

## Verify on QE65S90CATXXU

- Install/sign `build/teledenizio-0.5.0-memory-review.wgt` through Samsung to App. This archive includes the AVPlay channel-switch cleanup from the memory review.
- Tune a stream known to contain multiple audio tracks. Confirm the audio button appears, opens with Enter, changes RU/EN with AVPlay, and hides on single-track channels.
- Test both HTML5 and AVPlay. HTML5 exposes track selection only if the TV browser provides `video.audioTracks` for that stream.
- In Playback settings, select Auto / Start low / Start medium / Start high, save, then tune an HLS channel. This is only an AVPlay initial bitrate hint; the HLS engine can adapt after startup. Check that unsupported streams still play when the setting is not Auto.
- The supplied protected HD stream exposed one 1920×1080 rendition and no alternate audio on the one manifest inspected. That particular stream cannot demonstrate track/quality switching; test a known multi-track or multi-rendition service stream if available.
- Samsung AVPlay does not expose a manual in-playback resolution switch. It supports adaptive HLS and provides available bitrate/current bandwidth information, while manual audio-track selection is supported.
- Long-session stability and large-EPG memory use still need a TV stress run. The code review and current caps are documented in `MEMORY_AND_LONG_SESSION_REVIEW.md`.

## Remaining work

- Validate archive playback and provider authorization on the TV; keep credentials redacted from diagnostics.
- The current EPG policy chooses the first eligible match per channel; merging non-overlapping programme schedules from multiple sources is still open.
- Parent PIN and channel blocking remain unimplemented.
- Sharavoz VPortal/VOD integration remains unimplemented pending protocol details.
- Performance checks for large M3U/XMLTV feeds and TV-side channel switching remain open.
- Phone settings over TV IP may be possible without a separate computer by embedding a WebAssembly TCP listener in the Tizen app. A minimal port-bind/HTTP-response prototype on QE65S90CATXXU is required before restoring QR UI; details in `PHONE_PAIRING_OPTIONS.md`.
- See the remaining historical backlog in `OPEN_ITEMS_0.4.17.md` for refresh scheduling, persistent EPG cache and other deferred options.

## Local verification

`npm test` — 27/27 passing. Tests cover audio-track enumeration/selection, HTML5 track handling, AVPlay starting-bitrate configuration, available-bitrate reporting, and that saving the unchanged player mode does not stop playback. Mock tests do not verify firmware behavior or provider stream features on the physical TV.

# Teledenizio 0.7.3 — live playback controls

## Changes

- Live seek requests cannot move beyond three seconds behind the player's reported live edge. This applies to the seek buttons, left/right hold seeking, mouse/touch timeline clicks, and keyboard navigation on the seek bar. Backward seek remains available. Archive and VOD keep their existing timeline rules.
- A current, real TV Guide programme opens its channel's live stream directly, even when no catch-up URL is configured. Past programmes still use the configured archive URL.
- Tizen Channel Up/Down keys switch within the active channel list (selected group, favorites, or recent). Fullscreen stays open during a channel change. Rewind and Fast Forward remote keys retain the configured seek step. Remote Stop toggles pause/resume.
- The visible Stop button is removed. Playback stays under a single Play/Pause button.
- The TV mode button is persistent and highlighted when Live TV is active; the Media Library mode button is highlighted when that catalog is open and remains hidden until its source has passed validation.
- Added Romanian interface labels (`ro`, “Română”) and Romanian locale formatting for dates and clocks.

## Validation and remaining device checks

- Local unit tests are recorded in `tests/README.md` and `npm test`.
- Confirm Channel Up/Down key registration and live-edge reporting on the target Samsung TV. Provider DVR windows can vary; the three-second guard depends on the player exposing its current seekable range.
- Verify Romanian translations visually and confirm each provider's live TV Guide action on the TV.
- Build the unsigned local widget as `build/teledenizio-0.7.3-local.wgt`.

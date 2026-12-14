# Version 0.7.15

## Sharavoz archive visibility

- Channel clock icons are driven by archive metadata parsed from the M3U, not by whether EPG has been downloaded.
- After a playlist refresh, the local diagnostics now report how many channels had archive metadata and the detected day counts, without recording playlist URLs or payloads. This distinguishes “the channel has no archive flag in its M3U record” from “the parser did not find any archive flags.”
- Fixed the successful playlist refresh path to store parser revision 6, matching the migration check. Previously it wrote revision 4, causing the app to consider cached channels stale again at the next launch.
- Flussonic remains the catch-up method. Archive depth defaults to per-channel playlist metadata; a user-entered global duration remains an override.

## Settings navigation

- Left from a settings pane returns to that pane's sidebar item; Right re-enters it.
- Back from the pane returns to its sidebar item, and Back from the sidebar closes Settings.
- Reopening Settings returns to the last pane and remembered control.

## Verification

- `npm test`: 131 tests passed.
- The tests cover playlist parsing, metadata-derived archive depth without EPG, manual duration override, navigation focus and parser revision persistence. Samsung remote and the provider's current M3U still need on-device verification.

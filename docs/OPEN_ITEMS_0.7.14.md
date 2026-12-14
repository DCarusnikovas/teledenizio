# Version 0.7.14

## Archive depth and icon behavior

- Sharavoz still selects Flussonic as the archive URL method, but it no longer assumes every channel has six days of history.
- By default, the archive depth and channel clock icon come from channel playlist metadata (`timeshift`, `catchup-days`, or `tvg-rec`). No EPG result is used to infer archive support.
- A manually entered playlist archive depth, such as six days, remains an explicit global override.
- Existing Sharavoz records carrying the previous forced six-day default migrate back to playlist-defined depth. Playlist parser revision 6 refreshes cached channel metadata so the per-channel flags are recalculated.

## Focus restoration

- Closing Settings returns focus directly to the currently selected channel when the channel pane is open, otherwise to the active group.
- Dismissing the reset success message focuses the current group on the clean start screen. A full data reset deletes the playlist and channel cache, so the previous channel itself cannot be restored after that action.

## Verification

- `npm test`: 129 tests passed, including per-channel archive metadata, manual six-day override, no archive marker without metadata, and workspace focus restoration.
- Samsung TV verification is pending. The archive marker follows playlist metadata independently of EPG availability.

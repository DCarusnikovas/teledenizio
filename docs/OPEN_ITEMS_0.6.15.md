# Teledenizio 0.6.15 — parental control

Updated: 2026-12-14.

## Implemented

- Added a dedicated Parental Control settings page. Opening it asks for the four-digit PIN; the default is `0000` and is not shown in the UI.
- `1982` is accepted as the fixed admin PIN and remains valid after the user changes their personal PIN.
- The first settings block changes the PIN. The new four-digit PIN is visible and must be entered twice before it is saved.
- `XXX` and `Adult` whole-word labels in group/category and channel names are locked automatically. `Adult Swim` is excluded as a known false positive. `censored="1"` is not implemented because the user chose to start with the actual `XXX`/`Adult` markers in their playlist.
- Groups and individual channels can be manually locked/unlocked. Overrides are stored per active playlist and only commit with the settings Save action.
- Locked groups prompt for PIN when entered. Locked channels prompt before live playback or archive playback, including selection from search, favorites, recent history, the TV Guide, and last-channel restoration.
- Successful PIN authorization lasts 8 hours by default. Options are 10 minutes, 30 minutes, 1 hour, 4 hours, 8 hours, and 24 hours. Authorization is memory-only; app restart always clears it.
- The access gate runs before shared player dispatch, covering HTML5, HLS.js, and Samsung AVPlay.
- All UI labels, prompt messages, and expiry options are translated in Russian, English, Lithuanian, and Latvian.
- App version metadata is 0.6.15.

## Verification

- Version 0.6.15 introduced the parental-control implementation. The entry-flow stacking bug was fixed in 0.6.16; see [0.6.16 notes](OPEN_ITEMS_0.6.16.md).
- `npm test` for 0.6.15 baseline: 67 tests passed before the 0.6.16 entry-flow regression was added.
- Tests cover label classification/false positives, playlist-scoped overrides, default/admin PIN and change confirmation, expiry/reset behavior, translation completeness, and guarded routes.
- TV remote focus, actual PIN keyboard behavior, and protected playback/archive behavior still need verification on the Samsung QE65S90CATXXU.

## Limits

- This is a household UI safeguard, not encrypted content protection. Playlist stream URLs remain accessible to someone who can inspect the app's local data or source.
- Detection uses labels only. It does not inspect video or infer adult content from an unmarked stream.
- PIN `1982` is intentionally fixed by the user's request; anyone who knows it can pass the parental gate.

GitHub remains postponed; no remote repository was changed.

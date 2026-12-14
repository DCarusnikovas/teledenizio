# Teledenizio 0.6.14 — TV Guide focus and indicators

Updated: 2026-12-14.

## Implemented

- When a channel is selected, the TV Guide scrolls to and focuses the currently airing programme instead of leaving the guide at its first row.
- When resuming an archive programme, the guide selects and focuses the matching archive entry. Selecting the already playing archived channel preserves archive playback.
- When previewing another channel for the first time, the guide selects and scrolls to the current programme when available, otherwise the next upcoming programme. The channel list keeps remote-control focus while browsing previews.
- Replaced the TV Guide text `LIVE` badge with a small gold broadcast icon. Its accessible label remains `LIVE`; no translation is needed.
- Archive clocks in the guide are rendered as a separate indicator aligned at the far end of each eligible row.
- Version metadata is 0.6.14. This includes the 0.6.13 reconnect and bounded-buffer changes documented in [OPEN_ITEMS_0.6.13.md](OPEN_ITEMS_0.6.13.md).

## Verification

- `npm test`: 62 tests passed, including guide focus/scroll and indicator placement regressions.
- Confirm guide scroll/focus and icon positions in Chromium, then verify remote focus on the Samsung TV.
- Check that resuming a saved archive highlights the same programme while the stream remains in archive playback.

GitHub remains postponed; no remote push was made.

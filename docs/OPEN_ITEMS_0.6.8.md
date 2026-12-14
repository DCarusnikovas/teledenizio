# Teledenizio 0.6.8 — archive detection for the Sharavoz M3U

Updated: 2026-12-14.

## Finding

The supplied playlist returned 1,570 channels. A metadata-only scan found `timeshift="6"` on 775 channel entries; none of those entries had `catchup`, `catchup-type`, `catchup-source`, or `catchup-days`. The app previously ignored `timeshift`, so Auto saw no archive window and could not build a catch-up URL.

Sharavoz's instructions for a standard M3U recommend archive type **Flussonic** and **6 days**; one of their player guides notes that **Shift** can sometimes work as an alternative. See [Sharavoz Televizo archive instructions](https://sharavoz.tv/faq?article=63) and [Sharavoz Alice Player archive instructions](https://sharavoz.tv/faq?article=72). Kodi's IPTV Simple reference also documents `timeshift="3"` as the older SIPTV-style archive field and explains the query-style URL convention: [Kodi IPTV Simple M3U examples](https://github.com/kodi-pvr/pvr.iptvsimple).

## Changes in 0.6.8

- Parse `timeshift` as a per-channel archive window (with `catchup-days` and `tvg-rec` also recognized for archive duration).
- For a playlist entry with `timeshift` and no explicit mode, Auto selects Flussonic, following the Sharavoz instructions for this playlist/provider.
- Added a manual **Shift** mode alongside Flussonic, Xtream, Append and Default. A manually selected mode overrides Auto.
- Increased the playlist parser revision so existing cached channels trigger a playlist refresh and receive the new archive metadata.
- Show a replay icon beside channels with an archive window. When Favorite edit mode is active, the star replaces that icon in the same position.
- Version metadata is 0.6.8.

## Verification

- `npm test`: 50 passed, 0 failed.
- Playlist scan was performed in memory; output contains only counts and tag names, not stream URLs, credentials or M3U contents.
- Archive URL construction has unit coverage, including Flussonic query preservation. Actual historical playback on the Samsung TV remains to be confirmed after installing the next signed WGT.
- On the PC, reload the app and allow the parser-revision refresh to complete. Confirm an archive icon appears on marked channels, open the guide, select a past programme, and check that Flussonic playback starts. Then set archive mode to Shift and repeat as a fallback comparison.

## Previous version

The browser HLS player and its local testing notes are in [OPEN_ITEMS_0.6.7.md](OPEN_ITEMS_0.6.7.md). Earlier first-run, reset and browser CORS notes are in [OPEN_ITEMS_0.6.6.md](OPEN_ITEMS_0.6.6.md).

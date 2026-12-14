# Teledenizio 0.6.12 — clear live channel indicator

Updated: 2026-12-14.

## Changes

- The channel currently playing now shows a gold framed `LIVE` badge and a separate gold outline around its row. This distinguishes playback from keyboard focus.
- Other archive-capable channels keep the clock icon. In Favorite edit mode, the star remains visible and the live badge sits beside it.
- Added the `nowPlaying` label to all four language packs.
- Version metadata in `package.json` and the Tizen widget now reads 0.6.12.
- Includes the 0.6.11 Recent startup, favorite group retention and archive position resume changes documented in [OPEN_ITEMS_0.6.11.md](OPEN_ITEMS_0.6.11.md).

## Verification

- `npm test`: 58 tests passed, including the language-pack label check.
- Visually verify the live badge and focus outline in browser, then on the TV. No stream or playlist data is required for the badge check.

## Backup safety

The GitHub repository is being prepared as private. It contains app source, tests and Markdown documentation only. Playlist files, logs, downloaded APKs, build output, local browser state, and dependency caches are excluded.

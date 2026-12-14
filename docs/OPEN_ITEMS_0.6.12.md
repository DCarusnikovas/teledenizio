# Teledenizio 0.6.12 — clear live channel indicator

Updated: 2026-12-14.

## Changes

- The channel list keeps the archive clock on archive-capable channels. The currently playing channel is distinguished by its gold row frame/background, without a `Now Playing` text badge.
- In TV Guide, the programme airing now gets a gold framed `LIVE` badge (literal text, same in every language) instead of the archive clock. Past programmes retain the clock icon; synthetic placeholder guide entries do not claim to be live programmes.
- Version metadata in `package.json` and the Tizen widget now reads 0.6.12.
- Includes the 0.6.11 Recent startup, favorite group retention and archive position resume changes documented in [OPEN_ITEMS_0.6.11.md](OPEN_ITEMS_0.6.11.md).

## Verification

- `npm test`: 59 tests passed, including the TV Guide LIVE badge and archive-clock regressions.
- Visually verify the TV Guide `LIVE` badge, past-programme clock, and selected-channel frame in browser, then on the TV.

## Backup safety

The local Git repository has an initial v0.6.12 commit. The remote should be private and contain app source, tests and Markdown documentation only. Playlist files, logs, downloaded APKs, build output, local browser state, and dependency caches are excluded by `.gitignore`. Creating the GitHub remote still needs an authenticated GitHub session.

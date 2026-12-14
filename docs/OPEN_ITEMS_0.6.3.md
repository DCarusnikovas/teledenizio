# Teledenizio 0.6.3 — seek feedback, EPG scope, and stale playlist grouping

Updated: 2026-12-13. Patch release after 0.6.2.

## Changes

- The player displays a short-lived timeline after a seek: current position, total duration, and a progress bar. It reads the HTML5 DVR seekable window or AVPlay time/duration. The user reports seeking now works; this adds visible feedback only.
- EPG refresh and matching now receive only visible channels. Individually hidden channels and channels inside hidden groups are excluded. If all channels are hidden, the XMLTV source is not downloaded.
- The saved playlist was inspected locally: “Первый канал HD” has `#EXTGRP:RU Общероссийские`; parsing the saved M3U assigns it to that group. A parser revision marker triggers one playlist re-fetch after installing this version, including when a slower refresh schedule is configured. A failed fetch keeps the old cached list.
- Settings > Programme Guide has an optional synthetic hourly guide, off by default. It creates 36 hours of clearly marked placeholder slots only when no programme data exists. Placeholder entries cannot launch catch-up.
- Generic “no group” values in `group-title` no longer override a useful `EXTGRP` value.

## Local verification

- `npm test`: 37 tests pass.
- JavaScript syntax checks and local script-reference checks are included in the test suite.
- Package metadata and WGT archive contents are checked during packaging.
- `build/teledenizio-0.6.3.wgt` is unsigned and must be signed by Samsung to App.

## Verify on QE65S90CATXXU

1. Install 0.6.3. Confirm the saved playlist refreshes once and “Первый канал HD” appears under “RU Общероссийские”. If the source cannot be reached, open Settings > Playlists and refresh manually; the local source file already confirms the provider’s intended group tag.
2. Seek within an archive programme and confirm the progress overlay updates while seeking, then disappears after about 2.5 seconds. Check both player modes where the stream allows seeking.
3. Hide one channel and one group, refresh EPG, and confirm matching counts only include visible channels. Restore visibility and refresh again.
4. With the synthetic guide option off, an unmatched channel should show no fabricated entries. Turn it on and confirm hourly placeholders appear, are labelled as missing EPG, and cannot start archive playback.

## Still unresolved

- The physical TV observation that “Первый канал HD” was shown in “Без группы” has not been reproduced against the live cache. The current local playlist and parser agree on `RU Общероссийские`; the one-time refresh is meant to replace a stale TV cache.
- TV confirmation is still required for the timeline rendering and the EPG refresh exclusion on this model.

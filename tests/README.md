# Local regression tests

Run from the project root with:

```powershell
npm test
```

The suite uses Node's built-in test runner and has no third-party dependencies. It covers:

- EPG matching modes, ID precedence, country/quality preservation and explicit HD/SD fallback.
- M3U group parsing for mixed `group-title`/`EXTGRP` sources, including `EXTGRP` after `EXTINF`.
- Streaming XMLTV chunk parsing, raw channel labels and UTC programme times.
- Flussonic and Xtream catch-up URL generation, including preservation of stream query authorization.
- View-state capture/restore, missing-group fallback, JavaScript syntax, page script references and removal of the unimplemented backup pane.
- Time-zone/DST formatting, optional EPG time adjustment, startup splash/search markup, and media-library shortcut readiness gating.
- Playlist-scoped channel hiding, bulk hide/show draft behavior and stable `tvg-id` identity.
- HTML5 seek-window bounds, absolute programme-position restore and serialized AVPlay seek requests.
- Browser HLS player manifest startup, audio-track selection, bitrate reporting and teardown.
- Legacy `timeshift` archive detection, Flussonic auto mode and manual Shift override.
- Favorite identity keys keep HD/SD variants separate, including when a playlist repeats a `tvg-id`.

These are local logic and package-structure tests. They do not prove playback support, TV remote focus behavior, provider archive access, or performance on the Samsung QE65S90CATXXU.

# Teledenizio — 0.5.1 open items (superseded by 0.6.0)

Updated: 2026-12-13. `OPEN_ITEMS_0.5.0.md` is retained as the previous-version snapshot.

## Verify on QE65S90CATXXU

- Install/sign `build/teledenizio-0.5.1.wgt` through Samsung to App.
- Watch channels for an extended session and switch channels repeatedly using AVPlay. Confirm the previous session closes cleanly and no playback stalls accumulate.
- Repeat with HTML5 and confirm the prior video source is cleared when switching or stopping.
- Refresh a large XMLTV feed, leave settings, return, and confirm progress/error status. Measure TV stability; local source review cannot establish a safe heap limit.
- If a channel has multiple audio tracks, confirm AVPlay selector behavior. A known single-track stream should keep the selector hidden.
- Validate archive playback and provider authorization on the TV; keep credentials redacted from diagnostics.

## Remaining optimization work

- XMLTV accepts up to 30,000 programme records per feed, and up to two feeds may be enabled. Profile memory before changing that cap; a global or sequential-feed strategy may reduce peak memory without unexpectedly truncating seven-day EPG.
- EPG guide DOM currently renders up to 400 programme rows for the previewed channel. Virtualize this list while preserving focus and scroll position.
- M3U refresh uses `response.text()`, briefly keeping the full response alongside parsed channels. Consider streaming parsing only if measured playlist sizes make this a problem.
- Measure large playlist rendering, XMLTV loading and channel-switch latency on the TV before adding more preload/cache behavior.
- Current EPG matching uses the first eligible source for a channel; merging non-overlapping schedules from multiple sources remains open.
- Parent PIN/channel blocking remains unimplemented. VPortal has a separate setup screen in 0.6.0; catalog ingestion and playback remain open (see `SHARAVOZ_MEDIA_LIBRARY_ANALYSIS.md`).
- Phone settings over TV IP still need a small Tizen WebAssembly socket-listener prototype; see `PHONE_PAIRING_OPTIONS.md`.

## Verification status

The 0.5.1 changes received source review only. No test suite or real-TV long-session stress run was performed for this version. The AVPlay API state requirements are documented by Samsung; device behavior still requires the TV check above.

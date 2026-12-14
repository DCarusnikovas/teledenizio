# Teledenizio 0.6.4 — EPG parser limit

Updated: 2026-12-13. This patch corrects the global XMLTV record ceiling that starved later channels in the supplied EPG.

## Changed

- Raised the per-source global XMLTV programme ceiling from 30,000 to 200,000. The per-ID ceiling remains 400.
- EPG diagnostics can tell apart a known XMLTV channel whose programmes were not retained from a channel that did not match.
- Avoided copying each programme array when no timezone shift is required.
- AVPlay implementation is unchanged.

## Local verification

- `npm test`: 39 tests pass.
- Replayed the saved 1,362-channel M3U and 227,128,944-byte XMLTV through the app parser: 344,217 programme tags, 164,252 retained, 28,159 dropped at parser limits, 940/1,362 channels matched (69%), and all 50 `[LT]` channels matched.
- The 80% target is not met. Per the user’s direction, investigation of the remaining 422 channels is deferred until another EPG source and on-TV comparison are available.
- Built `build/teledenizio-0.6.4.wgt`; unsigned package must be signed by Samsung to App.

## Check on QE65S90CATXXU

1. Install 0.6.4 and update the same EPG source using HTML5 playback.
2. Record the displayed XML size, programme counts, match count, and any error-console entry.
3. Compare a few Lithuanian channels and the total match count with Televizo using the same playlist and guide.
4. If the TV restarts or becomes unstable, stop repeating the large refresh and report the last visible progress/count. The increased in-memory ceiling has not yet been stress-tested on the TV.
5. Wait to investigate unmatched channels until another EPG source has been tried. Do not change Auto matching in the meantime.

## Deferred

- Diagnose the 422 still-unmatched channels after the next EPG comparison.
- Validate memory pressure from a 227 MB source and assess Worker/IndexedDB or bounded batch storage.
- Confirm catch-up playback on the TV; a constructed URL alone does not confirm server support.
- AVPlay audio-only/video issue is documented in `docs/EPG_FIRST_PLAYLIST_COMPARISON.md` and remains deferred. HTML5 is the requested test path.

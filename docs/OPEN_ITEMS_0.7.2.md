# Teledenizio 0.7.2 — fullscreen timeline refresh

## Changes

- The time/progress display refreshes as soon as fullscreen opens and updates once per second. It stops refreshing on fullscreen exit.
- Live streams with DVR use their current seekable window. Live streams without a seek window show `LIVE · HH:MM` rather than placeholder times; the bar is marked unavailable because there is no position the player can seek to.
- HTML5 streams with `duration: Infinity` and no seekable range now return an empty timeline instead of an infinite end value.
- The existing control auto-hide delay remains 5 seconds by default, with 10/15/20/30-second alternatives.

## Verification

- `npm test`: 92 passing.
- Built unsigned [teledenizio-0.7.2-local.wgt](../build/teledenizio-0.7.2-local.wgt) (1,224,199 bytes; 40 ZIP entries including the manifest; widget metadata 0.7.2). Browser and Samsung TV behavior still need a user playback check.

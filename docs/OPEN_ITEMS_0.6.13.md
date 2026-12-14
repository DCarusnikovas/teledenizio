# Teledenizio 0.6.13 — bounded playback retries

Updated: 2026-12-14.

## Implemented

- Added playback retry settings: 5 attempts by default (range 1–100), with a 5-second default delay (range 1–60 seconds).
- The player status shows reconnect progress and a terminal message when attempts are exhausted.
- Successful playback clears the retry counter; selecting another stream, stopping, or hiding the app cancels a pending retry.
- Retry handling covers HTML5, the HLS.js player, and Samsung AVPlay.
- HLS.js now uses explicit forward/back buffer bounds. AVPlay already used bounded second-based presets; plain HTML5 buffering remains platform-managed.
- Settings labels and playback statuses are available in Russian, English, Lithuanian, and Latvian.
- App version metadata is 0.6.13.

## Local verification

- `npm test`: 62 tests passed.
- Added regression coverage for retry delay/count, cancellation, and explicit HLS buffer limits.

## Needs a Samsung TV session

- Confirm memory remains stable during long HD/4K playback (8–12 hours); browser/decoder memory is platform-managed and cannot be fully simulated by local tests.
- Confirm AVPlay disconnect callbacks trigger retries on the QE65S90CATXXU.
- Test recovery after briefly disconnecting/reconnecting the TV network, and verify status/count behavior on screen.

GitHub remains postponed. No repository was published or pushed.


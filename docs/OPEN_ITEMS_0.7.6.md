# Version 0.7.6

- AVPlay now applies its video display rectangle only after preparation, and only while AVPlay reports `READY`, `PLAYING`, or `PAUSED`. This prevents invalid-state errors when the TV resizes the layout while playback is idle or stopped.
- Delete-all-data continues even if stopping the active player throws; a playback shutdown problem no longer blocks clearing settings and reloading the app.
- Added a regression test for AVPlay idle, prepared, active, and stopped states.
- Added reset-flow coverage to ensure player shutdown cannot prevent data clearing.
- Verification: `npm test` passes 106 tests.
- Samsung package: unsigned WGT built as `build/teledenizio-0.7.6-local.wgt`; sign it with the Samsung TV certificate before installation.

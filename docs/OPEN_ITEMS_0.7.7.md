# Version 0.7.7

- Reset now displays a blocking progress screen, clears application data even if the player shutdown fails, reloads into Favorites, and shows an explicit translated success dialog with an OK button.
- Normal app launches default to Recently Viewed; first launch and the initial screen after data reset remain on Favorites.
- Samsung remote media keys are registered through TVInputDevice. Dedicated Play and Pause keys use direct actions; Play/Pause and Stop toggle playback. Play restarts the selected channel if the player was stopped.
- AVPlay display rectangle updates are guarded by player state (from 0.7.6).
- Verification: `npm test` passes; Samsung TV remote behavior still needs confirmation on the target TV.
- Built unsigned `build/teledenizio-0.7.7-local.wgt` (42 entries, 1,244,944 bytes; widget version 0.7.7); sign it with the Samsung certificate before installing.

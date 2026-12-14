# Teledenizio 0.7.1 — fullscreen seek and media-library layout

## Changes

- Fullscreen controls hide after 5 seconds without interaction by default. Playback settings provide 5, 10, 15, 20 and 30-second choices. Pointer, touch and remote input wake the controls and restart the timer.
- The fullscreen timeline is a focusable slider. Mouse clicks and drags seek to the selected position; remote Left/Right moves by the configured seek interval. Live TV seeking continues to respect the existing DVR permission.
- The active timeline keeps updating during fullscreen playback. Leaving fullscreen stops the timeline refresh timer.
- The Media Library grid reserves width for its right pane, where the focused movie or series shows its poster and details. Top-level categories stay visible beside Favorites and Recent while browsing; Left/Right moves between panes, Up/Down remains available, and the active category stays highlighted. The Up button still returns to the parent folder, with its previous selection restored.
- Added labels in Russian, English, Lithuanian and Latvian.

## Verification

- `npm test`: 91 passing.
- Built unsigned [teledenizio-0.7.1-local.wgt](../build/teledenizio-0.7.1-local.wgt) (1,224,013 bytes; 40 ZIP entries including the manifest; widget metadata 0.7.1).
- This change does not verify provider poster availability, seek support for every stream, or Samsung remote behavior. Confirm these in the local browser and then on the TV.
- Rebuild the local Tizen widget from the current `tizen-app` files before installing; older WGT files do not include these changes.

## Follow-up

- If a provider supplies no poster URL, the app cannot display artwork for that item. Verify the selected Media24 records expose a poster/logo URL in metadata or description.
- Test mouse dragging and D-pad seek on both VOD and an archive stream. Test that live TV without DVR remains unseekable.

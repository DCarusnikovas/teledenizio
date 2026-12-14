# Teledenizio 0.6.23 — media library layout and saved lists

## Changes

- Moved the media library into the main three-pane workspace: media categories and local shortcuts at left, the selected folder's items in the middle, and video/details at right.
- Selection updates the details panel without starting playback. It shows available poster/image, description/plot, year, genre, rating, and duration fields returned by the source.
- Opening the media library fetches the root catalog again. Linked folders are fetched when entered. The app does not download the full catalog in advance.
- Added device-local media-library Favorites and Recently watched. Favorites are capped at 100; recent history defaults to 10 and can be set from 1 to 100 in Settings > Media Library. Saved entries and playback URLs remain in this browser/TV local storage and are not written to diagnostics.
- When a request-backed saved item can no longer be resolved, the app asks whether to remove it from Favorites/Recently watched. Direct stream links can only be identified as stale if the player reports failure; automatic cleanup for those links is not implemented yet.
- VOD playback stays in the media-library layout and marks player content as `vod`.
- Browser `fullscreenchange` now clears the app's fullscreen CSS state, so Escape returns to the normal player size. In the media library, Escape is allowed through to that handler while video is fullscreen.
- Raised version metadata to 0.6.23.

## Verification

- Added regression coverage for the three-pane media-library controls, local saved-list bounds, VOD content kind, retained media-library layout after playback, language labels, and fullscreen Escape cleanup.
- Test results and unsigned WGT path are recorded after the build below.
- `npm test`: 85 tests passed. Unsigned WGT: `build/teledenizio-0.6.23-local.wgt` (39 entries, 1,217,720 bytes; widget metadata 0.6.23).
- Still requires manual verification in the user's local Chromium session and on Samsung Tizen; browser autoplay and stream compatibility can differ by provider.

## Known limits

- Artwork and metadata depend on the source providing those fields. This update maps common fields (`poster`, `image`, `cover`, `logo`, `info.plot`, `year`, `genre`, `rating`, `duration`) but does not invent missing metadata.
- Direct-link media items cannot always be revalidated without making a playback attempt. If such a URL expires, the player error must be reported before the app can offer removal.
- Media-library search is not implemented. Searching the currently loaded folder is straightforward; searching the entire remote library requires a provider search endpoint or recursively building a local index, which could be slow and download a large catalog. Confirm preferred scope before implementing that behavior.
- Local favorites/history are separate from Live TV and do not sync across devices.

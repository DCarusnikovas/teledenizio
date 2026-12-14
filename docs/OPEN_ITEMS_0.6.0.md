# Teledenizio 0.6.0 — Media Library foundation (superseded by 0.6.1)

Updated: 2026-12-13. This is the current development version; the prior 0.5.1 notes are retained in `OPEN_ITEMS_0.5.1.md`.

## Added in 0.6.0

- Added a dedicated Media Library entry in the top navigation and a separate VOD screen. It is not a channel group and does not change the Live TV, EPG, or catch-up models.
- Added RU/EN/LT/LV labels through the central language packs.
- Added a VPortal link setup field with remote navigation, wrapper-shape validation, and local TV storage. The private link is not written to diagnostics or project documentation.
- Updated package and Tizen widget metadata from 0.5.1 to 0.6.0.

## Still to implement

1. Establish the exact Sharavoz VPortal API request/response contract and whether the Tizen Web app can call it directly without a companion service. The `portal::` wrapper alone is not enough to safely infer this.
2. Connect and load categories and catalog incrementally, with cancellation, limits and memory-aware cache behavior.
3. Add separate Films / Series / Seasons / Episodes views, search and artwork.
4. Resolve playable VOD URLs and validate authorization, redirects, codecs and AVPlay lifecycle on QE65S90CATXXU.
5. Add progress, useful errors and safe credential redaction for catalog refresh.

## Verification

- JavaScript syntax checks passed for the new component and app controller; package JSON and Tizen XML parsed successfully.
- Created `build/teledenizio-0.6.0.wgt` as an unsigned WGT archive and confirmed its root contains the widget metadata, app entry point and new Media Library module. Sign it with the Samsung to App certificate before TV installation.
- No automated suite or real-TV playback test was run for this increment.
- A configured link only means it was saved locally; the catalog is explicitly marked as not connected.
- Before using a real portal link on the TV, confirm it is entered locally and avoid sharing screenshots that show the key.
- No changes were made to playlist, EPG, archive, or player behavior for this scaffold.

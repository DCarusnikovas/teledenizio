# Teledenizio 0.6.2 — startup remote navigation fix

Updated: 2026-12-13. Patch release after 0.6.1.

## Fixed

- Restoring the last watched channel now switches the application state and workspace layout to channel mode together before focusing the channel. This keeps Left/Right remote handling aligned with the visible screen on startup.
- Restoring a channel from Recently Viewed keeps that group selected and labels the screen correctly; unavailable or hidden groups fall back safely.
- Centralized the transition helpers for entering and leaving the channel screen in `js/navigation/view-state.js`.

## Verification

- Regression test covers both the state value and workspace CSS class when opening/closing channel mode.
- Run `npm test`; then install `build/teledenizio-0.6.2.wgt` on QE65S90CATXXU and check first-launch behavior with last-viewed channels from All Channels and Recently Viewed.
- The WGT is unsigned and must be signed by Samsung to App.

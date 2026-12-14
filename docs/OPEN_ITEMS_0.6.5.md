# Teledenizio 0.6.5 — search, time zone, Media Library and startup

Updated: 2026-12-14.

## Implemented

- Removed the inline channel-list search and its filtering/focus/back-key logic. The global search remains.
- Added device-auto timezone and explicit Vilnius, Riga, Dublin, London and Moscow IANA zones. Clock, programme times and EPG date labels use this selection. Auto follows the TV's configured zone; IANA timezone rules apply daylight-saving transitions where applicable.
- Added an optional fullscreen clock with left/right top-corner placement.
- Added per-EPG-source manual time-offset enable/disable and an additional −1/0/+1 hour correction. Both adjustments are opt-in. XMLTV's explicit timezone is parsed first.
- Moved the VPortal link field to Settings > Media Library. The top-level icon remains hidden unless a catalog adapter explicitly marks a catalog ready.
- Added a logo/spinner splash only when a configured remote playlist has no local channel cache. Existing cached channels appear immediately.
- If loading fails with no cache, the splash closes and the channel pane shows an empty-state message.

## Local verification

- `npm test`: 47/47 pass.
- DST formatting checked for Europe/Vilnius in winter and summer; EPG manual shifts checked enabled/disabled and plus/minus one hour.
- UI checks confirm the inline search field is absent, global search remains, and the media icon is gated by readiness.
- Built `build/teledenizio-0.6.5.wgt`; unsigned package must be signed with Samsung to App.

## Remaining work

- The VPortal URL is still only stored and shape-checked. No authenticated catalog request, catalog validation, category loading, caching or VOD playback is implemented. Public Sharavoz documentation describes other player-specific forms, not a confirmed API contract for this `portal::…/vportal` source. See `docs/SHARAVOZ_MEDIA_LIBRARY_ANALYSIS.md`.
- Verify remote-control navigation on the TV for the new timezone and clock controls, the Media Library settings pane and the media button when it becomes available.
- Verify fullscreen clock placement/readability and confirm TV-configured Auto time matches the bottom programme clock.
- Compare EPG time with a known live programme; leave manual offset off unless the source is actually shifted. Check a DST-boundary date with explicit Vilnius/Riga selection if a suitable test date is available.
- Test first launch with no channel cache and an available URL, then with network failure. Confirm cached startup has no loading delay.
- Test that TV remains stable after installing 0.6.5. The 0.6.4 EPG high ceiling and the 422 unmatched channels remain as previously documented; the latter are deferred until another EPG source and Televizo comparison are available.
- AVPlay audio-only/video issue remains deferred; HTML5 stays the requested test path.

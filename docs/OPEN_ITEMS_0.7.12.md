# Version 0.7.12

- Auto EPG matching still prioritizes unique `tvg-id` values. If multiple playlist channels share the same ID, exact and normalized names are tried first, then the ID, then the existing HD/SD relaxed fallback.
- Added a regression test where the standard and HD versions share an ID but have distinct XMLTV channels.
- The TV screenshot's “Archive is not configured” state showed that archive depth was zero, independent of EPG matching. New Sharavoz templates now use Flussonic with six days; saved `link-pile.ch/iptv/p/` sources migrate from Auto/empty depth to Flussonic/six days. Saving Flussonic with no depth also selects six days.
- Playlist parser revision 5 forces one refresh after this migration so cached channel metadata uses the updated archive mode.
- Correction in 0.7.14: Flussonic is the playback URL method; the six-day value must come from each channel's M3U metadata (`timeshift="6"`), not a playlist-wide default. Sharavoz's forced global depth was removed and existing migrated values are cleared.
- Verification: `npm test` passes 125 tests. Samsung TV behavior and matching against the configured provider's actual identifiers still require device verification.

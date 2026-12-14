# Teledenizio 0.6.10 — distinct channel favorites

Updated: 2026-12-14.

## Favorite identity fix

- Favorite keys now combine `tvg-id`, display name and group. Two channel variants sharing a provider ID no longer toggle together.
- Legacy saved keys containing only a duplicated `tvg-id` migrate to the first matching channel in playlist order; other variants are left unselected and can be marked independently.
- Playlist parser revision 4 refreshes the saved list so the migration runs against current channel metadata.
- Added regression tests for shared-ID HD/SD variants, no-ID variants, and legacy-key migration.

## Playlist and screenshot diagnosis

- The supplied OTT M3U returned 1,570 channels. `TV1 HD [LT]` and `TV1 [LT]` have no `tvg-id`; their names and group produce distinct keys in the current logic.
- The Bridge TV screenshot shows the focus outline on `Bridge TV ФРЭШ` and the separate playing-channel background on `Bridge TV ROCK`. Those are the two distinct states previously requested. If both rows are meant to represent the same TV1 favorite toggle, the screenshot does not show enough to identify that exact collision.
- The OTT M3U contains no `portal::` marker, `media24.cc`, or `/vportal` entry. The portal connection is separate from the channel list. Teledenizio currently accepts/saves the portal link, but VPortal catalog retrieval is not implemented.

## Verification

- Run `npm test` locally; include the new favorite identity regressions.
- Reload the local browser app and let parser revision 4 refresh the playlist. Toggle TV1 HD [LT] in Favorite edit mode and check that TV1 [LT] stays unselected, then test the reverse.
- Confirm the VPortal endpoint separately when media-library protocol support is implemented.
- Superseded by version 0.6.11; see [OPEN_ITEMS_0.6.11.md](OPEN_ITEMS_0.6.11.md).

Previous visual icon update: [OPEN_ITEMS_0.6.9.md](OPEN_ITEMS_0.6.9.md). Archive detection details: [OPEN_ITEMS_0.6.8.md](OPEN_ITEMS_0.6.8.md).

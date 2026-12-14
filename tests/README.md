# Local regression tests

Run from the project root with:

```powershell
npm test
```

The suite uses Node's built-in test runner and has no third-party dependencies. It covers:

- EPG matching modes, ID precedence, country/quality preservation and explicit HD/SD fallback.
- Auto EPG matching prioritizes full channel names over duplicated `tvg-id` values when different HD/SD playlist channels share an ID; ordinary unique IDs keep their existing priority.
- M3U group parsing for mixed `group-title`/`EXTGRP` sources, including `EXTGRP` after `EXTINF`.
- Streaming XMLTV chunk parsing, raw channel labels and UTC programme times.
- MSX-only provider relay: EPG uses its exact source allowlist and playlist fallback only accepts the Sharavoz HTTPS M3U path; checks cover direct-first behavior, POST body transport, origin checks, redirects, 500 MiB streaming guard, shared 100-request-per-IP-per-UTC-day counter and unchanged standalone Tizen behavior.
- Flussonic and Xtream catch-up URL generation, including preservation of stream query authorization.
- View-state capture/restore, missing-group fallback, JavaScript syntax, page script references and removal of the unimplemented backup pane.
- Time-zone/DST formatting, optional EPG time adjustment, startup splash/search markup, and media-library shortcut readiness gating.
- Playlist-scoped channel hiding, bulk hide/show draft behavior and stable `tvg-id` identity.
- HTML5 seek-window bounds, absolute programme-position restore and serialized AVPlay seek requests.
- Live-edge protection for forward seek buttons, pointer timeline selection, and remote seeking, with backward seek preserved and archive seeking unchanged.
- Current real TV Guide entries select Live TV without requiring archive metadata; synthetic and upcoming entries retain their distinct handling.
- Channel Up/Down remote keys switch inside the current filtered list (group, favorites, or recent) in windowed and fullscreen playback, while Rewind/Fast Forward use the selected step. Remote Stop toggles Play/Pause, and the visible Stop control is absent.
- Samsung media-key registration covers Play/Pause, Stop and seek keys; dedicated Play and Pause keys resume/pause directly, and Play starts the selected channel when the player was stopped.
- Successful Sharavoz template addition closes the dialog and restores focus; invalid/conflicting additions keep the dialog open to display the reason. The empty-player instructional overlay is absent.
- Full data reset shows a topmost progress indicator, clears app storage even if player shutdown throws, reloads into Favorites, then shows a translated success dialog. Later launches default to Recent.
- Reset confirmation supports directional remote focus between Cancel and Delete; OK activates the focused choice.
- All text fields share one edit-mode rule: while editing, printable keys, deletion and horizontal cursor movement pass through to the native browser/TV keyboard before modal navigation handlers can consume them.
- Browser HLS player manifest startup, audio-track selection, bitrate reporting and teardown.
- Legacy `timeshift` archive detection, Flussonic auto mode and manual Shift override.
- Favorite identity keys keep HD/SD variants separate, including when a playlist repeats a `tvg-id`.
- TV Guide focus/scroll selects the current or resumed archive programme, while LIVE and archive indicators use separate end-aligned elements.
- Reconnect attempt limits, retry intervals, cancellation on stop, and bounded HLS.js buffer configuration.
- Parental-control adult-label detection, manual playlist-scoped overrides, PIN/admin PIN validation, PIN change, 8-hour default and 24-hour expiry, five-language UI labels, and access gates for group/channel/TV Guide/startup playback routes.
- Parental-settings entry: inline PIN field appears in the right pane; the settings content remains locked until the PIN passes; moving to another settings pane or closing settings locks it again. Adult group channel lists start collapsed and expose per-channel statuses only when opened.
- Delete-all-data requests the parental PIN in the shared overlay popup before showing the existing destructive confirmation; rejected/cancelled PIN entry never reaches the reset action. Prompt is translated in all five supported locales.
- Shared text-input behavior: every text-like field in the shipped HTML is enumerated and checked for read-only navigation, activation, fresh keyboard focus, and return to navigation mode. An integration-order regression ensures active text keys pass before modal handlers; PIN remains digit-only.
- Media library: validates legacy `portal::` links through mocked JSON POST responses; accepts full HTTP(S) URLs and auto-detects provider XML or M3U; parses Media24 `<items><channel>` category/stream records and M3U `group-title`; browses linked categories on demand, safely converts provider HTML descriptions to text and extracts poster/metadata, keeps local favorites (100 max) and recent history (10 default, 1–100), restores the previous catalog when leaving those lists, and offers a persistent TV return button. VOD playback exposes audio selection when the player reports alternate tracks; transport keys pass to the shared player. Source URLs/tokens stay out of diagnostics. Tests cover catalog navigation, escaped markup, local list return, transport key forwarding and fullscreen Escape/double-click handling.
- Fullscreen player controls: a configurable 5/10/15/20/30-second inactivity timer (5 seconds by default), mouse click/drag seeking on the timeline, and remote focus plus left/right seek steps. Live forward seeking is clamped three seconds behind the seekable edge to avoid crossing the live point; backward seeking remains available. The visible Stop button is removed; Play/Pause remains, and remote Stop toggles pause/resume. The timeline refresh starts on fullscreen entry; streams without a seekable window show a LIVE clock instead of placeholder times. Media-library layout reserves the details pane for poster/metadata; Left returns from items toward categories, and parent navigation restores the selected category. Regression checks cover setting persistence, Romanian/five-language labels, persistent TV mode button, controls focus/visibility wiring, pane sizing and category return focus.

These are local logic and package-structure tests. They do not prove playback support, TV remote focus behavior, provider archive access, or performance on the Samsung QE65S90CATXXU.

- Localization regression coverage now requires the same non-empty translation keys in English, Russian, Lithuanian, Latvian, and Romanian, and verifies every data-i18n/placeholder key used by the page. English remains the default and is the fallback when the selected pack or key is unavailable.

- Chrome autoplay-policy handling: NotAllowedError shows a translated Play prompt and does not enter the reconnect loop. Browsers may require a user gesture before starting audible media.
- Refresh scheduling migrates old playlist startup schedules to weekly and old EPG Auto/startup schedules to daily; new playlists default weekly and new EPG sources default daily. UI coverage confirms the EPG Auto choice is removed.
- Sharavoz templates and `link-pile.ch/iptv/p/` playlists select Flussonic while archive depth stays channel-specific from M3U metadata such as `timeshift="6"`; a parser revision refreshes cached channel metadata after migration.
- Archive-depth behavior verifies playlist metadata is the default, with a manually entered global value (for example six days) overriding per-channel metadata.
- Leaving Settings or dismissing the post-reset success notice restores focus to the selected channel or current group, avoiding an extra Back press.
- Settings navigation moves horizontally between the sidebar and the active pane, retains the selected pane across opens, and restores the last focused control. Playlist refresh diagnostics report archive marker counts from M3U independently of EPG.
- Home/refresh behavior keeps the active playing channel and group; without active playback it selects Recent and focuses the latest saved channel when available. A guide with 1–11 programmes settles for five seconds before rendering; a guide with zero programmes renders immediately.
- In playlist and EPG editor dialogs, Down moves focus to Save when the last editable field has no next geometric focus target.
- Saving archive mode/duration triggers a playlist reparse; an EPG match with zero programme records clears stale guide cache immediately.
- Vertical remote navigation in settings follows form order, including checkbox inputs; horizontal navigation retains directional movement.

- TV Guide live-selection regression: choosing the currently airing programme tunes/restarts the channel even when that channel is already selected; if archive playback is active, it returns to live instead.
- Full EPG refresh computes the duplicate-`tvg-id` map in the refresh scope before asynchronous downloads finish and batched channel matching begins.

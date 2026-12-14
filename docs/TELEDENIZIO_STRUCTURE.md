# Teledenizio project structure

The Tizen package is intentionally organized by responsibility:

```text
tizen-app/
  config.xml                 Tizen package metadata and privileges
  index.html                 screen composition and semantic element IDs
  css/                       visual layers and focus states
  js/
    core/                    application orchestration
      app-controller.js      current coordinator; extraction boundary
      startup-screen.js      first-load splash state
    epg/                     XMLTV parsing, matching and program refresh
      epg-manager.js         selectable ID/name matching, XMLTV refresh and diagnostics
    i18n/                    language packs, Russian fallback
    navigation/              remote/focus behavior boundary
      view-state.js          capture/restore selected group, position and screen mode
    pairing/                 QR and phone-pairing transport boundary
    player/                  HTML5/AVPlay adapter and fullscreen clock
      fullscreen-clock.js    local/IANA time formatting and fullscreen clock badge
    guide/                   programme preview and catch-up URL generation
    settings/                settings schema and persistence boundary
      playlist-settings.js   saved playlist list and active-list draft
      channel-visibility.js playlist-scoped hidden-channel state and bulk edits
      epg-settings.js        XMLTV source list and draft/save lifecycle
    media-library/           VOD source draft and conditional home shortcut
      media-library.js       full-URL source detection (Media24 XML/M3U or VPortal), safe diagnostics, category browsing and playback handoff
```

The channel-visibility module powers the Groups and Channels settings pane: expand a group to toggle individual items, or filter and bulk-toggle search matches.

A feature should be changed in its own folder and only expose a small API to `core/app-controller.js`. Labels must be added to all language packs. Settings must keep the same three-part naming: `settings-*` DOM id, language key, and `teledenizio.*` localStorage key.

Current extraction status: player, EPG processing, playlist settings, EPG source settings, QR renderer and language packs are separate modules. The controller coordinates screen changes and persistence commits. Playlist and EPG edits remain drafts until the settings Save action.

The settings sidebar currently omits backup/restore because the feature is not implemented; do not add a placeholder pane until a working backup component exists.

In 0.6.5 the unreachable inline channel search was removed; the global search remains. The fullscreen clock and startup splash are separate UI components. Media Library source editing lives in Settings. From 0.6.22, it accepts full provider URLs and detects the observed Media24 XML category index, direct M3U lists, or the legacy VPortal wrapper. In 0.6.23 the catalog uses the shared three-pane workspace: media-library.js owns its navigation and local Favorites/Recently watched; app.css toggles `workspace.media-library-mode`; the common player remains in the right pane and receives the `vod` content kind. Details update from item focus and use only metadata provided by the source. Browser fullscreen changes are reconciled by app-controller.js so Escape clears the player CSS fullscreen state. Browser CORS, provider playback, expired direct URLs and Samsung TV behavior still require device verification.

In 0.7.0, Favorites/Recently watched preserve the current catalog as a return point and the Media Library key handler yields playback keys to app-controller.js. Provider HTML descriptions are reduced to safe text and image URLs before rendering. The top-bar TV button and second click on the Media Library button exit this mode. VOD audio selection is connected; subtitle selection and runtime video-quality selection remain unimplemented.

Local regression tests are in `tests/` and run with `npm test`; see `tests/README.md` for scope and device-test limits. OTTPlayer's public workflow and its relevance to Teledenizio are summarized in `docs/OTTPLAYER_REFERENCE_ANALYSIS.md`.

All text-like controls use `core/remote-controls.js` for the same navigation/edit lifecycle. When changing a field or adding a modal, extend the shared-input test that enumerates text fields in `index.html`; also ensure the active-input key path returns before modal-specific key handlers. Unit tests cover the app's input wiring, while native Samsung keyboard behavior still needs a TV check.

## EPG matching (0.4.13)

Matching mode is stored in `teledenizio.epgMatchMode` and selected in the Guide settings pane. Modes are `auto`, `tvg-id`, `exact-name`, `normalized-name`, and `name-hd-sd`:

- `auto`: unique ID → exact full name → normalized full name → quality-suffix fallback. If multiple playlist channels share one ID, name matching runs before that shared ID so HD/SD variants can map to separate XMLTV entries; the ID remains a fallback if names do not match.
- `tvg-id`: ID only.
- `exact-name`: exact case-insensitive full display name.
- `normalized-name`: ignores case and punctuation while retaining country and quality tokens.
- `name-hd-sd`: exact and normalized name matching, then a fallback that ignores HD/SD; prefers the same quality if available.

The XMLTV parser preserves raw display names. `epg-manager.js` owns normalization, candidate selection, method counters and per-channel Lithuanian diagnostics. Diagnostic URLs redact recognized credentials. Changing the mode is saved with the settings and triggers a refresh of the active EPG sources. EPG source schedules default to daily (24 hours); legacy Auto/startup values migrate to daily.

Playlist refresh schedules default to weekly; legacy startup-refresh values migrate to weekly. Manual refresh remains available. App startup and the no-playback state use Recent; playlist refresh preserves a channel that is actively playing and otherwise returns to Recent, focusing the most recently launched channel when it is still available.
# Parental control

- `tizen-app/js/settings/parental-control.js` owns adult-label matching (`XXX`/`Adult`), playlist-scoped group/channel lock overrides, PIN verification/change, in-memory access expiry, and rendering the parental-control list.
- The app controller uses the same authorization gate when entering protected groups, selecting a channel, opening a TV Guide programme, and restoring the last channel/archive. This gate is applied before the shared PlayerManager dispatches to HTML5, HLS.js, or AVPlay.
- All user-facing labels and expiry choices belong in the four language packs. Do not add product strings directly to the component or controller.
- The settings page uses an inline PIN gate in the right content pane. Leaving that pane or closing Settings relocks the parental-control editor; playback unlock expiry is a separate control.
- See [parent-control detection research](PARENTAL_CONTROL_DETECTION_RESEARCH.md), [version 0.6.15 notes](OPEN_ITEMS_0.6.15.md), [version 0.6.16 entry fix](OPEN_ITEMS_0.6.16.md), [version 0.6.17 input handling](OPEN_ITEMS_0.6.17.md), and [version 0.6.18 inline PIN gate](OPEN_ITEMS_0.6.18.md).


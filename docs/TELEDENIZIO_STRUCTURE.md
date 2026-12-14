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
      media-library.js       local source settings; exposes readiness gate for future catalog adapter
```

The channel-visibility module powers the Groups and Channels settings pane: expand a group to toggle individual items, or filter and bulk-toggle search matches.

A feature should be changed in its own folder and only expose a small API to `core/app-controller.js`. Labels must be added to all language packs. Settings must keep the same three-part naming: `settings-*` DOM id, language key, and `teledenizio.*` localStorage key.

Current extraction status: player, EPG processing, playlist settings, EPG source settings, QR renderer and language packs are separate modules. The controller coordinates screen changes and persistence commits. Playlist and EPG edits remain drafts until the settings Save action.

The settings sidebar currently omits backup/restore because the feature is not implemented; do not add a placeholder pane until a working backup component exists.

In 0.6.5 the unreachable inline channel search was removed; the global search remains. The fullscreen clock and startup splash are separate UI components. Media Library source editing now lives in Settings; the home icon is shown only when a catalog adapter explicitly marks the catalog ready. The current Sharavoz VPortal catalog adapter is still missing, so saving a correctly shaped link does not mark the catalog ready.

Local regression tests are in `tests/` and run with `npm test`; see `tests/README.md` for scope and device-test limits. OTTPlayer's public workflow and its relevance to Teledenizio are summarized in `docs/OTTPLAYER_REFERENCE_ANALYSIS.md`.

## EPG matching (0.4.13)

Matching mode is stored in `teledenizio.epgMatchMode` and selected in the Guide settings pane. Modes are `auto`, `tvg-id`, `exact-name`, `normalized-name`, and `name-hd-sd`:

- `auto`: exact ID → exact full name → normalized full name → quality-suffix fallback.
- `tvg-id`: ID only.
- `exact-name`: exact case-insensitive full display name.
- `normalized-name`: ignores case and punctuation while retaining country and quality tokens.
- `name-hd-sd`: exact and normalized name matching, then a fallback that ignores HD/SD; prefers the same quality if available.

The XMLTV parser preserves raw display names. `epg-manager.js` owns normalization, candidate selection, method counters and per-channel Lithuanian diagnostics. Diagnostic URLs redact recognized credentials. Changing the mode is saved with the settings and triggers a refresh of the active EPG sources.

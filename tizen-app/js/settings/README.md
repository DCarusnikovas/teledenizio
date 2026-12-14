# Settings

The settings screen is declared in `index.html` under `#settings-modal`.

`playlist-settings.js` owns the saved playlist list, per-playlist options and the single active playlist. It migrates the former single-URL setting and stages edits until the main Save action. Only the active playlist is refreshed at startup; its channel cache is isolated by playlist ID.

`epg-settings.js` owns EPG-source editing and the draft/save lifecycle. Each source has its own enabled state, XMLTV URL, update interval, last-update timestamp and time offset. Playlist options select all sources or a per-playlist subset.

The core controller commits drafts and coordinates refreshes. New visible text belongs in all four language packs.

# Diagnostics

`diagnostics.js` keeps a small, local-only error journal for the TV app. It captures uncaught JavaScript errors, unhandled promise rejections, `console.error`, player failures, and explicit EPG outcomes. Matching entries are grouped with a repeat count.

Entries expire after seven days and the journal keeps at most 80 distinct entries. Details are capped so a long stack trace cannot fill TV storage. The settings pane renders the entries, shows the selected entry's details, and clears the journal.

This module does not send logs over the network. URLs, credentials/tokens and raw M3U/XML payloads are redacted before entries are saved or mirrored to `console.error`. EPG source status is stored separately with each source's last successful update time and most recent error.

Playlist, EPG and video requests still go directly from the browser/TV to the user-configured provider; the provider will see the device's network request. No telemetry or playlist/log upload endpoint is configured in the app. In the browser version, the journal is stored in this origin's local storage and can be inspected from Settings → Error Console.

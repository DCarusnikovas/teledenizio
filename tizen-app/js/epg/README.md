# EPG

`epg-manager.js` downloads XMLTV and applies the saved matching mode: auto (`tvg-id` → exact full name → normalized full name → HD/SD fallback), ID only, exact name, normalized name, or name with HD/SD fallback. Normalization preserves country and quality labels; only the final fallback ignores quality labels and prefers the same quality when available. Lithuanian channel diagnostic entries report the source and matched XMLTV IDs, count, strategy and catch-up URL with credentials redacted.

Each EPG source appears as a card and opens its own editor for name, URL, enabled state, update interval and time offset. The source list displays the active count against a two-source TV recommendation. Failed downloads leave the existing cached programme text intact. Manual refresh bypasses the update interval. XMLTV `.gz` is supported when the TV browser exposes the gzip `DecompressionStream` API; otherwise the user gets a clear request for an uncompressed `.xml` URL.

The module is intentionally separate from archive playback. EPG provides programme times; the playlist archive type describes how a time-shift URL is formed.

`xmltv-stream.js` reads XMLTV through `fetch()` response streams and feeds a small tokenizer as each chunk arrives. The parser yields to the UI every few milliseconds and retains only a bounded set of near-term programme records. Stream-capable TVs have no total-download-size cap. Browsers without readable response streams use an XMLHttpRequest fallback capped at 128 MB; compressed `.gz` sources require streaming decompression support.

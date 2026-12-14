# Memory and long-session review

Updated: 2026-12-13

## Short answer

The app does not periodically clear the JavaScript heap. The TV browser/runtime garbage collector reclaims objects after the app drops all references to them. Persistent `localStorage` is separate from live heap memory: it survives restarts and does not automatically disappear when an object becomes unreachable.

There are some useful bounds already, but they do not prove that a long session or a very large EPG feed cannot exhaust memory. The actual heap and media decoder pressure must be checked on the target TV.

## Existing bounds and cleanup

- Channel-list rendering is windowed to 40 DOM rows. The full parsed playlist remains in memory as channel objects.
- Recent history is normally 10 items and is capped at 100 by the setting.
- Diagnostics retain at most 80 grouped records; each detail is capped at 5,000 characters and entries expire after seven days.
- XMLTV is streamed where Fetch streams are available. Parsing yields after up to 200 records or about 10 ms, reducing long UI-thread stalls.
- Version 0.6.4 accepts at most 200,000 programme records per XMLTV source and at most 400 records per channel. It only keeps records from the previous seven days through 48 hours ahead, and trims titles/descriptions to 240/600 characters. The higher cap fixes source-order starvation but increases peak heap use; physical TV memory testing remains essential.
- Since 0.6.1, the XMLTV parser prefilters channel declarations against the active M3U ID/name index and skips programme objects for unrelated XMLTV IDs while counting them. This reduces retained data for broad EPG feeds; it does not reduce bytes that must be downloaded or scanned.
- At most two EPG sources can be enabled in the settings UI, so the parser's per-source cap can allow up to 400,000 retained programme objects across two feeds during refresh/matching. This is a conservative ceiling, not a measured safe budget.
- The XMLTV source's total file size is not equal to JavaScript heap use when Fetch streaming is available: the parser receives response chunks and discards processed XML text. However, the current implementation retains accepted programme objects and source indexes in memory. The XHR fallback buffers response text up to 128 MiB.
- The programme list renders the selected channel's EPG entries into DOM nodes (up to 400). When another channel is previewed, the old list is detached and can be collected, but rebuilding large lists on rapid channel focus can create CPU and GC spikes.
- The current-channel guide cache in `localStorage` holds one channel's programme list per playlist. The app lazily restores it for a matching channel identity.
- The error log and recent history have explicit caps. The playlist channel cache is persisted in `localStorage`; it is loaded back into memory at launch.
- Two application intervals are started once: the programme clock (30 s) and EPG progress poll (500 ms). They do not multiply per channel.
- Toast timeouts are cleared before a replacement toast timer is started. DOM rows are recreated on render; their listeners are attached to those nodes, not accumulated on every channel action on a permanent parent.
- AVPlay is explicitly stopped/closed when the user stops playback, exits, or the document becomes hidden.

## Issue corrected in this review

Before each channel selection, the controller called `AVPlay.open(newUrl)` without stopping/closing the currently playing instance. Samsung documents `open()` as valid only in `NONE` or `IDLE`; `stop()` returns the player to `IDLE`, and `close()` removes the instance. The channel-switch path now calls the common player stop first, and AVPlay stop/close are handled independently so a failure in one does not skip the other. This both releases the prior playback session and avoids opening a URL from an invalid player state. AVPlay stop also invalidates pending seek callbacks and clears the queued seek amount; HTML5 stop clears media event callbacks before removing the source.

Samsung reference: [AVPlay state limitations and player lifecycle](https://developer.samsung.com/smarttv/develop/guides/multimedia/media-playback/using-avplay.html).

## Remaining memory/performance risks

- The programme cap is per XMLTV source, not a global memory budget. EPG parsing currently retains parsed feeds until matching is complete, then selected programme arrays remain attached to channel objects. Peak memory can therefore still be substantial with two large feeds.
- Fetch streams avoid holding a full XMLTV response string, but parsing still retains accepted programme objects and channel-name indexes. Until refresh completes, multiple feed maps can coexist. The XHR fallback buffers response text up to 128 MiB.
- M3U refresh uses `response.text()`, so the complete playlist body and parsed channel array briefly coexist. For the supplied 817-entry feed this is likely modest; much larger feeds need profiling.
- Every previewed channel can rebuild up to 400 programme DOM rows. A virtual window for the guide would reduce repeated allocation on fast navigation.
- There is no app-level heap monitor or measured memory budget in this code. Do not treat the numeric parser caps as proof of safety on the physical TV.
- Browser GC is automatic and cannot be reliably forced by the app. A leak is fixed by removing retained references/listeners/timers/media sessions, not by calling a guessed “clear memory” API.

## Recommended next improvements

1. Profile long playback and EPG refresh on QE65S90CATXXU, including repeated channel changes and app open/close. Capture available web inspector heap snapshots if supported.
2. Replace simultaneous in-memory feed maps with a bounded worker plus IndexedDB generation cache. Parse incrementally, keep only the configured time window and matched XMLTV IDs, write small batches, and publish the new generation only after a successful refresh. Retain the last good generation if a download or parse fails. Keep a safe aggregate record budget measured on QE65S90CATXXU.
3. Virtualize EPG programme rows as well as channel rows; keep a small visible window and stable scroll/focus state.
4. Consider streaming M3U parsing if future playlists are much larger than the current 817-channel source.
5. Add stress scenarios for a long sequence of channel changes, large XMLTV feeds and playlist refresh while playback continues. Keep these separate from correctness tests because device memory behavior is model-specific.

## Verification status

This review is based on source inspection. The AVPlay lifecycle cleanup was refined for release 0.5.1, but no test suite or real-TV long-session stress run was performed for this release. Target-TV verification remains necessary.
# Long live-stream sessions and buffering (0.6.13)

## What the app currently buffers

- Samsung AVPlay is configured with a bounded buffer in seconds. The selected presets map to 4, 6, 10, 15, 20, or 30 seconds; the default is 10 seconds. It does not intentionally retain the full viewing session.
- The HLS.js browser player now explicitly caps its forward buffer at 30 seconds, back buffer at 30 seconds, and maximum forward buffer at 60 seconds.
- Plain HTML5 playback delegates buffering to the browser media engine. The app does not download and retain an eight-hour recording; the exact rolling buffer and decoder memory are controlled by the browser/platform.
- Approximate compressed media held by a seconds-based buffer is `bitrate (Mbit/s) × seconds ÷ 8`. For example, 25 Mbit/s for 30 seconds is about 94 MB of media data, before decoder/surface and implementation overhead. Resolution alone does not determine the memory use; bitrate and platform decoder behavior matter.

These bounds reduce unbounded growth from retaining playback history, but cannot guarantee that a TV/browser/codec has no long-session leak. Run an 8–12 hour session on the target Samsung TV and check whether playback stays stable.

## Reconnect behavior

- Playback settings now include retry count (default 5, allowed 1–100) and retry delay (default 5 seconds, allowed 1–60 seconds).
- After a player reports a load/connection failure, the top status shows the retry counter. When the retry limit is exhausted, playback stops retrying and the local diagnostics journal records the failure.
- A successful playback start resets the retry counter. Changing channels, stopping playback, or hiding the app cancels a pending retry.
- The active stream URL is held only in player memory for retries; it is not saved by this feature.
- Retry policy is shared by HTML5, HLS.js, and Samsung AVPlay. Provider failures, unsupported codecs, DRM, or autoplay restrictions may remain unrecoverable; retries cannot make unsupported streams playable.

## Verification still needed on TV

- Observe memory and stability during 8-hour and 12-hour HD/4K sessions, including after several channel changes.
- Cause a temporary network outage and verify the configured retry count/interval, visible reconnect status, recovery, and final stop.
- Confirm whether AVPlay reports every relevant disconnect through `prepareAsync` failure on QE65S90CATXXU. Device-specific playback callbacks need physical-TV validation.


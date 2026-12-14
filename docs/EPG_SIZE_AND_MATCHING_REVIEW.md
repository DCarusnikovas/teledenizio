# XMLTV size, memory and channel matching

Updated: 2026-12-13. The visible size and match diagnostics were added in 0.6.1; the 30,000-record starvation issue was corrected in 0.6.4. See `docs/EPG_FIRST_PLAYLIST_COMPARISON.md` for measured source results.

## What the app currently does

- On TVs with Fetch stream support, Teledenizio reads the response in chunks and passes them to an incremental XMLTV parser. It does not keep a second 200+ MB copy of the complete XML text in JavaScript memory.
- Version 0.6.1 builds a compact ID/name index from the active M3U before parsing. As each XMLTV channel declaration arrives, the parser decides whether it can match a playlist channel. Programme records for unrelated XMLTV IDs are counted and skipped without being retained. Channel names are retained only for relevant IDs. Matching modes preserve their configured ID, exact, normalized, country and HD/SD fallback order.
- For relevant IDs, the parser retains programme objects for the previous seven days through 48 hours ahead, up to 200,000 accepted programmes per source and 400 per XMLTV ID. With two active sources, relevant parsed feed maps can still remain live together during channel matching. This parsed-object heap use is separate from the XML file's byte size.
- The older XHR fallback buffers the full response text and is limited to 128 MiB. A feed larger than that requires working Fetch streaming on the TV.
- Each successful source records its last successful load time, XML bytes delivered to the parser after decompression, XMLTV channel count, raw programme tag count, retained programme count, unrelated-channel count, out-of-window count, invalid-record count and count rejected by parser memory limits.
- The EPG pane also stores the last matching run's channel totals, match methods and up to 30 unmatched channel names; it shows the first eight names in the settings summary. These numbers remain local to the TV.

## Interpreting 128 / 1362

The numerator counts playlist channel objects for which the selected EPG feeds contain a usable XMLTV ID with programme records inside the parser's time window. The denominator is all parsed playlist channels. It does not mean that 128 records were found in the XML file. In 0.6.4, local replay of the supplied 1,362-channel playlist and XMLTV counted 344,217 programme tags; the former 30,000 accepted-record ceiling ended before later channel schedules and yielded only 135 matched channels. With the ceiling raised to 200,000, the same parser matched 940/1,362 (69%). The confirmed original cause is early global truncation; the remaining 422 unmatched channels are still a separate coverage/name-mapping problem and need diagnosis on the TV and against additional EPG aliases/sources.

## Recommended large-feed architecture

The first memory-saving step now skips programme rows whose XMLTV channel cannot map to this playlist. A larger follow-up is to move parsing off the UI thread and write selected programme rows to IndexedDB in bounded batches under a staging generation. After the whole source set succeeds, atomically point the app to the new generation and release the old one. On failure, keep the last good generation. At guide display time, query only that channel's required date range rather than keeping every parsed source map in live objects. Merge multiple sources by explicit source priority and fill missing channel/time ranges without duplicating programmes.

This avoids retaining both the entire XML and every parsed EPG object in app memory. IndexedDB still consumes persistent TV storage, so keep a date window, per-channel limit, aggregate size ceiling and old-generation cleanup. Device testing must confirm Worker, streaming decoder and IndexedDB quota behavior on the target Samsung TV.

## Reference review

- AquaPlay's public Samsung repository contains release/install information, not its application source. Its public README describes past guide data and EPG features, but does not document how its internal parser/cache works. Do not infer its implementation from UI behavior alone.
- The open-source Open OTT Play hosted EPG worker is a useful architecture reference: a worker parses XML in short slices, writes programme rows to IndexedDB batches, keeps generation metadata and queries guide rows by channel. Its current worker receives a transferred byte buffer, so it demonstrates worker isolation and durable bounded records, not end-to-end streamed network download. Teledenizio should prefer network streaming plus worker parsing where the target runtime permits it.
- No code from those projects was copied into Teledenizio.

## Next measurements

1. Install the next WGT and refresh the same EPG source.
2. Read the displayed XML size, XMLTV channel count, records, relevant/unrelated counts, out-of-window/invalid/limit counts and last-match summary.
3. Version 0.6.4 raises the global record ceiling to 200,000; local replay retained 164,252 records and discarded 28,159 at limits, mostly due to the per-ID cap. This raises memory pressure and is not yet validated on the target TV. If device memory is unstable, revert the ceiling and prioritize the worker/IndexedDB generation design rather than increasing it further.
4. Use unmatched-name samples and per-channel diagnostics to distinguish absent XMLTV identities, absent programme rows, and names requiring explicit aliases. Do not apply fuzzy matches automatically: near names can refer to different country feeds or channels.
5. Record whether the TV has Fetch streams available; if not, the current 128 MiB XHR fallback cannot handle the roughly 227 MB source.

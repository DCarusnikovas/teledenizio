# Teledenizio 0.6.1 — EPG size and match diagnostics (superseded by 0.6.2)

Updated: 2026-12-13. This increment follows 0.6.0; the Media Library scaffold remains unchanged.

## Added in 0.6.1

- EPG source rows now show the last successful load time and XML payload size as delivered to the parser after decompression.
- Source metadata shows XMLTV channel declarations, all programme records encountered, records retained, and records dropped specifically because of the parser's 30,000/global or 400-per-channel limits.
- The XMLTV parser builds an ID/name index from the active M3U and skips programme records for XMLTV IDs that cannot match any playlist channel, while counting those skipped records.
- The EPG settings pane shows the last channel match run per active playlist, match method totals in diagnostics, and up to eight names from the unmatched sample. Detailed diagnostics retain a sample of up to 30 names.
- Matching statistics and counts stay local to the TV. No source URL or authorization token is included in these new counters.
- Updated memory/matching analysis and compared available AquaPlay and Open OTT Play references in `EPG_SIZE_AND_MATCHING_REVIEW.md`.

## Diagnosis still open

The observed 128 / 1362 result does not by itself establish the cause. The denominator is all M3U channels; the numerator is channels for which a selected XMLTV source has a matching ID/name and at least one usable programme in the app's retained time window. On the next refresh, use XMLTV channel count, raw/stored/dropped record counts and the unmatched-name sample to separate source coverage, matching identity and parser truncation.

## Recommended architecture before increasing limits

Move XMLTV parsing off the UI thread into a Worker, use bounded batches into IndexedDB under a staging generation, and atomically publish the new data only after every selected source parses successfully. Keep the last good cache on failure. Query programmes by channel and required date window; merge sources with explicit precedence and fill only missing schedules. Do not retain simultaneous full parsed maps from multiple feeds. Confirm Worker/IndexedDB quotas and streaming behavior on QE65S90CATXXU.

## Validation

- `npm test`: 29/29 passed, including prefilter rules, irrelevant XMLTV record skipping, stream size and parser-counter assertions.
- JavaScript syntax, widget XML, package version 0.6.1 and WGT archive contents validated. Built `build/teledenizio-0.6.1.wgt` (unsigned; Samsung to App must sign it).
- No 227 MB source was available in the workspace for a fresh reproduction, and the change has not yet been tested on the physical TV. Therefore the concrete cause of 128/1362 remains unconfirmed.

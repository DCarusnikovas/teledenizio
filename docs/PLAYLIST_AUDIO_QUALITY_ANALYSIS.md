# IPTV playlist: audio, quality and catch-up inspection

Updated: 2026-12-13

## Sources inspected

- The previously supplied playlist saved locally as `.tmp/user-playlist.m3u`.
- The newly supplied protected primary link and the legacy link. Credentials and complete protected URLs are deliberately not recorded here.

Only playlist text and one representative HLS manifest were requested. No video segments were downloaded.

## Findings

### Previously saved playlist

- 1,362 channel entries.
- No `tvg-id`, `catchup-source`, `tvg-audio`, or quality/resolution attributes in the M3U entries.
- The file uses `#EXTGRP` for channel grouping; the `#EXTINF` entries do not declare selectable audio or quality variants.
- This playlist file alone cannot tell the player which alternate audio tracks or renditions the provider may expose inside each stream.

### New primary and legacy links

Both endpoints return M3U playlists with the same high-level structure: 817 entries, 817 `tvg-id` values and 817 `group-title` values, across 14 groups. The channel names include HD labels, but those labels do not themselves prove that quality can be switched during playback. The responses are not byte-identical; short-lived or per-link authorization values may differ, so no credentials are retained here.

The M3U entries contain:

- 514 channel names marked HD.
- No `tvg-audio` or explicit resolution/quality attributes.
- 553 entries with `catchup="default"`, a `catchup-source` template and `timeshift` metadata. The provider template uses a channel-specific HLS path with `${start}` and `${duration}` placeholders and an authorization query parameter. The credential is omitted from this document and must be redacted from logs.
- `catchup-days` metadata on all 817 entries; values observed range from 0 to 14. A zero value should be treated as no archive until provider behavior confirms otherwise.
- Names such as English- or Russian-language services appear as separate channel entries. That is not evidence of switchable audio tracks for one channel.

One representative HD stream URL was requested only to inspect its HLS manifest. It returned HLS with one 1920×1080 video variant and no declared alternate audio renditions. This confirms that the inspected stream does not advertise an audio selector or a second quality in that manifest. It does not establish that every channel has the same manifest structure; other channels may differ.

## What this means for Teledenizio

1. Keep channel-level HLS audio/quality discovery separate from M3U channel metadata. For HLS, inspect the stream manifest and show audio or quality controls only when AVPlay/browser playback exposes actual alternatives.
2. Do not treat separate `HD`/`SD` channel entries as quality choices for one channel. They are separate playlist entries unless their manifests establish a shared master stream.
3. Implement this provider's archive from each entry's `catchup-source`, `catchup` and `catchup-days` metadata. Preserve the `${start}` and `${duration}` substitutions, URL-encode time values as required, retain the provider authorization query for playback, and never write it to diagnostics.
4. The observed `catchup="default"` metadata does not prove that Teledenizio's explicit Flussonic mode is needed or that forcing it is equivalent. Compare generated archive URLs with the provider's expected behavior and verify on the TV. Keep standard catch-up parsing and any provider-specific override as distinct options.
5. The 0.5.0 selector uses tracks reported by the active player; playlist labels alone do not prove audio switching or arbitrary quality selection. Validate a known multi-track channel and a multi-rendition HLS stream on the TV.

## Teledenizio 0.5.0 implementation

The player now asks AVPlay for the actual audio tracks after playback is ready and exposes an on-screen selector only when multiple tracks are reported. HTML5 uses the browser's `audioTracks` interface if present. AVPlay's playback settings include an initial adaptive HLS bitrate preference (Auto / Lowest / Average / Highest). This is a starting preference, not a locked quality selector. Automated adapter tests mock both APIs; the protected provider's tested HD stream still offered one video rendition and no alternate audio, so the controls correctly remain unavailable for that stream unless another channel exposes alternatives.

## Evidence limits / next verification

- The primary and legacy playlist structures were counted, but protected stream manifests were not exhaustively fetched.
- The inspected stream manifest had a single 1080p variant and no alternate audio. Other channels need targeted checks if the user identifies one known to offer Russian/English audio or multiple qualities.
- Archive URL construction has not yet been validated against a past programme on the television. Test one channel with `catchup-days` greater than zero and one with zero; verify authorization remains private in logs.
- Current Teledenizio has no audio-track or quality selector. Its AVPlay/player surface must be queried at runtime; controls should be hidden when the stream exposes only one option.

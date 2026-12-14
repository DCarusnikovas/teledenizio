# IPTV adult-channel detection — research and proposed rules

Updated: 2026-12-14.

## What playlist data can tell us

M3U/M3U8 does not give every provider one universally implemented adult-content flag. In practice, players infer it from provider metadata and names. A documented player-specific M3U extension is `censored="1"`; Friendly IPTV documents that this marks a channel as adult and causes a PIN prompt when parental control is enabled. This attribute is useful when present, but must be treated as an optional provider convention, not a guarantee across all playlists.

Providers commonly mark content in `group-title` or the channel display name, using terms such as `18+`, `+18`, `XXX`, `Adult`, `Erotic`, `Porn`, or local-language equivalents. Players and playlist filters use keyword matching on group/category names and channel names. This is heuristic: it can miss renamed items and can produce false positives. For example, `Adult Swim` is not necessarily adult content and should be allow-listable.

EPG metadata is a separate signal. XMLTV has a `<rating>` element attached to a programme, so it can label individual programme entries when the source provides a recognised rating scheme. It is not a reliable channel-level classification: one programme's rating should not automatically mark every programme or the whole channel as adult.

At the time this research was first written, the app did not parse the M3U `censored` attribute or run adult-keyword classification. Version 0.6.15 implements only the requested `XXX`/`Adult` name and group matching; `censored` remains unsupported and is not assumed to be universal.

## Implemented in 0.6.15

- Automatic group/channel matching for whole-word `XXX` and `Adult`, with `Adult Swim` excluded to avoid a known common false positive.
- Per-playlist manual group and channel lock overrides. Locked categories/channels are PIN-gated when entered or played; discovery through global search, favorites, recent history, TV Guide, and startup restore reaches the same gate before playback.
- Default PIN `0000`; fixed admin PIN `1982`; PIN change requires two matching visible four-digit inputs.
- Access grant defaults to 8 hours and can be set to 10 minutes, 30 minutes, 1, 4, 8, or 24 hours. Grants are in memory only, so restarting the app clears them even if a longer period was selected.
- Russian, English, Lithuanian, and Latvian UI labels are tested for completeness.
- Local unit coverage includes detection, whitelist behavior, overrides, playlist scoping, PIN update/admin access, expiry, and the guarded playback entry paths.

## Proposed classification precedence

1. **Manual choice per channel or group** — user-defined Adult/Not adult; explicit manual choice wins over automatic detection.
2. **Explicit playlist flag** — `censored="1"` and any other known provider-specific adult flag, if encountered. Parse values conservatively (`1`, `true`, `yes`). Preserve the original value for diagnostics without logging stream URLs.
3. **Explicit group/category words** — match a curated, case-insensitive, Unicode-normalized set in `group-title`, `EXTGRP`, and the resolved group label. A clearly adult group is the strongest text-based signal.
4. **Explicit channel-name words** — inspect the visible channel name and `tvg-name`, using whole-token/phrase matching rather than arbitrary substrings. `XXX` and `18+` are signals, not proof; a review/allow-list is needed for collisions.
5. **Optional EPG programme rating** — only gate a specific programme if the XMLTV rating system/value is configured and understood. Do not promote one programme rating to a channel-wide adult label by default.

Unknown, missing, or conflicting evidence should not silently delete or permanently hide channels. Show detected items in a reviewable parental-control list and let the user override each group/channel.

## Suggested user-facing behavior

- Keep all playlist entries intact. Classification should be app-side metadata, never a rewrite of the provider playlist or stream URL.
- Offer a parental-control setting to require PIN for detected adult groups/channels. Do not make keyword detection itself a destructive filter.
- Apply the lock consistently in groups, All Channels, Favorites, Recently Viewed, global search, TV Guide, and direct channel selection; otherwise a locked item can leak through another screen.
- Provide manual lock/unlock for a channel and a whole group, plus an allow-list/override for false positives.
- Keep classification results scoped to the playlist/source and refresh/re-evaluate them when that source is updated, while preserving manual overrides by stable channel identity where possible.
- Adult detection is label-based, not video recognition. An unmarked stream cannot be reliably classified by this player from its URL or playback alone.
- A PIN gate is an in-app household safeguard, not cryptographic protection of playlist URLs stored on the device.

## Suggested regression-test cases before implementation

- `censored="1"` marks a channel; `censored="0"` does not.
- Matching is case-insensitive and handles whitespace/Unicode normalization.
- Adult group labels mark all group members; explicit channel names can mark a single channel.
- `Adult Swim` and unrelated substrings such as `XXX` inside a larger ordinary word do not auto-lock by default; manual override can change either result.
- Manual “not adult” overrides automatic matches; manual “lock” works without a keyword match.
- A locked channel cannot be opened through All Channels, Favorites, Recent, search, guide, or last-channel restore without PIN authorization.
- Adult classification never edits the source M3U or exposes URLs/tokens in diagnostics.
- Programme-level XMLTV ratings affect only that programme when a rating system mapping is configured.

## References

- [Friendly IPTV 1.1.9 manual — parental control and `censored` M3U attribute](https://f-player.ru/uploads/other/f-player_user_manual_1.1.9_eng.pdf#page=10)
- [XMLTV project DTD — programme `rating` element](https://github.com/XMLTV/xmltv/blob/master/xmltv.dtd)
- [Example IPTV adult-filter behavior — group/name keyword matching and false-positive allow-list](https://m3u-edit.com/tools/adult-filter.php)
- [Example category PIN behavior and limits of name-based detection](https://chlyratv.com/en/ayuda/control-parental)


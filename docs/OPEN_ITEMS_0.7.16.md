# Version 0.7.16

## Catch-up marker parsing

- Channel archive icons now follow M3U catch-up markers independently of EPG availability.
- The parser recognizes `catchup`, `catchup-type`, `catchup-days`, `catchup-time`, `catchup-source`, `catchup-enable`, `tvg-rec`, and `timeshift`, including single-quoted or unquoted attributes.
- Header-level archive settings apply to every channel only when the channel records do not define archive markers. Explicit channel disable markers take precedence.
- A marker can enable the channel clock without inventing an archive duration. The guide still uses a known duration from the playlist or the user’s manual setting to determine how far back it offers programmes.
- The diagnostic count reports channels marked for archive, separately from known day durations. Parser revision 7 triggers a playlist refresh to reparse saved metadata.

## MSX playlist fallback

- MSX tries the provider URL directly first and POSTs the URL in the request body to the constrained Worker route only after a fetch/network failure.
- The Worker accepts only HTTPS Sharavoz playlist paths on `link-pile.ch`, validates same-allowlist redirects, shares the 100-request daily IP quota with EPG relay traffic, and streams at most 500 MiB.
- The relay URL and provider key are not stored in Git. The Worker processes the link at request time; standalone Tizen has no relay configuration and retains direct playlist fetching.

## Verification

- `npm test`: 152 tests passed.
- Worker preflight and rejection of a non-allowlisted playlist host were checked after deployment. A real provider playlist was not requested during these checks.
- Samsung Tizen WGT and Android MSX still require on-device confirmation.

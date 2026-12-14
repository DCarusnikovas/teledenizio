# Teledenizio 0.6.6 — local browser testing, privacy and reset

Updated: 2026-12-14.

## Changes in this version

- Fresh browser profile / first app launch opens the Favorites group with an empty channel list and does not restore or automatically play a channel. After the first launch, the existing last-channel restore behavior resumes.
- Removed the built-in demo channel set. With no saved playlist/cache, Favorites, Recently Viewed and All Channels all show `0`; no sample group/channel names are fabricated.
- Recently Viewed is ordered by most recently watched first.
- Settings → Advanced now has a confirmed “Delete all data” action. It removes app-owned `teledenizio.*` local and session storage keys, including playlists, channel/EPG cache, error journal, favorites, and settings; reload returns to defaults and Favorites.
- Error journal and mirrored `console.error` text redact URLs, VPortal keys, common credential/token parameters, and raw M3U/XML payloads.
- No telemetry or application endpoint uploads playlists or logs. Playlist, EPG, and video requests still go directly to the configured provider, which receives normal network requests from the PC/TV.
- Version metadata is 0.6.6.

## Local browser check

Open `tizen-app/index.html` through a local HTTP server (recommended URL: `http://127.0.0.1:8765/`; serving the `tizen-app` directory). Do not use the project root as the server directory. Browser local storage is scoped to the page origin and remains available in the same browser profile. Error details are available at Settings → Error Console.

The user will run interactive Chrome checks. Please record any issue and inspect the same browser's Error Console after reproduction. The app does not upload that journal. A local server at `127.0.0.1` is reachable only from this PC, not other LAN devices.

## Verification still needed by the user

- Confirm the first launch shows Favorites selected, an empty channel pane, and no video playback.
- Confirm a playlist can be loaded and normal channel navigation/playback works in Chrome. HTML5 support depends on browser codec support; Samsung AVPlay is unavailable in Chrome.
- In Settings → Advanced, test Cancel and confirm each button in “Delete all data”. After confirming, check that playlists, EPG, cache, error entries, and preferences are gone and the app returns to empty Favorites.
- Reproduce any failure, then open Settings → Error Console. URLs and payloads should appear redacted. Share the visible error entry/details if further debugging is needed.
- Confirm the data reset and first-run behavior on the Samsung TV after a signed 0.6.6 package is installed.

## Browser playlist fetch limitation

- Confirmed on 2026-12-14 from the browser console: the playlist endpoint returns HTTP 200 but omits `Access-Control-Allow-Origin`; Chrome reports a same-origin policy/CORS block. Edge and Firefox also enforce cross-origin protections, so changing browsers will not solve this provider-side header issue.
- The Tizen package already declares Internet privilege and `<access origin="*">`. Those packaged-widget permissions do not transfer to a Chrome page served from `http://127.0.0.1:8765`; Tizen Studio cannot add the missing header to the provider's HTTP response.
- To validate the actual TV target, test the same playlist in the installed/signed WGT on the TV. If PC browser testing remains needed, use a PC-local development proxy or manual file import. Do not route the user's playlist URL/content through an external proxy. Do not use `fetch(..., {mode:'no-cors'})`: the response would be opaque and the app could not parse the M3U.

## Aqua browser/Tizen request handling (source inspection)

- In the downloaded Aqua client bundle, `Net.useProxy = !U.isTV`; `U.isTV` covers its Tizen/Android TV environments. Its TV path therefore requests provider URLs directly.
- In a regular browser, Aqua rewrites absolute remote URLs to a same-origin `"/__proxy?url=" + encodeURIComponent(url)` endpoint. Relative URLs remain relative. The same wrapper is used for text, byte and media requests.
- The unpacked WGT contains the client-side rewrite but no implementation of `/__proxy`; the endpoint is outside the packaged client (likely supplied by Aqua's web deployment). The package alone does not establish where/how that proxy runs, nor its privacy policy.
- This is a useful architecture pattern for Teledenizio: direct provider requests on Tizen; an optional PC-only local proxy for browser testing. A same-origin proxy must be a development tool, bound to loopback, and must not log or persist playlist URLs, credentials, or payloads. It should not be required by the TV build.
- Tizen firmware/API changes could alter a future direct-fetch outcome, but they cannot retroactively add CORS headers to a provider response in desktop Chrome. Keep a small installed-TV acceptance check for playlist fetch when changing Tizen targets/firmware; browser CORS and TV network permission are separate behaviors.

## Checked in local browsers

- Reloaded the local page with no configured playlist and visually confirmed: Favorites is selected, Favorites/Recently Viewed/All Channels each show `0`, the channel pane is empty, and playback is idle.
- Ran the Node test suite locally: 47 tests passed, 0 failed.
- Ran a disposable Playwright Chromium with a fresh context and `--disable-web-security` against the loopback app. It showed Favorites selected; Favorites, Recently Viewed, and All Channels each had 0 entries; no channels were fabricated; video remained paused; no page JavaScript errors occurred.
- This isolated Chromium run validates the app shell and browser-only CORS diagnostic setup. It does not validate provider playlist parsing or playback: no provider URL was submitted in this smoke check. It does not emulate Samsung AVPlay or replace the later TV acceptance test.

## Not included

- This change does not add a remote/local-network log viewer or upload mechanism. Logs are available in the same browser profile or on the TV itself.
- Existing outstanding work remains: Sharavoz VPortal catalog integration, deferred AVPlay video issue, and unmatched EPG channels pending comparison with another guide.

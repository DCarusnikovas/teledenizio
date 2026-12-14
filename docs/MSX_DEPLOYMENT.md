# Media Station X

## MSX setup

The MSX entry point uses the documented Start Object at `/msx/start.json`. That object loads `/msx/launch.json`; MSX runs its Content Root action and opens the existing Teledenizio web UI in the MSX in-app browser. Enter the application's host in MSX and enable the security lock. MSX appends `/msx/start.json` to the host.

## Platform and playback scope

MSX opens the same HTML/CSS/JavaScript UI as the browser build. The in-app link does not provide the app with MSX's internal player bridge. The app therefore uses browser HTML5 playback and its bundled HLS.js fallback when the device supports Media Source Extensions. MSX's native player is not exposed as a general JavaScript API to an arbitrary linked website. Samsung AVPlay remains part of the installed Tizen app and is not required by this MSX build. LG webOS playback depends on the web engine's supported codecs, HLS implementation, provider CORS and HTTPS rules.

The diagnostics page reports detected platform APIs, MSX launch marker, native HLS and MSE/HLS.js capability. Device user-agent information is only a fallback hint; API availability is feature-detected. Test LG and other TV models in person before treating playback compatibility as confirmed.

The MSX build sends `Cache-Control: no-store` and `CDN-Cache-Control: no-store`, plus `X-Robots-Tag: noindex, nofollow, noarchive`. The build does not register a service worker. These headers ask browsers and intermediary caches not to retain responses and tell search crawlers not to index the site. They do not make the URL private or add a password. Anyone with the URL can open it.

## Provider request fallback

The MSX build can use the Cloudflare Worker relay for the two supported EPG feeds and Sharavoz M3U playlists when the browser blocks direct access because of CORS. For a playlist, the app tries the provider directly first and sends the URL in a small POST body to `/playlist` only after a fetch/network failure. The Worker accepts HTTPS URLs only for the exact `link-pile.ch/iptv/p/<key>/Playlist[.ott|.siptv].m3u[8]` path family, follows only redirects that remain inside that allowlist, and does not log or persist the playlist URL or body in application code. Cloudflare still processes the request at runtime; the key is not embedded in the repository or deployed app bundle.

The relay accepts only the Sharavoz and Uspeh EPG source IDs for guide requests; it does not accept arbitrary feed URLs. EPG and playlist relay requests share a 100-request-per-client-IP daily quota and a 500 MiB streamed response maximum. The daily counter stores a hash of the IP, not the raw address. A home network shares one allowance, while a changing mobile IP may receive a new one. The app still parses and caches guide data locally. Relay configuration is injected into the MSX build only; standalone Tizen continues to request playlists directly.

## Build and local validation

```powershell
npm test
$env:MSX_BASE_URL = 'https://your-host.example'
$env:EPG_RELAY_URL = 'https://your-worker.example'
$env:PLAYLIST_RELAY_URL = 'https://your-worker.example'
npm run build:msx
```

The deployable static site is `build/msx`. `MSX_BASE_URL` must be an HTTPS origin without a path so generated references stay rooted correctly. `EPG_RELAY_URL` is optional and enables the MSX-only direct-first fallback setting.

No provider URLs, tokens, settings or local data belong in the generated bundle.

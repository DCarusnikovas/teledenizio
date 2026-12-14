# Media Station X

## MSX setup

The MSX entry point uses the documented Start Object at `/msx/start.json`. That object loads `/msx/launch.json`; MSX runs its Content Root action and opens the existing Teledenizio web UI in the MSX in-app browser. Enter the application's host in MSX and enable the security lock. MSX appends `/msx/start.json` to the host.

## Platform and playback scope

MSX opens the same HTML/CSS/JavaScript UI as the browser build. The in-app link does not provide the app with MSX's internal player bridge. The app therefore uses browser HTML5 playback and its bundled HLS.js fallback when the device supports Media Source Extensions. MSX's native player is not exposed as a general JavaScript API to an arbitrary linked website. Samsung AVPlay remains part of the installed Tizen app and is not required by this MSX build. LG webOS playback depends on the web engine's supported codecs, HLS implementation, provider CORS and HTTPS rules.

The diagnostics page reports detected platform APIs, MSX launch marker, native HLS and MSE/HLS.js capability. Device user-agent information is only a fallback hint; API availability is feature-detected. Test LG and other TV models in person before treating playback compatibility as confirmed.

The MSX build sends `Cache-Control: no-store` and `CDN-Cache-Control: no-store`, plus `X-Robots-Tag: noindex, nofollow, noarchive`. The build does not register a service worker. These headers ask browsers and intermediary caches not to retain responses and tell search crawlers not to index the site. They do not make the URL private or add a password. Anyone with the URL can open it.

## Build and local validation

```powershell
npm test
$env:MSX_BASE_URL = 'https://your-host.example'
npm run build:msx
```

The deployable static site is `build/msx`. `MSX_BASE_URL` must be an HTTPS origin without a path so generated references stay rooted correctly.

No provider URLs, tokens, settings or local data belong in the generated bundle.

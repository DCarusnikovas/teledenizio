# Media Station X and Cloudflare Pages

## MSX setup

The MSX entry point uses the documented Start Object at `/msx/start.json`. That object loads `/msx/launch.json`; MSX runs its Content Root start action and opens the existing Teledenizio web UI in the MSX in-app browser. Set up this host in MSX and enable the security lock:

`teledenizio-msx.pages.dev`

MSX appends `/msx/start.json` itself. For direct URL testing, the full address is `https://teledenizio-msx.pages.dev/msx/start.json`.

## Platform and playback scope

MSX opens the same HTML/CSS/JavaScript UI as the browser build. The in-app link does not provide the app with MSX's internal player bridge. The app therefore uses its browser HTML5 playback and its bundled HLS.js fallback when the device supports Media Source Extensions. MSX has a documented native Tizen player for content managed by MSX, but that player is not exposed as a general JavaScript API to an arbitrary linked website. Samsung AVPlay remains part of the installed Tizen app and is not required by this MSX build. LG webOS playback is subject to the web engine's supported codecs, HLS implementation, provider CORS and HTTPS rules.

The diagnostics page reports detected platform APIs, MSX launch marker, native HLS and MSE/HLS.js capability. Device user-agent information is only a fallback hint; API availability is feature-detected. Test LG and other TV models in person before treating playback compatibility as confirmed.

The MSX site sends `Cache-Control: no-store` and `CDN-Cache-Control: no-store`, plus `X-Robots-Tag: noindex, nofollow, noarchive`. The `robots.txt` permits crawlers to fetch the page so they can see the no-index response header. The MSX build does not register a service worker. This asks browsers and intermediary caches not to retain responses and tells search crawlers not to index the site. Cloudflare Pages still serves deployed static assets through its own edge infrastructure; headers do not make the URL private or add a password. Anyone with the URL can open it.

## Build and local validation

```powershell
npm test
npm run build:msx
```

The deployable static site is `build/msx`. To use another Pages project, set `MSX_BASE_URL` to its HTTPS origin before building. The build rejects URL paths so generated references stay rooted correctly.

## Cloudflare Pages deployment

The repository workflow targets a separate Pages project named `teledenizio-msx`; it does not edit existing Cloudflare domains or configure paid products. It always builds and tests. Deployment is skipped until these repository Actions secrets are configured:

- `CLOUDFLARE_API_TOKEN`: scoped to Pages project create/deploy access.
- `CLOUDFLARE_ACCOUNT_ID`: the account that owns the new Pages project.

Create the free Pages project `teledenizio-msx` once, then add those two secrets in the GitHub repository's Actions secrets. A push to `main` or manual workflow run builds, tests and deploys the site once the secrets exist. No credentials belong in source files or the generated bundle. The local Claude credential is unrelated and must not be used for Cloudflare.

Cloudflare Pages is static hosting; it cannot bypass provider CORS, authenticate streams on the server's behalf, or proxy HTTP-only media to an HTTPS page. No provider URLs, tokens, settings or local data are included in the deployed artifact.

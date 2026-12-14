# Teledenizio 0.6.7 — Browser HLS player

Updated: 2026-12-14.

## Changes

- Added **HLS Player** as a third playback choice beside HTML5 video and Samsung AVPlay.
- Bundled hls.js 1.7.5 locally so the player does not depend on a CDN or internet access to load its code.
- HLS Player uses Media Source Extensions in browsers that support it, and falls back to native HLS where available. It shares the existing pause, seek, audio-track, and timeline interfaces.
- Updated package and Tizen widget versions to 0.6.7.
- Previous project notes remain in [OPEN_ITEMS_0.6.6.md](OPEN_ITEMS_0.6.6.md).

## Verification completed

- `npm test`: 48 passed, 0 failed.
- Disposable Chromium smoke-check: hls.js 1.7.5 loaded locally, MSE support was detected, the **HLS Player** option appeared, and there were no page JavaScript errors.
- Disposable Chromium stream check using the supplied playlist: HTTP 200, 1,570 entries, the First Channel HD entry was found, hls.js parsed its manifest, and Chromium emitted `playing`. The playlist URL and body were kept out of output and removed from the temporary test process after the run.
- The visible all-day Chromium session remains open. Reload its page to load the new 0.6.7 scripts, then select **Settings → Playback → HLS Player**, save, and choose the channel again. Playback must be initiated by a user action; the browser can block automatic startup playback.

## Local test plan

1. Keep the existing isolated Chromium test instance with `--disable-web-security` open.
2. Reload the page after the development server serves these updated files.
3. In Settings → Playback, select **HLS Player**, save, then try the same channel that failed with the HTML5 player.
4. Check the visible player status and the local diagnostics endpoint for fatal HLS errors. Diagnostics redact URL strings and expose only request origins.
5. Test pause/resume, seek, audio-track selection if multiple tracks are reported, then switch back to HTML5 and confirm it still works.
6. Run `npm test` locally. Test the TV build only after browser testing is complete.

## Known boundaries

- This mode targets regular MSE-capable browsers and HLS streams. It does not convert other stream formats or unsupported codecs.
- Normal browser profiles still require the provider to allow cross-origin access to the manifest and media segments. The supplied stream played in the isolated Chromium session with web security disabled; that does not change ordinary Chrome settings or Tizen networking.
- The Tizen AVPlay and HTML5 modes remain available and unchanged. HLS.js support on the Samsung TV is not claimed or required for this feature.

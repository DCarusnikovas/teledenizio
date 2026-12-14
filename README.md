# Teledenizio

Personal Samsung Tizen IPTV application project.

## Project layout

- `tizen-app/` — Tizen web app source, player, EPG, settings and translations.
- `tests/` — local Node.js regression tests.
- `docs/` — implementation history, analysis and remaining work.

## Local checks

Run the regression suite from the repository root:

```powershell
npm test
```

Serve `tizen-app/` as static files for browser UI checks. Playlist and EPG provider URLs remain local user configuration and are not stored in this repository.

## Current version

See `package.json` and `tizen-app/config.xml` for the synchronized Tizen app version.

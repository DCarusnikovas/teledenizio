# Media Station X deployment

The MSX build packages the existing web application as a static site; it does not duplicate the IPTV UI or playback logic. `npm run build:msx` writes the deployable site to `build/msx` and generates `msx/start.json` for the project Pages URL.

Once the `DCarusnikovas/teledenizio` repository exists and GitHub Pages is enabled with **GitHub Actions** as its source, pushing to `main` deploys the site. The initial Start Parameter will be:

`https://dcarusnikovas.github.io/teledenizio/msx/start.json`

In Media Station X, set up that HTTPS URL and enable its security lock. The Start Object opens the existing app URL. The Tizen AVPlay API will not be assumed available to the remotely hosted HTML page; playback initially uses the app's HTML5/HLS selection and remains subject to each IPTV provider's browser CORS and media-format behavior.

The build only copies `tizen-app/index.html`, `icon.png`, `assets/`, `css/`, and `js/`. It does not package local playlists, XMLTV files, browser storage, logs, or settings. GitHub Pages is public hosting; do not commit provider access keys or personal playlist URLs.

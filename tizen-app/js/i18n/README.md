# Internationalisation

Each file exports one language into `window.TELEDENIZIO_LANG_PACKS`.

- `ru.js` — default/fallback language
- `en.js` — English
- `lt.js` — Lithuanian
- `lv.js` — Latvian

Add a key to all four files before using it in a UI component. The controller reads labels through `tr(key)`.

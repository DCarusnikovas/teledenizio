const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'tizen-app/index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'tizen-app/css/app.css'), 'utf8');
const controller = fs.readFileSync(path.join(root, 'tizen-app/js/core/app-controller.js'), 'utf8');
const mediaLibrary = fs.readFileSync(path.join(root, 'tizen-app/js/media-library/media-library.js'), 'utf8');

test('fullscreen control timeout defaults to 5 seconds and offers the requested choices', () => {
  assert.match(html, /id="settings-controls-hide"[\s\S]*?value="5"[\s\S]*?value="10"[\s\S]*?value="15"[\s\S]*?value="20"[\s\S]*?value="30"/);
  assert.match(controller, /teledenizio\.controlsHide[\s\S]{0,180}\? Number\(localStorage\.getItem\('teledenizio\.controlsHide'\)\) : 5/);
  assert.match(controller, /controlsHide:String\(\[5,10,15,20,30\]/);
  for (const [lang, file] of Object.entries({ru:'ru.js',en:'en.js',lt:'lt.js',lv:'lv.js',ro:'ro.js'})) {
    const pack = fs.readFileSync(path.join(root, 'tizen-app/js/i18n', file), 'utf8');
    assert.match(pack, new RegExp(`TELEDENIZIO_LANG_PACKS\\.${lang}[\\s\\S]*controlsHideDelay`));
    for (const choice of ['seconds5','seconds10','seconds15','seconds20','seconds30']) assert.match(pack, new RegExp(`\\b"?${choice}"?:`));
  }
});

test('fullscreen controls auto-hide on inactivity and wake on pointer or remote activity', () => {
  assert.match(controller, /controls-hidden/);
  assert.match(controller, /resetControlsHideTimer\(\)/);
  assert.match(controller, /\['pointermove','pointerdown','mousemove','touchstart'\]/);
  assert.match(controller, /document\.addEventListener\('keydown'[\s\S]{0,800}resetControlsHideTimer\(\)/);
  assert.match(css, /\.video-shell\.fullscreen\.controls-hidden \.video-transport/);
  assert.match(controller, /if \(isFull\) startTimelineRefresh\(\); else stopTimelineRefresh\(\)/);
});

test('timeline supports mouse click/drag and remote left/right step seeking', () => {
  assert.match(html, /id="seek-feedback" class="seek-feedback" role="slider" tabindex="0"/);
  assert.match(controller, /addEventListener\('pointerdown'[\s\S]*?seekToPointer\(event\)/);
  assert.match(controller, /addEventListener\('pointermove'[\s\S]*?seekToPointer\(event\)/);
  assert.match(controller, /document\.activeElement === seekSlider[\s\S]*?ArrowLeft[\s\S]*?seekPlayback/);
  assert.match(controller, /slider\.setAttribute\('aria-valuenow'/);
  assert.match(css, /\.video-shell\.fullscreen \.seek-feedback \{ display:flex; cursor:pointer;/);
  assert.match(controller, /manager\.getContentKind\(\) === 'live' \? 'LIVE · '/);
  assert.match(controller, /setInterval\(updateSeekFeedback, 1000\)/);
});

test('media library keeps a visible detail pane and supports left return and remembered parent category focus', () => {
  assert.match(css, /\.workspace\.media-library-mode \{ grid-template-columns:minmax\(210px,22%\) minmax\(280px,32%\) minmax\(280px,46%\); \}/);
  assert.match(mediaLibrary, /if \(key === 'ArrowLeft' && index >= 0 && rows\[index\]\.parentElement === catalogList\)/);
  assert.match(mediaLibrary, /lastCategoryFocusTitle = String\(selectedItem\.title \|\| ''\)/);
  assert.match(mediaLibrary, /var remembered = lastCategoryFocusTitle/);
  assert.match(mediaLibrary, /rootNavigationItems\.forEach/);
  assert.match(mediaLibrary, /row\.dataset\.activeCategory = path\.length > 1/);
  assert.match(mediaLibrary, /showDetails\(item\)/);
});

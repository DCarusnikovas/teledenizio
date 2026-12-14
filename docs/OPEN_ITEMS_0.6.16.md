# Teledenizio 0.6.16 — parental settings entry fix

Updated: 2026-12-14.

## Fix

- The parental-control PIN dialog was rendered behind the settings screen. `.settings-screen` uses z-index 6 while generic `.modal` used z-index 5, so the click handler opened the dialog but it was invisible and its PIN input could not be reached.
- Raised `#parental-pin-modal` above the settings layer (z-index 30).
- Selecting the parental-control navigation item now highlights it immediately during PIN entry. Cancelling restores the previous active settings item.

## Verification

- `npm test`: 68 tests passed.
- Added a regression test for parental-modal stacking and the settings navigation PIN request/selection behavior.
- `git diff --check` reports only pre-existing blank-line-at-EOF warnings in unrelated documentation files.

## Remaining device check

- On the TV, open Settings → Parental Control. The PIN dialog should appear centered above settings. Enter `0000` on a fresh install and confirm the page opens; cancel should return to Settings with the previous item selected.
- Samsung remote focus and on-device PIN entry still require the user's TV test.

The shared text-input/keyboard follow-up is version 0.6.17; see [0.6.17 notes](OPEN_ITEMS_0.6.17.md).

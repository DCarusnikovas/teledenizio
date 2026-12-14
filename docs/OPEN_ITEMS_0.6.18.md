# Teledenizio 0.6.18 — inline parental settings PIN gate

Updated: 2026-12-14.

## Changes

- Entering Parental Control always opens an inline PIN form in the right settings pane. No modal is used for this settings-entry step.
- After a valid PIN, the same pane switches to the parental settings content.
- Leaving the parental page, closing Settings, or entering the page again hides the settings and requires PIN again. This is separate from the timed authorization used to play a protected channel.
- The global Save button is disabled while the inline PIN gate is visible.
- PIN uses the shared input interaction: focus for navigation, Enter/click to activate editing, digits only, then navigate to Unlock. Correct PIN admits the settings page; an incorrect PIN shows a translated inline error.
- The modal PIN prompt remains available for protected channel/group playback.
- Added RU/EN/LT/LV text for the inline prompt and tests for verification and relocking on navigation/exit.

## Auto-save design note

The requested direction is to auto-save independent settings components as changes are made, while playlist add/edit/activation continues to require a deliberate save/load action. This remains a separate architecture task; current Save/Cancel behavior is unchanged.

## Verification

- `npm test`: 70 tests passed.
- Test on the Samsung TV: open Parental Control, enter PIN, move to another settings page, return and confirm PIN is requested again; repeat by closing and reopening Settings.
- TV keyboard activation remains device-dependent; local tests verify the common editable-input state, numeric filtering markup, PIN verification and relock state transitions.

The parental list disclosure behavior is updated in [version 0.6.19 notes](OPEN_ITEMS_0.6.19.md).

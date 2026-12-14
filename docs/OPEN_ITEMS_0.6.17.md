# Teledenizio 0.6.17 — shared text input and TV keyboard handling

Updated: 2026-12-14.

## Changes

- Kept a consistent input interaction across search, settings, and PIN fields: focusing a field does not enter text mode; click or Enter starts editing; ending edit returns it to navigation mode.
- When editing starts, the shared remote-control component now refreshes focus after removing `readonly`. It no longer relies on a synthetic click, which some TV/browser input methods do not treat as a real activation.
- Changed the PIN entry field to a text input with numeric keyboard hint and a four-digit input filter. This avoids password-field limitations in TV on-screen keyboards while keeping the PIN limited to digits.
- Added a shared-input unit test and PIN input assertions.

## Verification

- `npm test`: 69 tests passed.
- Tizen keyboard activation and physical keyboard input still need confirmation on the TV; local tests cover the shared edit state and markup, not Samsung's on-screen keyboard implementation.

## Interaction on TV

1. Move focus to the field; it remains in navigation mode.
2. Press Enter to activate text input, then enter text with the TV keyboard.
3. Finish/close the TV keyboard, press Enter to leave edit mode if needed, then navigate to Save/Done.

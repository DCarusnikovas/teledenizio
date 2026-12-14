# Version 0.7.5

- The playlist and EPG `+T` template dialogs render above the Settings screen. Adding an EPG template closes its dialog before starting the guide refresh.
- Script cache-busting keeps the current EPG settings API paired with the template UI.
- Fixed PIN entry: the parental PIN overlay now consumes only navigation, submit and cancel keys; normal digit input reaches the field.
- Added regression coverage for template overlay order, EPG add/close/refresh sequence and PIN keyboard behavior.
- The Tizen WGT is unsigned and must be signed with the Samsung certificate before TV installation. MSX is deployed separately through GitHub Pages.
- Verification at release: `npm test` passed 105 tests. Built unsigned `build/teledenizio-0.7.5-local.wgt` (42 entries, 1,244,784 bytes; widget metadata 0.7.5).

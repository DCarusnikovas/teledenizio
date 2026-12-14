# Version 0.7.9

- Fixed provider-template key entry. All active shared text inputs now return from the application key handler before modal navigation can prevent printable input, deletion, or horizontal caret movement.
- This uses the same edit-mode behavior for search, parental PIN, playlist URLs, EPG URLs, and provider keys.
- Verification: `npm test` passes 110 tests.
- Built unsigned Samsung WGT: `build/teledenizio-0.7.9-local.wgt`. Sign it with the Samsung certificate before TV installation.

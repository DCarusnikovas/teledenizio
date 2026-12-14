# Version 0.7.13

## EPG runtime fix

- Fixed a `ReferenceError` in the EPG refresh pipeline. The duplicate-`tvg-id` map used by batched channel matching is now computed in the enclosing refresh scope, so it remains available after asynchronous source downloads complete.
- Added a regression test that runs a full refresh with two channels sharing one playlist ID and verifies that their distinct XMLTV channels are both matched.
- The TV diagnostic showed `Source loaded` before the exception, so the provider download succeeded; failure occurred during local matching. This fix addresses that exact failure.

## Verification

- `npm test`: 126 tests passed.
- The test runs the EPG refresh/matching logic locally with a mocked XMLTV source. It does not verify connectivity to the provider or operation on the Samsung TV; install the 0.7.13 WGT and refresh EPG on the TV to confirm.
- Sharavoz archive configuration was corrected in 0.7.14: Flussonic remains the selected URL method, but history depth is read per channel from playlist metadata. See [0.7.14 notes](OPEN_ITEMS_0.7.14.md).

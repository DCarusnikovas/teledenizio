# Version 0.7.11

- EPG refresh no longer has an Auto option. New EPG sources default to daily (24 hours); existing Auto/startup values migrate to daily.
- New playlists default to weekly refresh. Existing startup schedules migrate to weekly; parser-version migrations may still trigger one required playlist reload.
- Home state defaults to Recent. Playlist refresh preserves active playback and its current group; without active playback, it selects Recent and the latest saved channel when present.
- A nonempty guide containing fewer than 12 entries waits five seconds before final rendering, allowing late UI/data updates to settle. Zero-entry guides render immediately.
- Remote Down navigation in playlist and EPG editor dialogs falls through to the editor's Save button when geometric focus navigation finds no next field.
- Saving a changed archive type or archive duration now reloads and reparses that playlist, so Flussonic settings apply to cached channels immediately. A source that explicitly matches a channel with zero programmes clears stale cached guide entries.
- Settings vertical remote movement follows the visible DOM/tab order, including checkboxes, so focus no longer skips controls; horizontal movement keeps spatial navigation.
- Added schedule migration, default view, playback preservation and guide settle regression coverage.
- Verification: `npm test` passes 122 tests. Samsung hardware behavior still requires TV validation.

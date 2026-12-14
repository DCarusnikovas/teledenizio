# Teledenizio 0.6.19 — collapsed parental channel lists

Updated: 2026-12-14.

## Change

- Group rows remain visible after PIN unlock, but their channel lists start collapsed, including automatically locked XXX/Adult groups.
- Search can filter which group rows appear; it does not automatically expand a group or reveal individual channel lock states.
- The user opens a group's channel list explicitly with its disclosure control. The group-level lock status remains visible on the group row.
- Fresh parental settings entry resets expanded groups, so channel names are not exposed by default.

## Verification

- `npm test`: 71 tests passed.
- Added a regression test that checks default-collapse behavior for locked groups and search-filtered lists, plus explicit expansion.
- TV confirmation: unlock parental settings and verify every group is closed at first; open one group to inspect channel statuses.

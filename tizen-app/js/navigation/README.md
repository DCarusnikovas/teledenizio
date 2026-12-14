# TV navigation

Remote normalization and focus transitions are coordinated by `js/core/app-controller.js`. `view-state.js` is the isolated owner of capturing and restoring the selected group, list position and screen mode around settings commits.

The intended boundary is: `up/down/left/right` move focus, `Enter` activates, and `Back` closes the current modal or screen. Future navigation changes belong in this folder.

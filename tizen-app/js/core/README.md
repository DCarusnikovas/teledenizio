# Application core

`app-controller.js` is the current orchestration layer: state, screen switching, persistence and event routing. Feature code is being extracted into the sibling folders so the controller remains a thin coordinator.

`remote-controls.js` is the shared TV-remote control layer for all screens. Text inputs and textareas start read-only so focus does not summon the Samsung keyboard; OK (or an intentional pointer click) enables editing, and OK/Back returns the field to navigation mode. It also owns custom dropdowns, their OK/Back/up/down behavior, and spatial focus movement. Settings can pass a pane as the navigation boundary, with an explicit Down path to Save and Right path from Save to Cancel. Feature screens should use this module rather than implement input, dropdown, or directional-focus behavior independently.

`settings/channel-visibility.js` stores per-playlist hidden-channel choices separately from group visibility. The settings UI can expand groups, hide/show individual channels, or search channel names, group labels and TVG IDs and apply a bulk hide/show to matching channels. Hidden channels are excluded from live lists, favorites, recent history and global search; changes are committed with the settings Save button.

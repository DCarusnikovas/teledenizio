# TV guide and archive preview

The focused channel selects the guide preview independently from `currentChannel`, which is the channel actually playing. Moving the remote focus to another channel updates the programme list and details immediately, without starting that channel. OK on a channel starts playback; OK on a programme uses the channel currently shown by the guide.

`catchup-url.js` builds archive URLs from channel metadata. Guide selection and player playback remain separate so browsing the guide does not retune the player.

The M3U parser recognizes `catchup-days`, `tvg-rec`, and the legacy `timeshift` day count. For the Sharavoz playlist convention, `timeshift="6"` marks a six-day archive and Auto selects Flussonic; playlist settings can explicitly override this with Shift or another supported mode. Channel rows show the archive marker in normal browsing; favorite-edit mode shows the star in that same position instead.

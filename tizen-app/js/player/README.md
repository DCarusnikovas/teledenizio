# Playback

- `player.js` contains the common player adapter.
- HTML5 video, browser HLS.js, and Samsung AVPlay are selected through the same interface.
- HLS Player uses the locally bundled hls.js 1.7.5 build. It uses MSE where available and falls back to native HLS if the browser provides it. Playlist and segment fetching still follows browser CORS rules in normal browser profiles.
- Buffer, reconnect and stream-format settings belong here as playback behavior is expanded.
- Relative seeking is exposed by the common adapter. HTML5 uses its seekable range; AVPlay uses its jump APIs and queues hold-repeat requests until each asynchronous seek completes.
- Live seeking is controlled by `teledenizio.liveSeek`; DVR/archive streams can seek independently when the provider and player expose a seekable range.
- AVPlay audio tracks are discovered from `getTotalTrackInfo()` and selected with `setSelectTrack('AUDIO', index)`. The HTML5 adapter uses `audioTracks` when the browser exposes it. The on-screen selector stays hidden unless at least two tracks exist.
- In 0.7.0 the VOD details panel has its own audio-track selector and shares the player adapter. Runtime quality switching and subtitle selection are not wired into the UI yet. The settings quality choice is an AVPlay starting-bitrate hint; HLS.js can report variant bitrates but the app does not expose a quality menu.
- AVPlay HLS starting bitrate can be set to Auto, Lowest, Average, or Highest. Adaptive playback may change bitrate afterward; this setting does not lock a resolution. HTML5 does not receive this AVPlay-only setting.
- Available HLS bitrates/current bandwidth can be queried from AVPlay while playback is active. Samsung does not support manually switching video resolution during playback through AVPlay.

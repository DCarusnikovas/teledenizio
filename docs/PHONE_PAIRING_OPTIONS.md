# Phone pairing options

Updated: 2026-12-13

## Direct answer

Phone access over the TV's LAN IP does not require a separate PC, NAS, phone server, or internet service, but **it still requires a listener on the TV**. The regular Tizen Web App has no ordinary JavaScript `listen()` HTTP-server API, so displaying `http://TV_IP:port` alone cannot serve the mobile settings page and leads to a 404/refused connection.

Samsung documents a Tizen Sockets Extension for WebAssembly apps on TV, exposing low-level TCP/UDP sockets. In principle, the app package could include a small WebAssembly HTTP listener, serve its bundled mobile page, and accept settings updates on the TV itself. That is an embedded server component inside the app, not an external server. The socket extension documentation does not by itself prove that binding/listening is permitted and reliable in this specific app package/firmware, so confirm it with a minimal device prototype first. [Tizen Sockets Extension](https://developer.samsung.com/smarttv/develop/extension-libraries/webassembly/tizen-sockets-extension/tizen-sockets-extension.html)

Samsung also documents background Tizen Web Services that can be packaged with a TV web app. However, the TV Web Service guide states that TV Web Service requires partner-level certification in Tizen 3.0. Do not rely on this route for a personal sideloaded app until certification and support on the target model are confirmed. [Tizen Web Service guide](https://github.com/Samsung/tizen-docs/blob/master/docs/application/web/guides/applications/service-app.md)

## Designs

1. **Embedded TV listener (best match for the user's constraints)** — prototype a tiny WebAssembly TCP listener in the app package. While Settings is open, it serves the bundled mobile page from the TV's local IP and accepts playlist edits. Stop listening when Settings closes. The QR is generated from the TV IP, chosen port and one-time/current PIN. No internet or other computer is involved. Requires proof-of-concept on QE65S90CATXXU and review of port binding, runtime lifetime, CORS/origin handling, and TV memory load.
2. **Tizen Web Service** — a background service packaged alongside the web app. This may provide better lifecycle isolation, but TV support/certification is a blocker to verify.
3. **LAN companion service** — a PC/NAS/phone hosts the page and bridge. This is explicitly not acceptable for the requested setup unless the requirement changes.
4. **Internet relay** — requires an external service and internet, so it is also outside the current requirement.

## Security and lifecycle requirements

- Bind only to the local network interface where possible; never expose playlist credentials or settings to a public relay.
- Serve the page and API from the same origin. Require the PIN, limit attempts, and avoid putting reusable credentials in URL query strings; if a QR carries a PIN, treat the QR itself as a bearer credential and invalidate it when the Settings listener stops.
- Apply remote edits only after Save, as requested. Return validation errors without partially mutating settings.
- Open the listener only while Settings is active and close it on leaving Settings or exiting the app.
- Do not show a QR or claim the endpoint is available until the listener has successfully bound the port and passed a phone-on-the-same-LAN smoke test.

## Next investigation

Build the smallest Tizen WebAssembly test that binds one TCP port, accepts one local HTTP request and responds with a fixed page. Test it on the target TV and a phone on the same Wi-Fi. This will establish whether the embedded-server route works before adding the settings UI, QR flow, PIN protocol, or app changes. No project implementation is currently active for phone pairing.

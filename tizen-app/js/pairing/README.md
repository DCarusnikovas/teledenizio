# Phone pairing

This folder owns QR generation and, later, the pairing transport.

- `qr-generator.js` is the self-contained QR renderer.
- The pairing address/PIN flow is currently coordinated by `js/core/app-controller.js`.
- The HTTP endpoint still needs a real listener (companion service or native Tizen component); QR generation must not be confused with serving the page.

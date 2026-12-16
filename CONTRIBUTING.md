# Contributing

Bug reports and ideas are welcome. Use **Issues** and pick the bug or idea template.

For a bug, the details that matter most:
- device and OS version (e.g. iPhone 13, iOS 26.5)
- Safari tab or Home Screen app
- headphones or interface used
- what you did, what you expected, what happened

## Changing the code
- The whole app lives in `app/index.html`, with `app/sw.js` (offline cache) and `app/manifest.webmanifest`.
- Keep it dependency-free: no build step, no frameworks, nothing loaded from other servers.
- When you release, bump the version in **both** `APP.version` (index.html) and `VERSION` (sw.js). CI fails if they differ.
- Run `npm test` before opening a pull request. Changes to the tape model must keep the spec tests passing.

By contributing, you agree that your contributions are licensed under the MIT License.

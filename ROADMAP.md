# Roadmap to launch

A free, open-source (MIT) web app that people save to their phone. The sprints are about a week each and go in order. Each one ends with CI green and the live site updated.

## Sprint 0 — Infrastructure ✅ (v0.2.0)
- [x] Repo layout: `app/` is the published site; tests, docs and scripts stay out of it
- [x] MIT license, README, privacy note, contributing guide, issue templates
- [x] Offline install: web app manifest, real icons, service worker with versioned cache
- [x] Safe updates: a new version waits until the person taps "Update ready", never mid-take
- [x] CI: headless spec tests (frequency response, distortion, hiss, record, bounce, export) on every push and PR
- [x] Deploy to GitHub Pages only when tests pass
- [x] Brand-neutral finishes (Black / Brown / Blue); name set in one constant

## Sprint 1 — Don't lose anyone's takes ✅ (v0.3.0)
- [x] Request persistent storage; show storage status and use in Deck
- [x] Explain that Safari and the Home Screen app keep separate tapes
- [x] "Takes aren't backed up" reminder on open and every 5 new takes; cleared by exporting
- [x] Save while recording: the take is written to storage every 2 seconds, and an unfinished take is recovered on the next open
- [x] A punch-out never writes past the last audio the mic delivered
- [ ] *Later:* tape library (name, save, switch, duplicate, delete tapes)
- ~~16-bit storage for older iPhones~~ (dropped: older phones aren't a target)

## Sprint 2 — Robust on real phones ✅ (v0.3.0)
- [x] Recover from interruptions: calls/Siri (audio interrupted), headphones plugged or unplugged, mic taken by another app, app sent to background or closed. The take is saved, the tape stops, and the app says why
- [x] Bluetooth warning when arming, on device changes, and when measured latency is over 120 ms
- [x] Short first-run intro (install, wired headphones, measure latency, storage) and a help sheet behind the ? button
- [ ] *Later:* import an audio file onto a track
- [x] Android Chrome: latency notice, install prompt (v0.3.6)

## Sprint 3 — Test and polish
- [ ] Device pass: older and newer iPhones, iPad, Android, desktop Safari/Chrome/Firefox (Chromium automated; Safari/Firefox reviewed in code only, need real devices)
- [x] Accessibility pass: VoiceOver labels, focus order, contrast in all three finishes (v0.3.6; contrast passes WCAG AA in all finishes)
- [x] Performance: startup time, meter loop cost, memory at full tape (v0.3.6: first paint ~150 ms, idle CPU down 98%, undo capped at ~115 MB)
- [ ] Friends-and-family bug bash (5–10 people), then fix list

## Sprint 4 — Launch
- [x] Name: **Headbump** (HB-4 · 4-Track Cassette); quick web and App Store check clear
- [x] USPTO knockout search (Dec 17, 2026): no live or dead HEADBUMP or HEAD BUMP marks. Nearest: BUMP marks in class 9, incl. a pending music-app filing (serial 50127720). Not a clearance opinion.
- [x] Rename (APP constant, manifest, README) in v0.3.1
- [ ] Custom domain on GitHub Pages, then rename the repo
- [x] Landing page at /get/ (v0.3.2): what it is, install steps per device with a QR code for computers, how to use, the sound specs, FAQ, bug/idea links; share-preview image on both addresses
- [ ] 20-second demo video on the landing page
- [ ] Launch posts: home-recording and songwriting communities, Elektronauts (drafts ready Dec 17; post after the bug bash and demo video)
- [ ] Optional: pin each release to IPFS as a permanent archive copy

## Later
- Step sequencer on track 4, tilt synth
- AudioPod tools (stems, MIDI, cleanup) behind a small server proxy

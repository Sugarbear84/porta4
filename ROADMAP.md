# Roadmap to launch

A free, open-source (MIT) web app that people save to their phone. The sprints are about a week each and go in order. Each one ends with CI green and the live site updated.

## Sprint 0 — Infrastructure ✅ (in progress → done when this file lands)
- [x] Repo layout: `app/` is the published site; tests, docs and scripts stay out of it
- [x] MIT license, README, privacy note, contributing guide, issue templates
- [x] Offline install: web app manifest, real icons, service worker with versioned cache
- [x] Safe updates: a new version waits until the person taps "Update ready", never mid-take
- [x] CI: headless spec tests (frequency response, distortion, hiss, record, bounce, export) on every push and PR
- [x] Deploy to GitHub Pages only when tests pass
- [x] Brand-neutral finishes (Black / Brown / Blue); working name set in one constant

## Sprint 1 — Don't lose anyone's takes
- [ ] Request persistent storage; show storage use and a warning before the device runs out
- [ ] Tape library: name, save, switch, duplicate and delete tapes (replaces the single erasable session)
- [ ] Store audio at 16-bit and load only the tape in use, so 4 × 5-minute tracks fit on older iPhones
- [ ] Explain on screen that Safari and the Home Screen app keep separate storage
- [ ] "Back up this tape" export reminder after a session with new takes
- [ ] Autosave written in chunks while recording, so a crash keeps everything up to the crash

## Sprint 2 — Robust on real phones
- [ ] Recover from interruptions: calls, Siri, alarms, headphones unplugged, screen lock; save the partial take and resume cleanly
- [ ] Detect Bluetooth / high-latency output and warn before overdubbing
- [ ] Import an audio file onto a track (voice memo, loop, demo)
- [ ] First-run intro (add to Home Screen, wired headphones, measure latency) and a short help sheet
- [ ] Android Chrome: latency notice, install prompt

## Sprint 3 — Test and polish
- [ ] Device pass: older and newer iPhones, iPad, Android, desktop Safari/Chrome/Firefox
- [ ] Accessibility pass: VoiceOver labels, focus order, contrast in all three finishes
- [ ] Performance: startup time, meter loop cost, memory at full tape
- [ ] Friends-and-family bug bash (5–10 people), then fix list

## Sprint 4 — Launch
- [ ] Final name: trademark, app-name and domain check
- [ ] Rename (APP constant, manifest, README) and custom domain on GitHub Pages
- [ ] Landing section: what it is, 20-second demo, install steps; share-preview image
- [ ] Launch posts: home-recording and songwriting communities, Elektronauts
- [ ] Optional: pin each release to IPFS as a permanent archive copy

## Later
- Step sequencer on track 4, tilt synth
- AudioPod tools (stems, MIDI, cleanup) behind a small server proxy

# Headbump

**HB-4 · 4-Track Cassette.** Named after head bump, the low-end lift a tape head adds at low frequencies. This one is modeled and tested.

A free 4-track cassette sketchpad that runs in your phone's browser. You record, overdub, bounce, and get your ideas down before they're gone. It's one self-contained web page with no account, no server and no tracking. Your recordings never leave your device.

**Get it:** https://sugarbear84.github.io/porta4/get/ (what it is, and how to install it on iPhone, Android or a computer)

**Open the app directly:** https://sugarbear84.github.io/porta4/

## What it does
- 4 tracks with punch-in/out recording, undo, ping-pong bouncing (each bounce is one more tape generation), echo and plate sends, click with count-in
- Varispeed ±12%: record slow, play back up to pitch
- A tape model voiced to published specs of classic cassette 4-track recorders:
  - 40 Hz–16 kHz ±3 dB at 3¾ ips (10 kHz at 1⅞)
  - 0.05% wow & flutter
  - Hiss about 55 dB below 0 VU without noise reduction, about 90 dB with dbx-style companding (which breathes, as the real thing did)
  - Under 1% THD at 0 VU
- Round-trip latency measurement so overdubs line up
- 24-bit WAV export of the mix or of each track
- Works offline once installed

## Tips
- Use wired headphones (or a USB interface) to overdub. Bluetooth adds too much delay, and the delay drifts.
- Run **Deck › Measure latency** once before your first overdub.
- Safari and the Home Screen app keep separate storage. Record in one place, and export anything you want to keep.

## Run it locally
```
python3 -m http.server 8000 --directory app
```
Open http://localhost:8000 (the mic works on localhost without HTTPS).

## Tests
```
npm install
npx playwright install chromium
npm test
```
The tests render audio through the tape chain in headless Chromium and check it against the specs above. They also exercise recording (fake mic), bouncing and export. CI runs them on every push, and the site deploys only when they pass.

## Project
- [ROADMAP.md](ROADMAP.md): sprints to launch
- [PRIVACY.md](PRIVACY.md): what the app does (and doesn't do) with your data
- [CONTRIBUTING.md](CONTRIBUTING.md): how to report bugs and send changes

Not affiliated with or endorsed by TEAC or TASCAM. Product names are mentioned only to describe the specs the sound is modeled on.

MIT licensed. See [LICENSE](LICENSE).

The landing page uses a subset of GNU Unifont (GPL 2+ with the font embedding exception) for its pixel lettering. Regenerate the QR code with `python3 scripts/qr.py URL app/get/qr.svg` if the address changes.

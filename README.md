# Porta-4

A phone-first 4-track cassette sketchpad that runs in the browser. One self-contained `index.html`, with no dependencies and no server.

- 4 tracks with punch-in/out recording, undo, varispeed (±12%), ping-pong bounce, echo and plate sends, click with count-in
- Tape model voiced to published TASCAM Portastudio 424 specs: 40 Hz–16 kHz ±3 dB at 3¾ ips (10 kHz at 1⅞), 0.05% wow & flutter, hiss about 55 dB below 0 VU without dbx and about 90 dB with dbx (which breathes), under 1% THD at 0 VU
- Round-trip latency measurement so overdubs line up
- 24-bit WAV export of the mix or stems
- Recordings stay in the browser's own storage on the device

The microphone only works over HTTPS (or on localhost). On iPhone, open the GitHub Pages URL in Safari, then use Share › Add to Home Screen.

Local test: `python3 -m http.server 8000`, then open http://localhost:8000

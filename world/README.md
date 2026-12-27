# Worlds

A world is a picture that a plugin plays. The first is the dungeon, played by Sine of Our Times.

```bash
python3 world/world.py
```

It opens the dungeon in a window of its own. Load the plugin in a host and play. Double-click for the full screen. For OBS, add a Browser Source at `http://localhost:8088/dungeon/`, 1920 x 1080, and it doesn't matter what is on top of what.

## How it is joined up

The plugin sends OSC to this computer, UDP port 9000, 30 times a second (`source/engine/OscFeed.h`). `world.py` hears it and passes it to the page. Any other program that takes OSC can listen on 9000 in its place, but only one at a time.

| Address | Numbers |
|---|---|
| `/sine-of-our-times/param/<id>` | A control, 0 to 1. When it moves, and all of them once a second |
| `/sine-of-our-times/sounding` | 1 while the host is running the sound |
| `/sine-of-our-times/beating` | The first two tones: 1 together, -1 cancelling |
| `/sine-of-our-times/memory` | Steps taken (0 to 255, then round again), the eight bits as a number, and what they were 1 to 6 steps ago |
| `/sine-of-our-times/strike` | Hits so far, how hard the last was, how loud it still rings |
| `/sine-of-our-times/places` | Where each of the grid's 20 targets has got to, 0 to 1 |
| `/sine-of-our-times/sources`, `columns` | What the grid's seven sources, and its four columns, are sending, -1 to 1 |
| `/sine-of-our-times/wave` | The wave in the tube, end to end, 60 points |
| `/sine-of-our-times/overtones`, `open` | 45 bands: how loud in dB, and how much of each Sift lets through |
| `/sine-of-our-times/now` | Pitch in Hz, tube length in m, its ends, where it is heard, output level |

The controls come from every plugin with this in it. The rest is the capsule's own `feed()`.

## What plays what in the dungeon

Nothing is laid over the room: the light is in its stones, cables and fires. Things answer when something changes, and get used to it if it goes on.

| In the picture | Played by |
|---|---|
| Stones | Each has a note of its own. The floor is the bass, row by row and left to right, and the walls go up to the highest. Only the strongest few at any moment light up. Space is how long they hold it, Sift is what they can't hear |
| Cables | One for each of the grid's columns. They shake with the wave in the tube, the one to the crack most, by Strain |
| Signals in the mortar | The grid. Each time a column moves far enough it sends one along each row it is turned up in, down its cable and through the wall to what it moves, in the source's colour |
| Bell | Strike, by hand or from the grid. It sends a ring of light out over the stones |
| Horned one | Strikes wake him, then stand him up, then bring him out. Left alone he goes back to sleep. He looks where you Listen |
| Cracked wall | Strain, while the tube rings hard. Crack after crack, until it falls. It stays down until the page is loaded again |
| Torches | The beating. Fold turns them violet, the Tones fader is their size |
| Runes | Memory. Bright only while the grid uses it. Gold when a step is rewritten. Hold down makes them tremble |
| Circle on the floor | Chimes when Pitch comes into step with the tube. Moving Pitch or Interval lights part of it |
| Candles | Ring is how tall. Damp snuffs them |
| Skull | A voice coming in |
| Desk: eye, needle, bars | Drift, output level, the four columns and Coupling |
| How light it all is | Output level, tinted a little by Room |

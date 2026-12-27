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

| In the picture | Played by |
|---|---|
| Bell | Strike, by hand or from the grid |
| Horned one | Strikes wake him, then stand him up, then bring him out. Left alone he goes back to sleep |
| Cracked wall | Strain, while the tube rings hard. Crack after crack, until it falls. It stays down until the page is loaded again |
| The wave across the room | The wave in the tube. Length is how wide, Strain heats it from blue to amber to red, the Tube fader is how bright, Ends puts walls on it |
| Blue wisp | Listen |
| Torches | The beating. Fold turns them violet and splits the flame, the Tones fader is their size |
| Runes | Memory. Hold down makes them tremble |
| Circle on the floor | Shines when Pitch is in step with the tube. The orange light is Pitch, the blue one Interval |
| Fireflies | The overtones, low on the left. Sift drops them to the floor |
| Mist | Space is how much, Room its colour and the room's, Drift the wind |
| Candles | Ring is how tall. Damp snuffs them |
| Skull | A voice coming in |
| Desk: eye, needle, bars | Drift, output level, the four columns and Coupling |
| Cables | The four columns |
| Streams of light | The grid: from each source to what it moves, in the source's colour |
| How light it all is | Output level |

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

## Who lives in the dungeon, and what brings them out

| On Sine | In the dungeon |
|---|---|
| Pitch | Low: a worm heaves the slabs along, and lower still it bursts out and dives. High: the bats wake and fly. A sudden change makes everyone look |
| Interval | Two spirits, one a tone. In tune they circle each other, out of tune they turn red and fight. Interval is how far apart, the Tones fader how bright |
| Beat | Slow: the toad's throat fills with each swell. Quick: rats, more the quicker |
| Fold | Slime. It splits as the sound folds, 1, 2, 4, 8, 13, and runs together again. The torches turn violet |
| Strain | Something behind the wall: an eye at the crack, then arms. The wall cracks until it falls, and then it reaches in |
| Length, Ends, Tube | The brass pipe at the front: how long, whether it is capped, and the real wave behind its glass |
| Listen | The mouse with the ear trumpet walks there |
| Ring | Smoke rings from the pipe, and how long they last. Candles |
| From tones | The stoker, pumping the pipe |
| Damp | Everyone freezes, and the candles go out |
| Memory | Eight drummers under the bell, asleep until the grid uses it. A rewritten step gets a new drummer. Hold down makes the runes tremble |
| Drift | A spider on its thread |
| Overtones | Moths round the torches, more the brighter it is |
| Sift | The small ones hide first, and the big ones last |
| Space, Room | Eyes in the dark at the edges, longer tails on the spirits, the colour of the light |
| A voice coming in | The skull talks, and the moths go to it |
| The grid | A signal down that column's cable, and a beetle that carries its light to whoever that row moves |
| Strike | The bell swings and everyone jumps |

Tension: Fold, Strain, a quick Beat and sudden pitch wind the room up (`mood.now`, 0 to 1). It wakes the horned one, hurries everyone, and dies away slower than it comes.

To put the wall back up, load the page again.

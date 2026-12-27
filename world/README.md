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

The controls come from every plugin with this in it. The rest is the capsule's own `feed()`.

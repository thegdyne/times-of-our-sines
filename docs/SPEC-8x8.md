# SPEC: Times of Our Sines

The 8 x 8 version of Sine of Our Times. The name is Gareth's, 27 December 2026.

A draft to agree, 27 December 2026. Stage 1 is a browser sketch to try,
`source/capsules/times-of-our-sines/handoff/sketch.html`. No plugin is built. What the released plugin does is in [SPEC.md](SPEC.md), which this
doesn't change.

## Why

Sine of Our Times plays a world over OSC (`world/README.md`), and there isn't enough movement to play it with. Of the grid's
seven sources, only Drift is there purely to move things. Two need something coming in, and the rest are the sound moving itself.

## Asked for

1. An 8 x 8 grid: eight columns (what moves), eight rows (what gets moved).
2. Drift stays. One LFO, one envelope and one envelope follower are added.
3. The grid carries sound as well as modulation. What a knob does follows from what its column and row are patched to.
4. Sound comes out of the grid in mono, and each output is panned into a master bus with the effects on it.
5. OSC out carries on, as on `sine-of-our-times-osc`, which this branch starts from.

## Two stages

Stage 1 gives the world its movement and leaves the sound engine alone. Stage 2 takes the sound engine apart. Each is played
before the next starts.

### Stage 1: more modulation

Sources, the new ones after the old so their numbers don't change:

| | Source | Comes from |
|---|---|---|
| 0 to 6 | Tones beating, Tube level, Overtones bright, Drift, Memory steps, Input level, Input bright | As now |
| 7 | LFO | The library's `Lfo.h`: Rate, Skew, Wave, Every (free, or in time with the host) |
| 8 | Envelope | `RiseFall.h`: Trigger, Cycle, Rise, Fall, Curve |
| 9 | Follower | `LevelFollower.h`: Takes, Rise, Fall, Gate at |
| 10 | Gate | The follower's: on while the sound is loud enough |

- **The follower can take Input, Tones or Tube.** It starts on Tones, which swells with every beat, so it moves with
  nothing plugged in. (On Tube, measured, it hardly falls and the gate never shuts.) Gate at starts at 80%.
- **The envelope is triggered by** the follower's gate, Drift, the LFO or a Memory step, or it cycles by itself.
- **Columns open on** Tones beating, Tube level, Memory, Drift, LFO, Envelope, Follower, Overtones bright. All eight differ.
- **Rows open on** Pitch, Fold, Length, Strain, Sift, Listen, Beat, Space.
- **New targets, after the present 20:** LFO Rate, Envelope Rise, Envelope Fall. So one movement can change another.
- **Nothing** is a source and a target too, the last of each list: one empty socket for both. A row or a column plugged into it does
  nothing. The panel stays exactly as it is: only the name plate changes, and an empty column's light bar goes dark.
- **A row can move up to four targets**, all by the same push, each over its own range. The Multi button (a control, so it can have a
  MIDI number; none yet) or Shift+click adds and takes off. Columns keep one source each. In the plugin that is four choices saved for
  each row, and the world has to be sent all four.
- Every knob in the grid opens at 0. Coupling opens at halfway, as now.
- The grid is the library's `PatchGrid.h` at 8 x 8, in place of this plugin's own copy.
- With only the old sources and targets patched, it sounds the same as 0.2.0, measured.

### Stage 2: sound through the grid

- The library's `MatrixMixer.h`, which has only been tested at 4 x 4.
- **Sound sources:** Input, Tones, Tube, and Return (what comes back from the master bus's effects).
- **Sound targets:** Out A, Out B, Out C and Tube in. So the room can feed the tube, and the tube can feed itself.
- **Each Out is mono**, with a Level and a Pan. Both are targets, so an LFO can sweep a pan.
- **Master bus, stereo:** Out A to C panned in, then Sift, Room, Volume and the ceiling.
- Every sound into and out of the grid is mono. A sound patched to a control moves it by how loud it is.
- It opens with Tones and Tube going out, so it isn't silent.

What it costs:
- **Tones and Tube lose their own stereo.** Now each side has a slightly different mix and a different place to listen from. After
  this, width comes from the pans and the room.
- **Sift stays on the master bus, not in the grid.** It is 85 ms late, and in the grid that would make everything late.
- **No sound moves a control at audio speed**, so there is no FM through the grid.

## OSC and the world

- `sources` grows from 7 numbers to 11, `columns` from 4 to 8, `places` from 20 to 23 or more. New ones go on the end.
- New: `/lfo` (where in its turn), `/envelope` (level, triggers so far), `/follower` (level, gate). Stage 2 adds `/outs` (level and
  pan of each).
- **The dungeon has to change with it.** It counts 4 columns and 5 rows, and works out what each is patched to by multiplying by 6
  and by 19, the ends of today's two lists. With longer lists it would show the wrong creature.
- **It also listens for one name, `sine-of-our-times`.** It has to listen for `times-of-our-sines` as well.
- The feed always sends. A release needs a switch for it.

## A plugin of its own

The released one's controls are fixed: longer lists of sources and targets would change what saved projects are patched to. So this
is its own plugin, and both can be installed. Name Times of Our Sines, bundle `com.ruminationlab.timesofoursines`, code `Tsin`
(maker `Rmlb`). Its OSC addresses start `/times-of-our-sines`. The bundle and code can change until it is released, then never.

## The panel

- The grid is 64 knobs. At today's size it is about 530 x 580 px, from about 310 x 415, so the panel is rearranged.
- LFO, Envelope and Follower each need a pane.
- UC4: the rows' pushes are CC 91 to 98 and the columns' 111 to 118, eight of each. The 64 knobs have no CCs of their own: mouse, or
  MIDI learn for the few that matter.
- Order of work: a sketch in the browser, then the plugin.

## To decide

1. Which effects are on the master bus: Sift and Room as now, or an echo as well?
2. Is 8 x 8 too much to follow? The library's rule for the matrix mixer is 4 x 4 and no bigger. The stage 1 sketch is where to
   find out.
3. Stage 1 first, or both at once?

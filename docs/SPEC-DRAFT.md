# Times of Our Sines: draft spec

The 8 x 8 version of Sine of Our Times. The name is Gareth's, 27 December 2026.

A draft to agree, 27 December 2026. Stage 1 is a browser sketch to try,
[sketch.html](../source/capsules/times-of-our-sines/handoff/sketch.html). No plugin is built. It was written in
[sine-of-our-times](https://github.com/thegdyne/sine-of-our-times) and moved here on 29 December, when this became an instrument with a repo of its own. "Now",
"today" and "this plugin" below mean Sine of Our Times. When it is agreed it goes into [SPEC.md](SPEC.md).

## Why

Sine of Our Times plays a world over OSC (`world/README.md` on that repo's branch `sine-of-our-times-osc`), and there isn't enough movement to play it with. Of the grid's
seven sources, only Drift is there purely to move things. Two need something coming in, and the rest are the sound moving itself.

## Asked for

1. An 8 x 8 grid: eight columns (what moves), eight rows (what gets moved).
2. Drift stays. One LFO, one envelope and one envelope follower are added.
3. The grid carries sound as well as modulation. What a knob does follows from what its column and row are patched to.
4. One output, the top row of the grid, in mono and sent to both sides. No pan.
5. OSC out carries on, as on `sine-of-our-times-osc`, a branch of sine-of-our-times.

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
- **Several rows, or several columns, can be plugged into one thing at once.** Press the names with Shift held, or with the Multi button
  lit (a control, so it can have a MIDI number; none yet): they stay lit, and the next thing clicked goes to all of them.
- Every knob in the grid opens at 0. Coupling opens at halfway, as now.
- The grid is the library's `PatchGrid.h` at 8 x 8, in place of this plugin's own copy.
- With only the old sources and targets patched, it sounds the same as 0.2.0, measured.

### Stage 2: sound through the grid

Agreed with Gareth, 27 December 2026, as he patches his matrix mixer. In the sketch. It replaces stage 1's lists of sources and targets.

- **Inputs along the bottom, outputs down the right.** The top row is what is heard, and the only way out. The next three are sends to
  the Tube, the Delay and the Reverb, and each comes back in as a column. So any of them can feed itself, or another.
- **Sources:** Input, Tones, Tube, Delay, Reverb (sounds), then LFO, Envelope, Drift, Memory, Follower, Gate (movement), and Nothing.
- **Targets:** Output, Tube, Delay, Reverb, Follower (places for a sound), then every dial, and Nothing.
- **It opens on, and Reset goes back to,** Input into Output at noon, with every other row and column on Nothing and every other knob down.
- **A sound into a place for one passes through.** 1.5 times the knob squared, so about 80% is as loud as it came.
- **Anything into a dial moves it,** as far as Coupling lets it. A sound does too, roughly: for smooth movement it goes into the
  follower. Coupling does nothing to the sounds passing through.
- **An attenuverter beside every knob of the matrix, and beside the dials, lets something move it.** Click a mover's Out: green is where
  it goes, amber is where it could. Turning a small knob sends it there, right for up and left for down. One mover to each. This is as well
  as the matrix, which carries both sound and modulation.
- **Each source has its own colour,** worn by its Out and by the ring of every attenuverter it moves, which glows as the source moves.
- **A MIDI note plays Pitch,** and the drone stays on it. Pitch shows its note.
- **The matrix's top four rows are on a MIDImix,** as they lie on screen (CCs in the sketch's `MIDIMIX`, the layout in rig-ctl).
- **Four patches:** click to load, hold to save. Each has the matrix, every attenuverter and Coupling, and not the dials.
- **What Sine calls the tube is called Pipe wherever it is seen,** as it is a hollow thing that rings with a microphone in it, not a valve. Its ids stay `tube_...`.
- **Heat is a sixth sound,** with an In and an Out: the library's `Heat.h` (Type: Tape, Valve, Crunch, Fuzz; Drive), then `Crush.h` as
  Break. Valve is the library's Tube, renamed here so there is only one tube.
- **The spring is the library's `SpringTank.h`,** wet only: Drive, Feedback and Crash, a kick that needs nothing going in.
- **The filter is the library's `Whalesong.h`,** one output at a time: Cutoff, Resonance, Drive, and Low, Band, High or Notch. It works both sides;
  here everything is mono, so the plugin should run one.
- **Complex is the library's `ComplexOscillator.h`,** a sound of its own beside the tones, with its own Pitch. A keyboard and Melody play both, as far apart as the two Pitches were. Ratio is its second
  oscillator, against the first. Morph, Fold, Modulate, Damp; Push, Stack or Burst; and which one leads. Drone or Notes goes for it too.
- **The spring, the filter and Complex sleep** ten seconds after they are plugged into nothing. They are the heaviest.
- **In and Out are lamps,** the library's `Lab.signals`, and what is pressed to patch.
- **Orange is sound and blue is modulation,** on the knobs and on the light bars.
- **The reverb is one to play:** the library's `Wash.h`, wet only: Size, Dense, Regen, Tone, Index, Speed, a Style (Limit, Distort, Shimmer), a Change (Blend,
  Glide, Jump) and Hold, a button that keeps the tail going and lets nothing new in. Agreed with Gareth, 27 December, in place of `Reverb.h` and its seven rooms.
- **Movement into a place for sound does nothing,** and the knob says so.
- **Everything is mono,** with no pan. What goes into the tube, the delay and the reverb is limited, so a loop can howl but not run away.
- **The delay is a plain one,** the library's `Echo.h`: Time, Feedback and Tone. Gareth, 27 December: three delays weren't needed here.
- **Its Time is in time with the song,** or free. One knob, with a switch: eight notes, 1/16 to 1/2, or milliseconds. It starts on 1/4. What moves
  Time pulls it off the beat, up to twice or half as long, and with nothing moving it, it is exact.
- **Melody plays the tones:** the library's `Melody.h`, in a box of its own: Play, Dice, Riffs or Rolling, Part, Key, Scale, Octave (an octave
  down to start), Busy, Change, Bars on, Bars off. The clock goes in and notes come out, to the tones only and never through the matrix.
  While it plays its note takes the place of Pitch, and whatever moves Pitch moves that. The Pitch dial stays where it was left.
- **Each note sets off the Envelope,** whose Trigger starts on Melody. A softer note doesn't take it as far up.
- **Drone or Notes, on the tones,** for while Melody plays. Notes: the Envelope opens and closes them. Drone: they never stop, and the melody
  slides them about. With Melody stopped they always drone.
- **Melody, the delay and the LFO go by the host's song.** The LFO is Free or In time, as the delay is, with the same switch in the same place. In time,
  nothing moves its Rate. (The Every in stage 1, above, is this.)
   The sketch has a Tempo along the top to stand in for it.
- **Sift is on the output only.** It is 85 ms late, and in the grid that would make everything late.
- **Gone from Sine:** Voice, From tones, From input, the Tones, Tube and Space faders, the follower's Takes, and the sources that were
  a sound's level or brightness.
- What comes back from the delay and the reverb is 128 samples late in the sketch. The plugin has to hold that steady whatever the
  host's buffer.
- The tones alone, and the tones in the tube, are the same as Sine's to within 118 dB, measured in mono.

## OSC and the world

- `sources`, `columns` (8) and `places` follow the lists above, so their numbers and their order are not Sine's.
- New: `/lfo` (where in its turn), `/envelope` (level, triggers so far), `/follower` (level, gate).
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

1. Is 8 x 8 too much to follow?
2. Should the reverb be stereo after all, if mono sounds flat?
3. Could movement into the Output, or into a send, turn it up and down? Now it does nothing there.

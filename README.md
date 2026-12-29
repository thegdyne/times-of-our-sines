# Times of Our Sines

A drone instrument you patch like a modular, by Rumination Lab. Three tones, a complex oscillator, a pipe that
rings, a filter, a delay, two reverbs and a drive all meet in one 8 x 8 matrix. It carries sound and movement together, so anything can feed anything else, or itself.

![The Times of Our Sines panel](docs/images/panel.jpg)

**In the making.** For now it is a sketch you play in the browser. There is no plugin yet.

It grew out of [Sine of Our Times](https://github.com/thegdyne/sine-of-our-times), and is an instrument of its own.

## Play it

1. Download [sketch.html](source/capsules/times-of-our-sines/handoff/sketch.html) (the download button is at the top right of that page) and
   open it in Chrome. It needs the internet, as its sounds and its panel come from the web.
2. Press patch **4**, at the top of the matrix, then **Play** on Melody.
3. Turn anything.

**Mic / interface**, at the top, puts a voice or an instrument through it. Use headphones, or it will feed back.

## The matrix

What goes in is along the bottom, and where it goes is down the right. A knob where they cross says how much.

- **The top row is what you hear.** Nothing gets out any other way.
- **Plug a row in:** press its name, then an **In**, or any dial. **Plug a column in:** press its name, then an **Out**.
- **Orange passes sound through. Blue moves a dial.**
- **Nothing** is an empty socket. Plug a row or a column into it to unplug it.
- **The small knob** beside a dial lets one thing move it. Press an **Out**, such as the LFO's, then turn the small knob: right pushes
  up, left pulls down. Its ring takes that Out's colour.
- **Four patches:** click one to load it, hold it to save over it. They keep the matrix and the small knobs, not the dials.
- **Reset** goes back to a clean start: the input into the output, and nothing else plugged in.

## What is in it

- **Sounds:** Input, **Tones** (three sines, with Fold), **Complex** (two oscillators that push, stack or burst, then fold) and **Pipe** (a hollow
  thing that rings, with a microphone in it).
- **Effects:** **Filter** (it sings near the top of Resonance), **Delay**, **Reverb**, **Spring** (a real tank, measured, with a Crash) and **Heat**.
- **Movement:** **LFO**, **Envelope**, **Drift** (slow chaos), **Memory** (a loop of eight random steps) and **Follower**, with its Gate.
- **Melody** plays the tones and Complex by itself. A MIDI keyboard can play them too.
- **Free / In time,** on the LFO and the delay: in time, they keep to the song's tempo.
- **In and Out** on each box are lamps, as bright as what goes through: amber for sound, blue for movement.

Rest the pointer on anything to see what it does.

## How it is put together

- The sketch is one file, page and sound together. Its sounds come from the
  [Rumination Lab library](https://github.com/thegdyne/open-starter/tree/main/source/library/rumination-lab).
- The rest of this repo is [Open Starter](https://github.com/thegdyne/open-starter) as it comes, ready for the plugin. It is the remote `starter`. Until then, building it
  gives the starter's example plugin, not this.
- What it is meant to do: [docs/SPEC-DRAFT.md](docs/SPEC-DRAFT.md). How we work: [CONTRIBUTING.md](CONTRIBUTING.md).
- Version 19 is this file's first commit here. Versions 1 to 18 are in the `times-of-our-sines` and `8x8` branches of sine-of-our-times.

## Licence

[AGPL-3.0](LICENSE).

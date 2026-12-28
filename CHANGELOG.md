# Changes

## 0.2.0 (28 December 2026)

Temporal Beat Studio 0.2.0: tbeat now saves MP3 and MP4 too, and the web Export keeps all you heard. Make music by writing its rules in TLA+.

npx temporal-beat-studio new Song

https://temporalbeatstudio.julin.ai/

- `tbeat -o` makes an MP3 file, or an MP4 or M4A file of AAC sound, as the ending of the name says.
- Export no longer saves 15 seconds that nobody heard when it is pressed before Play: it asks for Play.
- Export keeps a performance of more than four minutes from its beginning.
- `tbeat` is on npm: `npx temporal-beat-studio` runs it.
- Manyan 0.37.3.

## 0.1.0 (28 December 2026)

The first release. A song is one TLA⁺ module. The studio plays it, and a model checker looks at every performance there can be.
Until 1.0, what a song may say can still change.

- The studio, [in the browser](https://temporalbeatstudio.julin.ai/): play a song, hold its pads, turn its numbers and change its rules while it plays.
- Six songs, and Hello to start from: a drop that is a two-phase commit, philosophers whose forks keep the harmony, a canon that is a queue, a bass line in a shift register, two marimbas out of phase, and a slow beat that walks on a graph.
- The checker says whether a performance can break a rule or get stuck, and plays the one that does. It also composes a shortest way to a goal.
- Export keeps what you heard: an MP4 film of the roll with its sound, or MP3, WAV or MIDI.
- `tbeat`, the same on the command line, with WAV and MIDI files.
- Eight voices and nine drums, all synthesized.
- [A guide](docs/guide.md), from an empty file to a checked song.

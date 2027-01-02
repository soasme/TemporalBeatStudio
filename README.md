# Temporal Beat Studio

**Make music by writing its rules.** Say what may sound next, and play it at once. Change a rule while it plays. Then ask what
listening cannot tell you: can two notes ever clash, can the music get stuck, and what is the shortest way to the drop?

**[Play it in your browser](https://temporalbeatstudio.julin.ai/)**, with nothing to install.

[![The studio plays Rain, with outlines of the notes that could have been](docs/studio.png)](https://temporalbeatstudio.julin.ai/#rain)

Export keeps what you heard as an MP4 film of the picture above with its sound, or as MP3, WAV or MIDI.

It is the sister of [Temporal Game Studio](https://github.com/soasme/TemporalGameStudio). The rules are written in
[TLA⁺](https://lamport.azurewebsites.net/tla/tla.html), and [Manyan](https://github.com/soasme/manyan) runs and checks them.

## The idea

```tla
---- MODULE Hello ----
EXTENDS Beat
VARIABLES step, note

Init == step = 0 /\ note = 0
Next == /\ step' = (step + 1) % 16
        /\ note' \in {note - 1, note + 1} \cap (-3..6)

Play == << Drum("kick", "x...x...x...x...", step),
           Note("pluck", Degree(69, Pentatonic, note), 1) >>
====
```

- **A state is a moment**, and a step of `Next` is a step of the sequencer. `Play` is what the moment sounds like.
- **Whatever is left undecided is the improvisation.** When you play, `note' \in {...}` throws the dice. When you check, it is every note there.
- **The performer is an existential quantifier.** `\E held \in Hands({"open"})` gives you a pad to hold. To the checker it means any performer whatever.
- **An invariant is a rule of harmony.** A deadlock is silence, and a counterexample is a tune that you can hear.

## The songs

| | | |
|---|---|---|
| [Drop](https://temporalbeatstudio.julin.ai/#drop) | house | The drop is a two-phase commit, so nobody drops alone |
| [Philosophers](https://temporalbeatstudio.julin.ai/#philosophers) | bells | Five notes, B C D E F, whose neighbours clash. Neighbours share a fork, so the lock is the harmony. Turn `Polite` off, check, and hear them fall silent |
| [Canon](https://temporalbeatstudio.julin.ai/#canon) | counterpoint | The second voice is a queue. Turn `Strict` on, and the checker finds the tune that paints itself into a corner |
| [Acid](https://temporalbeatstudio.julin.ai/#acid) | acid | A shift register that chance turns over, a bit at a time |
| [Phase](https://temporalbeatstudio.julin.ai/#phase) | marimbas | One pattern twice, slipping against itself |
| [Rain](https://temporalbeatstudio.julin.ai/#rain) | slow beat | Chords walk on a graph, and the tune stands on the chord on strong beats |

Their specs are in [songs](songs). The [tutorial](docs/tutorial.md) goes from nothing to a checked loop in ten minutes, the [guide](docs/guide.md) answers "how do I..." questions, and the [reference](docs/reference.md) lists every operator. There is a [gallery of the songs](https://temporalbeatstudio.julin.ai/songs/).

## On the command line

With [Node](https://nodejs.org) 22 or newer:

```sh
npm install -g temporal-beat-studio
```

Or run it without installing: `npx temporal-beat-studio new Mysong`. `npx -p temporal-beat-studio tbeat new Mysong` works too.

| | |
|---|---|
| `tbeat new Mysong` | start a song |
| `tbeat render Mysong.tla` | perform it into a WAV file, or with `-o`, another kind. `--seed 7` gives the same performance again, and `--hold open` holds a pad |
| `tbeat check Mysong.tla` | look at every performance. `--hear` keeps the one that breaks a rule |
| `tbeat compose Mysong.tla` | keep a shortest performance that gets to `Goal` |

`-o take.mp3`, `take.mp4` or `take.m4a` (AAC sound) or `take.mid` (MIDI) makes another kind of file. `tbeat --help` has the rest.

## How it works

1. A small module extends the song and puts the pads that you hold in place of `Hands`. The song itself is not changed or translated.
2. For every step, Manyan lists the states that can follow, and the studio picks one. A step takes a fraction of a millisecond.
3. Manyan evaluates `Play` there, and [`sound.js`](src/sound.js) mixes it. The page and `tbeat` have the same mixer, so a saved file is what you heard. Both make MP3 and MP4 files where they run, and nothing is sent anywhere.

What you play and what is checked are one spec on one evaluator, and a test holds the two to the same states.

## Development

```sh
npm install
npm test                # every song, spec, sound, command and example in the documentation
npm run bless           # writes tests/golden again. Read what changed
npm run test:browser    # plays the page in Chromium
npm run test:tlc        # asks TLC the same questions, with Java
npm run test:mutants    # breaks the code in many ways, and sees that the tests notice
npm run site            # puts the web site together in site/
```

| | |
|---|---|
| `src/Beat.tla` | the library that songs extend |
| `src/song.js` | plays and checks a spec |
| `src/sound.js`, `src/files.js`, `src/encode.js` | the voices and the mixer, WAV and MIDI, MP3 and MP4 |
| `src/tbeat.js` | the command line |
| `web/` | the page |

## License

[MIT](LICENSE). Manyan is MIT too. MP3 and MP4 files are made with [Mediabunny](https://github.com/Vanilagy/mediabunny) (MPL 2.0) and the encoders of LAME and FFmpeg (LGPL). The site also has the fonts STIX Two Text and Fira Code (OFL).

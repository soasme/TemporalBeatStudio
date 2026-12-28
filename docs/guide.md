# Writing a song

A song is a [TLA⁺](https://lamport.azurewebsites.net/tla/tla.html) module that says three things: how the music begins (`Init`),
what may come next (`Next`), and what each moment sounds like (`Play`). This page starts from an empty file and ends with a song
that the checker has gone through. To follow it, open Hello in [the studio](https://temporalbeatstudio.julin.ai/#hello), clear it, and write.

## A beat

```tla
---- MODULE Hello ----
EXTENDS Beat

VARIABLE step
vars == <<step>>

Init == step = 0
Next == step' = (step + 1) % 16

Play == << Drum("kick", "x...x...x...x...", step),
           Drum("hat",  "..x...x...x...x.", step) >>
====
```

`EXTENDS Beat` brings in the studio's library. `step` is where we are in the bar. `Next` relates the step now to `step'`, the step
after it, and the studio takes one such step for every sixteenth note.

`Play` looks at the state and gives the sounds that begin there. In a pattern, `x` is a hit, `o` a soft one, and anything else is none.

## A tune that nobody wrote

Now a second variable, which `Next` does not pin down:

```tla
VARIABLES step, note
vars == <<step, note>>

Init == step = 0 /\ note = 0
Next == /\ step' = (step + 1) % 16
        /\ IF step % 2 = 1 THEN note' \in {note - 1, note + 1}
                           ELSE UNCHANGED note

Play == << Drum("kick", "x...x...x...x...", step),
           Drum("hat",  "..x...x...x...x.", step),
           When(step % 2 = 0, Note("pluck", Degree(69, Pentatonic, note), 2)) >>
```

`note' \in {note - 1, note + 1}` says that the tune goes down or up. It does not say which, so each time the studio
throws the dice. `Degree(69, Pentatonic, note)` turns the number into a pitch: 69 is the A that orchestras tune to, and `note` counts
along the scale from there.

## A rule, and the checker

Left alone, this tune wanders off to where nobody can hear it. Say where it has to stay:

```tla
InRange == note \in -3..6
```

A rule is any formula with a name. To have it checked, name it in `Hello.cfg`, which the second tab shows:

```
INIT Init
NEXT Next
INVARIANT InRange
```

Press "Check every performance". The checker follows every way that the dice can fall, and finds one that leaves the range:
"InRange can be broken, after 9 moments." Press "Hear it go wrong" to hear those.

Now have `Next` keep the rule, and check again:

```tla
Next == /\ step' = (step + 1) % 16
        /\ IF step % 2 = 1 THEN note' \in {note - 1, note + 1} \cap (-3..6)
                           ELSE UNCHANGED note
```

"Every performance keeps the rules, and none gets stuck: 80 states." There are endlessly many performances, but they all move among 80 states, and
the checker has seen each. "None gets stuck" is a rule you get for nothing: in every state, some step is possible.

## Somewhere to go

`Goal` names a moment that you would like the music to reach. "Compose a way to Goal" then finds a shortest performance that gets there.

```tla
Goal == note = 6 /\ step = 0
```

## A pad to hold

```tla
Next == \E held \in Hands({"climb"}) :
        /\ step' = (step + 1) % 16
        /\ IF step % 2 = 0 THEN UNCHANGED note
           ELSE IF "climb" \in held THEN note' = Min(note + 1, 6)
           ELSE note' \in {note - 1, note + 1} \cap (-3..6)
```

This reads: there is a set of pads that somebody holds, and with it the step goes so. While you play, that is what you hold. While the checker looks,
it is every set there can be, on every step. So a rule that holds is one that no performer can break.

## Numbers to turn

A definition that is only a number becomes a slider in the studio if its comment says from where to where, and one that is `TRUE` or `FALSE`
becomes a switch. `Tempo` is always a slider.

```tla
Tempo == 110
Reach == 2      \* 1 to 4
Song  == [title |-> "Hello", bpm |-> Tempo]
Next  == /\ step' = (step + 1) % 16
         /\ IF step % 2 = 1 THEN note' \in ((note - Reach)..(note + Reach)) \cap (-3..6)
                            ELSE UNCHANGED note
```

`Song` may set `bpm` (from 20 to 400, or else 120), `beat`, the number of steps in a beat (from 1 to 16, or else 4), and `swing`, how late every second step
comes, in percent of a step (from 0 to 75, or else 0).

## Keeping it

Export makes a file of what the roll has shown: an MP4 film of it with its sound, an MP3 or WAV of the sound, or the notes as MIDI. An MP4 needs a browser that can
encode H.264, as Chrome, Edge and Safari can.

## Ideas that work

- **Give the music a clock that comes round**, as `(step + 1) % 16` does. A counter that only grows gives the checker no end of states.
- **Keep in the state only what the future depends on.** What follows from it belongs in a definition, as `Play` is one.
- **Start from a mechanism you know.** [Canon](../songs/Canon.tla) is a queue, [Drop](../songs/Drop.tla) a two-phase commit, [Acid](../songs/Acid.tla) a shift register, and
  [Philosophers](../songs/Philosophers.tla) has forks.
- **Say what must be true to an ear**, not how you went about it: "on the beat, the two voices agree". Then change the rules as you like, and check.

## Every sound

| | |
|---|---|
| `Note(voice, pitch, steps)` | a note, held for that many steps |
| `NoteEx(voice, pitch, steps, volume)` | the same, with a volume in percent |
| `Chord(voice, pitches, steps)` | a note for each of a set of pitches. `ChordEx` has a volume |
| `Hit(drum)` | a drum. `HitEx(drum, volume)` has a volume |
| `Drum(drum, pattern, step)` | a drum where the pattern says so |
| `Volume(voice, percent)`, `Bright(voice, percent)` | set a voice or, for `Volume`, a drum, until it is set again |
| `When(condition, sound)` | the sound, or none |
| `Rest` | none |

A sequence of sounds, or a set of them, is a sound too, and all of it begins together.

The voices are `bass`, `acid`, `keys`, `pad`, `pluck`, `bell`, `marimba` and `lead`. The drums are `kick`, `snare`, `clap`, `hat`, `open`, `rim`, `tom`, `shaker` and `crackle`.
Pitches are MIDI numbers: 60 is middle C, and 12 is an octave.

## Every helper

| | |
|---|---|
| `At(pattern, step)`, `On(pattern, step)` | the character there, and whether it is a hit |
| `Euclid(k, n, step)` | whether one of k hits, spread evenly over n steps, is here |
| `Degree(root, scale, d)` | the pitch of a degree of a scale, from 0. It goes on past the octave, both ways |
| `Major`, `Minor`, `Dorian`, `Phrygian`, `Lydian`, `Mixolydian`, `Harmonic`, `Pentatonic` | scales |
| `InKey(pitch, root, scale)` | whether a pitch is in it |
| `Interval(p, q)`, `Clash(p, q)` | how far apart two pitches are, from 0 to 6, and whether they grate |
| `Min`, `Max`, `Clamp(x, low, high)`, `Abs`, `Range(sequence)` | numbers and sequences |

They are defined in [Beat.tla](../src/Beat.tla), in a line or two each.

## On your computer

`tbeat` does the same without a browser: [how to install it](../README.md#on-the-command-line).

```sh
tbeat new Mysong
tbeat check Mysong.tla --hear
tbeat render Mysong.tla --seed 7 --hold climb -o take7.wav
tbeat compose Mysong.tla -o goal.mid
```

The files are ordinary TLA⁺, so TLC checks them too, with [`Beat.tla`](../src/Beat.tla) beside them.

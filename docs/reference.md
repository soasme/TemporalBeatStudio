# Rules to sound

What each operator of the [Beat module](../src/Beat.tla) does. A song says `EXTENDS Beat` and defines `Play`, the sound that begins in each state.
The [guide](guide.md) shows them in use.

The examples are TLA⁺ expressions. The comment after each one is its value.

## Sounds

A sound is a frame. `Play` gives one frame, and a frame is one of these:

- a command from the table
- a sequence of frames, or a set of them, which all begin together
- `Rest`, which is none

| Operator | Sounds as |
|---|---|
| `Note(voice, pitch, steps)` | one note, held for `steps` steps |
| `NoteEx(voice, pitch, steps, volume)` | the same at a volume in percent |
| `Chord(voice, pitches, steps)` | a note for each pitch in a set |
| `ChordEx(voice, pitches, steps, volume)` | the same at a volume |
| `Hit(drum)` | one drum hit |
| `HitEx(drum, volume)` | the same at a volume |
| `Drum(drum, pattern, step)` | a hit where the pattern has `x`, a soft one (45 percent) where it has `o` |
| `Volume(voice, percent)` | sets the volume of a voice or drum until set again |
| `Bright(voice, percent)` | sets the brightness of a voice until set again |
| `When(condition, frame)` | the frame if the condition is true, otherwise `Rest` |
| `Rest` | nothing |

The voices are `bass`, `acid`, `keys`, `pad`, `pluck`, `bell`, `marimba` and `lead`. The drums are `kick`, `snare`, `clap`, `hat`, `open`, `rim`, `tom`, `shaker` and `crackle`.
A name that is not in these lists is an error that the checker finds in any state where it is played.

```tla
Hit("kick")                          \* <<"Hit", "kick", 100>>
Note("pluck", 69, 2)                 \* <<"Note", "pluck", 69, 2, 100>>
Drum("hat", "x.o.", 2)               \* <<"Hit", "hat", 45>>
When(FALSE, Hit("kick"))             \* <<>>
```

## Rhythm

A pattern is a string that repeats, one character a step.

| Operator | Value |
|---|---|
| `At(pattern, step)` | the character at that step, counting round |
| `On(pattern, step)` | whether it is `x` or `o` |
| `Euclid(k, n, step)` | whether one of `k` hits, spread as evenly as they go over `n` steps, falls on the step |

```tla
At("x..o", 3)                        \* "o"
At("x..o", 5)                        \* "."
On("x..o", 1)                        \* FALSE
Euclid(3, 8, 3)                      \* TRUE
Euclid(3, 8, 4)                      \* FALSE
```

## Pitch

A pitch is a MIDI number: 60 is middle C, and 12 is an octave. A scale is a sequence of semitones above its root.

| Operator | Value |
|---|---|
| `Major`, `Minor`, `Dorian`, `Phrygian`, `Lydian`, `Mixolydian`, `Harmonic`, `Pentatonic` | the scales |
| `Degree(root, scale, d)` | the pitch of degree `d`, counted from 0, past the octave and below the root too |
| `InKey(pitch, root, scale)` | whether the pitch is in the scale, in any octave |
| `Interval(p, q)` | the distance in semitones as an ear hears it, from 0 to 6 |
| `Clash(p, q)` | whether the interval is 1, 2 or 6: seconds and the tritone |

```tla
Degree(69, Major, 2)                 \* 73
Degree(69, Pentatonic, 5)            \* 81
Degree(69, Pentatonic, -1)           \* 67
InKey(73, 69, Major)                 \* TRUE
InKey(70, 69, Major)                 \* FALSE
Interval(60, 67)                     \* 5
Clash(60, 61)                        \* TRUE
Clash(60, 64)                        \* FALSE
```

## Numbers and sets

| Operator | Value |
|---|---|
| `Min(a, b)`, `Max(a, b)` | the smaller, the larger |
| `Clamp(x, low, high)` | `x`, held between `low` and `high` |
| `Abs(x)` | the distance from 0 |
| `Range(sequence)` | the set of its elements |

```tla
Min(3, 5)                            \* 3
Max(3, 5)                            \* 5
Clamp(9, 0, 6)                       \* 6
Abs(-4)                              \* 4
Range(<<2, 2, 5>>)                   \* {2, 5}
```

## The performer

`Hands(pads)` is the set of every set of pads that may be held. When you play, the studio holds the pads that you press. The checker tries every set.

```tla
Hands({"open"})                      \* {{}, {"open"}}
```

A song reads it as `Next == \E held \in Hands({"open", "break"}) : Step(held)`.

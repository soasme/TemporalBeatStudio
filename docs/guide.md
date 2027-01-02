# Guide

How to write a song as a [TLA⁺](https://lamport.azurewebsites.net/tla/tla.html) module, one task at a time. A song says three things:
how the music begins (`Init`), what may come next (`Next`), and what each moment sounds like (`Play`). New here? The [tutorial](tutorial.md) goes from nothing to a checked loop in ten minutes.
The [reference](reference.md) lists every operator.

- [How do I start a song?](#how-do-i-start-a-song)
- [How do I let chance write the tune?](#how-do-i-let-chance-write-the-tune)
- [How do I keep the tune inside a range?](#how-do-i-keep-the-tune-inside-a-range)
- [How do I find the shortest way to a drop?](#how-do-i-find-the-shortest-way-to-a-drop)
- [How do I play a pad while it runs?](#how-do-i-play-a-pad-while-it-runs)
- [How do I add a slider?](#how-do-i-add-a-slider)
- [How do I make a chord progression?](#how-do-i-make-a-chord-progression)
- [How do I keep two voices from clashing?](#how-do-i-keep-two-voices-from-clashing)
- [How do I keep what I heard?](#how-do-i-keep-what-i-heard)
- [How do I use the command line?](#how-do-i-use-the-command-line)

To follow along, open Hello in [the studio](https://temporalbeatstudio.julin.ai/#hello), select all of its text, and paste each module over it.
A block that starts with `----` is a whole module. Any other block replaces the definitions of the same names.

## How do I start a song?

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

## How do I let chance write the tune?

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

## How do I keep the tune inside a range?

Left alone, this tune wanders off to where nobody can hear it. Say where it has to stay:

```tla
InRange == note \in -3..6
```

A rule is any formula with a name. To have it checked, name it in `Hello.cfg`, which the second tab shows:

```cfg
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

## How do I find the shortest way to a drop?

Name the moment you want as `Goal`, in the same file as the song:

```tla
Goal == note = 6 /\ step = 0
```

Press "Compose a way to Goal", or run `tbeat compose`. It looks at every performance and keeps a shortest one that gets there. Open [Drop](https://temporalbeatstudio.julin.ai/#drop),
whose goal is the first beat after the drop, and compose. The answer is "Goal is 80 steps away, and no performance gets there sooner." The drop waits for all four players to say yes, and
the answer is the quickest order in which they can. "Hear what it composed" plays it. If no performance gets there, the answer says so.

## How do I play a pad while it runs?

```tla
Next == \E held \in Hands({"climb"}) :
        /\ step' = (step + 1) % 16
        /\ IF step % 2 = 0 THEN UNCHANGED note
           ELSE IF "climb" \in held THEN note' = Min(note + 1, 6)
           ELSE note' \in {note - 1, note + 1} \cap (-3..6)
```

This reads: there is a set of pads that somebody holds, and with it the step goes so. While you play, that is what you hold. While the checker looks,
it is every set there can be, on every step. So a rule that holds is one that no performer can break.

## How do I add a slider?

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

## How do I make a chord progression?

Keep the bar you are in as a variable, and look the chord up in a sequence. A chord is a set of pitches, and `Chord` sounds them together.

```tla
---- MODULE Hello ----
EXTENDS Beat
VARIABLES step, bar
vars == <<step, bar>>

Chords == << {57, 60, 64}, {53, 57, 60}, {48, 52, 55}, {55, 59, 62} >>   \* A minor, F, C, G

Init == step = 0 /\ bar = 0
Next == /\ step' = (step + 1) % 16
        /\ bar' = IF step = 15 THEN (bar + 1) % Len(Chords) ELSE bar

Play == << Drum("kick", "x...x...x...x...", step),
           When(step = 0, Chord("pad", Chords[bar + 1], 16)) >>
====
```

The pad plays A minor, F, C and G, a chord every sixteen steps. To let chance choose, give each chord a set of chords that may follow it, as [Rain](https://temporalbeatstudio.julin.ai/#rain) does on a graph:

```tla
Follows == << {1}, {2, 0}, {3}, {0, 2} >>
Next == /\ step' = (step + 1) % 16
        /\ IF step = 15 THEN bar' \in Follows[bar + 1] ELSE UNCHANGED bar
```

F may go on to C or back to A minor, and every other chord has one way on.

## How do I keep two voices from clashing?

Say what a clash is as a rule, check it, and then let `Next` allow only notes that keep it. `Clash(p, q)` is true for two pitches that grate: a second or a tritone.

```tla
---- MODULE Hello ----
EXTENDS Beat
VARIABLES step, low, high
vars == <<step, low, high>>

Low  == Degree(45, Minor, low)
High == Degree(69, Minor, high)

Init == step = 0 /\ low = 0 /\ high = 0
Next == /\ step' = (step + 1) % 16
        /\ low' \in {low - 1, low, low + 1} \cap (-2..2)
        /\ high' \in {high - 1, high, high + 1} \cap (-2..4)

Play == << When(step % 4 = 0, Note("bass", Low, 4)),
           When(step % 2 = 0, Note("lead", High, 2)) >>

NoClash == ~Clash(Low, High)
====
```

```cfg
INIT Init
NEXT Next
INVARIANT NoClash
```

"NoClash can be broken, after 2 moments." The checker shows the shortest way for the two voices to meet on a clash. Now let the upper voice choose only among notes that agree with the lower one:

```tla
Next == /\ step' = (step + 1) % 16
        /\ low' \in {low - 1, low, low + 1} \cap (-2..2)
        /\ high' \in {h \in {high - 1, high, high + 1} \cap (-2..4) : ~Clash(Degree(69, Minor, h), Degree(45, Minor, low'))}
```

"Every performance keeps the rules, and none gets stuck: 368 states." No pair of notes can be a second or a tritone apart, in any of the 368 states that the two voices can reach.

## How do I keep what I heard?

Export makes a file of what the roll has shown: an MP4 film of it with its sound, an MP3 or WAV of the sound, or the notes as MIDI. An MP4 needs a browser that can
encode H.264, as Chrome, Edge and Safari can.

## Ideas that work

- **Give the music a clock that comes round**, as `(step + 1) % 16` does. A counter that only grows gives the checker no end of states.
- **Keep in the state only what the future depends on.** What follows from it belongs in a definition, as `Play` is one.
- **Start from a mechanism you know.** [Canon](../songs/Canon.tla) is a queue, [Drop](../songs/Drop.tla) a two-phase commit, [Acid](../songs/Acid.tla) a shift register, and
  [Philosophers](../songs/Philosophers.tla) has forks.
- **Say what must be true to an ear**, not how you went about it: "on the beat, the two voices agree". Then change the rules as you like, and check.

## How do I use the command line?

`tbeat` does the same without a browser: [how to install it](../README.md#on-the-command-line).

```sh
tbeat new Mysong
tbeat check Mysong.tla --hear
tbeat render Mysong.tla --seed 7 --hold climb -o take7.wav
tbeat compose Mysong.tla -o goal.mid
```

The files are ordinary TLA⁺, so TLC checks them too, with [`Beat.tla`](../src/Beat.tla) beside them.

# Tutorial: a checked loop in ten minutes

You will write a four chord loop with a tune on top, ask the checker whether the tune ever clashes with the bass, and keep what
you hear as a file. You need a browser. Nothing is installed or sent anywhere.

## 1. Press Play

Open [the studio](https://temporalbeatstudio.julin.ai/#hello). A tour of the page starts on the first visit. Skip it or read it.
Nothing sounds until you press Play, and the space bar plays and stops as well.

The roll fills with notes, and the line under the buttons says "Every time is different." The filled notes are what
sounds. The outlines are notes that could have been.

## 2. A loop of chords

Click in the text, select all, and paste this over Hello:

```tla
---- MODULE Hello ----
EXTENDS Beat
VARIABLES step, chord
vars == <<step, chord>>

Roots == <<57, 53, 48, 55>>   \* A, F, C and G

Init == step = 0 /\ chord = 0
Next == /\ step' = (step + 1) % 16
        /\ chord' = IF step = 15 THEN (chord + 1) % 4 ELSE chord

Play == << Drum("kick", "x...x...x...x...", step),
           Drum("hat",  "..x...x...x...x.", step),
           When(step % 4 = 0, Note("bass", Roots[chord + 1] - 12, 4)) >>
====
```

The music changes as soon as you stop typing, and it does not stop. Under "The state now", `step` counts to 15 and `chord` goes 0, 1, 2, 3 and
round again. The bass plays A, F, C and G, one chord a bar.

If you mistype, the red box under the text says what it did not understand and where. The last rules that worked keep playing.

## 3. A tune nobody wrote

Paste this over everything again:

```tla
---- MODULE Hello ----
EXTENDS Beat
VARIABLES step, chord, note
vars == <<step, chord, note>>

Roots == <<57, 53, 48, 55>>   \* A, F, C and G
Tune  == Degree(69, Pentatonic, note)

Init == step = 0 /\ chord = 0 /\ note = 0
Next == /\ step' = (step + 1) % 16
        /\ chord' = IF step = 15 THEN (chord + 1) % 4 ELSE chord
        /\ IF step % 2 = 1 THEN note' \in {note - 1, note + 1} \cap (-3..6)
                           ELSE UNCHANGED note

Play == << Drum("kick", "x...x...x...x...", step),
           Drum("hat",  "..x...x...x...x.", step),
           When(step % 4 = 0, Note("bass", Roots[chord + 1] - 12, 4)),
           When(step % 2 = 0, Note("pluck", Tune, 2)) >>
====
```

`note' \in {note - 1, note + 1}` says that the tune goes down or up, and not which. Each time it plays, the studio throws the dice.
Listen for a while. Some notes grate against the bass.

## 4. Ask the checker

Say what grating means, in a rule. `Clash` is true for seconds and tritones. Add this line below `Tune`:

```tla
NoClash == ~Clash(Tune, Roots[chord + 1])
```

Then open the second tab, `Hello.cfg`, and make it say:

```cfg
INIT Init
NEXT Next
INVARIANT NoClash
```

Press "Check every performance", in the box called "Ask the checker" under the sliders. It answers in a second or two:

"NoClash can be broken, after 3 moments."

Press "Hear it go wrong". The roll plays the performance that the checker found: step, chord and tune until the first grate.
You could have listened for an hour and not been sure.

## 5. Keep the rule

Replace `Next` so that the tune may only step to a note that does not clash with the next chord, and may move up to two places:

```tla
Next == /\ step' = (step + 1) % 16
        /\ chord' = IF step = 15 THEN (chord + 1) % 4 ELSE chord
        /\ IF step % 2 = 1
              THEN note' \in {n \in (note - 2)..(note + 2) \cap (-3..6) : ~Clash(Degree(69, Pentatonic, n), Roots[chord' + 1])}
              ELSE UNCHANGED note
```

Check again:

"Every performance keeps the rules, and none gets stuck: 480 states."

It is not that no grate turned up. The checker has been through every state that the music can be in, and none of them clashes. "None gets stuck"
is checked too: in every state some step is possible.

## 6. A way to the top of the tune

Add a moment that you would like the music to reach, the top of the tune on the last chord:

```tla
Goal == note = 6 /\ chord = 3
```

Press "Compose a way to Goal":

"Goal is 48 steps away, and no performance gets there sooner."

"Hear what it composed" plays that shortest performance.

## 7. Keep what you heard

Play for a while, then press Export. Pick MP4 for a film of the roll with its sound, MP3 or WAV for the sound, or MIDI for the notes.
The file is made in your browser. The studio offers as many seconds as you heard.

## What next

- [The songs](https://temporalbeatstudio.julin.ai/songs/) each teach one rule. Open one and break it.
- [The guide](guide.md) answers "how do I..." questions: chord progressions, voices that keep apart, the shortest way to a drop, export.
- [The reference](reference.md) lists every operator of the Beat module.

The studio is before 1.0, so the operators and the wording of answers may change.

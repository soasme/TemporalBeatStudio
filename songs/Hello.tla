------------------------------- MODULE Hello -------------------------------
(* Somewhere to start. The tune takes a walk, and a drum keeps time.       *)
EXTENDS Beat

VARIABLES step, note
vars == <<step, note>>

Tempo == 110
Song  == [title |-> "Hello", bpm |-> Tempo]

Init == step = 0 /\ note = 0

\* Every second step, the tune moves to a neighbour. Which one is up to chance.
Next == /\ step' = (step + 1) % 16
        /\ IF step % 2 = 1 THEN note' \in {note - 1, note + 1} \cap (-3..6)
                           ELSE UNCHANGED note

Spec == Init /\ [][Next]_vars

Play == <<
    Drum("kick",  "x...x...x...x...", step),
    Drum("snare", "....x.......x...", step),
    Drum("hat",   "xoxoxoxoxoxoxoxo", step),
    When(step % 2 = 0, Note("pluck", Degree(69, Pentatonic, note), 2)),
    When(step = 0, Chord("pad", {57, 60, 64}, 16)) >>

\* The checker sees to this one.
InRange == note \in -3..6

\* As high as it goes, on the first beat of a bar.
Goal == note = 6 /\ step = 0
=============================================================================

------------------------------- MODULE Improv -------------------------------
(* A pentatonic improviser over a drone. Every second step it chooses any  *)
(* pitch that is near the last one and on the scale, and the checker looks *)
(* at every solo there can be. Five notes per octave are so forgiving that *)
(* the solo cannot go wrong, and the rule says that it cannot.             *)
EXTENDS Beat

VARIABLES step, note
vars == <<step, note>>

Tempo == 104
Reach == 5         \* the furthest that the solo moves at once, in semitones: 2 to 7
Song  == [title |-> "Improv", bpm |-> Tempo, swing |-> 20]
Root  == 69        \* A, and the scale is A minor pentatonic
Low   == 57
High  == 84

Init == step = 0 /\ note = Root

-----------------------------------------------------------------------------
Near == {q \in Low..High : InKey(q, Root, Pentatonic) /\ Abs(q - note) <= Reach}

Next == /\ step' = (step + 1) % 32
        /\ IF step % 2 = 1 THEN note' \in Near ELSE UNCHANGED note

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    When(step % 2 = 0, Note("lead", note, 2)),
    When(step = 0, {NoteEx("pad", Root - 24, 32, 50), NoteEx("pad", Root - 17, 32, 50)}),
    Drum("kick", "x.....x.x.......", step),
    Drum("snare", "....x.......x...", step),
    Drum("shaker", "xoxoxoxoxoxoxoxo", step) >>

-----------------------------------------------------------------------------
\* Whatever the solo does, it is in the scale and in the range.
InTheScale == InKey(note, Root, Pentatonic) /\ note \in Low..High

Goal == note = 81 /\ step = 0
=============================================================================

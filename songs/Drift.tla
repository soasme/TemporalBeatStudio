------------------------------- MODULE Drift --------------------------------
(* A minimal phasing piece. Two players loop the same tune, but one loop   *)
(* is eight notes long and the other seven. The second gains one note on   *)
(* the first each time round, and the two make patterns that nobody wrote  *)
(* until, after fifty-six notes, they are together again. The tune is made *)
(* of the notes of one chord, so whatever the drift does, they never grate.*)
EXTENDS Beat

VARIABLES a, b     \* where each player is in the tune
vars == <<a, b>>

Tempo == 140
Song  == [title |-> "Drift", bpm |-> Tempo, beat |-> 2]

\* C, E, G and C, E again, an octave up, and back down.
Tune == <<60, 64, 67, 72, 76, 72, 67, 64>>

Init == a = 0 /\ b = 0

-----------------------------------------------------------------------------
Next == a' = (a + 1) % 8 /\ b' = (b + 1) % 7
Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
First  == Tune[a + 1]
Second == Tune[b + 1]

Play == <<
    Note("marimba", First, 2),
    NoteEx("marimba", Second + 12, 2, 70),
    When(a = 0, NoteEx("bass", 36, 8, 60)),
    When(a = 0 /\ b = 0, Hit("crackle")) >>

-----------------------------------------------------------------------------
\* Wherever the drift has got to, the two never grate.
NeverGrate == ~Clash(First, Second)

\* The second player is half a tune away from the first.
Goal == a = 4 /\ b = 0
=============================================================================

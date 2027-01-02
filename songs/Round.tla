------------------------------- MODULE Round --------------------------------
(* A round: one tune, and every voice sings all of it, a few notes behind  *)
(* the voice before. The tune has twelve notes and a voice enters after    *)
(* every four, so three voices sing together in the end, each on a         *)
(* different note of the tune. The tune is written so that no two of them  *)
(* ever grate. Change Gap to 3, and they do.                               *)
EXTENDS Beat

VARIABLE t         \* how many notes have been sung, until all three voices are in
vars == <<t>>

Tempo == 112
Song  == [title |-> "Round", bpm |-> Tempo, beat |-> 2]

Tune == <<64, 67, 69, 71, 67, 71, 72, 74, 71, 67, 69, 67>>
Size == Len(Tune)
Gap  == 4          \* notes between one entry and the next
Voices == 1..3

Init == t = 0

-----------------------------------------------------------------------------
\* Once the last voice is in, the round goes round for ever, a tune at a time.
Last == Gap * 2
Next == t' = IF t = Last + Size - 1 THEN Last ELSE t + 1

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
In(v)   == t >= Gap * (v - 1)                   \* has voice v entered?
Sung(v) == Tune[((t - Gap * (v - 1)) % Size) + 1]   \* the note that voice v sings

Play == <<
    When(In(1), Note("pluck", Sung(1), 3)),
    When(In(2), Note("marimba", Sung(2), 3)),
    When(In(3), NoteEx("bell", Sung(3) + 12, 3, 70)),
    When(t % 4 = 0, Note("bass", 40, 4)),
    Drum("shaker", "xo", t) >>

-----------------------------------------------------------------------------
\* No two voices that sing together grate.
Harmony == \A v, w \in Voices : (v < w /\ In(v) /\ In(w)) => ~Clash(Sung(v), Sung(w))

\* The third voice comes in.
Goal == t = Gap * 2
=============================================================================

------------------------------- MODULE Shuffle ------------------------------
(* A swing groove. Song says swing: every second sixteenth comes late, by  *)
(* a third of a step, and straight sixteenths turn into a shuffle. The     *)
(* drummer adds soft ghost notes on the snare wherever they like, except   *)
(* where a kick or the backbeat is, so the groove keeps its shape.         *)
EXTENDS Beat

VARIABLES step, ghost
vars == <<step, ghost>>

Tempo == 92
Swing == 33        \* how late the second of each two steps comes, in percent: 0 to 75
Song  == [title |-> "Shuffle", bpm |-> Tempo, swing |-> Swing]

Kick     == "x.....x..x......"
Backbeat == "....x.......x..."

Init == step = 0 /\ ghost = FALSE

-----------------------------------------------------------------------------
Free(s) == ~On(Kick, s) /\ ~On(Backbeat, s)

Next == /\ step' = (step + 1) % 16
        /\ ghost' \in IF Free(step') THEN BOOLEAN ELSE {FALSE}

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    Drum("kick", Kick, step),
    Drum("snare", Backbeat, step),
    Drum("hat", "xoxoxoxoxoxoxoxo", step),
    When(ghost, HitEx("snare", 30)),
    When(step % 8 = 0, {NoteEx("pad", 50, 8, 40), NoteEx("pad", 57, 8, 40), NoteEx("pad", 60, 8, 40)}),
    When(step % 4 = 0, NoteEx("bass", <<38, 38, 41, 43>>[(step \div 4) + 1], 3, 80)) >>

-----------------------------------------------------------------------------
\* A ghost never lands on a kick or the backbeat.
Clear == ghost => Free(step)

Goal == ghost /\ step = 3
=============================================================================

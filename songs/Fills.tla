------------------------------- MODULE Fills --------------------------------
(* A drum pattern that keeps one groove for three bars, and on the fourth  *)
(* bar ends with a fill. Which fill is left to the drummer. The rule is    *)
(* about where it may be: the fill belongs to the last bar of four, and to *)
(* no other.                                                               *)
EXTENDS Beat

VARIABLES bar,     \* 0 to 3
          step,    \* 0 to 15
          fill     \* the fill of this bar: "none" or the name of one
vars == <<bar, step, fill>>

Tempo == 108
Song  == [title |-> "Fills", bpm |-> Tempo]

Fills == {"roll", "tom", "crash"}

Init == bar = 0 /\ step = 0 /\ fill = "none"

-----------------------------------------------------------------------------
\* At the start of a bar the drummer decides how it ends.
Choices(b) == IF b = 3 THEN Fills ELSE {"none"}

Next == /\ step' = (step + 1) % 16
        /\ IF step = 15 THEN /\ bar' = (bar + 1) % 4
                             /\ fill' \in Choices((bar + 1) % 4)
           ELSE UNCHANGED <<bar, fill>>

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
\* The fill takes the last four steps of its bar.
Filling == fill # "none" /\ step >= 12

Groove == << Drum("kick", "x.....x.x.......", step),
             Drum("snare", "....x.......x...", step),
             Drum("hat", "xoxoxoxoxoxoxoxo", step) >>

Fill == CASE fill = "roll"  -> << Drum("snare", "............xxxx", step), Drum("kick", "x.....x.x.......", step) >>
          [] fill = "tom"   -> << Drum("tom", "............x.xx", step), Drum("kick", "x.....x.x.......", step) >>
          [] OTHER          -> << Drum("clap", "............x.x.", step), Drum("open", "..............x.", step) >>

Play == IF Filling THEN Fill ELSE Groove

-----------------------------------------------------------------------------
\* A fill is where it belongs.
FillsEndTheFourth == fill # "none" => bar = 3

\* The fill itself.
Goal == Filling /\ step = 15
=============================================================================

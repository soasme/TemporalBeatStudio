---- MODULE Broken ----
\* The pad breaks the rule, so only a checker that tries the performer finds it.
EXTENDS Beat
VARIABLES t, high
Init == t = 0 /\ high = FALSE
Next == \E held \in Hands({"up", "down"}) : t' = (t + 1) % 4 /\ high' = (t = 2 /\ "up" \in held /\ "down" \notin held)
Play == Note("bell", IF high THEN 84 ELSE 60, 1)
Low == ~high
Goal == high
====
INIT Init
NEXT Next
INVARIANT Low

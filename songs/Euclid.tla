------------------------------- MODULE Euclid -------------------------------
(* A Euclidean rhythm spreads k hits as evenly as it can over n steps.     *)
(* Many rhythms of the world are one: 3 in 8 is a tresillo, and 5 in 16   *)
(* a bossa nova. Euclid(k, n, step) of the library says where the hits     *)
(* fall. The song counts them, and the checker asks two things: the bar    *)
(* has exactly k hits, and no two are further apart than they have to be.  *)
EXTENDS Beat

VARIABLES step,    \* 0 to Size - 1
          count,   \* the hits since the start of the bar
          since    \* the steps since the last hit
vars == <<step, count, since>>

Tempo == 112
Hits  == 5         \* hits in the bar: 1 to 8
Size  == 16        \* steps in the bar
Song  == [title |-> "Euclid", bpm |-> Tempo]

Lands(s) == Euclid(Hits, Size, s)
Here     == Lands(step)

Init == step = 0 /\ count = 1 /\ since = 0

-----------------------------------------------------------------------------
Next == LET s == (step + 1) % Size IN
        /\ step' = s
        /\ count' = (IF s = 0 THEN 0 ELSE count) + (IF Lands(s) THEN 1 ELSE 0)
        /\ since' = IF Lands(s) THEN 0 ELSE since + 1

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    When(Here, Note("marimba", 57 + 3 * count, 2)),
    Drum("hat", "x.x.x.x.x.x.x.x.", step),
    Drum("kick", "x...x...x...x...", step),
    When(step = 0, {NoteEx("pad", 45, 16, 50), NoteEx("pad", 52, 16, 50)}) >>

-----------------------------------------------------------------------------
\* No gap is longer than the hits need: n steps over k hits leave gaps of n/k, rounded up.
Even == since < (Size + Hits - 1) \div Hits

\* At the end of the bar the hits are all there.
Whole == step = Size - 1 => count = Hits

Goal == step = Size - 1
=============================================================================

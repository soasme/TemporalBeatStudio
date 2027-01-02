------------------------------- MODULE Changes ------------------------------
(* A four-chord loop, the smallest song that has harmony. Each bar plays   *)
(* one chord, and after the fourth the loop comes round. The rule to check *)
(* is the one that an ear keeps: every note of every chord is in the key.  *)
EXTENDS Beat

VARIABLES bar,     \* which chord: 0 to 3
          step     \* where we are in the bar, in sixteenths
vars == <<bar, step>>

Tempo == 96
Song  == [title |-> "Changes", bpm |-> Tempo]
Key   == 60        \* C major

\* Each chord is its root, in semitones above the key, and a third on top of it.
\* C major, G major, A minor and F major: I, V, vi and IV.
Roots == <<0, 7, 9, 5>>
Third(root) == IF root = 9 THEN 3 ELSE 4       \* 3 semitones make a minor chord, 4 a major one

Init == bar = 0 /\ step = 0

-----------------------------------------------------------------------------
\* The clock comes round: sixteen steps make a bar, four bars make the loop.
Next == /\ step' = (step + 1) % 16
        /\ IF step = 15 THEN bar' = (bar + 1) % 4 ELSE UNCHANGED bar

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Root  == Key + Roots[bar + 1]
Notes == {Root, Root + Third(Roots[bar + 1]), Root + 7}     \* the chord
Bass  == Root - 24

Play == <<
    When(step = 0, {NoteEx("pad", p, 16, 70) : p \in Notes}),
    When(step \in {0, 6, 10}, Note("bass", Bass, 4)),
    When(step % 4 = 2, {NoteEx("keys", p + 12, 2, 45) : p \in Notes}),
    Drum("kick", "x.....x...x.....", step),
    Drum("snare", "....x.......x...", step),
    Drum("hat", "x.x.x.x.x.x.x.x.", step) >>

-----------------------------------------------------------------------------
\* What a listener would say: nothing in the loop is out of key.
InTheKey == \A p \in Notes \cup {Bass} : InKey(p, Key, Major)

\* A bar on which the loop has come round and is about to begin again.
Goal == bar = 3 /\ step = 15
=============================================================================

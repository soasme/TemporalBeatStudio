------------------------------- MODULE Drunk --------------------------------
(* A random walk. Each step the tune goes up, goes down or stays, and the  *)
(* rule is that it never plays one note three times in a row. The song     *)
(* remembers how many times the note has just been played, because what    *)
(* the checker can see is the state and nothing else.                      *)
EXTENDS Beat

VARIABLES step, note, run
vars == <<step, note, run>>

Tempo == 120
Reach == 1         \* how far one move may go, in degrees of the scale: 1 to 3
Song  == [title |-> "Drunk", bpm |-> Tempo, beat |-> 2]
Lowest  == -3
Highest == 7

Init == step = 0 /\ note = 2 /\ run = 1

-----------------------------------------------------------------------------
\* Where the walk may go: near, in range, and not to the same place if it has been there twice.
Moves == {n \in Lowest..Highest : Abs(n - note) <= Reach /\ (n # note \/ run < 2)}

Next == /\ step' = (step + 1) % 16
        /\ note' \in Moves
        /\ run' = IF note' = note THEN run + 1 ELSE 1

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    Note("pluck", Degree(64, Major, note), 2),
    When(step % 8 = 0, {NoteEx("pad", 52, 8, 40), NoteEx("pad", 59, 8, 40)}),
    Drum("kick", "x.......", step),
    Drum("hat", "..x.", step) >>

-----------------------------------------------------------------------------
\* No note is played more than twice in a row.
AtMostTwice == run <= 2

Goal == note = Highest
=============================================================================

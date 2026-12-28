---------------------------- MODULE Philosophers ----------------------------
(* Dijkstra's five philosophers, at a table of bells. Each has one note,   *)
(* and rings it while eating. The notes are B C D E F, so any two          *)
(* neighbours would clash, and B and F, where the circle closes, are a     *)
(* tritone. Neighbours share a fork, so they never eat together.           *)
(* The lock is the harmony.                                                *)
(*                                                                         *)
(* Now let them all be stubborn: turn Polite off, and check.               *)
EXTENDS Beat

VARIABLES forks,   \* who holds each fork, or none
          step
vars == <<forks, step>>

Tempo  == 104
Polite == TRUE     \* one of them reaches for the other fork first
Song   == [title |-> "Philosophers", bpm |-> Tempo, swing |-> 12]

Seats   == 0..4
Pitches == <<71, 72, 74, 76, 77>>
Pitch(p) == Pitches[p + 1]
None    == 9

Init == forks = [f \in Seats |-> None] /\ step = 0

-----------------------------------------------------------------------------
Left(p)   == p
Right(p)  == (p + 1) % 5
First(p)  == IF Polite /\ p = 0 THEN Right(p) ELSE Left(p)
Second(p) == IF Polite /\ p = 0 THEN Left(p) ELSE Right(p)
Holds(p, f) == forks[f] = p
Eats(p)   == Holds(p, Left(p)) /\ Holds(p, Right(p))

Reach(p) ==
    \/ /\ forks[First(p)] = None
       /\ forks' = [forks EXCEPT ![First(p)] = p]
    \/ /\ Holds(p, First(p)) /\ forks[Second(p)] = None
       /\ forks' = [forks EXCEPT ![Second(p)] = p]

Leave(p) == Eats(p) /\ forks' = [forks EXCEPT ![Left(p)] = None, ![Right(p)] = None]

\* On a quarter somebody moves. In between they ring.
Next == /\ step' = (step + 1) % 32
        /\ IF step % 4 = 3 THEN \E p \in Seats : Reach(p) \/ Leave(p)
           ELSE UNCHANGED forks

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Eating == {p \in Seats : Eats(p)}
Taken  == {f \in Seats : forks[f] # None}
Ground == <<45, 41, 48, 43>>[(step \div 8) + 1]

Play == <<
    { When(Euclid(3, 8, step + 3 * p), NoteEx("bell", Pitch(p), 6, 70)) : p \in Eating },
    { When(Euclid(5, 8, step + 2 * p), NoteEx("marimba", Pitch(p) - 12, 2, 75)) : p \in Eating },
    When(step % 8 = 0, NoteEx("bass", Ground, 7, 80)),
    When(step % 8 = 0, {NoteEx("pad", Ground + 12, 8, 50), NoteEx("pad", Ground + 19, 8, 45)}),
    When(step % 4 = 0, HitEx("rim", 12 * Cardinality(Taken))),
    Drum("shaker", "o.xo", step),
    When(Eating # {}, Drum("kick", "x.....o...x.....", step)) >>

-----------------------------------------------------------------------------
Sounding  == {Pitch(p) : p \in Eating}
Consonant == \A a, b \in Sounding : a # b => ~Clash(a, b)

\* As full as the table can be.
Goal == Cardinality(Eating) = 2
=============================================================================

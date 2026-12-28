------------------------------- MODULE Canon --------------------------------
(* A canon is a queue. The second voice plays what the first one put in,   *)
(* an octave lower and Delay notes later, so whoever writes the first      *)
(* voice has to agree now with what they said then. The rules are those of *)
(* old counterpoint, and every line that keeps them may be played.         *)
EXTENDS Beat

VARIABLES queue,   \* the last notes of the first voice, as degrees, oldest first
          step
vars == <<queue, step>>

Tempo  == 84
Delay  == 4        \* how far behind the second voice is, in notes: 2 to 5
Strict == FALSE    \* no licence, ever. Turn it on, and check
Bars   == 4
Song   == [title |-> "Canon", bpm |-> Tempo, beat |-> 2]
Tonic  == 62
Scale  == Dorian
Notes  == 0..9

\* The second voice begins with the tonic, held.
Init == queue = [i \in 1..(Delay + 1) |-> IF i = Delay + 1 THEN 4 ELSE 0] /\ step = 0

-----------------------------------------------------------------------------
Lead     == queue[Delay + 1]
Follow   == queue[1]
Apart(a, b)   == (a - b) % 7
Agrees(a, b)  == Apart(a, b) \in {0, 2, 4, 5}      \* a unison, a third, a fifth, a sixth
Perfect(a, b) == Apart(a, b) \in {0, 4}
Leap(a, b)    == Abs(a - b) > 1

Allowed(n) ==
    LET before == queue[Delay]  under == queue[2]  IN
    /\ n # Lead
    /\ Abs(n - Lead) <= 4
    \* On the beat they agree. Off it, a step may pass through.
    /\ Agrees(n, under) \/ (step % 2 = 0 /\ ~Leap(n, Lead))
    \* No two fifths or octaves in a row.
    /\ ~(Perfect(n, under) /\ Perfect(Lead, Follow) /\ Apart(n, under) = Apart(Lead, Follow))
    \* After a leap, turn back, by step.
    /\ Leap(Lead, before) => ~Leap(n, Lead) /\ (n - Lead) * (Lead - before) < 0

\* Where the rules leave no note at all, a composer takes a licence, and keeps only the first of them.
Choices == LET good == {n \in Notes : Allowed(n)}
           IN  IF good # {} \/ Strict THEN good ELSE {n \in Notes : Agrees(n, queue[2])}

Next == /\ step' = (step + 1) % (8 * Bars)
        /\ \E n \in Choices : queue' = Append(Tail(queue), n)

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Ground == <<38, 45, 43, 45>>[((step \div 8) % 4) + 1]

Play == <<
    Note("pluck", Degree(Tonic + 12, Scale, Lead), 2),
    NoteEx("keys", Degree(Tonic, Scale, Follow), 2, 90),
    When(step % 8 = 0, {NoteEx("pad", Ground + 12, 8, 55), NoteEx("bass", Ground, 7, 50)}) >>

-----------------------------------------------------------------------------
\* What a listener would say, not how it is done.
NoClashOnTheBeat == step % 2 = 0 => Agrees(Lead, Follow)

\* Home, both of them, on the last beat.
Goal == step = 8 * Bars - 2 /\ Lead % 7 = 0 /\ Follow % 7 = 0
=============================================================================

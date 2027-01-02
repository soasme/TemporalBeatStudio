------------------------------- MODULE Cross --------------------------------
(* A polyrhythm: three beats against four, over the same stretch of time.  *)
(* The marimba plays three evenly spaced notes, the bell four, and the     *)
(* two meet only when the stretch begins. The number of steps before the   *)
(* pattern repeats is Left times Right. That is the smallest one that      *)
(* holds both, as long as the two have no factor in common. Try 2 and 4.   *)
EXTENDS Beat

VARIABLE t         \* 0 to Left * Right - 1
vars == <<t>>

Tempo == 96
Left  == 3         \* notes of the marimba to the stretch: 2 to 5
Right == 4         \* notes of the bell to the stretch: 2 to 5
Song  == [title |-> "Cross", bpm |-> Tempo, beat |-> 3]
Span  == Left * Right

Init == t = 0
Next == t' = (t + 1) % Span
Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Low  == t % Right = 0      \* the Left notes are Right steps apart
High == t % Left = 0       \* the Right notes are Left steps apart

Play == <<
    When(Low, Note("marimba", 48 + 7 * ((t \div Right) % 2), Right)),
    When(High, Note("bell", 72 + 4 * ((t \div Left) % 2), Left)),
    When(t = 0, {NoteEx("pad", 48, Span, 40), NoteEx("pad", 55, Span, 40)}),
    Drum("kick", "x.....", t),
    When(Low /\ High, Hit("clap")) >>

-----------------------------------------------------------------------------
\* The two voices meet on the first step of the stretch, and nowhere else.
MeetOnce == (Low /\ High) => t = 0

Goal == t = Span - 1
=============================================================================

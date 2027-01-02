------------------------------- MODULE Answer -------------------------------
(* Call and response. A pluck calls with three notes in the first half of  *)
(* a bar, and a bell answers in the second half, one note for each note of *)
(* the call. The answer may go anywhere in the scale, except to a note     *)
(* that would grate against the call that it answers.                      *)
EXTENDS Beat

VARIABLES step,    \* where we are in the bar, in sixteenths
          call,    \* the three notes of the call, as degrees of the scale
          answer   \* the notes of the answer so far: none, one, two or three
vars == <<step, call, answer>>

Tempo == 100
Song  == [title |-> "Answer", bpm |-> Tempo, swing |-> 15]
Root  == 67
Scale == Pentatonic
Notes == 0..5
Pitch(d) == Degree(Root, Scale, d)

Init == step = 0 /\ call \in Notes \X Notes \X Notes /\ answer = <<>>

-----------------------------------------------------------------------------
\* A note may answer the call at the same place if the two do not clash.
Fits(n, i) == ~Clash(Pitch(n), Pitch(call[i]))

Next == /\ step' = (step + 1) % 16
        /\ IF step = 15 THEN /\ call' \in Notes \X Notes \X Notes
                             /\ answer' = <<>>
           ELSE /\ UNCHANGED call
                /\ IF step \in {7, 9, 11} THEN answer' \in {Append(answer, n) : n \in {m \in Notes : Fits(m, Len(answer) + 1)}}
                   ELSE UNCHANGED answer

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    When(step \in {0, 2, 4}, Note("pluck", Pitch(call[(step \div 2) + 1]), 2)),
    When(step \in {8, 10, 12}, NoteEx("bell", Pitch(answer[Len(answer)]) + 12, 4, 80)),
    When(step = 0, {NoteEx("pad", Root - 12, 16, 45), NoteEx("pad", Root - 5, 16, 45)}),
    Drum("kick", "x.......x.......", step),
    Drum("hat", "..x...x...x...x.", step) >>

-----------------------------------------------------------------------------
\* Every note of the answer agrees with the note that it answers.
Agree == \A i \in DOMAIN answer : ~Clash(Pitch(answer[i]), Pitch(call[i]))

\* A bar in which the answer has been given in full.
Goal == step = 12 /\ Len(answer) = 3
=============================================================================

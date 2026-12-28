------------------------------- MODULE Phase --------------------------------
(* Two marimbas play one pattern. Now and then the second slips a note     *)
(* ahead, and the two make a third tune that nobody wrote. A bell rings    *)
(* wherever they happen to agree.                                          *)
EXTENDS Beat

VARIABLES step, slip, round
vars == <<step, slip, round>>

Tempo   == 112
Rounds  == 3       \* at most this many times round before a slip: 1 to 6
Song    == [title |-> "Phase", bpm |-> Tempo, beat |-> 3]
Pattern == <<64, 67, 71, 62, 67, 74, 64, 71, 66, 62, 74, 69>>
Size    == Len(Pattern)

Init == step = 0 /\ slip = 0 /\ round = 1

-----------------------------------------------------------------------------
\* At the end of a round the second player stays or slips. Hold "stay", and they stay.
Turn(held) ==
    \/ /\ round < Rounds \/ "stay" \in held
       /\ round' = Min(round + 1, Rounds) /\ UNCHANGED slip
    \/ /\ round > 1 \/ Rounds = 1
       /\ "stay" \notin held
       /\ round' = 1 /\ slip' = (slip + 1) % Size

Next == \E held \in Hands({"stay"}) :
    /\ step' = (step + 1) % Size
    /\ IF step = Size - 1 THEN Turn(held) ELSE UNCHANGED <<slip, round>>

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
One    == Pattern[step + 1]
Two    == Pattern[((step + slip) % Size) + 1]
Agree  == slip # 0 /\ One = Two
Ground == <<40, 40, 43, 38, 45, 40, 36, 43, 38, 45, 43, 38>>[slip + 1]

Play == <<
    Note("marimba", One, 2),
    NoteEx("pluck", Two, 2, 65),
    When(Agree, NoteEx("bell", One + 12, 9, 60)),
    When(step = 0, {NoteEx("pad", Ground + 12, 12, 60), NoteEx("pad", Ground + 19, 12, 50), NoteEx("bass", Ground, 10, 75)}),
    When(slip > 2, Drum("shaker", "xoo", step)),
    When(slip > 4, Drum("kick", "x.....x.....", step)) >>

-----------------------------------------------------------------------------
SamePitches == One \in Range(Pattern) /\ Two \in Range(Pattern)
InStep      == slip = 0 => One = Two

\* All the way round, and one player again.
Goal == slip = Size - 1 /\ round = Rounds /\ step = Size - 1
=============================================================================

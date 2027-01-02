------------------------------- MODULE Mode ---------------------------------
(* A melody in a mode. Phrygian is the minor scale with a flat second, and *)
(* what makes it sound like itself is that note, a half step over the      *)
(* tonic. Each phrase of eight notes begins on the tonic, touches the flat *)
(* second in the fourth place, and comes home to the tonic. The notes in   *)
(* between are the player's to choose, so long as they are in the mode.    *)
EXTENDS Beat

VARIABLES step,    \* 0 to 15, with a note to every two steps
          note     \* the pitch of the note that is sounding
vars == <<step, note>>

Tempo == 90
Reach == 4         \* the furthest that the melody moves at once, in semitones: 3 to 5
Song  == [title |-> "Mode", bpm |-> Tempo, swing |-> 10]
Tonic == 64        \* E, so the mode is E Phrygian
Flat2 == Tonic + 1
Low   == 55
High  == 74

Init == step = 0 /\ note = Tonic

-----------------------------------------------------------------------------
Place(s) == (s \div 2) % 8            \* which note of the phrase: 0 to 7

\* The next note, for the place that it has. The fourth is the flat second, the
\* eighth is the tonic, and it has to be near enough to get to either of those.
Moves(p) ==
    CASE p = 0 -> {Tonic}
      [] p = 3 -> {Flat2}
      [] p = 7 -> {Tonic}
      [] OTHER -> LET target == IF p < 3 THEN Flat2 ELSE Tonic
                      left   == IF p < 3 THEN 3 - p ELSE 7 - p
                  IN {q \in Low..High : /\ InKey(q, Tonic, Phrygian)
                                        /\ q # note /\ Abs(q - note) <= Reach
                                        /\ Abs(q - target) <= (Reach - 1) * left}

Next == /\ step' = (step + 1) % 16
        /\ IF step % 2 = 1 THEN note' \in Moves(Place(step + 1)) ELSE UNCHANGED note

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    When(step % 2 = 0, Note("lead", note, 2)),
    When(step = 0, {NoteEx("pad", Tonic - 24, 16, 55), NoteEx("pad", Tonic - 17, 16, 55)}),
    Drum("kick", "x.......x.....x.", step),
    Drum("rim", "....x.......x...", step),
    Drum("shaker", "..x...x...x...x.", step) >>

-----------------------------------------------------------------------------
\* Every note is in the mode, the fourth is the flat second, and the phrase ends at home.
InTheMode == InKey(note, Tonic, Phrygian)
Coloured  == step = 6 => note = Flat2
AtHome    == step = 14 => note = Tonic

Goal == step = 6 /\ note = Flat2
=============================================================================

------------------------------- MODULE Walker -------------------------------
(* A walking bass plays one note to the beat. It lands on the root of the  *)
(* chord on the first beat of a bar, and on the last beat it steps to      *)
(* within a tone of the next root. In between it may go anywhere, so long  *)
(* as that is in the key. The checker tries every such walk.               *)
EXTENDS Beat

VARIABLES step,    \* 0 to 63: four bars of sixteen sixteenths
          bass     \* the pitch of the note that is sounding
vars == <<step, bass>>

Tempo == 118
Song  == [title |-> "Walker", bpm |-> Tempo, swing |-> 28]
Key   == 60        \* C major
Low   == 33
High  == 52
Reach == 4         \* the furthest that the bass moves in one beat, in semitones: 4 to 7

\* The roots of four bars: D, G, C, A.
Roots == <<38, 43, 36, 45>>
Bar(s)  == s \div 16
Beat(s) == (s % 16) \div 4
Root(s) == Roots[Bar(s) + 1]

Init == step = 0 /\ bass = Root(0)

-----------------------------------------------------------------------------
\* The notes that may sound on the next beat.
Moves ==
    LET s == (step + 1) % 64  IN
    IF Beat(s) = 0 THEN {Root(s)}
    ELSE {q \in Low..High : /\ InKey(q, Key, Major)
                            /\ q # bass /\ Abs(q - bass) <= Reach
                            \* Stay close enough to get to the next root in time.
                            /\ Abs(q - Roots[((Bar(s) + 1) % 4) + 1]) <= (Reach - 1) * (3 - Beat(s)) + 2}

Next == /\ step' = (step + 1) % 64
        /\ IF step % 4 = 3 THEN bass' \in Moves ELSE UNCHANGED bass

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    When(step % 4 = 0, Note("bass", bass, 4)),
    When(step % 16 = 0, {NoteEx("pad", bass + 24, 16, 40), NoteEx("pad", bass + 31, 16, 30)}),
    Drum("kick", "x.......x.......", step),
    Drum("snare", "....x.......x...", step),
    Drum("hat", "x.ox.ox.ox.ox.ox", step) >>

-----------------------------------------------------------------------------
\* The bass never leaves the key, and never runs out of notes to go to.
InTheKey == InKey(bass, Key, Major)
Leads    == step % 16 = 15 => Abs(bass - Root((step + 1) % 64)) <= 2

\* The last note before the loop begins again.
Goal == step = 63
=============================================================================

-------------------------------- MODULE Rain --------------------------------
(* A slow beat for wet windows. The chords are a walk on a graph, and the  *)
(* tune walks on a scale. On a strong beat it has to stand on a note of    *)
(* the chord. Between, it may go where it likes, a step at a time.         *)
EXTENDS Beat

VARIABLES chord, tune, step
vars == <<chord, tune, step>>

Tempo == 76
Reach == 2         \* the furthest that the tune moves at once: 1 to 4
Song  == [title |-> "Rain", bpm |-> Tempo, swing |-> 22]

\* Degrees of F major, each with its root below and four notes above.
Voicing == [ii  |-> <<43, 58, 62, 65, 69>>, V |-> <<36, 58, 62, 64, 69>>, I  |-> <<41, 57, 60, 64, 67>>,
            vi  |-> <<38, 57, 60, 65, 67>>, IV |-> <<46, 57, 60, 62, 65>>, iii |-> <<45, 55, 60, 64, 67>>]
Follows == [ii  |-> {"V", "iii"}, V |-> {"I", "vi"}, I |-> {"vi", "IV", "ii"},
            vi  |-> {"ii", "IV"}, IV |-> {"V", "iii", "ii"}, iii |-> {"vi", "IV"}]
Pitch(d) == Degree(77, Major, d)
Tones(c) == {d \in -4..4 : \E i \in 2..5 : (Pitch(d) - Voicing[c][i]) % 12 = 0}
Quiet    == 99

Init == chord = "I" /\ tune \in Tones("I") /\ step = 0

-----------------------------------------------------------------------------
Near(d) == {n \in -4..4 : Abs(n - d) <= Reach /\ n # d}

Next == \E held \in Hands({"hush"}) :
    /\ step' = (step + 1) % 16
    /\ IF step = 15 THEN chord' \in Follows[chord] ELSE UNCHANGED chord
    /\ IF step' % 8 = 0 THEN tune' \in Tones(chord')
       ELSE IF "hush" \notin held /\ step' \in {3, 6, 11, 14} /\ Near(tune) # {} THEN tune' \in Near(tune)
       ELSE UNCHANGED tune

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
V == Voicing[chord]

Play == <<
    When(step = 0, {NoteEx("keys", V[i], 7, 70) : i \in 2..5}),
    When(step = 10, {NoteEx("keys", V[i], 4, 50) : i \in 3..5}),
    When(step = 0, Note("bass", V[1], 6)),
    When(step = 7, NoteEx("bass", V[1] + 12, 1, 60)),
    When(step = 10, NoteEx("bass", V[1], 4, 85)),
    When(step \in {0, 3, 6, 8, 11, 14}, NoteEx("bell", Pitch(tune), 3, IF step % 8 = 0 THEN 60 ELSE 42)),
    Drum("kick",  "x......o.xx.....", step),
    Drum("snare", "....x.......x...", step),
    Drum("hat",   "x.o.x.oox.o.x.o.", step),
    When(step % 4 = 2, HitEx("crackle", 60)) >>

-----------------------------------------------------------------------------
OnTheChord == step % 8 = 0 => tune \in Tones(chord)
KeepsKey   == InKey(Pitch(tune), 77, Major)

\* The lowest note there is, at the end of a bar, on the way home.
Goal == chord = "V" /\ step = 15 /\ tune = -4
=============================================================================

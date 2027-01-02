------------------------------- MODULE Arp ----------------------------------
(* An arpeggiator plays the notes of a chord one at a time, up and then    *)
(* down. When the chord changes, the arpeggio has to change with it, on    *)
(* the same note of the new chord: a note that is held over would sound    *)
(* wrong against it. The checker looks for that.                           *)
EXTENDS Beat

VARIABLES step,    \* 0 to 15
          bar,     \* which chord of the loop: 0 to 3
          note,    \* the pitch that the arpeggio is on
          rising   \* whether it is going up
vars == <<step, bar, note, rising>>

Tempo == 110
Song  == [title |-> "Arp", bpm |-> Tempo, swing |-> 12]

\* A minor, G, F, G. A chord is its root, its third, its fifth and the root again above.
Chords == << <<57, 60, 64, 69>>, <<55, 59, 62, 67>>, <<53, 57, 60, 65>>, <<55, 59, 62, 67>> >>
Tones(b) == Chords[b + 1]

Init == step = 0 /\ bar = 0 /\ note = 57 /\ rising = TRUE

-----------------------------------------------------------------------------
Place == CHOOSE i \in 1..4 : Tones(bar)[i] = note      \* which of the four the arpeggio is on

Next == LET b == IF step = 15 THEN (bar + 1) % 4 ELSE bar
            i == IF rising THEN Min(Place + 1, 4) ELSE Max(Place - 1, 1)
        IN /\ step' = (step + 1) % 16
           /\ bar' = b
           /\ IF step % 2 = 1 THEN /\ note' = Tones(b)[i]
                                   /\ rising' = IF rising THEN i < 4 ELSE i = 1
              ELSE UNCHANGED <<note, rising>>

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Play == <<
    When(step % 2 = 0, Note("pluck", note + 12, 2)),
    When(step = 0, {NoteEx("pad", p, 16, 45) : p \in {Tones(bar)[1], Tones(bar)[2], Tones(bar)[3]}}),
    When(step % 8 = 0, Note("bass", Tones(bar)[1] - 24, 6)),
    Drum("kick", "x.......x.......", step),
    Drum("hat", "..x...x...x...x.", step) >>

-----------------------------------------------------------------------------
\* The arpeggio is always on a note of the chord that is sounding.
OnTheChord == note \in Range(Tones(bar))

Goal == bar = 3 /\ step = 15
=============================================================================

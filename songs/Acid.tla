-------------------------------- MODULE Acid --------------------------------
(* A shift register for a bass player. Eight bits go round. Three of them  *)
(* choose the note, one an accent. Each time round, chance may turn one    *)
(* bit over, so the line is always new and always nearly the same.         *)
EXTENDS Beat

VARIABLES bits,    \* the register, a sequence of 0 and 1
          step,
          cut,     \* how far the filter is open, 1 to 8
          bare     \* whether the drums are out
vars == <<bits, step, cut, bare>>

Tempo  == 128
Root   == 45       \* the note of the first beat, 36 to 56: 45 is an A
Song   == [title |-> "Acid", bpm |-> Tempo]
Scale  == Phrygian

Init == bits \in [1..8 -> {0, 1}] /\ (\E i \in 1..8 : bits[i] = 1) /\ step = 0 /\ cut = 1
        /\ bare = FALSE

-----------------------------------------------------------------------------
Turned(b) == Append(Tail(b), Head(b))
Flipped(b, i) == [b EXCEPT ![i] = 1 - b[i]]
Alive(b)  == \E i \in 1..8 : b[i] = 1

\* On every beat the pads are looked at: "open" opens the filter while it is held, and "break" takes the drums out.
Next == \E held \in Hands({"open", "break"}) :
    /\ step' = (step + 1) % 32
    /\ IF step % 16 = 15
       THEN \/ bits' = Turned(bits)
            \/ \E i \in 1..8 : bits' = Flipped(Turned(bits), i) /\ Alive(bits')
       ELSE bits' = Turned(bits)
    /\ cut' = IF step % 4 # 3 THEN cut
              ELSE IF "open" \in held THEN Min(cut + 1, 8)
              ELSE IF cut > 1 THEN cut - 1 ELSE 1
    /\ bare' = IF step % 4 # 3 THEN bare ELSE "break" \in held

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Which  == 4 * bits[1] + 2 * bits[3] + bits[6]
Tune   == <<0, 0, 7, 1, 3, 7, 4, 6>>
Pitch  == IF step % 16 = 0 THEN Root ELSE Degree(Root, Scale, Tune[Which + 1])
Sounds == step % 16 = 0 \/ bits[1] = 1 \/ bits[2] = 0
Accent == bits[4] = 1

Play == <<
    Bright("acid", 12 + 11 * cut),
    When(Sounds, NoteEx("acid", Pitch, IF bits[5] = 1 THEN 2 ELSE 1, IF Accent THEN 100 ELSE 65)),
    When(~bare, Drum("kick", "x...x...x...x...", step)),
    When(~bare /\ cut > 2, Drum("clap", "....x.......x..o", step)),
    Drum("hat", "o.x.o.x.o.x.o.xo", step),
    When(~bare /\ cut > 5, Drum("open", "..x...x...x...x.", step)),
    When(step = 0, {NoteEx("pad", Root + 12, 32, 45), NoteEx("pad", Root + 19, 32, 40)}) >>

-----------------------------------------------------------------------------
KeepsKey  == InKey(Pitch, Root, Scale)
HomeOnOne == step % 16 = 0 => Pitch = Root
NeverDies == Alive(bits)

\* Every bit on, and the filter wide open.
Goal == cut = 8 /\ \A i \in 1..8 : bits[i] = 1
=============================================================================

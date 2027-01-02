------------------------------- MODULE Riser --------------------------------
(* A build-up and a drop. Each bar of the build adds to the snare roll and *)
(* lifts the lead a tone. When the build is full, one more bar and the     *)
(* drop lands, with the kick and the bass. Hold "tease" and the build      *)
(* waits. The checker asks two things: the drop never lands before the     *)
(* build is full, and it can land: Goal is the shortest way to it.         *)
EXTENDS Beat

VARIABLES step,    \* 0 to 15
          energy,  \* how full the build is: 0 to Top
          drop     \* whether the drop is sounding
vars == <<step, energy, drop>>

Tempo == 128
Top   == 6         \* bars of build before the drop: 3 to 8
Song  == [title |-> "Riser", bpm |-> Tempo]

Init == step = 0 /\ energy = 0 /\ drop = FALSE

-----------------------------------------------------------------------------
Rise(held) == energy' = IF "tease" \in held THEN energy ELSE energy + 1

Bar(held) ==
    IF drop THEN drop' = FALSE /\ energy' = 0           \* after the drop, begin again
    ELSE IF energy = Top THEN drop' = TRUE /\ UNCHANGED energy
    ELSE Rise(held) /\ UNCHANGED drop

Next == \E held \in Hands({"tease"}) :
    /\ step' = (step + 1) % 16
    /\ IF step = 15 THEN Bar(held) ELSE UNCHANGED <<energy, drop>>

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
\* What the snare plays as the build fills: more of it each bar.
Rolls == << "................", "............x...", "........x...x...", "....x...x...x...",
            "..x...x...x...x.", "x.x.x.x.x.x.x.x.", "xxxxxxxxxxxxxxxx", "xxxxxxxxxxxxxxxx", "xxxxxxxxxxxxxxxx" >>

Build == << Drum("snare", Rolls[energy + 1], step),
            When(step = 0, {NoteEx("pad", 57 + 2 * energy, 16, 50), NoteEx("pad", 64 + 2 * energy, 16, 50)}),
            When(step % 4 = 0 /\ energy > 0, NoteEx("lead", 69 + 2 * energy + step \div 4, 4, 40 + 8 * energy)),
            Drum("hat", "..x...x...x...x.", step) >>

Drop == << Drum("kick", "x...x...x...x...", step),
           Drum("clap", "....x.......x...", step),
           Drum("hat", "xoxoxoxoxoxoxoxo", step),
           When(On("x..x..x...x.x...", step), Note("bass", 33, 2)),
           When(step = 0, {NoteEx("pad", 57, 16, 70), NoteEx("pad", 60, 16, 70), NoteEx("pad", 64, 16, 70)}),
           When(step \in {0, 6, 10}, NoteEx("lead", 81, 4, 75)) >>

Play == IF drop THEN Drop ELSE Build

-----------------------------------------------------------------------------
\* The drop is earned: it never lands before the build is full.
Earned == drop => energy = Top

\* The first bar of the drop. It is reached in Top + 1 bars, and no sooner.
Goal == drop /\ step = 0
=============================================================================

------------------------------- MODULE Drop --------------------------------
(* A house track whose drop is a two-phase commit. Four players each say   *)
(* that they are ready, in any order. When all of them have, the band      *)
(* commits, and they drop together. Nobody drops alone.                    *)
EXTENDS Beat

VARIABLES step,    \* where we are in the bar, in sixteenths
          bar,     \* where we are in the section
          phase,   \* "build" or "drop"
          ready    \* the players who have said yes
vars == <<step, bar, phase, ready>>

Tempo == 122
Long  == 8         \* bars in the drop, 1 to 16
Song  == [title |-> "Drop", bpm |-> Tempo]

Players == {"drums", "bass", "chords", "lead"}

Init == /\ step = 0 /\ bar = 0 /\ phase = "build"
        /\ \E p \in Players : ready = {p}

-----------------------------------------------------------------------------
\* Hold "wait" and nobody votes. Hold "break" and the drop ends at the bar.
Vote(held) ==
    IF "wait" \in held THEN UNCHANGED ready
    ELSE \E p \in Players \ ready : ready' = ready \cup {p}

NextBar(held) ==
    \/ /\ phase = "build" /\ ready # Players
       /\ Vote(held) /\ bar' = (bar + 1) % 4 /\ UNCHANGED phase
    \/ /\ phase = "build" /\ ready = Players            \* commit
       /\ phase' = "drop" /\ bar' = 0 /\ UNCHANGED ready
    \/ /\ phase = "drop"
       /\ IF bar + 1 = Long \/ "break" \in held
          THEN phase' = "build" /\ bar' = 0 /\ \E p \in Players : ready' = {p}
          ELSE bar' = bar + 1 /\ UNCHANGED <<phase, ready>>

Next == \E held \in Hands({"wait", "break"}) :
    /\ step' = (step + 1) % 16
    /\ IF step = 15 THEN NextBar(held) ELSE UNCHANGED <<bar, phase, ready>>

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Chords == << <<53, 57, 60, 64>>, <<55, 59, 62, 64>>, <<57, 60, 64, 67>>, <<52, 55, 59, 62>> >>
Now    == Chords[(bar % 4) + 1]
Root   == <<41, 43, 45, 40>>[(bar % 4) + 1]
Hook   == << <<76, 0, 0, 74, 0, 0, 72, 0, 74, 0, 0, 69, 0, 0, 72, 0>>,
             <<74, 0, 0, 72, 0, 0, 71, 0, 67, 0, 0, 69, 0, 71, 0, 0>> >>
Last   == phase = "build" /\ ready = Players    \* the bar before the drop

Drums == IF phase = "drop"
         THEN << Drum("kick", "x...x...x...x...", step),
                 Drum("clap", "....x.......x...", step),
                 Drum("open", "..x...x...x...x.", step),
                 Drum("hat",  "xoxoxoxoxoxoxoxo", step),
                 When(bar % 4 = 3, Drum("tom", "..........x..x.x", step)) >>
         ELSE << When("drums" \in ready /\ ~Last, <<Drum("kick", "x...x...x...x...", step), Drum("hat", "..x...x...x...x.", step)>>),
                 When(Last /\ step < 12, HitEx("snare", 25 + 5 * step)),
                 When(Last /\ step = 12, Hit("clap")) >>

Bass == IF phase = "drop"
        THEN << Bright("bass", 60),
                When(On("..x..xx...x..xx.", step), Note("bass", Root + (IF step \in {6, 14} THEN 12 ELSE 0), 1)) >>
        ELSE << Bright("bass", 15 + 5 * bar),
                When("bass" \in ready /\ ~Last /\ step = 0, Note("bass", Root, 14)) >>

Keys == IF phase = "drop"
        THEN When(On("x..x..x...x..x..", step), {NoteEx("keys", p, 2, 75) : p \in Range(Now)})
        ELSE << When(step = 0 /\ ~Last, {NoteEx("pad", p, 16, 80) : p \in Range(Now)}),
                When("chords" \in ready /\ ~Last /\ On("...x..x...x.....", step), {NoteEx("keys", p, 1, 50) : p \in Range(Now)}) >>

Lead == LET n == Hook[(bar % 2) + 1][step + 1]
        IN  IF phase = "drop" THEN When(n # 0 /\ bar >= 2, NoteEx("lead", n, 2, 80))
            ELSE When("lead" \in ready /\ step % 2 = 0 /\ step < 12,
                      NoteEx("pluck", Now[((step \div 2) % 4) + 1] + 12, 2, 70))

Play == <<Drums, Bass, Keys, Lead>>

-----------------------------------------------------------------------------
\* The drop is everybody's, or it is nobody's.
Together == phase = "drop" => ready = Players
InTime   == step \in 0..15 /\ bar \in 0..15

Goal     == phase = "drop" /\ bar = 1 /\ step = 0
=============================================================================

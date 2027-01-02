------------------------------- MODULE Quest --------------------------------
(* Music for a game. While you explore, a four-bar loop is quiet. When an  *)
(* enemy comes, the same loop gets drums, a driving bass and a riff, and   *)
(* when the enemy is gone it goes quiet again. Hold "enemy" to fight. The  *)
(* music changes at the bar line and never in the middle of a bar, and     *)
(* the riff stays in the key, so the fight and the walk fit each other.    *)
EXTENDS Beat

VARIABLES step,    \* 0 to 15
          bar,     \* 0 to 3
          mode,    \* "explore" or "battle"
          before   \* the mode of the step before
vars == <<step, bar, mode, before>>

Tempo == 128
Song  == [title |-> "Quest", bpm |-> Tempo]
Tonic == 62        \* D, and the mode is Dorian

\* D minor, F, C and G, each as three notes.
Chords == << <<50, 57, 65>>, <<53, 60, 65>>, <<48, 55, 64>>, <<43, 55, 62>> >>
Now    == Chords[bar + 1]

\* The riff, a note to a step, and 0 for none. It is the same for each bar.
Riff   == <<74, 0, 72, 0, 69, 0, 72, 74, 0, 0, 77, 0, 76, 74, 72, 0>>

Init == step = 0 /\ bar = 0 /\ mode = "explore" /\ before = "explore"

-----------------------------------------------------------------------------
Next == \E held \in Hands({"enemy"}) :
    /\ step' = (step + 1) % 16
    /\ before' = mode
    /\ IF step = 15 THEN /\ bar' = (bar + 1) % 4
                         /\ mode' = IF "enemy" \in held THEN "battle" ELSE "explore"
       ELSE UNCHANGED <<bar, mode>>

Spec == Init /\ [][Next]_vars

-----------------------------------------------------------------------------
Explore == << When(step = 0, {NoteEx("pad", p + 12, 16, 50) : p \in Range(Now)}),
              When(step % 4 = 0, NoteEx("pluck", Now[((step \div 4) % 3) + 1] + 24, 3, 45)),
              Drum("shaker", "x...o...", step) >>

Battle  == << When(step = 0, {NoteEx("pad", p + 12, 16, 60) : p \in Range(Now)}),
              When(step % 2 = 0, NoteEx("bass", Now[1], 2, 85)),
              When(Riff[step + 1] # 0, NoteEx("lead", Riff[step + 1], 2, 80)),
              Drum("kick", "x...x...x...x...", step),
              Drum("snare", "....x.......x..x", step),
              Drum("hat", "xoxoxoxoxoxoxoxo", step) >>

Play == IF mode = "battle" THEN Battle ELSE Explore

-----------------------------------------------------------------------------
\* Every note that sounds is in the key, in the chord and in the riff.
Sounding == Range(Now) \cup (IF mode = "battle" THEN {Riff[step + 1]} \ {0} ELSE {})
InTheKey == \A p \in Sounding : InKey(p, Tonic, Dorian)

\* The music changes at the bar line.
OnTheBarLine == mode # before => step = 0

Goal == mode = "battle" /\ step = 8
=============================================================================

---- MODULE Frames ----
\* Every command, and every way to put sounds together.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = (t + 1) % 6
Song == [title |-> "Frames", bpm |-> 90, beat |-> 3, swing |-> 20]
Play == CASE t = 0 -> Rest
          [] t = 1 -> Note("bass", 40, 2)
          [] t = 2 -> <<Volume("keys", 50), Bright("keys", 80), Volume("kick", 30), {Chord("keys", {60, 64}, 1), ChordEx("pad", {48}, 3, 40)}, Hit("kick")>>
          [] t = 3 -> [p \in {60, 72} |-> NoteEx("bell", p, 1, p)]
          [] t = 4 -> <<<<>>, <<<<HitEx("snare", 45)>>, {}>>, When(FALSE, Hit("clap")), When(TRUE, Hit("rim"))>>
          [] t = 5 -> <<Drum("hat", "xo.", 0), Drum("hat", "xo.", 4), Drum("hat", "xo.", 8)>>
====
INIT Init
NEXT Next

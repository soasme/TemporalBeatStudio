---- MODULE HeldFirst ----
\* The pads are asked for before the first step.
EXTENDS Beat
VARIABLE pitch
Init == \E held \in Hands({"low"}) : pitch = (IF held = {} THEN 60 ELSE 48)
Next == UNCHANGED pitch
Play == Note("keys", pitch, 1)
====
INIT Init
NEXT Next

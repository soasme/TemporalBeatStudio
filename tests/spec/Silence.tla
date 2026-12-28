---- MODULE Silence ----
\* It counts down, and stops.
EXTENDS Beat
VARIABLE left
Init == left = 3
Next == left > 0 /\ left' = left - 1
Play == Note("pluck", 60 + left, 1)
Goal == left = 9
====
INIT Init
NEXT Next

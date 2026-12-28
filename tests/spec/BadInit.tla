---- MODULE BadInit ----
\* No way to begin.
EXTENDS Beat
VARIABLE t
Init == t = 0 /\ t = 1
Next == t' = t
Play == Rest
====
INIT Init
NEXT Next

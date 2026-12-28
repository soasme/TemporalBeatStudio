---- MODULE BadTempo ----
\* Too fast.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = t
Play == Rest
Song == [bpm |-> 900]
====
INIT Init
NEXT Next

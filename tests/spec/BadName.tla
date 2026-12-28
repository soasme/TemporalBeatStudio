---- MODULE BadName ----
\* A name that is nowhere.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = foo
Play == Rest
====
INIT Init
NEXT Next

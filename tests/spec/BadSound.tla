---- MODULE BadSound ----
\* Not a sound at all.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = t
Play == <<Rest, 7>>
====
INIT Init
NEXT Next

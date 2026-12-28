---- MODULE BadDrum ----
\* A drum there is not.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = t
Play == Hit("gong")
====
INIT Init
NEXT Next

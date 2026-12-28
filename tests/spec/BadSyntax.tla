---- MODULE BadSyntax ----
\* A bracket too few.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = (t + 1
Play == Rest
====
INIT Init
NEXT Next

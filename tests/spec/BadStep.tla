---- MODULE BadStep ----
\* It goes wrong in the middle of the song.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = t + 1
Play == IF t < 3 THEN Hit("rim") ELSE Note("bell", <<60>>[t], 1)
====
INIT Init
NEXT Next

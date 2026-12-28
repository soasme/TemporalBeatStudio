---- MODULE BadPlay ----
\* Play is missing, but for a comment.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == t' = t
(*
Play == Rest
*)
====
INIT Init
NEXT Next

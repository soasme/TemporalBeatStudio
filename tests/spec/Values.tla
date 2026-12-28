---- MODULE Values ----
\* A state with every kind of value goes on from where it is.
EXTENDS Beat
VARIABLES n, s, f, r, set, empty
Init == n = -1 /\ s = "a \"b\"" /\ f = [x \in {3, 5} |-> <<x, TRUE>>] /\ r = [voice |-> "bell", at |-> <<>>] /\ set = {{1}, {}} /\ empty = <<>>
Next == n' = (n + 2) % 3 /\ UNCHANGED <<s, f, r, set, empty>>
Play == Note(r.voice, 60 + n + Cardinality(set) + f[5][1] + Len(empty), 1)
====
INIT Init
NEXT Next

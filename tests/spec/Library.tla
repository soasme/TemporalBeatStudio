---- MODULE Library ----
\* What Beat.tla defines, against what it says it is.
EXTENDS Beat
VARIABLE t
Init == t = 0
Next == UNCHANGED t
Play == Rest
Steps == 0..12
Scales == {Major, Minor, Dorian, Phrygian, Lydian, Mixolydian, Harmonic, Pentatonic}
Hits(k, n) == {s \in 0..(n - 1) : Euclid(k, n, s)}
Gap(H, n, s) == CHOOSE g \in 1..n : ((s + g) % n) \in H /\ \A h \in 1..(g - 1) : ((s + h) % n) \notin H
ASSUME \A n \in 1..12 : \A k \in 0..n : Cardinality(Hits(k, n)) = k
ASSUME \A n \in 2..12 : \A k \in 1..n : \A a, b \in Hits(k, n) : Abs(Gap(Hits(k, n), n, a) - Gap(Hits(k, n), n, b)) <= 1
ASSUME Hits(3, 8) = {0, 3, 6} /\ Euclid(3, 8, 11)
ASSUME \A s \in Scales : /\ Degree(60, s, 0) = 60 /\ Degree(60, s, Len(s)) = 72 /\ Degree(60, s, -Len(s)) = 48
                         /\ \A d \in -9..9 : Degree(60, s, d) < Degree(60, s, d + 1) /\ InKey(Degree(60, s, d), 60, s)
ASSUME ~InKey(61, 60, Major) /\ InKey(59, 60, Major) /\ ~InKey(59, 60, Mixolydian)
ASSUME \A p, q \in 40..64 : /\ Interval(p, q) = Interval(q, p) /\ Interval(p, q) \in 0..6
                            /\ Interval(p + 12, q) = Interval(p, q) /\ Clash(p, q) = (Interval(p, q) \in {1, 2, 6})
ASSUME Interval(60, 67) = 5 /\ Interval(60, 64) = 4 /\ Clash(64, 65) /\ ~Clash(60, 64) /\ Clash(59, 65)
ASSUME [s \in 0..5 |-> At("xo.", s)] = [s \in 0..5 |-> <<"x", "o", ".">>[(s % 3) + 1]]
ASSUME On("xo.", 0) /\ On("xo.", 1) /\ ~On("xo.", 2) /\ On("xo.", 3)
ASSUME Min(2, 5) = 2 /\ Max(2, 5) = 5 /\ Clamp(9, 0, 4) = 4 /\ Clamp(-1, 0, 4) = 0 /\ Clamp(3, 0, 4) = 3 /\ Abs(-3) = 3 /\ Range(<<1, 2, 1>>) = {1, 2}
====
INIT Init
NEXT Next

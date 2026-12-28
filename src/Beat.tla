-------------------------------- MODULE Beat --------------------------------
(***************************************************************************)
(* The standard library of Temporal Beat Studio. EXTENDS Beat is all that  *)
(* a song needs.                                                           *)
(*                                                                         *)
(* A song is a spec. A state is a moment, a step of Next is a step of the  *)
(* sequencer, and Play says what begins to sound in a state. The runtime   *)
(* replaces only Hands. The rest is ordinary TLA+, which TLC reads too.    *)
(***************************************************************************)
EXTENDS Integers, Sequences, FiniteSets, TLC

-----------------------------------------------------------------------------
(* The performer. A studio asks "is this pad down?"; a spec asks which
   performer it has:

       Next == \E held \in Hands({"break", "fill"}) : Step(held)

   To a model checker that means any performer whatever, and it tries every
   way to hold the pads on every step. When you play, the studio makes the
   set a singleton: the pads that you are holding down.                    *)
Hands(pads) == SUBSET pads

-----------------------------------------------------------------------------
(* Sound. Define Play as a frame of sound, which is one of
     - a command, as below
     - a sequence of frames, or a set of them: all begin together
     - Rest

   pitch   a MIDI note number: 60 is middle C, and 12 is an octave
   steps   how long it is held
   volume  in percent                                                      *)
LOCAL Voices == {"bass", "acid", "keys", "pad", "pluck", "bell", "marimba", "lead"}
LOCAL Drums  == {"kick", "snare", "clap", "hat", "open", "rim", "tom", "shaker", "crackle"}

\* x, if there is such a name. A slip of the pen is found wherever the checker looks.
LOCAL Known(name, names, x) == IF Assert(name \in names, <<"There is no", name, "among", names>>) THEN x ELSE <<>>

Rest                               == <<>>
NoteEx(voice, pitch, steps, volume) == Known(voice, Voices, <<"Note", voice, pitch, steps, volume>>)
Note(voice, pitch, steps)          == NoteEx(voice, pitch, steps, 100)
Chord(voice, pitches, steps)       == {Note(voice, p, steps) : p \in pitches}
ChordEx(voice, pitches, steps, volume) == {NoteEx(voice, p, steps, volume) : p \in pitches}
HitEx(drum, volume)                == Known(drum, Drums, <<"Hit", drum, volume>>)
Hit(drum)                          == HitEx(drum, 100)

\* Settings of a voice, or for Volume a drum too, in percent. They hold until they are set again.
Volume(voice, percent)             == Known(voice, Voices \cup Drums, <<"Volume", voice, percent>>)
Bright(voice, percent)             == Known(voice, Voices, <<"Bright", voice, percent>>)

When(condition, frame)             == IF condition THEN frame ELSE Rest

-----------------------------------------------------------------------------
(* Rhythm. A pattern is a string that repeats, one character a step:
   x is a hit, o is a soft one, and anything else is none.                 *)
At(pattern, t)   == LET i == (t % Len(pattern)) + 1 IN SubSeq(pattern, i, i)
On(pattern, t)   == At(pattern, t) \in {"x", "o"}
Drum(drum, pattern, t) ==
    CASE At(pattern, t) = "x" -> Hit(drum)
      [] At(pattern, t) = "o" -> HitEx(drum, 45)
      [] OTHER                -> Rest
\* k hits spread over n steps as evenly as they can be: Euclid(3, 8, t) is x..x..x.
Euclid(k, n, t)  == ((t % n) * k) % n < k

-----------------------------------------------------------------------------
(* Pitch. A scale is a sequence of semitones above its root, and a degree
   counts along it from 0. Degrees go on past the octave, both ways.       *)
Major      == <<0, 2, 4, 5, 7, 9, 11>>
Minor      == <<0, 2, 3, 5, 7, 8, 10>>
Dorian     == <<0, 2, 3, 5, 7, 9, 10>>
Phrygian   == <<0, 1, 3, 5, 7, 8, 10>>
Lydian     == <<0, 2, 4, 6, 7, 9, 11>>
Mixolydian == <<0, 2, 4, 5, 7, 9, 10>>
Harmonic   == <<0, 2, 3, 5, 7, 8, 11>>
Pentatonic == <<0, 3, 5, 7, 10>>
Degree(root, scale, d) == root + 12 * (d \div Len(scale)) + scale[(d % Len(scale)) + 1]
InKey(pitch, root, scale) == \E i \in DOMAIN scale : (pitch - root) % 12 = scale[i]

\* How far apart two pitches are, as an ear hears it: from 0 to 6.
Interval(p, q)   == LET d == (p - q) % 12 IN IF d > 6 THEN 12 - d ELSE d
\* Seconds and the tritone grate. Unisons, thirds, fourths and fifths do not.
Clash(p, q)      == Interval(p, q) \in {1, 2, 6}

-----------------------------------------------------------------------------
Range(seq)       == {seq[i] : i \in DOMAIN seq}
Min(a, b)        == IF a < b THEN a ELSE b
Max(a, b)        == IF a > b THEN a ELSE b
Clamp(x, lo, hi) == Max(lo, Min(x, hi))
Abs(x)           == IF x < 0 THEN -x ELSE x
=============================================================================

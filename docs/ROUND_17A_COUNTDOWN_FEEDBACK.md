# Round 17A — Countdown Blocker Red Feedback

## Current policy

When an arrow first contacts an active countdown blocker, it moves to the swept collision boundary, reverses, and returns to its original position. The arrow is marked red and the blocker receives a brief visual emphasis. No heart is deducted, countdown value changes, arrow is removed, or campaign progress is awarded. The arrow remains red until it is successfully removed or the board is restarted. If the arrow was already red after a collision with another arrow, that state persists through blocker contact.

An ordinary arrow collision continues to mark red and deduct exactly one heart. The typed collision result and existing first-contact ordering remain authoritative, including after portal emergence. The shared implementation applies to Adventure Mode, Mechanics Lab, and Design Lab. It does not alter successful-move legality or countdown decrement rules.

## Verification

Regression coverage includes a countdown attempt with one heart remaining, repeated attempts, a blocker attempt that adds red feedback, an ordinary arrow collision followed by blocker contact on the same already-red arrow, countdown decrement only after successful removals, blocker disappearance without automatic removal, successful removal of the previously blocked arrow, lab parity, and restart/canceled-animation behavior.

Round 17 originally shipped the no-new-red policy. The developer’s Round 17A physical feedback explicitly supersedes that presentation choice while retaining the no-heart-penalty behavior.

# Round 17 — Countdown Blocker Collision Correction

> **Superseded by Round 17A:** the original Round 17 release intentionally left countdown-blocked arrows unmarked. The approved Round 17A policy now marks the obstructed arrow red while preserving hearts and countdown values. The implementation details below document the original release behavior; see [Round 17A condensed tangles](ROUND_17A_CONDENSED_TANGLES.md) for the current rule.

## Rule change

An active countdown blocker is a temporary restriction, not an arrow mistake. When the swept movement reaches one first, the arrow animates to the collision boundary and returns. The attempt does not cost a heart, mark the arrow red, change a countdown value, or remove an arrow. A briefly emphasized blocker number and a short notice explain the result. A red mark already earned from an ordinary arrow collision remains until the arrow is successfully removed or the board is restarted.

Colliding with another remaining arrow still costs exactly one heart, marks that arrow red, and uses the existing blocked movement sound and smooth reversal. The simulator identifies the obstruction as an arrow, countdown device, portal loop, or boundary; presentation code does not infer cause from a device ID string. The earliest sampled collision determines the result. If an arrow and a different obstacle are first contacted in the same sampled frame, the ordinary arrow collision takes precedence. The same rule applies to the complete swept body after portal emergence.

Only successful full-arrow exits and black-hole absorptions decrement countdowns. Restart restores the initial counters and three hearts. This is a gameplay feedback change only; it does not change legal successful removals or the solvability certificate.

## Scope and compatibility

The shared mechanic simulator serves campaign mechanic levels, Mechanics Lab, and Design Lab. Ordinary arrow-only campaign puzzles continue using the same typed collision outcome for arrow and boundary obstructions. Schema v5, campaign IDs, level geometry, all ten Mechanics Lab definitions, and all six physically approved Design Lab definitions remain unchanged in this correction milestone. Lab runs remain isolated from campaign progress. QA and the QA-to-production synchronizer remain paused.

## Verification

Round 17 regression coverage exercises the one-heart case, preserved red state, repeated blocker attempts, unchanged counters, successful countdown decrement, restart/canceled animation, arrow-before-blocker and blocker-before-arrow order, post-portal contacts, and both isolated lab collections. Browser integration coverage opens campaign Level 14 and attempts a simulator-confirmed countdown-blocked arrow. Full release results and live deployment metadata are recorded in the Round 17 campaign reconstruction report.

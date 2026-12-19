# Cross Stitch — Construction Lab follow-up

Cross Stitch adds a sixth prototype to the opt-in Construction Lab. It changes
neither the existing five layouts nor the 20-level campaign, progression, save
format, mechanics, or input system.

- **Board:** 12×12, nine ordinary arrows, five short diagonal sections.
- **Design:** West and north routes thread into the same center as the east
  hook. The east route needs the north route cleared; the north route needs
  the west route cleared. The two legal openings expose different parts of
  the center before they converge. There is no board-wide outer frame.
- **Validation:** Static geometry and blocker graph; full witness replay in
  campaign and Lab simulations; exact enumeration of all 22 reachable
  states, with no dead ends. A regression checks the cross-board dependencies.
- **Release check:** A public build must omit every prototype marker and the
  Lab launcher. A synthetic single-marker leak now fails validation.

[Phone-scale preview](previews/round-19a-construction-lab/construction-cross-stitch-phone-390x844.svg)
· [All six boards](previews/round-19a-construction-lab/contact-sheet.svg)

For physical review, compare Mixed Tangle against Cross Stitch on iPhone:
check whether the center stays legible at fit-to-screen, whether arrowheads
are easy to target, and whether the larger board feels woven rather than
split into independent pockets. Keep the campaign unchanged until that
comparison is complete.

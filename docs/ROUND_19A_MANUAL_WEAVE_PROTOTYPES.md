# Round 19A — Manual Weave Prototypes

Five fixed, playable ordinary-arrow prototypes were authored from explicit integer-grid waypoint routes. The authoring script expands each hand-drawn orthogonal or 45-degree leg into the unit points expected by the game. It does not generate layouts or search for routes.

## Prototypes

| Prototype | Grid | Arrows | Diagonal sections | Construction |
| --- | ---: | ---: | ---: | --- |
| Compact Tangle | 6×6 | 5 | 0 / 0 | An outer wrap encloses a hooked middle route and three short interior arrows. |
| Nested Weave | 8×8 | 6 | 0 / 0 | Two nested wraps surround a central winding route and short gap-filling arrows. |
| Mixed Tangle | 8×8 | 8 | 2 / 4 | An orthogonal frame and interior hooks use two diagonal corners where they fit; a straight upper corridor meets a blocker relationship. |
| Deep Weave | 12×12 | 9 | 6 / 8 | Nested backbone wraps frame a central arch and short west, center, and east routes. |
| Large Tangle | 16×16 | 12 | 8 / 12 | Independent north and west backbones surround an east-side arch, hooks, short channels, and a lower return route. |

Diagonal counts are continuous sections in a single compass direction. The ceilings are limits; they are not scoring targets.

## Validation

Every board passed the complete geometry validator and complete static blocker-DAG certificate. The certificate supplies a full removal ordering for every arrow. The test suite replays each witness through both the authoritative campaign simulator and the lab simulator. Since each board has at most 12 arrows, the suite also runs exact reachable-state enumeration and verifies no deadlocked states.

The Construction Lab reuses the established isolated experiment session. Its runs do not update campaign progress or saves. Save schema v5, campaign definitions, Mechanics Lab definitions, and Design Lab definitions were left unchanged. QA remains paused.

## Play

In the prelaunch build: **Title → Select Level → Construction Lab**, then select any of the five named prototypes. Each run has the existing restart, view reset, pause, and settings controls.

The feature requires both the temporary Level Select flag and the independent Construction Lab flag. Public-launch builds remove its navigation and prototype data. Mechanics Lab and Design Lab retain their independent flags.

## Renderer previews

All previews are static SVG output from the game’s lab-arrow and board-grid renderers. Full-board and 390×844 phone-scale views were generated for each prototype, plus a contact sheet.

- [Five-prototype contact sheet](previews/round-19a-construction-lab/contact-sheet.svg)
- [Compact Tangle — full](previews/round-19a-construction-lab/construction-compact-tangle-full.svg) · [390×844](previews/round-19a-construction-lab/construction-compact-tangle-phone-390x844.svg)
- [Nested Weave — full](previews/round-19a-construction-lab/construction-nested-weave-full.svg) · [390×844](previews/round-19a-construction-lab/construction-nested-weave-phone-390x844.svg)
- [Mixed Tangle — full](previews/round-19a-construction-lab/construction-mixed-tangle-full.svg) · [390×844](previews/round-19a-construction-lab/construction-mixed-tangle-phone-390x844.svg)
- [Deep Weave — full](previews/round-19a-construction-lab/construction-deep-weave-full.svg) · [390×844](previews/round-19a-construction-lab/construction-deep-weave-phone-390x844.svg)
- [Large Tangle — full](previews/round-19a-construction-lab/construction-large-tangle-full.svg) · [390×844](previews/round-19a-construction-lab/construction-large-tangle-phone-390x844.svg)

The final full-board layouts were inspected in the local game renderer. Mixed Tangle and Large Tangle were also inspected at a 390×844 browser viewport after resetting the view. A representative browser move removed Mixed Tangle’s outer frame with all three hearts remaining. This is browser review only, not physical-device testing.

## Physical review requested

Please review only these five new prototypes for weaving, density, natural diagonal use, route variety, readability, and overall enjoyment. No repeat gameplay-mechanic or historical campaign review is requested.

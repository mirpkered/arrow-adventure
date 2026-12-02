# Progression and session lifetime

Schema v5 uses arrow-adventure.production.game.v5 (QA has a separate historical namespace). It stores version, currentLevelId and completedLevelIds only. Settings remain in settings.v1.

Continue chooses the valid unfinished target, or the first unfinished catalog entry. All-complete players see Adventure Complete and may replay through Play; appending a level makes Continue available again. Completion records the next target immediately. Starting a campaign level records its identity. Moves, failures, pause, camera changes and focus loss never write progress.

V4 then V3 are migration fallbacks. Only explicit completion IDs are credited, filtered to the active catalog. Partial fields and levelComplete are ignored even if malformed. Legacy records are removed only after v5 writes succeed; failed writes leave recovery data intact. Invalid JSON stays untouched. This migration is idempotent.

A live board survives Pause, Settings and temporary app switching. Leaving a progressed campaign board asks Keep Playing or Leave Level. Leaving discards arrows, hearts and red marks in memory. Reload/reopen creates a fresh run; no pagehide/visibility persistence reconstructs partial boards. Test Level Select runs never write campaign progress.

Round 14A starts from 35964b954790a1d44547d331c1de3c74f6f2389b, branch round-14a/fresh-level-starts, checkpoint checkpoint/round-14a-before-save-change. Puzzle geometry and catalog fingerprints are unchanged.

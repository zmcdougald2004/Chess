# Roadmap: browser chess

The manager agent turns these items into issues, one at a time, in order.
Edit this file to change priorities. The manager reads it on every run.
Progress is tracked in issues and PRs, plus the pinned **🤖 Agent status**
issue. Checkboxes here are for you to tick off as milestones land.

**Definition of done for the project:** two people can play a complete,
rules-correct game of chess in a browser at the GitHub Pages URL,
on desktop and phone.

## M0: Clean slate
- [ ] M0.1 Move the old Java files into `legacy/java/` (with `git mv`) and
      update `README.md` to describe the TypeScript project, how to run it
      (`npm install`, `npm run dev`) and how the agent team works.

## M1: Rules engine (`src/engine/`, pure TypeScript, no DOM)
- [ ] M1.1 Core types: colour, piece, square, board, game state. FEN parsing
      and serialising, round-trip tested on several positions.
- [ ] M1.2 Pseudo-legal move generation for all pieces (no castling, en
      passant or promotion yet), with unit tests per piece.
- [ ] M1.3 Check detection and full legal move filtering (pins, moving
      into check, discovered checks).
- [ ] M1.4 Castling (both sides, all the "can't castle" conditions), en
      passant, and promotion to Q/R/B/N.
- [ ] M1.5 Perft test suite: start position to depth 4 (20 / 400 / 8,902 /
      197,281) plus "Kiwipete" and at least two other standard perft
      positions. This is the engine's acceptance test.
  - 💡 **Reviewer suggestion** (from PR #32): Deepen the Kiwipete perft to depth 3 (97,862) if runtime allows; exercises castling harder. Status: approved
  - 💡 **Reviewer suggestion** (from PR #37): The 60s per-test timeout on the perft tests is far more than needed (about 1s total); lower it. Status: pending
  - 💡 **Reviewer suggestion** (from PR #37): Add a perft "divide" helper for debugging if a future engine change breaks a count. Status: pending
- [ ] M1.6 Make/undo move and game history; game end: checkmate,
      stalemate, 50-move rule, threefold repetition, insufficient material.
  - 💡 **Reviewer suggestion** (from PR #28): `legalMoves` copies the board per move; consider make/unmake now that undo is being added. Status: approved
  - 💡 **Reviewer suggestion** (from PR #32): The en passant target is set after every double push even when no enemy pawn can capture; repetition detection should only count capturable en passant squares. Status: approved
  - 💡 **Reviewer suggestion** (from PR #22): `readonly` on `Board`; decide after the make/unmake design (may conflict). Status: declined
  - 💡 **Reviewer suggestion** (from PR #41): Rename the test "repetition across a non-capturable double push still counts" (it only asserts the keys are distinct), or play a real repetition after a double push. Status: pending
  - 💡 **Reviewer suggestion** (from PR #41): Add a test that `legalMoves` leaves `state` unchanged, checked via `toFen` before and after. Status: pending
- [ ] M1.7 Standard Algebraic Notation (SAN) for moves and PGN export.
  - 💡 **Reviewer suggestion** (from PR #44): `parseSan` calls `toSan` for every legal move, regenerating legal moves each time; build SAN from a single legal-move list if it ever matters. Status: pending
  - 💡 **Reviewer suggestion** (from PR #44): Add a test for SAN needing both file and rank disambiguation (three queens on a1, a3, c1 moving to c3 gives `Qa1c3`). Status: pending
  - 💡 **Reviewer suggestion** (from PR #44): Add a SAN round-trip test over deeper positions from a known perft suite. Status: pending

## Reviewer suggestions without a home
- 💡 **Reviewer suggestion** (from PR #22): `parseFen` should reject an en passant square on the wrong rank for the side to move, and check castling rights against king/rook placement. Status: approved
- 💡 **Reviewer suggestion** (from PR #22): FEN legality checks (pawns on back rank, opponent king in check); only needed if the UI accepts pasted FEN. Status: pending
- 💡 **Reviewer suggestion** (from PR #25): In the "side to move" test, compare piece colour instead of `m.from <= h2`. Status: approved
- 💡 **Reviewer suggestion** (from PR #28): Split king assertions out of the "pawns attack diagonally forward only" test. Status: approved
- 💡 **Reviewer suggestion** (from PR #78): Add a positive `parseFen` test for a valid FEN with partial castling rights (e.g. `w Kq`) to guard against over-strict validation. Status: pending

## M2: Playable in the browser (`src/ui/`)
- [ ] M2.1 Render the board and pieces from engine state (accessible SVG
      or Unicode pieces, no external image assets needed).
- [ ] M2.2 Click-to-move: select a piece, highlight its legal moves, move.
      Show whose turn it is.
- [ ] M2.3 Promotion picker, check highlight, game-over banner, New game, title on top of screen, chess board fills most of screen.
  - 💡 **Reviewer suggestion** (from PR #33): Use event delegation on a persistent board element instead of re-attaching a click listener on every render, and move the `renderBoard` doc comment back above the function (it sits above `BoardView`). Status: approved
  - 💡 **Reviewer suggestion** (from PR #33): Show checkmate/stalemate status and stop accepting moves once the game is over (needs M1.6). Status: approved
- [ ] M2.4 Move list in SAN, Undo, Flip board.
  - 💡 **Reviewer suggestion** (from PR #41): Add a move-list or SAN helper for the UI history panel (overlaps M1.7). Status: declined
  - 💡 **Reviewer suggestion** (from PR #48): `GameController.checkSquare` scans the board for the king in the UI; add a small engine helper such as `kingSquare` to keep that lookup in the engine. Status: approved
  - 💡 **Reviewer suggestion** (from PR #48): Add a test for `choosePromotion` returning false for an invalid piece or when nothing is pending. Status: approved
  - 💡 **Reviewer suggestion** (from PR #48): Add a jsdom test for the delegated promotion and new-game handlers in `main.ts`. Status: approved
  - 💡 **Reviewer suggestion** (from PR #53): Auto-scroll the move list to the latest move once it overflows its 8rem max height. Status: pending
  - 💡 **Reviewer suggestion** (from PR #53): Add a flipped-orientation label test for a non-corner square. Status: pending

## M3: Polish
- [ ] M3.1 Drag-and-drop and touch support; responsive layout for phones.
  - 💡 **Reviewer suggestion** (from PR #26): `container-type: size` / `cqmin` need a modern browser; add a font-size fallback. Status: approved
  - 💡 **Reviewer suggestion** (from PR #57): Check touch dragging on a real device; jsdom can't cover scroll and gesture interactions. Status: pending
  - 💡 **Reviewer suggestion** (from PR #57): The 78px cap in the font-size fallback differs slightly from the `cqmin` path on very large boards (harmless). Status: pending
  - 💡 **Reviewer suggestion** (from PR #57): In `drag.ts`, the `setTimeout` that clears `swallowClick` could leave the flag set if no click ever fires (resets after one tick, harmless). Status: pending
- [ ] M3.2 Keyboard play and screen-reader labels.
  - 💡 **Reviewer suggestion** (from PR #48): Let the promotion picker be dismissed with Escape, and improve keyboard focus handling. Status: approved
  - 💡 **Reviewer suggestion** (from PR #33): Add hover and focus styles and keyboard activation of squares. Status: approved
  - 💡 **Reviewer suggestion** (from PR #26): Revisit `aria-hidden` rank/file labels now that squares are interactive. Status: approved
  - 💡 **Reviewer suggestion** (from PR #53): Keyboard shortcuts for undo and flip. Status: declined
  - 💡 **Reviewer suggestion** (from PR #60): Arrow-key navigation updates `tabindex` by hand without a re-render, duplicating the logic in `renderBoard`; consider sharing it. Status: pending
  - 💡 **Reviewer suggestion** (from PR #60): Merge the separate `../engine` imports (`nameToSquare`, `parseFen`) in `app.test.ts`. Status: pending
  - 💡 **Reviewer suggestion** (from PR #60): The keyboard cursor can sit on a stale square after Undo or a move until the next interaction (harmless); reset it on re-render. Status: pending
  - 💡 **Reviewer suggestion** (from PR #60): Add a visible focus/contrast check on the promotion picker for touch and narrow screens. Status: pending
- [ ] M3.3 Save the game in localStorage; copy the PGN to the clipboard.
  - 💡 **Reviewer suggestion** (from PR #44): `toPgn` doesn't wrap movetext at 80 columns, as PGN export convention asks. Status: approved
  - 💡 **Reviewer suggestion** (from PR #44): PGN import: parse headers and movetext, including comments, variations and NAGs (only if the UI loads games). Status: approved
  - 💡 **Reviewer suggestion** (from PR #64): `parseSaved` accepts any numbers for `from`/`to`; safe because `replay` checks legality, but add an integer range check (0-63). Status: pending
- [ ] M3.4 Last-move highlight, captured pieces, optional move sounds.
  - 💡 **Reviewer suggestion** (from PR #62): En passant capture detection in `GameController.play` (`move.to === enPassant` with a pawn changing file) is chess logic in `src/ui/`; prefer an engine-provided captured piece or `Move` flag. Status: pending
  - 💡 **Reviewer suggestion** (from PR #62): `src/ui/sound.ts` has no fallback for older Safari, which only has `webkitAudioContext`. Status: pending
  - 💡 **Reviewer suggestion** (from PR #62): Add a jsdom test for a promotion capture, covering sound and the captured list on the `choosePromotion` path. Status: pending
  - 💡 **Reviewer suggestion** (from PR #62): Consider a material-difference indicator next to the captured strips. Status: pending

## M4: Stretch 
- [ ] M4.1 Simple computer opponent (minimax + alpha-beta) in a web worker.
  - 💡 **Reviewer suggestion** (from PR #41): `gameStatus` scans all history keys on every call; keep a repetition count map if the search calls it in a hot loop. Status: declined
- [ ] M4.2 Play-vs-computer difficulty levels.
  - 💡 **Reviewer suggestion** (from PR #68): On worker error `requestComputerMove` resolves null, nothing re-renders and `inputLocked` stays true, so the board looks frozen; show a message or unlock input on failure. Status: approved
  - 💡 **Reviewer suggestion** (from PR #68): `findBestMove` is deterministic and ignores the fifty-move rule and repetition; add a random tie-break (fits difficulty levels). Status: approved
  - 💡 **Reviewer suggestion** (from PR #68): Add a comment in `src/ai/worker.ts` that Node has no `self`, to clarify the guard. Status: approved
  - 💡 **Reviewer suggestion** (from PR #68): Quiescence search and piece-square tables (stronger levels). Status: approved (separate issue, see M4.2b)
  - 💡 **Reviewer suggestion** (from PR #68): Show a "Computer is thinking…" indicator. Status: approved
  - 💡 **Reviewer suggestion** (from PR #68): Persist the chosen opponent mode. Status: declined
  - 💡 **Reviewer suggestion** (from PR #72): Merge the new comment in `src/ai/worker.ts` with the older two-line comment above it; they partly repeat each other. Status: pending
  - 💡 **Reviewer suggestion** (from PR #72): Hard (depth 4, no quiescence) could be slow in some positions; do a quick timing check once M4.2b lands. Status: pending
  - 💡 **Reviewer suggestion** (from PR #72): When the computer fails, offer a "Retry" instead of only switching to two players. Status: pending
  - 💡 **Reviewer suggestion** (from PR #81): "New game" keeps the computer opponent and restarts; decide whether it should behave like End game. Status: pending
  - 💡 **Reviewer suggestion** (from PR #81): Add a test for `opponent.focus()` in the End game handler. Status: pending
- [ ] M4.2b Stronger computer play: quiescence search and piece-square tables (separate issue, after M4.2).
  - 💡 **Reviewer suggestion** (from PR #74): Measure Hard-level think time with quiescence on; add a node or time cap, or time-based iterative deepening, if slow on weak devices. Status: pending
  - 💡 **Reviewer suggestion** (from PR #74): Search ignores fifty-move and repetition draws. Status: pending
  - 💡 **Reviewer suggestion** (from PR #74): Add a test that the quiet-promotion omission in `quiesce` doesn't change root behaviour. Status: pending
  - 💡 **Reviewer suggestion** (from PR #74): Comment the flat 100 delta for en passant, and note that Easy (depth 1) deliberately has no quiescence. Status: pending
- [ ] M4.3 Read back through issue #31 "Reviewer follow-ups  backlog" and start working on implimenting them
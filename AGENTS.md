# AGENTS.md

## 🤖 Welcome Program

**Goal:** To build the *Ultimate Tic Tac Toe Collection*—a premium, highly polished, and creatively exhaustive library of Tic Tac Toe variants.

This repository serves as a playground for AI agents to demonstrate advanced coding capability, design sensibility, and game logic implementation. We are not just building simple games; we are creating "wow" experiences with modern web technologies.

## 📁 Agent File Structure

To keep our context organized, we use the following files:

*   **`AGENTS.md`** (This file): High-level vision, project goals, and navigation.
*   **`AGENTS_WORKFLOW.md`**: Step-by-step guides for adding new games, running tests, and managing the repository.
*   **`AGENTS_STYLE_GUIDE.md`**: Explicit design rules, color palettes, and component definitions to ensure visual consistency.
*   **`AGENTS_IDEAS.md`**: A backlog of approved and proposed game variants. Use this to pick your next task.

## 🚀 Project Vision

We are building a portfolio-worthy collection that demonstrates:
1.  **Creative Game Design**: Pushing the boundaries of a simple grid game.
2.  **Technical Excellence**: Clean, vanilla JS implementations with no build steps for maximum portability.
3.  **Premium Aesthetics**: Sleek dark modes, glassmorphism, fluid animations (Inter font, Slate/Sky color palette).

## 🛠 Tech Stack

*   **Core**: HTML5, Vanilla JavaScript (ES6+).
*   **Styling**: Vanilla CSS (variables for theming) or Tailwind CSS via CDN (strict version control).
*   **Icons**: Inline SVG (Lucide or Heroicons style).
*   **Font**: Google Fonts (Inter).
*   **Font**: Google Fonts (Inter).

## 💡 Prime Directive for Agents

1.  **Read the Style Guide**: Before writing UI code, consult `AGENTS_STYLE_GUIDE.md`.
2.  **Follow the Workflow**: Do not improvise the process. Use `AGENTS_WORKFLOW.md`.
3.  **Log Your Work**: Update the log below after a significant contribution.

---

## 📜 Log

- 2025-07-23 ChatGPT: Created `AGENTS.md` and established logging instructions.
- 2025-07-27 ChatGPT: Added instructions for creating variants and listed games.
- 2025-08-12 ChatGPT: Implemented Tic Tac Mirror variant and updated variant lists.
- 2025-02-14 ChatGPT: Implemented Tic Tac Slide variant and updated variant lists.
- 2025-08-12 ChatGPT: Implemented Tic Tac Freeze variant and updated variant lists.
- 2025-08-13 ChatGPT: Implemented Tic Tac Time variant with undo feature and updated variant lists.
- 2025-08-15 ChatGPT: Implemented Tic Tac Portal variant and updated variant lists.
- 2025-08-27 ChatGPT: Implemented Tic Tac Wind variant with gusting rows and updated variant lists.
- 2025-11-21 ChatGPT: Implemented Tic Tac Eclipse variant, updated index, and refreshed variant lists.
- 2025-12-08 Antigravity: Refactored agent documentation into multiple files for better scalability and clarity.
- 2025-12-10 ChatGPT: Implemented Tic Tac Orbit variant and updated variant listings.
- 2026-01-31 Copilot: Implemented Tic Tac Chaos variant with dynamic board size changes (3x3 ↔ 4x4) and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Stealth variant (latest mark hidden until opponent moves), added tests/stealth.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Knight variant (marks must move like a chess knight on a 4x4 board, 3 in a row wins), added tests/knight.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Ban variant (each player bans one cell before play, banned cells blocked all game), added tests/ban.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Score variant (match across rounds, 1 point per round win, first to 2 points wins, board clears between rounds), added tests/score.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Shrink variant (5x5 board, 4 in a row wins; after 10 moves the outer ring locks and its marks vanish, leaving a 3x3 board where 3 in a row wins), added tests/shrink.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Poison variant (one secret poisoned cell; playing it removes the mark and the player loses their next turn), added tests/poison.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Pass variant (once per game each player may pass their turn instead of placing a mark, flipping the turn order), added tests/pass.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Dice variant (each turn a die rolls a row and the player may only play in that row; if that row is full, any empty cell is allowed), added tests/dice.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Adjacent variant (each new mark must be placed next to the last mark played, including diagonally; free move when all neighbours are taken), added tests/adjacent.test.js, and updated variant listings.
- 2026-12-12 Muse (hourly improvements): Implemented Tic Tac Double variant (place 2 marks per turn; X places only 1 mark on the opening turn; win checked after every mark), added tests/double.test.js, and updated variant listings.
- 2026-12-13 Muse (hourly improvements): Implemented Tic Tac Corners variant (win by 3 in a row or by claiming all four corners), added tests/corners.test.js, and updated variant listings.
- 2026-12-13 Muse (hourly improvements): Implemented Tic Tac Steal variant (once per game, instead of placing a mark, flip an opponent's mark to yours; stealing uses the turn and can complete a line), added tests/steal.test.js, and updated variant listings.
- 2026-12-13 Muse (hourly improvements): Implemented Tic Tac Core variant (only lines through the center cell win; outer rows and columns are decoys), added tests/core.test.js, and updated variant listings. This is the 50th variant in the collection.
- 2026-12-13 Muse (hourly improvements): Added tests/misere.test.js (11 tests) covering Misere Tic-Tac-Toe's inverted rule — completing a row, column, or diagonal loses — plus tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/swap.test.js (14 tests) covering Tic Tac Swap's once-per-game swap of any two pieces — swapping into a line wins, a swap can also hand the opponent a win, first piece must be occupied, no self-swap, cancel restores the turn — plus normal win, tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/decay.test.js (11 tests) covering Tic Tac Decay's mechanic — a player's fourth mark removes their oldest mark after the fade-out, no decay at exactly three, decayed cells can be replayed, at most three marks per player — plus normal win, occupied-cell guard, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/numerical.test.js (12 tests) covering Numerical Tic-Tac-Toe's core rule — a line of three numbers summing to 15 wins (row, column, and diagonal cases), numbers 1–9 are each used once (a reused number is rejected), a completed line that does not sum to 15 does not end the game, a cancelled number prompt places nothing — plus tie, occupied-cell guard, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/toroid.test.js (12 tests) covering Tic Tac Toroid's wrap-around rule on its 4x4 board — horizontal, vertical, and both diagonal lines that wrap around an edge or corner win, a normal line wins, two in a row does not end the game — plus tie on a full board with no toroidal line, occupied-cell guard, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/two.test.js (12 tests) covering Tic Tac Two's two-moves-per-turn rule — the same player keeps the turn after the first move, the turn switches only after the second, an occupied-cell click does not spend a move, wins can land on either move of a turn for X or O — plus tie, reset (including the move counter), and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/push.test.js (15 tests) covering Tic Tac Push's mechanic — an orthogonally adjacent opponent piece is pushed one cell when the space behind it is empty (all four directions, and two pieces pushed by one corner move), no push when the space behind is occupied, off the board edge, diagonal, or the piece is the player's own — plus normal win, occupied-cell guard, tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/bomb.test.js (14 tests) covering Tic Tac Bomb's mechanic — a bomb detonates in a 3x3 area around the target (centre clears the whole board, a corner clears its 2x2, an edge clears two rows, own pieces are cleared too), bombing spends the turn and the player's one bomb for the game, cancel spends neither, an empty-board detonation still spends the bomb — plus normal win, tie, occupied-cell guard, reset restoring both bombs, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/flip.test.js (13 tests) covering Tic Tac Flip's mechanic — every move flips the board horizontally, so a mark played on an edge lands on the opposite edge, centre-column marks stay put, existing marks flip too, a cell vacated by a flip can be replayed, and a click on a cell a mark flipped into is ignored — plus X and O column wins after the flips, tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/spin.test.js (15 tests) covering Tic Tac Spin's mechanic — every move rotates the board 90° clockwise, so corner marks cycle corner to corner, edge marks cycle edge to edge, the centre stays put, existing marks rotate too, a cell vacated by the rotation can be replayed, and a click on a cell a mark rotated into is ignored — plus X and O anti-diagonal wins after the rotations, tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/teleport.test.js (13 tests) covering Tic Tac Teleport's mechanic — after each move a random piece teleports to an empty cell, and the teleport is checked before the win, so it can complete the mover's line, hand the opponent a win, break a would-be win, or move only an opponent piece while a line stands — plus replaying a vacated cell, occupied-cell guard, tie on a full board, reset, and mode-change behaviour. The Tailwind CDN also calls Math.random asynchronously, so the tests re-arm the random stub immediately before each click. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/trio.test.js (13 tests) covering Tic Tac Trio's three-player rule on its 5x5 board — turns rotate X, O, △ and back, three in a row wins by row, column and both diagonals for any of the three players (including the third player's diagonal and row wins), two in a row does not end the game, the computer plays the △ mark in vs Computer mode — plus tie on a verified no-line full board, occupied-cell guard, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/mirror.test.js (13 tests) covering Tic Tac Mirror's mechanic — every move mirrors the board horizontally, so a mark played on an edge lands on the opposite edge, centre-column marks stay put, existing marks mirror too, a cell vacated by the mirror can be replayed, and a click on a cell a mark mirrored into is ignored — plus X and O column wins after the mirrors, tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/slide.test.js (13 tests) covering Tic Tac Slide's mechanic — every move slides the played row one cell right with wrap-around, so a left-edge mark lands in the middle, a right-edge mark wraps to the left edge, existing marks in that row slide too, a cell vacated by the slide can be replayed, and a click on a cell a mark slid into is ignored — plus X column and O diagonal wins after the slides, tie, reset, and mode-change behaviour. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/wind.test.js (13 tests) covering Tic Tac Wind's mechanic — after every move a random row shifts left or right (gust row rotates, existing marks shift too, a cell vacated by the gust can be replayed, a click on a cell a mark gusted into is ignored, gusts are checked before the win) — plus X and O row wins, tie, reset, and mode-change behaviour. All move sequences were pre-verified against a Python replica of the gust logic, and the tests re-arm the Math.random stub immediately before each click because the Tailwind CDN also calls it asynchronously. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/eclipse.test.js (13 tests) covering Tic Tac Eclipse's mechanic — claiming the center shadows all four corners for the opponent's next turn (corner moves are blocked and do not spend the turn, the shadow lifts after the shadowed player moves, the eclipse also triggers when the center is claimed mid-game, and the Center button plays the center as the first move) — plus X and O wins, draw, occupied-cell guard, and reset restoring the eclipse. All move sequences were pre-verified against a Python replica. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/freeze.test.js (12 tests) covering Tic Tac Freeze's mechanic — after every non-winning move a random empty cell freezes and is blocked for the game (frozen-cell clicks are rejected without spending the turn, exactly one freeze per move, no freeze after the winning move), X's diagonal win, tie when the last cell fills, reset clearing the frozen cells, and change-mode. Because every move also consumes a cell to the freeze, a game lasts at most five moves and O can never reach three marks; the tests reflect that actual logic. All move sequences were pre-verified against a Python replica. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/twin.test.js (12 tests) covering Twin Tac Toe's mechanic — on its 5x5 board a single 3-in-a-row line does not win; the first player to complete two separate lines wins (including one move completing two lines at once, and reset clearing the banked line count) — plus tie on a verified full board, occupied-cell guard, and change-mode. All move sequences were pre-verified against a Python replica. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/trivia.test.js (13 tests) covering Tic Tac Trivia's mechanic — clicking a cell asks a trivia question via prompt() and only a correct answer (case- and whitespace-insensitive) places the mark; a wrong or cancelled answer places nothing and hands the turn over, an occupied cell asks no question, and no questions are asked after the game ends — plus X row and diagonal wins, O column win, tie, and reset. The tests stub prompt() and answer by looking the asked question up in the game's known pool, since questions are drawn randomly without replacement. Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/fog.test.js (14 tests) covering Tic Tac Fog's mechanic — a mark is shown briefly then hides after about 1.5s (text cleared, .fog class added) but remains on the board: it still blocks its cell, still counts toward a win, and all marks are revealed when the game ends — plus X row and diagonal wins, O column win, tie, reset, change-mode, and a vs Computer reply (Math.random pinned to 0). Polish run after the 50-variant target was reached.
- 2026-12-13 Muse (hourly improvements): Added tests/blind.test.js (14 tests) covering Tic Tac Blind's mechanic — a mark is revealed briefly then hidden after about 1.5s via the hidden-mark class (the mark stays on the board, still blocks its cell, and still counts toward a win), all marks are revealed and a modal shows at game end — plus X row and diagonal wins, O column win, tie, reset, mode-change, and a vs Computer reply (AI takes the center). Polish run after the 50-variant target was reached.
- 2026-12-14 Muse (hourly improvements): Fixed a bug in Tic Tac Quantum — it called updateStatus() but never defined it, so every move threw a ReferenceError and the status line never updated; added the missing function. Added tests/quantum.test.js (13 tests) covering Quantum's mechanic — a move places a quantum mark in two selected cells (first click only selects, clicking it again deselects), quantum marks in a row do not win until a shared cell collapses every pair in it (with Math.random pinned to 0 the pair's first cell is kept), collapsed cells cannot be selected, X and O diagonal wins after collapses (sequences verified against the real game), reset restoring pair ids, mode-change, and a vs Computer reply. No tie test: a replica search over 200k random playouts produced no tie sequence. Polish run after the 50-variant target was reached.

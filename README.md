# Tic Tac Pro - The Ultimate Tic Tac Toe Collection

Welcome to Tic Tac Pro, a collection of classic and innovative Tic Tac Toe game variations!

**Play the game collection live at: [https://sounny.github.io/tictacpro/](https://sounny.github.io/tictacpro/)**

## About This Project

This project aims to explore different ways to play the simple game of Tic Tac Toe, introducing new rules, mechanics, and challenges to make it more engaging and fun. Each game is implemented as a standalone HTML page with its own JavaScript logic. The catalog page has a search box that filters all 60 variants by name or description as you type (typing a category name, such as "powers" or "Hidden & memory", shows every game in that category), a category filter (new rules, bigger boards, moving boards, hidden and memory, powers and traps), name sorting, a By category sort that groups the games by category in the category menu's order (featured order kept inside each group), a Most upvoted sort that floats the games you have upvoted to the top, and a Shuffle sort that puts all the games in a random browsing order (pick it again to reshuffle), and a random-game button (which shows how many games it can pick from under the current filters, and can also be triggered with the R key), a Play first match button (which names the first game currently shown, the same game Enter in the search box plays, and can also be triggered with the P key), and a Clear filters button that appears whenever a search, category, sort or the favorites view is active, shows how many filters are active, and resets them all at once (it can also be triggered with the C key); the search, category and sort filters live in the URL, so a filtered catalog can be shared. A List view toggle switches the catalog from the card grid to one wide row per game (and back to Grid view); it changes only the layout, never which games are shown, it is not reset by Clear filters, it can also be toggled with the L key, and it lives in the URL as `?view=list` so a list-view link can be shared. Each card also shows its category as a badge under its heading, and has a Favorite button: star the games you like, then use the Favorites only button (which shows how many games you have saved, stays disabled until you have saved at least one, and can also be toggled with the F key) to see just those. Favorites are kept in memory for the visit only, so they reset when the page is reloaded. Each card also has an Upvote button: one vote per game per browser, and the Most upvoted sort floats your upvoted games to the top. Upvotes are the site's one storage exception — they are saved on your device in localStorage (under the single key `ttp-upvotes-v1`), so they survive a reload; the site uses no cookies and no other storage anywhere.

Every cell-based game can be played from the keyboard: Tab to the board, move around it with the arrow keys (Home and End jump to the ends of a row), and press Enter or Space to play a cell. On the catalog page, `/` jumps to the search box, Enter plays the first game shown, S jumps to the sort menu, G jumps to the category menu and T jumps to the first game shown (focusing its Play link without following it), while B jumps to the last game shown the same way and V jumps to the view toggle (focusing it without toggling it), and O jumps to the favorites toggle the same way, while U jumps to the random game button the same way, I jumps to the play first button the same way, E jumps to the clear filters button the same way and J jumps to the favorite button of the first game shown the same way (focusing it without saving the game), while K jumps to the favorite button of the last game shown the same way, A jumps to the upvote button of the first game shown the same way and Z jumps to the upvote button of the last game shown the same way. Pressing R at any point during a game resets it (the Reset button advertises the shortcut), and pressing M returns to the mode selection in the 49 games that have a Change Mode button (that button advertises the shortcut too). Pressing H returns to the game menu from any game (the Return to Menu link advertises the shortcut). Pressing P goes to the previous game and N to the next game in the catalog order (the Previous and Next links in each game footer advertise those shortcuts). Every game footer also lists these shortcuts in a visible Keyboard line, naming only the shortcuts that game actually supports. The catalog controls advertise their shortcuts with aria-keyshortcuts too, like the game pages' buttons and links do. When a game ends with a result dialog, the dialog offers Play again, which starts a fresh game in the same mode without hunting for the Reset button.

## Game Variations

Here are the 62 Tic Tac Toe variations currently available, in the same order as the live catalog (`index.html`):

*   **Tic Tac Classic (`tic-tac-classic.html`)**
    *   The timeless game of X's and O's. Simple, strategic, and fun for all ages.

*   **Tic Tac Two (`tic-tac-two.html`)**
    *   A speedy twist where each player places two marks every turn.

*   **Numerical Tic-Tac-Toe (`numerical-tic-tac-toe.html`)**
    *   A strategic numbers game. Pick from 1-9 to fill the grid. First to make a line (row, column, or diagonal) sum to 15 wins! Each number can only be used once.

*   **Tic Tac Decay (`tic-tac-decay.html`)**
    *   A challenging twist where your oldest move disappears! Think ahead to win.

*   **Tic Tac Swap (`tic-tac-swap.html`)**
    *   A mind-bending version where you can swap any two pieces on the board once per game! Outmaneuver your opponent with strategic swaps.

*   **Tic Tac Gravity (`tic-tac-gravity.html`)**
    *   Experience Tic Tac Toe with a twist! Pieces fall to the lowest available spot in a column, changing your strategy entirely.

*   **Tic Tac Push (`tic-tac-push.html`)**
    *   A dynamic Tic Tac Toe where placing your piece can push your opponent's pieces around the board! Strategic shoves win the day.

*   **Tic Tac Bomb (`tic-tac-bomb.html`)**
    *   Strategically clear sections of the board! Each player gets one bomb to detonate a 3x3 area. Use it wisely!

*   **Tic Tac Four (`tic-tac-four.html`)**
    *   A bigger challenge! Play on a 4x4 grid and be the first to get four of your marks in a row.

*   **3D Tic Tac Toe (`tic-tac-3d.html`)**
    *   Take Tic Tac Toe to the next dimension! Play on a 3x3x3 cube and get three in a row horizontally, vertically, or diagonally through the layers.

*   **Tic Tac Toe 3D Pro (`tic-tac-3d-pro.html`)**
    *   Play with a rotatable cube for a true 3D perspective.

*   **Misere Tic-Tac-Toe (`misere-tic-tac-toe.html`)**
    *   Get three in a row and you lose! A challenging twist on the classic.

*   **Tic Tac Toroid (`tic-tac-toroid.html`)**
    *   Edges wrap around the board. Lines can continue across boundaries for surprise victories.

*   **Tic Tac Flip (`tic-tac-flip.html`)**
    *   After every move, the board flips horizontally, shifting all pieces! Think ahead to win.

*   **Tic Tac Spin (`tic-tac-spin.html`)**
    *   The board rotates 90° clockwise after every move. Adapt to the shifting grid!

*   **Tic Tac Teleport (`tic-tac-teleport.html`)**
    *   A chaotic twist! After each move, a random piece teleports to an empty cell. Keep up and claim victory.

*   **Tic Tac Ultimate (`tic-tac-ultimate.html`)**
    *   Win small boards to claim spots on the big board. Get three in a row of boards to win.

*   **Tic Tac Quantum (`tic-tac-quantum.html`)**
    *   Place quantum moves in two squares until collisions collapse them into reality.

*   **Tic Tac Wild (`tic-tac-wild.html`)**
    *   Choose X or O each turn. Get three of your own marks in a row to win.

*   **Tic Tac Duel (`tic-tac-duel.html`)**
    *   Both players choose simultaneously. Same choice means no mark!

*   **Hex Tac Toe (`hex-tac-toe.html`)**
    *   Play tic tac toe on a board of hexagons with 3-directional lines.

*   **Tic Tac Fog (`tic-tac-fog.html`)**
    *   Marks vanish after a moment. Keep track to win.

*   **Tic Tac Blitz (`tic-tac-blitz.html`)**
    *   Move quickly or a random mark appears for you.

*   **Tic Tac Five (`tic-tac-five.html`)**
    *   Play on a 5x5 grid and get five in a row to win!

*   **Tic Tac Trio (`tic-tac-trio.html`)**
    *   Three players duel on a 5x5 board.

*   **Twin Tac Toe (`twin-tac-toe.html`)**
    *   Form two lines of three to claim victory.

*   **Tic Tac Blind (`tic-tac-blind.html`)**
    *   Test your memory! Marks are hidden shortly after being placed. Can you recall the board to achieve three in a row?

*   **Tic Tac Trivia (`tic-tac-trivia.html`)**
    *   Answer trivia questions correctly to claim squares.

*   **Tic Tac Mirror (`tic-tac-mirror.html`)**
    *   After each move, the board mirrors horizontally, flipping every mark to the opposite side.

*   **Tic Tac Slide (`tic-tac-slide.html`)**
    *   Each move shifts its row one space to the right, wrapping around.

*   **Tic Tac Wind (`tic-tac-wind.html`)**
    *   After every move, a random row shifts left or right with a gust of wind.

*   **Tic Tac Eclipse (`tic-tac-eclipse.html`)**
    *   Claim the center to cast a one-turn shadow that locks all four corners.

*   **Tic Tac Freeze (`tic-tac-freeze.html`)**
    *   A random empty cell freezes after every move, locking it for the rest of the game.

*   **Tic Tac Time (`tic-tac-time.html`)**
    *   Once per game, each player may undo their last move.

*   **Tic Tac Portal (`tic-tac-portal.html`)**
    *   Playing in a corner teleports your mark to the opposite corner.

*   **Tic Tac Orbit (`tic-tac-orbit.html`)**
    *   Edge moves pull the nearest corner one space clockwise, rotating threats across the grid.

*   **Tic Tac Tsunami (`tic-tac-tsunami.html`)**
    *   Ride the wave in this 4x4 variant! Every 3 moves, a tsunami pushes all pieces, potentially washing them away. First to 3 in a row wins.

*   **Tic Tac Chaos (`tic-tac-chaos.html`)**
    *   Experience the unpredictable! The board randomly changes size between 3x3 and 4x4 during the game.

*   **Tic Tac Siege (`tic-tac-siege.html`)**
    *   A 5x5 strategic battle where you can place walls to block your opponent. Get four in a row to win the siege!

*   **Tic Tac Stealth (`tic-tac-stealth.html`)**
    *   Your latest mark stays hidden until after your opponent moves. Bluff and strike from the shadows!

*   **Tic Tac Knight (`tic-tac-knight.html`)**
    *   Leap like a chess knight! Each new mark must land a knight's move from your last mark. First to 3 in a row on the 4x4 board wins.

*   **Tic Tac Ban (`tic-tac-ban.html`)**
    *   Each player bans one cell before play starts. Banned cells stay blocked all game — spoil a line, then win on what's left!

*   **Tic Tac Score (`tic-tac-score.html`)**
    *   A match across rounds! Win a round with 3 in a row to score a point, the board clears, and the first to 2 points wins the match.

*   **Tic Tac Shrink (`tic-tac-shrink.html`)**
    *   The board is closing in! Start on a 5x5 board where 4 in a row wins — after 10 moves the outer ring locks, its marks vanish, and 3 in a row wins on the inner 3x3.

*   **Tic Tac Poison (`tic-tac-poison.html`)**
    *   One cell is secretly poisoned! Play it and your mark vanishes and you lose your next turn — your opponent moves twice in a row.

*   **Tic Tac Pass (`tic-tac-pass.html`)**
    *   Once per game you may pass instead of placing a mark! Passing flips the turn order — dodge a trap or change who has to move next.

*   **Tic Tac Dice (`tic-tac-dice.html`)**
    *   Roll with it! Each turn a die rolls a row and you may only play in that row — if that row is full, you may play anywhere.

*   **Tic Tac Adjacent (`tic-tac-adjacent.html`)**
    *   Stay close! Each new mark must be placed next to the last mark played — if every neighbouring cell is taken, you may play anywhere.

*   **Tic Tac Double (`tic-tac-double.html`)**
    *   Twice the move! Place 2 marks on every turn — X places only 1 mark to open, and a win is checked after every mark.

*   **Tic Tac Corners (`tic-tac-corners.html`)**
    *   Two ways to win! Get 3 in a row, or claim all four corners of the board to win instantly.

*   **Tic Tac Steal (`tic-tac-steal.html`)**
    *   Once per game, instead of placing a mark, steal an opponent's mark and flip it to yours — a steal can complete your line.

*   **Tic Tac Core (`tic-tac-core.html`)**
    *   Only lines through the center win! The outer rows and columns are decoys — the middle row, middle column and diagonals are the only paths to victory.

*   **Tic Tac Capture (`tic-tac-capture.html`)**
    *   Four in a row wins on a 4x4 board — and sandwiching an opponent's mark between two of yours flips it to your side, so a capture can build or steal a line.

*   **Tic Tac Loot (`tic-tac-loot.html`)**
    *   Three random cells hide secret loot! Claim one to trigger its power: Surge lets you move again, Blast removes your opponent's oldest unguarded mark, and Guard shields the mark you just placed from future blasts.

*   **Tic Tac Stack (`tic-tac-stack.html`)**
    *   Marks stack up to three high on any cell, even on top of your opponent's mark. Only the top mark of each cell counts, so no line is ever safe: bury a rival line's top, or stack your own mark back to the surface. First to hold three tops in a row wins.

*   **Tic Tac Domino (`tic-tac-domino.html`)**
    *   Every turn places a domino: pick a free cell, then a free neighbour beside it, and both cells take your mark on the 4x4 board. First to claim three in a row wins, but space runs out fast: if no two neighbouring cells are free, the game is a tie.

*   **Tic Tac Echo (`tic-tac-echo.html`)**
    *   Every mark echoes: place a mark on the 4x4 board and the cell directly opposite, rotated 180 degrees, takes the same mark for free if it is empty. First to claim three in a row wins, so every move attacks two lines at once.
*   **Tic Tac Chain (`tic-tac-chain.html`)**
    *   Grow a chain: your first mark lands anywhere on the 4x4 board, but every mark after that must touch one of your own marks, on a side or a corner. First to claim three in a row wins, so territory is everything. If every cell touching your chain is taken, you may seed a new chain anywhere.

*   **Tic Tac Rook (`tic-tac-rook.html`)**
    *   Move like a rook: your first mark lands anywhere on the 4x4 board, but every mark after that must share a row or a column with your own previous mark. First to claim three in a row wins, so every move chooses which lines you can reach next. If your rook is completely boxed in, you may play anywhere.

*   **Tic Tac Bridge (`tic-tac-bridge.html`)**
    *   No lines here: on the 4x4 board, X wins by building one connected chain of X marks from the left edge to the right edge, and O wins by connecting the top edge to the bottom edge. Marks connect up, down, left and right, never diagonally, so every mark either extends your bridge or blocks theirs. A full board with no bridge is a tie.

*   **Tic Tac Bishop (`tic-tac-bishop.html`)**
    *   Move like a bishop: your first mark lands anywhere on the 4x4 board, but every mark after that must sit on a diagonal through your own previous mark. First to claim three in a row wins, so every move chooses which diagonals you can reach next. If your bishop is completely boxed in, you may play anywhere.

*   **Tic Tac Camel (`tic-tac-camel.html`)**
    *   Leap like a camel: your first mark lands anywhere on the 5x5 board, but every mark after that must land a camel's leap from your own previous mark, three steps in one direction and one step sideways. First to claim three in a row wins, so every move chooses which leaps you can reach next. If your camel has no leap left, you may play anywhere.

## How to Play

1.  Visit the live game catalog link above.
2.  Click on the "Play" button for the game variation you wish to try.
3.  Each game page includes instructions or implies rules through its interface.

## Running the Tests

The games are plain HTML with inline JavaScript, so playing needs no build step. The mocha + jsdom test suite covers every variant's core logic plus catalog consistency, and runs fully offline (no CDN fetches):

```sh
npm ci
npm test
```

The same suite runs in GitHub Actions on every push and pull request (`.github/workflows/tests.yml`).

## Contributing

While this project was primarily developed by an AI assistant, ideas and contributions for new game modes or improvements are conceptually welcome. (Standard contribution guidelines would typically follow here if it were a human-managed public project).

## License

This project is licensed under the ISC License — see the [LICENSE](LICENSE) file for details.

---
Enjoy playing!

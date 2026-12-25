const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const htmlPath = path.resolve(__dirname, '../tic-tac-3d-pro.html');
const html = fs.readFileSync(htmlPath, 'utf8');

// 3D Tic Tac Toe Pro: the same 3x3x3 cube game as tic-tac-3d.html
// (27 cells, layer = floor(i / 9), three in a row wins on a layer,
// as a pillar, on a planar diagonal, or on a space diagonal through
// the centre cell 13), but rendered in true 3D with Three.js/WebGL:
// moves arrive by raycasting clicks onto cubes, there is no DOM
// board, no mode selection, and no computer opponent — the Start
// button initialises the scene and play is two-player only.
//
// Three.js is loaded as an ES module from a CDN and needs WebGL,
// which jsdom cannot provide, so the module script never executes
// in this environment and the cube cannot be clicked here. This
// suite therefore covers the game in three layers:
//   1. the static DOM shell (title, status line, Start button,
//      board container, return link) via jsdom without scripts;
//   2. source-level guards read from the file (the game starts
//      inactive, clicks are ignored until Start and on occupied
//      cubes, reset restores X and re-activates play);
//   3. the core win/rule logic, driven through the game's OWN
//      winningConditions list extracted from the file and a small
//      harness that mirrors makeMove() exactly (place the mark,
//      a win ends the game, a full board with no win is a tie,
//      otherwise the turn switches).
// The extracted list is exactly the canonical 49 lines of a
// 3x3x3 cube (verified against a generated line set). No tie test
// on a full board: an exhaustive backtracking search over full
// boards (X x14 / O x13) against those 49 lines found no board
// with no completed line, so a tie is unreachable — the suite
// documents this rather than testing an impossible tie.
// All 2P move sequences below were pre-verified against a Python
// replica of the extracted winning conditions.

function extractWinningConditions() {
    const match = html.match(/const winningConditions = \[([\s\S]*?)\];/);
    assert.ok(match, 'winningConditions list not found in the game file');
    return [...match[1].matchAll(/\[(\d+),\s*(\d+),\s*(\d+)\]/g)]
        .map(m => [Number(m[1]), Number(m[2]), Number(m[3])]);
}

const winningConditions = extractWinningConditions();

// Mirror of the game's makeMove()/checkWin() flow.
function createGame() {
    const board = Array(27).fill('');
    let currentPlayer = 'X';
    let gameActive = true;
    let status = "Player X's turn";
    function getWinningLine(player) {
        return winningConditions.find(cond => cond.every(i => board[i] === player)) || null;
    }
    function checkWin(player) {
        return getWinningLine(player) !== null;
    }
    let winningLine = null;
    function play(index) {
        if (!gameActive) return;
        if (board[index] !== '') return;
        board[index] = currentPlayer;
        winningLine = getWinningLine(currentPlayer);
        if (winningLine) {
            status = `Player ${currentPlayer} wins!`;
            gameActive = false;
        } else if (board.every(c => c !== '')) {
            status = "It's a tie!";
            gameActive = false;
        } else {
            currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
            status = `Player ${currentPlayer}'s turn`;
        }
    }
    return {
        board,
        play,
        playMoves(moves) { moves.forEach(play); },
        status: () => status,
        winningLine: () => winningLine,
        marks(symbol) { return board.filter(c => c === symbol).length; },
    };
}

describe('3D Tic Tac Toe Pro Game Logic', function() {
    this.timeout(10000);
    let dom;
    let document;

    beforeEach(function() {
        // No runScripts: the game's module script imports Three.js
        // from a CDN and cannot execute under jsdom.
        dom = new JSDOM(html);
        document = dom.window.document;
    });

    afterEach(function() {
        try { dom.window.close(); } catch (e) {}
    });

    describe('DOM shell', function() {
        it('should show the title, heading and description', function() {
            assert.strictEqual(document.title, 'Tic Tac Toe 3D Pro');
            assert.ok(document.querySelector('h1').textContent.includes('Tic Tac Toe 3D Pro'));
            assert.ok(document.body.textContent.includes('Spin the cube'));
            assert.ok(document.body.textContent.includes('First to line up three wins'));
        });

        it('should start inactive with a Start Game button and an empty board container', function() {
            const container = document.getElementById('boardContainer');
            assert.ok(container, 'boardContainer missing');
            assert.strictEqual(container.children.length, 0); // scene is built only on Start
            assert.strictEqual(document.getElementById('resetBtn').textContent, 'Start Game');
            // The status line is empty in the static HTML; the module
            // script sets 'Click Start Game to begin' on load (checked
            // in the source-level guards below).
            assert.ok(document.getElementById('status'), 'status element missing');
            assert.strictEqual(document.getElementById('status').textContent, '');
        });

        it('should carry the shared result modal, labelled and starting hidden', function() {
            const modal = document.getElementById('messageModal');
            assert.ok(modal, 'messageModal missing');
            assert.strictEqual(modal.getAttribute('role'), 'dialog');
            assert.strictEqual(modal.getAttribute('aria-modal'), 'true');
            assert.strictEqual(modal.getAttribute('aria-labelledby'), 'modalMessage');
            assert.strictEqual(modal.getAttribute('aria-hidden'), 'true');
            assert.ok(document.getElementById('modalMessage'), 'modalMessage missing');
            assert.strictEqual(document.getElementById('modalCloseButton').textContent, 'OK');
            const playAgain = document.getElementById('modalPlayAgainButton');
            assert.ok(playAgain, 'modalPlayAgainButton missing');
            assert.strictEqual(playAgain.textContent, 'Play again');
            assert.strictEqual(playAgain.style.display, 'none', 'Play again starts hidden');
        });

        it('should link back to the menu', function() {
            const link = [...document.querySelectorAll('a')].find(a => a.getAttribute('href') === 'index.html');
            assert.ok(link, 'return-to-menu link missing');
            assert.ok(link.textContent.includes('Return to Menu'));
        });
    });

    describe('source-level guards', function() {
        it('should ignore clicks until the game is started and on occupied cubes', function() {
            assert.ok(html.includes('let gameActive = false;'), 'game should start inactive');
            assert.ok(html.includes('if (!gameActive) return;'), 'pointer handler should guard on gameActive');
            assert.ok(html.includes("if (board[idx] === '')"), 'pointer handler should guard occupied cubes');
        });

        it('should start X, activate play and relabel the button on Start', function() {
            assert.ok(html.includes("currentPlayer = 'X';"));
            assert.ok(html.includes('gameActive = true;'));
            assert.ok(html.includes("resetBtn.textContent = 'Restart Game';"));
            assert.ok(html.includes("board.fill('');"), 'reset should clear the board');
        });

        it('should set the opening status message on load', function() {
            assert.ok(html.includes("document.getElementById('status').textContent = 'Click Start Game to begin';"));
        });

        it('should show the result modal only at game end and reuse #resetBtn for Play again', function() {
            // The module script cannot run in jsdom (Three.js/WebGL),
            // so the modal flow is guarded at source level, like the
            // Start/pointer guards above.
            assert.ok(html.includes("document.getElementById('modalPlayAgainButton').style.display = gameActive ? 'none' : '';"),
                'Play again is revealed only when the game is over');
            assert.ok(html.includes('showModal(`Player ${currentPlayer} wins!`);'), 'a win shows the modal');
            assert.ok(html.includes('showModal("It\'s a tie!");'), 'a tie shows the modal');
            assert.ok(html.includes("document.getElementById('resetBtn').click();"),
                'Play again reuses the game\'s own Start/Restart button');
            assert.ok(html.includes("if (event.key === 'Escape' && messageModal.style.display === 'flex') closeModal();"),
                'Escape closes the modal without resetting');
        });

        it('should report wins, ties and turns with the expected status messages', function() {
            assert.ok(html.includes('`Player ${currentPlayer} wins!`'));
            assert.ok(html.includes('"It\'s a tie!"'));
            assert.ok(html.includes('`Player ${currentPlayer}\'s turn`'));
        });
        it('should highlight exactly the winning cubes in yellow until Restart', function() {
            assert.ok(html.includes('function getWinningLine(player)'), 'getWinningLine missing');
            assert.ok(html.includes('winningConditions.find(cond => cond.every(i => board[i] === player)) || null'));
            assert.ok(html.includes('function highlightWinningLine(line)'), 'highlightWinningLine missing');
            assert.ok(html.includes('cube.material.color.set(0xfacc15)'), 'winning cubes should turn yellow-400');
            assert.ok(html.includes('const winningLine = getWinningLine(currentPlayer);'));
            assert.ok(html.includes('highlightWinningLine(winningLine);'));
            assert.ok(html.includes('c.material.color.set(0x4b5563);'), 'Restart should restore cube colour');
            assert.ok(html.includes('color: 0x4b5563'), 'restored colour should match createBoard');
        });
    });

    describe('winning conditions list', function() {
        it('should hold exactly the 49 canonical lines of a 3x3x3 cube, with no duplicates', function() {
            assert.strictEqual(winningConditions.length, 49);
            const keys = winningConditions.map(c => c.join(','));
            assert.strictEqual(new Set(keys).size, 49);
            winningConditions.forEach(cond => {
                assert.strictEqual(cond.length, 3);
                cond.forEach(i => assert.ok(i >= 0 && i <= 26, `cell ${i} out of range`));
            });
        });

        it('should include layer rows, columns and diagonals', function() {
            const has = line => winningConditions.some(c => c.join(',') === line.join(','));
            assert.ok(has([0, 1, 2]));   // top layer, top row
            assert.ok(has([10, 13, 16])); // middle layer, middle column
            assert.ok(has([20, 22, 24])); // bottom layer, anti-diagonal
        });

        it('should include pillars and planar diagonals through the layers', function() {
            const has = line => winningConditions.some(c => c.join(',') === line.join(','));
            assert.ok(has([0, 9, 18]));  // pillar
            assert.ok(has([8, 17, 26])); // pillar
            assert.ok(has([1, 13, 25])); // front-slice planar diagonal
            assert.ok(has([3, 13, 23])); // left-slice planar diagonal
        });

        it('should include all four space diagonals through the centre', function() {
            const has = line => winningConditions.some(c => c.join(',') === line.join(','));
            assert.ok(has([0, 13, 26]));
            assert.ok(has([2, 13, 24]));
            assert.ok(has([6, 13, 20]));
            assert.ok(has([8, 13, 18]));
        });
    });

    describe('move flow (mirroring makeMove)', function() {
        it('should switch players after a valid move', function() {
            const game = createGame();
            game.play(0);
            assert.strictEqual(game.board[0], 'X');
            assert.strictEqual(game.status(), "Player O's turn");
            game.play(13); // the centre of the cube
            assert.strictEqual(game.board[13], 'O');
            assert.strictEqual(game.status(), "Player X's turn");
        });

        it('should not allow playing in an already occupied cell', function() {
            const game = createGame();
            game.play(0);
            game.play(0); // occupied: ignored, still O to move
            assert.strictEqual(game.board[0], 'X');
            assert.strictEqual(game.marks('O'), 0);
            assert.strictEqual(game.status(), "Player O's turn");
        });

        it('should not end the game for two in a row', function() {
            const game = createGame();
            game.playMoves([0, 9, 1]); // X holds 0 and 1 of the top row
            assert.strictEqual(game.status(), "Player O's turn");
        });

        it('should let X win with a row on the top layer', function() {
            const game = createGame();
            game.playMoves([0, 9, 1, 10, 2]);
            assert.strictEqual(game.status(), 'Player X wins!');
        });

        it('should let O win with a column on the middle layer', function() {
            const game = createGame();
            game.playMoves([0, 10, 2, 13, 24, 16]); // O: 10, 13, 16
            assert.strictEqual(game.status(), 'Player O wins!');
        });

        it('should let X win with a pillar through all three layers', function() {
            const game = createGame();
            game.playMoves([0, 1, 9, 2, 18]); // X: 0, 9, 18
            assert.strictEqual(game.status(), 'Player X wins!');
        });

        it('should let O win with a pillar through all three layers', function() {
            const game = createGame();
            game.playMoves([0, 1, 3, 10, 24, 19]); // O: 1, 10, 19
            assert.strictEqual(game.status(), 'Player O wins!');
        });

        it('should let X win with a space diagonal through the centre', function() {
            const game = createGame();
            game.playMoves([0, 1, 13, 2, 26]); // X: 0, 13, 26
            assert.strictEqual(game.status(), 'Player X wins!');
        });

        it('should let O win with a space diagonal through the centre', function() {
            const game = createGame();
            game.playMoves([0, 2, 1, 13, 9, 24]); // O: 2, 13, 24
            assert.strictEqual(game.status(), 'Player O wins!');
        });

        it('should let X win with a planar diagonal across the layers', function() {
            const game = createGame();
            game.playMoves([1, 0, 13, 3, 25]); // X: 1, 13, 25
            assert.strictEqual(game.status(), 'Player X wins!');
        });

        it('should let O win with a planar diagonal on a side slice', function() {
            const game = createGame();
            game.playMoves([0, 3, 1, 13, 26, 23]); // O: 3, 13, 23
            assert.strictEqual(game.status(), 'Player O wins!');
        });

        it('should expose no winning line before a line is completed', function() {
            const game = createGame();
            game.playMoves([0, 9, 1]);
            assert.strictEqual(game.winningLine(), null);
        });

        it('should expose exactly the winning line for X and O wins', function() {
            const gx = createGame();
            gx.playMoves([0, 9, 1, 10, 2]);
            assert.deepStrictEqual(gx.winningLine(), [0, 1, 2]);
            const go = createGame();
            go.playMoves([0, 2, 1, 13, 9, 24]);
            assert.deepStrictEqual(go.winningLine(), [2, 13, 24]);
        });
        it('should not allow moves after the game has ended', function() {
            const game = createGame();
            game.playMoves([0, 9, 1, 10, 2]); // X wins the top row
            game.play(5);
            assert.strictEqual(game.board[5], '');
            assert.strictEqual(game.status(), 'Player X wins!');
        });
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-3d-pro.html'), 'utf8');

// Tic Tac Toe 3D Pro — last-move marker. This is the last variant
// to gain the marker (the other 57 use the Siege pattern's
// .cell.last-move CSS outline), and it is the WebGL counterpart:
// 3D Pro has no DOM cells, so the most recently played cube glows
// amber through its MeshStandardMaterial emissive (0xfbbf24, the
// same amber as the CSS outline, at intensity 0.45) while every
// other cube's emissive is black. lastMoveIndex is set in
// makeMove() — the single path every move takes, since play is
// two-player only and every accepted click lands there — and
// applyLastMoveMarker() restates the emissive on all 27 cubes.
// flashCube() only touches material.color, so the glow survives
// the 250ms flash; the winning move keeps the glow alongside the
// yellow winning-line colour, exactly as a DOM cell keeps
// .last-move alongside bg-yellow-400. The Start/Restart handler
// clears lastMoveIndex and every cube's emissive.
//
// Three.js loads as a CDN ES module and needs WebGL, which jsdom
// cannot provide, so — like threedpro.test.js — this suite covers
// the marker in three layers: the static DOM shell, source-level
// guards read from the file, and the marker logic driven through
// a small harness that mirrors makeMove()/applyLastMoveMarker()
// exactly (place the mark, set lastMoveIndex, a win or a full
// board ends the game, otherwise the turn switches; occupied and
// post-game plays never reach makeMove and never move the marker).
// No tie test on a full board: an exhaustive search (see
// threedpro.test.js) found no full board with no completed line,
// so a tie is unreachable in this variant.

function extractWinningConditions() {
    const match = html.match(/const winningConditions = \[([\s\S]*?)\];/);
    assert.ok(match, 'winningConditions list not found in the game file');
    return [...match[1].matchAll(/\[(\d+),\s*(\d+),\s*(\d+)\]/g)]
        .map(m => [Number(m[1]), Number(m[2]), Number(m[3])]);
}

const winningConditions = extractWinningConditions();

// Mirror of the game's makeMove() flow plus its last-move state.
function createGame() {
    const board = Array(27).fill('');
    let currentPlayer = 'X';
    let gameActive = true;
    let lastMoveIndex = -1;
    let status = "Player X's turn";
    function getWinningLine(player) {
        return winningConditions.find(cond => cond.every(i => board[i] === player)) || null;
    }
    function play(index) {
        if (!gameActive) return;          // onPointerDown guard
        if (board[index] !== '') return;  // occupied-cube guard
        board[index] = currentPlayer;
        lastMoveIndex = index;
        const winningLine = getWinningLine(currentPlayer);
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
    function reset() {
        board.fill('');
        lastMoveIndex = -1;
        currentPlayer = 'X';
        gameActive = true;
        status = "Player X's turn";
    }
    return {
        board,
        play,
        playMoves(moves) { moves.forEach(play); },
        reset,
        status: () => status,
        marked: () => (lastMoveIndex === -1 ? [] : [lastMoveIndex]),
    };
}

describe('Tic Tac Toe 3D Pro — last-move marker', function() {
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
        it('the catalog links 58 game pages', function() {
            assert.strictEqual(gameFiles.length, 58, 'expected 58 game pages, got ' + gameFiles.length);
        });

        it('should show the title and an empty board container before Start', function() {
            assert.strictEqual(document.title, 'Tic Tac Toe 3D Pro');
            assert.strictEqual(document.getElementById('boardContainer').children.length, 0);
            assert.strictEqual(document.getElementById('resetBtn').textContent, 'Start Game');
        });
    });

    describe('source-level guards', function() {
        it('should declare lastMoveIndex starting at -1 (nothing marked)', function() {
            assert.ok(html.includes('let lastMoveIndex = -1;'),
                'lastMoveIndex should start at -1');
        });

        it('should set lastMoveIndex in makeMove and apply the marker there', function() {
            const start = html.indexOf('function makeMove(index, cube)');
            assert.ok(start >= 0, 'makeMove missing');
            const body = html.slice(start, start + 400);
            assert.ok(body.includes('lastMoveIndex = index;'),
                'makeMove should record the move it just placed');
            assert.ok(body.includes('applyLastMoveMarker();'),
                'makeMove should apply the marker');
        });

        it('should glow only the marked cube amber through its emissive', function() {
            assert.ok(html.includes('function applyLastMoveMarker()'), 'applyLastMoveMarker missing');
            assert.ok(html.includes('cube.material.emissive.set(i === lastMoveIndex ? 0xfbbf24 : 0x000000);'),
                'the marked cube glows amber 0xfbbf24, every other cube stays black');
            assert.ok(html.includes('cube.material.emissiveIntensity = i === lastMoveIndex ? 0.45 : 1;'),
                'the marked cube glows at 0.45 intensity');
        });

        it('should clear the marker on Start/Restart', function() {
            assert.ok(html.includes('lastMoveIndex = -1;'),
                'reset should clear lastMoveIndex');
            assert.ok(html.includes('if (c.material.emissive) c.material.emissive.set(0x000000);'),
                'reset should clear every cube emissive');
            assert.ok(html.includes('c.material.color.set(0x4b5563);'),
                'reset should still restore every cube colour');
        });

        it('flashCube should touch only material.color, so the glow survives the flash', function() {
            const start = html.indexOf('function flashCube(cube, highlight)');
            assert.ok(start >= 0, 'flashCube missing');
            const body = html.slice(start, html.indexOf('\n}', start));
            assert.ok(body.includes('cube.material.color'), 'flashCube should flash the colour');
            assert.ok(!body.includes('emissive'), 'flashCube must not touch the emissive marker');
        });

        it('the winning-line highlight should touch only material.color, keeping the glow on the winning cube', function() {
            const start = html.indexOf('function highlightWinningLine(line)');
            assert.ok(start >= 0, 'highlightWinningLine missing');
            const body = html.slice(start, html.indexOf('\n}', start));
            assert.ok(body.includes('cube.material.color.set(0xfacc15)'),
                'winning cubes should turn yellow-400');
            assert.ok(!body.includes('emissive'), 'highlightWinningLine must not clear the emissive marker');
        });
    });

    describe('marker flow (mirroring makeMove)', function() {
        it('no cube is marked before the first move', function() {
            const game = createGame();
            assert.deepStrictEqual(game.marked(), []);
        });

        it('the first move marks its cube', function() {
            const game = createGame();
            game.play(13); // the centre of the cube
            assert.deepStrictEqual(game.marked(), [13]);
            assert.strictEqual(game.status(), "Player O's turn");
        });

        it('the marker moves to each new move and leaves the previous cube', function() {
            const game = createGame();
            game.playMoves([0, 9, 1]);
            assert.deepStrictEqual(game.marked(), [1]);
            game.play(10);
            assert.deepStrictEqual(game.marked(), [10]);
        });

        it('an occupied-cube click does not move the marker', function() {
            const game = createGame();
            game.playMoves([0, 9]);
            game.play(0); // occupied: never reaches makeMove
            assert.deepStrictEqual(game.marked(), [9]);
            assert.strictEqual(game.status(), "Player X's turn");
        });

        it('the winning move keeps the marker', function() {
            const game = createGame();
            game.playMoves([0, 9, 1, 10, 2]); // X wins the top row
            assert.strictEqual(game.status(), 'Player X wins!');
            assert.deepStrictEqual(game.marked(), [2]);
        });

        it('an O win keeps the marker on O\'s winning cube', function() {
            const game = createGame();
            game.playMoves([0, 10, 2, 13, 24, 16]); // O: 10, 13, 16
            assert.strictEqual(game.status(), 'Player O wins!');
            assert.deepStrictEqual(game.marked(), [16]);
        });

        it('a post-game click does not move the marker', function() {
            const game = createGame();
            game.playMoves([0, 9, 1, 10, 2]); // X wins
            game.play(5);
            assert.strictEqual(game.board[5], '');
            assert.deepStrictEqual(game.marked(), [2]);
        });

        it('reset clears the marker and restores X', function() {
            const game = createGame();
            game.playMoves([0, 9, 1]);
            assert.deepStrictEqual(game.marked(), [1]);
            game.reset();
            assert.deepStrictEqual(game.marked(), []);
            assert.strictEqual(game.status(), "Player X's turn");
            game.play(4);
            assert.deepStrictEqual(game.marked(), [4]);
        });
    });

    it('every one of the 58 games now uses the last-move state', function() {
        for (const file of gameFiles) {
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(page.includes('last-move'), file + ': missing last-move state');
        }
    });
});

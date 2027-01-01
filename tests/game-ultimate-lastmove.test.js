const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-ultimate.html'), 'utf8');

// Tic Tac Ultimate now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// The marker is a (board, cell) pair — Ultimate's cells live in
// nine mini boards — set in makeMove(), the single path that
// places a mark for human and computer moves alike, re-applied by
// renderBoard() on every rebuild, and cleared by
// initializeGame(). Ultimate-specific: claiming a mini board
// fills all nine of its cells with the winner's marks, but only
// the cell actually played carries the marker; a big-board
// winning move keeps it alongside the yellow board highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Ultimate — last-move marker', function() {
    this.timeout(20000);
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        dom = new JSDOM(html, {
            runScripts: 'dangerously',
            pretendToBeVisual: true
        });
        window = dom.window;
        document = window.document;
        window.scrollTo = () => {};
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        document.getElementById('vsPlayer').click();
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    function cells() { return document.querySelectorAll('.cell'); }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => [Number(cell.dataset.board), Number(cell.dataset.index)]);
    }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function status() { return document.getElementById('status').textContent; }
    function play(b, i) { cells()[b * 9 + i].click(); }
    function playMoves(moves) { moves.forEach(([b, i]) => play(b, i)); }

    // Sequences verified in ultimate.test.js.
    const xWinsBoard0 = [[0, 3], [3, 0], [0, 4], [4, 0], [0, 5]];
    const xWinsBig = [
        [0, 3], [3, 0], [0, 4], [4, 0], [0, 5],
        [5, 1], [1, 3], [3, 1], [1, 4], [4, 1], [1, 5],
        [5, 2], [2, 3], [3, 2], [2, 4], [4, 2], [2, 5]
    ];
    const oWinsBig = [
        [6, 0], [0, 3], [3, 0], [0, 4], [4, 0], [0, 5],
        [5, 1], [1, 3], [3, 1], [1, 4], [4, 1], [1, 5],
        [5, 2], [2, 3], [3, 2], [2, 4], [4, 2], [2, 5]
    ];

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each move, across mini boards', function() {
        play(0, 4); // X, sends O to board 4
        assert.deepStrictEqual(marked(), [[0, 4]]);
        play(4, 0); // O, sends X to board 0
        assert.deepStrictEqual(marked(), [[4, 0]]);
        play(0, 3); // X
        assert.deepStrictEqual(marked(), [[0, 3]]);
    });

    it('a move in the wrong board does not move the marker', function() {
        play(0, 4); // O is sent to board 4
        play(0, 0); // wrong board: ignored, still O to move
        assert.strictEqual(status(), 'Player O turn - play in board 5');
        assert.deepStrictEqual(marked(), [[0, 4]]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        playMoves([[0, 4], [4, 0]]); // X is sent back to board 0
        play(0, 4); // occupied: ignored
        assert.strictEqual(status(), 'Player X turn - play in board 1');
        assert.deepStrictEqual(marked(), [[4, 0]]);
    });

    it('claiming a mini board marks only the cell played, not the filled board', function() {
        playMoves(xWinsBoard0); // X claims board 0, which fills with X marks
        assert.deepStrictEqual(marked(), [[0, 5]]);
        const board0Marked = [...cells()].slice(0, 9).filter(c => c.classList.contains('last-move'));
        assert.strictEqual(board0Marked.length, 1, 'only the played cell is marked in the claimed board');
    });

    it("X's big-board winning move keeps the marker alongside the yellow highlight", function() {
        playMoves(xWinsBig);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [[2, 5]]);
        assert.ok(cells()[2 * 9 + 5].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it("O's big-board winning move is marked", function() {
        playMoves(oWinsBig);
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [[2, 5]]);
    });

    it('a tie leaves the marker on the final move', function() {
        // Full-game sequence verified in ultimate.test.js (big board
        // O X O / O X X / X O O, no big line).
        playMoves([
            [4, 3], [3, 5], [5, 8], [8, 5], [5, 4], [4, 5], [5, 3],
            [3, 4], [4, 2], [2, 4], [4, 0], [0, 5], [5, 5], [8, 3],
            [3, 8], [8, 1], [1, 3], [3, 3], [1, 0], [0, 1], [1, 6],
            [6, 2], [2, 2], [2, 3], [2, 0], [0, 4], [4, 1], [0, 7],
            [7, 7], [7, 8], [8, 2], [2, 7], [7, 2], [2, 1], [8, 7],
            [7, 0], [6, 4], [6, 5], [7, 1], [8, 6], [6, 8], [8, 4],
            [6, 6], [6, 0], [6, 7], [7, 4]
        ]);
        assert.strictEqual(status(), "It's a tie!");
        assert.deepStrictEqual(marked(), [[7, 4]]);
    });

    it('reset clears the marker', function() {
        playMoves([[0, 4], [4, 0]]);
        assert.deepStrictEqual(marked(), [[4, 0]]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(8, 8);
        assert.deepStrictEqual(marked(), [[8, 8]]);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // X starts; computer takes first free cell
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        play(0, 4); // X sends the computer to board 4
        await wait(900); // computer replies after 500ms, at board 4 cell 0
        assert.strictEqual(cells()[4 * 9 + 0].textContent, 'O');
        assert.deepStrictEqual(marked(), [[4, 0]]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-ultimate.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

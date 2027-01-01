const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'twin-tac-toe.html'), 'utf8');

// Twin Tac Toe now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() — the single path that places
// a mark, for human and computer moves alike — re-applied by
// renderBoard() on every rebuild, and cleared by initializeGame().
// Twin-specific: completing a first line does NOT end the game, so
// the marker simply keeps moving until a second line wins; a
// winning move keeps it alongside its yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Twin Tac Toe — last-move marker', function() {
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

    function cells() { return document.getElementById('gameBoard').children; }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function status() { return document.getElementById('status').textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each move', function() {
        play(0); // X
        assert.deepStrictEqual(marked(), [0]);
        play(5); // O
        assert.deepStrictEqual(marked(), [5]);
        play(1); // X
        assert.deepStrictEqual(marked(), [1]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        playMoves([0, 5]);
        play(0); // occupied: ignored, still X to move
        assert.strictEqual(status(), 'Player X turn');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('completing a first line does not end the game and the marker keeps moving', function() {
        // Verified in twin.test.js: X completes only the 0-1-2 line.
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(status(), 'Player O turn');
        assert.deepStrictEqual(marked(), [2]);
        play(8); // O
        assert.deepStrictEqual(marked(), [8]);
    });

    it('a winning second-line move keeps the marker alongside its yellow highlight', function() {
        // Verified in twin.test.js: X banks 0-1-2, then 0-5-10.
        playMoves([0, 3, 1, 4, 2, 8, 5, 9, 10]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [10]);
        assert.ok(cells()[10].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it("O's winning move is marked", function() {
        // Verified in twin.test.js: O completes two lines, last at 11.
        playMoves([3, 0, 4, 1, 8, 2, 9, 6, 13, 11]);
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [11]);
    });

    it('a tie leaves the marker on the final move', function() {
        // Full-board sequence verified in twin.test.js (X one line, O none).
        playMoves([2, 0, 3, 1, 5, 4, 6, 7, 9, 8, 12, 10, 13, 11, 15,
            14, 16, 17, 19, 18, 22, 20, 23, 21, 24]);
        assert.strictEqual(status(), "It's a tie!");
        assert.deepStrictEqual(marked(), [24]);
    });

    it('reset clears the marker', function() {
        playMoves([0, 5]);
        assert.deepStrictEqual(marked(), [5]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(24);
        assert.deepStrictEqual(marked(), [24]);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0;
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        play(12); // X takes the centre; the computer replies after 600ms
        await wait(900); // computer takes the first empty cell (0)
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('twin-tac-toe.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

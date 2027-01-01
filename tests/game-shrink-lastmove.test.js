const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-shrink.html'), 'utf8');

// Tic Tac Shrink now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() — the single path for human
// and computer moves — on the cell just played; renderBoard()
// applies the class when the board is rebuilt, updateDisplay()
// toggles it in place, and initializeGame() clears it. The
// computer's win/block simulations write the board directly and
// never move the marker; only its actual placement does. Shrink
// note: when the 10th move triggers the shrink, the marker stays
// on the cell that was played even if that cell is on the outer
// ring — its mark vanishes and the cell locks, but it is still
// where the last move landed.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Shrink — last-move marker', function() {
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
        await new Promise(r => setTimeout(r, 50));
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

    // Ten moves with no 4-in-a-row for either side; the 10th (O on
    // ring cell 5) triggers the shrink. Verified in shrink.test.js.
    const SHRINK_MOVES = [12, 0, 2, 14, 10, 7, 18, 23, 21, 5];

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each move', function() {
        play(12);
        assert.deepStrictEqual(marked(), [12]);
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(2);
        assert.deepStrictEqual(marked(), [2]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        play(12);
        play(12);
        assert.deepStrictEqual(marked(), [12]);
        assert.strictEqual(status(), "Player O's turn");
    });

    it('a pre-shrink winning move keeps the marker alongside its yellow highlight', function() {
        // Verified in shrink.test.js: X wins with 0,1,2,3 across the top row.
        playMoves([0, 5, 1, 6, 2, 7, 3]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [3]);
        assert.ok(cells()[3].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('the shrink keeps the marker on the ring cell that triggered it, now locked', function() {
        playMoves(SHRINK_MOVES);
        assert.ok(status().includes('shrank'), 'board has shrunk');
        assert.ok(cells()[5].classList.contains('locked'), 'ring cell 5 is locked after the shrink');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('a post-shrink inner win moves the marker to the winning inner cell', function() {
        playMoves(SHRINK_MOVES);
        // X already holds 12 and 18 inside; 6 completes the inner diagonal 6,12,18.
        play(6);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [6]);
    });

    it('a tie leaves the marker on the final move', function() {
        // Verified no-line inner finish (see shrink.test.js).
        playMoves([6, 7, 8, 12, 11, 13, 17, 16, 0, 24]);
        play(18);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [18]);
    });

    it('reset clears the marker', function() {
        playMoves([12, 0, 2]);
        assert.deepStrictEqual(marked(), [2]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // deterministic fallback pick
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0); // X takes a corner
        await wait(900); // computer replies after 700ms, taking the centre cell 12
        assert.strictEqual(cells()[12].textContent, 'O', 'computer takes the centre');
        assert.deepStrictEqual(marked(), [12]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-shrink.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

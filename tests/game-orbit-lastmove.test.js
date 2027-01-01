const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-orbit.html'), 'utf8');

// Tic Tac Orbit now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set at the top of makeMove() — the single path
// for human and computer moves — makeMove() and
// updateCellDisplay() toggle the class from it, renderBoard()
// applies it when the board is rebuilt, and initializeGame()
// clears it. Orbit-specific: the marker sits on the cell played,
// not on a mark an orbit shift pulls elsewhere — when an edge
// play orbits a corner mark to its target edge, neither the
// vacated corner nor the target gains the marker, and a later
// shift that moves the previously marked mark clears the marker
// from the cell it left (the new played cell holds it instead).
// The computer's win/block simulations run on a copied board and
// never move the marker; only its actual placement does.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Orbit — last-move marker', function() {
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

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each move', function() {
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(8);
        assert.deepStrictEqual(marked(), [8]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        play(4);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        assert.strictEqual(status(), "Player O's turn");
    });

    it('an orbit shift does not move the marker to the orbited mark', function() {
        // X corner 2, O centre, X top edge 1 orbits X's own 2 -> 5.
        playMoves([2, 4, 1]);
        assert.strictEqual(cells()[5].textContent, 'X', 'corner mark orbited to cell 5');
        assert.strictEqual(cells()[2].textContent, '', 'corner cell vacated');
        assert.deepStrictEqual(marked(), [1], 'marker stays on the edge cell played');
    });

    it("an orbit shift of the opponent's mark leaves the marker on the played cell", function() {
        // X centre, O corner 2, X top edge 1 pulls O's mark 2 -> 5.
        playMoves([4, 2, 1]);
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [1]);
    });

    it('a later orbit that moves the previously marked mark clears its old cell', function() {
        // X corner 0 (marked), O centre, X left edge 3 orbits 0 -> 1:
        // the mark leaves cell 0, and the marker is on the played 3.
        playMoves([0, 4, 3]);
        assert.strictEqual(cells()[1].textContent, 'X');
        assert.strictEqual(cells()[0].textContent, '');
        assert.deepStrictEqual(marked(), [3]);
    });

    it('the winning move keeps the marker alongside its yellow highlight', function() {
        // Verified in orbit.test.js: the top-edge play on 1 orbits
        // 2 -> 5, completing X's middle row 3,4,5.
        playMoves([2, 6, 3, 0, 4, 8, 1]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [1]);
        assert.ok(cells()[5].classList.contains('bg-yellow-400'),
            'orbited winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final move', function() {
        // Verified no-orbit, no-line full board (see orbit.test.js).
        playMoves([1, 3, 6, 4, 0, 2, 7, 8, 5]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [5]);
    });

    it('reset clears the marker', function() {
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // X starts; computer takes the first corner
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(4); // X takes the centre
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[0].textContent, 'O', 'computer takes corner 0');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-orbit.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

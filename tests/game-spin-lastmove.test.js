const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-spin.html'), 'utf8');

// Tic Tac Spin now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode. Spin is
// the rotating-marks case: makeMove() rotates the whole board 90°
// clockwise right after placing, so the marker follows the mark
// just played to its rotated cell — a mark at (row, col) lands at
// (col, 2 - row): the top-left corner lands top-right (0->2), the
// top-right corner lands bottom-right (2->8), the top edge lands on
// the right edge (1->5), and the centre stays put (4). lastMoveIndex
// is set in makeMove() (the single path for human and computer
// marks) after rotateBoardState(), re-applied by renderBoard(), and
// cleared by initializeGame(). Spin-specific: only the mark just
// played carries the marker — earlier marks rotate on later moves
// without ever taking it; a click on a cell a mark rotated into is
// occupied and never moves the marker; the computer's win/block
// simulations write the board directly (without rotating) and never
// move the marker — only its actual placement does; and the winning
// move keeps the marker alongside its yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Spin — last-move marker', function() {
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

    it('a mark played in the top-left corner is marked where it lands, top-right', function() {
        play(0); // X rotates 0 -> 2
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('a mark played in the top-right corner is marked where it lands, bottom-right', function() {
        play(2); // X rotates 2 -> 8
        assert.strictEqual(cells()[8].textContent, 'X');
        assert.deepStrictEqual(marked(), [8]);
    });

    it('a mark played on the top edge is marked where it lands, on the right edge', function() {
        play(1); // X rotates 1 -> 5
        assert.strictEqual(cells()[5].textContent, 'X');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('a centre mark is marked where it was played, and the marker moves each move', function() {
        play(4); // X stays on 4
        assert.deepStrictEqual(marked(), [4]);
        play(0); // O rotates 0 -> 2; X's centre mark stays on 4
        assert.strictEqual(cells()[4].textContent, 'X');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('only 3D, the mark just played is marked, even though earlier marks rotate too', function() {
        // X plays 0 and rotates to 2. O plays the now-empty 0; the
        // rotation sends O to 2 and X's earlier mark down to 8 — but
        // the marker belongs to O's move, on cell 2.
        playMoves([0, 0]);
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.strictEqual(cells()[8].textContent, 'X');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('clicking the cell a mark rotated into does not move the marker', function() {
        play(0); // X ends up on cell 2 after the rotation
        play(2); // occupied after the rotation: ignored, still O's turn
        assert.strictEqual(status(), "Player O's turn");
        assert.deepStrictEqual(marked(), [2]);
    });

    it('an X anti-diagonal win keeps the marker on the winning centre cell alongside its yellow highlight', function() {
        // Verified in spin.test.js: X completes the 2-4-6
        // anti-diagonal; the last move is played on the centre, 4,
        // which stays put through the rotation.
        playMoves([0, 0, 0, 0, 4]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [4]);
        assert.ok(cells()[4].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('an O anti-diagonal win keeps the marker on the winning centre cell', function() {
        // Verified in spin.test.js: O completes the 2-4-6
        // anti-diagonal; the last move is played on the centre, 4.
        playMoves([0, 0, 0, 0, 1, 4]);
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [4]);
        assert.ok(cells()[4].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final rotated move', function() {
        // Verified no-line full board in spin.test.js; the last move
        // is played on 3 and rotates to 1.
        playMoves([0, 0, 0, 1, 2, 4, 1, 3, 3]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [1]);
    });

    it('reset clears the marker', function() {
        playMoves([0, 0]);
        assert.deepStrictEqual(marked(), [2]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(0);
        assert.deepStrictEqual(marked(), [2]);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // X starts; computer takes the centre
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(1); // X on the top edge, rotates to 5
        await wait(900); // computer replies after 700ms, playing the centre 4, which stays put; X rotates 5 -> 7
        assert.strictEqual(cells()[4].textContent, 'O', 'computer mark stays on the centre');
        assert.strictEqual(cells()[7].textContent, 'X');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-spin.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-mirror.html'), 'utf8');

// Tic Tac Mirror now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode. Mirror
// is the moving-marks case: makeMove() mirrors the whole board
// horizontally right after placing, so the marker follows the mark
// just played to its mirrored cell — a left/right-edge mark lands
// on the opposite edge (0->2, 6->8), a centre-column mark stays
// where it was played (1, 4, 7). lastMoveIndex is set in makeMove()
// (the single path for human and computer marks) before
// mirrorBoard() renders, and cleared by initializeGame().
// Mirror-specific: only the mark just played carries the marker —
// earlier marks mirror back and forth on later moves without ever
// taking it; a click on a cell a mark mirrored into is occupied and
// never moves the marker; and the winning move keeps the marker
// alongside its yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Mirror — last-move marker', function() {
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

    function cells() { return document.querySelectorAll('.cell'); }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(i => play(i)); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('a mark played on the left edge is marked where it lands, on the right edge', function() {
        play(0); // X mirrors 0 -> 2
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('a mark played on the right edge is marked where it lands, on the left edge', function() {
        play(2); // X mirrors 2 -> 0
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('a centre-column mark is marked where it was played, and the marker moves each move', function() {
        play(1); // X stays on 1
        assert.deepStrictEqual(marked(), [1]);
        play(4); // O stays on 4
        assert.deepStrictEqual(marked(), [4]);
        assert.strictEqual(cells()[1].textContent, 'X');
    });

    it('only 3D, the mark just played is marked, even though earlier marks mirror too', function() {
        // X plays 0 and mirrors to 2. O plays the now-empty 0; the
        // mirror sends O to 2 and X's earlier mark back to 0 — but
        // the marker belongs to O's move, on cell 2.
        playMoves([0, 0]);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('clicking the cell a mark mirrored into does not move the marker', function() {
        play(0); // X ends up on cell 2 after the mirror
        play(2); // occupied after the mirror: ignored, still O's turn
        assert.strictEqual(document.getElementById('status').textContent, "Player O's turn");
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the winning move keeps the marker alongside its yellow highlight', function() {
        // The Mirror suite's verified X-win sequence: X completes
        // the 2-5-8 column; the last move is played on 6 and
        // mirrors to 8.
        playMoves([0, 0, 1, 3, 3, 4, 6]);
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(marked(), [8]);
        assert.ok(cells()[8].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final move', function() {
        // The Mirror suite's verified no-line full-board sequence;
        // the last move is played on 7, a centre-column cell that stays.
        playMoves([0, 0, 1, 4, 5, 5, 6, 6, 7]);
        assert.strictEqual(document.getElementById('status').textContent, "It's a Tie!");
        assert.deepStrictEqual(marked(), [7]);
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
        document.getElementById('changeModeButton').click();
        window.Math.random = () => 0; // X starts; no corner/side pick is reached
        document.getElementById('vsComputer').click();
        await wait(50);
        play(1); // X on 1 (centre column, stays); computer takes the centre, 4
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[1].textContent, 'X');
        assert.strictEqual(cells()[4].textContent, 'O');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-mirror.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

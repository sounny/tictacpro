const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-poison.html'), 'utf8');

// Tic Tac Poison now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set at the top of makeMove() — the single path
// for human and computer marks — and applied by renderBoard() and
// updateDisplay(); initializeGame() clears it. Poison-specific: a
// poisoned play still takes the marker even though its mark is
// removed, so the marker sits on the (empty) poison cell showing
// where the poison triggered; when that cell is later claimed for
// real (the poison works only once) the marker follows the claim.
// Tests pin the poison to cell 0 by stubbing Math.random to 0
// before the mode is chosen, as in the Poison suite.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Poison — last-move marker', function() {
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
        window.Math.random = () => 0; // poison pinned to cell 0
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
    function status() { return document.getElementById('status').textContent; }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('a normal mark is marked, and the marker moves with each move', function() {
        play(4);
        assert.strictEqual(cells()[4].textContent, 'X');
        assert.deepStrictEqual(marked(), [4]);
        play(1);
        assert.strictEqual(cells()[1].textContent, 'O');
        assert.deepStrictEqual(marked(), [1]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        play(4);
        play(4); // occupied: ignored, still O's turn
        assert.ok(status().includes("Player O's turn"));
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a poisoned play is marked on the poison cell even though its mark is removed', function() {
        play(0); // X hits the poison pinned to cell 0
        assert.strictEqual(cells()[0].textContent, '', 'the poisoned mark is removed');
        assert.ok(document.getElementById('poisonBoard').textContent.includes('Poison triggered'));
        assert.deepStrictEqual(marked(), [0]);
    });

    it('claiming the spent poison cell for real keeps the marker on it, now with a mark', function() {
        // X hits the poison, O moves twice (X loses a turn), then X
        // claims cell 0 for real — the sequence from the Poison suite.
        playMoves([0, 1, 2, 0]);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the winning move keeps the marker alongside its yellow highlight', function() {
        // The Poison suite's verified X-win sequence: X takes the
        // middle row 3-4-5 while O plays 1 and 2 (poison on 0 unused).
        playMoves([3, 1, 4, 2, 5]);
        assert.ok(status().includes('Player X') && status().includes('wins'));
        assert.deepStrictEqual(marked(), [5]);
        assert.ok(cells()[5].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final move', function() {
        // Full board with no line (X on 1,4,5,6 — O on 0,2,3,7,8).
        // The poison is spent on the second-to-last ply: X plays the
        // poisoned cell 0, the mark vanishes, and O claims cell 0 as
        // the final move, filling the board.
        playMoves([1, 2, 4, 3, 5, 7, 6, 8, 0, 0]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('reset clears the marker', function() {
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
    });

    it("the computer's poisoned move is marked in vs Computer mode", async function() {
        document.getElementById('changeModeButton').click();
        window.Math.random = () => 0; // poison re-pinned to cell 0; computer takes the first free cell
        document.getElementById('vsComputer').click();
        await wait(50);
        play(4); // X takes the centre; the computer's first free cell is the poisoned 0
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[0].textContent, '', "the computer's poisoned mark is removed");
        assert.ok(document.getElementById('poisonBoard').textContent.includes('Poison triggered'));
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-poison.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

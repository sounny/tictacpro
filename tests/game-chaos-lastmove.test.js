const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-chaos.html'), 'utf8');

// Tic Tac Chaos now marks the most recent move, following the
// pattern Tic Tac Siege established: a .cell.last-move 2px amber
// outline in the base style, darkened to amber-700 in print, and
// restated as a 3px system Highlight outline in forced-colors mode.
// The game tracks lastMoveIndex in makeMove() — the one path every
// played mark takes, for human clicks and the computer's reply
// alike — and initializeGame() clears it, so Reset and Play again
// start unmarked. A click on an occupied cell returns in
// handleCellClick() before makeMove() and never moves the marker.
// Chaos-specific: when the board changes size, marks transfer by
// row/column and the marker follows its mark — expanding 3x3 -> 4x4
// remaps old cell (i, j) to the new board's (i, j), and shrinking
// 4x4 -> 3x3 drops the marker when the last move's mark falls
// outside the smaller board. renderBoard() re-applies the class
// from lastMoveIndex after a resize. The winning move keeps the
// marker alongside the yellow highlight. Tests pin Math.random:
// 0 forces every eligible chaos roll, 0.99 blocks them all (the
// same technique as chaos.test.js).
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Chaos — last-move marker', function() {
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
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function setRandom(value) { window.Math.random = () => value; }

    async function start2P() {
        setRandom(0.99);
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function marked() {
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index));
    }

    function cells() { return document.querySelectorAll('.cell'); }

    function play(index) { cells()[index].click(); }

    function playMoves(moves) { moves.forEach(play); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', async function() {
        await start2P();
        assert.deepStrictEqual(marked(), []);
    });

    it('the first mark is marked, and the marker moves with each move', async function() {
        await start2P();
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(1);
        assert.deepStrictEqual(marked(), [1]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await start2P();
        play(0);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker follows its mark when the board expands (centre 4 -> 5)', async function() {
        await start2P();
        playMoves([0, 3, 1]); // moves 1-3, rolls pinned to fail
        setRandom(0);
        play(4); // move 4 is eligible (% 4) and the roll succeeds
        await wait(500); // chaos change lands after 300ms
        setRandom(0.99);
        assert.strictEqual(cells().length, 16);
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('the marker stays on a mark that keeps its index when the board expands', async function() {
        await start2P();
        setRandom(0);
        playMoves([0, 4, 1]); // move 3 triggers the expansion
        await wait(500);
        setRandom(0.99);
        assert.strictEqual(cells().length, 16);
        assert.strictEqual(cells()[1].textContent, 'X');
        assert.deepStrictEqual(marked(), [1]);
    });

    it('the marker follows its mark when the board shrinks (6 -> 5)', async function() {
        await start2P();
        setRandom(0);
        playMoves([0, 4, 1]); // expand to 4x4, O to move
        await wait(500);
        setRandom(0.99);
        playMoves([15, 10]); // moves 4 and 5, rolls pinned to fail
        setRandom(0);
        play(6); // move 6 is eligible and the roll succeeds: shrink
        await wait(500);
        setRandom(0.99);
        assert.strictEqual(cells().length, 9);
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('the marker clears when a shrink drops the last move\'s mark off the board', async function() {
        await start2P();
        setRandom(0);
        playMoves([0, 4, 1]); // expand to 4x4, O to move
        await wait(500);
        setRandom(0.99);
        playMoves([15, 10]); // moves 4 and 5, rolls pinned to fail
        setRandom(0);
        play(14); // move 6: O on the bottom row, dropped by the shrink
        await wait(500);
        setRandom(0.99);
        assert.strictEqual(cells().length, 9);
        assert.deepStrictEqual(marked(), []);
    });

    it('the computer move takes the marker in vs Computer mode', async function() {
        setRandom(0); // X starts; centre is the computer's first choice
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[4].textContent, 'O');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        playMoves([0, 3, 1, 4, 2]);
        assert.ok(document.getElementById('status').textContent.includes('Player X wins!'));
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie keeps the marker on the final move', async function() {
        await start2P();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.ok(document.getElementById('status').textContent.includes("It's a Tie!"));
        assert.deepStrictEqual(marked(), [8]);
    });

    it('reset clears the marker', async function() {
        await start2P();
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-chaos.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give .cell.last-move a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

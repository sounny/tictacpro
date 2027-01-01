const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-bishop.html'), 'utf8');

// Tic Tac Bishop shipped with the last-move marker from birth
// (variant 61): a .cell.last-move 2px amber outline in the base
// style, darkened to amber-700 in print, and restated as a 3px
// system Highlight outline in forced-colors mode. The game tracks
// lastMoveIndex in makeMove() — the one path every played mark
// takes, for human clicks and the computer's reply alike — and
// initializeGame() clears it, so Reset and Play again start
// unmarked. Bishop-specific: a click off the player's diagonals
// and a click on an occupied cell are both rejected before
// makeMove() and never move the marker; the winning move keeps
// the marker alongside the yellow highlight. The win and tie
// sequences below are the ones pre-verified in bishop.test.js.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Bishop — last-move marker', function() {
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

    async function start2P() {
        document.getElementById('vsPlayer').click();
        await new Promise(resolve => setTimeout(resolve, 50));
    }

    function marked() {
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index));
    }

    function cells() { return document.querySelectorAll('.cell'); }

    function playMoves(moves) {
        for (const move of moves) cells()[move].click();
    }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', async function() {
        await start2P();
        assert.deepStrictEqual(marked(), []);
    });

    it('the first mark is marked, and the marker moves with each move', async function() {
        await start2P();
        playMoves([5]);
        assert.deepStrictEqual(marked(), [5]);
        playMoves([15]);
        assert.deepStrictEqual(marked(), [15]);
        playMoves([0]);
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await start2P();
        playMoves([5, 15]);
        assert.deepStrictEqual(marked(), [15]);
        playMoves([15, 5]);
        assert.deepStrictEqual(marked(), [15]);
    });

    it('a click off the diagonals is rejected and does not move the marker', async function() {
        await start2P();
        playMoves([5, 15]);
        // Cell 3 sits on neither diagonal through X's mark at
        // cell 5, so it is rejected.
        playMoves([3]);
        assert.strictEqual(cells()[3].textContent, '');
        assert.deepStrictEqual(marked(), [15]);
    });

    it('the computer move takes the marker in vs Computer mode', async function() {
        document.getElementById('vsComputer').click();
        await new Promise(resolve => setTimeout(resolve, 50));
        playMoves([0]); // X corner; computer replies after ~700ms
        assert.deepStrictEqual(marked(), [0]);
        await new Promise(resolve => setTimeout(resolve, 900));
        // The computer seeds cell 5, on the corner's diagonal (see bishop.test.js).
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        playMoves([10, 2, 13, 8, 7]);
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(marked(), [7]);
        assert.ok(cells()[7].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie keeps the marker on the final move', async function() {
        await start2P();
        playMoves([12, 4, 9, 1, 14, 6, 11, 3, 5, 15, 0, 10, 7, 13, 2, 8]);
        assert.strictEqual(document.getElementById('status').textContent, "It's a Tie!");
        assert.deepStrictEqual(marked(), [8]);
    });

    it('reset clears the marker', async function() {
        await start2P();
        playMoves([5, 15]);
        assert.deepStrictEqual(marked(), [15]);
        document.getElementById('resetButton').click();
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-bishop.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give .cell.last-move a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Bishop, Rook, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

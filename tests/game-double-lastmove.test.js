const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-double.html'), 'utf8');

// Tic Tac Double now marks the most recent move, following the pattern
// Tic Tac Siege established: a .cell.last-move 2px amber outline in the
// base style, darkened to amber-700 in print, and restated as a 3px
// system Highlight outline in forced-colors mode. The game tracks
// lastMoveIndex in makeMove() — the one path every played mark takes,
// human and computer alike — updateDisplay() toggles it in place across
// the board, renderBoard() re-applies it after a re-render, and
// initializeGame() clears it, so Reset and Play again start unmarked.
// Double-specific: each turn places two marks (X places only one to
// open), and the marker moves after EACH mark, so the second mark of a
// turn — not the first — carries it. A click on an occupied cell is
// rejected before makeMove() and never moves the marker. The winning
// move keeps the marker alongside the yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Double — last-move marker', function() {
    this.timeout(10000);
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
        await new Promise(resolve => setTimeout(resolve, 50));
    });

    afterEach(function() {
        dom.window.close();
    });

    function marked() {
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index));
    }

    async function play(index) {
        document.querySelectorAll('.cell')[index].click();
        await new Promise(resolve => setTimeout(resolve, 20));
    }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the opening single mark is marked, and the marker moves with each turn', async function() {
        await play(0); // X opening (1 mark)
        assert.deepStrictEqual(marked(), [0]);
        await play(3); // O first of two
        await play(4); // O second of two
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker moves after each mark within a two-mark turn', async function() {
        await play(0); // X opening
        await play(3); // O first mark
        assert.deepStrictEqual(marked(), [3]);
        await play(4); // O second mark — same turn, marker moves again
        assert.deepStrictEqual(marked(), [4]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await play(0);
        assert.deepStrictEqual(marked(), [0]);
        await play(0);
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await play(0); // X opening
        await play(3); // O
        await play(4); // O
        await play(1); // X first of two
        await play(2); // X wins top row on second mark
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(document.querySelectorAll('.cell')[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a win on the first mark of a pair also keeps the marker', async function() {
        await play(0); // X opening
        await play(6); // O
        await play(3); // O
        await play(1); // X first of two
        await play(8); // X second of two
        await play(4); // O first of two
        await play(7); // O second of two
        await play(2); // X wins top row on first mark of the pair
        assert.deepStrictEqual(marked(), [2]);
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
    });

    it('reset clears the marker', async function() {
        await play(0);
        assert.deepStrictEqual(marked(), [0]);
        document.getElementById('resetButton').click();
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-double.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give .cell.last-move a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

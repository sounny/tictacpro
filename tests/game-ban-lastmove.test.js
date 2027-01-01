const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-ban.html'), 'utf8');

// Tic Tac Ban now marks the most recent move, following the pattern
// Tic Tac Siege established: a .cell.last-move 2px amber outline in the
// base style, darkened to amber-700 in print, and restated as a 3px
// system Highlight outline in forced-colors mode. The game tracks
// lastMoveIndex in makeMove() — the one path every played mark takes,
// human and computer alike — updateDisplay() toggles it in place across
// the board, renderBoard() re-applies it after a re-render, and
// initializeGame() clears it, so Reset and Play again start unmarked.
// Ban-specific: banning a cell is not a move and never marks it; only
// marks placed in the play phase carry the marker. The winning move
// keeps the marker alongside the yellow line highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Ban — last-move marker', function() {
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

    // Bans X->0, O->8, leaving the middle row free for the win tests.
    async function banPhase() {
        await play(0);
        await play(8);
    }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('banning a cell does not mark it as a move', async function() {
        await banPhase();
        assert.deepStrictEqual(marked(), []);
        assert.ok(document.querySelectorAll('.cell')[0].classList.contains('banned'));
        assert.ok(document.querySelectorAll('.cell')[8].classList.contains('banned'));
    });

    it('the first played mark is marked, and the marker moves with each turn', async function() {
        await banPhase();
        await play(3);
        assert.deepStrictEqual(marked(), [3]);
        await play(1);
        assert.deepStrictEqual(marked(), [1]);
        await play(4);
        assert.deepStrictEqual(marked(), [4]);
    });

    it('clicking an occupied or banned cell does not move the marker', async function() {
        await banPhase();
        await play(3);
        assert.deepStrictEqual(marked(), [3]);
        await play(3);
        assert.deepStrictEqual(marked(), [3]);
        await play(0);
        assert.deepStrictEqual(marked(), [3]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await banPhase();
        // X takes the middle row 3-4-5: X3, O1, X4, O2, X5.
        await play(3); await play(1); await play(4); await play(2); await play(5);
        assert.deepStrictEqual(marked(), [5]);
        assert.ok(document.querySelectorAll('.cell')[5].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('reset clears the marker and returns to the ban phase unmarked', async function() {
        await banPhase();
        await play(3);
        assert.deepStrictEqual(marked(), [3]);
        document.getElementById('resetButton').click();
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-ban.html');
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

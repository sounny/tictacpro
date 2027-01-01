const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-echo.html'), 'utf8');

// Tic Tac Echo shipped with the last-move marker from birth:
// a .cell.last-move 2px amber outline in the base style, darkened
// to amber-700 in print, and restated as a 3px system Highlight
// outline in forced-colors mode. The game tracks lastMoveCells —
// a move fills the clicked cell plus its echo on the opposite
// cell (index 15 - i) when that cell is empty, so both filled
// cells are marked. lastMoveCells is set only in makeMove() (the
// one path every placed mark takes, for human clicks and the
// computer's reply alike) and cleared by initializeGame(), so
// clicks on occupied cells — the played cell or its echo cell —
// never move the marker; the winning move keeps the marker
// alongside the yellow highlight. The win, O-win and tie
// sequences below are the ones pre-verified in echo.test.js.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Echo — last-move marker', function() {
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

    async function start2P() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function marked() {
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }

    function cells() { return document.querySelectorAll('.cell'); }

    function playMoves(moves) {
        for (const move of moves) cells()[move].click();
    }

    function status() { return document.getElementById('status').textContent; }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', async function() {
        await start2P();
        assert.deepStrictEqual(marked(), []);
    });

    it('the first move marks both the played cell and its echo', async function() {
        await start2P();
        playMoves([0]);
        assert.deepStrictEqual(marked(), [0, 15]);
        assert.ok(cells()[15].classList.contains('echoed'), 'echo cell keeps its echo ring');
    });

    it('a central move marks its central echo pair', async function() {
        await start2P();
        playMoves([5]);
        assert.deepStrictEqual(marked(), [5, 10]);
    });

    it('the marker moves to both cells of each new move', async function() {
        await start2P();
        playMoves([0]);
        assert.deepStrictEqual(marked(), [0, 15]);
        playMoves([3]);
        assert.deepStrictEqual(marked(), [3, 12]);
        playMoves([8]);
        assert.deepStrictEqual(marked(), [7, 8]);
    });

    it('clicking an occupied cell, played or echoed, does not move the marker', async function() {
        await start2P();
        playMoves([0]);
        playMoves([15, 0]); // the echo cell and the played cell: both occupied, both ignored
        assert.deepStrictEqual(marked(), [0, 15]);
        assert.ok(status().includes("Player O's turn"), 'the turn was not spent');
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        playMoves([8, 13, 4, 15, 3]); // X completes 3-7-11 (echo.test.js)
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [3, 12]);
        assert.ok(cells()[3].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('an O win keeps the marker on O\'s final move and its echo', async function() {
        await start2P();
        playMoves([13, 12, 0, 11, 7, 9]); // O completes 6-9-12 (echo.test.js)
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [6, 9]);
    });

    it('a tie keeps the marker on the final move and its echo', async function() {
        await start2P();
        playMoves([0, 2, 8, 3, 1, 5, 6, 11]); // full board, no line (echo.test.js)
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [4, 11]);
    });

    it('clicks after the game has ended do not move the marker', async function() {
        await start2P();
        playMoves([8, 13, 4, 15, 3]);
        assert.strictEqual(status(), 'Player X wins!');
        playMoves([1]);
        assert.strictEqual(cells()[1].textContent, '');
        assert.deepStrictEqual(marked(), [3, 12]);
    });

    it('reset clears the marker', async function() {
        await start2P();
        playMoves([0, 1]);
        assert.deepStrictEqual(marked(), [1, 14]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.deepStrictEqual(marked(), []);
        playMoves([5]);
        assert.deepStrictEqual(marked(), [5, 10]);
    });

    it('the computer\'s move takes the marker in vs Computer mode', async function() {
        document.getElementById('vsComputer').click();
        await wait(50);
        playMoves([0]); // X takes 0 and its echo 15
        assert.deepStrictEqual(marked(), [0, 15]);
        await wait(900); // computer replies after 700ms on central cell 5, echoing to 10 (echo.test.js)
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.strictEqual(cells()[10].textContent, 'O');
        assert.deepStrictEqual(marked(), [5, 10]);
    });

    it('the computer\'s blocking move takes the marker in vs Computer mode', async function() {
        document.getElementById('vsComputer').click();
        await wait(50);
        playMoves([0]);
        await wait(900);
        playMoves([1]); // X threatens cell 2 (0-1-2, echoing to 13)
        assert.deepStrictEqual(marked(), [1, 14]);
        await wait(900); // computer covers both cells of that pair (echo.test.js)
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.strictEqual(cells()[13].textContent, 'O');
        assert.deepStrictEqual(marked(), [2, 13]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-echo.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give .cell.last-move a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

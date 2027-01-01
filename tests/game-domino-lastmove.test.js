const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-domino.html'), 'utf8');

// Tic Tac Domino shipped with the last-move marker from birth:
// a .cell.last-move 2px amber outline in the base style, darkened
// to amber-700 in print, and restated as a 3px system Highlight
// outline in forced-colors mode. The game tracks lastMoveCells —
// a domino covers two cells, so both cells of the most recent
// placement are marked. lastMoveCells is set only in makeMove()
// (the one path every placed domino takes, for human clicks and
// the computer's reply alike) and cleared by initializeGame(), so
// selecting an anchor cell, cancelling or restarting a selection,
// and clicks on occupied cells never move the marker; the winning
// domino keeps the marker alongside the yellow highlight. The win
// and tie sequences below are the ones pre-verified in
// domino.test.js.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Domino — last-move marker', function() {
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

    it('selecting the domino start alone marks nothing', async function() {
        await start2P();
        playMoves([0]);
        assert.ok(cells()[0].classList.contains('selected'), 'anchor is selected');
        assert.deepStrictEqual(marked(), []);
    });

    it('the first domino marks both of its cells', async function() {
        await start2P();
        playMoves([0, 1]);
        assert.deepStrictEqual(marked(), [0, 1]);
    });

    it('a vertical domino marks both of its cells', async function() {
        await start2P();
        playMoves([5, 9]);
        assert.deepStrictEqual(marked(), [5, 9]);
    });

    it('the marker moves to both cells of each new domino', async function() {
        await start2P();
        playMoves([0, 1, 4, 5]);
        assert.deepStrictEqual(marked(), [4, 5]);
        playMoves([8, 12]);
        assert.deepStrictEqual(marked(), [8, 12]);
    });

    it('cancelling or restarting a selection does not move the marker', async function() {
        await start2P();
        playMoves([0, 1]);
        assert.deepStrictEqual(marked(), [0, 1]);
        playMoves([6, 6]); // select then cancel
        assert.deepStrictEqual(marked(), [0, 1]);
        playMoves([6, 15]); // select 6, restart the selection on non-neighbour 15
        assert.ok(cells()[15].classList.contains('selected'), 'selection restarted on 15');
        assert.deepStrictEqual(marked(), [0, 1]);
        playMoves([15]); // cancel again, still no domino placed
        assert.deepStrictEqual(marked(), [0, 1]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await start2P();
        playMoves([0, 1, 5]); // O selects 5
        playMoves([0]); // occupied: ignored, selection on 5 kept
        assert.ok(cells()[5].classList.contains('selected'), 'selection is kept');
        assert.deepStrictEqual(marked(), [0, 1]);
    });

    it('the winning domino keeps the marker alongside the winning highlight', async function() {
        await start2P();
        playMoves([0, 1, 4, 5, 2, 3]); // X completes the top row (domino.test.js)
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2, 3]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('an O win keeps the marker on O\'s final domino', async function() {
        await start2P();
        playMoves([0, 1, 4, 5, 12, 13, 6, 7]); // O completes 4-5-6 (domino.test.js)
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [6, 7]);
    });

    it('a tie keeps the marker on the final domino', async function() {
        await start2P();
        playMoves([0, 4, 1, 5, 2, 6, 3, 7, 9, 13, 8, 12, 11, 15, 10, 14]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [10, 14]);
    });

    it('clicks after the game has ended do not move the marker', async function() {
        await start2P();
        playMoves([0, 1, 4, 5, 2, 3]);
        assert.strictEqual(status(), 'Player X wins!');
        playMoves([8, 9]);
        assert.strictEqual(cells()[8].textContent, '');
        assert.deepStrictEqual(marked(), [2, 3]);
    });

    it('reset clears the marker', async function() {
        await start2P();
        playMoves([0, 1, 5]);
        assert.deepStrictEqual(marked(), [0, 1]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.deepStrictEqual(marked(), []);
        playMoves([8, 9]);
        assert.deepStrictEqual(marked(), [8, 9]);
    });

    it('the computer\'s domino takes the marker in vs Computer mode', async function() {
        document.getElementById('vsComputer').click();
        await wait(50);
        playMoves([0, 1]); // X threatens 0-1-2
        assert.deepStrictEqual(marked(), [0, 1]);
        await wait(900); // computer replies after 700ms, blocking on 2-3 (domino.test.js)
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.strictEqual(cells()[3].textContent, 'O');
        assert.deepStrictEqual(marked(), [2, 3]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-domino.html');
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

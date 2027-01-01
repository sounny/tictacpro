const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-capture.html'), 'utf8');

// Tic Tac Capture now marks the most recent move, following the
// pattern Tic Tac Siege established: a .cell.last-move 2px amber
// outline in the base style, darkened to amber-700 in print, and
// restated as a 3px system Highlight outline in forced-colors mode.
// The game tracks lastMoveIndex in makeMove() — the one path every
// played mark takes, for human clicks and the computer's reply
// alike — set before the board is redrawn, and initializeGame()
// clears it, so Reset and Play again start unmarked.
// Capture-specific: unlike most variants this game does not
// recreate its cells each move — renderBoard() builds them once
// and updateDisplay() redraws them in place, toggling the
// last-move class from lastMoveIndex — and a capture flips the
// sandwiched opponent mark to the mover's colour, but the flipped
// cell does NOT take the marker: only the cell actually played
// does. A click on an occupied cell returns in handleCellClick()
// before makeMove() and never moves the marker. The winning move
// keeps the marker alongside the yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Capture — last-move marker', function() {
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

    async function play(index) {
        cells()[index].click();
        await new Promise(resolve => setTimeout(resolve, 20));
    }

    async function playMoves(moves) {
        for (const move of moves) await play(move);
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
        await play(5);
        assert.deepStrictEqual(marked(), [5]);
        await play(9);
        assert.deepStrictEqual(marked(), [9]);
        await play(6);
        assert.deepStrictEqual(marked(), [6]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await start2P();
        await play(5);
        await play(9);
        assert.deepStrictEqual(marked(), [9]);
        await play(9);
        assert.deepStrictEqual(marked(), [9]);
    });

    it('a capture flips the sandwiched mark but the marker stays on the played cell', async function() {
        await start2P();
        // X at 2 sandwiches O at 1 against X at 0: cell 1 flips to X,
        // but only the played cell 2 carries the marker.
        await playMoves([0, 1, 2]);
        assert.strictEqual(cells()[1].textContent, 'X');
        assert.ok(document.getElementById('captureBoard').textContent.includes('X has 1'));
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the computer move takes the marker in vs Computer mode', async function() {
        document.getElementById('vsComputer').click();
        await new Promise(resolve => setTimeout(resolve, 50));
        await play(0); // X corner; computer replies after 700ms
        assert.deepStrictEqual(marked(), [0]);
        await new Promise(resolve => setTimeout(resolve, 900));
        // With no win, block or capture available the computer takes
        // the first centre cell, 5 (see capture.test.js).
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        await playMoves([0, 1, 4, 2, 8, 3, 12]);
        assert.ok(document.getElementById('status').textContent.includes('Player X wins!'));
        assert.deepStrictEqual(marked(), [12]);
        assert.ok(cells()[12].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie keeps the marker on the final move', async function() {
        await start2P();
        // Full-board no-four sequence from capture.test.js.
        await playMoves([13, 5, 9, 11, 3, 12, 2, 0, 14, 8, 4, 15, 10, 1, 7, 6]);
        assert.ok(document.getElementById('status').textContent.includes("It's a Tie!"));
        assert.deepStrictEqual(marked(), [6]);
    });

    it('reset clears the marker', async function() {
        await start2P();
        await play(5);
        assert.deepStrictEqual(marked(), [5]);
        document.getElementById('resetButton').click();
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-capture.html');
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

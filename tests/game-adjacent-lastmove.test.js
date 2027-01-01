const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-adjacent.html'), 'utf8');

// Tic Tac Adjacent now marks the most recent move, following the
// pattern Tic Tac Siege established: a .cell.last-move 2px amber
// outline in the base style, darkened to amber-700 in print, and
// restated as a 3px system Highlight outline in forced-colors mode.
// The game tracks lastMoveIndex in makeMove() — the one path every
// played mark takes, human and computer alike (it mirrors the game's
// own adjacency tracker, lastMove) — updateDisplay() toggles it in
// place, renderBoard() re-applies it after a re-render, and
// initializeGame() clears it, so Reset and Play again start unmarked.
// Adjacent-specific: a click the adjacency rule rejects (not next to
// the last mark, neighbours not full) returns before makeMove() and
// never moves the marker, and neither does a click on an occupied
// cell. A free move (every neighbour of the last mark taken) moves
// the marker like any other move. The winning move keeps the marker
// alongside the yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Adjacent — last-move marker', function() {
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
    });

    afterEach(function() {
        dom.window.close();
    });

    async function start2P() {
        document.getElementById('vsPlayer').click();
        await new Promise(resolve => setTimeout(resolve, 50));
    }

    function marked() {
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index));
    }

    function cells() { return document.getElementById('gameBoard').children; }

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
        await play(4);
        assert.deepStrictEqual(marked(), [4]);
        await play(0);
        assert.deepStrictEqual(marked(), [0]);
        await play(1);
        assert.deepStrictEqual(marked(), [1]);
    });

    it('a move the adjacency rule rejects does not move the marker', async function() {
        await start2P();
        await play(0); // X corner; only 1, 3, 4 neighbour it
        assert.deepStrictEqual(marked(), [0]);
        await play(8); // O: opposite corner, not a neighbour of 0 — rejected
        assert.strictEqual(cells()[8].textContent, '');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await start2P();
        await play(4);
        assert.deepStrictEqual(marked(), [4]);
        await play(4);
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a free move (neighbours of the last mark all taken) moves the marker', async function() {
        await start2P();
        // After 1,4,3,0 the neighbours of 0 (1, 3, 4) are all full, so
        // X may play anywhere; the far corner 8 takes the marker.
        await playMoves([1, 4, 3, 0, 8]);
        assert.strictEqual(cells()[8].textContent, 'X');
        assert.deepStrictEqual(marked(), [8]);
    });

    it('the computer move takes the marker in vs Computer mode', async function() {
        const originalRandom = window.Math.random;
        window.Math.random = () => 0;
        try {
            document.getElementById('vsComputer').click();
            await new Promise(resolve => setTimeout(resolve, 50));
            await play(4); // X centre; computer replies after 700ms
            assert.deepStrictEqual(marked(), [4]);
            await new Promise(resolve => setTimeout(resolve, 900));
            // With the roll pinned to 0 the computer takes the first
            // allowed cell, 0 (a diagonal neighbour of the centre).
            assert.strictEqual(cells()[0].textContent, 'O');
            assert.deepStrictEqual(marked(), [0]);
        } finally {
            window.Math.random = originalRandom;
        }
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        // X takes the left column 0,3,6 while O plays 1,4 — every move
        // neighbours the previous one.
        await playMoves([0, 1, 3, 4, 6]);
        assert.ok(document.getElementById('status').textContent.includes('Player X wins!'));
        assert.deepStrictEqual(marked(), [6]);
        assert.ok(cells()[6].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie keeps the marker on the final move', async function() {
        await start2P();
        // Fill the board with no line, every move neighbouring the
        // last (sequence verified against a replica of the rules):
        // X O X / X O O / O X X.
        await playMoves([0, 1, 2, 4, 3, 6, 7, 5, 8]);
        assert.ok(document.getElementById('status').textContent.includes("It's a Tie!"));
        assert.deepStrictEqual(marked(), [8]);
    });

    it('reset clears the marker', async function() {
        await start2P();
        await play(4);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-adjacent.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give .cell.last-move a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

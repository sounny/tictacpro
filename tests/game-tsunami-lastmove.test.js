const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-tsunami.html'), 'utf8');

// Tic Tac Tsunami now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove(), the single path that places
// a mark for human and computer moves alike, applied by
// renderBoard() on every rebuild, and cleared by initializeGame().
// Tsunami-specific: every third move triggers a wave that pushes
// every piece one cell in the wave direction, so the marker
// follows the last-played mark through the wave — and clears when
// that mark is washed off the edge of the board. Tests pin
// Math.random to 0, so every wave goes North, as in tsunami.test.js.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Tsunami — last-move marker', function() {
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
        window.Math.random = () => 0; // every wave goes North
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        document.getElementById('vsPlayer').click();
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
    function status() { return document.getElementById('status').textContent; }
    function play(i) { cells()[i].click(); }
    // Play a move and, if it was a third move, wait out the wave
    // (50ms + 500ms of animation before the board is pushed).
    async function playAndSettle(i) { play(i); await wait(700); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves from X\'s move to O\'s move', function() {
        play(5);
        assert.deepStrictEqual(marked(), [5]);
        play(10);
        assert.deepStrictEqual(marked(), [10]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        play(5);
        play(5); // occupied: ignored
        assert.strictEqual(status(), "Player O's turn");
        assert.deepStrictEqual(marked(), [5]);
    });

    it('the marker follows the played mark through the wave', async function() {
        play(5);            // X
        play(10);           // O
        await playAndSettle(14); // X, third move: wave pushes 14 -> 10
        assert.strictEqual(cells()[10].textContent, 'X');
        assert.deepStrictEqual(marked(), [10]);
    });

    it('the marker clears when the played mark is washed off the edge', async function() {
        play(5);            // X
        play(10);           // O
        await playAndSettle(1);  // X on the north edge: wave washes it away
        assert.deepStrictEqual(marked(), []);
        // The X from cell 5 was pushed into cell 1 by the same wave,
        // but it is not the last move, so it stays unmarked.
        assert.strictEqual(cells()[1].textContent, 'X');
    });

    it('two in a row does not end the game and the marker stays on the last move', async function() {
        // X builds 4-5 after the wave (8 -> 4, 9 -> 5), O plays
        // harmless marks, then X completes 4-5-6 on move 5.
        play(8);            // X
        play(15);           // O
        await playAndSettle(9);  // X, wave: X on 4 and 5
        assert.strictEqual(status(), "Player O's turn");
        assert.deepStrictEqual(marked(), [5]);
    });

    it('X\'s winning move keeps the marker alongside its yellow highlight', async function() {
        play(8);            // X
        play(15);           // O
        await playAndSettle(9);  // X, wave leaves X on 4 and 5
        play(14);           // O
        play(6);            // X completes 4-5-6
        assert.strictEqual(status(), 'X Wins!');
        assert.deepStrictEqual(marked(), [6]);
        assert.ok(cells()[6].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('O\'s winning move is marked', async function() {
        play(15);           // X
        play(8);            // O
        await playAndSettle(13); // X, wave leaves O on 4
        play(5);            // O
        play(14);           // X
        play(6);            // O completes 4-5-6
        assert.strictEqual(status(), 'O Wins!');
        assert.deepStrictEqual(marked(), [6]);
    });

    it('clicks after the game has ended do not move the marker', async function() {
        play(8);
        play(15);
        await playAndSettle(9);
        play(14);
        play(6);            // X wins
        assert.strictEqual(status(), 'X Wins!');
        play(0);
        assert.strictEqual(cells()[0].textContent, '');
        assert.deepStrictEqual(marked(), [6]);
    });

    it('reset clears the marker', async function() {
        play(5);
        assert.deepStrictEqual(marked(), [5]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(marked(), []);
        play(2);
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the computer\'s move is marked in vs Computer mode', async function() {
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        document.getElementById('hardDiff').click(); // random 0: X starts
        play(15);           // human X in a corner
        assert.deepStrictEqual(marked(), [15]);
        await wait(1000);   // computer replies after 800ms, taking centre cell 5
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [5]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-tsunami.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-time.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-wild.html' || file === 'tic-tac-ultimate.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

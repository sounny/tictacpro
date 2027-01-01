const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-stack.html'), 'utf8');

// Tic Tac Stack now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() (the single path for human
// and computer marks), applied by updateDisplay() on every render,
// and cleared by initializeGame(). Stack-specific: stacking a mark
// on top of an opponent's mark is still a move on that cell, so the
// marker lands there; a click on a stack that is already three high
// is rejected before makeMove() and never moves the marker.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 900);
}

describe('Tic Tac Stack — last-move marker', function() {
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
        document.getElementById('vsPlayer').click();
        await wait(50);
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function cells() { return document.querySelectorAll('.cell'); }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    function status() { return document.getElementById('status').textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { for (const m of moves) play(m); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the cell just played carries the marker, and only that cell', function() {
        play(0);
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the marker moves from X\'s move to O\'s move', function() {
        play(0);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
    });

    it('stacking on top of an opponent\'s mark moves the marker to that cell', function() {
        playMoves([0, 1, 2]); // X: 0,2  O: 1; O to move, marker on 2
        assert.deepStrictEqual(marked(), [2]);
        play(0); // O buries X's mark on cell 0
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('stacking higher on your own cell keeps the marker on that cell', function() {
        playMoves([0, 1, 0]); // X stacks a second X on cell 0
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.ok(cells()[0].classList.contains('stack-2'));
        assert.deepStrictEqual(marked(), [0]);
    });

    it('a click on a stack that is already three high does not move the marker', function() {
        playMoves([0, 0, 0]); // cell 0 three high, X on top; O to move
        assert.ok(cells()[0].classList.contains('stack-3'));
        play(1); // O plays elsewhere, marker on 1
        assert.deepStrictEqual(marked(), [1]);
        play(0); // X's click on the full stack is rejected
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [1]);
    });

    it('X\'s winning move keeps the marker alongside its yellow highlight', function() {
        playMoves([0, 3, 1, 4, 2]); // X fills the top row
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a winning bury move marks the buried cell', function() {
        playMoves([0, 2, 1, 8, 2]); // X completes the top row by burying O on cell 2
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('clicks after the game has ended do not move the marker', function() {
        playMoves([0, 3, 1, 4, 2]); // X wins
        play(8);
        assert.strictEqual(cells()[8].textContent, '');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('reset clears the marker', async function() {
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(marked(), []);
        play(2);
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the computer\'s move is marked in vs Computer mode', async function() {
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0); // human X in a corner
        assert.deepStrictEqual(marked(), [0]);
        await wait(900); // computer replies after 700ms, taking the centre
        assert.strictEqual(cells()[4].textContent, 'O');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-stack.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-time.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-wild.html' || file === 'tic-tac-ultimate.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

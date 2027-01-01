const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-3d.html'), 'utf8');

// 3D Tic Tac Toe now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() (the single path for human
// and computer marks across all 27 cells of the 3x3x3 cube),
// applied in place by makeMove() and by renderBoard() on every
// render, and cleared by initializeGame(). No tie test: an
// exhaustive search (see threed.test.js) found no full board with
// no completed line, so a tie is unreachable in this variant.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 900);
}

describe('3D Tic Tac Toe — last-move marker', function() {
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
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    function status() { return document.getElementById('status').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the first move is marked, on whichever layer it lands', function() {
        play(13); // the centre of the cube, middle layer
        assert.strictEqual(cellText(13), 'X');
        assert.deepStrictEqual(marked(), [13]);
    });

    it('the marker moves to each new move', function() {
        playMoves([0, 9, 1]);
        assert.deepStrictEqual(marked(), [1]);
        play(10);
        assert.deepStrictEqual(marked(), [10]);
    });

    it('a click on an occupied cell does not move the marker', function() {
        playMoves([0, 9]);
        play(0); // occupied: ignored, still X to move
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [9]);
    });

    it('a layer-row win keeps the marker on the winning cell alongside the yellow highlight', function() {
        playMoves([0, 9, 1, 10, 2]); // X completes the top row (threed.test.js)
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('an O column win on the middle layer keeps the marker on the winning cell', function() {
        playMoves([0, 10, 2, 13, 24, 16]); // O: 10, 13, 16 (threed.test.js)
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [16]);
    });

    it('a pillar win through all three layers keeps the marker on the winning cell', function() {
        playMoves([0, 1, 9, 2, 18]); // X: 0, 9, 18 (threed.test.js)
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [18]);
    });

    it('clicks after the game has ended do not move the marker', function() {
        playMoves([0, 9, 1, 10, 2]);
        assert.strictEqual(status(), 'Player X wins!');
        play(26);
        assert.strictEqual(cellText(26), '');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('reset clears the marker', async function() {
        playMoves([0, 9]);
        assert.deepStrictEqual(marked(), [9]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(marked(), []);
        play(26);
        assert.deepStrictEqual(marked(), [26]);
    });

    it('the computer\'s move is marked in vs Computer mode', async function() {
        window.Math.random = () => 0; // X starts; the computer takes the first empty cell
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        await wait(900); // computer replies after 700ms at cell 1 (threed.test.js)
        assert.strictEqual(cellText(1), 'O');
        assert.deepStrictEqual(marked(), [1]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-3d.html');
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

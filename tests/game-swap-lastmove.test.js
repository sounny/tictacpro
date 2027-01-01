const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-swap.html'), 'utf8');

// Tic Tac Swap now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() (which updates the cell in
// place) and by the swap path in handleCellClick(), applied by
// renderBoard() on every rebuild, and cleared by initializeGame().
// Swap-specific: a swap is the player's move, so completing a swap
// moves the marker to the second selected cell — the cell that
// receives the first piece's mark. Merely selecting the first
// piece, or cancelling the swap, does not move the marker.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Swap — last-move marker', function() {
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
    function doSwap(first, second) {
        document.getElementById('swapButton').click();
        play(first);
        play(second);
    }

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

    it('clicking an occupied cell does not move the marker', function() {
        play(0);
        play(0); // occupied: ignored
        assert.strictEqual(status(), "Player O's turn");
        assert.deepStrictEqual(marked(), [0]);
    });

    it('selecting the first swap piece does not move the marker, completing the swap does', function() {
        playMoves([0, 3, 1]); // X at 0,1; O at 3; O to move, marker on 1
        assert.deepStrictEqual(marked(), [1]);
        document.getElementById('swapButton').click();
        play(0); // first piece selected only
        assert.deepStrictEqual(marked(), [1]);
        play(3); // swap completes: cell 3 receives X, cell 0 receives O
        assert.strictEqual(cells()[3].textContent, 'X');
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [3]);
        assert.strictEqual(status(), "Player X's turn");
    });

    it('a swap into an empty cell marks that destination cell', function() {
        playMoves([0, 3, 1, 4]); // X: 0,1  O: 3,4; X to move
        doSwap(1, 2); // X's mark moves 1 -> 2 (no line: 1 is now empty)
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.strictEqual(cells()[1].textContent, '');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('cancelling a swap does not move the marker', function() {
        playMoves([0, 3]);
        document.getElementById('swapButton').click(); // enter swap mode
        document.getElementById('swapButton').click(); // cancel before selecting
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [3]);
    });

    it('X\'s winning move keeps the marker alongside its yellow highlight', function() {
        playMoves([0, 3, 1, 4, 2]); // X fills 0,1,2
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a winning swap marks the destination cell', function() {
        playMoves([0, 3, 1, 4, 5, 6]); // X has 0,1,5; O has 3,4,6; X to move
        doSwap(5, 2); // X's mark moves 5 -> 2, completing 0,1,2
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
        window.Math.random = () => 0; // computer is O, human X starts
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
        const block = forcedColorsBlock('tic-tac-swap.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-time.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-wild.html' || file === 'tic-tac-ultimate.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

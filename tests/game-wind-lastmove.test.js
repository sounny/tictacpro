const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-wind.html'), 'utf8');

// Tic Tac Wind now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove(), the single path that places
// a mark for human and computer moves alike, applied by
// renderBoard() on every rebuild, and cleared by
// initializeGame(). Wind-specific: every move is followed by a
// gust that rotates one row, so the marker follows the mark just
// played through the gust — if the gust rotates the played mark's
// own row, the marker lands where that mark lands, not on the
// cell that was clicked.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Wind — last-move marker', function() {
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
    // Play a move with the gust pinned, as in wind.test.js: the
    // gust consumes the first two Math.random values after a move —
    // one picks the row, the next the direction.
    function playWith(i, row, direction) {
        const rowValue = [0, 0.34, 0.67][row];
        const dirValue = direction === 'left' ? 0.1 : 0.9;
        const queue = [rowValue, dirValue];
        window.Math.random = () => (queue.length ? queue.shift() : 0);
        cells()[i].click();
    }
    function playMovesWith(moves) {
        for (const [i, row, direction] of moves) playWith(i, row, direction);
    }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker follows the played mark through a gust on its own row', function() {
        playWith(0, 0, 'left'); // X at 0, row 0 rotates left so X lands at 2
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.deepStrictEqual(marked(), [2]);
        playWith(0, 0, 'right'); // O at 0, row 0 rotates right: O lands at 1, X at 2 moves to 0
        assert.strictEqual(cells()[1].textContent, 'O');
        assert.deepStrictEqual(marked(), [1]);
    });

    it('the marker stays on the clicked cell when the gust hits another row', function() {
        playWith(4, 0, 'left'); // centre mark, gust on empty row 0
        assert.deepStrictEqual(marked(), [4]);
        playWith(8, 0, 'left'); // O at 8, gust elsewhere
        assert.deepStrictEqual(marked(), [8]);
    });

    it('the marker is on the played mark, not a mark the gust shifted into place', function() {
        // Verified against a replica: X stays at 0 (gust on empty
        // row 2), then O plays 1 and the row-0 gust moves O to 0
        // and X to 2 — the marker is on O at 0.
        playMovesWith([[0, 2, 'left'], [1, 0, 'left']]);
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicking a cell a mark gusted into does not move the marker', function() {
        playWith(0, 0, 'left'); // X gusts into 2
        playWith(2, 0, 'left'); // occupied after the gust: ignored
        assert.strictEqual(status(), "Player O's turn");
        assert.deepStrictEqual(marked(), [2]);
    });

    it('two in a row does not end the game and the marker stays on the last move', function() {
        playMovesWith([[0, 2, 'left'], [3, 2, 'left'], [1, 2, 'left']]);
        assert.strictEqual(status(), "Player O's turn");
        assert.deepStrictEqual(marked(), [1]);
    });

    it("X's winning move keeps the marker alongside its yellow highlight", function() {
        // Gusts pinned to the empty bottom row, so marks stay put.
        playMovesWith([[0, 2, 'left'], [3, 2, 'left'], [1, 2, 'left'], [4, 2, 'left'], [2, 2, 'left']]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it("O's winning move is marked where the gust leaves it", function() {
        // Verified against a replica: O plays 8, the row-2 gust
        // rotates it to 7, completing the bottom row there.
        playMovesWith([[0, 0, 'left'], [6, 2, 'left'], [1, 0, 'left'], [7, 2, 'left'], [3, 1, 'left'], [8, 2, 'left']]);
        assert.strictEqual(status(), 'Player O wins!');
        assert.strictEqual(cells()[7].textContent, 'O');
        assert.deepStrictEqual(marked(), [7]);
    });

    it('clicks after the game has ended do not move the marker', function() {
        playMovesWith([[0, 2, 'left'], [3, 2, 'left'], [1, 2, 'left'], [4, 2, 'left'], [2, 2, 'left']]);
        assert.strictEqual(status(), 'Player X wins!');
        playWith(8, 2, 'left');
        assert.strictEqual(cells()[8].textContent, '');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('a tie leaves the marker on the final move, where the gust leaves it', function() {
        // Full-board sequence verified in wind.test.js; the final
        // X at 8 is gusted right on row 2 to cell 6.
        playMovesWith([
            [0, 0, 'left'], [0, 0, 'left'], [0, 0, 'left'],
            [3, 0, 'left'], [4, 0, 'left'], [5, 0, 'left'],
            [6, 0, 'right'], [7, 1, 'right'], [8, 2, 'right']
        ]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [6]);
    });

    it('reset clears the marker', function() {
        playMovesWith([[0, 2, 'left'], [4, 2, 'left']]);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        playWith(0, 0, 'left');
        assert.deepStrictEqual(marked(), [2]);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // X starts; gusts pick row 0, left
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        cells()[4].click(); // human centre; gust on empty row 0
        assert.deepStrictEqual(marked(), [4]);
        await wait(900); // computer replies after 700ms
        // Computer takes corner 0; the row-0 gust rotates its O to 2.
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-wind.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-wild.html' || file === 'tic-tac-ultimate.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

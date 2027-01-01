const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-teleport.html'), 'utf8');

// Tic Tac Teleport now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() (the single path for human
// and computer marks), applied by renderBoard() on every render,
// and cleared by initializeGame(). Teleport-specific: after each
// move a random piece teleports — if the teleported piece is the
// mark just played, the marker follows it to its new cell; if a
// different piece teleports, the marker stays on the played cell.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 900);
}

describe('Tic Tac Teleport — last-move marker', function() {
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
    function cells() { return document.getElementById('gameBoard').children; }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    function status() { return document.getElementById('status').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function play(i) { cells()[i].click(); }

    // Same technique as teleport.test.js: the teleport draws two
    // Math.random() values per move, and the queue is re-armed
    // immediately before each click because the Tailwind CDN also
    // calls Math.random asynchronously between moves.
    let randomQueue = [];
    function playWith(i, values) {
        randomQueue = values.slice();
        window.Math.random = () => (randomQueue.length ? randomQueue.shift() : 0);
        play(i);
    }
    function playMovesWith(sequence) {
        for (const [i, values] of sequence) playWith(i, values);
    }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker follows the just-played mark when it teleports', function() {
        // X plays the centre; the teleport moves that X to cell 0.
        playWith(4, [0.5, 0.0625]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(4), '');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the marker stays on the played cell when a different piece teleports', function() {
        // X plays 0 and teleports to 1 (marker follows to 1). O plays
        // 2, and the teleport moves X's piece from 1 back to 0; O's
        // own piece was not teleported, so the marker is on 2.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]]]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(2), 'O');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the marker moves from X\'s move to O\'s move when neither teleports', function() {
        // X plays 4 and teleports to 0. O replays the vacated centre;
        // that move's teleport carries X from 0 to 1, so O stays on 4.
        playMovesWith([[4, [0.5, 0.0625]], [4, [0.25, 0.0714]]]);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(1), 'X');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a click on an occupied cell does not move the marker', function() {
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]]]); // X on 0, O on 2, marker on 2
        play(0); // Occupied, so nothing happens and no teleport fires.
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [2]);
    });

    it('a teleport-completed win keeps the marker on the teleported winning cell', function() {
        // X's last mark lands on 5 with no line; the teleport carries
        // it to 6, completing the 0-3-6 column (sequence from
        // teleport.test.js).
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.9, 0.375]]]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.strictEqual(cellText(6), 'X');
        assert.deepStrictEqual(marked(), [6]);
        assert.ok(cells()[6].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('when a teleport hands the opponent the win, the marker stays on the played cell', function() {
        // O plays 7, but the teleport moves an X piece from 5 to 0,
        // completing X's 0-3-6 column on O's turn (sequence from
        // teleport.test.js). The played mark (O on 7) did not move.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.1, 0.375]], [7, [0.5833, 0.1667]]]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.strictEqual(cellText(7), 'O');
        assert.deepStrictEqual(marked(), [7]);
    });

    it('a win that stands after an opponent piece teleports keeps the marker on the winning cell', function() {
        // X plays 6 to complete the 0-3-6 column; the teleport moves
        // O's piece from 2 to 1, leaving the line and marker intact.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [6, [0.3, 0.125]]]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [6]);
    });

    it('clicks after the game has ended do not move the marker', function() {
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.9, 0.375]]]);
        assert.strictEqual(status(), 'Player X wins!');
        play(8);
        assert.strictEqual(cellText(8), '');
        assert.deepStrictEqual(marked(), [6]);
    });

    it('the final move of a tie carries the marker (no teleport fires on a full board)', function() {
        // Tie sequence from teleport.test.js: the last move fills
        // the board, so there is no empty cell to teleport into.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.1, 0.125]], [6, [0.25, 0.1667]], [8, [0.7857, 0.25]], [7, [0.4375, 0.5]], [3, []]]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [3]);
    });

    it('reset clears the marker', async function() {
        playWith(4, [0.5, 0.0625]);
        assert.deepStrictEqual(marked(), [0]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(marked(), []);
        playWith(4, [0.5, 0.0625]);
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the computer\'s move is marked in vs Computer mode', async function() {
        window.Math.random = () => 0; // X starts; teleports take the first occupied/empty cells
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(4); // X plays the centre; the teleport (random 0) carries it to cell 0
        assert.strictEqual(cellText(0), 'X');
        assert.deepStrictEqual(marked(), [0]);
        await wait(900); // computer replies after 700ms, taking the centre;
        // its teleport moves X from 0 to 1, so O stays on 4
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(1), 'X');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-teleport.html');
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

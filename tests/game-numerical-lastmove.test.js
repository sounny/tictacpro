const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'numerical-tic-tac-toe.html'), 'utf8');

// Numerical Tic-Tac-Toe now marks the most recent move, following
// the pattern Tic Tac Siege established: a last-move 2px amber
// outline in the base style, darkened to amber-700 in print, and
// restated as a 3px system Highlight outline in forced-colors
// mode. lastMoveIndex is set at the top of makeMove() — the single
// path for human and computer placements — applied by
// renderBoard() (which rebuilds the cells on every move), and
// cleared by initializeGame(). Numerical-specific: a move only
// reaches makeMove() after the prompt loop accepts an available
// number, so a cancelled prompt or an occupied cell never moves
// the marker, and the computer's win/block simulations (which
// write board cells directly, without makeMove) never move it
// either — only the computer's actual placement does.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Numerical Tic-Tac-Toe — last-move marker', function() {
    this.timeout(20000);
    let dom;
    let window;
    let document;
    let promptQueue;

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
        // The game asks for each number via prompt(); feed it from a
        // queue. An empty queue returns null, i.e. a cancelled prompt.
        promptQueue = [];
        window.prompt = () => promptQueue.length ? promptQueue.shift() : null;
        window.alert = () => {};
        document.getElementById('vsPlayer').click();
        await new Promise(r => setTimeout(r, 50));
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    function cells() { return document.getElementById('gameBoard').children; }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function status() { return document.getElementById('status').textContent; }
    function play(cell, number) {
        promptQueue.push(String(number));
        cells()[cell].click();
    }
    function playMoves(moves) { for (const [cell, number] of moves) play(cell, number); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each placed number', function() {
        play(4, 5);
        assert.deepStrictEqual(marked(), [4]);
        play(0, 9);
        assert.deepStrictEqual(marked(), [0]);
        play(8, 1);
        assert.deepStrictEqual(marked(), [8]);
    });

    it('a cancelled prompt places nothing and does not move the marker', function() {
        play(4, 5);
        cells()[2].click(); // empty prompt queue: prompt() returns null (cancelled)
        assert.strictEqual(cells()[2].textContent, '');
        assert.ok(status().includes("Player O's turn"));
        assert.deepStrictEqual(marked(), [4]);
    });

    it('an invalid number re-prompts, and the marker lands only on the accepted placement', function() {
        play(4, 5); // X uses 5
        promptQueue.push('5', '3'); // 5 is already used: re-prompt, then 3 is accepted
        cells()[0].click();
        assert.strictEqual(cells()[0].textContent, '3');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicking an occupied cell does not move the marker and asks no question', function() {
        play(0, 8);
        promptQueue.push('1');
        cells()[0].click(); // occupied cells carry no click listener
        assert.strictEqual(promptQueue.length, 1, 'prompt should not be asked for an occupied cell');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the winning move keeps the marker alongside its yellow highlight', function() {
        // X: 8@0, 2@1, 5@2 (8+2+5=15); O: 1@3, 3@4
        playMoves([[0, 8], [3, 1], [1, 2], [4, 3], [2, 5]]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final move', function() {
        // Verified no-line-sums-to-15 full board (see numerical.test.js).
        playMoves([[0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [5, 5], [6, 6], [7, 7], [8, 8]]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [8]);
    });

    it('reset clears the marker', function() {
        play(4, 5);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(4, 5);
        assert.deepStrictEqual(marked(), [4]);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // computer takes the centre with the first available number
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0, 8); // X takes a corner with 8
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[4].textContent, '1', 'computer takes the centre with number 1');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('numerical-tic-tac-toe.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-steal.html'), 'utf8');

// Tic Tac Steal now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() and in stealMove() (the two
// paths that change the board, for human and computer alike),
// re-applied by renderBoard() and toggled in place by
// updateDisplay(), and cleared by initializeGame(). Steal-specific:
// pressing Steal only arms the steal and never moves the marker,
// and neither do the clicks a steal rejects (own mark or empty
// cell) — only the flipped cell itself takes the marker; the
// computer's steal simulations flip marks back and forth without
// moving it, only its actual steal or placement does; and a winning
// steal keeps the marker alongside its yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

describe('Tic Tac Steal — last-move marker', function() {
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
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function steal() { document.getElementById('stealButton').click(); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the first placed mark is marked, and the marker moves with each move', function() {
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        playMoves([0, 4]);
        play(0); // occupied: ignored, still X's turn
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [4]);
    });

    it('arming a steal does not move the marker, and neither do the clicks it rejects', function() {
        playMoves([0, 4]); // X corner, O centre; marker on 4
        steal(); // X arms the steal: nothing is placed or flipped yet
        assert.deepStrictEqual(marked(), [4]);
        play(0); // X's own mark: rejected, steal stays armed
        assert.deepStrictEqual(marked(), [4]);
        play(8); // empty cell: rejected too
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a successful steal marks the flipped cell', function() {
        playMoves([0, 4]);
        steal();
        play(4); // X flips O's centre mark to X
        assert.strictEqual(cells()[4].textContent, 'X');
        assert.deepStrictEqual(marked(), [4]);
        play(1); // O plays normally and takes the marker
        assert.deepStrictEqual(marked(), [1]);
    });

    it('a winning steal keeps the marker on the stolen cell alongside its yellow highlight', function() {
        // Verified in steal.test.js: X steals the top-row blocker.
        playMoves([0, 2, 1, 3]);
        steal();
        play(2); // X steals cell 2 and completes 0-1-2
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a normal win keeps the marker on the winning move', function() {
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('a tie leaves the marker on the final move', function() {
        playMoves([0, 1, 2, 4, 3, 5, 8, 6, 7]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [7]);
    });

    it('reset clears the marker', function() {
        playMoves([0, 4]);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(8);
        assert.deepStrictEqual(marked(), [8]);
    });

    it("the computer's placed move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0;
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0); // X corner
        await wait(900); // computer replies after 700ms, taking the centre
        assert.strictEqual(cells()[4].textContent, 'O');
        assert.deepStrictEqual(marked(), [4]);
    });

    it("the computer's winning steal is marked on the stolen cell", async function() {
        window.Math.random = () => 0;
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0); // X corner; computer takes the centre 4
        await wait(900);
        play(1); // X threatens the top row; computer blocks on 2
        await wait(900);
        assert.strictEqual(cells()[2].textContent, 'O');
        play(6); // X corner: now flipping 6 gives O the 2-4-6 diagonal
        await wait(900); // computer steals 6 instead of placing, and wins
        assert.strictEqual(cells()[6].textContent, 'O');
        assert.strictEqual(status(), 'Computer (O) wins!');
        assert.deepStrictEqual(marked(), [6]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-steal.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

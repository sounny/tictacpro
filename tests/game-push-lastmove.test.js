const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-push.html'), 'utf8');

// Tic Tac Push now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() — the single path for human
// and computer moves — on the cell the player placed on, before
// applyPush() runs, so the marker stays on the placed cell even
// when the move shoves an opponent piece: the pushed piece's new
// cell gains nothing, and the cell it was pushed from gains
// nothing. renderBoard() (called after every push) applies the
// class when the board is rebuilt, makeMove() toggles it in
// place, and initializeGame() clears it. The computer's
// win/block simulations write the board directly and never move
// the marker; only its actual placement does.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Push — last-move marker', function() {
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

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each move when nothing is pushed', function() {
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(2);
        assert.deepStrictEqual(marked(), [2]);
        play(6);
        assert.deepStrictEqual(marked(), [6]);
    });

    it('a push marks the placed cell, not the cell the pushed piece lands on', function() {
        // Verified in push.test.js: X at 0, O takes the centre,
        // X plays 3 and O is pushed 4 -> 5.
        playMoves([0, 4, 3]);
        assert.strictEqual(cells()[3].textContent, 'X');
        assert.strictEqual(cells()[4].textContent, '');
        assert.strictEqual(cells()[5].textContent, 'O');
        assert.deepStrictEqual(marked(), [3]);
    });

    it('a corner move pushing two pieces marks only the corner played', function() {
        // Verified in push.test.js: O ends up on 1 and 3; X plays
        // the corner 0 and pushes both: 1 -> 2 and 3 -> 6.
        playMoves([8, 1, 5, 3, 0]);
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.strictEqual(cells()[6].textContent, 'O');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        play(0);
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        assert.strictEqual(status(), "Player O's turn");
    });

    it('the winning move keeps the marker alongside its yellow highlight', function() {
        // Verified in push.test.js: X completes the 0-4-8 diagonal.
        playMoves([0, 1, 4, 2, 8]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [8]);
        assert.ok(cells()[8].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final move', function() {
        // Verified no-line full board (see push.test.js).
        playMoves([0, 1, 2, 3, 4, 6, 5, 8, 7]);
        assert.strictEqual(status(), "It's a Tie!");
        assert.deepStrictEqual(marked(), [7]);
    });

    it('reset clears the marker', function() {
        playMoves([0, 4, 3]);
        assert.deepStrictEqual(marked(), [3]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        window.Math.random = () => 0; // X starts
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0); // X takes a corner; no push (nothing adjacent)
        await wait(900); // computer replies after 700ms, taking the centre
        assert.strictEqual(cells()[4].textContent, 'O', 'computer takes the centre');
        assert.deepStrictEqual(marked(), [4]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-push.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-loot.html'), 'utf8');

// Tic Tac Loot now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() (so human and computer moves
// both count, and a Blast that removes an older opponent mark does
// not move it), renderBoard()/updateDisplay() toggle the class, and
// initializeGame() clears it. Loot-specific: the marker coexists
// with the Guard ring (an inset box-shadow, not an outline), and
// the winning move keeps it because the win is checked before the
// loot on the winning cell resolves. With Math.random pinned to 0
// the loot shuffle puts Surge on cell 1, Blast on cell 2 and Guard
// on cell 3 (as in tests/loot.test.js).
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Loot — last-move marker', function() {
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
        window.Math.random = () => 0;
        document.getElementById('vsPlayer').click();
        await new Promise(r => setTimeout(r, 50));
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    function cells() { return document.querySelectorAll('#gameBoard .cell'); }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(i => play(i)); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the first move is marked, and the marker moves with each move', function() {
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(8);
        assert.deepStrictEqual(marked(), [8]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        playMoves([0, 4]);
        play(0);
        assert.ok(document.getElementById('status').textContent.includes("Player X's turn"));
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a Blast keeps the marker on the claiming cell, not the blasted cell', function() {
        playMoves([0, 4, 2]); // X claims Blast on 2, removing O's mark at 4
        assert.strictEqual(cells()[4].textContent, '');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the marker coexists with the Guard ring on a guarded mark', function() {
        play(3); // Guard cell
        assert.ok(cells()[3].classList.contains('guarded'), 'guarded ring present');
        assert.deepStrictEqual(marked(), [3]);
    });

    it('the winning move keeps the marker alongside its yellow highlight', function() {
        // X at 1 surges and moves again at 2, completing the top row;
        // the Blast on cell 2 never fires because the game is over.
        playMoves([0, 4, 1, 2]);
        assert.ok(document.getElementById('status').textContent.includes('Player X wins'));
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('reset clears the marker', async function() {
        playMoves([0, 4]);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(marked(), []);
        play(7);
        assert.deepStrictEqual(marked(), [7]);
    });

    it("the computer's move is marked in vs Computer mode", async function() {
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        await wait(900); // computer claims Blast on cell 2, blasting the mark at 0
        assert.strictEqual(cells()[2].textContent, 'O');
        assert.strictEqual(cells()[0].textContent, '');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-loot.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-duel.html'), 'utf8');

// Tic Tac Duel now marks the most recent round, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode. Duel is
// simultaneous: both marks of a round land together in
// processRound(), so the marker is a PAIR — lastMoveIndices holds
// both cells of the last resolved round, renderBoard() re-applies
// the class, and initializeGame() clears it. Duel-specific: a
// secret first choice places nothing and never marks; a collision
// (both players pick the same cell) places nothing and leaves the
// previous round's pair marked; a click on an occupied cell is
// rejected in handleCellClick() before any selection and never
// moves the marker; and a winning round keeps both markers, the
// winning cell alongside its yellow highlight.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Duel — last-move marker', function() {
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

    function cells() { return document.querySelectorAll('.cell'); }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function play(i) { cells()[i].click(); }
    function playRound(p1, p2) { play(p1); play(p2); }
    function playRounds(rounds) { rounds.forEach(([a, b]) => playRound(a, b)); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first round resolves', function() {
        assert.deepStrictEqual(marked(), []);
        play(0); // Player 1's secret choice only: nothing placed yet
        assert.deepStrictEqual(marked(), []);
    });

    it('both marks of a round are marked, and the pair moves with each round', function() {
        playRound(0, 3);
        assert.deepStrictEqual(marked(), [0, 3]);
        playRound(1, 4);
        assert.deepStrictEqual(marked(), [1, 4]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        playRound(0, 3);
        play(0); // occupied: Player 1's choice is not spent
        assert.deepStrictEqual(marked(), [0, 3]);
        play(1); // a valid secret choice still places nothing yet
        assert.deepStrictEqual(marked(), [0, 3]);
    });

    it('a collision places nothing and leaves the previous pair marked', function() {
        playRound(0, 3);
        assert.deepStrictEqual(marked(), [0, 3]);
        playRound(4, 4); // both choose the center: no marks placed
        assert.strictEqual(cells()[4].textContent, '');
        assert.deepStrictEqual(marked(), [0, 3]);
    });

    it('a collision in the first round leaves the board unmarked', function() {
        playRound(4, 4);
        assert.deepStrictEqual(marked(), []);
    });

    it('the winning round keeps both markers, the winning cell with its highlight', function() {
        playRounds([[0, 3], [1, 4], [2, 6]]); // X completes 0,1,2
        assert.strictEqual(document.getElementById('status').textContent, 'Player 1 (X) wins!');
        assert.deepStrictEqual(marked(), [2, 6]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a Player 2 win keeps both markers of the final round', function() {
        playRounds([[0, 3], [1, 4], [6, 5]]); // O completes 3,4,5
        assert.strictEqual(document.getElementById('status').textContent, 'Player 2 (O) wins!');
        assert.deepStrictEqual(marked(), [5, 6]);
    });

    it('reset clears the marker', function() {
        playRound(0, 3);
        assert.deepStrictEqual(marked(), [0, 3]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        playRound(4, 8);
        assert.deepStrictEqual(marked(), [4, 8]);
    });

    it('the computer round is marked as a pair in vs Computer mode', async function() {
        document.getElementById('changeModeButton').click();
        window.Math.random = () => 0; // computer takes the first available cell
        document.getElementById('vsComputer').click();
        await wait(50);
        play(1);
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[1].textContent, 'X');
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [0, 1]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-duel.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

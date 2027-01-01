const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-quantum.html'), 'utf8');

// Tic Tac Quantum — last-move marker (Siege pattern): a .cell.last-move
// 2px amber outline in the base style, darkened to amber-700 in print,
// and restated as a 3px system Highlight outline in forced-colors mode.
// Quantum is a two-cell game, so the marker is a pair: lastMoveCells
// holds both cells of the pair placed by the most recent completed move
// (set only in makeQuantumMove(), the one path every placed pair takes,
// for human clicks and the computer's reply alike). Selecting or
// deselecting the first cell of a pair places nothing and never moves
// the marker. When the pair that just moved collapses, its mark becomes
// real only in the kept cell, so collapsePair() narrows the marker to
// that cell alone; a collapse of an older pair never steals it.
// initializeGame() clears the marker. Tests pin Math.random to 0, so a
// collapse always keeps the pair's FIRST selected cell (the same pin
// quantum.test.js uses); the win sequences are the ones pre-verified
// there, with the marker positions probed against the real game.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Quantum — last-move marker', function() {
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
        // Collapse always keeps the pair's first cell.
        window.Math.random = () => 0;
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

    async function start2P() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function marked() {
        return [...document.querySelectorAll('.cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }

    function cells() { return document.querySelectorAll('.cell'); }
    function cellText(i) { return cells()[i].textContent; }
    function status() { return document.getElementById('status').textContent; }
    // A quantum move is two clicks; cells are re-queried per click
    // because renderBoard() rebuilds the board after a completed move.
    function playPair(a, b) { cells()[a].click(); cells()[b].click(); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', async function() {
        await start2P();
        assert.deepStrictEqual(marked(), []);
    });

    it('selecting the first cell of a pair marks nothing', async function() {
        await start2P();
        cells()[0].click();
        assert.ok(cells()[0].classList.contains('ring-yellow-400'), 'the selection ring still shows');
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(status(), "Player X's turn");
    });

    it('deselecting the first cell marks nothing either', async function() {
        await start2P();
        cells()[0].click();
        cells()[0].click();
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(cellText(0), '');
    });

    it('a completed pair marks both of its cells', async function() {
        await start2P();
        playPair(0, 1);
        assert.deepStrictEqual(marked(), [0, 1]);
        assert.strictEqual(cellText(0), 'X1');
        assert.strictEqual(cellText(1), 'X1');
    });

    it('the marker moves to both cells of each new pair', async function() {
        await start2P();
        playPair(0, 1);
        assert.deepStrictEqual(marked(), [0, 1]);
        playPair(3, 4);
        assert.deepStrictEqual(marked(), [3, 4]);
        playPair(6, 8);
        assert.deepStrictEqual(marked(), [6, 8]);
    });

    it('when the pair that just moved collapses, the marker narrows to its kept cell', async function() {
        await start2P();
        playPair(0, 1); // X1 on 0, 1
        playPair(1, 2); // O2 shares cell 1: X1 collapses to 0, O2 to 1
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(cellText(2), '');
        // Only the last pair's kept cell is marked — not cell 0, where
        // the older X pair collapsed on the same move.
        assert.deepStrictEqual(marked(), [1]);
    });

    it('a collapse mid-game narrows the marker the same way', async function() {
        await start2P();
        playPair(8, 6);
        assert.deepStrictEqual(marked(), [6, 8]);
        playPair(3, 7);
        playPair(4, 0);
        assert.deepStrictEqual(marked(), [0, 4]);
        playPair(2, 6); // O4 shares cell 6 with X1 and collapses onto 2
        assert.strictEqual(cellText(2), 'O');
        assert.deepStrictEqual(marked(), [2]);
    });

    it('clicking a collapsed cell does not move the marker or start a selection', async function() {
        await start2P();
        playPair(0, 1);
        playPair(1, 2); // collapses to X on 0, O on 1; marker on 1
        cells()[0].click(); // real mark: ignored
        assert.deepStrictEqual(marked(), [1]);
        assert.strictEqual(status(), "Player X's turn");
        playPair(3, 4); // X can still move elsewhere
        assert.deepStrictEqual(marked(), [3, 4]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        // X main-diagonal win sequence from quantum.test.js; the final
        // pair (0, 5) collapses X onto 0, completing 0-4-8.
        [[8, 6], [3, 7], [4, 0], [2, 6], [3, 7], [1, 7], [4, 0], [0, 6], [0, 5]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [0]);
        assert.ok(cells()[0].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('an O win keeps the marker on the kept cell of O\'s final pair', async function() {
        await start2P();
        // O main-diagonal win sequence from quantum.test.js.
        [[1, 0], [4, 3], [3, 2], [7, 0], [8, 0], [8, 6], [0, 6], [0, 6]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(status(), 'Player O wins!');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicks after the game has ended do not move the marker', async function() {
        await start2P();
        [[1, 0], [4, 3], [3, 2], [7, 0], [8, 0], [8, 6], [0, 6], [0, 6]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(status(), 'Player O wins!');
        playPair(5, 2);
        assert.deepStrictEqual(marked(), [0]);
        assert.strictEqual(status(), 'Player O wins!');
    });

    it('reset clears the marker', async function() {
        await start2P();
        playPair(0, 1);
        assert.deepStrictEqual(marked(), [0, 1]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.deepStrictEqual(marked(), []);
        playPair(5, 6);
        assert.deepStrictEqual(marked(), [5, 6]);
    });

    it('the computer\'s pair takes the marker in vs Computer mode', async function() {
        this.timeout(15000);
        // Same repeating 0.4 / 0.5 draws as quantum.test.js: whoever
        // starts, the computer's two picks are cells 3 and 4.
        const draws = [0.4, 0.5];
        let drawIndex = 0;
        window.Math.random = () => draws[(drawIndex++) % draws.length];
        document.getElementById('vsComputer').click();
        await wait(900); // if the computer starts, it moves after 600ms
        const computerPairPlaced = [3, 4].every(i => cellText(i).startsWith('O'));
        if (computerPairPlaced) {
            assert.deepStrictEqual(marked(), [3, 4]);
        } else {
            playPair(0, 1);
            assert.deepStrictEqual(marked(), [0, 1]);
            await wait(900);
            assert.ok([3, 4].every(i => cellText(i).startsWith('O')), 'computer pair landed on 3 and 4');
            assert.deepStrictEqual(marked(), [3, 4]);
        }
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base .cell.last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-quantum.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give .cell.last-move a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

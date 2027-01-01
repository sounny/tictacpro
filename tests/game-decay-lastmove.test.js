const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-decay.html'), 'utf8');

// Tic Tac Decay now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode. Decay's
// cells carry no .cell class (they are the #gameBoard > div
// children), so every rule is written against that selector. The
// game tracks lastMoveIndex in both move paths — handleCellClick()
// for human marks and handleAIMove() for the computer's reply —
// and initializeGame() clears it, so Reset and Play again start
// unmarked. A click on an occupied cell returns in
// handleCellClick() before any placement and never moves the
// marker. Decay-specific: when a player's fourth mark decays their
// oldest mark (after the 500ms fade-out), the decayed cell is
// cleared of the class too and lastMoveIndex is dropped if it ever
// pointed there; the marker itself sits on the newest mark, so a
// decay never takes it. The winning move keeps the marker
// alongside the emerald highlight. No tie test: each player holds
// at most 3 marks, so the board can never fill and a tie is
// unreachable (the same reason decay.test.js has none).
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = page.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return page.slice(start, end);
}

describe('Tic Tac Decay — last-move marker', function() {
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
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

    async function start2P() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function cells() { return document.getElementById('gameBoard').children; }

    function marked() {
        return [...document.querySelectorAll('#gameBoard > div.last-move')]
            .map(cell => Number(cell.dataset.index));
    }

    function play(index) { cells()[index].click(); }

    function playMoves(moves) { moves.forEach(play); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', async function() {
        await start2P();
        assert.deepStrictEqual(marked(), []);
    });

    it('the first mark is marked, and the marker moves with each move', async function() {
        await start2P();
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(1);
        assert.deepStrictEqual(marked(), [1]);
    });

    it('clicking an occupied cell does not move the marker', async function() {
        await start2P();
        play(0);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        play(0);
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a decay removes the oldest mark but never the marker on the newest mark', async function() {
        await start2P();
        // X: 0,1,5 then a 4th at 7 decays 0; O: 3,4,6. No line completes.
        playMoves([0, 3, 1, 4, 5, 6, 7]);
        assert.deepStrictEqual(marked(), [7]);
        await wait(650); // decay removal lands after the 500ms fade-out
        assert.strictEqual(cells()[0].textContent, '', 'oldest X mark at 0 should have decayed');
        assert.deepStrictEqual(marked(), [7]);
    });

    it('a decayed cell takes the marker when it is played again', async function() {
        await start2P();
        // X: 0,1,5 then a 4th at 7 decays 0; O: 3,4,2 (no line through 0).
        playMoves([0, 3, 1, 4, 5, 2, 7]);
        await wait(650);
        assert.strictEqual(cells()[0].textContent, '');
        play(0); // O takes the freed cell
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the computer move takes the marker in vs Computer mode', async function() {
        window.Math.random = () => 0; // computer takes the first available cell
        document.getElementById('vsComputer').click();
        await wait(50);
        play(4);
        assert.deepStrictEqual(marked(), [4]);
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cells()[0].textContent, 'O');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('the winning move keeps the marker alongside the winning highlight', async function() {
        await start2P();
        playMoves([0, 3, 1, 4, 2]); // X fills 0,1,2
        assert.strictEqual(document.getElementById('statusArea').textContent, 'Game Over: Player X Wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-emerald-600'),
            'winning cell keeps its emerald highlight');
    });

    it('reset clears the marker', async function() {
        await start2P();
        play(0);
        assert.deepStrictEqual(marked(), [0]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/#gameBoard > div\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main #gameBoard > div\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-decay.html');
        assert.ok(/#gameBoard > div\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Portal, Push, Pass, Poison, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-slide.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-echo.html' || file === 'tic-tac-orbit.html' || file === 'tic-tac-portal.html'|| file === 'tic-tac-push.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-trivia.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

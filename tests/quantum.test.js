const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-quantum.html'), 'utf8');

// Quantum mechanic: a move selects TWO cells and places a quantum
// mark of the current player in both (shown as e.g. "X1" — the letter
// plus the pair id). Quantum marks do not count toward a win. When a
// cell ends up holding more than one quantum mark, every pair in that
// cell collapses: each pair's mark becomes real in one of its two
// cells (chosen by Math.random) and is removed from the other. Only
// collapsed (real) marks count toward a win. Clicking a cell holding
// a real mark does nothing.
//
// Tests pin Math.random to 0, so a collapse always keeps the pair's
// FIRST selected cell. All move sequences were verified against the
// real game. No tie test: a tie needs all nine cells collapsed with
// no line, and 200k random playouts of a replica produced none, so
// no verified tie sequence exists.
//
// This suite also covers a bug fix made in the same run: the game
// called updateStatus() but never defined it, so every move threw a
// ReferenceError and the status line never updated. updateStatus()
// now reports the current player's turn like the other variants.
describe('Tic Tac Quantum Game Logic', function() {
    this.timeout(10000);
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        this.timeout(10000);
        dom = new JSDOM(html, {
            runScripts: "dangerously",
            // No subresource loading: game logic is inline, and fetching the
            // Tailwind/fonts CDNs made hooks time out on slow networks.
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

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }
    function cells() { return document.querySelectorAll('.cell'); }
    function cellText(i) { return cells()[i].textContent; }
    function boardText() { return Array.from(cells()).map(c => c.textContent); }
    function statusText() { return document.getElementById('status').textContent; }
    // A quantum move is two clicks: first cell, then second cell.
    // Cells are re-queried for every click because renderBoard()
    // rebuilds the board after each completed move.
    function playPair(a, b) { cells()[a].click(); cells()[b].click(); }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should only select on the first click and deselect on a second click of the same cell', async function() {
        await select2PlayerMode();
        cells()[0].click();
        // Selected (highlighted) but no mark placed and no turn spent.
        assert.strictEqual(cells()[0].classList.contains('ring-yellow-400'), true);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(statusText(), "Player X's turn");
        cells()[0].click();
        assert.strictEqual(cells()[0].classList.contains('ring-yellow-400'), false);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should place a quantum mark in both selected cells and switch players', async function() {
        await select2PlayerMode();
        playPair(0, 1);
        assert.strictEqual(cellText(0), 'X1');
        assert.strictEqual(cellText(1), 'X1');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should give each pair the next id and alternate players', async function() {
        await select2PlayerMode();
        playPair(0, 1); // X, pair 1
        playPair(3, 4); // O, pair 2
        assert.strictEqual(cellText(3), 'O2');
        assert.strictEqual(cellText(4), 'O2');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not win with quantum marks in a row until they collapse', async function() {
        await select2PlayerMode();
        playPair(0, 1); // X quantum on 0, 1
        playPair(3, 4); // O quantum on 3, 4
        playPair(2, 5); // X quantum on 2, 5 — X now spans the top row
        assert.strictEqual(cellText(0), 'X1');
        assert.strictEqual(cellText(2), 'X3');
        // No collapse happened, so no win: the game continues.
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should collapse every pair sharing a cell, keeping the first cell when Math.random is 0', async function() {
        await select2PlayerMode();
        playPair(0, 1); // X1 on 0, 1
        playPair(1, 2); // O2 on 1, 2 — cell 1 now holds X1 and O2
        // Both pairs collapse onto their first cells: X1 -> 0, O2 -> 1.
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow selecting a cell that holds a collapsed mark', async function() {
        await select2PlayerMode();
        playPair(0, 1);
        playPair(1, 2); // collapses to X on 0, O on 1
        cells()[0].click(); // real mark: ignored, does not start a selection
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player X's turn");
        playPair(3, 4); // X can still move elsewhere; pair id kept counting
        assert.strictEqual(cellText(3), 'X3');
        assert.strictEqual(cellText(4), 'X3');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with the main diagonal once the marks collapse', async function() {
        await select2PlayerMode();
        // Verified sequence (Math.random pinned to 0): the final pair
        // collapses X onto 0, completing 0-4-8.
        [[8, 6], [3, 7], [4, 0], [2, 6], [3, 7], [1, 7], [4, 0], [0, 6], [0, 5]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(cellText(8), 'X');
    });

    it('should let O win with the main diagonal once the marks collapse', async function() {
        await select2PlayerMode();
        [[1, 0], [4, 3], [3, 2], [7, 0], [8, 0], [8, 6], [0, 6], [0, 6]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(8), 'O');
    });

    it('should ignore clicks after the game has ended', async function() {
        await select2PlayerMode();
        [[1, 0], [4, 3], [3, 2], [7, 0], [8, 0], [8, 6], [0, 6], [0, 6]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(statusText(), 'Player O wins!');
        const before = boardText();
        playPair(5, 2); // empty / quantum cells, but the game is over
        assert.deepStrictEqual(boardText(), before);
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should reset the board, the turn and the pair ids', async function() {
        await select2PlayerMode();
        playPair(0, 1);
        playPair(1, 2); // collapse: X on 0, O on 1
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        playPair(5, 6);
        assert.strictEqual(cellText(5), 'X1'); // pair ids restart at 1
        assert.strictEqual(cellText(6), 'X1');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply with a computer quantum pair in vs Computer mode', async function() {
        this.timeout(15000);
        // Repeating 0.4 / 0.5 draws: whoever starts, the computer's two
        // picks are cells 3 and 4 (in some order) — both empty, so its
        // pair never triggers a collapse and the reply is deterministic
        // even if another draw is consumed in between.
        const draws = [0.4, 0.5];
        let drawIndex = 0;
        window.Math.random = () => draws[(drawIndex++) % draws.length];
        document.getElementById('vsComputer').click();
        await wait(900); // if the computer starts, it moves after 600ms
        const computerPairPlaced = [3, 4].every(i => cellText(i).startsWith('O'));
        if (computerPairPlaced) {
            // The computer (O) started and placed its pair on 3 and 4.
            assert.strictEqual(statusText(), "Player X's turn");
        } else {
            // Player X starts: make a move and wait for the reply.
            assert.strictEqual(statusText(), "Player X's turn");
            playPair(0, 1);
            await wait(900);
            assert.strictEqual(cellText(3).startsWith('O'), true);
            assert.strictEqual(cellText(4).startsWith('O'), true);
            assert.strictEqual(cellText(3), cellText(4)); // same pair id
            assert.strictEqual(statusText(), "Player X's turn");
        }
    });
});

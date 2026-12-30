const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-bridge.html'), 'utf8');

// Tic Tac Bridge: there are no winning lines. On the 4x4 board X
// wins by building one connected chain of X marks from the left
// edge to the right edge, and O wins by connecting the top edge to
// the bottom edge. Marks connect orthogonally only, never
// diagonally. The win, tie, block and computer-win sequences below
// were pre-verified against a Python replica of the bridge logic
// (BFS bridge path plus the 0-1 BFS bridge distance the status
// line and the computer's build heuristic both use).
describe('Tic Tac Bridge Game Logic', function() {
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        dom = new JSDOM(html, {
            runScripts: "dangerously",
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
        dom.window.close();
    });

    async function wait(ms = 0) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    async function selectVsComputerMode() {
        document.getElementById('vsComputer').click();
        await wait(50);
    }

    function playMoves(moves) {
        for (const move of moves) {
            document.querySelectorAll('.cell')[move].click();
        }
    }

    function cell(i) { return document.querySelectorAll('.cell')[i].textContent; }
    function cellEl(i) { return document.querySelectorAll('.cell')[i]; }
    function bridgeText() { return document.getElementById('bridgeBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function marked() {
        return [...document.querySelectorAll('.cell.last-move')].map(c => Number(c.dataset.index));
    }

    it('should initialize a 4x4 board four marks from a bridge for both sides', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual(bridgeText(), 'Bridge: X needs 4 · O needs 4 · Marks: X 0 · O 0');
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(cellEl(0).getAttribute('aria-label'), 'Cell 1, empty, left edge and top edge');
        assert.strictEqual(cellEl(5).getAttribute('aria-label'), 'Cell 6, empty');
        assert.strictEqual(cellEl(7).getAttribute('aria-label'), 'Cell 8, empty, right edge');
    });

    it('a mark on the left edge brings X one step closer to a bridge', async function() {
        await select2PlayerMode();
        playMoves([4]);
        assert.strictEqual(cell(4), 'X');
        assert.deepStrictEqual(marked(), [4]);
        assert.strictEqual(bridgeText(), 'Bridge: X needs 3 · O needs 4 · Marks: X 1 · O 0');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('diagonal marks do not connect, so a diagonal chain is not a bridge', async function() {
        await select2PlayerMode();
        // X builds the main diagonal 0-5-10-15 while O fills the
        // bottom row; neither side has an orthogonal connection
        // across the board, so play continues.
        playMoves([0, 12, 5, 13, 10, 14, 15]);
        assert.strictEqual(cell(15), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
        assert.strictEqual(document.getElementById('messageModal').style.display === 'flex', false);
    });

    it('clicking an occupied cell is ignored', async function() {
        await select2PlayerMode();
        playMoves([4, 4, 0, 0]);
        assert.strictEqual(cell(4), 'X');
        assert.strictEqual(cell(0), 'O');
        assert.strictEqual(bridgeText(), 'Bridge: X needs 3 · O needs 4 · Marks: X 1 · O 1');
    });

    it('X wins by connecting the left edge to the right edge along a row', async function() {
        await select2PlayerMode();
        playMoves([4, 0, 5, 1, 6, 2, 7]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [7]);
        for (const i of [4, 5, 6, 7]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
        // The completed X row also seals O off from the bottom edge.
        assert.strictEqual(bridgeText(), 'Bridge: X needs 0 · O needs blocked · Marks: X 4 · O 3');
    });

    it('O wins by connecting the top edge to the bottom edge along a column', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3, 5, 12, 9, 15, 13]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        for (const i of [1, 5, 9, 13]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
        assert.strictEqual(bridgeText(), 'Bridge: X needs blocked · O needs 0 · Marks: X 4 · O 4');
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([4, 0, 5, 1, 6, 2, 7]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([8]);
        assert.strictEqual(cell(8), '');
    });

    it('a full checkerboard is a tie: neither side ever connects orthogonally', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 3, 5, 4, 7, 6, 8, 9, 10, 11, 13, 12, 15, 14]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [14]);
        assert.strictEqual(bridgeText(), 'Bridge: X needs blocked · O needs blocked · Marks: X 8 · O 8');
    });

    it('reset clears the board, the distances and the last-move marker', async function() {
        await select2PlayerMode();
        playMoves([4, 0]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual([...document.querySelectorAll('.cell')].every(c => c.textContent === ''), true);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(bridgeText(), 'Bridge: X needs 4 · O needs 4 · Marks: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode returns to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('vs Computer: the computer builds toward its own bridge first', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([5]);
        await wait(900);
        // Cell 6 is the computer's most central step toward a
        // top-to-bottom bridge that also crowds X's row.
        assert.strictEqual(cell(6), 'O');
        assert.deepStrictEqual(marked(), [6]);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer blocks the human completing bridge cell', async function() {
        this.timeout(8000);
        await selectVsComputerMode();
        playMoves([12]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        playMoves([13]);
        await wait(900);
        assert.strictEqual(cell(6), 'O');
        playMoves([14]);
        await wait(900);
        // X's bottom row 12-13-14 needs only cell 15 to reach the
        // right edge, so the computer takes it.
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer completes its own bridge down a column', async function() {
        this.timeout(10000);
        await selectVsComputerMode();
        playMoves([5]);
        await wait(900);
        assert.strictEqual(cell(6), 'O');
        playMoves([9]);
        await wait(900);
        assert.strictEqual(cell(10), 'O');
        playMoves([13]);
        await wait(900);
        assert.strictEqual(cell(14), 'O');
        playMoves([0]);
        await wait(900);
        // Cell 2 completes the computer's 2-6-10-14 column bridge.
        assert.strictEqual(cell(2), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
    });
});

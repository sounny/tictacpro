const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-rook.html'), 'utf8');

// Tic Tac Rook: on the 4x4 board a player's first mark lands
// anywhere; every later mark must share a row or a column with
// that player's own previous mark, like a rook sliding across the
// board, and three in a row wins. If no free cell shares that row
// or column, the player may play on any free cell (a fallback that
// keeps the game from soft-locking). The win, tie, block and
// computer-win sequences below were pre-verified against a Python
// replica of the rook logic.
describe('Tic Tac Rook Game Logic', function() {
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
    function rookText() { return document.getElementById('rookBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function legalCells() {
        return [...document.querySelectorAll('.cell.legal')].map(c => Number(c.dataset.index));
    }
    function marked() {
        return [...document.querySelectorAll('.cell.last-move')].map(c => Number(c.dataset.index));
    }

    it('should initialize a 4x4 board with every cell a legal first move', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual(rookText(), 'Rook moves: 16 · Marks: X 0 · O 0');
        assert.strictEqual(legalCells().length, 16);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('a first mark lands anywhere and the opponent may also seed anywhere', async function() {
        await select2PlayerMode();
        playMoves([5]);
        assert.strictEqual(cell(5), 'X');
        assert.deepStrictEqual(marked(), [5]);
        assert.strictEqual(rookText(), 'Rook moves: 15 · Marks: X 1 · O 0');
        assert.strictEqual(legalCells().length, 15);
        playMoves([15]);
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('later marks must share a row or column with the player\'s own previous mark', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        // X's previous mark is cell 5 (row 1, column 1), so exactly the
        // free cells in row 1 and column 1 are legal.
        assert.deepStrictEqual(legalCells(), [1, 4, 6, 7, 9, 13]);
        assert.strictEqual(rookText(), 'Rook moves: 6 · Marks: X 1 · O 1');
        assert.strictEqual(cellEl(1).getAttribute('aria-label'), 'Cell 2, empty, legal rook move');
        assert.strictEqual(cellEl(0).getAttribute('aria-label'), 'Cell 1, empty');
    });

    it('a click off the rook lines is ignored and does not move the marker', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        playMoves([3]);
        assert.strictEqual(cell(3), '');
        assert.deepStrictEqual(marked(), [15]);
        assert.strictEqual(rookText(), 'Rook moves: 6 · Marks: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('clicking an occupied cell is ignored', async function() {
        await select2PlayerMode();
        playMoves([5, 5, 15, 15]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(rookText(), 'Rook moves: 6 · Marks: X 1 · O 1');
    });

    it('X wins a row built by sliding along it', async function() {
        await select2PlayerMode();
        playMoves([5, 15, 6, 14, 4]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [4]);
        for (const i of [4, 5, 6]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
        assert.strictEqual(rookText(), 'Rook moves: 0 · Marks: X 3 · O 2');
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([5, 15, 6, 14, 4]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([7]);
        assert.strictEqual(cell(7), '');
    });

    it('a full board with no line is a tie', async function() {
        await select2PlayerMode();
        playMoves([5, 15, 1, 13, 3, 9, 7, 8, 4, 0, 12, 2, 14, 6, 10]);
        // Only cell 11 is free; it shares column 3 with O's previous
        // mark on cell 3, so it is O's one legal rook move.
        assert.strictEqual(rookText(), 'Rook moves: 1 · Marks: X 8 · O 7');
        assert.deepStrictEqual(legalCells(), [11]);
        playMoves([11]);
        assert.strictEqual(cell(11), 'O');
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.strictEqual(rookText(), 'Rook moves: 0 · Marks: X 8 · O 8');
    });

    it('reset clears the board, the legal hints and the last-move marker', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual([...document.querySelectorAll('.cell')].every(c => c.textContent === ''), true);
        assert.strictEqual(legalCells().length, 16);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(rookText(), 'Rook moves: 16 · Marks: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode returns to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('vs Computer: the computer seeds the centre first', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        assert.deepStrictEqual(marked(), [5]);
        assert.strictEqual(rookText(), 'Rook moves: 6 · Marks: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer blocks the human winning rook move', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        playMoves([2]);
        await wait(900);
        // X threatened cell 1 (completing 0-1-2) and cell 1 sits in
        // the computer's column from its centre mark, so it blocks.
        assert.strictEqual(cell(1), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer slides its rook into a win', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        playMoves([1]);
        await wait(900);
        assert.strictEqual(cell(6), 'O');
        playMoves([3]);
        await wait(900);
        // Cell 4 completes the computer's 4-5-6 row.
        assert.strictEqual(cell(4), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
    });
});

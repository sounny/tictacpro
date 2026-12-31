const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-bishop.html'), 'utf8');

// Tic Tac Bishop: on the 4x4 board a player's first mark lands
// anywhere; every later mark must sit on one of the two diagonals
// through that player's own previous mark, like a bishop gliding
// across the board, and three in a row wins. If no free cell sits
// on either diagonal, the player may play on any free cell (a
// fallback that keeps the game from soft-locking). The win, tie,
// boxed-in, block and computer-win sequences below were
// pre-verified against a Python replica of the bishop logic.
describe('Tic Tac Bishop Game Logic', function() {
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
    function bishopText() { return document.getElementById('bishopBoard').textContent; }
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
        assert.strictEqual(bishopText(), 'Bishop moves: 16 · Marks: X 0 · O 0');
        assert.strictEqual(legalCells().length, 16);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('a first mark lands anywhere and the opponent may also seed anywhere', async function() {
        await select2PlayerMode();
        playMoves([5]);
        assert.strictEqual(cell(5), 'X');
        assert.deepStrictEqual(marked(), [5]);
        assert.strictEqual(bishopText(), 'Bishop moves: 15 · Marks: X 1 · O 0');
        assert.strictEqual(legalCells().length, 15);
        playMoves([15]);
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('later marks must sit on a diagonal through the player\'s own previous mark', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        // X's previous mark is cell 5 (row 1, column 1), so exactly
        // the free cells on its two diagonals are legal; cell 15 is
        // on a diagonal too but O already holds it.
        assert.deepStrictEqual(legalCells(), [0, 2, 8, 10]);
        assert.strictEqual(bishopText(), 'Bishop moves: 4 · Marks: X 1 · O 1');
        assert.strictEqual(cellEl(0).getAttribute('aria-label'), 'Cell 1, empty, legal bishop move');
        assert.strictEqual(cellEl(1).getAttribute('aria-label'), 'Cell 2, empty');
    });

    it('a click off the diagonals is ignored and does not move the marker', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        playMoves([3]);
        assert.strictEqual(cell(3), '');
        assert.deepStrictEqual(marked(), [15]);
        assert.strictEqual(bishopText(), 'Bishop moves: 4 · Marks: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('clicking an occupied cell is ignored', async function() {
        await select2PlayerMode();
        playMoves([5, 5, 15, 15]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(bishopText(), 'Bishop moves: 4 · Marks: X 1 · O 1');
    });

    it('X wins on the anti-diagonal built by gliding along it', async function() {
        await select2PlayerMode();
        playMoves([10, 2, 13, 8, 7]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [7]);
        for (const i of [7, 10, 13]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
        assert.strictEqual(bishopText(), 'Bishop moves: 0 · Marks: X 3 · O 2');
    });

    it('O wins on a diagonal of its own', async function() {
        await select2PlayerMode();
        playMoves([13, 6, 7, 3, 2, 12, 5, 9]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        for (const i of [3, 6, 9]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([10, 2, 13, 8, 7]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([0]);
        assert.strictEqual(cell(0), '');
    });

    it('a boxed-in bishop may play anywhere: every diagonal cell taken frees the move', async function() {
        await select2PlayerMode();
        // O's last mark is the corner cell 0, whose only diagonal
        // cells (5, 10, 15) are all occupied, so O's legal moves
        // fall back to every free cell.
        playMoves([2, 5, 8, 15, 13, 0, 10]);
        assert.strictEqual(bishopText(), 'Bishop moves: 9 · Marks: X 4 · O 3');
        assert.deepStrictEqual(legalCells(), [1, 3, 4, 6, 7, 9, 11, 12, 14]);
        playMoves([1]);
        assert.strictEqual(cell(1), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('a full board with no three in a row is a tie', async function() {
        await select2PlayerMode();
        playMoves([12, 4, 9, 1, 14, 6, 11, 3, 5, 15, 0, 10, 7, 13, 2, 8]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [8]);
        assert.strictEqual(bishopText(), 'Bishop moves: 0 · Marks: X 8 · O 8');
    });

    it('reset clears the board, the counts and the last-move marker', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual([...document.querySelectorAll('.cell')].every(c => c.textContent === ''), true);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(bishopText(), 'Bishop moves: 16 · Marks: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode returns to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('vs Computer: the computer answers along its own diagonals first', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([5]);
        await wait(900);
        assert.strictEqual(cell(6), 'O');
        assert.deepStrictEqual(marked(), [6]);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer blocks the human completing diagonal cell', async function() {
        this.timeout(8000);
        await selectVsComputerMode();
        playMoves([7]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        playMoves([13]);
        await wait(900);
        // X's marks 7 and 13 need only cell 10 to complete the
        // anti-diagonal, and cell 10 sits on a diagonal through
        // the computer's own last mark, so the computer takes it.
        assert.strictEqual(cell(10), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer completes its own diagonal three', async function() {
        this.timeout(10000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        playMoves([10]);
        await wait(900);
        assert.strictEqual(cell(8), 'O');
        playMoves([7]);
        await wait(900);
        // Cell 2 completes the computer's 2-5-8 anti-diagonal.
        assert.strictEqual(cell(2), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
    });
});

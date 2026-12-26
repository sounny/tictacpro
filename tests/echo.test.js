const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-echo.html'), 'utf8');

// Tic Tac Echo: every mark placed on the 4x4 board also places an
// echo of the same mark on the opposite cell (index 15 - i, the
// board rotated 180 degrees) when that cell is empty; three in a
// row wins. The win, loss and tie sequences below were pre-verified
// against a Python replica of the echo logic.
describe('Tic Tac Echo Game Logic', function() {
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
    function echoText() { return document.getElementById('echoBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }

    it('should initialize a 4x4 board with all cells free', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual(echoText(), 'Free cells: 16 · Marks: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('a move places the mark and its echo on the opposite cell', async function() {
        await select2PlayerMode();
        playMoves([0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(15), 'X');
        assert.strictEqual(cellEl(15).classList.contains('echoed'), true);
        assert.strictEqual(cellEl(0).classList.contains('last-move'), true);
        assert.strictEqual(cellEl(15).classList.contains('last-move'), true);
        assert.strictEqual(echoText(), 'Free cells: 14 · Marks: X 2 · O 0');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('the echo pairs every cell with the one rotated 180 degrees', async function() {
        await select2PlayerMode();
        playMoves([5]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(cell(10), 'X');
        playMoves([3]);
        assert.strictEqual(cell(3), 'O');
        assert.strictEqual(cell(12), 'O');
        assert.strictEqual(echoText(), 'Free cells: 12 · Marks: X 2 · O 2');
    });

    it('clicking an occupied cell, including an echo cell, is ignored', async function() {
        await select2PlayerMode();
        playMoves([0, 15, 0]);
        assert.strictEqual(cell(15), 'X');
        assert.strictEqual(echoText(), 'Free cells: 14 · Marks: X 2 · O 0');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('two in a row does not end the game', async function() {
        await select2PlayerMode();
        playMoves([8, 13]);
        assert.strictEqual(statusText().includes('wins'), false);
        assert.strictEqual(document.getElementById('messageModal').style.display === 'flex', false);
    });

    it('X wins a column completed with the help of echoes', async function() {
        await select2PlayerMode();
        playMoves([8, 13, 4, 15, 3]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.strictEqual(cell(12), 'X');
        for (const i of [3, 7, 11]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('O wins an anti-diagonal completed with the help of echoes', async function() {
        await select2PlayerMode();
        playMoves([13, 12, 0, 11, 7, 9]);
        assert.strictEqual(statusText(), 'Player O wins!');
        for (const i of [6, 9, 12]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('a full board with no line is a tie', async function() {
        await select2PlayerMode();
        playMoves([0, 2, 8, 3, 1, 5, 6, 11]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(echoText(), 'Free cells: 0 · Marks: X 8 · O 8');
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([8, 13, 4, 15, 3]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([1]);
        assert.strictEqual(cell(1), '');
        assert.strictEqual(cell(14), '');
    });

    it('reset clears the board, the echo marker and the last-move marker', async function() {
        await select2PlayerMode();
        playMoves([0, 1]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual([...document.querySelectorAll('.cell')].every(c => c.textContent === ''), true);
        assert.strictEqual(document.querySelectorAll('.cell.echoed').length, 0);
        assert.strictEqual(document.querySelectorAll('.cell.last-move').length, 0);
        assert.strictEqual(echoText(), 'Free cells: 16 · Marks: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode returns to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('vs Computer: the computer takes a central echo pair first', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        assert.strictEqual(cell(10), 'O');
        assert.strictEqual(echoText(), 'Free cells: 12 · Marks: X 2 · O 2');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer blocks the human winning echo', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        playMoves([1]);
        await wait(900);
        // X threatened cell 2 (completing 0-1-2, echoing to 13);
        // the computer covers both cells of that pair.
        assert.strictEqual(cell(2), 'O');
        assert.strictEqual(cell(13), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

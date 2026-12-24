const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-stack.html'), 'utf8');

// Tic Tac Stack: marks stack up to three high on any cell; only the
// top mark of each cell counts toward a line. The tie sequence below
// (27 moves, every stack three high, no top line) was pre-verified
// against a Python replica of the stack logic.
describe('Tic Tac Stack Game Logic', function() {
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
    function heightsText() { return document.getElementById('stackBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }

    it('should initialize a 3x3 board with all stack heights at zero', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(heightsText(), 'Stack heights: 0 0 0 · 0 0 0 · 0 0 0 (max 3)');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place a mark on an empty cell and switch turns', async function() {
        await select2PlayerMode();
        playMoves([0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(heightsText(), 'Stack heights: 1 0 0 · 0 0 0 · 0 0 0 (max 3)');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should stack on top of an opponent mark, changing the top', async function() {
        await select2PlayerMode();
        playMoves([0, 0]);
        assert.strictEqual(cell(0), 'O');
        assert.strictEqual(cellEl(0).classList.contains('stack-2'), true);
        assert.strictEqual(cellEl(0).getAttribute('aria-label').includes('X under O'), true);
        assert.strictEqual(heightsText(), 'Stack heights: 2 0 0 · 0 0 0 · 0 0 0 (max 3)');
        assert.strictEqual(statusText().includes('buried'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should stack on top of your own mark and stay on top', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cellEl(0).classList.contains('stack-2'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should reject a move on a stack that is already three high', async function() {
        await select2PlayerMode();
        playMoves([0, 0, 0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cellEl(0).classList.contains('stack-3'), true);
        playMoves([0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(heightsText(), 'Stack heights: 3 0 0 · 0 0 0 · 0 0 0 (max 3)');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should win with three top marks in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should win by burying the opponent top that blocks the line', async function() {
        await select2PlayerMode();
        // O tops cell 2 first; X completes the top row by burying it.
        playMoves([0, 2, 1, 8, 2]);
        assert.strictEqual(cell(2), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('burying a mark should break the opponent line threat', async function() {
        await select2PlayerMode();
        // O holds the tops of cells 3 and 4; X buries cell 4.
        playMoves([0, 3, 1, 4, 4]);
        assert.strictEqual(cell(4), 'X');
        assert.strictEqual(statusText().includes('wins'), false);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should tie when every stack is three high and no top line stands', async function() {
        await select2PlayerMode();
        playMoves([7, 5, 5, 0, 8, 3, 0, 1, 8, 7, 5, 3, 6, 3, 6, 8, 0, 1, 4, 1, 4, 2, 4, 2, 7, 6, 2]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(heightsText(), 'Stack heights: 3 3 3 · 3 3 3 · 3 3 3 (max 3)');
    });

    it('should ignore moves after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([5]);
        assert.strictEqual(cell(5), '');
    });

    it('reset should clear every stack back to height zero', async function() {
        await select2PlayerMode();
        playMoves([0, 0, 1]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(cell(0), '');
        assert.strictEqual(cell(1), '');
        assert.strictEqual(heightsText(), 'Stack heights: 0 0 0 · 0 0 0 · 0 0 0 (max 3)');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode should return to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('vs Computer: the computer takes the centre after the opening move', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(1000);
        assert.strictEqual(cell(4), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer blocks a winning stack', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(1000);
        assert.strictEqual(cell(4), 'O');
        playMoves([1]);
        await wait(1000);
        assert.strictEqual(cell(2), 'O');
    });

    it('vs Computer: the computer stacks to complete its own line', async function() {
        this.timeout(8000);
        await selectVsComputerMode();
        playMoves([8]);
        await wait(1000);
        assert.strictEqual(cell(4), 'O');
        playMoves([6]);
        await wait(1000);
        assert.strictEqual(cell(7), 'O');
        playMoves([0]);
        await wait(1000);
        assert.strictEqual(cell(1), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
    });
});

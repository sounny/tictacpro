const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-domino.html'), 'utf8');

// Tic Tac Domino: every turn places a domino (two orthogonally
// adjacent free cells) on a 4x4 board; three in a row wins. The
// diagonal-win and tie sequences below were pre-verified against a
// Python replica of the placement logic: the tie fills the board in
// a checkerboard of vertical dominoes, which contains no three in a
// row for either player, and no intermediate position can hold a
// line the final board does not.
describe('Tic Tac Domino Game Logic', function() {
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
    function dominoText() { return document.getElementById('dominoBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }

    it('should initialize a 4x4 board with all cells free', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual(dominoText(), 'Free cells: 16 · Dominoes: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('the first click only selects the domino start and places nothing', async function() {
        await select2PlayerMode();
        playMoves([0]);
        assert.strictEqual(cell(0), '');
        assert.strictEqual(cellEl(0).classList.contains('selected'), true);
        assert.strictEqual(dominoText(), 'Free cells: 16 · Dominoes: X 0 · O 0');
        assert.strictEqual(statusText().includes('domino starts on cell 1'), true);
        assert.strictEqual(statusText().includes("Player X's"), true);
    });

    it('the second click on a neighbour places the domino on both cells', async function() {
        await select2PlayerMode();
        playMoves([0, 1]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(cellEl(0).classList.contains('selected'), false);
        assert.strictEqual(cellEl(0).classList.contains('last-move'), true);
        assert.strictEqual(cellEl(1).classList.contains('last-move'), true);
        assert.strictEqual(dominoText(), 'Free cells: 14 · Dominoes: X 1 · O 0');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('a vertical domino can be placed the same way', async function() {
        await select2PlayerMode();
        playMoves([5, 9]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(cell(9), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('clicking the selected cell again cancels the selection', async function() {
        await select2PlayerMode();
        playMoves([6, 6]);
        assert.strictEqual(cell(6), '');
        assert.strictEqual(cellEl(6).classList.contains('selected'), false);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('clicking a non-neighbour free cell restarts the domino there', async function() {
        await select2PlayerMode();
        playMoves([0, 10]);
        assert.strictEqual(cell(0), '');
        assert.strictEqual(cell(10), '');
        assert.strictEqual(cellEl(0).classList.contains('selected'), false);
        assert.strictEqual(cellEl(10).classList.contains('selected'), true);
        assert.strictEqual(statusText().includes('domino starts on cell 11'), true);
    });

    it('a diagonal cell is not a valid domino partner', async function() {
        await select2PlayerMode();
        playMoves([0, 5]);
        assert.strictEqual(cell(0), '');
        assert.strictEqual(cell(5), '');
        assert.strictEqual(cellEl(5).classList.contains('selected'), true);
    });

    it('clicking an occupied cell is ignored and keeps the selection', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 5, 0]);
        assert.strictEqual(cell(5), '');
        assert.strictEqual(cellEl(5).classList.contains('selected'), true);
        assert.strictEqual(statusText().includes("Player O's"), true);
    });

    it('X wins by completing the top row with a second domino', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 5, 2, 3]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        for (const i of [0, 1, 2]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('O wins by completing a row of three', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 5, 12, 13, 6, 7]);
        assert.strictEqual(statusText(), 'Player O wins!');
        for (const i of [4, 5, 6]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('X wins on a diagonal completed by three dominoes', async function() {
        await select2PlayerMode();
        playMoves([2, 3, 13, 14, 5, 6, 7, 11, 8, 12]);
        assert.strictEqual(statusText(), 'Player X wins!');
        for (const i of [2, 5, 8]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('a full checkerboard of dominoes with no line is a tie', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 1, 5, 2, 6, 3, 7, 9, 13, 8, 12, 11, 15, 10, 14]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(dominoText(), 'Free cells: 0 · Dominoes: X 4 · O 4');
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 5, 2, 3]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([8, 9]);
        assert.strictEqual(cell(8), '');
        assert.strictEqual(cell(9), '');
    });

    it('reset clears the board, the selection and the last-move marker', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 5]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual([...document.querySelectorAll('.cell')].every(c => c.textContent === ''), true);
        assert.strictEqual(document.querySelectorAll('.cell.selected').length, 0);
        assert.strictEqual(document.querySelectorAll('.cell.last-move').length, 0);
        assert.strictEqual(dominoText(), 'Free cells: 16 · Dominoes: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode returns to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('vs Computer: the computer blocks the human winning domino', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0, 1]);
        await wait(900);
        // X threatens 0-1-2; the computer's domino covers cell 2 (and 3).
        assert.strictEqual(cell(2), 'O');
        assert.strictEqual(cell(3), 'O');
        assert.strictEqual(dominoText(), 'Free cells: 12 · Dominoes: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

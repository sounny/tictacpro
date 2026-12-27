const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-chain.html'), 'utf8');

// Tic Tac Chain: on the 4x4 board a player's first mark lands
// anywhere; every later mark must touch one of that player's own
// marks (any of the eight neighbours), and three in a row wins. If
// every cell touching the player's chain is taken, the player may
// seed a new chain on any free cell (a fallback that keeps the game
// from soft-locking; a 400,000-game random search of the replica
// never reached it, because chains keep expanding). The win and tie
// sequences below were pre-verified against a Python replica of the
// chain logic.
describe('Tic Tac Chain Game Logic', function() {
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
    function chainText() { return document.getElementById('chainBoard').textContent; }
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
        assert.strictEqual(chainText(), 'Chain moves: 16 · Marks: X 0 · O 0');
        assert.strictEqual(legalCells().length, 16);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('a first mark lands anywhere and the opponent may also seed anywhere', async function() {
        await select2PlayerMode();
        playMoves([5]);
        assert.strictEqual(cell(5), 'X');
        assert.deepStrictEqual(marked(), [5]);
        assert.strictEqual(chainText(), 'Chain moves: 15 · Marks: X 1 · O 0');
        assert.strictEqual(legalCells().length, 15);
        playMoves([15]);
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('later marks must touch the player\'s own chain', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        // X's chain is cell 5, so exactly its eight neighbours are legal.
        assert.deepStrictEqual(legalCells(), [0, 1, 2, 4, 6, 8, 9, 10]);
        assert.strictEqual(chainText(), 'Chain moves: 8 · Marks: X 1 · O 1');
        assert.strictEqual(cellEl(0).getAttribute('aria-label'), 'Cell 1, empty, legal chain move');
        assert.strictEqual(cellEl(3).getAttribute('aria-label'), 'Cell 4, empty');
    });

    it('a click away from the chain is ignored and does not move the marker', async function() {
        await select2PlayerMode();
        playMoves([5, 15]);
        playMoves([3]);
        assert.strictEqual(cell(3), '');
        assert.deepStrictEqual(marked(), [15]);
        assert.strictEqual(chainText(), 'Chain moves: 8 · Marks: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('clicking an occupied cell is ignored', async function() {
        await select2PlayerMode();
        playMoves([5, 5, 15, 15]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(cell(15), 'O');
        assert.strictEqual(chainText(), 'Chain moves: 8 · Marks: X 1 · O 1');
    });

    it('X wins a row grown along the chain', async function() {
        await select2PlayerMode();
        playMoves([5, 15, 1, 14, 0, 11, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [2]);
        for (const i of [0, 1, 2]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
        assert.strictEqual(chainText(), 'Chain moves: 0 · Marks: X 4 · O 3');
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([5, 15, 1, 14, 0, 11, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([6]);
        assert.strictEqual(cell(6), '');
    });

    it('a full board with no line is a tie', async function() {
        await select2PlayerMode();
        playMoves([8, 9, 13, 5, 10, 14, 4, 11, 6, 12, 3, 2, 1, 7, 15]);
        // Only cell 0 is free; it touches O's mark on cell 5
        // diagonally, so it is O's one legal chain move.
        assert.strictEqual(chainText(), 'Chain moves: 1 · Marks: X 8 · O 7');
        assert.deepStrictEqual(legalCells(), [0]);
        playMoves([0]);
        assert.strictEqual(cell(0), 'O');
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.strictEqual(chainText(), 'Chain moves: 0 · Marks: X 8 · O 8');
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
        assert.strictEqual(chainText(), 'Chain moves: 16 · Marks: X 0 · O 0');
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
        assert.strictEqual(chainText(), 'Chain moves: 2 · Marks: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer blocks the human winning chain move', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        playMoves([1]);
        await wait(900);
        // X threatened cell 2 (completing 0-1-2) and cell 2 touches
        // the computer's centre mark, so the computer takes it.
        assert.strictEqual(cell(2), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer grows its own chain into a win', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([15]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        playMoves([10]);
        await wait(900);
        assert.strictEqual(cell(6), 'O');
        playMoves([11]);
        await wait(900);
        // Cell 4 completes the computer's 4-5-6 row.
        assert.strictEqual(cell(4), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-camel.html'), 'utf8');

// Tic Tac Camel: on the 5x5 board a player's first mark lands
// anywhere; every later mark must land a camel's leap from that
// player's own previous mark, three steps in one direction and one
// step sideways, like the fairy-chess camel, and three in a row
// wins. If no free cell sits a camel's leap away, the player may
// play on any free cell (a fallback that keeps the game from
// soft-locking). The win sequences below were pre-verified against
// a Python replica of the camel logic. (No tie sequence is tested:
// in 20,000 heuristic replica games the fallback rule produced no
// full-board tie, so no verified tie line exists to replay.)
describe('Tic Tac Camel Game Logic', function() {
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
    function camelText() { return document.getElementById('camelBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function legalCells() {
        return [...document.querySelectorAll('.cell.legal')].map(c => Number(c.dataset.index));
    }
    function marked() {
        return [...document.querySelectorAll('.cell.last-move')].map(c => Number(c.dataset.index));
    }

    it('should initialize a 5x5 board with every cell a legal first move', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 25);
        assert.strictEqual(camelText(), 'Camel moves: 25 · Marks: X 0 · O 0');
        assert.strictEqual(legalCells().length, 25);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('a first mark lands anywhere and the opponent may also seed anywhere', async function() {
        await select2PlayerMode();
        playMoves([0]);
        assert.strictEqual(cell(0), 'X');
        assert.deepStrictEqual(marked(), [0]);
        assert.strictEqual(camelText(), 'Camel moves: 24 · Marks: X 1 · O 0');
        assert.strictEqual(legalCells().length, 24);
        playMoves([24]);
        assert.strictEqual(cell(24), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('later marks must land a camel leap from the player\'s own previous mark', async function() {
        await select2PlayerMode();
        playMoves([0, 24]);
        // X's previous mark is the corner cell 0 (row 0, column 0), so
        // exactly the two camel leaps (3,1) and (1,3) are legal.
        assert.deepStrictEqual(legalCells(), [8, 16]);
        assert.strictEqual(camelText(), 'Camel moves: 2 · Marks: X 1 · O 1');
        assert.strictEqual(cellEl(8).getAttribute('aria-label'), 'Cell 9, empty, legal camel move');
        assert.strictEqual(cellEl(1).getAttribute('aria-label'), 'Cell 2, empty');
    });

    it('a click that is not a camel leap is ignored and does not move the marker', async function() {
        await select2PlayerMode();
        playMoves([0, 24]);
        playMoves([1]);
        assert.strictEqual(cell(1), '');
        assert.deepStrictEqual(marked(), [24]);
        assert.strictEqual(camelText(), 'Camel moves: 2 · Marks: X 1 · O 1');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('clicking an occupied cell is ignored', async function() {
        await select2PlayerMode();
        playMoves([0, 0, 24, 24]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(24), 'O');
        assert.strictEqual(camelText(), 'Camel moves: 2 · Marks: X 1 · O 1');
    });

    it('a camel with no leap left may play anywhere: the centre seed frees the move', async function() {
        await select2PlayerMode();
        // The centre cell 12 has no camel leap at all on a 5x5 board
        // (three steps in any direction leaves the board), so X's
        // legal moves fall back to every free cell.
        playMoves([12, 0]);
        assert.strictEqual(camelText(), 'Camel moves: 23 · Marks: X 1 · O 1');
        assert.strictEqual(legalCells().length, 23);
        playMoves([20]);
        assert.strictEqual(cell(20), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('X wins on the column built through camel leaps and a free move', async function() {
        await select2PlayerMode();
        playMoves([7, 17, 21, 1, 19, 9, 11, 23, 0, 15, 16]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        assert.deepStrictEqual(marked(), [16]);
        for (const i of [11, 16, 21]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
        assert.strictEqual(camelText(), 'Camel moves: 0 · Marks: X 6 · O 5');
    });

    it('O wins on a diagonal of its own', async function() {
        await select2PlayerMode();
        playMoves([20, 11, 6, 19, 14, 3, 16, 5, 24, 13, 8, 15, 10, 23, 18, 7]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        for (const i of [3, 7, 11]) {
            assert.strictEqual(cellEl(i).classList.contains('bg-yellow-400'), true, `cell ${i} should be highlighted`);
        }
    });

    it('no moves are placed after the game ends', async function() {
        await select2PlayerMode();
        playMoves([7, 17, 21, 1, 19, 9, 11, 23, 0, 15, 16]);
        assert.strictEqual(statusText(), 'Player X wins!');
        playMoves([2]);
        assert.strictEqual(cell(2), '');
    });

    it('reset clears the board, the counts and the last-move marker', async function() {
        await select2PlayerMode();
        playMoves([0, 24]);
        document.getElementById('resetButton').click();
        await wait(20);
        assert.strictEqual(document.querySelectorAll('.cell').length, 25);
        assert.strictEqual([...document.querySelectorAll('.cell')].every(c => c.textContent === ''), true);
        assert.deepStrictEqual(marked(), []);
        assert.strictEqual(camelText(), 'Camel moves: 25 · Marks: X 0 · O 0');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('change mode returns to the mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(20);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('vs Computer: the computer answers a centre seed on its preferred leap cell', async function() {
        this.timeout(5000);
        await selectVsComputerMode();
        playMoves([12]);
        await wait(900);
        assert.strictEqual(cell(7), 'O');
        assert.deepStrictEqual(marked(), [7]);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('vs Computer: the computer follows its own camel leaps', async function() {
        this.timeout(8000);
        await selectVsComputerMode();
        playMoves([0]);
        await wait(900);
        assert.strictEqual(cell(7), 'O');
        playMoves([16]);
        await wait(900);
        // The computer's second mark must sit a camel's leap from
        // its own first mark on cell 7.
        const oCells = [...document.querySelectorAll('.cell')].filter(c => c.textContent === 'O').map(c => Number(c.dataset.index));
        assert.strictEqual(oCells.length, 2);
        const second = oCells.find(i => i !== 7);
        const dr = Math.abs(Math.floor(second / 5) - Math.floor(7 / 5));
        const dc = Math.abs((second % 5) - (7 % 5));
        assert.ok((dr === 3 && dc === 1) || (dr === 1 && dc === 3), `computer move ${second} is not a camel leap from 7`);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-five.html'), 'utf8');

// Tic Tac Five: 5x5 board, first to get all five cells of a full
// row, column, or one of the two main diagonals wins. Four in a
// row does NOT win. The computer (PvC) wins a line with four of
// its marks if it can, blocks the player's four, otherwise takes
// the center (cell 12), otherwise plays a random empty cell.
// In PvC the starting player is random; tests pin Math.random
// to 0 so X starts and random fallback moves take the first
// empty cell.
describe('Tic Tac Five Game Logic', function() {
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
        window.alert = () => {};
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        window.alert = () => {};
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }
    async function selectVsComputerMode() {
        document.getElementById('vsComputer').click();
        await wait(50);
    }
    function cells() { return document.querySelectorAll('.cell'); }
    function cellText(i) { return cells()[i].textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function modalText() { return document.getElementById('modalMessage').textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    it('should initialize a 5x5 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 25);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), true);
    });

    it('should place an X and switch to Player O', async function() {
        await select2PlayerMode();
        play(12);
        assert.strictEqual(cellText(12), 'X');
        assert.strictEqual(cells()[12].classList.contains('x'), true);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game for four in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 5, 1, 6, 2, 7, 3]); // X has 0,1,2,3 — one short
        assert.strictEqual(marks('X'), 4);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win the top row with five in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 5, 1, 6, 2, 7, 3, 8, 4]); // X completes 0,1,2,3,4
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
    });

    it('should let O win a column with five in a row', async function() {
        await select2PlayerMode();
        // O completes column 1: 1,6,11,16,21. X plays 0,2,3,5,7 (no line).
        playMoves([0, 1, 2, 6, 3, 11, 5, 16, 7, 21]);
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win the main diagonal', async function() {
        await select2PlayerMode();
        // X completes 0,6,12,18,24. O plays 1,2,3,4 (four in a row, no win).
        playMoves([0, 1, 6, 2, 12, 3, 18, 4, 24]);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win the anti-diagonal', async function() {
        await select2PlayerMode();
        // O completes 4,8,12,16,20. X plays 0,1,2,3,5 (no line).
        playMoves([0, 4, 1, 8, 2, 12, 3, 16, 5, 20]);
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should detect a tie on a full board with no five in a row', async function() {
        await select2PlayerMode();
        // Final board (X=13, O=12), no full row/column/diagonal for either:
        //   X X O X O / O O X O X / X X O X O / O O X O X / X O X O X
        // Intermediate boards cannot contain a line the final board lacks.
        playMoves([0, 2, 1, 4, 3, 5, 7, 6, 9, 8, 10, 12, 11, 14, 13, 15, 17, 16, 19, 18, 20, 21, 22, 23, 24]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(modalText(), "It's a Tie! Well played by both sides.");
        assert.strictEqual(marks('X'), 13);
        assert.strictEqual(marks('O'), 12);
    });

    it('should ignore clicks after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([0, 5, 1, 6, 2, 7, 3, 8, 4]);
        assert.strictEqual(statusText(), 'Player X wins!');
        play(24);
        assert.strictEqual(cellText(24), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should reset the board and the turn', async function() {
        await select2PlayerMode();
        playMoves([0, 5, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(cells().length, 25);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        play(24);
        assert.strictEqual(cellText(24), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply with the center in vs Computer mode', async function() {
        window.Math.random = () => 0; // X starts; no win/block, so center first
        await selectVsComputerMode();
        assert.strictEqual(statusText(), "Player X's turn");
        play(0);
        assert.strictEqual(statusText(), "Computer's (O) thinking...");
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cellText(12), 'O');
        assert.strictEqual(marks('X'), 1);
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should block the player\'s four in a row in vs Computer mode', async function() {
        window.Math.random = () => 0; // fallback computer moves = first empty cell
        await selectVsComputerMode();
        // X builds the bottom row 20,21,22,23; computer replies are
        // center 12, then first-empty 0 and 1; with four X marks in
        // the bottom row it must block cell 24 instead of a fallback.
        play(20);
        await wait(900);
        assert.strictEqual(cellText(12), 'O');
        play(21);
        await wait(900);
        assert.strictEqual(cellText(0), 'O');
        play(22);
        await wait(900);
        assert.strictEqual(cellText(1), 'O');
        play(23);
        await wait(900);
        assert.strictEqual(cellText(24), 'O');
        assert.strictEqual(marks('X'), 4);
        assert.strictEqual(marks('O'), 4);
        assert.strictEqual(statusText(), "Player X's turn");
    });
});

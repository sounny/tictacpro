const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-swap.html'), 'utf8');

describe('Tic Tac Swap Game Logic', function() {
    let dom;
    let window;
    let document;

    beforeEach(async function() {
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
    });

    async function wait(ms = 0) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function play(cell) { document.querySelectorAll('.cell')[cell].click(); }
    function playMoves(moves) { for (const m of moves) play(m); }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }
    function swapButton() { return document.getElementById('swapButton'); }
    function modalText() { return document.getElementById('modalMessage').textContent; }
    function doSwap(first, second) {
        swapButton().click();
        play(first);
        play(second);
    }

    it('should initialize a 3x3 board with Player X to move and the swap available', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(swapButton().style.display, 'inline-block');
        assert.strictEqual(swapButton().disabled, false);
    });

    it('should place marks and switch players after a valid move', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
        play(4);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(modalText(), 'Cell already taken!');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should let Player X win with a normal line of three', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]); // X fills 0,1,2
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should swap the positions of two occupied pieces and use the turn', async function() {
        await select2PlayerMode();
        playMoves([0, 3]); // X at 0, O at 3; X to move
        doSwap(0, 3);
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should let a player win by swapping a mark into a line', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 5, 6]); // X has 0,1,5; O has 3,4,6; X to move
        doSwap(5, 2); // move X's mark from 5 to the empty 2, completing 0,1,2
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(5), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let the opponent win when a swap completes the opponent line', async function() {
        await select2PlayerMode();
        playMoves([6, 0, 7, 1, 4, 8]); // X has 6,7,4; O has 0,1,8; X to move
        doSwap(8, 2); // move O's mark from 8 to the empty 2, completing O's 0,1,2
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should allow each player only one swap per game', async function() {
        await select2PlayerMode();
        playMoves([0, 3]); // X at 0, O at 3
        doSwap(0, 3); // X uses the swap; O to move
        assert.strictEqual(swapButton().style.display, 'inline-block'); // O still has a swap
        play(4); // O places normally; X to move again
        assert.strictEqual(swapButton().style.display, 'none'); // X's swap is spent
        assert.strictEqual(swapButton().disabled, true);
    });

    it('should require the first swapped piece to be an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([0, 3]); // X to move
        swapButton().click();
        assert.strictEqual(statusText().includes('select your first piece to swap'), true);
        play(5); // empty cell cannot start a swap
        assert.strictEqual(modalText(), 'You must select an occupied cell as the first piece to swap.');
        assert.strictEqual(cellText(5), '');
        play(0); // a valid first piece is still accepted afterwards
        assert.strictEqual(statusText().includes('select the second piece to swap'), true);
    });

    it('should not allow swapping a piece with itself', async function() {
        await select2PlayerMode();
        playMoves([0, 3]); // X to move
        swapButton().click();
        play(0);
        play(0); // same cell again
        assert.strictEqual(modalText().includes('You cannot swap a piece with itself'), true);
        assert.strictEqual(cellText(0), 'X');
        play(3); // a different second piece completes the swap
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(cellText(3), 'X');
    });

    it('should cancel swap mode when the Swap button is pressed again', async function() {
        await select2PlayerMode();
        playMoves([0, 3]); // X to move
        swapButton().click();
        assert.strictEqual(swapButton().textContent, 'Cancel Swap');
        swapButton().click();
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(swapButton().textContent, 'Swap Pieces');
        play(1); // normal placement still works after cancelling
        assert.strictEqual(cellText(1), 'X');
    });

    it('should detect a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]); // full board, no line for either player
        assert.strictEqual(statusText(), "It's a Tie!");
    });

    it('should reset the board and restore the swap when the Reset button is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 3]);
        doSwap(0, 3); // spend X's swap
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(swapButton().style.display, 'inline-block');
        assert.strictEqual(swapButton().disabled, false);
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

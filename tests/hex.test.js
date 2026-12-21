const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../hex-tac-toe.html'), 'utf8');

// Hex Tac Toe: the board is styled as hexagons (clip-path cells on a
// 3x3 grid) but the rules are classic — X and O alternate placing a
// mark, and the first to complete any of the 8 standard lines (rows,
// columns, both diagonals) wins; a full board with no line is a tie.
// Marks carry .x / .o classes for the hex border colouring.
// The computer (PvC) moves after 500ms: it takes a winning move
// first, then blocks the player's winning move, otherwise it picks
// a random empty cell. The human cannot move while it is the
// computer's turn. Wins and ties are announced with alert() as well
// as the status line; note the game's exact strings: a tie is
// "It's a tie!" and the computer's turn reads "Computer's's turn"
// (the template appends "'s turn" to "Computer's").
describe('Hex Tac Toe Game Logic', function() {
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
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), true);
    });

    it('should place an X with the x class and switch to Player O', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cells()[0].classList.contains('x'), true);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should place an O with the o class on the second move', async function() {
        await select2PlayerMode();
        playMoves([0, 4]);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cells()[4].classList.contains('o'), true);
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]); // X has 0,1; O has 3
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win the top row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win the middle row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 6, 5]); // O completes 3,4,5; X has 0,1,6
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win a column', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3, 2, 6]); // X completes 0,3,6
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let X win the main diagonal', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 2, 8]); // X completes 0,4,8
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win the anti-diagonal', async function() {
        await select2PlayerMode();
        playMoves([0, 2, 1, 4, 3, 6]); // O completes 2,4,6; X has 0,1,3
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should detect a tie on a full board with no line', async function() {
        await select2PlayerMode();
        // X = 0,2,3,7,8 ; O = 1,4,5,6 — no line for either player.
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a tie!");
        assert.strictEqual(marks('X'), 5);
        assert.strictEqual(marks('O'), 4);
    });

    it('should ignore clicks after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        play(8);
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should reset the board and the turn', async function() {
        await select2PlayerMode();
        playMoves([0, 4]);
        document.getElementById('reset').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        play(8); // play still works after a reset, X moves first
        assert.strictEqual(cellText(8), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeMode').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply with a random computer move in vs Computer mode', async function() {
        // Pin random to 0: with no win or block available the computer
        // takes the first empty cell.
        window.Math.random = () => 0;
        await selectVsComputerMode();
        play(0);
        // It is now the computer's turn and the human cannot move.
        assert.strictEqual(statusText(), "Computer's's turn");
        play(2);
        assert.strictEqual(cellText(2), '');
        await wait(700); // computer replies after 500ms
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(marks('X'), 1);
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should block the player\'s winning move in vs Computer mode', async function() {
        window.Math.random = () => 0;
        await selectVsComputerMode();
        play(4); // X takes the center; computer randomly takes cell 0
        await wait(700);
        assert.strictEqual(cellText(0), 'O');
        play(1); // X has 1,4 and threatens 7 (middle column)
        await wait(700);
        assert.strictEqual(cellText(7), 'O'); // blocked
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should take a winning move in vs Computer mode', async function() {
        window.Math.random = () => 0;
        await selectVsComputerMode();
        // Computer replies are pinned by the win/block/random logic:
        // X0 -> O1 (random, first empty), X2 -> O3 (random, first
        // empty), X8 -> O4 (blocks the 0,4,8 diagonal), X6 -> O5
        // completes the 3,4,5 row for the win.
        play(0);
        await wait(700);
        assert.strictEqual(cellText(1), 'O');
        play(2);
        await wait(700);
        assert.strictEqual(cellText(3), 'O');
        play(8);
        await wait(700);
        assert.strictEqual(cellText(4), 'O');
        play(6);
        await wait(700);
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), 'Computer wins!');
    });
});

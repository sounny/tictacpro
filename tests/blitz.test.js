const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-blitz.html'), 'utf8');

// Tic Tac Blitz: classic 3x3 rules plus a 5-second turn timer.
// The status line shows the countdown ("Player X's turn - 5s").
// If the timer expires, a random empty cell is played for the
// current player (randomMove) and the timer restarts for the next
// player. Wins and ties are shown in the status line and in a modal.
// The computer (PvC) moves after 700ms and plays a purely random
// empty cell (no win/block heuristic).
describe('Tic Tac Blitz Game Logic', function() {
    this.timeout(15000);
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        this.timeout(15000);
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
        // Stop the game's timers so they cannot leak into other suites.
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

    it('should initialize a 3x3 board with Player X to move and a 5s countdown', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.match(statusText(), /^Player X's turn - 5s$/);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), true);
    });

    it('should count the turn timer down', async function() {
        await select2PlayerMode();
        await wait(1300);
        assert.match(statusText(), /^Player X's turn - [0-4]s$/);
    });

    it('should place an X and switch to Player O with a fresh countdown', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cells()[0].classList.contains('x'), true);
        assert.match(statusText(), /^Player O's turn - 5s$/);
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.match(statusText(), /^Player O's turn/);
    });

    it('should make a random move for the player when time expires', async function() {
        window.Math.random = () => 0; // random move = first empty cell
        await select2PlayerMode();
        await wait(5300); // the 5s timer fires randomMove for X
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('X'), 1);
        assert.match(statusText(), /^Player O's turn - \ds$/);
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]); // X has 0,1; O has 3
        assert.match(statusText(), /^Player O's turn/);
    });

    it('should let X win the top row and show the modal', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
    });

    it('should let O win the middle row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 6, 5]); // O completes 3,4,5
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win a column', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3, 2, 6]); // X completes 0,3,6
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win the anti-diagonal', async function() {
        await select2PlayerMode();
        playMoves([0, 2, 1, 4, 3, 6]); // O completes 2,4,6
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should detect a tie on a full board with no line', async function() {
        await select2PlayerMode();
        // X = 0,2,3,7,8 ; O = 1,4,5,6 — no line for either player.
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a tie!");
        assert.strictEqual(modalText(), "It's a tie!");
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

    it('should reset the board, the turn and the countdown', async function() {
        await select2PlayerMode();
        playMoves([0, 4]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.match(statusText(), /^Player X's turn - 5s$/);
        play(8);
        assert.strictEqual(cellText(8), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply with a random computer move in vs Computer mode', async function() {
        window.Math.random = () => 0; // computer takes the first empty cell
        await selectVsComputerMode();
        play(4); // X takes the center
        assert.strictEqual(statusText(), "Computer's (O) thinking...");
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(marks('X'), 1);
        assert.strictEqual(marks('O'), 1);
        assert.match(statusText(), /^Player X's turn - \ds$/);
    });

    it('should let the computer win with random first-empty moves in vs Computer mode', async function() {
        window.Math.random = () => 0;
        await selectVsComputerMode();
        // Computer replies are the first empty cell each time:
        // X0 -> O1, X2 -> O3, X8 -> O4, X6 -> O5 completes 3,4,5.
        play(0);
        await wait(900);
        assert.strictEqual(cellText(1), 'O');
        play(2);
        await wait(900);
        assert.strictEqual(cellText(3), 'O');
        play(8);
        await wait(900);
        assert.strictEqual(cellText(4), 'O');
        play(6);
        await wait(900);
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
        assert.strictEqual(modalText(), 'Computer (O) wins!');
    });
});

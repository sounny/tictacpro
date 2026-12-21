const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-wild.html'), 'utf8');

// Wild mechanic: on every turn a player may place EITHER an X or an O
// (chosen with the Use X / Use O buttons, X by default). The symbol
// does not decide the winner — ownership does. A player wins by
// owning all three cells of a row, column or diagonal, whatever
// symbols are showing in them. Conversely, three identical symbols
// in a line do NOT win when their owners differ.
describe('Tic Tac Wild Game Logic', function() {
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
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }
    function cells() { return document.querySelectorAll('.cell'); }
    function cellText(i) { return cells()[i].textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function useO() { document.getElementById('chooseO').click(); }
    function useX() { document.getElementById('chooseX').click(); }

    it('should initialize a 3x3 board with Player 1 to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player 1 turn');
    });

    it('should place an X by default and switch to Player 2', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), 'Player 2 turn');
    });

    it('should place an O after Use O is chosen, still for the current player', async function() {
        await select2PlayerMode();
        useO();
        play(4);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(statusText(), 'Player 2 turn');
        // The choice persists for the next player until changed.
        play(0);
        assert.strictEqual(cellText(0), 'O');
        useX();
        play(1); // Player 1 again, back to X
        assert.strictEqual(cellText(1), 'X');
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), 'Player 2 turn');
    });

    it('should let Player 1 win a row with mixed symbols, because ownership decides', async function() {
        await select2PlayerMode();
        play(0);          // P1 places X on 0
        play(3);          // P2 places X on 3
        useO(); play(1);  // P1 places O on 1
        play(4);          // P2 places O on 4
        useX(); play(2);  // P1 places X on 2 — top row is X,O,X, all owned by P1
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), 'Player 1 wins!');
    });

    it('should not award a win for three identical symbols owned by different players', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2]); // X on 0 (P1), X on 1 (P2), X on 2 (P1)
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(2), 'X');
        // Top row is all X but split P1/P2/P1: no win, game continues.
        assert.strictEqual(statusText(), 'Player 2 turn');
    });

    it('should not end the game for two owned cells in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]); // P1 owns 0 and 1
        assert.strictEqual(statusText(), 'Player 2 turn');
    });

    it('should let Player 2 win a column by ownership', async function() {
        await select2PlayerMode();
        // P2 owns 1, 4, 7 (middle column); P1 plays 0, 2, 3.
        playMoves([0, 1, 2, 4, 3, 7]);
        assert.strictEqual(statusText(), 'Player 2 wins!');
    });

    it('should let Player 1 win a diagonal by ownership with O symbols', async function() {
        await select2PlayerMode();
        useO();
        // Every mark is an O; P1 owns 0, 4, 8.
        playMoves([0, 1, 4, 2, 8]);
        assert.strictEqual(statusText(), 'Player 1 wins!');
    });

    it('should detect a tie when the board fills with no owned line', async function() {
        await select2PlayerMode();
        // Owners: P1 = 0,2,3,7,8 ; P2 = 1,4,5,6 — no line for either.
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a Tie!");
    });

    it('should ignore clicks after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]); // P1 top row
        assert.strictEqual(statusText(), 'Player 1 wins!');
        play(8);
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(statusText(), 'Player 1 wins!');
    });

    it('should reset the board, the turn and the selected symbol', async function() {
        await select2PlayerMode();
        useO(); play(0);
        assert.strictEqual(cellText(0), 'O');
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player 1 turn');
        play(5); // symbol selection was reset to X
        assert.strictEqual(cellText(5), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply with a computer move in vs Computer mode', async function() {
        // Pin random to 0: Player 1 starts, and the computer takes the
        // first empty cell with an X.
        window.Math.random = () => 0;
        document.getElementById('vsComputer').click();
        await wait(50);
        assert.strictEqual(statusText(), 'Player 1 turn');
        play(0);
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cellText(1), 'X'); // first empty cell
        assert.strictEqual(statusText(), 'Player 1 turn');
    });
});

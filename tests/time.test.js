const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-time.html'), 'utf8');

// Tic Tac Time: classic 3x3 play, plus an Undo button. Once per
// game each player may undo their own last move, but only before
// the opponent plays (undo always pops the most recent move, and
// the turn returns to the player whose move was undone). In PvC
// mode only the human (X) gets an undo, and it pops both the
// computer's reply and the human's move. Undo is disabled with
// no moves played, after the game ends, and once the relevant
// player has spent theirs. Reset restores both undos.
// In PvC the starting player is random; tests pin Math.random
// to 0 so X starts and random corner/side picks take the first
// available cell.
describe('Tic Tac Time Game Logic', function() {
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
    function undoButton() { return document.getElementById('undoButton'); }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function undo() { undoButton().click(); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    it('should initialize a 3x3 board with Player X to move and undo disabled', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(undoButton().disabled, true);
    });

    it('should place an X, switch to Player O, and enable undo', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(undoButton().disabled, false);
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should do nothing when undo is clicked with no moves played', async function() {
        await select2PlayerMode();
        undo();
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should undo the last move and return the turn to that player', async function() {
        await select2PlayerMode();
        playMoves([0, 3]); // X, then O
        assert.strictEqual(statusText(), "Player X's turn");
        undo(); // pops O's move at 3
        assert.strictEqual(cellText(3), '');
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let a player replay the cell their undo vacated', async function() {
        await select2PlayerMode();
        playMoves([0, 3]);
        undo(); // O takes back cell 3
        play(3); // O replays the same cell
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should let each player undo only once per game', async function() {
        await select2PlayerMode();
        play(0); // X
        undo(); // X spends the X undo
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(statusText(), "Player X's turn");
        play(1); // X replays elsewhere
        // The last move is X's again, but X has no undo left.
        assert.strictEqual(undoButton().disabled, true);
        undo();
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        // O's undo is separate and still available.
        play(3); // O
        assert.strictEqual(undoButton().disabled, false);
        undo(); // O spends the O undo
        assert.strictEqual(cellText(3), '');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not undo after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]); // X completes the top row
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(undoButton().disabled, true);
        undo();
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(marks('X'), 3);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win the top row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
    });

    it('should let O win the middle row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 6, 5]); // O completes 3,4,5
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should detect a tie on a full board with no line', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(modalText(), "It's a Tie! Well played by both sides.");
    });

    it('should reset the board and restore both undos', async function() {
        await select2PlayerMode();
        play(0);
        undo(); // X spends the X undo
        play(1);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(undoButton().disabled, true);
        play(2); // X moves again after the reset
        assert.strictEqual(undoButton().disabled, false);
        undo(); // the X undo works again
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should undo both the computer reply and the human move in vs Computer mode, only once', async function() {
        window.Math.random = () => 0; // X starts
        await selectVsComputerMode();
        assert.strictEqual(statusText(), "Player X's turn");
        play(0); // X
        await wait(900); // computer replies after 700ms, taking the center
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
        undo(); // pops the O reply and the X move, spends the human undo
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(marks('X'), 0);
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player X's turn");
        // Play again; the computer replies again, but no undo remains.
        play(1);
        await wait(900);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(undoButton().disabled, true);
        undo();
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(4), 'O');
    });
});

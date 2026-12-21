const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-teleport.html'), 'utf8');

describe('Tic Tac Teleport Game Logic', function() {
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

    async function wait(ms = 0) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    // Teleport picks a random occupied cell and a random empty cell via
    // two Math.random() calls per move. The queue is re-armed immediately
    // before each click, because the Tailwind CDN script also calls
    // Math.random asynchronously between moves and would otherwise
    // shift the queue. Every sequence below was verified against a
    // replica of the teleport logic.
    let randomQueue = [];
    function playWith(i, values) {
        randomQueue = values.slice();
        window.Math.random = () => (randomQueue.length ? randomQueue.shift() : 0);
        play(i);
    }
    function playMovesWith(sequence) {
        for (const [i, values] of sequence) playWith(i, values);
    }

    function cells() { return document.getElementById('gameBoard').children; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function modalText() { return document.getElementById('modalMessage').textContent; }
    function modalVisible() { return document.getElementById('messageModal').style.display === 'flex'; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { for (const i of moves) play(i); }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should teleport the piece just played to an empty cell', async function() {
        await select2PlayerMode();
        // X plays the centre; the teleport moves that X to cell 0.
        playWith(4, [0.5, 0.0625]);
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should be able to teleport an opponent piece, not just the one played', async function() {
        await select2PlayerMode();
        // X plays 0 and teleports to 1. O plays 2, and the teleport
        // moves X's piece from 1 back to 0; O's own piece stays on 2.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]]]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), '');
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should let a player replay a cell vacated by a teleport', async function() {
        await select2PlayerMode();
        playWith(4, [0.5, 0.0625]); // X teleports from 4 to 0, leaving the centre empty.
        assert.strictEqual(cellText(4), '');
        // O can play the vacated centre; that move's teleport carries
        // X from 0 to 1.
        playWith(4, [0.25, 0.0714]);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should ignore a click on an occupied cell and spend no turn', async function() {
        await select2PlayerMode();
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]]]); // X on 0, O on 2 after the teleports.
        play(0); // Occupied, so nothing happens and no teleport fires.
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not end the game when a player has only two marks in a line', async function() {
        await select2PlayerMode();
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]]]);
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(modalVisible(), false);
    });

    it('should let a teleport complete the mover\'s winning line', async function() {
        await select2PlayerMode();
        // X's last mark lands on 5 with no line; the teleport carries
        // it to 6, completing the 0-3-6 column.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.9, 0.375]]]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(cellText(5), '');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should hand the win to the opponent when a teleport completes their line', async function() {
        await select2PlayerMode();
        // O plays 7, but the teleport moves an X piece from 5 to 0,
        // completing X's 0-3-6 column on O's turn.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.1, 0.375]], [7, [0.5833, 0.1667]]]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should break a would-be win when the teleport moves a line piece away', async function() {
        await select2PlayerMode();
        // X playing 6 would complete the 0-3-6 column, but the
        // teleport moves the X on 0 away to 1, so play continues.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [6, [0.1, 0.125]]]);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(modalVisible(), false);
    });

    it('should still award a win when the teleport only moves an opponent piece', async function() {
        await select2PlayerMode();
        // X plays 6 to complete the 0-3-6 column; the teleport moves
        // O's piece from 2 to 1, leaving the line intact.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [6, [0.3, 0.125]]]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        // Verified against the teleport logic: no move in this
        // sequence completes a line, and the final full board (the
        // last move has no empty cell to teleport into) has no line.
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]], [1, [0.1667, 0.0833]], [4, [0.125, 0.1]], [5, [0.1, 0.125]], [6, [0.25, 0.1667]], [8, [0.7857, 0.25]], [7, [0.4375, 0.5]], [3, []]]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board when Reset is clicked', async function() {
        await select2PlayerMode();
        playMovesWith([[0, [0.5, 0.0625]], [2, [0.25, 0.0714]]]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        // Teleporting still works after a reset.
        playWith(4, [0.5, 0.0625]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(4), '');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

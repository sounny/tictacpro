const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-spin.html'), 'utf8');

describe('Tic Tac Spin Game Logic', function() {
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

    it('should rotate a mark played in the top-left corner to the top-right corner', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should rotate a mark played in the top-right corner to the bottom-right corner', async function() {
        await select2PlayerMode();
        play(2);
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should rotate a mark played on the top edge to the right edge', async function() {
        await select2PlayerMode();
        play(1);
        assert.strictEqual(cellText(1), '');
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should rotate a mark played in the bottom-left corner to the top-left corner', async function() {
        await select2PlayerMode();
        play(6);
        assert.strictEqual(cellText(6), '');
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should leave a mark played in the centre where it was played', async function() {
        await select2PlayerMode();
        play(4);
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should rotate existing marks as well as the mark just played', async function() {
        await select2PlayerMode();
        // X plays 0 and rotates to 2. O plays the centre, which stays
        // put, and that move's rotation carries X from 2 down to 8.
        playMoves([0, 4]);
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should let a player replay a cell vacated by the rotation', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), '');
        // Cell 0 is empty again, so O's click there is a legal move;
        // the rotation sends O to 2 and X to 8.
        play(0);
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should ignore a click on the cell a mark rotated into', async function() {
        await select2PlayerMode();
        play(0); // X ends up on cell 2 after the rotation.
        play(2); // Occupied after the rotation, so this does nothing.
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game when a player has only two marks in a line after a rotation', async function() {
        await select2PlayerMode();
        playMoves([0, 0]);
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(modalVisible(), false);
    });

    it('should let Player X win on the anti-diagonal after the rotations', async function() {
        await select2PlayerMode();
        // Verified against the rotation logic: this sequence leaves X
        // on cells 2, 4 and 6 (the anti-diagonal) and O on 0 and 8.
        playMoves([0, 0, 0, 0, 4]);
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player O win on the anti-diagonal after the rotations', async function() {
        await select2PlayerMode();
        // Verified against the rotation logic: this sequence leaves O
        // on cells 2, 4 and 6 (the anti-diagonal).
        playMoves([0, 0, 0, 0, 1, 4]);
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(6), 'O');
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(modalText(), 'Player O is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        // Verified against the rotation logic: no move in this
        // sequence completes a line, and the final board has no line.
        playMoves([0, 0, 0, 1, 2, 4, 1, 3, 3]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board when Reset is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 0, 3]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        // Play still rotates after a reset.
        play(0);
        assert.strictEqual(cellText(2), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

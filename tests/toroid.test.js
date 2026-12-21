const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-toroid.html'), 'utf8');

describe('Tic Tac Toroid Game Logic', function() {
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

    it('should initialize a 4x4 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 16);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should place a mark and switch players', async function() {
        await select2PlayerMode();
        play(5);
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(0);
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 1]);
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(modalVisible(), false);
    });

    it('should let Player X win with a normal top-row line', async function() {
        await select2PlayerMode();
        // X: 0,1,2; O: 4,5
        playMoves([0, 4, 1, 5, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player X win with a horizontal line that wraps around the right edge', async function() {
        await select2PlayerMode();
        // X: 2,3,0 — the line starting at 2 wraps 2 -> 3 -> 0 on row 0; O: 4,5
        playMoves([2, 4, 3, 5, 0]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player X win with a vertical line that wraps around the bottom edge', async function() {
        await select2PlayerMode();
        // X: 8,12,0 — the line starting at 8 wraps 8 -> 12 -> 0 on column 0; O: 1,2
        playMoves([8, 1, 12, 2, 0]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player X win with a diagonal line that wraps around the corner', async function() {
        await select2PlayerMode();
        // X: 10,15,0 — down-right diagonal starting at 10 wraps 10 -> 15 -> 0; O: 1,2
        playMoves([10, 1, 15, 2, 0]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player O win with a diagonal line that wraps on the down-left direction', async function() {
        await select2PlayerMode();
        // O: 1,4,11 — down-left line starting at 1 wraps 1 -> 4 -> 11; X: 0,2,5 (no X line)
        playMoves([0, 1, 2, 4, 5, 11]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(modalText(), 'Player O is the winner! Congratulations!');
    });

    it('should end in a tie when the board fills with no toroidal line', async function() {
        await select2PlayerMode();
        // Final board (verified to contain no 3-in-a-row in any toroidal direction):
        // O X O X / O X O X / X O X O / X O X O — no subset can complete a line either.
        playMoves([1, 0, 5, 2, 8, 4, 10, 6, 12, 9, 14, 11, 3, 13, 7, 15]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board when the Reset button is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

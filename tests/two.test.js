const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-two.html'), 'utf8');

describe('Tic Tac Two Game Logic', function() {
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

    it('should keep the same player after the first move of a turn', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player X's second move");
    });

    it('should switch players only after the second move of a turn', async function() {
        await select2PlayerMode();
        playMoves([0, 1]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should give Player O two moves and then return to Player X', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3]);
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(statusText(), "Player O's second move");
        play(4);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not count a click on an occupied cell as a move', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        // Still X's second move: the occupied click did not spend it.
        assert.strictEqual(statusText(), "Player X's second move");
        play(1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let Player X win on the first move of a turn', async function() {
        await select2PlayerMode();
        // X pair: 0,1; O pair: 3,4; X's next first move 2 completes the top row.
        playMoves([0, 1, 3, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player X win on the second move of a turn', async function() {
        await select2PlayerMode();
        // X pair: 0,4; O pair: 1,2; X pair: 3 (no win), then 8 completes 0-4-8.
        playMoves([0, 4, 1, 2, 3, 8]);
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player O win with two-move turns', async function() {
        await select2PlayerMode();
        // X pair: 0,1; O pair: 3,4; X pair: 6,7 (no line); O's 5 completes 3-4-5.
        playMoves([0, 1, 3, 4, 6, 7, 5]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(modalText(), 'Player O is the winner! Congratulations!');
    });

    it('should not end the game for two in a row mid-turn', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3]);
        assert.strictEqual(modalVisible(), false);
        assert.strictEqual(statusText(), "Player O's second move");
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        // Final board: X O X / X O O / O X X — no line; pairs per turn, X plays the last single move.
        playMoves([0, 2, 1, 4, 3, 7, 5, 6, 8]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board and the two-move counter when Reset is clicked', async function() {
        await select2PlayerMode();
        play(0);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        play(4);
        assert.strictEqual(statusText(), "Player X's second move");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

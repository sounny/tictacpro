const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../misere-tic-tac-toe.html'), 'utf8');

describe('Misere Tic-Tac-Toe Game Logic', function() {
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

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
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
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should make Player X lose when X completes the top row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]); // X fills 0,1,2 and therefore loses
        assert.strictEqual(statusText().includes('made a line and loses'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
        assert.strictEqual(statusText().includes('Player O wins'), true);
    });

    it('should make Player O lose when O completes the middle row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 6, 5]); // O fills 3,4,5 and therefore loses; X has 0,1,6 (no line)
        assert.strictEqual(statusText().includes('made a line and loses'), true);
        assert.strictEqual(statusText().includes('Player O'), true);
        assert.strictEqual(statusText().includes('Player X wins'), true);
    });

    it('should make the player who completes a diagonal lose', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 2, 8]); // X fills 0,4,8 diagonal and therefore loses
        assert.strictEqual(statusText().includes('made a line and loses'), true);
        assert.strictEqual(statusText().includes('Player O wins'), true);
    });

    it('should make the player who completes a column lose', async function() {
        await select2PlayerMode();
        playMoves([1, 0, 4, 2, 7]); // X fills 1,4,7 column and therefore loses
        assert.strictEqual(statusText().includes('made a line and loses'), true);
        assert.strictEqual(statusText().includes('Player O wins'), true);
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4]); // X has 0,1; O has 3,4; no line yet
        assert.strictEqual(statusText().includes('loses'), false);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should detect a tie when the board fills with no line made', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]); // full board, neither player completes a line
        assert.strictEqual(statusText(), "It's a Tie! No one made a line.");
    });

    it('should reset the board when the Reset button is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

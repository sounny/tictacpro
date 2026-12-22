const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-capture.html'), 'utf8');

describe('Tic Tac Capture Game Logic', function() {
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        dom = new JSDOM(html, {
            runScripts: "dangerously",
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

    function playMoves(moves) {
        for (const move of moves) {
            document.querySelectorAll('.cell')[move].click();
        }
    }

    function cell(i) { return document.querySelectorAll('.cell')[i].textContent; }
    function captureText() { return document.getElementById('captureBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }

    it('should initialize a 4x4 board with no captures', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 16);
        assert.strictEqual(captureText().includes('X has 0'), true);
        assert.strictEqual(captureText().includes('O has 0'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place a normal mark and switch turns without a capture', async function() {
        await select2PlayerMode();
        playMoves([5]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(captureText().includes('X has 0'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([5, 5]);
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should capture horizontally: sandwiching O between two X flips it, without winning (four are needed)', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2]); // X . . . / O at 1 / X at 2 flips 1
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(cell(2), 'X');
        assert.strictEqual(captureText().includes('X has 1'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should capture vertically', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 8]); // X at 8 flips O at 4 against X at 0
        assert.strictEqual(cell(4), 'X');
        assert.strictEqual(captureText().includes('X has 1'), true);
    });

    it('should capture diagonally', async function() {
        await select2PlayerMode();
        playMoves([0, 5, 10]); // X at 10 flips O at 5 against X at 0
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(captureText().includes('X has 1'), true);
    });

    it('should not capture when the far cell is empty', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3]); // X at 3: neighbour 2 is empty, no sandwich
        assert.strictEqual(cell(1), 'O');
        assert.strictEqual(captureText().includes('X has 0'), true);
    });

    it('should not capture when the middle mark is the mover\'s own', async function() {
        await select2PlayerMode();
        playMoves([0, 5, 1]); // X at 1 sits next to its own X at 0
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(captureText().includes('X has 0'), true);
    });

    it('should capture in two directions with one move', async function() {
        await select2PlayerMode();
        // X at 2 flips O at 1 (far X at 0) and O at 5 (far X at 8).
        playMoves([0, 1, 8, 5, 2]);
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(cell(5), 'X');
        assert.strictEqual(captureText().includes('X has 2'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should let O capture an X mark', async function() {
        await select2PlayerMode();
        playMoves([9, 4, 5, 6]); // O at 6 flips X at 5 against O at 4
        assert.strictEqual(cell(5), 'O');
        assert.strictEqual(captureText().includes('O has 1'), true);
    });

    it('should win when a capture builds the fourth mark in a row', async function() {
        await select2PlayerMode();
        // Capture makes XXX. on the top row, then X at 3 completes four.
        playMoves([0, 1, 2, 5, 3]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(cell(2), 'X');
        assert.strictEqual(cell(3), 'X');
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should win with a plain four in a column', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 2, 8, 3, 12]);
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should end in a tie on a full board with no four in a row', async function() {
        await select2PlayerMode();
        // Sequence verified against a replica of the capture logic:
        // no move completes four, and the board fills completely.
        playMoves([13, 5, 9, 11, 3, 12, 2, 0, 14, 8, 4, 15, 10, 1, 7, 6]);
        assert.strictEqual(statusText().includes('Tie'), true);
    });

    it('should reset captures and board on Reset', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(captureText().includes('X has 0'), true);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should return to mode selection on Change Mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(50);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('computer should reply in vs Computer mode, taking a centre cell', async function() {
        document.getElementById('vsComputer').click();
        await wait(50);
        playMoves([0]);
        await wait(900);
        assert.strictEqual(cell(5), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

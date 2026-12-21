const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-dice.html'), 'utf8');

describe('Tic Tac Dice Game Logic', function() {
    let dom;
    let window;
    let document;
    let rollValue;

    beforeEach(async function() {
        rollValue = 0; // Row 1 by default
        dom = new JSDOM(html, {
            runScripts: "dangerously",
            // No subresource loading: game logic is inline, and fetching the
            // Tailwind/fonts CDNs made hooks time out on slow networks.
            pretendToBeVisual: true
        });
        window = dom.window;
        document = window.document;
        window.scrollTo = () => {};
        window.Math.random = () => rollValue;
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        // Re-stub after load in case page scripts replaced it
        window.Math.random = () => rollValue;
    });

    async function wait(ms = 0) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    // Set the die value that will be rolled after the next move, then click a cell
    function play(cell, nextRoll) {
        rollValue = nextRoll;
        document.querySelectorAll('.cell')[cell].click();
    }

    function diceText() { return document.getElementById('diceBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }

    it('should initialize a 3x3 board showing the rolled row', async function() {
        rollValue = 0;
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(diceText().includes('Row 1'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should allow a move in the rolled row', async function() {
        rollValue = 0;
        await select2PlayerMode();
        play(0, 0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should reject a move outside the rolled row', async function() {
        rollValue = 0; // Row 1 only (cells 0,1,2)
        await select2PlayerMode();
        play(4, 0); // center is Row 2
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should roll a new row after each move', async function() {
        rollValue = 0;
        await select2PlayerMode();
        play(0, 0.99); // after X moves, die rolls Row 3
        assert.strictEqual(diceText().includes('Row 3'), true);
        play(8, 0); // O plays in Row 3, next roll Row 1
        assert.strictEqual(cellText(8), 'O');
        assert.strictEqual(diceText().includes('Row 1'), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        rollValue = 0;
        await select2PlayerMode();
        play(0, 0);
        play(0, 0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should allow playing anywhere when the rolled row is full', async function() {
        rollValue = 0;
        await select2PlayerMode();
        play(0, 0);    // X in Row 1, next roll Row 1
        play(1, 0.5);  // O in Row 1, next roll Row 2
        play(3, 0);    // X in Row 2, next roll Row 1
        play(2, 0);    // O completes Row 1 (X,O,O — no win), next roll Row 1 (full)
        assert.strictEqual(diceText().includes('play anywhere'), true);
        play(8, 0);    // X may play anywhere despite Row 1 roll
        assert.strictEqual(cellText(8), 'X');
    });

    it('should win with 3 in a row', async function() {
        rollValue = 0;
        await select2PlayerMode();
        play(0, 0.99); // X Row 1
        play(6, 0);    // O Row 3
        play(1, 0.99); // X Row 1
        play(7, 0);    // O Row 3
        play(2, 0);    // X Row 1 wins top row
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should reset the board and roll again on Reset', async function() {
        rollValue = 0;
        await select2PlayerMode();
        play(0, 0.99);
        rollValue = 0;
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(diceText().includes('Row 1'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

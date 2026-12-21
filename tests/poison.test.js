const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-poison.html'), 'utf8');

describe('Tic Tac Poison Game Logic', function() {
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

    // Pin the poison to cell 0 by stubbing Math.random before the game starts.
    async function select2PlayerMode() {
        window.Math.random = () => 0;
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function playMoves(moves) {
        for (const move of moves) {
            const cells = document.querySelectorAll('.cell');
            cells[move].click();
        }
    }

    function poisonText() {
        return document.getElementById('poisonBoard').textContent;
    }

    function statusText() {
        return document.getElementById('status').textContent;
    }

    it('should initialize a 3x3 board with a secret poisoned cell', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 9);
        assert.strictEqual(poisonText().includes('secret'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place a normal mark and pass the turn', async function() {
        await select2PlayerMode();
        playMoves([4]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[4].textContent, 'X');
        assert.strictEqual(poisonText().includes('secret'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([4, 4]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[4].textContent, 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should remove the mark when the poisoned cell is played', async function() {
        await select2PlayerMode();
        // Poison is pinned to cell 0.
        playMoves([0]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].textContent, '', 'Poisoned mark is removed');
        assert.strictEqual(poisonText().includes('Poison triggered'), true);
        assert.strictEqual(poisonText().includes('cell 1'), true);
        assert.strictEqual(statusText().includes('Poison'), true);
        assert.strictEqual(statusText().includes("Player O's"), true);
    });

    it('should make the poisoned player lose their next turn', async function() {
        await select2PlayerMode();
        // X hits the poison, O moves, then O moves again because X is skipped.
        playMoves([0]);
        playMoves([1]);
        assert.strictEqual(statusText().includes("Player O's turn"), true, 'X is skipped, O moves again');
        playMoves([2]);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[1].textContent, 'O');
        assert.strictEqual(cells[2].textContent, 'O');
    });

    it('should only trigger the poison once', async function() {
        await select2PlayerMode();
        playMoves([0]); // X triggers the poison, mark removed
        playMoves([1]); // O
        playMoves([2]); // O again (X skipped)
        // Cell 0 is safe now; X can claim it for real.
        playMoves([0]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].textContent, 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should win with 3 in a row on safe cells', async function() {
        await select2PlayerMode();
        // X takes the middle row 3,4,5 while O plays 1 and 2.
        playMoves([3, 1, 4, 2, 5]);
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should reset the board and re-arm the poison on Reset', async function() {
        await select2PlayerMode();
        playMoves([0]);
        assert.strictEqual(poisonText().includes('Poison triggered'), true);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(poisonText().includes('secret'), true);
        const cells = document.querySelectorAll('.cell');
        cells.forEach(cell => assert.strictEqual(cell.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        // Poison (still pinned to cell 0) triggers again in the new game.
        playMoves([0]);
        assert.strictEqual(poisonText().includes('Poison triggered'), true);
        assert.strictEqual(document.querySelectorAll('.cell')[0].textContent, '');
    });
});

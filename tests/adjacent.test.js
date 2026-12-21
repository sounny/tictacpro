const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-adjacent.html'), 'utf8');

describe('Tic Tac Adjacent Game Logic', function() {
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
    function adjacentText() { return document.getElementById('adjacentBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }

    it('should initialize a 3x3 board allowing a first move anywhere', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(adjacentText().includes('play anywhere'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should allow the first move in any cell', async function() {
        await select2PlayerMode();
        play(8);
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should allow a move next to the last mark, including diagonally', async function() {
        await select2PlayerMode();
        play(0); // X corner
        play(4); // O center is diagonal neighbour of 0
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(adjacentText().includes('Cell 5'), true);
    });

    it('should reject a move that is not next to the last mark', async function() {
        await select2PlayerMode();
        play(0); // X
        play(8); // O: opposite corner, not a neighbour of 0
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        play(4);
        play(4);
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should allow playing anywhere when every neighbour of the last mark is full', async function() {
        await select2PlayerMode();
        play(1); // X
        play(4); // O, neighbour of 1
        play(3); // X, neighbour of 4
        play(0); // O, neighbour of 3; neighbours of 0 are 1, 3, 4 — all full
        assert.strictEqual(adjacentText().includes('play anywhere'), true);
        play(8); // X may play anywhere despite 8 not neighbouring 0
        assert.strictEqual(cellText(8), 'X');
    });

    it('should win with 3 in a row', async function() {
        await select2PlayerMode();
        play(0); // X
        play(1); // O, neighbour of 0
        play(3); // X, neighbour of 1
        play(4); // O, neighbour of 3
        play(6); // X, neighbour of 4 — completes left column
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should reset the board on Reset', async function() {
        await select2PlayerMode();
        play(0);
        play(1);
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(adjacentText().includes('play anywhere'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

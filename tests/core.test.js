const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-core.html'), 'utf8');

describe('Tic Tac Core Game Logic', function() {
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
    function coreText() { return document.getElementById('coreBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }

    it('should initialize a 3x3 board with an empty center', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(coreText().includes('Center: empty'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place marks, switch turns, and show center ownership', async function() {
        await select2PlayerMode();
        play(4); // X takes the center
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(coreText().includes('Center: held by X'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should NOT win with the top row, which misses the center', async function() {
        await select2PlayerMode();
        play(0); play(3); play(1); play(4); play(2); // X fills 0,1,2; O holds the center
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText().includes('wins'), false);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should NOT win with an outer column, which misses the center', async function() {
        await select2PlayerMode();
        play(0); play(4); play(3); play(1); play(6); // X fills 0,3,6; O holds the center
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(statusText().includes('wins'), false);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should win with the middle row through the center', async function() {
        await select2PlayerMode();
        play(3); play(0); play(4); play(1); play(5); // X: 3,4,5
        assert.strictEqual(statusText().includes('Player X'), true);
        assert.strictEqual(statusText().includes('wins'), true);
    });

    it('should win with the middle column through the center', async function() {
        await select2PlayerMode();
        play(1); play(0); play(4); play(2); play(7); // X: 1,4,7
        assert.strictEqual(statusText().includes('Player X'), true);
        assert.strictEqual(statusText().includes('wins'), true);
    });

    it('should win with either diagonal through the center', async function() {
        await select2PlayerMode();
        play(0); play(1); play(4); play(2); play(8); // X: 0,4,8
        assert.strictEqual(statusText().includes('wins'), true);
        document.getElementById('resetButton').click();
        await wait(50);
        play(2); play(0); play(4); play(1); play(6); // X: 2,4,6
        assert.strictEqual(statusText().includes('Player X'), true);
        assert.strictEqual(statusText().includes('wins'), true);
    });

    it('should let the center holder be beaten only through the center, and detect a tie', async function() {
        await select2PlayerMode();
        // Full board, center held by X, no line through the center completed.
        play(0); play(2); play(1); play(5); play(3); play(7); play(4); play(8); play(6);
        assert.strictEqual(statusText().includes('Tie'), true);
    });

    it('should reset the board and clear center ownership on Reset', async function() {
        await select2PlayerMode();
        play(4);
        play(0);
        assert.strictEqual(coreText().includes('Center: held by X'), true);
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(coreText().includes('Center: empty'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

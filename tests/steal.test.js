const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-steal.html'), 'utf8');

describe('Tic Tac Steal Game Logic', function() {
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
    function steal() { document.getElementById('stealButton').click(); }
    function stealText() { return document.getElementById('stealBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }

    it('should initialize a 3x3 board with one steal per player', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(stealText().includes('X: 1 left'), true);
        assert.strictEqual(stealText().includes('O: 1 left'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place marks and switch turns normally', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should do nothing when Steal is pressed before any opponent mark exists', async function() {
        await select2PlayerMode();
        steal();
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(stealText().includes('X: 1 left'), true);
    });

    it('should flip an opponent mark, spend the steal, and pass the turn', async function() {
        await select2PlayerMode();
        play(0); // X
        play(4); // O
        steal(); // X arms steal
        assert.strictEqual(statusText().includes('stealing'), true);
        play(4); // X steals O's center
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(stealText().includes('X: 0 left'), true);
        assert.strictEqual(stealText().includes('O: 1 left'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should ignore steal clicks on own marks and empty cells, keeping the steal armed', async function() {
        await select2PlayerMode();
        play(0); // X
        play(4); // O
        steal();
        play(0); // own mark: ignored
        assert.strictEqual(cellText(0), 'X');
        play(8); // empty cell: ignored
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(stealText().includes('X: 1 left'), true);
        play(4); // opponent mark: steal succeeds
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(stealText().includes('X: 0 left'), true);
    });

    it('should not allow a second steal by the same player', async function() {
        await select2PlayerMode();
        play(0); // X
        play(4); // O
        steal();
        play(4); // X steals, now owns 0 and 4
        play(1); // O
        steal(); // X has no steals left: nothing arms
        play(1); // occupied cell, normal play also refuses
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should win by stealing the cell that completes a line', async function() {
        await select2PlayerMode();
        play(0); // X
        play(2); // O blocks the top row
        play(1); // X
        play(3); // O
        steal();
        play(2); // X steals the blocker: 0,1,2
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should still win with a normal 3 in a row and detect a tie', async function() {
        await select2PlayerMode();
        play(0); play(3); play(1); play(4); play(2);
        assert.strictEqual(statusText().includes('Player X'), true);
        assert.strictEqual(statusText().includes('wins'), true);
        document.getElementById('resetButton').click();
        await wait(50);
        play(0); play(1); play(2); play(4); play(3); play(5); play(8); play(6); play(7);
        assert.strictEqual(statusText().includes('Tie'), true);
    });

    it('should reset the board and restore both steals on Reset', async function() {
        await select2PlayerMode();
        play(0);
        play(4);
        steal();
        play(4);
        assert.strictEqual(stealText().includes('X: 0 left'), true);
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(stealText().includes('X: 1 left'), true);
        assert.strictEqual(stealText().includes('O: 1 left'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

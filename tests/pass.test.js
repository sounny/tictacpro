const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-pass.html'), 'utf8');

describe('Tic Tac Pass Game Logic', function() {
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

    function playMoves(moves) {
        for (const move of moves) {
            document.querySelectorAll('.cell')[move].click();
        }
    }

    function passText() { return document.getElementById('passBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function clickPass() { document.getElementById('passButton').click(); }

    it('should initialize a 3x3 board with one pass each', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(passText().includes('X has 1'), true);
        assert.strictEqual(passText().includes('O has 1'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place a normal mark and pass the turn without using a pass', async function() {
        await select2PlayerMode();
        playMoves([4]);
        assert.strictEqual(document.querySelectorAll('.cell')[4].textContent, 'X');
        assert.strictEqual(passText().includes('X has 1'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([4, 4]);
        assert.strictEqual(document.querySelectorAll('.cell')[4].textContent, 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should let X pass, placing no mark and giving O the turn', async function() {
        await select2PlayerMode();
        clickPass();
        const cells = document.querySelectorAll('.cell');
        cells.forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(passText().includes('X has 0'), true);
        assert.strictEqual(passText().includes('O has 1'), true);
        assert.strictEqual(statusText().includes('passed'), true);
        assert.strictEqual(statusText().includes("Player O's"), true);
    });

    it('should let each player pass only once per game', async function() {
        await select2PlayerMode();
        clickPass(); // X passes -> O turn
        playMoves([0]); // O marks
        // Now X turn, X has no passes left: clicking Pass does nothing
        clickPass();
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(passText().includes('X has 0'), true);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].textContent, 'O');
    });

    it('should flip turn parity so a pass changes who moves next', async function() {
        await select2PlayerMode();
        playMoves([0]); // X
        clickPass(); // O passes -> X again
        assert.strictEqual(passText().includes('O has 0'), true);
        playMoves([1]); // X again
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].textContent, 'X');
        assert.strictEqual(cells[1].textContent, 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should win with 3 in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should allow winning after a pass changes the order', async function() {
        await select2PlayerMode();
        // X:0, O passes, X:1, O:3, X:2 wins top row
        playMoves([0]);
        clickPass();
        playMoves([1, 3, 2]);
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should reset passes and board on Reset', async function() {
        await select2PlayerMode();
        clickPass();
        playMoves([4]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(passText().includes('X has 1'), true);
        assert.strictEqual(passText().includes('O has 1'), true);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

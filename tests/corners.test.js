const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-corners.html'), 'utf8');

describe('Tic Tac Corners Game Logic', function() {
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
    function cornerText() { return document.getElementById('cornerBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }

    it('should initialize a 3x3 board with a 0/4 corner score for both players', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(cornerText().includes('X: 0/4'), true);
        assert.strictEqual(cornerText().includes('O: 0/4'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should count a corner claim and switch turns normally', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cornerText().includes('X: 1/4'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not count a non-corner cell toward the corner score', async function() {
        await select2PlayerMode();
        play(4);
        assert.strictEqual(cornerText().includes('X: 0/4'), true);
        play(1);
        assert.strictEqual(cornerText().includes('O: 0/4'), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should win instantly by claiming all four corners without a line', async function() {
        await select2PlayerMode();
        play(0); // X corner
        play(1); // O edge
        play(2); // X corner
        play(3); // O edge
        play(6); // X corner
        play(5); // O edge
        assert.strictEqual(cornerText().includes('X: 3/4'), true);
        play(8); // X fourth corner — no 3-in-a-row (0,2,6,8 forms no line)
        assert.strictEqual(cornerText().includes('X: 4/4'), true);
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should still win with a normal 3 in a row', async function() {
        await select2PlayerMode();
        play(0); play(3); play(1); play(4); play(2);
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should detect a tie when the board fills with no line and no corner sweep', async function() {
        await select2PlayerMode();
        play(0); play(1); play(2); play(4); play(3); play(5); play(8); play(6); play(7);
        assert.strictEqual(statusText().includes('Tie'), true);
    });

    it('should reset the board and corner score on Reset', async function() {
        await select2PlayerMode();
        play(0);
        play(1);
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(cornerText().includes('X: 0/4'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

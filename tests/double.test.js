const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-double.html'), 'utf8');

describe('Tic Tac Double Game Logic', function() {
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
    function doubleText() { return document.getElementById('doubleBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return document.querySelectorAll('.cell')[i].textContent; }

    it('should initialize a 3x3 board with X placing only 1 opening mark', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(doubleText().includes('place 1 mark'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should switch to O after X places its single opening mark', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
        assert.strictEqual(doubleText().includes('2 marks left'), true);
    });

    it('should keep the turn with O after the first of its two marks', async function() {
        await select2PlayerMode();
        play(0); // X opening (1 mark)
        play(1); // O first mark
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
        assert.strictEqual(doubleText().includes('1 mark left'), true);
    });

    it('should switch back to X after O places both of its marks', async function() {
        await select2PlayerMode();
        play(0); // X
        play(1); // O
        play(3); // O second mark
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        assert.strictEqual(doubleText().includes('2 marks left'), true);
    });

    it('should give X two marks on its second turn', async function() {
        await select2PlayerMode();
        play(0); // X opening
        play(1); play(3); // O pair
        play(4); // X first of pair — turn must stay with X
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        play(7); // X second of pair (not 8, which would complete the 0-4-8 diagonal)
        assert.strictEqual(cellText(7), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        play(4);
        play(4);
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should win on the first mark of a pair when it completes 3 in a row', async function() {
        await select2PlayerMode();
        play(0); // X opening
        play(3); play(4); // O pair
        play(1); play(6); // X pair — X now has 0,1,6
        play(5); // O first mark of its pair completes the middle row 3,4,5
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player O'), true);
    });

    it('should detect a win completed by a double-move player', async function() {
        await select2PlayerMode();
        play(0); // X opening
        play(4); play(8); // O pair (diagonal blocked at 0)
        play(1); play(2); // X pair completes top row 0,1,2 on its second mark
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should reset the board and the opening single-mark rule on Reset', async function() {
        await select2PlayerMode();
        play(0);
        play(1);
        document.getElementById('resetButton').click();
        await wait(50);
        document.querySelectorAll('.cell').forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(doubleText().includes('place 1 mark'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

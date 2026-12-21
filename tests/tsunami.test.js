const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-tsunami.html'), 'utf8');

describe('Tic Tac Tsunami Game Logic', function() {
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
        // Pin the wave direction: Math.random() 0 picks 'North'.
        window.Math.random = () => 0;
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

    function cells() {
        return document.querySelectorAll('.cell');
    }

    function marks() {
        return [...cells()].map(cell => cell.textContent);
    }

    it('should initialize a 4x4 grid', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 16);
        assert.ok(document.getElementById('status').textContent.includes('turn'));
    });

    it('places marks and alternates players', async function() {
        await select2PlayerMode();
        cells()[5].click();
        assert.strictEqual(marks()[5], 'X');
        cells()[6].click();
        assert.strictEqual(marks()[6], 'O');
    });

    it('ignores clicks on occupied cells', async function() {
        await select2PlayerMode();
        cells()[5].click();
        cells()[5].click();
        assert.strictEqual(marks()[5], 'X');
        assert.strictEqual(marks().filter(Boolean).length, 1);
    });

    it('a tsunami every third move pushes every piece one cell north', async function() {
        this.timeout(5000);
        await select2PlayerMode();
        cells()[5].click();   // X
        cells()[10].click();  // O
        cells()[14].click();  // X, third move triggers the wave
        await wait(900);
        const board = marks();
        assert.strictEqual(board[1], 'X', 'X pushed from 5 to 1');
        assert.strictEqual(board[6], 'O', 'O pushed from 10 to 6');
        assert.strictEqual(board[10], 'X', 'X pushed from 14 to 10');
        assert.strictEqual(board.filter(Boolean).length, 3);
    });

    it('pieces pushed off the board are washed away', async function() {
        this.timeout(5000);
        await select2PlayerMode();
        cells()[1].click();   // X on the north edge
        cells()[10].click();  // O
        cells()[14].click();  // X, third move triggers the wave
        await wait(900);
        const board = marks();
        assert.strictEqual(board.filter(m => m === 'X').length, 1, 'edge X washed away');
        assert.strictEqual(board[6], 'O');
        assert.strictEqual(board[10], 'X');
    });

    it('reset clears the board', async function() {
        await select2PlayerMode();
        cells()[5].click();
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(marks().filter(Boolean).length, 0);
    });

    it('change mode returns to mode selection', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(50);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });
});

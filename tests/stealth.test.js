const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-stealth.html'), 'utf8');

describe('Tic Tac Stealth Game Logic', function() {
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

    it('should initialize correctly when mode is selected', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 9);
        assert.strictEqual(document.getElementById('status').textContent.includes("turn"), true);
    });

    it('should hide the most recent mark as stealth', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        cells[0].click();
        assert.strictEqual(cells[0].textContent, '?', 'Latest mark should be hidden');
        assert.strictEqual(cells[0].classList.contains('stealth'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should reveal the previous mark when the opponent moves', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        cells[0].click(); // X, hidden
        cells[1].click(); // O, hidden; X revealed
        assert.strictEqual(cells[0].textContent, 'X', 'Previous mark should be revealed');
        assert.strictEqual(cells[0].classList.contains('stealth'), false);
        assert.strictEqual(cells[1].textContent, '?', 'New mark should now be hidden');
        assert.strictEqual(cells[1].classList.contains('stealth'), true);
    });

    it('should not allow playing in a hidden (occupied) cell', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        cells[0].click(); // X hidden at 0
        cells[0].click(); // O tries the hidden cell
        assert.strictEqual(cells[0].textContent, '?', 'Hidden cell should stay hidden and occupied');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true, 'Turn should not switch');
    });

    it('should detect a win and reveal all marks at game end', async function() {
        await select2PlayerMode();
        const moves = [0, 3, 1, 4, 2]; // X completes the top row
        for (const move of moves) {
            const cells = document.querySelectorAll('.cell');
            cells[move].click();
        }
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), true);
        assert.strictEqual(cells[2].textContent, 'X', 'Winning mark should be revealed at game end');
        assert.strictEqual(cells[2].classList.contains('stealth'), false);
    });

    it('should reset the game and clear stealth state', async function() {
        await select2PlayerMode();
        let cells = document.querySelectorAll('.cell');
        cells[0].click();
        document.getElementById('resetButton').click();
        await wait(50);
        cells = document.querySelectorAll('.cell');
        cells.forEach(cell => {
            assert.strictEqual(cell.textContent, '');
            assert.strictEqual(cell.classList.contains('stealth'), false);
        });
        assert.strictEqual(document.getElementById('status').textContent.includes("turn"), true);
    });
});

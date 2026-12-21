const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-ban.html'), 'utf8');

describe('Tic Tac Ban Game Logic', function() {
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
            const cells = document.querySelectorAll('.cell');
            cells[move].click();
        }
    }

    it('should initialize a 3x3 board in the ban phase', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 9);
        assert.strictEqual(document.getElementById('status').textContent.includes('ban'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
    });

    it('should record X ban then pass the ban to O without placing a mark', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        cells[0].click();
        assert.strictEqual(cells[0].classList.contains('banned'), true);
        assert.strictEqual(cells[0].textContent, '⊘');
        assert.strictEqual(document.getElementById('status').textContent.includes('Player O'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('ban'), true);
    });

    it('should start play with X after both bans', async function() {
        await select2PlayerMode();
        playMoves([0, 8]);
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].classList.contains('banned'), true);
        assert.strictEqual(cells[8].classList.contains('banned'), true);
    });

    it('should not allow the same cell to be banned twice or played on when banned', async function() {
        await select2PlayerMode();
        playMoves([0, 0]);
        // Second click on banned cell 0 should be ignored: still O's ban turn
        assert.strictEqual(document.getElementById('status').textContent.includes('Player O'), true);
        playMoves([8]);
        const cells = document.querySelectorAll('.cell');
        cells[0].click();
        assert.strictEqual(cells[0].textContent, '⊘', 'Banned cell must stay banned, not become a mark');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([0, 8, 3]);
        const cells = document.querySelectorAll('.cell');
        cells[3].click();
        assert.strictEqual(cells[3].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should detect a win with three in a row on the remaining cells', async function() {
        await select2PlayerMode();
        // Bans: X bans 0, O bans 8. Then X takes the middle row 3,4,5.
        playMoves([0, 8, 3, 1, 4, 2, 5]);
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
    });

    it('should declare a tie when all unbanned cells fill with no winner', async function() {
        await select2PlayerMode();
        // Bans 4 (center) and 0. Fill the other 7 cells without a line:
        // X: 1,5,6,8  O: 2,3,7  -> check no row/col/diag is uniform.
        // Order: X1, O2, X5, O3, X6, O7, X8
        playMoves([4, 0, 1, 2, 5, 3, 6, 7, 8]);
        assert.strictEqual(document.getElementById('status').textContent.includes('Tie'), true);
    });

    it('should reset back to the ban phase and clear bans', async function() {
        await select2PlayerMode();
        playMoves([0, 8, 3]);
        document.getElementById('resetButton').click();
        await wait(50);
        const cells = document.querySelectorAll('.cell');
        cells.forEach(cell => {
            assert.strictEqual(cell.textContent, '');
            assert.strictEqual(cell.classList.contains('banned'), false);
        });
        assert.strictEqual(document.getElementById('status').textContent.includes('ban'), true);
    });
});

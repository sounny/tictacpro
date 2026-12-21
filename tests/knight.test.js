const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-knight.html'), 'utf8');

describe('Tic Tac Knight Game Logic', function() {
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

    it('should initialize a 4x4 board when mode is selected', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 16);
        assert.strictEqual(document.getElementById('status').textContent.includes("turn"), true);
    });

    it('should allow any cell for the first move', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        cells[7].click();
        assert.strictEqual(cells[7].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should reject a move that is not a knight move from the player\'s last mark', async function() {
        await select2PlayerMode();
        playMoves([0, 15]); // X at 0, O at 15 (both free first moves)
        const cells = document.querySelectorAll('.cell');
        cells[1].click(); // 1 is adjacent to 0, not a knight's move away
        assert.strictEqual(cells[1].textContent, '', 'Non-knight move should be rejected');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true, 'Turn should not switch');
    });

    it('should accept a knight move and highlight legal moves', async function() {
        await select2PlayerMode();
        playMoves([0, 15]); // X at 0, O at 15
        const cells = document.querySelectorAll('.cell');
        // From 0 (top-left corner) the knight moves are 6 and 9
        assert.strictEqual(cells[6].classList.contains('legal'), true);
        assert.strictEqual(cells[9].classList.contains('legal'), true);
        assert.strictEqual(cells[1].classList.contains('legal'), false);
        cells[6].click();
        assert.strictEqual(cells[6].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([0, 15]);
        const cells = document.querySelectorAll('.cell');
        cells[0].click(); // Occupied by X
        assert.strictEqual(cells[0].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
    });

    it('should allow a free move when no knight move is open', async function() {
        await select2PlayerMode();
        // Scripted game: X hops 13 -> 6 -> 0. From cell 0 the only knight targets
        // are 6 (X's own mark) and 9 (O's mark), so X's next move is a free move.
        playMoves([13, 7, 6, 9, 0, 2]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
        cells[15].click(); // Not a knight move from 2, but no knight move is open
        assert.strictEqual(cells[15].textContent, 'X', 'Free move should be accepted when stuck');
    });

    it('should detect a win with three in a row', async function() {
        await select2PlayerMode();
        // X hops 0 -> 9 -> 2 -> 4 -> 10 -> 1, completing the top row 0,1,2 on the last move.
        playMoves([0, 15, 9, 6, 2, 13, 4, 11, 10, 5, 1]);
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
    });

    it('should reset the game and clear knight state', async function() {
        await select2PlayerMode();
        playMoves([0, 15, 6]);
        document.getElementById('resetButton').click();
        await wait(50);
        const cells = document.querySelectorAll('.cell');
        cells.forEach(cell => assert.strictEqual(cell.textContent, ''));
        // After reset the first move is free again: cell 1 (not a knight move from anywhere relevant) works
        cells[1].click();
        assert.strictEqual(cells[1].textContent, 'X');
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-shrink.html'), 'utf8');

describe('Tic Tac Shrink Game Logic', function() {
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

    function stageText() {
        return document.getElementById('stageBoard').textContent;
    }

    // Ten moves with no 4-in-a-row for either side; the 10th triggers the shrink.
    // X ends with inner marks on 12 and 18, O with an inner mark on 7.
    const SHRINK_MOVES = [12, 0, 2, 14, 10, 7, 18, 23, 21, 5];

    it('should initialize a 5x5 board in the unshrunk stage', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 25);
        assert.strictEqual(stageText().includes('5x5'), true);
        assert.strictEqual(stageText().includes('4 in a row'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
    });

    it('should place a mark and pass the turn', async function() {
        await select2PlayerMode();
        playMoves([12]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[12].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([12, 12]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[12].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should win with 4 in a row before the shrink', async function() {
        await select2PlayerMode();
        // X takes 0,1,2,3 across the top row while O plays 5,6,7 (only 3, not enough pre-shrink).
        playMoves([0, 5, 1, 6, 2, 7, 3]);
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
    });

    it('should not shrink before 10 moves', async function() {
        await select2PlayerMode();
        playMoves(SHRINK_MOVES.slice(0, 9));
        assert.strictEqual(stageText().includes('5x5'), true);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].textContent, 'O', 'Ring marks still present before the shrink');
    });

    it('should lock the outer ring and clear its marks after 10 moves', async function() {
        await select2PlayerMode();
        playMoves(SHRINK_MOVES);
        assert.strictEqual(stageText().includes('3x3'), true);
        assert.strictEqual(stageText().includes('locked'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('shrank'), true);
        const cells = document.querySelectorAll('.cell');
        // Ring cells are locked, whatever mark they held is gone.
        assert.strictEqual(cells[0].classList.contains('locked'), true);
        assert.strictEqual(cells[0].textContent, '⊘');
        assert.strictEqual(cells[24].classList.contains('locked'), true);
        // Inner marks survive the shrink.
        assert.strictEqual(cells[12].textContent, 'X');
        assert.strictEqual(cells[18].textContent, 'X');
        assert.strictEqual(cells[7].textContent, 'O');
        // Turn passes to X after O's 10th move.
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's"), true);
    });

    it('should not allow playing on a locked ring cell', async function() {
        await select2PlayerMode();
        playMoves(SHRINK_MOVES);
        playMoves([0]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[0].classList.contains('locked'), true);
        assert.strictEqual(cells[0].textContent, '⊘');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn") || document.getElementById('status').textContent.includes("Player X's"), true);
    });

    it('should win with 3 in a row on the inner board after the shrink', async function() {
        await select2PlayerMode();
        playMoves(SHRINK_MOVES);
        // X already holds 12 and 18 inside; 6 completes the inner diagonal 6,12,18.
        playMoves([6]);
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
    });

    it('should end in a tie when the inner board fills with no line after the shrink', async function() {
        await select2PlayerMode();
        // Inner marks build toward the classic tied pattern
        // X O X / X O O / O X X; ring moves (0 by X, 24 by O) vanish at the shrink.
        playMoves([6, 7, 8, 12, 11, 13, 17, 16, 0, 24]);
        assert.strictEqual(stageText().includes('3x3'), true);
        // Only inner cell 18 is empty; X fills it and no inner line is completed.
        playMoves([18]);
        assert.strictEqual(document.getElementById('status').textContent.includes("It's a Tie!"), true);
    });

    it('should reset to a full 5x5 board on Reset', async function() {
        await select2PlayerMode();
        playMoves(SHRINK_MOVES);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(stageText().includes('5x5'), true);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 25);
        cells.forEach(cell => {
            assert.strictEqual(cell.textContent, '');
            assert.strictEqual(cell.classList.contains('locked'), false);
        });
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
    });
});

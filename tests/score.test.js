const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-score.html'), 'utf8');

describe('Tic Tac Score Game Logic', function() {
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

    function scoreText() {
        return document.getElementById('scoreBoard').textContent;
    }

    it('should initialize a 3x3 board with a 0-0 score', async function() {
        await select2PlayerMode();
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells.length, 9);
        assert.strictEqual(scoreText().includes('X: 0'), true);
        assert.strictEqual(scoreText().includes('O: 0'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
    });

    it('should place a mark and pass the turn without scoring', async function() {
        await select2PlayerMode();
        playMoves([4]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[4].textContent, 'X');
        assert.strictEqual(scoreText().includes('X: 0'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([4, 4]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[4].textContent, 'X');
        assert.strictEqual(document.getElementById('status').textContent.includes("Player O's turn"), true);
    });

    it('should score a point for completing a line and clear the board for a new round', async function() {
        await select2PlayerMode();
        // X takes the top row 0,1,2 while O plays 3,4.
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(scoreText().includes('X: 1'), true);
        assert.strictEqual(scoreText().includes('O: 0'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('scores a point'), true);
        const cells = document.querySelectorAll('.cell');
        cells.forEach(cell => assert.strictEqual(cell.textContent, ''));
    });

    it('should keep playing after a point — the match is not over at 1 point', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), false);
        playMoves([8]);
        const cells = document.querySelectorAll('.cell');
        assert.strictEqual(cells[8].textContent, 'X', 'New round should accept moves, X starts');
    });

    it('should win the match when a player reaches 2 points', async function() {
        await select2PlayerMode();
        // Round 1: X top row. Round 2 (board cleared, X starts): X top row again.
        playMoves([0, 3, 1, 4, 2, 0, 3, 1, 4, 2]);
        assert.strictEqual(scoreText().includes('X: 2'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
    });

    it('should restart a tied round with no point awarded', async function() {
        await select2PlayerMode();
        // Fill the board with no line: X O X / X O O / O X X
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(scoreText().includes('X: 0'), true);
        assert.strictEqual(scoreText().includes('O: 0'), true);
        assert.strictEqual(document.getElementById('status').textContent.includes('Round tied'), true);
        const cells = document.querySelectorAll('.cell');
        cells.forEach(cell => assert.strictEqual(cell.textContent, ''));
    });

    it('should reset scores and board on Reset', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2, 8]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(scoreText().includes('X: 0'), true);
        assert.strictEqual(scoreText().includes('O: 0'), true);
        const cells = document.querySelectorAll('.cell');
        cells.forEach(cell => assert.strictEqual(cell.textContent, ''));
        assert.strictEqual(document.getElementById('status').textContent.includes("Player X's turn"), true);
    });
});

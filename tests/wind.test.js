const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-wind.html'), 'utf8');

describe('Tic Tac Wind Game Logic', function() {
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        this.timeout(10000);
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

    function cells() { return document.getElementById('gameBoard').children; }
    function statusText() { return document.getElementById('status').textContent; }
    function windText() { return document.getElementById('windInfo').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function markCount(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }

    // Play a move with the wind gust pinned: Math.random is re-armed
    // immediately before each click (the Tailwind CDN also calls it
    // asynchronously), and the gust consumes the first two values —
    // one picks the row, the next the direction.
    function playWith(i, row, direction) {
        const rowValue = [0, 0.34, 0.67][row];
        const dirValue = direction === 'left' ? 0.1 : 0.9;
        const queue = [rowValue, dirValue];
        window.Math.random = () => (queue.length ? queue.shift() : 0);
        cells()[i].click();
    }
    function playMovesWith(moves) {
        for (const [i, row, direction] of moves) playWith(i, row, direction);
    }

    it('should initialize a 3x3 board with X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should shift the gust row left after a move', async function() {
        await select2PlayerMode();
        playWith(0, 0, 'left'); // X at 0, row 0 rotates left so X lands at 2
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(windText(), 'Wind gust! Row 1 shifted left.');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should shift the gust row right after a move', async function() {
        await select2PlayerMode();
        playWith(0, 0, 'right'); // X at 0, row 0 rotates right so X lands at 1
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(windText(), 'Wind gust! Row 1 shifted right.');
    });

    it('should gust only the chosen row, leaving other rows alone', async function() {
        await select2PlayerMode();
        playWith(4, 0, 'left'); // centre mark, gust hits empty row 0
        assert.strictEqual(cellText(4), 'X');
        [0, 1, 2, 3, 5, 6, 7, 8].forEach(i => assert.strictEqual(cellText(i), ''));
        assert.strictEqual(windText(), 'Wind gust! Row 1 shifted left.');
    });

    it('should shift existing marks in the gust row too', async function() {
        await select2PlayerMode();
        // Verified against a replica: X stays at 0 (gust on empty row 2),
        // then O plays 1 and the row-0 gust moves O to 0 and X to 2.
        playMovesWith([[0, 2, 'left'], [1, 0, 'left']]);
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(cellText(1), '');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow replaying a cell vacated by the gust', async function() {
        await select2PlayerMode();
        playWith(0, 0, 'left'); // X vacates 0 by gusting to 2
        playWith(0, 2, 'left'); // 0 is empty again, O plays there (gust elsewhere)
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(markCount('X'), 1);
        assert.strictEqual(markCount('O'), 1);
    });

    it('should ignore a click on a cell a mark gusted into', async function() {
        await select2PlayerMode();
        playWith(0, 0, 'left'); // X gusts into 2
        playWith(2, 0, 'left'); // occupied after the gust: ignored
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game when a player has only two in a row', async function() {
        await select2PlayerMode();
        // Gusts pinned to the empty bottom row, so marks stay put:
        // X X . / O . . / . . . — two on the top row, no win.
        playMovesWith([[0, 2, 'left'], [3, 2, 'left'], [1, 2, 'left']]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with a row when the gusts blow elsewhere', async function() {
        await select2PlayerMode();
        playMovesWith([[0, 2, 'left'], [3, 2, 'left'], [1, 2, 'left'], [4, 2, 'left'], [2, 2, 'left']]);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with a row after gusts on the played rows', async function() {
        await select2PlayerMode();
        // Verified against a replica: every gust rotates the row just
        // played in (left), which keeps each mark in its own row; O
        // completes the bottom row on the last move.
        playMovesWith([[0, 0, 'left'], [6, 2, 'left'], [1, 0, 'left'], [7, 2, 'left'], [3, 1, 'left'], [8, 2, 'left']]);
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        // Full-board sequence verified against a replica of the gust
        // logic: the final board X X O / O O X / X X O contains no
        // winning line, and no earlier move completes one either.
        playMovesWith([
            [0, 0, 'left'], [0, 0, 'left'], [0, 0, 'left'],
            [3, 0, 'left'], [4, 0, 'left'], [5, 0, 'left'],
            [6, 0, 'right'], [7, 1, 'right'], [8, 2, 'right']
        ]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(markCount('X'), 5);
        assert.strictEqual(markCount('O'), 4);
    });

    it('should reset the board and turn when Reset is clicked', async function() {
        await select2PlayerMode();
        playMovesWith([[0, 2, 'left'], [4, 2, 'left']]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        playWith(0, 0, 'left'); // gusts still work after a reset
        assert.strictEqual(cellText(2), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

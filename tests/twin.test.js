const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../twin-tac-toe.html'), 'utf8');

// Twin mechanic: 5x5 board, the usual 3-in-a-row lines (48 of them:
// rows, columns and both diagonals, starting anywhere they fit), but
// a single line does NOT win. The first player to complete TWO
// separate lines wins. All sequences below were pre-verified against
// a Python replica of the winning-lines generation and line counting.
describe('Twin Tac Toe Game Logic', function() {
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
        document.getElementById('vsPlayer').click();
    });

    function cells() { return document.getElementById('gameBoard').children; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function markCount(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

    it('should initialize a 5x5 board with X to move', async function() {
        assert.strictEqual(cells().length, 25);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player X turn');
    });

    it('should switch players after a valid move', async function() {
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), 'Player O turn');
        play(1);
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(statusText(), 'Player X turn');
    });

    it('should ignore a click on an occupied cell', async function() {
        play(0);
        play(0); // occupied: ignored, still O's turn
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), 'Player O turn');
    });

    it('should not end the game when a player completes only one line', async function() {
        playMoves([0, 3, 1, 4, 2]); // X completes the 0-1-2 line only
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), 'Player O turn');
    });

    it('should let X win by completing a second separate line', async function() {
        // X first completes 0-1-2, then the 0-5-10 column line.
        playMoves([0, 3, 1, 4, 2, 8, 5, 9, 10]);
        assert.strictEqual(cellText(10), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win by completing two lines', async function() {
        // O completes 0-1-2, then a second line through 6 and 11;
        // X completes only one line (3-8-13) along the way.
        playMoves([3, 0, 4, 1, 8, 2, 9, 6, 13, 11]);
        assert.strictEqual(cellText(11), 'O');
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should win at once when one move completes two lines', async function() {
        // X builds 1, 2, 5 and 10; playing 0 completes both the
        // 0-1-2 row line and the 0-5-10 column line in one move.
        playMoves([1, 24, 2, 23, 5, 18, 10, 19, 0]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should not count two marks in a line as any progress toward a win', async function() {
        playMoves([0, 5, 1]); // X has two of 0-1-2, no line yet
        assert.strictEqual(statusText(), 'Player O turn');
        assert.strictEqual(markCount('X'), 2);
    });

    it('should end in a tie on a full board where neither player has two lines', async function() {
        // Verified full board: X completes exactly one line, O none,
        // so no ordering of these marks can end the game early.
        playMoves([2, 0, 3, 1, 5, 4, 6, 7, 9, 8, 12, 10, 13, 11, 15,
            14, 16, 17, 19, 18, 22, 20, 23, 21, 24]);
        assert.strictEqual(statusText(), "It's a tie!");
        assert.strictEqual(markCount('X'), 13);
        assert.strictEqual(markCount('O'), 12);
    });

    it('should reset the board and the completed-line counts', async function() {
        playMoves([0, 3, 1, 4, 2]); // X has one line banked
        document.getElementById('resetButton').click();
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player X turn');
        // The same single line after reset must not win: the banked
        // line from before the reset was cleared with the board.
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player O turn');
    });

    it('should return to mode selection when Change Mode is clicked', async function() {
        play(0);
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('should let the computer answer with an O in vs Computer mode', async function() {
        document.getElementById('changeModeButton').click();
        document.getElementById('vsComputer').click();
        assert.strictEqual(statusText(), 'Player X turn');
        play(12); // X takes the centre; the computer replies after 600ms
        await wait(900);
        assert.strictEqual(markCount('X'), 1);
        assert.strictEqual(markCount('O'), 1);
        assert.strictEqual(statusText(), 'Player X turn');
    });
});

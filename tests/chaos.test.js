const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-chaos.html'), 'utf8');

// Tic Tac Chaos: classic play starting on a 3x3 board, but after
// certain moves the board randomly changes size between 3x3 and
// 4x4. shouldChangeBoardSize() only rolls on moves where
// moveCount % 3 === 0 or moveCount % 4 === 0 (and moveCount >= 2),
// succeeding when Math.random() < 0.5. The size change itself
// happens in a 300ms setTimeout, and the turn switches only after
// it lands. Marks transfer by row/column: old cell (i, j) lands on
// new cell (i, j) of the new board, so expanding pads the right
// column and bottom rows with empty cells, while shrinking drops
// or overwrites marks that fall outside the 3x3 grid.
// Winning needs a full line of the current board size: 3 in a row
// on 3x3, 4 in a row on 4x4.
// Tests pin Math.random to a constant: 0 forces every eligible
// chaos roll to succeed, 0.99 makes every roll fail. The stub is
// re-armed between moves when a sequence needs both.
// All move sequences below were pre-verified against a replica of
// the transfer and win logic.
describe('Tic Tac Chaos Game Logic', function() {
    this.timeout(10000);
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

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    function setRandom(value) { window.Math.random = () => value; }
    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }
    async function selectVsComputerMode() {
        document.getElementById('vsComputer').click();
        await wait(50);
    }
    function cells() { return document.querySelectorAll('.cell'); }
    function cellText(i) { return cells()[i].textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function modalText() { return document.getElementById('modalMessage').textContent; }
    function indicatorText() { return document.getElementById('boardSizeIndicator').textContent.trim(); }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    // Plays X0, O4, X1 with the chaos roll forced, leaving an
    // expanded 4x4 board: X on 0 and 1, O transferred 4 -> 5,
    // and Player O to move. Ends with the roll pinned to fail so
    // later eligible moves do not change the size again.
    async function expandBoard() {
        setRandom(0);
        playMoves([0, 4, 1]); // move 3 is the first eligible roll
        await wait(500); // chaos change lands after 300ms
        setRandom(0.99);
    }

    it('should initialize a 3x3 board with Player X to move', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(indicatorText(), 'Board: 3x3');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not change size on the first two moves even when the roll would succeed', async function() {
        setRandom(0);
        await select2PlayerMode();
        playMoves([0, 4]); // moveCount 1 and 2 are never eligible
        await wait(400);
        assert.strictEqual(cells().length, 9);
        assert.strictEqual(indicatorText(), 'Board: 3x3');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow playing in an already occupied cell', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        play(0);
        play(0); // occupied: ignored, still O to move
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should stay 3x3 when the chaos roll fails on an eligible move', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        playMoves([0, 4, 1]); // move 3 rolls, but 0.99 fails the 50% check
        await wait(400);
        assert.strictEqual(cells().length, 9);
        assert.strictEqual(indicatorText(), 'Board: 3x3');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should expand to 4x4 on a successful chaos roll, transferring marks by row and column', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        await expandBoard();
        assert.strictEqual(cells().length, 16);
        assert.strictEqual(indicatorText(), 'Board: 4x4');
        assert.strictEqual(modalText(), 'CHAOS! The board just changed to 4x4!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
        // X marks stay on 0 and 1; O's centre mark moves 4 -> 5.
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(cellText(4), '');
        // The turn switches only once the change has landed.
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should treat a transferred mark as occupied and a padded cell as playable', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        await expandBoard();
        play(5); // O's transferred mark: ignored, still O to move
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), "Player O's turn");
        play(3); // padded right-column cell of the 4x4 board
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not end the game for three in a row on the 4x4 board', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        await expandBoard();
        playMoves([15, 2, 14]); // X now holds 0, 1, 2 — not a win at size 4
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should let X win with four in a row on the 4x4 board', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        await expandBoard();
        playMoves([15, 2, 14, 3]); // X completes the 0-1-2-3 top row
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
    });

    it('should shrink back to 3x3 on a later successful chaos roll', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        await expandBoard();
        playMoves([15, 10]); // moves 4 and 5, rolls pinned to fail
        setRandom(0);
        play(14); // move 6 is eligible again and the roll succeeds
        await wait(500);
        setRandom(0.99);
        assert.strictEqual(cells().length, 9);
        assert.strictEqual(indicatorText(), 'Board: 3x3');
        assert.strictEqual(modalText(), 'CHAOS! The board just changed to 3x3!');
        // Transfer back: X keeps 0 and 1, O's mark on 5 lands on 4,
        // X's mark on 10 lands on 8, and both O marks on the
        // dropped bottom row (14, 15) are lost.
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should let X win the top row on the 3x3 board', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
    });

    it('should let O win the middle row on the 3x3 board', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 8, 5]);
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should not end the game for two in a row', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        playMoves([0, 3, 1]);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should detect a tie on a full 3x3 board with no line', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(marks('X'), 5);
        assert.strictEqual(marks('O'), 4);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(modalText(), "It's a Tie! Well played by both sides.");
    });

    it('should not allow moves after the game has ended', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]); // X wins the top row
        play(8);
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should reset to a fresh 3x3 board after an expansion', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        await expandBoard();
        assert.strictEqual(cells().length, 16);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(indicatorText(), 'Board: 3x3');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow changing game mode', async function() {
        setRandom(0.99);
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should have the computer take the centre in vs Computer mode', async function() {
        setRandom(0); // X starts; centre is the computer's first choice
        await selectVsComputerMode();
        assert.strictEqual(statusText(), "Player X's turn");
        play(0);
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(cells().length, 9);
        assert.strictEqual(statusText(), "Player X's turn");
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-freeze.html'), 'utf8');

// Freeze mechanic: after every non-winning move, one random empty cell
// freezes ('F', shown as ❄) and is blocked for the rest of the game.
// Every move therefore consumes two cells (the mark plus the freeze), so
// a game lasts at most five moves: X places three marks, O only two.
// X can win on move five; O can never reach three marks, so the only
// other outcome is a tie when the last cell is filled. All sequences
// below were pre-verified against a Python replica of the game logic.
// The Math.random stub returns 0, so the freeze always lands on the
// first empty cell; the stub is re-armed immediately before each click
// because the Tailwind CDN also calls Math.random asynchronously.
describe('Tic Tac Freeze Game Logic', function() {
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
        window.Math.random = () => 0;
        document.getElementById('vsPlayer').click();
    });

    function cells() { return document.getElementById('gameBoard').children; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function markCount(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }
    function frozenCount() {
        return Array.from(cells()).filter(c => c.classList.contains('frozen')).length;
    }
    function play(i) {
        window.Math.random = () => 0; // freeze = first empty cell
        cells()[i].click();
    }
    function playMoves(moves) { moves.forEach(play); }

    it('should initialize a 3x3 board with X to move and nothing frozen', async function() {
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(frozenCount(), 0);
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should freeze the first empty cell after a move', async function() {
        play(4); // X takes the center, cell 0 freezes
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(cellText(0), '❄');
        assert.strictEqual(cells()[0].classList.contains('frozen'), true);
        assert.strictEqual(frozenCount(), 1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should freeze exactly one more cell after every move', async function() {
        playMoves([4, 8]); // X center (freeze 0), O corner 8 (freeze 1)
        assert.strictEqual(markCount('X'), 1);
        assert.strictEqual(markCount('O'), 1);
        assert.strictEqual(frozenCount(), 2);
        assert.strictEqual(cellText(1), '❄');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should block a move on a frozen cell without spending the turn', async function() {
        play(4); // cell 0 is now frozen
        play(0); // frozen: rejected, no mark, still O's turn
        assert.strictEqual(cellText(0), '❄');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(frozenCount(), 1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should ignore a click on an occupied cell', async function() {
        play(0); // X, freeze lands on 1
        play(0); // occupied: ignored, still O's turn, no extra freeze
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(frozenCount(), 1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game when a player has only two in a row', async function() {
        playMoves([0, 2, 4]); // X has 0 and 4 on the diagonal, needs 8
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with a diagonal once the freezes clear the path', async function() {
        // Freezes land on 1, 3, 5, 7 (first empty each time), leaving
        // the 0-4-8 diagonal open for X's three marks.
        playMoves([0, 2, 4, 6, 8]);
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(document.getElementById('modalMessage').textContent,
            'Player X is the winner! Congratulations!');
    });

    it('should not freeze a cell after the winning move', async function() {
        playMoves([0, 2, 4, 6, 8]); // four freezes from the first four moves only
        assert.strictEqual(frozenCount(), 4);
        assert.strictEqual(markCount('X'), 3);
        assert.strictEqual(markCount('O'), 2);
    });

    it('should end in a tie when the last empty cell is filled with no line', async function() {
        // Freezes land on 1, 3, 5, 6; X's final mark on 7 fills the
        // board with no winning line for either player.
        playMoves([0, 2, 4, 8, 7]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(markCount('X'), 3);
        assert.strictEqual(markCount('O'), 2);
        assert.strictEqual(frozenCount(), 4);
    });

    it('should reset the board and the frozen cells when Reset is clicked', async function() {
        playMoves([4, 8]);
        document.getElementById('resetButton').click();
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(frozenCount(), 0);
        assert.strictEqual(statusText(), "Player X's turn");
        play(4); // freezing still works after a reset
        assert.strictEqual(cellText(0), '❄');
        assert.strictEqual(frozenCount(), 1);
    });

    it('should return to mode selection when Change Mode is clicked', async function() {
        play(4);
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
    });

    it('should start vs Computer mode with X to move when the starter roll favours X', async function() {
        document.getElementById('changeModeButton').click();
        window.Math.random = () => 0; // starter roll < 0.5, so X starts
        document.getElementById('vsComputer').click();
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), false);
        assert.strictEqual(statusText(), "Player X's turn");
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
    });
});

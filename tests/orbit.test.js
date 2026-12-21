const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-orbit.html'), 'utf8');

// Tic Tac Orbit: classic 3x3 play, except playing on an edge pulls
// the nearest clockwise corner one space clockwise when the edge
// beyond that corner is empty:
//   top edge (1)    pulls corner 2 -> 5
//   right edge (5)  pulls corner 8 -> 7
//   bottom edge (7) pulls corner 6 -> 3
//   left edge (3)   pulls corner 0 -> 1
// The shift happens before the win check, applies to either
// player's corner mark, and does nothing when the corner is empty
// or the target edge is occupied. Corner and centre moves never
// shift anything.
// In PvC the starting player is random; tests pin Math.random to
// 0 so X starts and the computer's corner pick is the first
// available corner.
// All move sequences below were pre-verified against a replica of
// the orbit logic.
describe('Tic Tac Orbit Game Logic', function() {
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
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not shift anything when an edge is played next to an empty corner', async function() {
        await select2PlayerMode();
        play(1); // top edge; corner 2 is empty, so nothing orbits
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(marks('X'), 1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should pull corner 2 to cell 5 when the top edge is played', async function() {
        await select2PlayerMode();
        playMoves([2, 4, 1]); // X corner, O centre, X top edge
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should pull corner 8 to cell 7 when the right edge is played', async function() {
        await select2PlayerMode();
        playMoves([8, 4, 5]); // X corner, O centre, X right edge
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(cellText(7), 'X');
        assert.strictEqual(cellText(5), 'X');
    });

    it('should pull corner 6 to cell 3 when the bottom edge is played', async function() {
        await select2PlayerMode();
        playMoves([6, 4, 7]); // X corner, O centre, X bottom edge
        assert.strictEqual(cellText(6), '');
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(cellText(7), 'X');
    });

    it('should pull corner 0 to cell 1 when the left edge is played', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 3]); // X corner, O centre, X left edge
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(3), 'X');
    });

    it('should not shift the corner when the target edge is occupied', async function() {
        await select2PlayerMode();
        playMoves([2, 5, 1]); // O occupies target 5, so X's corner stays on 2
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(cellText(1), 'X');
    });

    it("should shift the opponent's corner mark just as readily", async function() {
        await select2PlayerMode();
        playMoves([4, 2, 1]); // X centre, O corner 2, X top edge pulls O's mark
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(cellText(1), 'X');
    });

    it('should not shift anything on corner or centre moves', async function() {
        await select2PlayerMode();
        playMoves([2, 4, 8]);
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(8), 'X');
    });

    it('should let a corner vacated by an orbit be played again', async function() {
        await select2PlayerMode();
        playMoves([2, 4, 1, 6, 2]); // X's corner orbits 2 -> 5, later X replays 2
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(marks('X'), 3);
    });

    it('should not allow playing in a cell a mark orbited into', async function() {
        await select2PlayerMode();
        playMoves([2, 4, 1]); // X orbits into 5
        play(5); // occupied by the orbited X: ignored, still O to move
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 1]); // X has 0 and 1, no third yet
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win the middle row when an orbit completes it', async function() {
        await select2PlayerMode();
        // X builds 3 and 4 with the corner mark on 2, then the top
        // edge play on 1 orbits 2 -> 5, completing 3,4,5.
        playMoves([2, 6, 3, 0, 4, 8, 1]);
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
    });

    it('should let O win the left column', async function() {
        await select2PlayerMode();
        playMoves([4, 0, 1, 3, 8, 6]); // O completes 0,3,6
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(cellText(6), 'O');
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should not allow moves after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([2, 6, 3, 0, 4, 8, 1]); // X wins the middle row
        play(2);
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should detect a tie on a full board with no line', async function() {
        await select2PlayerMode();
        // Click sequence verified against the orbit logic; every
        // edge play either faces an empty corner or a corner whose
        // target edge is already occupied, so no mark ever orbits
        // and the board fills with no line.
        playMoves([1, 3, 6, 4, 0, 2, 7, 8, 5]);
        assert.strictEqual(marks('X'), 5);
        assert.strictEqual(marks('O'), 4);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(modalText(), "It's a Tie! Well played by both sides.");
    });

    it('should reset the board and restore Player X to move', async function() {
        await select2PlayerMode();
        playMoves([2, 4, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        playMoves([2, 4, 1]); // orbiting still works after a reset
        assert.strictEqual(cellText(5), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should have the computer take the first corner in vs Computer mode', async function() {
        window.Math.random = () => 0; // X starts; computer corner pick is cell 0
        await selectVsComputerMode();
        assert.strictEqual(statusText(), "Player X's turn");
        play(4); // X takes the centre
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player X's turn");
    });
});

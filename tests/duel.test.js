const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-duel.html'), 'utf8');

// Duel mechanic: each round both players secretly choose a cell;
// the choices are revealed together in processRound(). If both
// chose the same cell, NO marks are placed (a modal says so).
// Otherwise X is placed on Player 1's cell and O on Player 2's
// cell in the same round. Wins are checked X first, then O, so if
// one round completes a line for both players, Player 1 wins.
// Note on ties: a round places 0 or 2 marks, so the board count
// is always even after a round and the 9th cell can never be
// filled by a distinct pair — a full-board tie is unreachable
// in normal 2P play (the last cell can only be contested, which
// collides). The suite documents that instead of testing a tie.
describe('Tic Tac Duel Game Logic', function() {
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

    async function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
    async function select2PlayerMode() {
        document.getElementById('vsPlayer').click();
        await wait(50);
    }
    function cells() { return document.querySelectorAll('.cell'); }
    function cellText(i) { return cells()[i].textContent; }
    function statusText() { return document.getElementById('status').textContent; }
    function modalText() { return document.getElementById('modalMessage').textContent; }
    function modalShown() { return document.getElementById('messageModal').style.display === 'flex'; }
    function play(i) { cells()[i].click(); }
    // One full round: Player 1 chooses p1, then Player 2 chooses p2.
    function playRound(p1, p2) { play(p1); play(p2); }
    function playRounds(rounds) { rounds.forEach(([a, b]) => playRound(a, b)); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    it('should initialize a 3x3 board with Player 1 to choose', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player 1, choose a square');
    });

    it('should not place any mark until both players have chosen', async function() {
        await select2PlayerMode();
        play(0); // Player 1's secret choice only
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(statusText(), 'Player 2, choose a square');
        play(3); // Player 2's choice resolves the round
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(3), 'O');
        assert.strictEqual(statusText(), 'Player 1, choose a square');
    });

    it('should place X and O together in one round', async function() {
        await select2PlayerMode();
        playRound(4, 8);
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(cellText(8), 'O');
        assert.strictEqual(marks('X'), 1);
        assert.strictEqual(marks('O'), 1);
    });

    it('should place no marks when both players choose the same square', async function() {
        await select2PlayerMode();
        playRound(4, 4); // collision on the center
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(marks('X'), 0);
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(modalShown(), true);
        assert.strictEqual(modalText(), 'Both chose the same square! No marks placed.');
        // The game continues with a fresh round.
        assert.strictEqual(statusText(), 'Player 1, choose a square');
        playRound(4, 0);
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(cellText(0), 'O');
    });

    it('should ignore a choice on an already occupied cell without spending the choice', async function() {
        await select2PlayerMode();
        playRound(0, 3); // X on 0, O on 3
        play(0); // Player 1 tries the occupied cell 0: ignored
        assert.strictEqual(statusText(), 'Player 1, choose a square');
        play(1); // a valid Player 1 choice is still accepted
        assert.strictEqual(statusText(), 'Player 2, choose a square');
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playRounds([[0, 3], [1, 4]]); // X has 0,1; O has 3,4
        assert.strictEqual(statusText(), 'Player 1, choose a square');
        assert.strictEqual(marks('X'), 2);
        assert.strictEqual(marks('O'), 2);
    });

    it('should let Player 1 win the top row', async function() {
        await select2PlayerMode();
        playRounds([[0, 3], [1, 4], [2, 6]]);
        assert.strictEqual(statusText(), 'Player 1 (X) wins!');
        assert.strictEqual(modalText(), 'Player 1 (X) is the winner! Congratulations!');
    });

    it('should let Player 2 win the middle row', async function() {
        await select2PlayerMode();
        playRounds([[0, 3], [1, 4], [6, 5]]); // O completes 3,4,5; X has 0,1,6
        assert.strictEqual(statusText(), 'Player 2 (O) wins!');
    });

    it('should let Player 1 win a diagonal', async function() {
        await select2PlayerMode();
        playRounds([[0, 1], [4, 2], [8, 3]]); // X completes 0,4,8; O has 1,2,3
        assert.strictEqual(statusText(), 'Player 1 (X) wins!');
    });

    it('should award Player 1 the win when one round completes a line for both players', async function() {
        await select2PlayerMode();
        // X has 0,1 and O has 3,4; the final round completes both rows
        // at once, and checkWin('X') runs before checkWin('O').
        playRounds([[0, 3], [1, 4], [2, 5]]);
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), 'Player 1 (X) wins!');
    });

    it('should still be playing after four full rounds fill eight cells', async function() {
        await select2PlayerMode();
        // A verified no-line 8-mark board: X = 0,2,3,7 ; O = 1,4,5,6.
        playRounds([[0, 1], [2, 4], [3, 5], [7, 6]]);
        assert.strictEqual(marks('X') + marks('O'), 8);
        assert.strictEqual(statusText(), 'Player 1, choose a square');
    });

    it('should ignore clicks after the game has ended', async function() {
        await select2PlayerMode();
        playRounds([[0, 3], [1, 4], [2, 6]]);
        assert.strictEqual(statusText(), 'Player 1 (X) wins!');
        play(8);
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(statusText(), 'Player 1 (X) wins!');
    });

    it('should reset the board and any pending selection', async function() {
        await select2PlayerMode();
        playRound(0, 3);
        play(1); // pending Player 1 selection for the next round
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player 1, choose a square');
        // The pending selection was cleared: one click is only a choice.
        play(2);
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), 'Player 2, choose a square');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should resolve a round against the computer in vs Computer mode', async function() {
        // Pin random to 0: the computer takes the first available cell.
        // Its pick is made from the board before the round resolves, so
        // when Player 1 chooses cell 1 the computer chooses cell 0.
        window.Math.random = () => 0;
        document.getElementById('vsComputer').click();
        await wait(50);
        assert.strictEqual(statusText(), 'Your turn: choose a square');
        play(1);
        await wait(900); // computer replies after 700ms
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(statusText(), 'Your turn: choose a square');
    });

    it('should collide with the computer when both pick the same cell', async function() {
        window.Math.random = () => 0; // computer takes first available = cell 0
        document.getElementById('vsComputer').click();
        await wait(50);
        play(0); // Player 1 also picks cell 0
        await wait(900);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(marks('X'), 0);
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(modalText(), 'Both chose the same square! No marks placed.');
        assert.strictEqual(statusText(), 'Your turn: choose a square');
    });
});

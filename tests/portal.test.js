const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-portal.html'), 'utf8');

// Tic Tac Portal: classic 3x3 play, except the corners form two
// portal pairs (0 <-> 8 and 2 <-> 6). Playing in a corner teleports
// the mark to the opposite corner when that corner is empty; when
// the opposite corner is occupied the mark stays in the corner
// that was clicked. Edges and the centre never teleport. The
// computer's chosen move goes through the same portal logic, so a
// computer corner pick can land in the opposite corner too.
// In PvC the starting player is random; tests pin Math.random to
// 0 so X starts and the computer's corner pick is the first
// available corner (0), which teleports to 8.
// All move sequences below were pre-verified against a replica of
// the portal logic.
describe('Tic Tac Portal Game Logic', function() {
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

    it('should teleport a mark played in corner 0 to corner 8', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should teleport a mark played in corner 8 to corner 0', async function() {
        await select2PlayerMode();
        play(8);
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(cellText(0), 'X');
    });

    it('should teleport a mark played in corner 2 to corner 6', async function() {
        await select2PlayerMode();
        play(1); // X takes an edge so O plays the corner
        play(2);
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(6), 'O');
    });

    it('should teleport a mark played in corner 6 to corner 2', async function() {
        await select2PlayerMode();
        play(6);
        assert.strictEqual(cellText(6), '');
        assert.strictEqual(cellText(2), 'X');
    });

    it('should stay in the clicked corner when the opposite corner is occupied', async function() {
        await select2PlayerMode();
        play(0); // X teleports to 8
        play(3); // O takes an edge
        play(0); // X clicks 0 again; 8 is occupied, so the mark stays at 0
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(marks('X'), 2);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not teleport marks played on an edge or in the centre', async function() {
        await select2PlayerMode();
        playMoves([1, 4, 7]); // X edge, O centre, X edge
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(7), 'X');
    });

    it('should not allow playing in a cell a mark teleported into', async function() {
        await select2PlayerMode();
        play(0); // X teleports to 8
        play(8); // occupied by the teleported X: ignored
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([8, 3, 1]); // X lands on 0, O on 3, X on 1
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win the top row with a mark that teleports into it', async function() {
        await select2PlayerMode();
        playMoves([8, 3, 1, 4, 6]); // last X click on 6 teleports to 2, completing 0,1,2
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(cellText(6), '');
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex');
    });

    it('should let X win the main diagonal through the portal pair', async function() {
        await select2PlayerMode();
        // X clicks 0 (teleports to 8), O 1, X clicks 0 again (8 is
        // occupied, so it stays at 0), O 3, X takes the centre.
        playMoves([0, 1, 0, 3, 4]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win the middle row', async function() {
        await select2PlayerMode();
        playMoves([1, 3, 7, 4, 0, 5]); // O completes 3,4,5; X's last click teleports to 8
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should not allow moves after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([8, 3, 1, 4, 6]); // X wins the top row
        play(5);
        assert.strictEqual(cellText(5), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should detect a tie on a full board with no line', async function() {
        await select2PlayerMode();
        // Click sequence verified against the portal logic; the
        // first two clicks use the 0 <-> 8 portal, the O click on 2
        // teleports to 6, and the X click on 2 then stays put.
        playMoves([0, 0, 1, 2, 2, 4, 3, 5, 7]);
        assert.strictEqual(marks('X'), 5);
        assert.strictEqual(marks('O'), 4);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(modalText(), "It's a Tie! Well played by both sides.");
    });

    it('should reset the board and restore Player X to move', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        play(0); // portals still work after a reset
        assert.strictEqual(cellText(8), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should teleport the computer corner pick to the opposite corner in vs Computer mode', async function() {
        window.Math.random = () => 0; // X starts; computer corner pick is cell 0
        await selectVsComputerMode();
        assert.strictEqual(statusText(), "Player X's turn");
        play(4); // X takes the centre
        await wait(900); // computer replies after 700ms
        // The computer picks corner 0, which teleports its mark to 8.
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(8), 'O');
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player X's turn");
    });
});

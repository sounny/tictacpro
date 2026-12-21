const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-push.html'), 'utf8');

describe('Tic Tac Push Game Logic', function() {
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
    function cellText(i) { return cells()[i].textContent; }
    function modalText() { return document.getElementById('modalMessage').textContent; }
    function modalVisible() { return document.getElementById('messageModal').style.display === 'flex'; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { for (const i of moves) play(i); }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should push an opponent piece to the right when the space behind it is empty', async function() {
        await select2PlayerMode();
        // X at 0, O takes the centre, X plays 3: O is pushed 4 -> 5.
        playMoves([0, 4, 3]);
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should push an opponent piece to the left', async function() {
        await select2PlayerMode();
        // X at 8, O takes the centre, X plays 5: O is pushed 4 -> 3.
        playMoves([8, 4, 5]);
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(3), 'O');
    });

    it('should push an opponent piece down', async function() {
        await select2PlayerMode();
        // X at 8, O takes the centre, X plays 1: O is pushed 4 -> 7.
        playMoves([8, 4, 1]);
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(7), 'O');
    });

    it('should push an opponent piece up', async function() {
        await select2PlayerMode();
        // X at 2, O takes the centre, X plays 7: O is pushed 4 -> 1.
        playMoves([2, 4, 7]);
        assert.strictEqual(cellText(7), 'X');
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(1), 'O');
    });

    it('should push two opponent pieces with a single corner move', async function() {
        await select2PlayerMode();
        // O ends up on 1 and 3; X plays the corner 0 and pushes both: 1 -> 2 and 3 -> 6.
        playMoves([8, 1, 5, 3, 0]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), '');
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(cellText(3), '');
        assert.strictEqual(cellText(6), 'O');
        assert.strictEqual(modalVisible(), false);
    });

    it('should not push when the space behind the opponent piece is occupied', async function() {
        await select2PlayerMode();
        // X at 2, O at 1; X plays 0: O on 1 cannot be pushed because 2 is taken.
        playMoves([2, 1, 0]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(cellText(2), 'X');
    });

    it('should not push a piece off the edge of the board', async function() {
        await select2PlayerMode();
        // X at 8, O at 2; X plays 1: O on 2 has no cell behind it, so it stays.
        playMoves([8, 2, 1]);
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(2), 'O');
    });

    it('should not push a diagonally adjacent opponent piece', async function() {
        await select2PlayerMode();
        // X at 8, O takes the centre, X plays 0 (diagonal to 4): O stays put.
        playMoves([8, 4, 0]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(4), 'O');
    });

    it('should not push the player\'s own piece', async function() {
        await select2PlayerMode();
        // X takes the centre, O plays 8, X plays 3 next to its own piece on 4: nothing moves.
        playMoves([4, 8, 3]);
        assert.strictEqual(cellText(3), 'X');
        assert.strictEqual(cellText(4), 'X');
    });

    it('should let Player X win with three in a row', async function() {
        await select2PlayerMode();
        // X completes the 0-4-8 diagonal; none of these placements pushes a piece.
        playMoves([0, 1, 4, 2, 8]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should ignore a click on an occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 3, 4, 6, 5, 8, 7]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board when Reset is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 3]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

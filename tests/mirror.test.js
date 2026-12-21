const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-mirror.html'), 'utf8');

describe('Tic Tac Mirror Game Logic', function() {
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
        window.alert = () => {};
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        window.alert = () => {};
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
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { for (const i of moves) play(i); }
    function markCount(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }

    it('should initialize a 3x3 board with X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should mirror a mark played on the left edge to the right edge', async function() {
        await select2PlayerMode();
        play(0); // X placed at 0, mirroring moves it to 2
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should mirror a mark played on the right edge to the left edge', async function() {
        await select2PlayerMode();
        play(2); // X placed at 2, mirroring moves it to 0
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(0), 'X');
    });

    it('should leave centre-column marks in place when mirroring', async function() {
        await select2PlayerMode();
        play(1); // top-centre stays at 1
        assert.strictEqual(cellText(1), 'X');
        play(4); // centre stays at 4 (the X at 1 also stays)
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(1), 'X');
    });

    it('should mirror existing marks on every move too', async function() {
        await select2PlayerMode();
        play(0); // X ends at 2
        play(4); // O stays at 4; the existing X mirrors from 2 back to 0
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(4), 'O');
    });

    it('should allow replaying a cell vacated by the mirror', async function() {
        await select2PlayerMode();
        playMoves([0, 0]); // X vacates 0 by mirroring to 2, then O plays 0 and mirrors to 2 while X mirrors back to 0
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should ignore a click on a cell a mark mirrored into', async function() {
        await select2PlayerMode();
        play(0); // X mirrors into 2
        play(2); // occupied after the mirror: ignored, no O mark, still O to move
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game when a player has only two in a row', async function() {
        await select2PlayerMode();
        // Verified against a replica of the mirror logic: final board
        // O X X / . . . / . . . — X has two on the top row, no win.
        playMoves([0, 0, 1]);
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with a column after the mirrors', async function() {
        await select2PlayerMode();
        // Verified against a replica: final board O X X / O O X / . . X
        // — X completes the 2-5-8 column on the last move.
        playMoves([0, 0, 1, 3, 3, 4, 6]);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with a column after the mirrors', async function() {
        await select2PlayerMode();
        // Verified against a replica: final board X X O / X O O / . X O
        // — O completes the 2-5-8 column on the last move.
        playMoves([0, 0, 1, 3, 3, 4, 7, 6]);
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        // Full-board sequence verified against a replica of the mirror
        // logic: the final board O X X / X O O / O X X contains no
        // winning line, and no earlier move completes one either.
        playMoves([0, 0, 1, 4, 5, 5, 6, 6, 7]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(markCount('X'), 5);
        assert.strictEqual(markCount('O'), 4);
    });

    it('should reset the board and turn when Reset is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 4]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        play(0); // mirroring still works after a reset
        assert.strictEqual(cellText(2), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-slide.html'), 'utf8');

describe('Tic Tac Slide Game Logic', function() {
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

    it('should slide a mark played on the left edge one cell to the right', async function() {
        await select2PlayerMode();
        play(0); // X placed at 0, its row slides right so it lands at 1
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should wrap a mark played on the right edge around to the left edge', async function() {
        await select2PlayerMode();
        play(2); // X placed at 2, sliding wraps it to 0
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(0), 'X');
    });

    it('should slide only the row that was played in', async function() {
        await select2PlayerMode();
        play(4); // centre: row 1 slides, X lands at 5, other rows untouched
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(cellText(4), '');
        [0, 1, 2, 6, 7, 8].forEach(i => assert.strictEqual(cellText(i), ''));
    });

    it('should slide existing marks in the played row too', async function() {
        await select2PlayerMode();
        play(0); // X ends at 1
        play(0); // O placed at 0, row slides: O lands at 1 and X is pushed to 2
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow replaying a cell vacated by the slide', async function() {
        await select2PlayerMode();
        play(0); // X vacates 0 by sliding to 1
        play(0); // 0 is empty again, so O can play there (then slides)
        assert.strictEqual(markCount('O'), 1);
        assert.strictEqual(markCount('X'), 1);
    });

    it('should ignore a click on a cell a mark slid into', async function() {
        await select2PlayerMode();
        play(0); // X slides into 1
        play(1); // occupied after the slide: ignored, no O mark, still O to move
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game when a player has only two in a row', async function() {
        await select2PlayerMode();
        // Verified against a replica of the slide logic: final board
        // X X O / . . . / . . . — X has two on the top row, no win.
        playMoves([0, 0, 0]);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(2), 'O');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with a column after the slides', async function() {
        await select2PlayerMode();
        // Verified against a replica: final board X X O / . X O / . X O
        // — X completes the 1-4-7 column on the last move.
        playMoves([0, 0, 0, 3, 3, 6, 6]);
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with a diagonal after the slides', async function() {
        await select2PlayerMode();
        // Verified against a replica: final board X X O / O O X / O . X
        // — O completes the 2-4-6 diagonal on the last move.
        playMoves([0, 0, 0, 3, 3, 3, 6, 8]);
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should end in a tie when the board fills with no line', async function() {
        await select2PlayerMode();
        // Full-board sequence verified against a replica of the slide
        // logic: the final board X X O / O O X / X X O contains no
        // winning line, and no earlier move completes one either.
        playMoves([0, 0, 0, 3, 3, 3, 6, 6, 6]);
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
        play(0); // sliding still works after a reset
        assert.strictEqual(cellText(1), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

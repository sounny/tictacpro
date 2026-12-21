const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-ultimate.html'), 'utf8');

// Tic Tac Ultimate: a 3x3 grid of mini 3x3 boards (81 cells in
// DOM order, cell = board * 9 + index). The cell index of a move
// chooses the mini board the opponent must play in next; if that
// board is already decided, the opponent may play anywhere.
// Winning a mini board claims it (the board fills with the
// winner's marks) and filling a mini board with no line marks it
// 'T'. Three claimed boards in a row win the big board; the game
// is a tie when every mini board is decided with no big line.
// endGame() shows the shared result modal (it used to alert());
// the suite still stubs alert to prove none fires.
// All move sequences below were pre-verified against a Python
// replica of the routing, mini-win and big-win logic.
describe('Tic Tac Ultimate Game Logic', function() {
    this.timeout(10000);
    let dom;
    let window;
    let document;
    let alertCount;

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
        alertCount = 0;
        window.alert = () => { alertCount++; };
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
    function miniBoards() { return document.querySelectorAll('.mini-board'); }
    function cellText(b, i) { return cells()[b * 9 + i].textContent; }
    function boardText(b) {
        return Array.from(cells()).slice(b * 9, b * 9 + 9).map(c => c.textContent);
    }
    function statusText() { return document.getElementById('status').textContent; }
    function play(b, i) { cells()[b * 9 + i].click(); }
    function playMoves(moves) { moves.forEach(([b, i]) => play(b, i)); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    // X claims mini board 0 with its middle row: O's replies in
    // boards 3 and 4 play cell 0, sending X back to board 0.
    const xWinsBoard0 = [[0, 3], [3, 0], [0, 4], [4, 0], [0, 5]];
    // X claims boards 0, 1 and 2 (the big top row). The helper
    // replies hand O boards 3 and 4 on the way, which is not a
    // big line, so X's third claim wins the game.
    const xWinsBig = [
        [0, 3], [3, 0], [0, 4], [4, 0], [0, 5],
        [5, 1], [1, 3], [3, 1], [1, 4], [4, 1], [1, 5],
        [5, 2], [2, 3], [3, 2], [2, 4], [4, 2], [2, 5]
    ];
    // O claims boards 0, 1 and 2 the same way, with X's helper
    // replies in boards 3 and 4 (and an opening send from board 6
    // so X does not complete board 5's top row first).
    const oWinsBig = [
        [6, 0], [0, 3], [3, 0], [0, 4], [4, 0], [0, 5],
        [5, 1], [1, 3], [3, 1], [1, 4], [4, 1], [1, 5],
        [5, 2], [2, 3], [3, 2], [2, 4], [4, 2], [2, 5]
    ];

    it('should initialize nine mini boards with Player X to move anywhere', async function() {
        await select2PlayerMode();
        assert.strictEqual(miniBoards().length, 9);
        assert.strictEqual(cells().length, 81);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player X turn - play in any board');
        assert.strictEqual(document.querySelectorAll('.active-board').length, 0);
    });

    it('should send the opponent to the board matching the cell played', async function() {
        await select2PlayerMode();
        play(0, 4); // X plays the centre cell: O must use board 4
        assert.strictEqual(cellText(0, 4), 'X');
        assert.strictEqual(statusText(), 'Player O turn - play in board 5');
        assert.strictEqual(miniBoards()[4].classList.contains('active-board'), true);
        assert.strictEqual(miniBoards()[0].classList.contains('disabled-board'), true);
    });

    it('should ignore a move in the wrong board', async function() {
        await select2PlayerMode();
        play(0, 4); // O is sent to board 4
        play(0, 0); // wrong board: ignored, still O to move
        assert.strictEqual(cellText(0, 0), '');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), 'Player O turn - play in board 5');
        play(4, 0); // the forced board works
        assert.strictEqual(cellText(4, 0), 'O');
        assert.strictEqual(statusText(), 'Player X turn - play in board 1');
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        playMoves([[0, 4], [4, 0]]); // X is sent back to board 0
        play(0, 4); // occupied by X's first mark: ignored
        assert.strictEqual(cellText(0, 4), 'X');
        assert.strictEqual(marks('X'), 1);
        assert.strictEqual(statusText(), 'Player X turn - play in board 1');
    });

    it('should not claim a mini board for two in a row', async function() {
        await select2PlayerMode();
        playMoves([[0, 3], [3, 0], [0, 4]]); // X holds cells 3 and 4 of board 0
        assert.strictEqual(cellText(0, 3), 'X');
        assert.strictEqual(cellText(0, 4), 'X');
        assert.strictEqual(cellText(0, 5), '');
        assert.strictEqual(statusText(), 'Player O turn - play in board 5');
    });

    it('should claim a mini board for X and fill it with X marks', async function() {
        await select2PlayerMode();
        playMoves(xWinsBoard0);
        assert.deepStrictEqual(boardText(0), Array(9).fill('X'));
        // The winning cell was 5, so O is sent to board 5 and the
        // game continues.
        assert.strictEqual(statusText(), 'Player O turn - play in board 6');
    });

    it('should give a free move when a move sends a player to a decided board', async function() {
        await select2PlayerMode();
        playMoves(xWinsBoard0);
        play(5, 0); // O sends X to board 0, which X already claimed
        assert.strictEqual(statusText(), 'Player X turn - play in any board');
        play(0, 0); // a claimed board's cells are filled: ignored
        assert.strictEqual(marks('X'), 9); // just the claimed board's fill marks
        assert.strictEqual(statusText(), 'Player X turn - play in any board');
        play(8, 8); // any board really is allowed
        assert.strictEqual(cellText(8, 8), 'X');
        assert.strictEqual(statusText(), 'Player O turn - play in board 9');
    });

    it('should claim a mini board for O and fill it with O marks', async function() {
        await select2PlayerMode();
        // X opens from board 5; O takes board 0's middle row while
        // X's replies in boards 3 and 4 play cell 0.
        playMoves([[5, 0], [0, 3], [3, 0], [0, 4], [4, 0], [0, 5]]);
        assert.deepStrictEqual(boardText(0), Array(9).fill('O'));
        assert.strictEqual(statusText(), 'Player X turn - play in board 6');
    });

    it('should let X win the big board with three claimed boards in a row', async function() {
        await select2PlayerMode();
        playMoves(xWinsBig);
        assert.deepStrictEqual(boardText(0), Array(9).fill('X'));
        assert.deepStrictEqual(boardText(1), Array(9).fill('X'));
        assert.deepStrictEqual(boardText(2), Array(9).fill('X'));
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(alertCount, 0, 'no blocking alert');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex', 'result modal shown');
    });

    it('should let O win the big board with three claimed boards in a row', async function() {
        await select2PlayerMode();
        playMoves(oWinsBig);
        assert.deepStrictEqual(boardText(0), Array(9).fill('O'));
        assert.deepStrictEqual(boardText(1), Array(9).fill('O'));
        assert.deepStrictEqual(boardText(2), Array(9).fill('O'));
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(alertCount, 0, 'no blocking alert');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex', 'result modal shown');
    });

    it('should not allow moves after the game has ended', async function() {
        await select2PlayerMode();
        playMoves(xWinsBig);
        play(8, 8);
        assert.strictEqual(cellText(8, 8), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should mark a full mini board with no line as tied and play on', async function() {
        await select2PlayerMode();
        // Replica-verified sequence: board 0 fills as
        // O O X / X X O / O X O, which has no line.
        playMoves([
            [4, 1], [1, 1], [1, 0], [0, 8], [8, 0], [0, 0], [0, 4],
            [4, 2], [2, 0], [0, 6], [6, 0], [0, 1], [1, 2], [2, 3],
            [3, 0], [0, 5], [5, 4], [4, 0], [0, 3], [3, 8], [8, 8],
            [8, 2], [2, 2], [2, 8], [8, 3], [3, 1], [1, 3], [3, 6],
            [6, 6], [6, 3], [3, 5], [5, 0], [0, 2], [2, 6], [6, 7],
            [7, 0], [0, 7]
        ]);
        assert.deepStrictEqual(boardText(0), ['O', 'O', 'X', 'X', 'X', 'O', 'O', 'X', 'O']);
        // No big winner yet: the last cell (7) sends O to board 7.
        assert.strictEqual(statusText(), 'Player O turn - play in board 8');
        assert.strictEqual(alertCount, 0);
        assert.notStrictEqual(document.getElementById('messageModal').style.display, 'flex', 'no modal mid-game');
    });

    it('should detect a tie when every mini board is decided with no big line', async function() {
        await select2PlayerMode();
        // Replica-verified sequence: the big board ends as
        // O X O / O X X / X O O, which has no line.
        playMoves([
            [4, 3], [3, 5], [5, 8], [8, 5], [5, 4], [4, 5], [5, 3],
            [3, 4], [4, 2], [2, 4], [4, 0], [0, 5], [5, 5], [8, 3],
            [3, 8], [8, 1], [1, 3], [3, 3], [1, 0], [0, 1], [1, 6],
            [6, 2], [2, 2], [2, 3], [2, 0], [0, 4], [4, 1], [0, 7],
            [7, 7], [7, 8], [8, 2], [2, 7], [7, 2], [2, 1], [8, 7],
            [7, 0], [6, 4], [6, 5], [7, 1], [8, 6], [6, 8], [8, 4],
            [6, 6], [6, 0], [6, 7], [7, 4]
        ]);
        assert.strictEqual(statusText(), "It's a tie!");
        assert.strictEqual(alertCount, 0, 'no blocking alert');
        assert.strictEqual(document.getElementById('messageModal').style.display, 'flex', 'result modal shown');
    });

    it('should reset to a fresh set of mini boards', async function() {
        await select2PlayerMode();
        playMoves(xWinsBoard0);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(cells().length, 81);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player X turn - play in any board');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply as the computer in the forced board in vs Computer mode', async function() {
        setRandom(0); // X starts; the computer takes the first free cell
        await selectVsComputerMode();
        assert.strictEqual(statusText(), 'Player X turn - play in any board');
        play(0, 4); // sends the computer to board 4
        await wait(700); // computer replies after 500ms
        assert.strictEqual(cellText(4, 0), 'O');
        assert.strictEqual(marks('O'), 1);
        // The computer's cell (0) sends X back to board 0.
        assert.strictEqual(statusText(), 'Player X turn - play in board 1');
    });
});

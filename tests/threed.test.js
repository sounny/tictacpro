const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-3d.html'), 'utf8');

// 3D Tic Tac Toe: a 3x3x3 cube — 27 cells in DOM order, the top
// layer is cells 0-8, the middle layer 9-17 and the bottom layer
// 18-26. Three in a row wins on any single layer (row, column or
// diagonal), through the layers as a pillar, on a vertical planar
// diagonal, or on a space diagonal through the centre cell 13.
// The game checks its wins against a list of 53 unique lines.
// No tie test: an exhaustive backtracking search over full boards
// (X x14 / O x13) against that line list found no board with no
// completed line, so a full-board tie is unreachable — the suite
// documents this rather than testing an impossible tie.
// All 2P move sequences below were pre-verified against a Python
// replica of the game's winning conditions.
describe('3D Tic Tac Toe Game Logic', function() {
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
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function marks(symbol) {
        return Array.from(cells()).filter(c => c.textContent === symbol).length;
    }

    it('should initialize a 3x3x3 cube of 27 cells across three layers', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 27);
        assert.strictEqual(document.getElementById('gameBoardTop').children.length, 9);
        assert.strictEqual(document.getElementById('gameBoardMiddle').children.length, 9);
        assert.strictEqual(document.getElementById('gameBoardBottom').children.length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should switch players after a valid move', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(13); // the centre of the cube
        assert.strictEqual(cellText(13), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0); // occupied: ignored, still O to move
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(marks('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not end the game for two in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 9, 1]); // X holds 0 and 1 of the top row
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(modalText(), '');
    });

    it('should let X win with a row on the top layer', async function() {
        await select2PlayerMode();
        playMoves([0, 9, 1, 10, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.ok(modalText().includes('Player X is the winner'));
    });

    it('should let O win with a column on the middle layer', async function() {
        await select2PlayerMode();
        playMoves([0, 10, 2, 13, 24, 16]); // O: 10, 13, 16
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win with a pillar through all three layers', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 9, 2, 18]); // X: 0, 9, 18 — same cell on each layer
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with a pillar through all three layers', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 3, 10, 24, 19]); // O: 1, 10, 19
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win with a space diagonal through the centre', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 13, 2, 26]); // X: 0, 13, 26
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with a space diagonal through the centre', async function() {
        await select2PlayerMode();
        playMoves([0, 2, 1, 13, 9, 24]); // O: 2, 13, 24
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win with a planar diagonal across the layers', async function() {
        await select2PlayerMode();
        playMoves([1, 0, 13, 3, 25]); // X: 1, 13, 25 — front-slice diagonal
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with a planar diagonal on a side slice', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 13, 26, 23]); // O: 3, 13, 23 — left-slice diagonal
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should not allow moves after the game has ended', async function() {
        await select2PlayerMode();
        playMoves([0, 9, 1, 10, 2]); // X wins the top row
        play(5);
        assert.strictEqual(cellText(5), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should reset the cube to empty with X to move', async function() {
        await select2PlayerMode();
        playMoves([0, 9, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(cells().length, 27);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply as the computer in vs Computer mode', async function() {
        setRandom(0); // X starts; the computer takes the first empty cell
        await selectVsComputerMode();
        assert.strictEqual(statusText(), "Player X's turn");
        play(0);
        await wait(900); // the computer replies after 700ms
        assert.strictEqual(cellText(1), 'O');
        assert.strictEqual(marks('O'), 1);
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should block a two-in-a-row threat as the computer', async function() {
        setRandom(0);
        await selectVsComputerMode();
        play(0); // computer takes cell 1 (first empty)
        await wait(900);
        play(3); // X threatens the 0, 3, 6 column
        await wait(900);
        assert.strictEqual(cellText(6), 'O'); // blocked
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should take a winning move as the computer', async function() {
        setRandom(0);
        await selectVsComputerMode();
        play(0); // O takes 1
        await wait(900);
        play(8); // O takes 4, building the 1, 4, 7 middle column
        await wait(900);
        assert.strictEqual(cellText(4), 'O');
        play(2); // X does not block cell 7
        await wait(900);
        assert.strictEqual(cellText(7), 'O');
        assert.strictEqual(statusText(), 'Computer (O) wins!');
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-blind.html'), 'utf8');

// Blind mechanic: the board array is authoritative and a cell's
// textContent always holds its mark. Visually, marks are revealed
// briefly after each move, then after HIDE_DELAY (1500ms) the
// .hidden-mark class makes them transparent. A hidden mark still
// blocks its cell and still counts toward a win; at game end
// revealAllMarks(true) removes .hidden-mark from every cell and a
// modal announces the result.
describe('Tic Tac Blind Game Logic', function() {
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
    function statusText() { return document.getElementById('status').textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function modalShown() {
        return document.getElementById('messageModal').style.display === 'flex';
    }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should place a mark and switch players', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(4);
        assert.strictEqual(cells()[4].textContent, 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should show a mark briefly, then hide it with the hidden-mark class', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        play(0);
        // Revealed immediately after the move.
        assert.strictEqual(cells()[0].classList.contains('hidden-mark'), false);
        await wait(1700);
        // Hidden visually, but the mark is still on the board.
        assert.strictEqual(cells()[0].classList.contains('hidden-mark'), true);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not allow playing in an occupied cell before it hides', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not allow playing in a cell whose mark has hidden', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        play(0); // X, will hide
        await wait(1700);
        assert.strictEqual(cells()[0].classList.contains('hidden-mark'), true);
        play(0); // occupied underneath: no mark placed, no turn spent
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(1); // O can still play elsewhere
        assert.strictEqual(cells()[1].textContent, 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should let X win with the top row, reveal all marks and show the modal', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalShown(), true);
        // Game over: every mark is revealed (no hidden-mark class).
        [0, 1, 2, 3, 4].forEach(i =>
            assert.strictEqual(cells()[i].classList.contains('hidden-mark'), false));
        assert.strictEqual(cells()[2].textContent, 'X');
    });

    it('should let O win with the middle column', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 7]); // O: 1, 4, 7
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(cells()[7].textContent, 'O');
    });

    it('should let X win with the main diagonal', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 4, 2, 8]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(cells()[8].textContent, 'X');
    });

    it('should not end the game on two marks in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]);
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(modalShown(), false);
    });

    it('should count hidden marks toward a win', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        play(0); // X
        play(3); // O
        await wait(1700); // both marks now hidden
        assert.strictEqual(cells()[0].classList.contains('hidden-mark'), true);
        playMoves([1, 4, 2]); // X completes the top row using the hidden 0
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(cells()[0].classList.contains('hidden-mark'), false);
    });

    it('should end in a tie on a full board with no line', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.strictEqual(modalShown(), true);
    });

    it('should reset the board and return to Player X', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        play(8);
        assert.strictEqual(cells()[8].textContent, 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should reply with a computer move in vs Computer mode', async function() {
        this.timeout(15000);
        const originalRandom = window.Math.random;
        window.Math.random = () => 0; // X starts; AI prefers the center
        try {
            document.getElementById('vsComputer').click();
            await wait(50);
            assert.strictEqual(statusText(), "Player X's turn");
            play(0); // X in a corner
            assert.strictEqual(statusText(), "Computer's (O) thinking...");
            await wait(2000); // computer moves after HIDE_DELAY + 200ms
            assert.strictEqual(statusText(), "Player X's turn");
            // No win/block available, so the AI takes the center.
            assert.strictEqual(cells()[4].textContent, 'O');
        } finally {
            window.Math.random = originalRandom;
        }
    });
});

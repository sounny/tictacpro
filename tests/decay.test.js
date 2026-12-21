const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-decay.html'), 'utf8');

describe('Tic Tac Decay Game Logic', function() {
    let dom;
    let window;
    let document;

    beforeEach(async function() {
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
    function play(cell) { cells()[cell].click(); }
    function playMoves(moves) { for (const m of moves) play(m); }
    function statusText() { return document.getElementById('statusArea').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function modalText() { return document.getElementById('modalMessageText').textContent; }
    function countMarks(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should place marks and switch players after a valid move', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(4);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(countMarks('X'), 1);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let Player X win with a normal line of three', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]); // X fills 0,1,2
        assert.strictEqual(statusText(), 'Game Over: Player X Wins!');
        assert.strictEqual(modalText(), 'Player X Wins!');
    });

    it('should keep three marks per player with no decay at exactly three', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 5, 6]); // X has 0,1,5; O has 3,4,6
        await wait(600);
        assert.strictEqual(countMarks('X'), 3);
        assert.strictEqual(countMarks('O'), 3);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(3), 'O');
    });

    it("should remove Player X's oldest mark when X places a fourth mark", async function() {
        this.timeout(10000);
        await select2PlayerMode();
        // X: 0,1,5 then a 4th at 7; O: 3,4,6. No line is completed.
        playMoves([0, 3, 1, 4, 5, 6, 7]);
        assert.strictEqual(cellText(7), 'X');
        await wait(650); // decay removal is delayed by the 500ms fade-out
        assert.strictEqual(cellText(0), '', 'oldest X mark at 0 should have decayed');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(cellText(5), 'X');
        assert.strictEqual(cellText(7), 'X');
        assert.strictEqual(countMarks('X'), 3);
        assert.strictEqual(countMarks('O'), 3);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it("should remove Player O's oldest mark when O places a fourth mark", async function() {
        this.timeout(10000);
        await select2PlayerMode();
        // X: 0,1,5,8; O: 3,4,6 then a 4th at 7. No line is completed.
        playMoves([0, 3, 1, 4, 5, 6, 8, 7]);
        await wait(650);
        assert.strictEqual(cellText(3), '', 'oldest O mark at 3 should have decayed');
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(cellText(6), 'O');
        assert.strictEqual(cellText(7), 'O');
        assert.strictEqual(countMarks('O'), 3);
    });

    it('should allow a decayed cell to be played again', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        // X: 0,1,5 then a 4th at 7 decays 0; O: 3,4,2 (no line through 0).
        playMoves([0, 3, 1, 4, 5, 2, 7]); // X's mark at 0 decays
        await wait(650);
        assert.strictEqual(cellText(0), '');
        play(0); // O takes the freed cell
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should never hold more than three marks per player over a long game', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        // A sequence with no completed line; each 4th mark decays the oldest.
        playMoves([0, 3, 1, 4, 5, 6, 7]);
        await wait(650);
        playMoves([0, 2]); // O re-takes 0; X plays 2 (X: 1,5,7,2 -> 1 decays next wait)
        await wait(650);
        assert.ok(countMarks('X') <= 3, 'X should hold at most 3 marks');
        assert.ok(countMarks('O') <= 3, 'O should hold at most 3 marks');
    });

    it('should reset the board and the decay queues when the Reset button is clicked', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 5, 6, 7]);
        await wait(650);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        // Queues were cleared: three fresh X marks do not decay.
        playMoves([0, 3, 1, 4, 5]);
        await wait(600);
        assert.strictEqual(countMarks('X'), 3);
        assert.strictEqual(cellText(0), 'X');
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

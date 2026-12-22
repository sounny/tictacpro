const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../numerical-tic-tac-toe.html'), 'utf8');

describe('Numerical Tic-Tac-Toe Game Logic', function() {
    let dom;
    let window;
    let document;
    let promptQueue;
    let promptMessages;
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
        // The game asks for each number via prompt(); feed it from a queue.
        promptQueue = [];
        promptMessages = [];
        alertCount = 0;
        window.prompt = (message) => { promptMessages.push(message); return promptQueue.length ? promptQueue.shift() : null; };
        window.alert = () => { alertCount++; };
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

    // Play one move: queue the number the prompt should return, then click the cell.
    function play(cell, number) {
        promptQueue.push(String(number));
        cells()[cell].click();
    }
    function playMoves(moves) { for (const [cell, number] of moves) play(cell, number); }

    it('should initialize a 3x3 board with Player X to move and all numbers available', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn. Available numbers: 1, 2, 3, 4, 5, 6, 7, 8, 9");
    });

    it('should place the chosen number, remove it from the available list, and switch players', async function() {
        await select2PlayerMode();
        play(4, 5);
        assert.strictEqual(cellText(4), '5');
        assert.strictEqual(statusText(), "Player O's turn. Available numbers: 1, 2, 3, 4, 6, 7, 8, 9");
        play(0, 9);
        assert.strictEqual(cellText(0), '9');
        assert.strictEqual(statusText(), "Player X's turn. Available numbers: 1, 2, 3, 4, 6, 7, 8");
    });

    it('should reject a number that was already used, then accept a valid one', async function() {
        await select2PlayerMode();
        play(4, 5); // X uses 5
        // O first tries the already-used 5 (invalid), then picks 3. The
        // error is folded into the re-prompt text; no alert() fires.
        promptQueue.push('5', '3');
        cells()[0].click();
        assert.strictEqual(alertCount, 0, 'no blocking alert for an invalid number');
        assert.ok(promptMessages[promptMessages.length - 1].startsWith('Invalid number. '), 're-prompt carries the invalid-number error');
        assert.strictEqual(cellText(0), '3');
        assert.strictEqual(statusText(), "Player X's turn. Available numbers: 1, 2, 4, 6, 7, 8, 9");
    });

    it('should place nothing when the number prompt is cancelled', async function() {
        await select2PlayerMode();
        promptQueue.push(null);
        // window.prompt returns queued values; emulate cancel by emptying the queue
        promptQueue = [];
        window.prompt = () => null;
        cells()[2].click();
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(statusText(), "Player X's turn. Available numbers: 1, 2, 3, 4, 5, 6, 7, 8, 9");
    });

    it('should not allow playing in an already occupied cell', async function() {
        await select2PlayerMode();
        play(0, 8);
        play(0, 1); // occupied cells have no click listener; the queued number is never consumed
        assert.strictEqual(cellText(0), '8');
        assert.strictEqual(promptQueue.length, 1, 'prompt should not be asked for an occupied cell');
        assert.strictEqual(statusText(), "Player O's turn. Available numbers: 1, 2, 3, 4, 5, 6, 7, 9");
    });

    it('should let Player X win by making the top row sum to 15', async function() {
        await select2PlayerMode();
        // X: 8@0, 2@1, 5@2 (8+2+5=15); O: 1@3, 3@4
        playMoves([[0, 8], [3, 1], [1, 2], [4, 3], [2, 5]]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X wins by making 15! Congratulations!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player X win by making a column sum to 15', async function() {
        await select2PlayerMode();
        // X: 7@0, 6@3, 2@6 (7+6+2=15); O: 1@1, 4@5
        playMoves([[0, 7], [1, 1], [3, 6], [5, 4], [6, 2]]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalVisible(), true);
    });

    it('should let Player O win by making a diagonal sum to 15', async function() {
        await select2PlayerMode();
        // O: 8@0, 5@4, 2@8 (8+5+2=15); X: 1@1, 3@2, 4@3 (no line of X sums to 15)
        playMoves([[1, 1], [0, 8], [2, 3], [4, 5], [3, 4], [8, 2]]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(modalText(), 'Player O wins by making 15! Congratulations!');
    });

    it('should not end the game when a completed line does not sum to 15', async function() {
        await select2PlayerMode();
        // Top row fills as 1+2+3=6 — a full line, but not 15, so play continues.
        playMoves([[0, 1], [3, 4], [1, 2], [4, 5], [2, 3]]);
        assert.strictEqual(statusText(), "Player O's turn. Available numbers: 6, 7, 8, 9");
        assert.strictEqual(modalVisible(), false);
    });

    it('should end in a tie when all numbers are used and no line sums to 15', async function() {
        await select2PlayerMode();
        // Board: 1 2 3 / 4 9 5 / 6 7 8 — rows 6,18,21; cols 11,18,16; diagonals 18,18.
        playMoves([[0, 1], [1, 2], [2, 3], [3, 4], [4, 9], [5, 5], [6, 6], [7, 7], [8, 8]]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board and restore all numbers when the Reset button is clicked', async function() {
        await select2PlayerMode();
        playMoves([[0, 8], [3, 1], [1, 2]]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn. Available numbers: 1, 2, 3, 4, 5, 6, 7, 8, 9");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

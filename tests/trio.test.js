const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-trio.html'), 'utf8');

describe('Tic Tac Trio Game Logic', function() {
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

    async function select3PlayerMode() {
        document.getElementById('vsPlayers').click();
        await wait(50);
    }

    async function selectVsComputerMode() {
        document.getElementById('vsComputer').click();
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

    it('should initialize a 5x5 board with Player 1 (X) to move', async function() {
        await select3PlayerMode();
        assert.strictEqual(cells().length, 25);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player 1 (X) turn');
    });

    it('should rotate turns through all three players and back', async function() {
        await select3PlayerMode();
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), 'Player 2 (O) turn');
        play(5);
        assert.strictEqual(cellText(5), 'O');
        assert.strictEqual(statusText(), 'Player 3 (△) turn');
        play(10);
        assert.strictEqual(cellText(10), '△');
        assert.strictEqual(statusText(), 'Player 1 (X) turn');
    });

    it('should ignore a click on an occupied cell and spend no turn', async function() {
        await select3PlayerMode();
        play(0); // X
        play(0); // occupied: O loses nothing, still O to move
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), 'Player 2 (O) turn');
    });

    it('should not end the game when a player has only two in a row', async function() {
        await select3PlayerMode();
        playMoves([0, 5, 10, 1]); // X has 0 and 1
        assert.strictEqual(statusText(), 'Player 2 (O) turn');
    });

    it('should let X win with three in a row on the top row', async function() {
        await select3PlayerMode();
        // X: 0,1,2 — O: 5,6 — triangle: 10,11 (verified against the win lines)
        playMoves([0, 5, 10, 1, 6, 11, 2]);
        assert.strictEqual(statusText(), 'Player 1 wins!');
    });

    it('should let O win with three in a column', async function() {
        await select3PlayerMode();
        // O: 1,6,11 — X: 0,3,4 — triangle: 24,20
        playMoves([0, 1, 24, 3, 6, 20, 4, 11]);
        assert.strictEqual(statusText(), 'Player 2 wins!');
    });

    it('should let O win on an anti-diagonal', async function() {
        await select3PlayerMode();
        // O: 4,8,12 — X: 0,2,3 — triangle: 24,20
        playMoves([0, 4, 24, 2, 8, 20, 3, 12]);
        assert.strictEqual(statusText(), 'Player 2 wins!');
    });

    it('should let the third player win on a diagonal', async function() {
        await select3PlayerMode();
        // Triangle: 6,12,18 — X: 0,3,20 — O: 1,4,21
        playMoves([0, 1, 6, 3, 4, 12, 20, 21, 18]);
        assert.strictEqual(statusText(), 'Player 3 wins!');
    });

    it('should let the third player win with three in a row', async function() {
        await select3PlayerMode();
        // Triangle: 20,21,22 — X: 0,3,6 — O: 1,4,7
        playMoves([0, 1, 20, 3, 4, 21, 6, 7, 22]);
        assert.strictEqual(statusText(), 'Player 3 wins!');
    });

    it('should end in a tie when the board fills with no three in a row', async function() {
        await select3PlayerMode();
        // Full-board sequence verified against a replica of the win
        // lines: the final board (X x9, O x8, triangle x8) contains no
        // horizontal, vertical or diagonal three-in-a-row, and no
        // prefix of a full board can contain one either.
        playMoves([3, 0, 2, 7, 1, 5, 8, 4, 9, 12, 6, 10, 14, 13, 11, 18, 15, 16, 20, 17, 19, 21, 22, 24, 23]);
        assert.strictEqual(statusText(), "It's a tie!");
        assert.strictEqual(markCount('X'), 9);
        assert.strictEqual(markCount('O'), 8);
        assert.strictEqual(markCount('△'), 8);
    });

    it('should reset the board and turn when Reset is clicked', async function() {
        await select3PlayerMode();
        playMoves([0, 5, 10]);
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player 1 (X) turn');
        play(2);
        assert.strictEqual(cellText(2), 'X');
    });

    it('should allow changing game mode', async function() {
        await select3PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('should have the computer play the third mark in vs Computer mode', async function() {
        this.timeout(10000); // real 600ms computer timer; default 2s flaked under load 2026-12-21
        await selectVsComputerMode();
        play(0); // X
        play(5); // O — now the computer (triangle) is due
        assert.strictEqual(statusText(), 'Computer thinking...');
        await wait(900); // computer move fires after 600ms
        assert.strictEqual(markCount('△'), 1);
        assert.strictEqual(statusText(), 'Player 1 (X) turn');
    });
});

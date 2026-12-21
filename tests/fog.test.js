const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-fog.html'), 'utf8');

// Fog mechanic: the board array is authoritative. A mark is shown
// briefly, then after 1500ms renderBoard's timeout clears the cell's
// text and adds the .fog class — the mark is hidden, not removed.
// It still blocks the cell, still counts toward a win, and endGame
// re-renders with initial=true so all marks are revealed at the end.
describe('Tic Tac Fog Game Logic', function() {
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

    it('should initialize a 3x3 board with Player X to move', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should show a mark immediately and switch players', async function() {
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(4);
        assert.strictEqual(cells()[4].textContent, 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should hide a mark in the fog after about 1.5 seconds', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        play(0);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(cells()[0].classList.contains('fog'), false);
        await wait(1700);
        assert.strictEqual(cells()[0].textContent, '');
        assert.strictEqual(cells()[0].classList.contains('fog'), true);
        // The game itself is unaffected: it is still O's turn.
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not allow playing in a cell whose mark has fogged over', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        play(0); // X, will fog over
        await wait(1700);
        assert.strictEqual(cells()[0].textContent, '');
        play(0); // occupied underneath the fog: ignored
        assert.strictEqual(statusText(), "Player O's turn");
        // O can still play elsewhere.
        play(1);
        assert.strictEqual(cells()[1].textContent, 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should not allow playing in an occupied cell before it fogs', async function() {
        await select2PlayerMode();
        play(0);
        play(0);
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with the top row and reveal all marks at the end', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        // endGame renders with initial=true, so marks are visible again.
        assert.strictEqual(cells()[0].textContent, 'X');
        assert.strictEqual(cells()[1].textContent, 'X');
        assert.strictEqual(cells()[2].textContent, 'X');
        assert.strictEqual(cells()[3].textContent, 'O');
        assert.strictEqual(cells()[4].textContent, 'O');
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
    });

    it('should count fogged marks toward a win', async function() {
        this.timeout(10000);
        await select2PlayerMode();
        play(0); // X
        play(3); // O
        await wait(1700); // both marks now hidden
        assert.strictEqual(cells()[0].textContent, '');
        playMoves([1, 4, 2]); // X completes the top row using the fogged 0
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(cells()[0].textContent, 'X'); // revealed at end
    });

    it('should end in a tie on a full board with no line', async function() {
        await select2PlayerMode();
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a tie!");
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
        this.timeout(10000);
        const originalRandom = window.Math.random;
        window.Math.random = () => 0; // X starts; computer picks first empty cell
        try {
            document.getElementById('vsComputer').click();
            await wait(50);
            assert.strictEqual(statusText(), "Player X's turn");
            play(0); // X
            assert.strictEqual(statusText(), "Computer's (O) thinking...");
            await wait(900); // computer moves after 700ms
            assert.strictEqual(statusText(), "Player X's turn");
            // With Math.random pinned to 0 the computer takes cell 1.
            assert.strictEqual(cells()[1].textContent, 'O');
        } finally {
            window.Math.random = originalRandom;
        }
    });
});

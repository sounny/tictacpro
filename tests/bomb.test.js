const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-bomb.html'), 'utf8');

describe('Tic Tac Bomb Game Logic', function() {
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
    function bombButton() { return document.getElementById('bombButton'); }
    function bombVisible() { return bombButton().style.display !== 'none'; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { for (const i of moves) play(i); }
    // Activate bomb mode for the current player and detonate on target cell.
    function bomb(target) {
        bombButton().click();
        cells()[target].click();
    }

    it('should initialize a 3x3 board with Player X to move and a bomb available', async function() {
        await select2PlayerMode();
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(bombVisible(), true);
        assert.strictEqual(bombButton().textContent, 'Use Bomb');
    });

    it('should activate bomb mode and show the detonate prompt', async function() {
        await select2PlayerMode();
        bombButton().click();
        assert.strictEqual(statusText(), 'Player X: Bomb mode activated! Click cell to detonate.');
        assert.strictEqual(bombButton().textContent, 'Cancel Bomb');
    });

    it('should cancel bomb mode without spending the bomb or the turn', async function() {
        await select2PlayerMode();
        bombButton().click();
        bombButton().click();
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(bombButton().textContent, 'Use Bomb');
        assert.strictEqual(bombVisible(), true);
        // A normal move still works afterwards.
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should clear the whole board when a bomb detonates on the centre', async function() {
        await select2PlayerMode();
        // X: 0, 2 — O: 8, 6. No line for either player.
        playMoves([0, 8, 2, 6]);
        bomb(4);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        // Bombing spends X's turn.
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(modalVisible(), false);
    });

    it('should clear only the 2x2 corner area when a bomb detonates on a corner', async function() {
        await select2PlayerMode();
        // X inside the blast on 0, 1, 4; O safely outside on 8, 7.
        playMoves([0, 8, 1, 7, 4]);
        // O bombs corner 0: clears 0, 1, 3, 4 only.
        bomb(0);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(1), '');
        assert.strictEqual(cellText(4), '');
        assert.strictEqual(cellText(7), 'O');
        assert.strictEqual(cellText(8), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should clear two rows when a bomb detonates on an edge cell', async function() {
        await select2PlayerMode();
        // O inside the top-edge blast on 0, 2; X safely on the bottom row 6, 8.
        playMoves([6, 0, 8, 2]);
        // X bombs edge 1: clears 0, 1, 2, 3, 4, 5 only.
        bomb(1);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(2), '');
        assert.strictEqual(cellText(6), 'X');
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should also clear the bomber\'s own pieces inside the blast', async function() {
        await select2PlayerMode();
        // X bombs the centre holding its own mark on 0.
        playMoves([0, 8]);
        bomb(4);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(cellText(8), '');
    });

    it('should spend the bomb even when detonated on an empty board', async function() {
        await select2PlayerMode();
        bomb(4);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player O's turn");
        // O plays, then on X's next turn the bomb is gone.
        play(0);
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(bombVisible(), false);
    });

    it('should give each player only one bomb per game', async function() {
        await select2PlayerMode();
        playMoves([0, 8, 2, 6]);
        bomb(4); // X spends its bomb, board cleared, O to move.
        assert.strictEqual(statusText(), "Player O's turn");
        // O still has a bomb.
        assert.strictEqual(bombVisible(), true);
        play(0); // O
        // X is back on move with no bomb left.
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(bombVisible(), false);
        play(1); // X
        // O still has its bomb.
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(bombVisible(), true);
    });

    it('should let Player X win with three in a row', async function() {
        await select2PlayerMode();
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(modalText(), 'Player X is the winner! Congratulations!');
        assert.strictEqual(modalVisible(), true);
        // Bomb button is hidden once the game ends.
        assert.strictEqual(bombVisible(), false);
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
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a Tie!");
        assert.ok(modalText().includes("It's a Tie!"));
        assert.strictEqual(modalVisible(), true);
    });

    it('should reset the board and restore both bombs when Reset is clicked', async function() {
        await select2PlayerMode();
        playMoves([0, 8]);
        bomb(4); // X spends its bomb.
        document.getElementById('resetButton').click();
        await wait(50);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(bombVisible(), true);
        // The bomb works again after reset.
        playMoves([0, 8]);
        bomb(4);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should allow changing game mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-loot.html'), 'utf8');

// With Math.random pinned to 0, the Fisher-Yates loot shuffle puts
// Surge on cell 1, Blast on cell 2 and Guard on cell 3. Every move
// sequence below was pre-verified against a replica of the loot
// logic (the tie sequence by exhaustive search).
describe('Tic Tac Loot Game Logic', function() {
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        dom = new JSDOM(html, {
            runScripts: "dangerously",
            pretendToBeVisual: true
        });
        window = dom.window;
        document = window.document;
        window.scrollTo = () => {};
        window.Math.random = () => 0;
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
    });

    async function wait(ms = 0) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    async function select2PlayerMode() {
        window.Math.random = () => 0;
        document.getElementById('vsPlayer').click();
        await wait(50);
    }

    function playMoves(moves) {
        for (const move of moves) {
            document.querySelectorAll('.cell')[move].click();
        }
    }

    function cell(i) { return document.querySelectorAll('.cell')[i].textContent; }
    function cellEl(i) { return document.querySelectorAll('.cell')[i]; }
    function lootText() { return document.getElementById('lootBoard').textContent; }
    function statusText() { return document.getElementById('status').textContent; }

    it('should initialize a 3x3 board with no loot found', async function() {
        await select2PlayerMode();
        assert.strictEqual(document.querySelectorAll('.cell').length, 9);
        assert.strictEqual(lootText().includes('X has none yet'), true);
        assert.strictEqual(lootText().includes('O has none yet'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should place a normal mark on a loot-free cell and switch turns', async function() {
        await select2PlayerMode();
        playMoves([0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(lootText().includes('X has none yet'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('should not allow playing in an occupied cell', async function() {
        await select2PlayerMode();
        playMoves([0, 0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('Surge: claiming cell 1 lets the same player move again', async function() {
        await select2PlayerMode();
        playMoves([1]);
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(lootText().includes('X has Surge'), true);
        assert.strictEqual(statusText().includes('Surge'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
        playMoves([0]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('Blast: claiming cell 2 removes the opponent\'s oldest mark', async function() {
        await select2PlayerMode();
        playMoves([0, 4, 2]); // X blasts O's only mark at 4
        assert.strictEqual(cell(2), 'X');
        assert.strictEqual(cell(4), '');
        assert.strictEqual(lootText().includes('X has Blast'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('Blast removes the oldest mark, not the newest', async function() {
        await select2PlayerMode();
        playMoves([8, 4, 6, 5, 2]); // O has 4 (older) and 5; X's blast takes 4
        assert.strictEqual(cell(4), '');
        assert.strictEqual(cell(5), 'O');
    });

    it('Blast fizzles when the opponent has no marks yet', async function() {
        await select2PlayerMode();
        playMoves([2]);
        assert.strictEqual(cell(2), 'X');
        assert.strictEqual(lootText().includes('X has Blast'), true);
        assert.strictEqual(statusText().includes('Blast'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('Guard: claiming cell 3 shields the mark with the guarded class', async function() {
        await select2PlayerMode();
        playMoves([3]);
        assert.strictEqual(cell(3), 'X');
        assert.strictEqual(cellEl(3).classList.contains('guarded'), true);
        assert.strictEqual(lootText().includes('X has Guard'), true);
        assert.strictEqual(statusText().includes("Player O's turn"), true);
    });

    it('Blast skips a guarded mark and takes the oldest unguarded one', async function() {
        await select2PlayerMode();
        playMoves([3, 0, 8, 2]); // X guarded at 3, plain at 8; O blasts 8
        assert.strictEqual(cell(3), 'X');
        assert.strictEqual(cell(8), '');
        assert.strictEqual(lootText().includes('O has Blast'), true);
    });

    it('Blast fizzles when every opponent mark is guarded', async function() {
        await select2PlayerMode();
        playMoves([3, 2]); // O's blast cannot touch X's guarded mark
        assert.strictEqual(cell(3), 'X');
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should win three in a row, with the win checked before the loot on the winning cell resolves', async function() {
        await select2PlayerMode();
        // X at 1 surges, so X moves again at 2 and completes the top
        // row; the Blast on cell 2 never fires because the game is over.
        playMoves([0, 4, 1, 2]);
        assert.strictEqual(cell(0), 'X');
        assert.strictEqual(cell(1), 'X');
        assert.strictEqual(cell(2), 'X');
        assert.strictEqual(cell(4), 'O');
        assert.strictEqual(statusText().includes('wins'), true);
        assert.strictEqual(statusText().includes('Player X'), true);
    });

    it('should end in a tie on a full board with no three in a row', async function() {
        await select2PlayerMode();
        // Sequence found by exhaustive search against a replica of
        // the loot logic: O's guard at 3 makes X's blast at 2 fizzle,
        // O's surge at 1 gives O the extra move the tie needs.
        playMoves([0, 3, 2, 1, 4, 5, 6, 7, 8]);
        assert.strictEqual(statusText().includes('Tie'), true);
    });

    it('should reset the board, the loot and the guarded marks on Reset', async function() {
        await select2PlayerMode();
        playMoves([3, 0]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.strictEqual(lootText().includes('X has none yet'), true);
        document.querySelectorAll('.cell').forEach(c => {
            assert.strictEqual(c.textContent, '');
            assert.strictEqual(c.classList.contains('guarded'), false);
        });
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('should return to mode selection on Change Mode', async function() {
        await select2PlayerMode();
        document.getElementById('changeModeButton').click();
        await wait(50);
        assert.strictEqual(document.getElementById('modeSelection').classList.contains('hidden'), false);
        assert.strictEqual(document.getElementById('gameArea').classList.contains('hidden'), true);
    });

    it('computer should claim loot and blast the human\'s mark away', async function() {
        window.Math.random = () => 0;
        document.getElementById('vsComputer').click();
        await wait(50);
        playMoves([0]);
        await wait(900);
        // The computer prefers loot: it takes Blast on cell 2, which
        // removes the human's only mark at 0.
        assert.strictEqual(cell(2), 'O');
        assert.strictEqual(cell(0), '');
        assert.strictEqual(lootText().includes('O has Blast'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });

    it('computer should move twice after finding Surge', async function() {
        this.timeout(6000);
        window.Math.random = () => 0;
        document.getElementById('vsComputer').click();
        await wait(50);
        playMoves([2]); // human takes Blast, which fizzles
        await wait(2000);
        // The computer takes Surge on cell 1, moves again, and takes
        // Guard on cell 3 before the turn comes back.
        assert.strictEqual(cell(1), 'O');
        assert.strictEqual(cell(3), 'O');
        assert.strictEqual(cellEl(3).classList.contains('guarded'), true);
        assert.strictEqual(statusText().includes("Player X's turn"), true);
    });
});

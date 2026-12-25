const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Trio and Tsunami carried the print / forced-colors CSS for the shared
// .bg-yellow-400 winning highlight but never added the class in their
// game logic, so their winning lines stayed unhighlighted while the
// other games lit theirs up. These tests pin the wiring: the winning
// cells (and only they) gain bg-yellow-400 when the game ends, and
// Reset clears the highlight with the board.

function load(file) {
    const html = fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
    const dom = new JSDOM(html, {
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.scrollTo = () => {};
    window.alert = () => {};
    return window;
}

async function ready(window) {
    const { document } = window;
    await new Promise(resolve => {
        if (document.readyState === 'complete') resolve();
        else window.addEventListener('load', resolve);
    });
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function highlighted(window, selector) {
    return [...window.document.querySelectorAll(selector)]
        .map((cell, i) => (cell.classList.contains('bg-yellow-400') ? i : -1))
        .filter(i => i >= 0);
}

describe('Winning-line highlight (Trio and Tsunami)', function() {
    this.timeout(10000);

    it('Trio highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-trio.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayers').click();
        await wait(50);
        const cells = () => document.getElementById('gameBoard').children;
        // X: 0,1,2 — O: 5,6 — triangle: 10,11 (same win as trio.test.js)
        [0, 5, 10, 1, 6, 11, 2].forEach(i => cells()[i].click());
        assert.strictEqual(document.getElementById('status').textContent, 'Player 1 wins!');
        assert.deepStrictEqual(highlighted(window, '#gameBoard .cell'), [0, 1, 2]);
    });

    it('Trio highlights nothing before a line is completed', async function() {
        const window = load('tic-tac-trio.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayers').click();
        await wait(50);
        const cells = () => document.getElementById('gameBoard').children;
        [0, 5, 10, 1].forEach(i => cells()[i].click());
        assert.deepStrictEqual(highlighted(window, '#gameBoard .cell'), []);
    });

    it('Trio reset clears the highlight with the board', async function() {
        const window = load('tic-tac-trio.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayers').click();
        await wait(50);
        const cells = () => document.getElementById('gameBoard').children;
        [0, 5, 10, 1, 6, 11, 2].forEach(i => cells()[i].click());
        assert.deepStrictEqual(highlighted(window, '#gameBoard .cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(highlighted(window, '#gameBoard .cell'), []);
        assert.strictEqual(cells()[0].textContent, '');
    });

    it('Tsunami highlights the winning row after a north wave sets it up', async function() {
        const window = load('tic-tac-tsunami.html');
        window.Math.random = () => 0; // wave direction: North
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        const cells = () => document.querySelectorAll('.cell');
        cells()[5].click();  // X
        cells()[10].click(); // O
        cells()[6].click();  // X — third move triggers the wave: X 5->1, 6->2; O 10->6
        await wait(900);
        cells()[9].click();  // O
        cells()[0].click();  // X completes 0-1-2
        assert.strictEqual(document.getElementById('status').textContent, 'X Wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Tsunami reset clears the highlight with the board', async function() {
        const window = load('tic-tac-tsunami.html');
        window.Math.random = () => 0;
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        const cells = () => document.querySelectorAll('.cell');
        cells()[5].click();
        cells()[10].click();
        cells()[6].click();
        await wait(900);
        cells()[9].click();
        cells()[0].click();
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        assert.strictEqual(cells()[0].textContent, '');
    });
});

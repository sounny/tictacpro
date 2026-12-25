const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Trio, Tsunami, Adjacent, Core, Corners, Blitz, Dice, Double, Eclipse, Fog, Pass, Loot, Poison, Score, Shrink, Steal, Trivia, Hex, Capture, Twin, Siege, Stack, Ultimate and Quantum carried the print / forced-colors CSS for the shared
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

describe('Winning-line highlight (Adjacent, Core and Corners)', function() {
    this.timeout(10000);

    async function start(window, file) {
        await ready(window);
        window.document.getElementById('vsPlayer').click();
        await wait(50);
        return window.document;
    }
    function play(document, seq) { seq.forEach(i => document.querySelectorAll('.cell')[i].click()); }

    it('Adjacent highlights exactly the winning left column for X', async function() {
        const window = load('tic-tac-adjacent.html');
        const document = await start(window);
        play(document, [0, 1, 3, 4, 6]); // X: 0,3,6 (same win as adjacent.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 3, 6]);
    });

    it('Adjacent highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-adjacent.html');
        const document = await start(window);
        play(document, [0, 1, 3]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        play(document, [4, 6]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 3, 6]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Core highlights exactly the winning middle row through the center', async function() {
        const window = load('tic-tac-core.html');
        const document = await start(window);
        play(document, [3, 0, 4, 1, 5]); // X: 3,4,5 (same win as core.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [3, 4, 5]);
    });

    it('Core highlights nothing for a decoy top row that misses the center', async function() {
        const window = load('tic-tac-core.html');
        const document = await start(window);
        play(document, [0, 3, 1, 4, 2]); // X fills 0,1,2; O holds the center — no win in Core
        assert.strictEqual(document.getElementById('status').textContent.includes('wins'), false);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Core reset clears the highlight with the board', async function() {
        const window = load('tic-tac-core.html');
        const document = await start(window);
        play(document, [3, 0, 4, 1, 5]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [3, 4, 5]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Corners highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-corners.html');
        const document = await start(window);
        play(document, [0, 3, 1, 4, 2]); // X: 0,1,2 (same win as corners.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Corners highlights all four corners on a corner-sweep win', async function() {
        const window = load('tic-tac-corners.html');
        const document = await start(window);
        play(document, [0, 1, 2, 3, 6, 5, 8]); // X claims 0,2,6,8 — no line (corners.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 2, 6, 8]);
    });

    it('Corners reset clears the highlight with the board', async function() {
        const window = load('tic-tac-corners.html');
        const document = await start(window);
        play(document, [0, 1, 2, 3, 6, 5, 8]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 2, 6, 8]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

describe('Winning-line highlight (Blitz, Dice and Double)', function() {
    this.timeout(10000);

    async function start(window) {
        await ready(window);
        window.document.getElementById('vsPlayer').click();
        await wait(50);
        return window.document;
    }
    function playCells(document, seq) { seq.forEach(i => document.querySelectorAll('.cell')[i].click()); }

    it('Blitz highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-blitz.html');
        const document = await start(window);
        playCells(document, [0, 3, 1, 4, 2]); // X: 0,1,2 (same win as blitz.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Blitz reset clears the highlight with the board', async function() {
        const window = load('tic-tac-blitz.html');
        const document = await start(window);
        playCells(document, [0, 3, 1, 4, 2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Dice highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-dice.html');
        await ready(window);
        let rollValue = 0; // Row 1
        window.Math.random = () => rollValue;
        const document = window.document;
        document.getElementById('vsPlayer').click();
        await wait(50);
        const play = (cell, nextRoll) => { rollValue = nextRoll; window.Math.random = () => rollValue; document.querySelectorAll('.cell')[cell].click(); };
        play(0, 0.99); // X Row 1
        play(6, 0);    // O Row 3
        play(1, 0.99); // X Row 1
        play(7, 0);    // O Row 3
        play(2, 0);    // X Row 1 wins top row (same win as dice.test.js)
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Dice reset clears the highlight with the board', async function() {
        const window = load('tic-tac-dice.html');
        await ready(window);
        let rollValue = 0;
        window.Math.random = () => rollValue;
        const document = window.document;
        document.getElementById('vsPlayer').click();
        await wait(50);
        const play = (cell, nextRoll) => { rollValue = nextRoll; window.Math.random = () => rollValue; document.querySelectorAll('.cell')[cell].click(); };
        play(0, 0.99); play(6, 0); play(1, 0.99); play(7, 0); play(2, 0);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        rollValue = 0; window.Math.random = () => rollValue;
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Double highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-double.html');
        const document = await start(window);
        playCells(document, [0, 4, 8, 1, 2]); // X opening 0; O pair 4,8; X pair 1,2 completes top row (double.test.js)
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Double highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-double.html');
        const document = await start(window);
        playCells(document, [0, 4, 8, 1]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

describe('Winning-line highlight (Eclipse, Fog and Pass)', function() {
    this.timeout(10000);

    it('Eclipse highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-eclipse.html');
        await ready(window);
        const { document } = window;
        const cells = () => document.getElementById('board').children;
        // Same win as eclipse.test.js: O takes center, X plays edge 1 while shadowed, then corner 2.
        [0, 4, 1, 3, 2].forEach(i => cells()[i].click());
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '#board .cell'), [0, 1, 2]);
    });

    it('Eclipse reset clears the highlight with the board', async function() {
        const window = load('tic-tac-eclipse.html');
        await ready(window);
        const { document } = window;
        const cells = () => document.getElementById('board').children;
        [0, 4, 1, 3, 2].forEach(i => cells()[i].click());
        assert.deepStrictEqual(highlighted(window, '#board .cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(highlighted(window, '#board .cell'), []);
        assert.strictEqual(cells()[0].textContent, '');
    });

    it('Fog highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-fog.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        [0, 3, 1, 4, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Fog reset clears the highlight with the board', async function() {
        const window = load('tic-tac-fog.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        [0, 3, 1, 4, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Pass highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-pass.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        [0, 3, 1, 4, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Pass highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-pass.html');
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        [0, 3, 1].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        [4, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

describe('Winning-line highlight (Loot, Poison and Score)', function() {
    this.timeout(10000);

    async function start(window, pinRandom) {
        await ready(window);
        if (pinRandom) window.Math.random = () => 0;
        window.document.getElementById('vsPlayer').click();
        await wait(50);
        return window.document;
    }
    function playCells(document, seq) { seq.forEach(i => document.querySelectorAll('.cell')[i].click()); }

    it('Loot highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-loot.html');
        const document = await start(window, true); // loot: Surge 1, Blast 2, Guard 3 (loot.test.js)
        playCells(document, [0, 4, 1, 2]); // X surges at 1, then completes 0-1-2; Blast never fires
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X wins'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Loot highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-loot.html');
        const document = await start(window, true);
        playCells(document, [0, 4, 1]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Poison highlights exactly the winning middle row for X', async function() {
        const window = load('tic-tac-poison.html');
        const document = await start(window, true); // poison pinned to cell 0, never played here
        playCells(document, [3, 1, 4, 2, 5]); // X: 3,4,5 (same win as poison.test.js)
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X wins'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [3, 4, 5]);
    });

    it('Poison reset clears the highlight with the board', async function() {
        const window = load('tic-tac-poison.html');
        const document = await start(window, true);
        playCells(document, [3, 1, 4, 2, 5]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [3, 4, 5]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Score highlights the match-winning top row, not the round-winning one', async function() {
        const window = load('tic-tac-score.html');
        const document = await start(window, false);
        playCells(document, [0, 3, 1, 4, 2]); // round 1: X scores, board clears for round 2
        assert.strictEqual(document.getElementById('status').textContent.includes('scores a point'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [0, 3, 1, 4, 2]); // round 2: X reaches 2 points and wins the match
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X wins'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Score reset clears the highlight with the board', async function() {
        const window = load('tic-tac-score.html');
        const document = await start(window, false);
        playCells(document, [0, 3, 1, 4, 2, 0, 3, 1, 4, 2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

describe('Winning-line highlight (Shrink, Steal and Trivia)', function() {
    this.timeout(10000);

    const ANSWERS = {
        'What color do you get when you mix red and blue?': 'purple',
        'How many continents are there?': '7',
        'What is the capital of France?': 'paris',
        'What planet is known as the Red Planet?': 'mars',
        'What is 5 + 7?': '12',
        'Name the instrument with six strings.': 'guitar',
        'What gas do plants breathe in?': 'carbon dioxide',
        'What is the tallest land animal?': 'giraffe',
        'How many sides does a triangle have?': '3',
        'What do bees make?': 'honey'
    };

    async function start2P(window, file) {
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        return document;
    }
    function playCells(document, seq) { seq.forEach(i => document.querySelectorAll('.cell')[i].click()); }

    it('Shrink highlights exactly the winning four before the shrink', async function() {
        const window = load('tic-tac-shrink.html');
        const document = await start2P(window);
        playCells(document, [0, 5, 1, 6, 2, 7, 3]); // X: 0,1,2,3 (same win as shrink.test.js)
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 3]);
    });

    it('Shrink highlights the inner diagonal after the shrink', async function() {
        const window = load('tic-tac-shrink.html');
        const document = await start2P(window);
        playCells(document, [12, 0, 2, 14, 10, 7, 18, 23, 21, 5]); // SHRINK_MOVES from shrink.test.js
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [6]); // X completes inner diagonal 6,12,18
        assert.deepStrictEqual(highlighted(window, '.cell'), [6, 12, 18]);
    });

    it('Shrink reset clears the highlight with the board', async function() {
        const window = load('tic-tac-shrink.html');
        const document = await start2P(window);
        playCells(document, [0, 5, 1, 6, 2, 7, 3]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 3]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Steal highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-steal.html');
        const document = await start2P(window);
        playCells(document, [0, 3, 1, 4, 2]);
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Steal highlights the line completed by a steal', async function() {
        const window = load('tic-tac-steal.html');
        const document = await start2P(window);
        playCells(document, [0, 2, 1, 3]); // X: 0,1 — O: 2,3 (same setup as steal.test.js)
        document.getElementById('stealButton').click();
        playCells(document, [2]); // X steals the blocker: 0,1,2
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Steal highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-steal.html');
        const document = await start2P(window);
        playCells(document, [0, 3, 1]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [4, 2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Trivia highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-trivia.html');
        await ready(window);
        const { document } = window;
        window.prompt = (q) => ANSWERS[q]; // correct answers, as in trivia.test.js
        playCells(document, [0, 3, 1, 4, 2]);
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Trivia highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-trivia.html');
        await ready(window);
        const { document } = window;
        window.prompt = (q) => ANSWERS[q];
        playCells(document, [0, 3, 1]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [4, 2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

describe('Winning-line highlight (Hex, Capture and Twin)', function() {
    this.timeout(10000);

    async function start2P(window) {
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        return document;
    }
    function playCells(document, seq) { seq.forEach(i => document.querySelectorAll('.cell')[i].click()); }

    it('Hex highlights exactly the winning top row for X', async function() {
        const window = load('hex-tac-toe.html');
        const document = await start2P(window);
        playCells(document, [0, 3, 1, 4, 2]); // X: 0,1,2 (same win as hex.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Hex highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('hex-tac-toe.html');
        const document = await start2P(window);
        playCells(document, [0, 3, 1]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [4, 2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('reset').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Capture highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-capture.html');
        const document = await start2P(window);
        playCells(document, [0, 1, 2, 5, 3]); // capture builds XXX, X at 3 completes four (capture.test.js)
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 3]);
    });

    it('Capture highlights exactly the winning column for X', async function() {
        const window = load('tic-tac-capture.html');
        const document = await start2P(window);
        playCells(document, [0, 1, 4, 2, 8, 3, 12]); // X: 0,4,8,12 (capture.test.js)
        assert.strictEqual(document.getElementById('status').textContent.includes('Player X'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 4, 8, 12]);
    });

    it('Capture highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-capture.html');
        const document = await start2P(window);
        playCells(document, [0, 1, 2]);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        playCells(document, [5, 3]);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 3]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Twin highlights both banked lines when the second line wins', async function() {
        const window = load('twin-tac-toe.html');
        const document = await start2P(window);
        playCells(document, [0, 3, 1, 4, 2, 8, 5, 9, 10]); // X lines 0-1-2 and 0-5-10 (twin.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 5, 10]);
    });

    it('Twin highlights nothing for a single banked line', async function() {
        const window = load('twin-tac-toe.html');
        const document = await start2P(window);
        playCells(document, [0, 3, 1, 4, 2]); // X completes only 0-1-2 — no win yet
        assert.strictEqual(document.getElementById('status').textContent, 'Player O turn');
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Twin highlights both lines completed by one move, and reset clears them', async function() {
        const window = load('twin-tac-toe.html');
        const document = await start2P(window);
        playCells(document, [1, 24, 2, 23, 5, 18, 10, 19, 0]); // 0 completes 0-1-2 and 0-5-10 (twin.test.js)
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 5, 10]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

describe('Winning-line highlight (Siege, Stack, Ultimate and Quantum)', function() {
    this.timeout(10000);

    async function start2P(window, file) {
        await ready(window);
        const { document } = window;
        document.getElementById('vsPlayer').click();
        await wait(50);
        return document;
    }

    it('Stack highlights exactly the winning top row for X', async function() {
        const window = load('tic-tac-stack.html');
        const document = await start2P(window);
        [0, 3, 1, 4, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Stack highlights the row completed by burying the blocking top mark', async function() {
        const window = load('tic-tac-stack.html');
        const document = await start2P(window);
        [0, 2, 1, 8, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
    });

    it('Stack highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-stack.html');
        const document = await start2P(window);
        [0, 3, 1].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        [4, 2].forEach(i => document.querySelectorAll('.cell')[i].click());
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Siege highlights exactly the winning four in a row for X', async function() {
        const window = load('tic-tac-siege.html');
        const document = await start2P(window);
        for (const i of [0, 5, 1, 6, 2, 7, 3]) { // X: 0,1,2,3 — O: 5,6,7 (siege.test.js)
            document.querySelectorAll('.cell')[i].click();
            await wait(10);
        }
        assert.strictEqual(document.getElementById('status').textContent.includes('Wins'), true);
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 3]);
    });

    it('Siege highlights nothing mid-game and reset clears the highlight', async function() {
        const window = load('tic-tac-siege.html');
        const document = await start2P(window);
        for (const i of [0, 5, 1]) {
            document.querySelectorAll('.cell')[i].click();
            await wait(10);
        }
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        for (const i of [6, 2, 7, 3]) {
            document.querySelectorAll('.cell')[i].click();
            await wait(10);
        }
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 1, 2, 3]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Ultimate highlights every cell of the three boards that form the big winning row', async function() {
        const window = load('tic-tac-ultimate.html');
        const document = await start2P(window);
        const play = (b, i) => document.querySelectorAll('.cell')[b * 9 + i].click();
        const xWinsBig = [ // X claims boards 0, 1 and 2 (ultimate.test.js)
            [0, 3], [3, 0], [0, 4], [4, 0], [0, 5],
            [5, 1], [1, 3], [3, 1], [1, 4], [4, 1], [1, 5],
            [5, 2], [2, 3], [3, 2], [2, 4], [4, 2], [2, 5]
        ];
        xWinsBig.forEach(([b, i]) => play(b, i));
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'),
            Array.from({ length: 27 }, (_, i) => i)); // boards 0, 1 and 2, all 9 cells each
    });

    it('Ultimate highlights nothing when only one board is claimed, and reset clears the highlight', async function() {
        const window = load('tic-tac-ultimate.html');
        const document = await start2P(window);
        const play = (b, i) => document.querySelectorAll('.cell')[b * 9 + i].click();
        [[0, 3], [3, 0], [0, 4], [4, 0], [0, 5]].forEach(([b, i]) => play(b, i)); // X claims board 0 only
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
        const rest = [
            [5, 1], [1, 3], [3, 1], [1, 4], [4, 1], [1, 5],
            [5, 2], [2, 3], [3, 2], [2, 4], [4, 2], [2, 5]
        ];
        rest.forEach(([b, i]) => play(b, i));
        assert.strictEqual(highlighted(window, '.cell').length, 27);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });

    it('Quantum highlights exactly the collapsed winning diagonal for X', async function() {
        const window = load('tic-tac-quantum.html');
        const document = await start2P(window);
        window.Math.random = () => 0; // collapse keeps each pair's first cell (quantum.test.js)
        const playPair = (a, b) => { document.querySelectorAll('.cell')[a].click(); document.querySelectorAll('.cell')[b].click(); };
        [[8, 6], [3, 7], [4, 0], [2, 6], [3, 7], [1, 7], [4, 0], [0, 6], [0, 5]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(document.getElementById('status').textContent, 'Player X wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 4, 8]);
    });

    it('Quantum highlights exactly the collapsed winning diagonal for O, and reset clears it', async function() {
        const window = load('tic-tac-quantum.html');
        const document = await start2P(window);
        window.Math.random = () => 0;
        const playPair = (a, b) => { document.querySelectorAll('.cell')[a].click(); document.querySelectorAll('.cell')[b].click(); };
        [[1, 0], [4, 3], [3, 2], [7, 0], [8, 0], [8, 6], [0, 6], [0, 6]]
            .forEach(([a, b]) => playPair(a, b));
        assert.strictEqual(document.getElementById('status').textContent, 'Player O wins!');
        assert.deepStrictEqual(highlighted(window, '.cell'), [0, 4, 8]);
        document.getElementById('resetButton').click();
        await wait(50);
        assert.deepStrictEqual(highlighted(window, '.cell'), []);
    });
});

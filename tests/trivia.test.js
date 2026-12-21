const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-trivia.html'), 'utf8');

// Trivia mechanic: there is no mode selection — the game starts at
// once. Clicking an empty cell first asks a trivia question via
// prompt(); only a correct answer places the current player's mark.
// A wrong or cancelled answer places nothing and hands the turn to
// the opponent. Questions are drawn at random without replacement
// from a fixed pool of 10, so the tests answer by looking the asked
// question up in the known pool instead of assuming an order.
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

describe('Tic Tac Trivia Game Logic', function() {
    let dom;
    let window;
    let document;
    let promptCount;
    let promptMode; // 'correct' | 'wrong' | 'cancel' | 'shouty'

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
        promptCount = 0;
        promptMode = 'correct';
        window.prompt = (question) => {
            promptCount++;
            if (promptMode === 'wrong') return 'not the answer';
            if (promptMode === 'cancel') return null;
            const answer = ANSWERS[question];
            assert.notStrictEqual(answer, undefined, `unknown trivia question: ${question}`);
            if (promptMode === 'shouty') return `  ${answer.toUpperCase()}  `;
            return answer;
        };
    });

    function cells() { return document.getElementById('gameBoard').children; }
    function statusText() { return document.getElementById('status').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function markCount(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }

    it('should initialize a 3x3 board with Player X to move', async function() {
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should place a mark and switch players after a correct answer', async function() {
        play(0);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
        play(4);
        assert.strictEqual(cellText(4), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
        assert.strictEqual(promptCount, 2);
    });

    it('should accept a correct answer regardless of case and surrounding spaces', async function() {
        promptMode = 'shouty';
        play(2);
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should place nothing and hand the turn over after a wrong answer', async function() {
        promptMode = 'wrong';
        play(0);
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(markCount('X'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
        // The cell is still empty, so O can claim it with a correct answer.
        promptMode = 'correct';
        play(0);
        assert.strictEqual(cellText(0), 'O');
        assert.strictEqual(statusText(), "Player X's turn");
    });

    it('should place nothing and hand the turn over when the question is cancelled', async function() {
        promptMode = 'cancel';
        play(3);
        assert.strictEqual(cellText(3), '');
        assert.strictEqual(markCount('X'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should not ask a question for an occupied cell', async function() {
        play(0); // X
        const asked = promptCount;
        play(0); // occupied: ignored before any question is asked
        assert.strictEqual(promptCount, asked);
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn");
    });

    it('should let X win with the top row', async function() {
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(cellText(2), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should let O win with the middle column', async function() {
        playMoves([0, 1, 2, 4, 3, 7]); // O: 1, 4, 7
        assert.strictEqual(cellText(7), 'O');
        assert.strictEqual(statusText(), 'Player O wins!');
    });

    it('should let X win with the main diagonal', async function() {
        playMoves([0, 1, 4, 2, 8]);
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should not end the game on two marks in a row', async function() {
        playMoves([0, 3, 1]);
        assert.strictEqual(statusText(), "Player O's turn");
        assert.strictEqual(markCount('X'), 2);
    });

    it('should ask no further questions once the game is over', async function() {
        playMoves([0, 3, 1, 4, 2]); // X wins
        const asked = promptCount;
        play(8);
        assert.strictEqual(promptCount, asked);
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(statusText(), 'Player X wins!');
    });

    it('should end in a tie on a full board with no line', async function() {
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(statusText(), "It's a tie!");
        assert.strictEqual(markCount('X'), 5);
        assert.strictEqual(markCount('O'), 4);
    });

    it('should reset the board and return to Player X', async function() {
        playMoves([0, 3, 1]);
        document.getElementById('resetButton').click();
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn");
        // Play still works after a reset. (The game does not restore
        // already-asked questions on reset; once the pool runs out it
        // stops asking, which these few moves never reach.)
        play(8);
        assert.strictEqual(cellText(8), 'X');
        assert.strictEqual(statusText(), "Player O's turn");
    });
});

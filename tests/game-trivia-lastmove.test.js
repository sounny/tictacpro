const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-trivia.html'), 'utf8');

// Tic Tac Trivia now marks the most recent move, following the
// pattern Tic Tac Siege established: a last-move 2px amber outline
// in the base style, darkened to amber-700 in print, and restated
// as a 3px system Highlight outline in forced-colors mode.
// lastMoveIndex is set in makeMove() — the single path that places
// a mark — applied there directly (Trivia updates the DOM in place
// rather than re-rendering), and cleared by initializeGame().
// Trivia-specific: a move reaches makeMove() only after a correct
// trivia answer, so a wrong or cancelled answer places nothing and
// never moves the marker, and an occupied cell asks no question and
// never moves it either.
function forcedColorsBlock(file) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    const start = page.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    return page.slice(start, start + 800);
}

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

describe('Tic Tac Trivia — last-move marker', function() {
    this.timeout(20000);
    let dom;
    let window;
    let document;
    let promptMode;

    beforeEach(async function() {
        dom = new JSDOM(html, {
            runScripts: 'dangerously',
            pretendToBeVisual: true
        });
        window = dom.window;
        document = window.document;
        window.scrollTo = () => {};
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        promptMode = 'correct';
        window.prompt = (question) => {
            if (promptMode === 'wrong') return 'not the answer';
            if (promptMode === 'cancel') return null;
            const answer = ANSWERS[question];
            assert.notStrictEqual(answer, undefined, `unknown trivia question: ${question}`);
            return answer;
        };
    });

    afterEach(function() {
        try { window.close(); } catch (e) {}
    });

    function cells() { return document.getElementById('gameBoard').children; }
    function marked() {
        return [...document.querySelectorAll('#gameBoard .cell.last-move')]
            .map(cell => Number(cell.dataset.index)).sort((a, b) => a - b);
    }
    function status() { return document.getElementById('status').textContent; }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }

    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('no cell is marked before the first move', function() {
        assert.deepStrictEqual(marked(), []);
    });

    it('the marker moves with each correctly answered move', function() {
        play(0); // X
        assert.deepStrictEqual(marked(), [0]);
        play(4); // O
        assert.deepStrictEqual(marked(), [4]);
        play(1); // X
        assert.deepStrictEqual(marked(), [1]);
    });

    it('a wrong answer places nothing and does not move the marker', function() {
        play(0); // X
        assert.deepStrictEqual(marked(), [0]);
        promptMode = 'wrong';
        play(4); // O answers wrong: no mark, turn passes back to X
        assert.strictEqual(cells()[4].textContent, '');
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [0]);
    });

    it('a cancelled question places nothing and does not move the marker', function() {
        play(0); // X
        promptMode = 'cancel';
        play(4);
        assert.strictEqual(cells()[4].textContent, '');
        assert.deepStrictEqual(marked(), [0]);
    });

    it('clicking an occupied cell does not move the marker', function() {
        playMoves([0, 4]);
        play(0); // occupied: ignored before any question is asked
        assert.strictEqual(status(), "Player X's turn");
        assert.deepStrictEqual(marked(), [4]);
    });

    it('a winning move keeps the marker alongside its yellow highlight', function() {
        // Verified in trivia.test.js: X completes the top row 0-1-2.
        playMoves([0, 3, 1, 4, 2]);
        assert.strictEqual(status(), 'Player X wins!');
        assert.deepStrictEqual(marked(), [2]);
        assert.ok(cells()[2].classList.contains('bg-yellow-400'),
            'winning cell keeps its yellow highlight');
    });

    it('a tie leaves the marker on the final move', function() {
        // Full-board no-line sequence verified in trivia.test.js.
        playMoves([0, 1, 2, 4, 3, 5, 7, 6, 8]);
        assert.strictEqual(status(), "It's a tie!");
        assert.deepStrictEqual(marked(), [8]);
    });

    it('reset clears the marker', function() {
        playMoves([0, 4]);
        assert.deepStrictEqual(marked(), [4]);
        document.getElementById('resetButton').click();
        assert.deepStrictEqual(marked(), []);
        play(8);
        assert.deepStrictEqual(marked(), [8]);
    });

    it('the marker styles exist: amber base outline, darkened print outline, Highlight in forced-colors', function() {
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*2px solid #fbbf24/.test(html),
            'base last-move rule must be the 2px amber outline');
        assert.ok(/main \.cell\.last-move\s*\{\s*outline:\s*2px solid #b45309\s*!important/.test(html),
            'print rule must darken the last-move outline');
        const block = forcedColorsBlock('tic-tac-trivia.html');
        assert.ok(/\.cell\.last-move\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*-2px;/.test(block),
            'forced-colors must give the last-move cell a 3px Highlight outline at the normal -2px offset');
    });

    it('only 3D, 3D Pro, Adjacent, Ban, Bishop, Blind, Blitz, Bomb, Capture, Chain, Chaos, Classic, Core, Corners, Decay, Dice, Domino, Double, Duel, Echo, Eclipse, Five, Flip, Fog, Four, Freeze, Gravity, Hex, Knight, Loot, Mirror, Misere, Numerical, Orbit, Pass, Poison, Portal, Push, Quantum, Score, Shrink, Siege, Slide, Spin, Stack, Steal, Stealth, Swap, Teleport, Time, Toroid, Trio, Trivia, Tsunami, Twin, Ultimate, Wild, Wind and Two use the last-move state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-camel.html' || file === 'tic-tac-quantum.html' || file === 'tic-tac-3d.html' || file === 'tic-tac-3d-pro.html' || file === 'tic-tac-chain.html' || file === 'tic-tac-bridge.html' || file === 'tic-tac-bishop.html' || file === 'tic-tac-rook.html' || file === 'tic-tac-teleport.html' || file === 'tic-tac-tsunami.html' || file === 'tic-tac-wind.html' || file === 'tic-tac-trivia.html' || file === 'tic-tac-trio.html' || file === 'tic-tac-steal.html' || file === 'tic-tac-stack.html' || file === 'tic-tac-spin.html' || file === 'tic-tac-slide.html' || file === 'tic-tac-shrink.html' || file === 'tic-tac-time.html' || file === 'tic-tac-toroid.html' || file === 'tic-tac-push.html' || file === 'tic-tac-portal.html' || file === 'tic-tac-orbit.html' || file === 'numerical-tic-tac-toe.html' || file === 'tic-tac-stealth.html' || file === 'tic-tac-swap.html' || file === 'tic-tac-poison.html' || file === 'tic-tac-mirror.html' || file === 'tic-tac-loot.html' || file === 'tic-tac-knight.html' || file === 'tic-tac-flip.html' || file === 'tic-tac-fog.html' || file === 'tic-tac-freeze.html' || file === 'hex-tac-toe.html' || file === 'tic-tac-eclipse.html' || file === 'tic-tac-decay.html' || file === 'tic-tac-chaos.html' || file === 'tic-tac-capture.html' || file === 'tic-tac-adjacent.html' || file === 'tic-tac-ban.html' || file === 'tic-tac-blind.html' || file === 'tic-tac-blitz.html' || file === 'tic-tac-bomb.html' || file === 'tic-tac-classic.html' || file === 'tic-tac-core.html' || file === 'tic-tac-corners.html' || file === 'tic-tac-dice.html' || file === 'tic-tac-five.html' || file === 'tic-tac-four.html' || file === 'tic-tac-gravity.html' || file === 'misere-tic-tac-toe.html' || file === 'tic-tac-siege.html' || file === 'tic-tac-two.html' || file === 'tic-tac-domino.html' || file === 'tic-tac-double.html' || file === 'tic-tac-score.html' || file === 'tic-tac-pass.html' || file === 'tic-tac-duel.html' || file === 'tic-tac-echo.html' || file === 'twin-tac-toe.html' || file === 'tic-tac-ultimate.html' || file === 'tic-tac-wild.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('last-move'), file + ': unexpected last-move state');
        }
    });
});

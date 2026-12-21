const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

// Every game page with a result modal (#modalCloseButton) also
// carries a Play again button in that modal. showModal reveals it
// only when the game is over (every endGame sets gameActive = false
// before showing the modal), so mid-game warnings keep the plain
// OK. Clicking it closes the modal through the page's own close
// path, clicks that game's own #resetButton (keeping its starter
// and mode logic), and focuses the first board cell.
function load(file) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, file), 'utf8'), {
        runScripts: 'dangerously',
        // No subresource loading: game logic is inline, and fetching
        // the Tailwind/fonts CDNs made hooks time out on slow networks.
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.scrollTo = () => {};
    window.document.getElementById('vsPlayer').click();
    return window;
}

function cells(window) { return [...window.document.querySelectorAll('.cell')]; }
function play(window, moves) { for (const m of moves) cells(window)[m].click(); }
function playAgain(window) { return window.document.getElementById('modalPlayAgainButton'); }
function modal(window) { return window.document.getElementById('messageModal'); }

describe('Play again button in the end-game modal', function() {
    this.timeout(10000);

    it('shows on a Classic win, then clears the board and hands back a playable game', function() {
        const window = load('tic-tac-classic.html');
        assert.strictEqual(playAgain(window).style.display, 'none', 'hidden before the game ends');
        play(window, [0, 3, 1, 4, 2]); // X takes the top row
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.strictEqual(playAgain(window).style.display, '', 'shown at game end');

        playAgain(window).click();
        assert.strictEqual(modal(window).style.display, 'none');
        assert.strictEqual(modal(window).getAttribute('aria-hidden'), 'true');
        assert.ok(cells(window).every(c => c.textContent === ''), 'board cleared by the game\'s own Reset');
        assert.strictEqual(window.document.activeElement, cells(window)[0], 'focus returns to the first cell');
        cells(window)[4].click();
        assert.strictEqual(cells(window)[4].textContent, 'X', 'the new game is playable, X to move');
    });

    it('shows on a Classic tie too', function() {
        const window = load('tic-tac-classic.html');
        play(window, [0, 1, 2, 4, 3, 5, 7, 6, 8]); // full board, no line
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.ok(window.document.getElementById('modalMessage').textContent.includes('Tie'));
        assert.strictEqual(playAgain(window).style.display, '');
        playAgain(window).click();
        assert.ok(cells(window).every(c => c.textContent === ''));
    });

    it('stays hidden for a mid-game warning (Duel collision)', function() {
        const window = load('tic-tac-duel.html');
        play(window, [4, 4]); // both players secretly choose the center
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.ok(window.document.getElementById('modalMessage').textContent.includes('same square'));
        assert.strictEqual(playAgain(window).style.display, 'none', 'no Play again while the game is live');
        window.document.getElementById('modalCloseButton').click();
        assert.strictEqual(modal(window).style.display, 'none');
        play(window, [0, 3]); // the game carries on
        assert.strictEqual(cells(window)[0].textContent, 'X');
        assert.strictEqual(cells(window)[3].textContent, 'O');
    });

    it('leaves OK and Escape as close-without-reset', function() {
        const ok = load('tic-tac-classic.html');
        play(ok, [0, 3, 1, 4, 2]);
        ok.document.getElementById('modalCloseButton').click();
        assert.strictEqual(modal(ok).style.display, 'none');
        assert.strictEqual(modal(ok).getAttribute('aria-hidden'), 'true');
        assert.strictEqual(cells(ok)[0].textContent, 'X', 'OK keeps the finished board on screen');

        const esc = load('tic-tac-classic.html');
        play(esc, [0, 3, 1, 4, 2]);
        esc.document.dispatchEvent(new esc.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.strictEqual(modal(esc).style.display, 'none');
        assert.strictEqual(cells(esc)[0].textContent, 'X', 'Escape keeps the finished board on screen');
    });

    it('works on a bigger board (Four)', function() {
        const window = load('tic-tac-four.html');
        play(window, [0, 4, 1, 5, 2, 6, 3]); // X takes the top row of four
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.strictEqual(playAgain(window).style.display, '');
        playAgain(window).click();
        assert.strictEqual(cells(window).length, 16);
        assert.ok(cells(window).every(c => c.textContent === ''));
        assert.strictEqual(window.document.activeElement, cells(window)[0]);
        cells(window)[5].click();
        assert.strictEqual(cells(window)[5].textContent, 'X');
    });

    it('works on Decay, whose modal used to offer only a resetting Play Again', async function() {
        const window = load('tic-tac-decay.html');
        const board = () => [...window.document.getElementById('gameBoard').children];
        for (const m of [0, 3, 1, 4, 2]) board()[m].click(); // X wins
        assert.ok(!modal(window).classList.contains('hidden'));
        assert.strictEqual(playAgain(window).style.display, '');
        assert.strictEqual(window.document.getElementById('modalCloseButton').textContent.trim(), 'OK',
            'the close button is a plain OK now, like every other modal');
        playAgain(window).click();
        assert.ok(board().every(c => c.textContent === ''), 'board cleared');
        assert.strictEqual(window.document.activeElement, board()[0]);
        // Decay hides its modal after the 300ms transition.
        await new Promise(r => setTimeout(r, 400));
        assert.ok(modal(window).classList.contains('hidden'));
        assert.strictEqual(modal(window).getAttribute('aria-hidden'), 'true');
        board()[4].click();
        assert.strictEqual(board()[4].textContent, 'X');
    });


    it('replaces the blocking alert on Hex, and Play again reuses its #reset', function() {
        const window = load('hex-tac-toe.html');
        let alerts = 0; window.alert = () => { alerts++; };
        play(window, [0, 3, 1, 4, 2]); // X takes the top row
        assert.strictEqual(alerts, 0, 'no native alert');
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.ok(window.document.getElementById('modalMessage').textContent.includes('wins'));
        assert.strictEqual(playAgain(window).style.display, '');
        playAgain(window).click();
        assert.strictEqual(modal(window).style.display, 'none');
        assert.ok(cells(window).every(c => c.textContent === ''), 'board cleared');
        play(window, [4]);
        assert.strictEqual(cells(window)[4].textContent, 'X', 'playable again');
    });

    it('replaces the blocking alert on Trio; Escape just closes', function() {
        const dom = new JSDOM(fs.readFileSync(path.join(root, 'tic-tac-trio.html'), 'utf8'),
            { runScripts: 'dangerously', pretendToBeVisual: true });
        const window = dom.window; window.scrollTo = () => {};
        let alerts = 0; window.alert = () => { alerts++; };
        window.document.getElementById('vsPlayers').click();
        play(window, [0, 5, 10, 1, 6, 11, 2]); // X takes 0-1-2
        assert.strictEqual(alerts, 0);
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.strictEqual(playAgain(window).style.display, '');
        window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.strictEqual(modal(window).style.display, 'none');
        assert.strictEqual(cells(window)[0].textContent, 'X', 'Escape keeps the finished board');
    });

    it('shows on an Eclipse win (no mode picker), and Play again reuses its Reset', function() {
        const dom = new JSDOM(fs.readFileSync(path.join(root, 'tic-tac-eclipse.html'), 'utf8'),
            { runScripts: 'dangerously', pretendToBeVisual: true });
        const window = dom.window; window.scrollTo = () => {};
        const boardCells = () => [...window.document.getElementById('board').children];
        [0, 4, 1, 3, 2].forEach(i => boardCells()[i].click()); // X takes the top row
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.ok(window.document.getElementById('modalMessage').textContent.includes('wins'));
        assert.strictEqual(playAgain(window).style.display, '');
        playAgain(window).click();
        assert.strictEqual(modal(window).style.display, 'none');
        assert.ok(boardCells().every(c => c.textContent === ''), 'board cleared');
        boardCells()[4].click();
        assert.strictEqual(boardCells()[4].textContent, 'X', 'playable again');
    });

    it('shows on a Trivia win (prompt-answered), and Play again reuses its Reset', function() {
        const dom = new JSDOM(fs.readFileSync(path.join(root, 'tic-tac-trivia.html'), 'utf8'),
            { runScripts: 'dangerously', pretendToBeVisual: true });
        const window = dom.window; window.scrollTo = () => {};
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
        window.prompt = (q) => ANSWERS[q];
        play(window, [0, 3, 1, 4, 2]); // X takes the top row
        assert.strictEqual(modal(window).style.display, 'flex');
        assert.ok(window.document.getElementById('modalMessage').textContent.includes('wins'));
        assert.strictEqual(playAgain(window).style.display, '');
        playAgain(window).click();
        assert.strictEqual(modal(window).style.display, 'none');
        assert.ok(cells(window).every(c => c.textContent === ''), 'board cleared');
        play(window, [4]);
        assert.strictEqual(cells(window)[4].textContent, 'X', 'playable again');
    });

    it('is present on exactly the 52 modal games, hidden, and nowhere else', function() {
        const pages = fs.readdirSync(root).filter(name => name.endsWith('.html'));
        let withButton = 0;
        for (const file of pages) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const hasModal = html.includes('id="modalCloseButton"');
            const buttons = html.match(/<button type="button" id="modalPlayAgainButton"[^>]*>Play again<\/button>/g) || [];
            assert.strictEqual(buttons.length, hasModal ? 1 : 0, `${file}: Play again button`);
            if (!hasModal) {
                assert.ok(!html.includes('modalPlayAgainButton'), `${file}: no Play again wiring without a modal`);
                continue;
            }
            withButton += 1;
            assert.ok(buttons[0].includes('style="display: none;"'), `${file}: starts hidden`);
            assert.ok(html.includes("document.getElementById('modalPlayAgainButton').style.display = gameActive ? 'none' : '';"),
                `${file}: shown only when the game is over`);
            assert.ok(html.includes("document.getElementById('resetButton').click()") || html.includes("document.getElementById('reset').click()") || html.includes("document.getElementById('resetBtn').click()"),
                `${file}: reuses the game's own Reset (Hex names its button #reset, 3D Pro #resetBtn)`);
        }
        assert.strictEqual(withButton, 52);
    });
});

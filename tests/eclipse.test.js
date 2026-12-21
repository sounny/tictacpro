const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../tic-tac-eclipse.html'), 'utf8');

describe('Tic Tac Eclipse Game Logic', function() {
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

    function cells() { return document.getElementById('board').children; }
    function statusText() { return document.getElementById('status').textContent; }
    function badgeText() { return document.getElementById('eclipseBadge').textContent; }
    function hintText() { return document.getElementById('hint').textContent; }
    function cellText(i) { return cells()[i].textContent; }
    function markCount(mark) {
        return Array.from(cells()).filter(c => c.textContent === mark).length;
    }
    function play(i) { cells()[i].click(); }
    function playMoves(moves) { moves.forEach(play); }
    function cornerShadowed(i) { return cells()[i].classList.contains('shadowed'); }

    it('should initialize a 3x3 board with X to move and corners open', async function() {
        assert.strictEqual(cells().length, 9);
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), "Player X's turn — Skies are clear.");
        assert.strictEqual(badgeText(), 'Corners open');
    });

    it('should ignore a click on an occupied cell', async function() {
        play(0);
        play(0); // occupied: ignored, still O's turn
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn — Skies are clear.");
    });

    it('should not shadow the corners when a non-center cell is played', async function() {
        play(0);
        assert.strictEqual(badgeText(), 'Corners open');
        [0, 2, 6, 8].forEach(i => assert.strictEqual(cornerShadowed(i), false));
        play(2); // O can take a corner freely
        assert.strictEqual(cellText(2), 'O');
    });

    it('should shadow all four corners for the opponent after the center is claimed', async function() {
        play(4); // X takes the center
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(badgeText(), 'Corners shadowed');
        assert.strictEqual(statusText(), "Player O's turn — Corners are sealed by the eclipse.");
        [0, 2, 6, 8].forEach(i => assert.strictEqual(cornerShadowed(i), true));
        [1, 3, 5, 7].forEach(i => assert.strictEqual(cornerShadowed(i), false));
    });

    it('should block a corner move while the corners are shadowed', async function() {
        play(4);
        play(0); // shadowed corner: rejected, no mark, still O's turn
        assert.strictEqual(cellText(0), '');
        assert.strictEqual(markCount('O'), 0);
        assert.strictEqual(statusText(), "Player O's turn — Corners are sealed by the eclipse.");
        assert.strictEqual(hintText(), 'Corners are shadowed this turn. Choose an edge.');
    });

    it('should lift the shadow after the shadowed player moves, so corners can be played again', async function() {
        play(4); // X center, O shadowed
        play(1); // O plays an edge, shadow lifts
        assert.strictEqual(badgeText(), 'Corners open');
        [0, 2, 6, 8].forEach(i => assert.strictEqual(cornerShadowed(i), false));
        play(0); // X can take a corner again
        assert.strictEqual(cellText(0), 'X');
    });

    it('should trigger the eclipse when the center is claimed mid-game, not only on the first move', async function() {
        playMoves([0, 1, 4]); // X takes the center on move three
        assert.strictEqual(badgeText(), 'Corners shadowed');
        assert.strictEqual(statusText(), "Player O's turn — Corners are sealed by the eclipse.");
        play(8); // O's corner is blocked
        assert.strictEqual(cellText(8), '');
        assert.strictEqual(markCount('O'), 1);
    });

    it('should play the center as the first move when the Center button is clicked', async function() {
        document.getElementById('centerButton').click();
        assert.strictEqual(cellText(4), 'X');
        assert.strictEqual(badgeText(), 'Corners shadowed');
        assert.strictEqual(statusText(), "Player O's turn — Corners are sealed by the eclipse.");
    });

    it('should not end the game when a player has only two in a row', async function() {
        playMoves([0, 3, 1]); // X X . / O . . / . . .
        assert.strictEqual(cellText(0), 'X');
        assert.strictEqual(cellText(1), 'X');
        assert.strictEqual(statusText(), "Player O's turn — Skies are clear.");
    });

    it('should let X win with the top row once the shadow has lifted', async function() {
        // O takes the center (shadowing X for one turn), X plays the
        // edge 1 while shadowed, then completes the top row at corner 2
        // after the shadow lifts. Verified against a replica.
        playMoves([0, 4, 1, 3, 2]);
        assert.strictEqual(statusText(), 'Player X wins!');
        assert.strictEqual(badgeText(), 'Game over');
    });

    it('should let O win with the middle row', async function() {
        // Verified against a replica: O builds 3-4-5, taking the center
        // on the way; X's shadowed turn is spent on the edge 7.
        playMoves([0, 3, 1, 4, 7, 5]);
        assert.strictEqual(statusText(), 'Player O wins!');
        assert.strictEqual(badgeText(), 'Game over');
    });

    it('should end in a draw when the board fills with no line', async function() {
        // Full-board sequence verified against a replica: the final
        // board X O X / X O O / O X X contains no winning line, and no
        // earlier move completes one. O claims the center late, so X's
        // last move is the edge 7, which the shadow does not block.
        playMoves([0, 1, 2, 5, 3, 6, 8, 4, 7]);
        assert.strictEqual(statusText(), "It's a draw. No more light to claim.");
        assert.strictEqual(badgeText(), 'Draw');
        assert.strictEqual(markCount('X'), 5);
        assert.strictEqual(markCount('O'), 4);
    });

    it('should reset the board, the badge and the eclipse when Reset is clicked', async function() {
        play(4); // trigger the eclipse
        document.getElementById('resetButton').click();
        Array.from(cells()).forEach(c => assert.strictEqual(c.textContent, ''));
        assert.strictEqual(statusText(), 'Player X begins under clear skies.');
        assert.strictEqual(badgeText(), 'Corners open');
        play(4); // the eclipse can trigger again after a reset
        assert.strictEqual(badgeText(), 'Corners shadowed');
        assert.strictEqual(statusText(), "Player O's turn — Corners are sealed by the eclipse.");
    });
});

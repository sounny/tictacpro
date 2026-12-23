const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog search by category', function() {
    let dom;
    let window;
    let document;
    let input;

    beforeEach(function() {
        dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true });
        window = dom.window;
        document = window.document;
        input = document.getElementById('gameSearch');
    });

    function search(value) {
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    function shownNames() {
        return [...document.querySelectorAll('.game-card')]
            .filter(card => !card.hidden)
            .map(card => card.querySelector('h2').textContent);
    }

    const POWERS = ['Tic Tac Decay', 'Tic Tac Swap', 'Tic Tac Bomb', 'Tic Tac Eclipse', 'Tic Tac Freeze', 'Tic Tac Time', 'Tic Tac Ban', 'Tic Tac Pass', 'Tic Tac Steal', 'Tic Tac Loot'];
    const HIDDEN = ['Tic Tac Quantum', 'Tic Tac Fog', 'Tic Tac Blind', 'Tic Tac Stealth', 'Tic Tac Poison'];

    it('searching the short category key shows every game in that category', function() {
        search('powers');
        assert.deepStrictEqual(shownNames(), POWERS);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 10 of 54 games.');
    });

    it('searching the full category label shows that category', function() {
        search('Powers & traps');
        assert.deepStrictEqual(shownNames(), POWERS);
        search('Hidden & memory');
        assert.deepStrictEqual(shownNames(), HIDDEN);
    });

    it('category labels match without the ampersand and in any case', function() {
        search('  hidden   MEMORY ');
        assert.deepStrictEqual(shownNames(), HIDDEN);
        search('new rules');
        assert.strictEqual(shownNames().length, 15);
        assert.strictEqual(shownNames()[0], 'Tic Tac Classic');
    });

    it('the bigger and moving keys show their categories', function() {
        search('bigger');
        assert.strictEqual(shownNames().length, 12);
        assert.ok(shownNames().includes('Tic Tac Capture'));
        search('moving boards');
        assert.strictEqual(shownNames().length, 12);
        assert.strictEqual(shownNames()[0], 'Tic Tac Gravity');
    });

    it('a word that only appears inside a category label does not match the whole category', function() {
        // "board" is part of the "Bigger boards" / "Moving boards"
        // labels, but as an ordinary search word it keeps matching
        // names and descriptions only.
        search('board');
        assert.ok(!shownNames().includes('Tic Tac Four'), 'Four matches only via its category label, so it stays hidden');
        assert.ok(shownNames().length < 24, 'the two board categories are not pulled in wholesale');
    });

    it('a category search still has to agree with the category filter', function() {
        const select = document.getElementById('gameCategory');
        select.value = 'powers';
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        search('powers');
        assert.deepStrictEqual(shownNames(), POWERS);
        select.value = 'rules';
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        assert.deepStrictEqual(shownNames(), []);
        assert.strictEqual(document.getElementById('noResults').hidden, false);
    });

    it('Play first match and Random respect a category search', function() {
        const picked = [];
        document.querySelectorAll('.play-button').forEach(link => {
            link.addEventListener('click', event => {
                event.preventDefault();
                picked.push(link.getAttribute('href'));
            });
        });
        search('hidden');
        assert.strictEqual(document.getElementById('playFirst').textContent, 'Play first match: Tic Tac Quantum');
        assert.strictEqual(document.getElementById('randomGame').textContent, 'Play a random game (5)');
        window.Math.random = () => 0;
        document.getElementById('randomGame').click();
        assert.deepStrictEqual(picked, ['tic-tac-quantum.html']);
    });

    it('clearing a category search restores the full catalog', function() {
        search('powers');
        assert.strictEqual(shownNames().length, 10);
        assert.strictEqual(document.getElementById('clearFilters').hidden, false);
        document.getElementById('clearFilters').click();
        assert.strictEqual(input.value, '');
        assert.strictEqual(shownNames().length, 54);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 54 games.');
    });
});

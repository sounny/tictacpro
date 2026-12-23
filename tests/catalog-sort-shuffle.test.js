const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog sort by shuffle', function() {
    let window;
    let document;

    function loadAt(url) {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: url || 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function cards() {
        return [...document.querySelectorAll('.game-card')];
    }

    function names() {
        return cards().map(c => c.querySelector('h2').textContent);
    }

    function sortBy(value) {
        const select = document.getElementById('gameSort');
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    it('the sort menu offers Shuffle', function() {
        assert.ok(html.includes('<option value="shuffle">Shuffle</option>'), 'sort menu must offer the shuffle sort');
    });

    it('the featured order is the default and is untouched', function() {
        loadAt();
        assert.strictEqual(document.getElementById('gameSort').value, 'featured');
        assert.strictEqual(names()[0], 'Tic Tac Classic');
    });

    it('shuffles every card exactly once (stubbed random 0 rotates the featured order)', function() {
        loadAt();
        const featured = names();
        window.Math.random = function() { return 0; };
        sortBy('shuffle');
        const shuffled = names();
        // Fisher-Yates with j always 0 is a left rotation by one.
        assert.deepStrictEqual(shuffled, featured.slice(1).concat(featured[0]));
        assert.deepStrictEqual([...shuffled].sort(), [...featured].sort(), 'shuffle must be a permutation of the catalog');
    });

    it('Play first match follows the shuffled order', function() {
        loadAt();
        const featured = names();
        window.Math.random = function() { return 0; };
        sortBy('shuffle');
        assert.strictEqual(document.getElementById('playFirst').textContent, 'Play first match: ' + featured[1]);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 54 games.');
    });

    it('picking Shuffle again reshuffles from the featured order', function() {
        loadAt();
        const featured = names();
        window.Math.random = function() { return 0; };
        sortBy('shuffle');
        assert.notDeepStrictEqual(names(), featured);
        // j always i leaves every card where it started.
        window.Math.random = function() { return 0.999999; };
        sortBy('shuffle');
        assert.deepStrictEqual(names(), featured);
    });

    it('combines with a category filter without losing or adding games', function() {
        loadAt();
        window.Math.random = function() { return 0; };
        sortBy('shuffle');
        const category = document.getElementById('gameCategory');
        category.value = 'moving';
        category.dispatchEvent(new window.Event('change', { bubbles: true }));
        const shown = cards().filter(c => !c.hidden);
        assert.strictEqual(shown.length, 12);
        assert.ok(shown.every(c => c.getAttribute('data-category') === 'moving'));
    });

    it('writes sort=shuffle into the URL and restores it from a shared link', function() {
        loadAt();
        sortBy('shuffle');
        assert.strictEqual(window.location.search, '?sort=shuffle');
        loadAt('https://sounny.github.io/tictacpro/?sort=shuffle');
        assert.strictEqual(document.getElementById('gameSort').value, 'shuffle');
        assert.strictEqual(cards().length, 54);
    });

    it('counts as an active filter and Clear filters restores featured order', function() {
        loadAt();
        const featured = names();
        sortBy('shuffle');
        const clear = document.getElementById('clearFilters');
        assert.strictEqual(clear.hidden, false);
        assert.strictEqual(clear.textContent, 'Clear filters (1)');
        clear.click();
        assert.deepStrictEqual(names(), featured);
        assert.strictEqual(window.location.search, '');
    });
});

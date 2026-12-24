const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog sort by category', function() {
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

    function categories() {
        return cards().map(c => c.getAttribute('data-category'));
    }

    function sortBy(value) {
        const select = document.getElementById('gameSort');
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    it('the sort menu offers By category', function() {
        assert.ok(html.includes('<option value="category">By category</option>'), 'sort menu must offer the category sort');
    });

    it('the featured order is the default and is not grouped', function() {
        loadAt();
        assert.strictEqual(document.getElementById('gameSort').value, 'featured');
        // Featured order interleaves categories (the second card is
        // a rules game, but a powers game comes before any bigger one).
        assert.notDeepStrictEqual(categories(), [...categories()].sort());
    });

    it('groups every card by category in the category-menu order', function() {
        loadAt();
        sortBy('category');
        const order = ['rules', 'bigger', 'moving', 'hidden', 'powers'];
        const seen = categories();
        const grouped = order.flatMap(cat => seen.filter(c => c === cat));
        assert.deepStrictEqual(seen, grouped, 'cards must appear as one block per category, in menu order');
        assert.strictEqual(seen.filter(c => c === 'rules').length, 16);
        assert.strictEqual(seen.filter(c => c === 'bigger').length, 12);
        assert.strictEqual(seen.filter(c => c === 'moving').length, 12);
        assert.strictEqual(seen.filter(c => c === 'hidden').length, 5);
        assert.strictEqual(seen.filter(c => c === 'powers').length, 10);
    });

    it('keeps the featured order inside each category group', function() {
        loadAt();
        const featuredByCategory = {};
        cards().forEach(c => {
            const cat = c.getAttribute('data-category');
            (featuredByCategory[cat] = featuredByCategory[cat] || []).push(c.querySelector('h2').textContent);
        });
        sortBy('category');
        for (const cat of Object.keys(featuredByCategory)) {
            const inGroup = cards().filter(c => c.getAttribute('data-category') === cat)
                .map(c => c.querySelector('h2').textContent);
            assert.deepStrictEqual(inGroup, featuredByCategory[cat], cat + ' group must keep featured order');
        }
        assert.strictEqual(names()[0], 'Tic Tac Classic');
    });

    it('Play first match and the status line follow the grouped order', function() {
        loadAt();
        sortBy('category');
        assert.strictEqual(document.getElementById('playFirst').textContent, 'Play first match: Tic Tac Classic');
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
        // The first bigger-board game is the first card after the rules block.
        assert.strictEqual(names()[16], 'Tic Tac Four');
    });

    it('combines with a category filter without reordering the group', function() {
        loadAt();
        sortBy('category');
        const category = document.getElementById('gameCategory');
        category.value = 'moving';
        category.dispatchEvent(new window.Event('change', { bubbles: true }));
        const shown = cards().filter(c => !c.hidden);
        assert.strictEqual(shown.length, 12);
        assert.strictEqual(shown[0].querySelector('h2').textContent, 'Tic Tac Gravity');
    });

    it('writes sort=category into the URL and restores it from a shared link', function() {
        loadAt();
        sortBy('category');
        assert.strictEqual(window.location.search, '?sort=category');
        loadAt('https://sounny.github.io/tictacpro/?sort=category');
        assert.strictEqual(document.getElementById('gameSort').value, 'category');
        assert.strictEqual(categories()[0], 'rules');
        assert.strictEqual(categories()[16], 'bigger');
    });

    it('counts as an active filter and Clear filters restores featured order', function() {
        loadAt();
        const featured = names();
        sortBy('category');
        const clear = document.getElementById('clearFilters');
        assert.strictEqual(clear.hidden, false);
        assert.strictEqual(clear.textContent, 'Clear filters (1)');
        clear.click();
        assert.deepStrictEqual(names(), featured);
        assert.strictEqual(window.location.search, '');
    });

    it('switching back to a name sort still works after grouping', function() {
        loadAt();
        sortBy('category');
        sortBy('name-asc');
        const asc = names();
        assert.deepStrictEqual(asc, [...asc].sort((a, b) => a.localeCompare(b)));
    });
});

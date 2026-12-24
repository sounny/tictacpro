const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

describe('Index catalog category badges', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function cards() {
        return [...document.querySelectorAll('.game-card')];
    }

    function badge(card) {
        return card.querySelector('.card-category');
    }

    it('the static markup carries no badge, so none shows without JavaScript', function() {
        assert.ok(!html.includes('<span class="card-category"'), 'badges must be built by the catalog script, not written into the markup');
    });

    it('every one of the 55 cards gains exactly one badge once the script runs', function() {
        load();
        assert.strictEqual(cards().length, 55);
        cards().forEach(card => {
            assert.strictEqual(card.querySelectorAll('.card-category').length, 1, card.querySelector('h2').textContent);
        });
    });

    it('each badge names the plain category label for that card, with no count', function() {
        load();
        const expected = { rules: 'New rules', bigger: 'Bigger boards', moving: 'Moving boards', hidden: 'Hidden & memory', powers: 'Powers & traps' };
        cards().forEach(card => {
            assert.strictEqual(badge(card).textContent, expected[card.getAttribute('data-category')], card.querySelector('h2').textContent);
        });
        const counts = {};
        cards().forEach(card => { counts[badge(card).textContent] = (counts[badge(card).textContent] || 0) + 1; });
        assert.deepStrictEqual(counts, { 'New rules': 16, 'Bigger boards': 12, 'Moving boards': 12, 'Hidden & memory': 5, 'Powers & traps': 10 });
    });

    it('the badge sits directly after the card heading', function() {
        load();
        cards().forEach(card => {
            assert.strictEqual(card.querySelector('h2').nextElementSibling, badge(card), card.querySelector('h2').textContent);
        });
    });

    it('badges stay on their cards when the catalog is sorted By category', function() {
        load();
        const select = document.getElementById('gameSort');
        select.value = 'category';
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        const ordered = cards();
        assert.strictEqual(ordered[0].querySelector('h2').textContent, 'Tic Tac Classic');
        assert.strictEqual(badge(ordered[0]).textContent, 'New rules');
        assert.strictEqual(badge(ordered[ordered.length - 1]).textContent, 'Powers & traps');
        ordered.forEach(card => {
            assert.strictEqual(card.querySelectorAll('.card-category').length, 1);
        });
    });

    it('style.css styles the badge as a pill', function() {
        assert.ok(/\.card-category\s*\{[^}]*border-radius:\s*999px/.test(css), 'style.css must give .card-category a pill shape');
        assert.ok(/\.card-category\s*\{[^}]*text-transform:\s*uppercase/.test(css), 'style.css must uppercase .card-category');
    });
});

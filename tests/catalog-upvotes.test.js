const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

// Upvotes are the catalog's one deliberate storage exception
// (2026-12-24): one vote per game per browser, persisted in
// localStorage under a single key so a visitor's picks survive a
// reload, while every game page's state stays in-memory. The count
// on a card is the visitor's own vote (1) or none (0) — the site
// has no backend, so there is no global tally to show.
describe('Index catalog upvotes', function() {
    let window;
    let document;

    function load(url, seed) {
        const options = { runScripts: 'dangerously', pretendToBeVisual: true, url: url || 'https://sounny.github.io/tictacpro/' };
        if (seed !== undefined) {
            options.beforeParse = function(w) {
                w.localStorage.setItem('ttp-upvotes-v1', seed);
            };
        }
        const dom = new JSDOM(html, options);
        window = dom.window;
        document = window.document;
        return dom;
    }

    function cards() {
        return [...document.querySelectorAll('.game-card')];
    }

    function cardNames() {
        return cards().map(card => card.querySelector('h2').textContent);
    }

    function upvoteButton(href) {
        const card = cards().find(c => c.querySelector('.play-button').getAttribute('href') === href);
        return card.querySelector('.upvote-toggle');
    }

    function sortBy(value) {
        const select = document.getElementById('gameSort');
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    it('every one of the 56 cards gains an upvote toggle button at zero', function() {
        load();
        const buttons = document.querySelectorAll('.upvote-toggle');
        assert.strictEqual(buttons.length, 56);
        buttons.forEach(function(button) {
            assert.strictEqual(button.type, 'button');
            assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
            assert.strictEqual(button.textContent, '▲ Upvote (0)');
        });
        assert.strictEqual(upvoteButton('tic-tac-classic.html').getAttribute('aria-label'), 'Upvote Tic Tac Classic');
    });

    it('the upvote toggle has its base and pressed rules in style.css', function() {
        assert.ok(/\.upvote-toggle\s*\{/.test(css), 'style.css must style the upvote toggle');
        assert.ok(/\.upvote-toggle\[aria-pressed="true"\]/.test(css), 'style.css must style a counted upvote');
    });

    it('the sort menu offers Most upvoted', function() {
        assert.ok(html.includes('<option value="upvotes">Most upvoted</option>'), 'sort menu must offer the upvotes sort');
    });

    it('upvoting a game marks it and counts one, and un-voting reverses both', function() {
        load();
        const button = upvoteButton('tic-tac-gravity.html');
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(button.textContent, '▲ Upvote (1)');
        assert.strictEqual(button.getAttribute('aria-label'), 'Remove upvote from Tic Tac Gravity');

        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        assert.strictEqual(button.textContent, '▲ Upvote (0)');
        assert.strictEqual(button.getAttribute('aria-label'), 'Upvote Tic Tac Gravity');
    });

    it('votes are written to localStorage as a map of href to 1, and removed on un-vote', function() {
        load();
        upvoteButton('tic-tac-gravity.html').click();
        upvoteButton('tic-tac-quantum.html').click();
        assert.deepStrictEqual(JSON.parse(window.localStorage.getItem('ttp-upvotes-v1')), {
            'tic-tac-gravity.html': 1,
            'tic-tac-quantum.html': 1
        });
        upvoteButton('tic-tac-gravity.html').click();
        assert.deepStrictEqual(JSON.parse(window.localStorage.getItem('ttp-upvotes-v1')), {
            'tic-tac-quantum.html': 1
        });
    });

    it('votes survive a reload: a fresh page seeded with the stored map shows them pressed', function() {
        load();
        upvoteButton('tic-tac-gravity.html').click();
        const saved = window.localStorage.getItem('ttp-upvotes-v1');

        load(undefined, saved);
        const button = upvoteButton('tic-tac-gravity.html');
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(button.textContent, '▲ Upvote (1)');
        assert.strictEqual(upvoteButton('tic-tac-quantum.html').getAttribute('aria-pressed'), 'false');
    });

    it('a corrupt stored value falls back to no votes, and voting still works', function() {
        load(undefined, 'not json {');
        const button = upvoteButton('tic-tac-gravity.html');
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        assert.strictEqual(button.textContent, '▲ Upvote (0)');
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.deepStrictEqual(JSON.parse(window.localStorage.getItem('ttp-upvotes-v1')), { 'tic-tac-gravity.html': 1 });
    });

    it('storage that throws on access (opaque origin) falls back to in-memory voting', function() {
        // An about:blank page has an opaque origin, so every
        // localStorage access throws; the page must still load and
        // the vote must still count for the visit.
        load('about:blank');
        const button = upvoteButton('tic-tac-gravity.html');
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(button.textContent, '▲ Upvote (1)');
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
    });

    it('Most upvoted floats the upvoted games to the top in featured order', function() {
        load();
        upvoteButton('tic-tac-quantum.html').click();
        upvoteButton('tic-tac-gravity.html').click();
        sortBy('upvotes');
        const names = cardNames();
        // Gravity sits ahead of Quantum in the featured order, so
        // it leads the upvoted group; the first game never upvoted
        // (Classic, the featured leader) heads the rest.
        assert.deepStrictEqual(names.slice(0, 3), ['Tic Tac Gravity', 'Tic Tac Quantum', 'Tic Tac Classic']);
        assert.strictEqual(names.length, 56);
    });

    it('upvoting while Most upvoted is the active sort re-sorts at once', function() {
        load();
        sortBy('upvotes');
        assert.strictEqual(cardNames()[0], 'Tic Tac Classic');
        upvoteButton('tic-tac-quantum.html').click();
        assert.strictEqual(cardNames()[0], 'Tic Tac Quantum');
        upvoteButton('tic-tac-quantum.html').click();
        assert.strictEqual(cardNames()[0], 'Tic Tac Classic');
    });

    it('the upvotes sort is restored from the URL alongside the saved votes', function() {
        load();
        upvoteButton('tic-tac-quantum.html').click();
        const saved = window.localStorage.getItem('ttp-upvotes-v1');

        load('https://sounny.github.io/tictacpro/?sort=upvotes', saved);
        assert.strictEqual(document.getElementById('gameSort').value, 'upvotes');
        assert.strictEqual(cardNames()[0], 'Tic Tac Quantum');
    });
});

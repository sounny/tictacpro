const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

describe('Index catalog favorites', function() {
    let window;
    let document;

    function load(url, seed) {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: url || 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function loadSeeded(hrefs) {
        // "Seeded" = saved through the real favorite buttons, so the
        // state under test is exactly what a visitor would create.
        load();
        hrefs.forEach(function(href) {
            favoriteButton(href).click();
        });
    }

    function cards() {
        return [...document.querySelectorAll('.game-card')];
    }

    function shownNames() {
        return cards().filter(card => !card.hidden).map(card => card.querySelector('h2').textContent);
    }

    function favoriteButton(href) {
        const card = cards().find(c => c.querySelector('.play-button').getAttribute('href') === href);
        return card.querySelector('.favorite-toggle');
    }

    function search(value) {
        const input = document.getElementById('gameSearch');
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    it('every one of the 55 cards gains a favorite toggle button', function() {
        load();
        const buttons = document.querySelectorAll('.favorite-toggle');
        assert.strictEqual(buttons.length, 55);
        buttons.forEach(function(button) {
            assert.strictEqual(button.type, 'button');
            assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
            assert.strictEqual(button.textContent, '☆ Favorite');
        });
        assert.ok(favoriteButton('tic-tac-classic.html').getAttribute('aria-label').includes('Tic Tac Classic'));
    });

    it('the favorites-only toggle starts unpressed in the markup and in style.css', function() {
        assert.ok(html.includes('id="favoritesOnly" class="favorites-only" aria-pressed="false"'), 'toggle must start unpressed in the HTML');
        assert.ok(/\.favorites-only\[aria-pressed="true"\]/.test(css), 'style.css must style the pressed favorites-only toggle');
        assert.ok(/\.favorite-toggle\[aria-pressed="true"\]/.test(css), 'style.css must style a saved favorite');
        load();
        assert.strictEqual(document.getElementById('favoritesOnly').getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownNames().length, 55);
    });

    it('saving a game marks it, and unsaving reverses it', function() {
        load();
        const button = favoriteButton('tic-tac-gravity.html');
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(button.textContent, '★ Favorited');
        assert.ok(button.getAttribute('aria-label').includes('Remove Tic Tac Gravity'));

        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        assert.strictEqual(button.textContent, '☆ Favorite');
        assert.ok(button.getAttribute('aria-label').includes('Save Tic Tac Gravity'));
    });

    it('favorites use no storage themselves: the page localStorage belongs to the upvotes only', function() {
        // Favorites stay in-memory, as they always have. Since
        // 2026-12-24 the catalog's upvotes are the page's one
        // storage exception (see catalog-upvotes.test.js), so the
        // old blanket ban becomes a scoping rule: every
        // localStorage line in index.html must be an upvote line,
        // which leaves none for the favorites.
        const storageLines = html.split('\n').filter(line => /\blocalStorage\b/.test(line));
        assert.ok(storageLines.length > 0, 'the upvote localStorage lines should be present');
        storageLines.forEach(function(line) {
            assert.ok(/upvote/i.test(line), 'localStorage is for upvotes only, found: ' + line.trim());
        });
        assert.ok(!/\bsessionStorage\b/.test(html), 'index.html must not use sessionStorage');
        assert.ok(!/document\.cookie\b/.test(html), 'index.html must not use cookies');
    });

    it('favorites-only shows just the saved games and updates the status line', function() {
        loadSeeded(['tic-tac-gravity.html', 'tic-tac-quantum.html']);
        document.getElementById('favoritesOnly').click();
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity', 'Tic Tac Quantum']);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 2 of 55 games, favorites only.');
        assert.strictEqual(document.getElementById('clearFilters').hidden, false, 'clear filters appears while favorites-only is on');

        document.getElementById('favoritesOnly').click();
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
    });

    it('favorites-only with nothing saved is disabled, so the empty view cannot be opened', function() {
        // Superseded behaviour: the button used to open an empty
        // favorites view with the no-results notice. It now disables
        // at zero saved games (see catalog-favorites-disable.test.js);
        // the empty view is still reachable by un-saving the last
        // game from inside the active view, covered there.
        load();
        const button = document.getElementById('favoritesOnly');
        assert.strictEqual(button.disabled, true);
        button.click();
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('noResults').hidden, true);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
    });

    it('un-saving a card while favorites-only is on removes it from view at once', function() {
        loadSeeded(['tic-tac-gravity.html', 'tic-tac-quantum.html']);
        document.getElementById('favoritesOnly').click();
        favoriteButton('tic-tac-gravity.html').click();
        assert.deepStrictEqual(shownNames(), ['Tic Tac Quantum']);
    });

    it('favorites-only combines with search: both have to match', function() {
        loadSeeded(['tic-tac-gravity.html', 'tic-tac-quantum.html']);
        document.getElementById('favoritesOnly').click();
        search('quantum');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Quantum']);
        search('gravity');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity']);
        search('classic');
        assert.strictEqual(shownNames().length, 0, 'Classic matches the search but is not a favorite');
    });

    it('clear filters turns favorites-only off without deleting the saved favorites', function() {
        loadSeeded(['tic-tac-gravity.html']);
        document.getElementById('favoritesOnly').click();
        assert.strictEqual(shownNames().length, 1);
        document.getElementById('clearFilters').click();
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('favoritesOnly').getAttribute('aria-pressed'), 'false');
        assert.strictEqual(window.location.search, '');
        document.getElementById('favoritesOnly').click();
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity'], 'the saved favorite is still there to filter by');
    });
});

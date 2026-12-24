const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog favorites count', function() {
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

    function favoriteButton(href) {
        const card = cards().find(c => c.querySelector('.play-button').getAttribute('href') === href);
        return card.querySelector('.favorite-toggle');
    }

    function favoritesOnlyText() {
        return document.getElementById('favoritesOnly').textContent;
    }

    it('the static markup stays plain, with no stale count without JavaScript', function() {
        assert.ok(html.includes('id="favoritesOnly" class="favorites-only" aria-pressed="false" aria-keyshortcuts="f o">Favorites only</button>'), 'markup must start as plain "Favorites only"');
    });

    it('starts at zero once the catalog script runs', function() {
        load();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (0)');
        assert.strictEqual(document.getElementById('favoritesOnly').getAttribute('aria-pressed'), 'false');
    });

    it('counts up as games are saved and down as they are unsaved', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (1)');
        favoriteButton('tic-tac-quantum.html').click();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (2)');
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (1)');
        favoriteButton('tic-tac-quantum.html').click();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (0)');
    });

    it('saving the same game twice does not double-count it', function() {
        load();
        const button = favoriteButton('tic-tac-classic.html');
        button.click();
        button.click();
        button.click();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (1)');
    });

    it('clear filters keeps the count, because it keeps the saved favorites', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        favoriteButton('tic-tac-quantum.html').click();
        document.getElementById('favoritesOnly').click();
        document.getElementById('clearFilters').click();
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (2)');
        assert.strictEqual(document.getElementById('favoritesOnly').getAttribute('aria-pressed'), 'false');
    });

    it('the counted button still toggles the favorites-only filter', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        const toggle = document.getElementById('favoritesOnly');
        toggle.click();
        assert.strictEqual(toggle.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(favoritesOnlyText(), 'Favorites only (1)');
        const shown = cards().filter(card => !card.hidden).map(card => card.querySelector('h2').textContent);
        assert.deepStrictEqual(shown, ['Tic Tac Gravity']);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 1 of 55 games, favorites only.');
    });
});

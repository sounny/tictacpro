const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

describe('Index catalog favorites-only disabled at zero', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function favoriteButton(href) {
        const card = [...document.querySelectorAll('.game-card')].find(c => c.querySelector('.play-button').getAttribute('href') === href);
        return card.querySelector('.favorite-toggle');
    }

    function favoritesOnly() {
        return document.getElementById('favoritesOnly');
    }

    function shownCount() {
        return [...document.querySelectorAll('.game-card')].filter(c => !c.hidden).length;
    }

    it('the static markup carries no disabled attribute, so no stale state without JavaScript', function() {
        assert.ok(html.includes('id="favoritesOnly" class="favorites-only" aria-pressed="false" aria-keyshortcuts="f o">Favorites only</button>'), 'markup must start plain and enabled');
    });

    it('starts disabled at zero saved games once the catalog script runs', function() {
        load();
        assert.strictEqual(favoritesOnly().textContent, 'Favorites only (0)');
        assert.strictEqual(favoritesOnly().disabled, true);
        assert.strictEqual(favoritesOnly().getAttribute('aria-pressed'), 'false');
    });

    it('saving a game enables it, and unsaving the last one disables it again', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(favoritesOnly().disabled, false);
        favoriteButton('tic-tac-quantum.html').click();
        assert.strictEqual(favoritesOnly().disabled, false);
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(favoritesOnly().disabled, false, 'one saved game is still enough');
        favoriteButton('tic-tac-quantum.html').click();
        assert.strictEqual(favoritesOnly().disabled, true);
    });

    it('an enabled button still toggles the favorites-only view on and off', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        favoritesOnly().click();
        assert.strictEqual(favoritesOnly().getAttribute('aria-pressed'), 'true');
        assert.strictEqual(shownCount(), 1);
        favoritesOnly().click();
        assert.strictEqual(favoritesOnly().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(favoritesOnly().disabled, false, 'a saved game keeps it enabled after toggling off');
    });

    it('stays enabled while the view is active even if the last saved game is unsaved inside it', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        favoritesOnly().click();
        assert.strictEqual(shownCount(), 1);
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(favoritesOnly().textContent, 'Favorites only (0)');
        assert.strictEqual(shownCount(), 0);
        assert.strictEqual(favoritesOnly().disabled, false, 'the active view must stay turn-off-able');
        assert.strictEqual(favoritesOnly().getAttribute('aria-pressed'), 'true');
    });

    it('turning the empty active view off disables it again', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        favoritesOnly().click();
        favoriteButton('tic-tac-gravity.html').click();
        favoritesOnly().click();
        assert.strictEqual(favoritesOnly().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(favoritesOnly().disabled, true);
        assert.strictEqual(shownCount(), 56);
    });

    it('Clear filters turns the active view off and re-disables the button at zero, without unsaving later saves', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        favoritesOnly().click();
        favoriteButton('tic-tac-gravity.html').click();
        document.getElementById('clearFilters').click();
        assert.strictEqual(favoritesOnly().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(favoritesOnly().disabled, true);
        assert.strictEqual(shownCount(), 56);
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(favoritesOnly().disabled, false);
    });

    it('style.css gives the disabled button the same dimmed treatment as Random and Play first', function() {
        assert.ok(/\.favorites-only:disabled\s*\{\s*opacity:\s*0\.5;\s*cursor:\s*not-allowed;?\s*\}/.test(css), 'style.css must dim .favorites-only:disabled');
        assert.ok(/\.favorites-only:hover:not\(:disabled\)/.test(css), 'hover must not apply while disabled');
    });
});

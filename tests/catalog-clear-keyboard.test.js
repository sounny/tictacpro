const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog C keyboard shortcut for clear filters', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function clearButton() { return document.getElementById('clearFilters'); }
    function status() { return document.getElementById('searchStatus').textContent; }
    function shownCount() { return document.querySelectorAll('.game-card:not([hidden])').length; }
    function search(text) {
        const input = document.getElementById('gameSearch');
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }
    function save(href) {
        const card = document.querySelector('.game-card .play-button[href="' + href + '"]').closest('.game-card');
        card.querySelector('.favorite-toggle').click();
    }
    function press(key, opts) {
        const event = new window.KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, opts || {}));
        document.body.dispatchEvent(event);
        return event;
    }

    it('the static hint advertises the C shortcut alongside /, Enter, L, F and R', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing c clears an active search and shows the full catalog again', function() {
        load();
        search('gravity');
        assert.strictEqual(shownCount(), 1);
        assert.strictEqual(clearButton().hidden, false);
        press('c');
        assert.strictEqual(document.getElementById('gameSearch').value, '');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(status(), 'Showing all 56 games.');
        assert.strictEqual(clearButton().hidden, true);
    });

    it('capital C (Shift held) clears filters too', function() {
        load();
        search('gravity');
        press('C', { shiftKey: true });
        assert.strictEqual(shownCount(), 56);
    });

    it('c clears category and sort together with the search', function() {
        load();
        search('gravity');
        const category = document.getElementById('gameCategory');
        category.value = 'bigger';
        category.dispatchEvent(new window.Event('change', { bubbles: true }));
        const sort = document.getElementById('gameSort');
        sort.value = 'name-desc';
        sort.dispatchEvent(new window.Event('change', { bubbles: true }));
        press('c');
        assert.strictEqual(category.value, 'all');
        assert.strictEqual(sort.value, 'featured');
        assert.strictEqual(shownCount(), 56);
    });

    it('c turns the favorites-only view off but keeps the saved games', function() {
        load();
        save('tic-tac-classic.html');
        document.getElementById('favoritesOnly').click();
        assert.strictEqual(shownCount(), 1);
        press('c');
        assert.strictEqual(document.getElementById('favoritesOnly').getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(document.getElementById('favoritesOnly').textContent, 'Favorites only (1)');
    });

    it('c with no active filter does nothing (the button is hidden)', function() {
        load();
        assert.strictEqual(clearButton().hidden, true);
        press('c');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(status(), 'Showing all 56 games.');
    });

    it('c typed into the search box or a select does not clear filters', function() {
        load();
        search('gravity');
        const input = document.getElementById('gameSearch');
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'c', bubbles: true, cancelable: true }));
        assert.strictEqual(shownCount(), 1);
        const select = document.getElementById('gameSort');
        select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'c', bubbles: true, cancelable: true }));
        assert.strictEqual(shownCount(), 1);
    });

    it('c with a browser modifier (Ctrl, Meta or Alt) does not clear filters', function() {
        load();
        search('gravity');
        press('c', { ctrlKey: true });
        press('c', { metaKey: true });
        press('c', { altKey: true });
        assert.strictEqual(shownCount(), 1);
        assert.strictEqual(clearButton().hidden, false);
    });
});

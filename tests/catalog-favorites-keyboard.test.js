const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog F keyboard shortcut for favorites only', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function toggle() { return document.getElementById('favoritesOnly'); }
    function status() { return document.getElementById('searchStatus').textContent; }
    function shownCount() { return document.querySelectorAll('.game-card:not([hidden])').length; }
    function save(href) {
        const card = document.querySelector('.game-card .play-button[href="' + href + '"]').closest('.game-card');
        card.querySelector('.favorite-toggle').click();
    }
    function press(key, opts) {
        const event = new window.KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, opts || {}));
        document.body.dispatchEvent(event);
        return event;
    }

    it('the static hint advertises the F shortcut alongside /, Enter and L', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing f with a saved game shows favorites only, pressing f again shows everything', function() {
        load();
        save('tic-tac-classic.html');
        save('tic-tac-gravity.html');
        press('f');
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'true');
        assert.strictEqual(shownCount(), 2);
        assert.strictEqual(status(), 'Showing 2 of 56 games, favorites only.');
        press('f');
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(status(), 'Showing all 56 games.');
    });

    it('capital F (Shift held) toggles too', function() {
        load();
        save('tic-tac-classic.html');
        press('F', { shiftKey: true });
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'true');
        assert.strictEqual(shownCount(), 1);
    });

    it('f with nothing saved does nothing (the button is disabled at zero)', function() {
        load();
        assert.strictEqual(toggle().disabled, true);
        press('f');
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(status(), 'Showing all 56 games.');
    });

    it('f typed into the search box or a select does not toggle', function() {
        load();
        save('tic-tac-classic.html');
        const input = document.getElementById('gameSearch');
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true }));
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        const select = document.getElementById('gameSort');
        select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true }));
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
    });

    it('f with a browser modifier (Ctrl, Meta or Alt) does not toggle', function() {
        load();
        save('tic-tac-classic.html');
        press('f', { ctrlKey: true });
        press('f', { metaKey: true });
        press('f', { altKey: true });
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
    });

    it('Clear filters turns a keyboard-set favorites view off but keeps the saved games', function() {
        load();
        save('tic-tac-classic.html');
        press('f');
        assert.strictEqual(shownCount(), 1);
        document.getElementById('clearFilters').click();
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
        assert.strictEqual(toggle().textContent, 'Favorites only (1)');
        press('f');
        assert.strictEqual(shownCount(), 1, 'the saved game is still there to show again');
    });

    it('un-saving the last game inside the keyboard-set view can still be left with f', function() {
        load();
        save('tic-tac-classic.html');
        press('f');
        save('tic-tac-classic.html');
        assert.strictEqual(shownCount(), 0);
        assert.strictEqual(toggle().disabled, false, 'stays enabled while the view is active');
        press('f');
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(shownCount(), 56);
    });
});

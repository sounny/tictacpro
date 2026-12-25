const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog K keyboard shortcut for the last shown game favorite button', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function press(key, opts) {
        const event = new window.KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, opts || {}));
        document.body.dispatchEvent(event);
        return event;
    }

    function search(value) {
        const input = document.getElementById('gameSearch');
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        document.body.focus();
    }

    function lastFavorite() {
        const buttons = document.querySelectorAll('.game-card:not([hidden]) .favorite-toggle');
        return buttons[buttons.length - 1];
    }

    it('the static hint advertises the K shortcut alongside /, Enter, L, F, R, C, P, S, G, T, B, V, O, U, I, E and J', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing k moves focus to the last shown game favorite button without saving it', function() {
        load();
        const button = lastFavorite();
        press('k');
        assert.strictEqual(document.activeElement, button);
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        assert.strictEqual(document.getElementById('favoritesOnly').textContent, 'Favorites only (0)');
        assert.ok(button.getAttribute('aria-label').includes('Tic Tac Domino'));
    });

    it('capital K (Shift held) moves focus to the favorite button too', function() {
        load();
        const button = lastFavorite();
        press('K', { shiftKey: true });
        assert.strictEqual(document.activeElement, button);
    });

    it('k respects the active search filter and focuses that game favorite button', function() {
        load();
        search('gravity');
        const shown = document.querySelectorAll('.game-card:not([hidden])');
        assert.strictEqual(shown.length, 1);
        const button = shown[0].querySelector('.favorite-toggle');
        press('k');
        assert.strictEqual(document.activeElement, button);
        assert.ok(button.getAttribute('aria-label').includes('Tic Tac Gravity'));
    });

    it('k does nothing when no game matches', function() {
        load();
        search('zzzz-no-match');
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 0);
        press('k');
        assert.notStrictEqual(document.activeElement, lastFavorite());
    });

    it('k typed into the search box does not move focus', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('k pressed while a select already has focus is left to that select', function() {
        load();
        const select = document.getElementById('gameSort');
        select.focus();
        const event = new window.KeyboardEvent('keydown', { key: 'k', bubbles: true, cancelable: true });
        select.dispatchEvent(event);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(event.defaultPrevented, false);
    });

    it('k with a browser modifier (Ctrl, Meta or Alt) does not move focus', function() {
        load();
        const button = lastFavorite();
        press('k', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, button);
        press('k', { metaKey: true });
        assert.notStrictEqual(document.activeElement, button);
        press('k', { altKey: true });
        assert.notStrictEqual(document.activeElement, button);
    });

    it('clicking the focused favorite button saves that game', function() {
        load();
        const button = lastFavorite();
        press('k');
        assert.strictEqual(document.activeElement, button);
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(document.getElementById('favoritesOnly').textContent, 'Favorites only (1)');
        assert.strictEqual(document.getElementById('favoritesOnly').disabled, false);
    });
});

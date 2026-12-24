const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog E keyboard shortcut for the clear filters button', function() {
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

    function activateFilter() {
        const input = document.getElementById('gameSearch');
        input.value = 'gravity';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        document.body.focus();
    }

    it('the static hint advertises the E shortcut alongside /, Enter, L, F, R, C, P, S, G, T, B, V, O, U and I', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing e moves focus to the clear filters button without clearing the filter', function() {
        load();
        activateFilter();
        const button = document.getElementById('clearFilters');
        assert.strictEqual(button.hidden, false);
        press('e');
        assert.strictEqual(document.activeElement, button);
        assert.strictEqual(document.getElementById('gameSearch').value, 'gravity');
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 1);
    });

    it('capital E (Shift held) moves focus to the clear filters button too', function() {
        load();
        activateFilter();
        const button = document.getElementById('clearFilters');
        press('E', { shiftKey: true });
        assert.strictEqual(document.activeElement, button);
    });

    it('e does nothing while no filter is active and the button is hidden', function() {
        load();
        const button = document.getElementById('clearFilters');
        assert.strictEqual(button.hidden, true);
        press('e');
        assert.notStrictEqual(document.activeElement, button);
    });

    it('e still jumps to the clear filters button while a category filter is active', function() {
        load();
        const select = document.getElementById('gameCategory');
        select.value = 'powers';
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        document.body.focus();
        const button = document.getElementById('clearFilters');
        assert.strictEqual(button.hidden, false);
        press('e');
        assert.strictEqual(document.activeElement, button);
    });

    it('e typed into the search box does not move focus', function() {
        load();
        activateFilter();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('e pressed while a select already has focus is left to that select', function() {
        load();
        activateFilter();
        const select = document.getElementById('gameSort');
        select.focus();
        const event = new window.KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true });
        select.dispatchEvent(event);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(event.defaultPrevented, false);
    });

    it('e with a browser modifier (Ctrl, Meta or Alt) does not move focus', function() {
        load();
        activateFilter();
        const button = document.getElementById('clearFilters');
        press('e', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, button);
        press('e', { metaKey: true });
        assert.notStrictEqual(document.activeElement, button);
        press('e', { altKey: true });
        assert.notStrictEqual(document.activeElement, button);
    });

    it('Enter on the focused clear filters button clears the filters', function() {
        load();
        activateFilter();
        const button = document.getElementById('clearFilters');
        press('e');
        assert.strictEqual(document.activeElement, button);
        button.click();
        assert.strictEqual(document.getElementById('gameSearch').value, '');
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 55);
        assert.strictEqual(button.hidden, true);
    });
});

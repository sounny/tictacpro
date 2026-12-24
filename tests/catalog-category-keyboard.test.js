const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog G keyboard shortcut for the category menu', function() {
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

    it('the static hint advertises the G shortcut alongside /, Enter, L, F, R, C, P and S', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing g moves focus to the category select', function() {
        load();
        press('g');
        assert.strictEqual(document.activeElement, document.getElementById('gameCategory'));
    });

    it('capital G (Shift held) moves focus to the category select too', function() {
        load();
        press('G', { shiftKey: true });
        assert.strictEqual(document.activeElement, document.getElementById('gameCategory'));
    });

    it('g does not change the category by itself', function() {
        load();
        press('g');
        assert.strictEqual(document.getElementById('gameCategory').value, 'all');
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 55);
    });

    it('after G, choosing a category in the select filters the catalog', function() {
        load();
        press('g');
        const select = document.getElementById('gameCategory');
        select.value = 'hidden';
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        const shown = document.querySelectorAll('.game-card:not([hidden])');
        assert.strictEqual(shown.length, 5);
    });

    it('g typed into the search box does not move focus', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'g', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('g pressed while a select already has focus is left to that select', function() {
        load();
        const select = document.getElementById('gameSort');
        select.focus();
        const event = new window.KeyboardEvent('keydown', { key: 'g', bubbles: true, cancelable: true });
        select.dispatchEvent(event);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(event.defaultPrevented, false);
    });

    it('g with a browser modifier (Ctrl, Meta or Alt) does not move focus', function() {
        load();
        press('g', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, document.getElementById('gameCategory'));
        press('g', { metaKey: true });
        assert.notStrictEqual(document.activeElement, document.getElementById('gameCategory'));
        press('g', { altKey: true });
        assert.notStrictEqual(document.activeElement, document.getElementById('gameCategory'));
    });
});

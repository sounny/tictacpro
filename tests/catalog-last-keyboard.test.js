const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog B keyboard shortcut for the last game shown', function() {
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

    it('the static hint advertises the B shortcut alongside /, Enter, L, F, R, C, P, S, G and T', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing b moves focus to the last shown game Play link without following it', function() {
        load();
        press('b');
        const shown = document.querySelectorAll('.game-card:not([hidden]) .play-button');
        const last = shown[shown.length - 1];
        assert.strictEqual(document.activeElement, last);
        assert.strictEqual(last.getAttribute('href'), 'tic-tac-domino.html');
        assert.strictEqual(window.location.href, 'https://sounny.github.io/tictacpro/');
    });

    it('capital B (Shift held) moves focus to the last shown game too', function() {
        load();
        press('B', { shiftKey: true });
        const shown = document.querySelectorAll('.game-card:not([hidden]) .play-button');
        assert.strictEqual(document.activeElement, shown[shown.length - 1]);
    });

    it('b respects the current filter, focusing the last game still shown', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.value = 'gravity';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        press('b');
        assert.strictEqual(document.activeElement.getAttribute('href'), 'tic-tac-gravity.html');
    });

    it('b does not hide or show any game by itself', function() {
        load();
        press('b');
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 56);
    });

    it('b typed into the search box does not move focus', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'b', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('b pressed while a select already has focus is left to that select', function() {
        load();
        const select = document.getElementById('gameSort');
        select.focus();
        const event = new window.KeyboardEvent('keydown', { key: 'b', bubbles: true, cancelable: true });
        select.dispatchEvent(event);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(event.defaultPrevented, false);
    });

    it('b with a browser modifier (Ctrl, Meta or Alt) does not move focus', function() {
        load();
        const shown = document.querySelectorAll('.game-card:not([hidden]) .play-button');
        const last = shown[shown.length - 1];
        press('b', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, last);
        press('b', { metaKey: true });
        assert.notStrictEqual(document.activeElement, last);
        press('b', { altKey: true });
        assert.notStrictEqual(document.activeElement, last);
    });
});

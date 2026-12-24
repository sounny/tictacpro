const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog U keyboard shortcut for the random game button', function() {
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

    it('the static hint advertises the U shortcut alongside /, Enter, L, F, R, C, P, S, G, T, B, V and O', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing u moves focus to the random game button without playing a game', function() {
        load();
        const button = document.getElementById('randomGame');
        press('u');
        assert.strictEqual(document.activeElement, button);
        assert.strictEqual(window.location.href, 'https://sounny.github.io/tictacpro/');
    });

    it('capital U (Shift held) moves focus to the random game button too', function() {
        load();
        const button = document.getElementById('randomGame');
        press('U', { shiftKey: true });
        assert.strictEqual(document.activeElement, button);
    });

    it('u does not hide or show any game by itself', function() {
        load();
        press('u');
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 55);
    });

    it('u still jumps to the random game button while a filter is active', function() {
        load();
        const button = document.getElementById('randomGame');
        const input = document.getElementById('gameSearch');
        input.value = 'gravity';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        document.body.focus();
        press('u');
        assert.strictEqual(document.activeElement, button);
        assert.strictEqual(document.querySelectorAll('.game-card:not([hidden])').length, 1);
    });

    it('u typed into the search box does not move focus', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'u', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('u pressed while a select already has focus is left to that select', function() {
        load();
        const select = document.getElementById('gameSort');
        select.focus();
        const event = new window.KeyboardEvent('keydown', { key: 'u', bubbles: true, cancelable: true });
        select.dispatchEvent(event);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(event.defaultPrevented, false);
    });

    it('u with a browser modifier (Ctrl, Meta or Alt) does not move focus', function() {
        load();
        const button = document.getElementById('randomGame');
        press('u', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, button);
        press('u', { metaKey: true });
        assert.notStrictEqual(document.activeElement, button);
        press('u', { altKey: true });
        assert.notStrictEqual(document.activeElement, button);
    });

    it('u does nothing while the random game button is disabled when nothing matches', function() {
        load();
        const button = document.getElementById('randomGame');
        const input = document.getElementById('gameSearch');
        input.value = 'zzzz-no-match';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        assert.strictEqual(button.disabled, true);
        document.body.focus();
        press('u');
        assert.notStrictEqual(document.activeElement, button);
    });
});

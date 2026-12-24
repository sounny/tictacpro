const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog S keyboard shortcut for the sort menu', function() {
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

    it('the static hint advertises the S shortcut alongside /, Enter, L, F, R, C and P', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing s moves focus to the sort select', function() {
        load();
        press('s');
        assert.strictEqual(document.activeElement, document.getElementById('gameSort'));
    });

    it('capital S (Shift held) moves focus to the sort select too', function() {
        load();
        press('S', { shiftKey: true });
        assert.strictEqual(document.activeElement, document.getElementById('gameSort'));
    });

    it('s does not change the sort order by itself', function() {
        load();
        press('s');
        assert.strictEqual(document.getElementById('gameSort').value, 'featured');
        assert.strictEqual(document.querySelector('.game-card:not([hidden]) h2').textContent, 'Tic Tac Classic');
    });

    it('after S, choosing an order in the select sorts the catalog', function() {
        load();
        press('s');
        const select = document.getElementById('gameSort');
        select.value = 'name-desc';
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
        assert.strictEqual(document.querySelector('.game-card:not([hidden]) h2').textContent, 'Twin Tac Toe');
    });

    it('s typed into the search box does not move focus', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 's', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('s pressed while a select already has focus is left to that select', function() {
        load();
        const select = document.getElementById('gameCategory');
        select.focus();
        const event = new window.KeyboardEvent('keydown', { key: 's', bubbles: true, cancelable: true });
        select.dispatchEvent(event);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(event.defaultPrevented, false);
    });

    it('s with a browser modifier (Ctrl, Meta or Alt) does not move focus', function() {
        load();
        press('s', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, document.getElementById('gameSort'));
        press('s', { metaKey: true });
        assert.notStrictEqual(document.activeElement, document.getElementById('gameSort'));
        press('s', { altKey: true });
        assert.notStrictEqual(document.activeElement, document.getElementById('gameSort'));
    });
});

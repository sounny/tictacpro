const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog A/Z keyboard shortcuts for the shown games upvote buttons', function() {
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

    function shownUpvotes() {
        return document.querySelectorAll('.game-card:not([hidden]) .upvote-toggle');
    }

    it('the static hint advertises the A and Z shortcuts alongside /, Enter, L, F, R, C, P, S, G, T, B, V, O, U, I, E, J and K', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing a moves focus to the first shown game upvote button without voting', function() {
        load();
        const button = shownUpvotes()[0];
        press('a');
        assert.strictEqual(document.activeElement, button);
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        assert.strictEqual(button.textContent, '▲ Upvote (0)');
        assert.ok(button.getAttribute('aria-label').includes('Tic Tac Classic'));
    });

    it('pressing z moves focus to the last shown game upvote button without voting', function() {
        load();
        const buttons = shownUpvotes();
        const button = buttons[buttons.length - 1];
        press('z');
        assert.strictEqual(document.activeElement, button);
        assert.strictEqual(button.getAttribute('aria-pressed'), 'false');
        assert.ok(button.getAttribute('aria-label').includes('Tic Tac Domino'));
    });

    it('capital A and Z (Shift held) move focus to the upvote buttons too', function() {
        load();
        press('A', { shiftKey: true });
        assert.strictEqual(document.activeElement, shownUpvotes()[0]);
        document.body.focus();
        const buttons = shownUpvotes();
        press('Z', { shiftKey: true });
        assert.strictEqual(document.activeElement, buttons[buttons.length - 1]);
    });

    it('a and z respect the active search filter and focus that game upvote button', function() {
        load();
        search('gravity');
        const shown = document.querySelectorAll('.game-card:not([hidden])');
        assert.strictEqual(shown.length, 1);
        const button = shown[0].querySelector('.upvote-toggle');
        press('a');
        assert.strictEqual(document.activeElement, button);
        assert.ok(button.getAttribute('aria-label').includes('Tic Tac Gravity'));
        document.body.focus();
        press('z');
        assert.strictEqual(document.activeElement, button);
    });

    it('a and z do nothing when no game matches', function() {
        load();
        search('zzzz-no-match');
        assert.strictEqual(shownUpvotes().length, 0);
        press('a');
        assert.strictEqual(document.activeElement, document.body);
        press('z');
        assert.strictEqual(document.activeElement, document.body);
    });

    it('a and z typed into the search box do not move focus', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.focus();
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, input);
    });

    it('a and z pressed while a select already has focus are left to that select', function() {
        load();
        const select = document.getElementById('gameSort');
        select.focus();
        const eventA = new window.KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
        select.dispatchEvent(eventA);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(eventA.defaultPrevented, false);
        const eventZ = new window.KeyboardEvent('keydown', { key: 'z', bubbles: true, cancelable: true });
        select.dispatchEvent(eventZ);
        assert.strictEqual(document.activeElement, select);
        assert.strictEqual(eventZ.defaultPrevented, false);
    });

    it('a and z with a browser modifier (Ctrl, Meta or Alt) do not move focus', function() {
        load();
        const first = shownUpvotes()[0];
        press('a', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, first);
        press('a', { metaKey: true });
        assert.notStrictEqual(document.activeElement, first);
        press('z', { altKey: true });
        const buttons = shownUpvotes();
        assert.notStrictEqual(document.activeElement, buttons[buttons.length - 1]);
    });

    it('clicking the focused upvote button votes for that game', function() {
        load();
        const button = shownUpvotes()[0];
        press('a');
        assert.strictEqual(document.activeElement, button);
        button.click();
        assert.strictEqual(button.getAttribute('aria-pressed'), 'true');
        assert.strictEqual(button.textContent, '▲ Upvote (1)');
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog P keyboard shortcut for play first match', function() {
    let window;
    let document;
    let picked;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        picked = [];
        document.querySelectorAll('.play-button').forEach(link => {
            link.addEventListener('click', event => {
                event.preventDefault();
                picked.push(link.getAttribute('href'));
            });
        });
        return dom;
    }

    function press(key, opts) {
        const event = new window.KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, opts || {}));
        document.body.dispatchEvent(event);
        return event;
    }

    function search(text) {
        const input = document.getElementById('gameSearch');
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    function setSelect(id, value) {
        const select = document.getElementById(id);
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    it('the static hint advertises the P shortcut alongside /, Enter, L, F, R and C', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing p plays the first game in the featured order', function() {
        load();
        press('p');
        assert.deepStrictEqual(picked, ['tic-tac-classic.html']);
    });

    it('capital P (Shift held) plays the first match too', function() {
        load();
        press('P', { shiftKey: true });
        assert.deepStrictEqual(picked, ['tic-tac-classic.html']);
    });

    it('p respects the search filter, like the Play first match button', function() {
        load();
        search('gravity');
        press('p');
        assert.deepStrictEqual(picked, ['tic-tac-gravity.html']);
    });

    it('p follows the sort order currently on screen', function() {
        load();
        setSelect('gameSort', 'name-desc');
        press('p');
        assert.deepStrictEqual(picked, ['twin-tac-toe.html']);
    });

    it('p with nothing matching does nothing (the button is disabled at zero)', function() {
        load();
        search('zzzznothing');
        assert.strictEqual(document.getElementById('playFirst').disabled, true);
        press('p');
        assert.deepStrictEqual(picked, []);
    });

    it('p typed into the search box or a select does not play a game', function() {
        load();
        const input = document.getElementById('gameSearch');
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true }));
        const select = document.getElementById('gameSort');
        select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true }));
        assert.deepStrictEqual(picked, []);
    });

    it('p with a browser modifier (Ctrl, Meta or Alt) does not play a game', function() {
        load();
        press('p', { ctrlKey: true });
        press('p', { metaKey: true });
        press('p', { altKey: true });
        assert.deepStrictEqual(picked, []);
    });
});

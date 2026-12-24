const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog R keyboard shortcut for a random game', function() {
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

    it('the static hint advertises the R shortcut alongside /, Enter, L and F', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing r plays a random game from the full catalog (first pick with the roll pinned to 0)', function() {
        load();
        window.Math.random = () => 0;
        const first = document.querySelector('.game-card:not([hidden]) .play-button').getAttribute('href');
        press('r');
        assert.deepStrictEqual(picked, [first]);
    });

    it('capital R (Shift held) plays a random game too', function() {
        load();
        window.Math.random = () => 0;
        press('R', { shiftKey: true });
        assert.strictEqual(picked.length, 1);
    });

    it('r respects the filtered pool, like the Random button', function() {
        load();
        search('gravity');
        window.Math.random = () => 0;
        press('r');
        assert.deepStrictEqual(picked, ['tic-tac-gravity.html']);
    });

    it('r with nothing matching does nothing (the button is disabled at zero)', function() {
        load();
        search('zzzznothing');
        assert.strictEqual(document.getElementById('randomGame').disabled, true);
        press('r');
        assert.deepStrictEqual(picked, []);
    });

    it('r typed into the search box or a select does not play a game', function() {
        load();
        window.Math.random = () => 0;
        const input = document.getElementById('gameSearch');
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true }));
        const select = document.getElementById('gameSort');
        select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true }));
        assert.deepStrictEqual(picked, []);
    });

    it('r with a browser modifier (Ctrl, Meta or Alt) does not play a game', function() {
        load();
        window.Math.random = () => 0;
        press('r', { ctrlKey: true });
        press('r', { metaKey: true });
        press('r', { altKey: true });
        assert.deepStrictEqual(picked, []);
    });

    it('clear filters restores the full pool for the R shortcut', function() {
        load();
        search('gravity');
        document.getElementById('clearFilters').click();
        window.Math.random = () => 0;
        const first = document.querySelector('.game-card:not([hidden]) .play-button').getAttribute('href');
        press('r');
        assert.deepStrictEqual(picked, [first]);
    });
});

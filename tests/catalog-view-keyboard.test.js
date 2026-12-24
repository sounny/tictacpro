const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog L keyboard shortcut for the view toggle', function() {
    let window;
    let document;

    function loadAt(url) {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: url || 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function container() { return document.querySelector('.game-cards-container'); }
    function toggle() { return document.getElementById('viewToggle'); }
    function press(key, opts) {
        const event = new window.KeyboardEvent('keydown', Object.assign({ key: key, bubbles: true, cancelable: true }, opts || {}));
        document.body.dispatchEvent(event);
        return event;
    }

    it('the static hint advertises the L shortcut alongside / and Enter', function() {
        assert.ok(html.includes('<p class="search-hint">Press <kbd>/</kbd> to search, <kbd>Enter</kbd> to play the first match, <kbd>L</kbd> to switch between list and grid view, <kbd>F</kbd> to show favorites only, <kbd>R</kbd> to play a random game, <kbd>C</kbd> to clear filters, <kbd>P</kbd> to play the first match, <kbd>S</kbd> to jump to the sort menu, <kbd>G</kbd> to jump to the category menu, <kbd>T</kbd> to jump to the first game shown, <kbd>B</kbd> to jump to the last game shown, <kbd>V</kbd> to jump to the view toggle, <kbd>O</kbd> to jump to the favorites toggle, <kbd>U</kbd> to jump to the random game button, <kbd>I</kbd> to jump to the play first button, <kbd>E</kbd> to jump to the clear filters button, <kbd>J</kbd> to jump to the favorite button of the first shown game, <kbd>K</kbd> to jump to the favorite button of the last shown game, <kbd>A</kbd> to jump to the upvote button of the first shown game, <kbd>Z</kbd> to jump to the upvote button of the last shown game.</p>'));
    });

    it('pressing l switches to list view and syncs the URL, pressing l again returns to grid', function() {
        loadAt();
        press('l');
        assert.strictEqual(container().classList.contains('list-view'), true);
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'true');
        assert.strictEqual(toggle().textContent, 'Grid view');
        assert.strictEqual(window.location.search, '?view=list');
        press('l');
        assert.strictEqual(container().classList.contains('list-view'), false);
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(toggle().textContent, 'List view');
        assert.strictEqual(window.location.search, '');
    });

    it('capital L (Shift held) toggles too', function() {
        loadAt();
        press('L', { shiftKey: true });
        assert.strictEqual(container().classList.contains('list-view'), true);
    });

    it('l typed into the search box or a select does not toggle', function() {
        loadAt();
        const input = document.getElementById('gameSearch');
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true }));
        assert.strictEqual(container().classList.contains('list-view'), false);
        const select = document.getElementById('gameSort');
        select.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true }));
        assert.strictEqual(container().classList.contains('list-view'), false);
    });

    it('l with a browser modifier (Ctrl, Meta or Alt) does not toggle', function() {
        loadAt();
        press('l', { ctrlKey: true });
        press('l', { metaKey: true });
        press('l', { altKey: true });
        assert.strictEqual(container().classList.contains('list-view'), false);
    });

    it('the shortcut hides and reorders nothing', function() {
        loadAt();
        const before = [...document.querySelectorAll('.game-card')].map(c => c.querySelector('h2').textContent);
        press('l');
        const after = [...document.querySelectorAll('.game-card')].map(c => c.querySelector('h2').textContent);
        assert.deepStrictEqual(after, before);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
    });

    it('Clear filters leaves a keyboard-set list view alone', function() {
        loadAt();
        press('l');
        const input = document.getElementById('gameSearch');
        input.value = 'gravity';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        document.getElementById('clearFilters').click();
        assert.strictEqual(container().classList.contains('list-view'), true);
        assert.strictEqual(window.location.search, '?view=list');
    });

    it('a list view restored from the URL can be toggled back off with l', function() {
        loadAt('https://sounny.github.io/tictacpro/?view=list');
        assert.strictEqual(container().classList.contains('list-view'), true);
        press('l');
        assert.strictEqual(container().classList.contains('list-view'), false);
        assert.strictEqual(window.location.search, '');
    });
});

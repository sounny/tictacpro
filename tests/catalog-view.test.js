const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

describe('Index catalog grid/list view toggle', function() {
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
    function shown() { return [...document.querySelectorAll('.game-card')].filter(c => !c.hidden); }

    it('the static markup offers a plain List view toggle and no list-view class', function() {
        assert.ok(html.includes('<button type="button" id="viewToggle" class="view-toggle" aria-pressed="false" aria-keyshortcuts="l v">List view</button>'));
        assert.ok(!/<section class="game-cards-container list-view"/.test(html), 'list view must be JS-only, never baked into markup');
        assert.ok(css.includes('.game-cards-container.list-view'), 'style.css must define the list layout');
    });

    it('grid is the default', function() {
        loadAt();
        assert.strictEqual(container().classList.contains('list-view'), false);
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(toggle().textContent, 'List view');
        assert.strictEqual(shown().length, 54);
    });

    it('toggling switches to list view and back', function() {
        loadAt();
        toggle().click();
        assert.strictEqual(container().classList.contains('list-view'), true);
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'true');
        assert.strictEqual(toggle().textContent, 'Grid view');
        toggle().click();
        assert.strictEqual(container().classList.contains('list-view'), false);
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'false');
        assert.strictEqual(toggle().textContent, 'List view');
    });

    it('list view hides, adds and reorders nothing', function() {
        loadAt();
        const before = shown().map(c => c.querySelector('h2').textContent);
        toggle().click();
        assert.deepStrictEqual(shown().map(c => c.querySelector('h2').textContent), before);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 54 games.');
    });

    it('list view composes with search filtering', function() {
        loadAt();
        toggle().click();
        const input = document.getElementById('gameSearch');
        input.value = 'gravity';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        assert.strictEqual(shown().length, 1);
        assert.strictEqual(container().classList.contains('list-view'), true);
    });

    it('writes view=list into the URL and restores it from a shared link', function() {
        loadAt();
        toggle().click();
        assert.strictEqual(window.location.search, '?view=list');
        toggle().click();
        assert.strictEqual(window.location.search, '');
        loadAt('https://sounny.github.io/tictacpro/?view=list');
        assert.strictEqual(container().classList.contains('list-view'), true);
        assert.strictEqual(toggle().getAttribute('aria-pressed'), 'true');
    });

    it('an unknown view value in the URL stays grid', function() {
        loadAt('https://sounny.github.io/tictacpro/?view=banana');
        assert.strictEqual(container().classList.contains('list-view'), false);
    });

    it('Clear filters leaves the view alone (view is not a filter)', function() {
        loadAt();
        toggle().click();
        const input = document.getElementById('gameSearch');
        input.value = 'gravity';
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        const clear = document.getElementById('clearFilters');
        assert.strictEqual(clear.hidden, false);
        assert.strictEqual(clear.textContent, 'Clear filters (1)', 'view must not count as an active filter');
        clear.click();
        assert.strictEqual(shown().length, 54);
        assert.strictEqual(container().classList.contains('list-view'), true);
        assert.strictEqual(window.location.search, '?view=list');
    });
});

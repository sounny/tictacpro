const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

// Every catalog control that a single-letter (or /) shortcut reaches
// advertises that shortcut with aria-keyshortcuts, the same way the
// game pages annotate their Reset / Change Mode / Return to Menu /
// Previous / Next controls. Buttons reached by two routes (a direct
// key and a jump-to-control key) advertise both.
const expected = {
    gameSearch: '/',
    gameCategory: 'g',
    gameSort: 's',
    randomGame: 'r u',
    playFirst: 'p i',
    favoritesOnly: 'f o',
    viewToggle: 'l v',
    clearFilters: 'c e'
};

describe('Index catalog aria-keyshortcuts on the catalog controls', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    it('the static markup carries aria-keyshortcuts on all 8 catalog controls and nowhere else', function() {
        for (const id of Object.keys(expected)) {
            const match = html.match(new RegExp('<[^>]*id="' + id + '"[^>]*>'));
            assert.ok(match, id + ' element not found in index.html');
            assert.ok(match[0].includes('aria-keyshortcuts="' + expected[id] + '"'), id + ' must advertise "' + expected[id] + '", got: ' + match[0]);
        }
        assert.strictEqual((html.match(/aria-keyshortcuts/g) || []).length, 8);
    });

    it('the live DOM exposes the same shortcuts after the catalog script runs', function() {
        load();
        for (const id of Object.keys(expected)) {
            assert.strictEqual(document.getElementById(id).getAttribute('aria-keyshortcuts'), expected[id], id);
        }
    });

    it('the no-results clear button stays unannotated (C clicks the Clear filters button, not it)', function() {
        load();
        assert.strictEqual(document.getElementById('clearSearch').hasAttribute('aria-keyshortcuts'), false);
    });

    it('the advertised direct keys still work: L toggles the view and F toggles favorites only', function() {
        load();
        document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true }));
        assert.strictEqual(document.getElementById('viewToggle').getAttribute('aria-pressed'), 'true');
        const favorite = document.querySelector('.favorite-toggle');
        favorite.click();
        document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'f', bubbles: true, cancelable: true }));
        assert.strictEqual(document.getElementById('favoritesOnly').getAttribute('aria-pressed'), 'true');
    });

    it('the advertised jump keys still work: V focuses the view toggle and S focuses the sort menu', function() {
        load();
        document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'v', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, document.getElementById('viewToggle'));
        document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 's', bubbles: true, cancelable: true }));
        assert.strictEqual(document.activeElement, document.getElementById('gameSort'));
    });
});

const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

describe('Index catalog search', function() {
    let dom;
    let window;
    let document;
    let input;

    beforeEach(function() {
        // No subresource loading: the search logic is inline.
        dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true });
        window = dom.window;
        document = window.document;
        input = document.getElementById('gameSearch');
    });

    function search(value) {
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    function shownNames() {
        return [...document.querySelectorAll('.game-card')]
            .filter(card => !card.hidden)
            .map(card => card.querySelector('h2').textContent);
    }

    it('starts hidden in the markup and is turned on by JavaScript', function() {
        // With JavaScript off the catalog is still plain static links,
        // so a dead search box must never be shown.
        assert.ok(html.includes('id="catalogTools" hidden'), 'tools must start hidden in the HTML');
        assert.strictEqual(document.getElementById('catalogTools').hidden, false);
        assert.strictEqual(document.querySelectorAll('.game-card').length, 52);
        assert.strictEqual(shownNames().length, 52);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 52 games.');
        assert.strictEqual(document.getElementById('noResults').hidden, true);
    });

    it('has a labelled search input and a polite live result count', function() {
        assert.strictEqual(input.type, 'search');
        assert.strictEqual(document.querySelector('label[for="gameSearch"]').textContent, 'Find a game');
        const status = document.getElementById('searchStatus');
        assert.strictEqual(status.getAttribute('role'), 'status');
        assert.strictEqual(status.getAttribute('aria-live'), 'polite');
    });

    it('filters to a game by name', function() {
        search('gravity');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity']);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 1 of 52 games.');
    });

    it('matches descriptions, not just names', function() {
        search('center');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Eclipse', 'Tic Tac Core']);
    });

    it('requires every word to match', function() {
        search('hidden marks');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Blind']);
    });

    it('ignores case, hyphens and extra spaces', function() {
        search('  TIC-TAC   Gravity ');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity']);
    });

    it('finds both 3D variants', function() {
        search('3D');
        assert.deepStrictEqual(shownNames(), ['3D Tic Tac Toe', 'Tic Tac Toe 3D Pro']);
    });

    it('shows a no-results notice with a working clear button', function() {
        search('zzzznothing');
        assert.deepStrictEqual(shownNames(), []);
        assert.strictEqual(document.getElementById('noResults').hidden, false);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 0 of 52 games.');

        document.getElementById('clearSearch').click();
        assert.strictEqual(input.value, '');
        assert.strictEqual(shownNames().length, 52);
        assert.strictEqual(document.getElementById('noResults').hidden, true);
        assert.strictEqual(document.activeElement, input, 'clearing returns focus to the search box');
    });

    it('Escape clears an active search', function() {
        search('gravity');
        assert.strictEqual(shownNames().length, 1);
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.strictEqual(input.value, '');
        assert.strictEqual(shownNames().length, 52);
    });

    it('emptying the box restores the full catalog', function() {
        search('quantum');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Quantum']);
        search('');
        assert.strictEqual(shownNames().length, 52);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 52 games.');
    });

    it('style.css actually hides filtered cards', function() {
        // .game-card sets display:flex, which beats the hidden
        // attribute's UA style, so the explicit rule is load-bearing.
        assert.ok(/\.game-card\[hidden\]\s*\{\s*display:\s*none;?\s*\}/.test(css), 'style.css must hide .game-card[hidden]');
    });
});

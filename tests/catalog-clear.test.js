const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');
const css = fs.readFileSync(path.resolve(__dirname, '../style.css'), 'utf8');

describe('Index catalog clear-filters button', function() {
    let window;
    let document;
    let input;
    let clearFilters;

    beforeEach(function() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        input = document.getElementById('gameSearch');
        clearFilters = document.getElementById('clearFilters');
    });

    function search(value) {
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    function choose(id, value) {
        const select = document.getElementById(id);
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    function shownNames() {
        return [...document.querySelectorAll('.game-card')]
            .filter(card => !card.hidden)
            .map(card => card.querySelector('h2').textContent);
    }

    function orderedNames() {
        return [...document.querySelectorAll('.game-card')].map(card => card.querySelector('h2').textContent);
    }

    it('starts hidden in the markup and stays hidden with the default filters', function() {
        assert.ok(html.includes('id="clearFilters" class="clear-filters" hidden aria-keyshortcuts="c e"'), 'button must start hidden in the HTML');
        assert.strictEqual(clearFilters.hidden, true);
        assert.strictEqual(shownNames().length, 55);
    });

    it('style.css hides the button while it carries the hidden attribute', function() {
        assert.ok(/\.clear-filters\[hidden\]\s*\{\s*display:\s*none;?\s*\}/.test(css), 'style.css must hide .clear-filters[hidden]');
    });

    it('appears when a search narrows the catalog, and clearing restores all 55 games', function() {
        search('gravity');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity']);
        assert.strictEqual(clearFilters.hidden, false);

        clearFilters.click();
        assert.strictEqual(input.value, '');
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
        assert.strictEqual(clearFilters.hidden, true, 'button hides again once nothing is filtered');
        assert.strictEqual(document.activeElement, input, 'clearing returns focus to the search box');
        assert.strictEqual(window.location.search, '', 'clearing drops the filter parameters from the URL');
    });

    it('appears for a category alone and for a sort alone', function() {
        choose('gameCategory', 'bigger');
        assert.strictEqual(clearFilters.hidden, false);
        clearFilters.click();
        assert.strictEqual(document.getElementById('gameCategory').value, 'all');
        assert.strictEqual(clearFilters.hidden, true);

        choose('gameSort', 'name-asc');
        assert.strictEqual(clearFilters.hidden, false);
        clearFilters.click();
        assert.strictEqual(document.getElementById('gameSort').value, 'featured');
        assert.strictEqual(clearFilters.hidden, true);
    });

    it('clearing also restores the featured order after sorting A to Z', function() {
        assert.strictEqual(orderedNames()[0], 'Tic Tac Classic');
        choose('gameSort', 'name-asc');
        assert.notStrictEqual(orderedNames()[0], 'Tic Tac Classic');
        clearFilters.click();
        assert.strictEqual(orderedNames()[0], 'Tic Tac Classic');
        assert.strictEqual(shownNames().length, 55);
    });

    it('the no-results clear button now resets the sort too', function() {
        choose('gameSort', 'name-desc');
        search('zzzznothing');
        assert.strictEqual(document.getElementById('noResults').hidden, false);
        document.getElementById('clearSearch').click();
        assert.strictEqual(document.getElementById('gameSort').value, 'featured');
        assert.strictEqual(orderedNames()[0], 'Tic Tac Classic');
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(clearFilters.hidden, true);
    });
});

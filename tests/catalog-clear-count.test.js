const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog clear-filters count', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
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

    function favoriteButton(href) {
        const card = [...document.querySelectorAll('.game-card')].find(c => c.querySelector('.play-button').getAttribute('href') === href);
        return card.querySelector('.favorite-toggle');
    }

    function clearText() {
        return document.getElementById('clearFilters').textContent;
    }

    it('the static markup stays plain, with no stale count without JavaScript', function() {
        assert.ok(html.includes('id="clearFilters" class="clear-filters" hidden aria-keyshortcuts="c e">Clear filters</button>'), 'markup must start as plain "Clear filters"');
    });

    it('starts hidden and plain with no filters active', function() {
        load();
        const btn = document.getElementById('clearFilters');
        assert.strictEqual(btn.hidden, true);
        assert.strictEqual(clearText(), 'Clear filters');
    });

    it('counts one for a search alone', function() {
        load();
        search('gravity');
        assert.strictEqual(clearText(), 'Clear filters (1)');
        assert.strictEqual(document.getElementById('clearFilters').hidden, false);
    });

    it('counts one each for category and sort alone', function() {
        load();
        setSelect('gameCategory', 'bigger');
        assert.strictEqual(clearText(), 'Clear filters (1)');
        document.getElementById('clearFilters').click();
        setSelect('gameSort', 'name-asc');
        assert.strictEqual(clearText(), 'Clear filters (1)');
    });

    it('adds up search, category and sort together', function() {
        load();
        search('gravity');
        setSelect('gameCategory', 'rules');
        setSelect('gameSort', 'name-desc');
        assert.strictEqual(clearText(), 'Clear filters (3)');
    });

    it('counts the favorites-only view as a fourth filter', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        document.getElementById('favoritesOnly').click();
        assert.strictEqual(clearText(), 'Clear filters (1)');
        search('gravity');
        setSelect('gameCategory', 'rules');
        setSelect('gameSort', 'name-asc');
        assert.strictEqual(clearText(), 'Clear filters (4)');
    });

    it('dropping a filter drops the count, and clearing returns to plain and hidden', function() {
        load();
        search('gravity');
        setSelect('gameCategory', 'bigger');
        assert.strictEqual(clearText(), 'Clear filters (2)');
        search('');
        assert.strictEqual(clearText(), 'Clear filters (1)');
        document.getElementById('clearFilters').click();
        assert.strictEqual(clearText(), 'Clear filters');
        assert.strictEqual(document.getElementById('clearFilters').hidden, true);
    });

    it('the no-results clear button stays plain while the actions button counts', function() {
        load();
        search('zzzznothing');
        assert.strictEqual(clearText(), 'Clear filters (1)');
        assert.strictEqual(document.getElementById('clearSearch').textContent, 'Clear filters');
    });
});

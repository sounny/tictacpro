const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog play first match', function() {
    let window;
    let document;

    function load() {
        const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://sounny.github.io/tictacpro/' });
        window = dom.window;
        document = window.document;
        return dom;
    }

    function cards() {
        return [...document.querySelectorAll('.game-card')];
    }

    function favoriteButton(href) {
        const card = cards().find(c => c.querySelector('.play-button').getAttribute('href') === href);
        return card.querySelector('.favorite-toggle');
    }

    function playFirst() {
        return document.getElementById('playFirst');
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

    it('the static markup stays plain, with no stale game name without JavaScript', function() {
        assert.ok(html.includes('id="playFirst" class="play-first" aria-keyshortcuts="p i">Play first match</button>'), 'markup must start as plain "Play first match"');
    });

    it('starts by naming the first featured game', function() {
        load();
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Classic');
        assert.strictEqual(playFirst().disabled, false);
    });

    it('follows a search as it narrows and clears', function() {
        load();
        search('gravity');
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Gravity');
        search('');
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Classic');
    });

    it('follows the category filter', function() {
        load();
        setSelect('gameCategory', 'bigger');
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Four');
        setSelect('gameCategory', 'all');
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Classic');
    });

    it('follows the sort order in both directions', function() {
        load();
        setSelect('gameSort', 'name-asc');
        assert.strictEqual(playFirst().textContent, 'Play first match: 3D Tic Tac Toe');
        setSelect('gameSort', 'name-desc');
        assert.strictEqual(playFirst().textContent, 'Play first match: Twin Tac Toe');
        setSelect('gameSort', 'featured');
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Classic');
    });

    it('follows the favorites-only filter', function() {
        load();
        favoriteButton('tic-tac-quantum.html').click();
        document.getElementById('favoritesOnly').click();
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Quantum');
    });

    it('drops the name and disables when nothing matches, and clear filters restores it', function() {
        load();
        search('zzzznothing');
        assert.strictEqual(playFirst().textContent, 'Play first match');
        assert.strictEqual(playFirst().disabled, true);
        document.getElementById('clearSearch').click();
        assert.strictEqual(playFirst().textContent, 'Play first match: Tic Tac Classic');
        assert.strictEqual(playFirst().disabled, false);
    });

    it('clicking plays the first shown game under the current filters', function() {
        load();
        search('gravity');
        const picked = [];
        document.querySelectorAll('.play-button').forEach(link => {
            link.addEventListener('click', event => {
                event.preventDefault();
                picked.push(link.getAttribute('href'));
            });
        });
        playFirst().click();
        assert.deepStrictEqual(picked, ['tic-tac-gravity.html']);
    });

    it('clicking after a sort plays the first game in the sorted order', function() {
        load();
        setSelect('gameSort', 'name-desc');
        const picked = [];
        document.querySelectorAll('.play-button').forEach(link => {
            link.addEventListener('click', event => {
                event.preventDefault();
                picked.push(link.getAttribute('href'));
            });
        });
        playFirst().click();
        assert.deepStrictEqual(picked, ['twin-tac-toe.html']);
    });
});

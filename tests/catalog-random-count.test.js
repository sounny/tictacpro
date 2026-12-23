const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf8');

describe('Index catalog random count', function() {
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

    function randomText() {
        return document.getElementById('randomGame').textContent;
    }

    function search(text) {
        const input = document.getElementById('gameSearch');
        input.value = text;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    }

    it('the static markup stays plain, with no stale count without JavaScript', function() {
        assert.ok(html.includes('id="randomGame" class="random-game" aria-keyshortcuts="r u">Play a random game</button>'), 'markup must start as plain "Play a random game"');
    });

    it('starts with the whole catalog once the catalog script runs', function() {
        load();
        assert.strictEqual(randomText(), 'Play a random game (53)');
        assert.strictEqual(document.getElementById('randomGame').disabled, false);
    });

    it('counts down as a search narrows the pool and back up as it clears', function() {
        load();
        search('gravity');
        assert.strictEqual(randomText(), 'Play a random game (1)');
        search('');
        assert.strictEqual(randomText(), 'Play a random game (53)');
    });

    it('follows the category filter', function() {
        load();
        const category = document.getElementById('gameCategory');
        category.value = 'bigger';
        category.dispatchEvent(new window.Event('change', { bubbles: true }));
        assert.strictEqual(randomText(), 'Play a random game (12)');
        category.value = 'all';
        category.dispatchEvent(new window.Event('change', { bubbles: true }));
        assert.strictEqual(randomText(), 'Play a random game (53)');
    });

    it('follows the favorites-only filter, including un-saving while it is on', function() {
        load();
        favoriteButton('tic-tac-gravity.html').click();
        favoriteButton('tic-tac-quantum.html').click();
        assert.strictEqual(randomText(), 'Play a random game (53)');
        document.getElementById('favoritesOnly').click();
        assert.strictEqual(randomText(), 'Play a random game (2)');
        favoriteButton('tic-tac-gravity.html').click();
        assert.strictEqual(randomText(), 'Play a random game (1)');
    });

    it('shows zero and disables the button when nothing matches', function() {
        load();
        search('zzzznothing');
        assert.strictEqual(randomText(), 'Play a random game (0)');
        assert.strictEqual(document.getElementById('randomGame').disabled, true);
    });

    it('clear filters restores the full pool count', function() {
        load();
        search('gravity');
        assert.strictEqual(randomText(), 'Play a random game (1)');
        document.getElementById('clearFilters').click();
        assert.strictEqual(randomText(), 'Play a random game (53)');
        assert.strictEqual(document.getElementById('randomGame').disabled, false);
    });

    it('the counted button still picks from the shown pool', function() {
        load();
        search('gravity');
        const picked = [];
        document.querySelectorAll('.play-button').forEach(link => {
            link.addEventListener('click', event => {
                event.preventDefault();
                picked.push(link.getAttribute('href'));
            });
        });
        window.Math.random = () => 0;
        document.getElementById('randomGame').click();
        assert.deepStrictEqual(picked, ['tic-tac-gravity.html']);
        assert.strictEqual(randomText(), 'Play a random game (1)');
    });
});

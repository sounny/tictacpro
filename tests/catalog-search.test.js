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
        assert.strictEqual(document.querySelectorAll('.game-card').length, 55);
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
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
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 1 of 55 games.');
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
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 0 of 55 games.');

        document.getElementById('clearSearch').click();
        assert.strictEqual(input.value, '');
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('noResults').hidden, true);
        assert.strictEqual(document.activeElement, input, 'clearing returns focus to the search box');
    });

    it('Escape clears an active search', function() {
        search('gravity');
        assert.strictEqual(shownNames().length, 1);
        input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.strictEqual(input.value, '');
        assert.strictEqual(shownNames().length, 55);
    });

    it('emptying the box restores the full catalog', function() {
        search('quantum');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Quantum']);
        search('');
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
    });

    it('style.css actually hides filtered cards', function() {
        // .game-card sets display:flex, which beats the hidden
        // attribute's UA style, so the explicit rule is load-bearing.
        assert.ok(/\.game-card\[hidden\]\s*\{\s*display:\s*none;?\s*\}/.test(css), 'style.css must hide .game-card[hidden]');
    });

    // Capture which play link a random pick activates, without
    // letting jsdom try to navigate.
    function capturePicks() {
        const picked = [];
        document.querySelectorAll('.play-button').forEach(link => {
            link.addEventListener('click', event => {
                event.preventDefault();
                picked.push(link.getAttribute('href'));
            });
        });
        return picked;
    }

    it('random game picks from the whole catalog when unfiltered', function() {
        const picked = capturePicks();
        window.Math.random = () => 0;
        document.getElementById('randomGame').click();
        window.Math.random = () => 0.999;
        document.getElementById('randomGame').click();
        const hrefs = [...document.querySelectorAll('.play-button')].map(a => a.getAttribute('href'));
        assert.deepStrictEqual(picked, [hrefs[0], hrefs[hrefs.length - 1]]);
    });

    it('random game respects the active search', function() {
        search('3D');
        const picked = capturePicks();
        window.Math.random = () => 0.999;
        document.getElementById('randomGame').click();
        assert.deepStrictEqual(picked, ['tic-tac-3d-pro.html']);
    });

    it('random game is disabled when nothing matches, and re-enabled on clear', function() {
        const button = document.getElementById('randomGame');
        assert.strictEqual(button.disabled, false);
        search('zzzznothing');
        assert.strictEqual(button.disabled, true);
        search('');
        assert.strictEqual(button.disabled, false);
    });

    function sortBy(value) {
        const select = document.getElementById('gameSort');
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    function allNames() {
        return [...document.querySelectorAll('.game-card')].map(card => card.querySelector('h2').textContent);
    }

    it('sorts the catalog by name A to Z and Z to A', function() {
        assert.strictEqual(document.querySelector('label[for="gameSort"]').textContent, 'Sort games');
        sortBy('name-asc');
        const asc = allNames();
        assert.strictEqual(asc.length, 55);
        assert.deepStrictEqual(asc, [...asc].sort((a, b) => a.localeCompare(b)));
        assert.strictEqual(asc[0], '3D Tic Tac Toe');
        assert.strictEqual(asc[asc.length - 1], 'Twin Tac Toe');
        sortBy('name-desc');
        assert.deepStrictEqual(allNames(), [...asc].reverse());
    });

    it('featured sort restores the original catalog order', function() {
        const featured = allNames();
        sortBy('name-asc');
        assert.notDeepStrictEqual(allNames(), featured);
        sortBy('featured');
        assert.deepStrictEqual(allNames(), featured);
        assert.strictEqual(featured[0], 'Tic Tac Classic');
    });

    it('sorting keeps the active search filter applied', function() {
        search('3D');
        sortBy('name-desc');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Toe 3D Pro', '3D Tic Tac Toe']);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 2 of 55 games.');
        search('');
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(shownNames()[0], 'Twin Tac Toe', 'clearing search does not undo the sort');
    });

    function key(target, keyName, options = {}) {
        target.dispatchEvent(new window.KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true, ...options }));
    }

    it('slash focuses the search box from anywhere on the page', function() {
        document.body.focus();
        key(document.body, '/');
        assert.strictEqual(document.activeElement, input);
    });

    it('slash does nothing while typing or with a modifier held', function() {
        const select = document.getElementById('gameSort');
        select.focus();
        key(select, '/');
        assert.strictEqual(document.activeElement, select, 'typing in a field keeps focus');
        document.body.focus();
        key(document.body, '/', { ctrlKey: true });
        assert.notStrictEqual(document.activeElement, input, 'browser shortcuts stay untouched');
    });

    it('Enter in search plays the first shown game, respecting sort', function() {
        const picked = capturePicks();
        search('3D');
        key(input, 'Enter');
        sortBy('name-desc');
        key(input, 'Enter');
        assert.deepStrictEqual(picked, ['tic-tac-3d.html', 'tic-tac-3d-pro.html']);
    });

    it('Enter does nothing when no game matches', function() {
        const picked = capturePicks();
        search('zzzznothing');
        key(input, 'Enter');
        assert.deepStrictEqual(picked, []);
    });

    function loadAt(url) {
        dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url });
        window = dom.window;
        document = window.document;
        input = document.getElementById('gameSearch');
    }

    it('restores a shared search and sort from the URL', function() {
        loadAt('https://sounny.github.io/tictacpro/?q=3D&sort=name-desc');
        assert.strictEqual(input.value, '3D');
        assert.strictEqual(document.getElementById('gameSort').value, 'name-desc');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Toe 3D Pro', '3D Tic Tac Toe']);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 2 of 55 games.');
    });

    it('ignores a sort the page does not offer', function() {
        loadAt('https://sounny.github.io/tictacpro/?sort=random%22%5D&q=gravity');
        assert.strictEqual(document.getElementById('gameSort').value, 'featured');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity']);
    });

    it('writes search and sort into the URL as they change, and drops defaults', function() {
        loadAt('https://sounny.github.io/tictacpro/');
        search('hidden marks');
        assert.strictEqual(window.location.search, '?q=hidden+marks');
        sortBy('name-asc');
        assert.strictEqual(window.location.search, '?q=hidden+marks&sort=name-asc');
        search('');
        sortBy('featured');
        assert.strictEqual(window.location.search, '', 'defaults leave a clean URL');
    });

    it('keeps unrelated parameters and the hash, and clearing drops only the search', function() {
        loadAt('https://sounny.github.io/tictacpro/?utm_source=newsletter#main-content');
        search('zzzznothing');
        assert.strictEqual(window.location.search, '?utm_source=newsletter&q=zzzznothing');
        document.getElementById('clearSearch').click();
        assert.strictEqual(window.location.search, '?utm_source=newsletter');
        assert.strictEqual(window.location.hash, '#main-content');
        assert.strictEqual(shownNames().length, 55);
    });

    function category(value) {
        const select = document.getElementById('gameCategory');
        select.value = value;
        select.dispatchEvent(new window.Event('change', { bubbles: true }));
    }

    it('gives every card exactly one offered category, and no category is empty', function() {
        assert.strictEqual(document.querySelector('label[for="gameCategory"]').textContent, 'Category');
        const offered = [...document.getElementById('gameCategory').options].map(o => o.value);
        assert.deepStrictEqual(offered, ['all', 'rules', 'bigger', 'moving', 'hidden', 'powers']);
        const counts = {};
        document.querySelectorAll('.game-card').forEach(card => {
            const cat = card.getAttribute('data-category');
            assert.ok(offered.slice(1).includes(cat), `${card.querySelector('h2').textContent}: bad category ${cat}`);
            counts[cat] = (counts[cat] || 0) + 1;
        });
        assert.deepStrictEqual(counts, { rules: 16, powers: 10, moving: 12, bigger: 12, hidden: 5 });
        assert.strictEqual(Object.values(counts).reduce((a, b) => a + b, 0), 55);
    });

    it('selecting a category shows only that category', function() {
        category('moving');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Gravity', 'Tic Tac Push', 'Tic Tac Flip', 'Tic Tac Spin', 'Tic Tac Teleport', 'Tic Tac Mirror', 'Tic Tac Slide', 'Tic Tac Wind', 'Tic Tac Portal', 'Tic Tac Orbit', 'Tic Tac Tsunami', 'Tic Tac Chaos']);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 12 of 55 games in Moving boards.');
        category('all');
        assert.strictEqual(shownNames().length, 55);
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
    });

    it('search words and category both have to match', function() {
        search('board');
        const bySearch = shownNames().length;
        category('moving');
        assert.deepStrictEqual(shownNames(), ['Tic Tac Push', 'Tic Tac Flip', 'Tic Tac Spin', 'Tic Tac Mirror', 'Tic Tac Chaos']);
        assert.ok(bySearch > 5, 'the category really narrowed the search');
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 5 of 55 games in Moving boards.');
    });

    it('the no-results clear button clears search and category together', function() {
        category('hidden');
        search('3D');
        assert.deepStrictEqual(shownNames(), []);
        assert.strictEqual(document.getElementById('noResults').hidden, false);
        document.getElementById('clearSearch').click();
        assert.strictEqual(input.value, '');
        assert.strictEqual(document.getElementById('gameCategory').value, 'all');
        assert.strictEqual(shownNames().length, 55);
    });

    it('random and Enter respect the active category', function() {
        category('moving');
        const picked = capturePicks();
        window.Math.random = () => 0.999;
        document.getElementById('randomGame').click();
        category('hidden');
        key(input, 'Enter');
        assert.deepStrictEqual(picked, ['tic-tac-chaos.html', 'tic-tac-quantum.html']);
    });

    it('restores a shared category from the URL, and ignores one it does not offer', function() {
        loadAt('https://sounny.github.io/tictacpro/?q=board&cat=moving');
        assert.strictEqual(document.getElementById('gameCategory').value, 'moving');
        assert.strictEqual(shownNames().length, 5);
        loadAt('https://sounny.github.io/tictacpro/?cat=spicy');
        assert.strictEqual(document.getElementById('gameCategory').value, 'all');
        assert.strictEqual(shownNames().length, 55);
    });

    it('labels every category with its real size, counted from the cards', function() {
        const labels = [...document.getElementById('gameCategory').options].map(o => o.textContent);
        assert.deepStrictEqual(labels, ['All games (55)', 'New rules (16)', 'Bigger boards (12)', 'Moving boards (12)', 'Hidden & memory (5)', 'Powers & traps (10)']);
        // Counts are derived at load, not written into the markup.
        assert.ok(!html.includes('New rules (16)'), 'counts must not be hard-coded in the HTML');
    });

    it('names the active category in the result status, including no results', function() {
        category('hidden');
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 5 of 55 games in Hidden & memory.');
        search('3D');
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing 0 of 55 games in Hidden & memory.');
        document.getElementById('clearSearch').click();
        assert.strictEqual(document.getElementById('searchStatus').textContent, 'Showing all 55 games.');
    });

    it('writes the category into the URL and drops it for all games', function() {
        loadAt('https://sounny.github.io/tictacpro/?utm_source=newsletter');
        category('powers');
        assert.strictEqual(window.location.search, '?utm_source=newsletter&cat=powers');
        category('all');
        assert.strictEqual(window.location.search, '?utm_source=newsletter', 'all games is the default, so no cat parameter');
    });
});

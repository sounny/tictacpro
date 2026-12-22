const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

function load(file) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, file), 'utf8'), {
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.scrollTo = () => {};
    const vsPlayer = window.document.getElementById('vsPlayer');
    if (vsPlayer) vsPlayer.click();
    return window;
}

function pressH(window, init = {}) {
    window.document.body.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true, ...init })
    );
}

function cells(window) {
    return [...window.document.querySelectorAll('[role="button"]')];
}

// Intercept the Return to Menu link so jsdom does not try to navigate:
// record the click and stop the default navigation.
function watchHomeLink(window) {
    const link = window.document.querySelector('footer a[href="index.html"]');
    assert.ok(link, 'Return to Menu link must exist');
    const state = { clicks: 0 };
    link.addEventListener('click', function (event) {
        event.preventDefault();
        state.clicks++;
    });
    return state;
}

describe('Return to Menu keyboard shortcut (H)', function() {
    this.timeout(10000);

    it('activates the Return to Menu link on Classic', function() {
        const window = load('tic-tac-classic.html');
        const state = watchHomeLink(window);
        cells(window)[0].click();
        pressH(window);
        assert.strictEqual(state.clicks, 1, 'H must click the Return to Menu link');
    });

    it('leaves modified H keys alone', function() {
        const window = load('tic-tac-classic.html');
        const state = watchHomeLink(window);
        pressH(window, { ctrlKey: true });
        pressH(window, { metaKey: true });
        pressH(window, { altKey: true });
        assert.strictEqual(state.clicks, 0);
    });

    it('does nothing while the result dialog is open', function() {
        const window = load('tic-tac-classic.html');
        const doc = window.document;
        const state = watchHomeLink(window);
        // X wins the top row: X O X O X in cells 0,3,1,4,2.
        [0, 3, 1, 4, 2].forEach(i => cells(window)[i].click());
        const modal = doc.getElementById('messageModal');
        assert.notStrictEqual(modal.getAttribute('aria-hidden'), 'true');
        pressH(window);
        assert.strictEqual(state.clicks, 0, 'H must not leave while the dialog is open');
    });

    it('works on Hex, whose footer link is the standard one', function() {
        const window = load('hex-tac-toe.html');
        const state = watchHomeLink(window);
        cells(window)[0].click();
        pressH(window);
        assert.strictEqual(state.clicks, 1);
    });

    it('every game page carries the shortcut once and its Return to Menu link advertises it; index/404 do not', function() {
        const games = fs.readdirSync(root)
            .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html');
        assert.strictEqual(games.length, 52);
        for (const file of games) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.strictEqual(html.split('Pressing H returns home to the game menu').length - 1, 1, file);
            const tag = html.match(/<a\b[^>]*\bhref="index\.html"[^>]*>Return to Menu<\/a>/s);
            assert.ok(tag, `${file}: Return to Menu link required`);
            assert.ok(tag[0].includes('aria-keyshortcuts="h"'), `${file}: Return to Menu link must advertise the H shortcut`);
        }
        for (const file of ['index.html', '404.html']) {
            assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('Pressing H returns'), file);
        }
    });
});

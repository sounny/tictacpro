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

function press(window, key, init = {}) {
    window.document.body.dispatchEvent(
        new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
    );
}

function cells(window) {
    return [...window.document.querySelectorAll('[role="button"]')];
}

function watchLink(window, rel) {
    const link = window.document.querySelector(`a[rel="${rel}"]`);
    assert.ok(link, `${rel} link must exist`);
    const state = { clicks: 0 };
    link.addEventListener('click', function (event) {
        event.preventDefault();
        state.clicks++;
    });
    return state;
}

describe('Previous / Next game keyboard shortcuts (P / N)', function() {
    this.timeout(10000);

    it('P activates the Previous link and N the Next link on Classic', function() {
        const window = load('tic-tac-classic.html');
        const prev = watchLink(window, 'prev');
        const next = watchLink(window, 'next');
        cells(window)[0].click();
        press(window, 'p');
        assert.strictEqual(prev.clicks, 1, 'P must click the Previous link');
        assert.strictEqual(next.clicks, 0);
        press(window, 'n');
        assert.strictEqual(next.clicks, 1, 'N must click the Next link');
        assert.strictEqual(prev.clicks, 1);
    });

    it('leaves modified P and N keys alone', function() {
        const window = load('tic-tac-classic.html');
        const prev = watchLink(window, 'prev');
        const next = watchLink(window, 'next');
        press(window, 'p', { ctrlKey: true });
        press(window, 'n', { metaKey: true });
        press(window, 'p', { altKey: true });
        assert.strictEqual(prev.clicks, 0);
        assert.strictEqual(next.clicks, 0);
    });

    it('does nothing while the result dialog is open', function() {
        const window = load('tic-tac-classic.html');
        const doc = window.document;
        const prev = watchLink(window, 'prev');
        const next = watchLink(window, 'next');
        [0, 3, 1, 4, 2].forEach(i => cells(window)[i].click());
        const modal = doc.getElementById('messageModal');
        assert.notStrictEqual(modal.getAttribute('aria-hidden'), 'true');
        press(window, 'p');
        press(window, 'n');
        assert.strictEqual(prev.clicks, 0, 'P must not leave while the dialog is open');
        assert.strictEqual(next.clicks, 0, 'N must not leave while the dialog is open');
    });

    it('works on Hex', function() {
        const window = load('hex-tac-toe.html');
        const prev = watchLink(window, 'prev');
        cells(window)[0].click();
        press(window, 'p');
        assert.strictEqual(prev.clicks, 1);
    });

    it('every game page carries the shortcut once and its prev/next links advertise it; index/404 do not', function() {
        const games = fs.readdirSync(root)
            .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html');
        assert.strictEqual(games.length, 53);
        for (const file of games) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.strictEqual(html.split('Pressing P goes to the previous game').length - 1, 1, file);
            const prev = html.match(/<a\b[^>]*\brel="prev"[^>]*>/s);
            const next = html.match(/<a\b[^>]*\brel="next"[^>]*>/s);
            assert.ok(prev, `${file}: Previous link required`);
            assert.ok(next, `${file}: Next link required`);
            assert.ok(prev[0].includes('aria-keyshortcuts="p"'), `${file}: Previous link must advertise the P shortcut`);
            assert.ok(next[0].includes('aria-keyshortcuts="n"'), `${file}: Next link must advertise the N shortcut`);
        }
        for (const file of ['index.html', '404.html']) {
            assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('Pressing P goes'), file);
        }
    });
});

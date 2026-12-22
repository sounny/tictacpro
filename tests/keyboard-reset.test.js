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

function pressR(window, init = {}) {
    window.document.body.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true, ...init })
    );
}

function cells(window) {
    return [...window.document.querySelectorAll('[role="button"]')];
}

describe('Reset keyboard shortcut (R)', function() {
    this.timeout(10000);

    it('clears the board on Classic after a move', function() {
        const window = load('tic-tac-classic.html');
        cells(window)[0].click();
        assert.strictEqual(cells(window)[0].textContent, 'X');
        pressR(window);
        assert.strictEqual(cells(window)[0].textContent, '');
    });

    it('leaves modified R keys alone (browser reload etc.)', function() {
        const window = load('tic-tac-classic.html');
        cells(window)[0].click();
        pressR(window, { ctrlKey: true });
        assert.strictEqual(cells(window)[0].textContent, 'X');
        pressR(window, { metaKey: true });
        assert.strictEqual(cells(window)[0].textContent, 'X');
    });

    it('does nothing while the result dialog is open', function() {
        const window = load('tic-tac-classic.html');
        // X wins the top row: X O X O X in cells 0,3,1,4,2.
        [0, 3, 1, 4, 2].forEach(i => cells(window)[i].click());
        const modal = window.document.getElementById('messageModal');
        assert.notStrictEqual(modal.getAttribute('aria-hidden'), 'true');
        pressR(window);
        assert.strictEqual(cells(window)[0].textContent, 'X', 'finished board must survive R while the dialog is open');
    });

    it('works on Hex, whose reset button is #reset', function() {
        const window = load('hex-tac-toe.html');
        cells(window)[0].click();
        assert.notStrictEqual(cells(window)[0].textContent, '');
        pressR(window);
        assert.strictEqual(cells(window)[0].textContent, '');
    });

    it('every game page carries the shortcut once, its reset button advertises it, and index/404 do not', function() {
        const games = fs.readdirSync(root)
            .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html');
        assert.strictEqual(games.length, 52);
        for (const file of games) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.strictEqual(html.split('Pressing R resets the game').length - 1, 1, file);
            const tag = html.match(/<button\b[^>]*\bid="(?:resetButton|reset|resetBtn)"[^>]*>/s);
            assert.ok(tag, `${file}: reset button required`);
            assert.ok(tag[0].includes('aria-keyshortcuts="r"'), `${file}: reset button must advertise the R shortcut`);
        }
        for (const file of ['index.html', '404.html']) {
            assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('Pressing R resets'), file);
        }
    });
});

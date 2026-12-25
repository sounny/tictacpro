const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const MARKER = 'Tab is trapped inside an open dialog';

function gameFiles() {
    const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    return [...new Set([...index.matchAll(/href="([^"]+\.html)"/g)].map(m => m[1]))].sort();
}

function load(file) {
    const dom = new JSDOM(fs.readFileSync(path.join(root, file), 'utf8'), {
        runScripts: 'dangerously',
        pretendToBeVisual: true
    });
    const { window } = dom;
    window.scrollTo = () => {};
    window.document.getElementById('vsPlayer').click();
    return window;
}

function tab(window, shiftKey) {
    const event = new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: !!shiftKey, bubbles: true, cancelable: true });
    window.document.activeElement.dispatchEvent(event);
    return event;
}

function cells(window) { return [...window.document.querySelectorAll('.cell')]; }

function winClassic(window) {
    const cs = cells(window);
    for (const m of [0, 3, 1, 4]) cs[m].click();
    cs[2].click(); // X takes the top row; the modal opens
}

describe('Modal focus trap', function() {
    this.timeout(10000);

    it('every game page carries the trap exactly once', function() {
        const files = gameFiles();
        assert.strictEqual(files.length, 56);
        for (const file of files) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.strictEqual(html.split(MARKER).length - 1, 1, `${file}: trap snippet exactly once`);
        }
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!html.includes(MARKER), `${file}: no dialog, no trap`);
        }
    });

    it('Classic: Tab on the last dialog button wraps to the first', function() {
        const window = load('tic-tac-classic.html');
        winClassic(window);
        const ok = window.document.getElementById('modalCloseButton');
        const again = window.document.getElementById('modalPlayAgainButton');
        assert.notStrictEqual(again.style.display, 'none', 'Play again is visible at game end');
        again.focus();
        const event = tab(window, false);
        assert.strictEqual(event.defaultPrevented, true);
        assert.strictEqual(window.document.activeElement, ok, 'focus wraps from Play again back to OK');
    });

    it('Classic: Shift+Tab on the first dialog button wraps to the last', function() {
        const window = load('tic-tac-classic.html');
        winClassic(window);
        const ok = window.document.getElementById('modalCloseButton');
        const again = window.document.getElementById('modalPlayAgainButton');
        ok.focus();
        const event = tab(window, true);
        assert.strictEqual(event.defaultPrevented, true);
        assert.strictEqual(window.document.activeElement, again, 'focus wraps from OK back to Play again');
    });

    it('Classic: Tab inside the dialog is left alone when it can move within it', function() {
        const window = load('tic-tac-classic.html');
        winClassic(window);
        const ok = window.document.getElementById('modalCloseButton');
        ok.focus();
        const event = tab(window, false);
        assert.strictEqual(event.defaultPrevented, false, 'OK -> Play again is a natural Tab step, not trapped');
        assert.strictEqual(window.document.activeElement, ok, 'jsdom does not move focus itself; the browser would land on Play again');
    });

    it('Classic: with no dialog open, Tab is untouched', function() {
        const window = load('tic-tac-classic.html');
        const cs = cells(window);
        cs[0].focus();
        const event = tab(window, false);
        assert.strictEqual(event.defaultPrevented, false);
        assert.strictEqual(window.document.activeElement, cs[0]);
    });

    it('Tsunami: the single-button rules dialog traps Tab onto that button', function() {
        const window = load('tic-tac-tsunami.html');
        const opener = window.document.getElementById('showRules');
        opener.focus();
        opener.click();
        const close = window.document.getElementById('closeRules');
        assert.strictEqual(window.document.activeElement, close);
        const fwd = tab(window, false);
        assert.strictEqual(fwd.defaultPrevented, true);
        assert.strictEqual(window.document.activeElement, close, 'Tab stays on the only button');
        const back = tab(window, true);
        assert.strictEqual(back.defaultPrevented, true);
        assert.strictEqual(window.document.activeElement, close, 'Shift+Tab stays on the only button');
    });
});

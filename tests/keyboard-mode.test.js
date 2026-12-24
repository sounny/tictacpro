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

function pressM(window, init = {}) {
    window.document.body.dispatchEvent(
        new window.KeyboardEvent('keydown', { key: 'm', bubbles: true, cancelable: true, ...init })
    );
}

function cells(window) {
    return [...window.document.querySelectorAll('[role="button"]')];
}

describe('Change Mode keyboard shortcut (M)', function() {
    this.timeout(10000);

    it('returns Classic to the mode selection after a move', function() {
        const window = load('tic-tac-classic.html');
        const doc = window.document;
        cells(window)[0].click();
        assert.strictEqual(cells(window)[0].textContent, 'X');
        assert.ok(doc.getElementById('modeSelection').classList.contains('hidden'));
        pressM(window);
        assert.ok(!doc.getElementById('modeSelection').classList.contains('hidden'), 'mode selection must be visible again');
        assert.ok(doc.getElementById('gameArea').classList.contains('hidden'), 'game area must be hidden again');
    });

    it('leaves modified M keys alone', function() {
        const window = load('tic-tac-classic.html');
        const doc = window.document;
        pressM(window, { ctrlKey: true });
        assert.ok(doc.getElementById('modeSelection').classList.contains('hidden'));
        pressM(window, { metaKey: true });
        assert.ok(doc.getElementById('modeSelection').classList.contains('hidden'));
    });

    it('does nothing while the result dialog is open', function() {
        const window = load('tic-tac-classic.html');
        const doc = window.document;
        // X wins the top row: X O X O X in cells 0,3,1,4,2.
        [0, 3, 1, 4, 2].forEach(i => cells(window)[i].click());
        const modal = doc.getElementById('messageModal');
        assert.notStrictEqual(modal.getAttribute('aria-hidden'), 'true');
        pressM(window);
        assert.ok(doc.getElementById('modeSelection').classList.contains('hidden'), 'mode selection must stay hidden while the dialog is open');
    });

    it('works on Hex, whose change-mode button is #changeMode', function() {
        const window = load('hex-tac-toe.html');
        const doc = window.document;
        cells(window)[0].click();
        assert.ok(doc.getElementById('modeSelection').classList.contains('hidden'));
        pressM(window);
        assert.ok(!doc.getElementById('modeSelection').classList.contains('hidden'), 'mode selection must be visible again');
    });

    it('every game page with a Change Mode button carries the shortcut once and advertises it; the 3 pages without one do not', function() {
        const games = fs.readdirSync(root)
            .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html');
        assert.strictEqual(games.length, 55);
        let withShortcut = 0;
        for (const file of games) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const tag = html.match(/<button\b[^>]*\bid="(?:changeModeButton|changeMode)"[^>]*>/s);
            if (!tag) {
                assert.ok(!html.includes('Pressing M returns'), `${file}: no Change Mode button, so no M shortcut`);
                continue;
            }
            withShortcut++;
            assert.strictEqual(html.split('Pressing M returns to the mode selection').length - 1, 1, file);
            assert.ok(tag[0].includes('aria-keyshortcuts="m"'), `${file}: Change Mode button must advertise the M shortcut`);
        }
        assert.strictEqual(withShortcut, 52);
        for (const file of ['index.html', '404.html']) {
            assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('Pressing M returns'), file);
        }
    });
});

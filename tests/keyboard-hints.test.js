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

function gameFiles() {
    return fs.readdirSync(root)
        .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html')
        .sort();
}

describe('Visible keyboard shortcut hints in the game footer', function() {
    this.timeout(10000);

    it('Classic shows the full hint inside its footer, with kbd elements', function() {
        const window = load('tic-tac-classic.html');
        const hint = window.document.querySelector('footer .keyboard-hints');
        assert.ok(hint, 'Classic must carry a .keyboard-hints line in its footer');
        const text = hint.textContent;
        for (const part of ['Keyboard:', 'Arrow keys move', 'Enter plays', 'Reset', 'Mode', 'Menu', 'Previous', 'Next']) {
            assert.ok(text.includes(part), `Classic hint must mention ${part}`);
        }
        assert.deepStrictEqual([...hint.querySelectorAll('kbd')].map(k => k.textContent), ['R', 'M', 'H', 'P', 'N']);
    });

    it('games without a Change Mode button do not advertise the M shortcut', function() {
        for (const file of ['tic-tac-eclipse.html', 'tic-tac-trivia.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const hint = html.match(/<p class="keyboard-hints[^"]*">(.*?)<\/p>/s);
            assert.ok(hint, `${file}: hint required`);
            assert.ok(!hint[1].includes('<kbd>M</kbd>'), `${file}: no M shortcut exists, so the hint must not list it`);
            assert.ok(hint[1].includes('Arrow keys move'), `${file}: cell-based game must list arrow keys`);
        }
    });

    it('3D Pro does not advertise cell keys or the M shortcut (WebGL canvas, no mode button)', function() {
        const html = fs.readFileSync(path.join(root, 'tic-tac-3d-pro.html'), 'utf8');
        const hint = html.match(/<p class="keyboard-hints[^"]*">(.*?)<\/p>/s);
        assert.ok(hint, '3D Pro: hint required');
        assert.ok(!hint[1].includes('Arrow keys'), '3D Pro has no focusable cells');
        assert.ok(!hint[1].includes('<kbd>M</kbd>'), '3D Pro has no Change Mode button');
        assert.ok(hint[1].includes('<kbd>R</kbd>'), '3D Pro hint must list R');
    });

    it('the hint renders live on Eclipse and 3D Pro too', function() {
        for (const file of ['tic-tac-eclipse.html', 'tic-tac-3d-pro.html']) {
            const window = load(file);
            const hint = window.document.querySelector('footer .keyboard-hints');
            assert.ok(hint, `${file}: live hint required`);
            assert.ok(hint.textContent.startsWith('Keyboard:'), file);
        }
    });

    it('every game page carries exactly one hint in its footer; index and 404 carry none', function() {
        const games = gameFiles();
        assert.strictEqual(games.length, 56);
        for (const file of games) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.strictEqual(html.split('class="keyboard-hints').length - 1, 1, file);
            const footer = html.match(/<footer\b[\s\S]*?<\/footer>/);
            assert.ok(footer && footer[0].includes('keyboard-hints'), `${file}: hint must sit inside the footer`);
            const hasMode = html.includes('id="changeModeButton"') || html.includes('id="changeMode"');
            const hint = html.match(/<p class="keyboard-hints[^"]*">(.*?)<\/p>/s)[1];
            assert.strictEqual(hint.includes('<kbd>M</kbd>'), hasMode, `${file}: M listed exactly when a Change Mode button exists`);
        }
        for (const file of ['index.html', '404.html']) {
            assert.ok(!fs.readFileSync(path.join(root, file), 'utf8').includes('keyboard-hints'), file);
        }
    });
});

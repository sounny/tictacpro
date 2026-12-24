const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const SAVE = 'messageModal._returnFocus = document.activeElement';
const RESTORE = 'messageModal._returnFocus.focus()';
const RULES_SAVE = 'rulesModal._returnFocus = document.activeElement';
const RULES_RESTORE = 'rulesModal._returnFocus.focus()';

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

function cells(window) { return [...window.document.querySelectorAll('.cell')]; }

describe('Modal focus return', function() {
    this.timeout(10000);

    it('every game page saves focus on modal open and restores it on close', function() {
        const files = gameFiles();
        assert.strictEqual(files.length, 55);
        for (const file of files) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.strictEqual(html.split(SAVE).length - 1, 1, `${file}: showModal saves the active element exactly once`);
            assert.strictEqual(html.split(RESTORE).length - 1, 1, `${file}: closeModal restores it exactly once`);
            assert.ok(html.indexOf(SAVE) < html.indexOf('modalCloseButton.focus()') ||
                html.includes(SAVE + "; document.getElementById('modalCloseButton').focus()"),
                `${file}: focus is saved before the close button is focused`);
        }
    });

    it('only Siege and Tsunami have a rules modal, and both return its focus too', function() {
        for (const file of gameFiles()) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const hasRules = html.includes('id="rulesModal"');
            assert.strictEqual(hasRules, file === 'tic-tac-siege.html' || file === 'tic-tac-tsunami.html', `${file}: rules modal only on Siege/Tsunami`);
            if (hasRules) {
                assert.strictEqual(html.split(RULES_SAVE).length - 1, 1, `${file}: showRules saves focus once`);
                assert.strictEqual(html.split(RULES_RESTORE).length - 1, 1, `${file}: closeRules restores focus once`);
            }
        }
    });

    it('Classic: closing the win modal with Escape returns focus to the last cell played', function() {
        const window = load('tic-tac-classic.html');
        const cs = cells(window);
        for (const m of [0, 3, 1, 4]) cs[m].click();
        cs[2].focus();
        cs[2].click(); // X takes the top row; the modal opens
        const modal = window.document.getElementById('messageModal');
        assert.strictEqual(modal.style.display, 'flex');
        assert.strictEqual(window.document.activeElement, window.document.getElementById('modalCloseButton'), 'modal focuses its close button on open');
        window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        assert.strictEqual(modal.style.display, 'none');
        assert.strictEqual(window.document.activeElement, cs[2], 'focus returns to the cell that was focused when the modal opened');
    });

    it('Classic: closing with the OK button returns focus too', function() {
        const window = load('tic-tac-classic.html');
        const cs = cells(window);
        for (const m of [0, 3, 1, 4]) cs[m].click();
        cs[2].focus();
        cs[2].click();
        window.document.getElementById('modalCloseButton').click();
        assert.strictEqual(window.document.getElementById('messageModal').style.display, 'none');
        assert.strictEqual(window.document.activeElement, cs[2]);
    });

    it('Classic: Play again still lands on the first cell, not the saved focus', function() {
        const window = load('tic-tac-classic.html');
        const cs = cells(window);
        for (const m of [0, 3, 1, 4]) cs[m].click();
        cs[2].focus();
        cs[2].click();
        window.document.getElementById('modalPlayAgainButton').click();
        assert.strictEqual(window.document.activeElement, cells(window)[0], 'Play again focuses the first cell after closing');
    });

    it('Tsunami: closing the rules modal returns focus to the How to Play button', function() {
        const window = load('tic-tac-tsunami.html');
        const opener = window.document.getElementById('showRules');
        opener.focus();
        opener.click();
        const rules = window.document.getElementById('rulesModal');
        assert.strictEqual(rules.style.display, 'flex');
        assert.strictEqual(window.document.activeElement, window.document.getElementById('closeRules'));
        window.document.getElementById('closeRules').click();
        assert.strictEqual(rules.style.display, 'none');
        assert.strictEqual(window.document.activeElement, opener, 'focus returns to the button that opened the rules');
    });
});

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

function press(window, cell, key, init = {}) {
    cell.focus();
    cell.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
    return window.document.activeElement;
}

describe('Board arrow-key navigation', function() {
    this.timeout(10000);

    it('moves focus right, down, left and up on a 3x3 board', function() {
        const window = load('tic-tac-classic.html');
        const cells = [...window.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(cells.length, 9);
        assert.strictEqual(press(window, cells[0], 'ArrowRight'), cells[1]);
        assert.strictEqual(press(window, cells[1], 'ArrowDown'), cells[4]);
        assert.strictEqual(press(window, cells[4], 'ArrowLeft'), cells[3]);
        assert.strictEqual(press(window, cells[3], 'ArrowUp'), cells[0]);
    });

    it('stops at the edges instead of wrapping to another row', function() {
        const window = load('tic-tac-classic.html');
        const cells = [...window.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(press(window, cells[2], 'ArrowRight'), cells[2]);
        assert.strictEqual(press(window, cells[3], 'ArrowLeft'), cells[3]);
        assert.strictEqual(press(window, cells[1], 'ArrowUp'), cells[1]);
        assert.strictEqual(press(window, cells[7], 'ArrowDown'), cells[7]);
    });

    it('Home and End jump to the ends of the current row', function() {
        const window = load('tic-tac-classic.html');
        const cells = [...window.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(press(window, cells[4], 'End'), cells[5]);
        assert.strictEqual(press(window, cells[5], 'Home'), cells[3]);
    });

    it('leaves modified keys and non-cell focus alone', function() {
        const window = load('tic-tac-classic.html');
        const cells = [...window.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(press(window, cells[0], 'ArrowRight', { ctrlKey: true }), cells[0]);
        const reset = window.document.getElementById('resetButton');
        assert.strictEqual(press(window, reset, 'ArrowRight'), reset);
    });

    it('uses the real board width on a 4x4 board', function() {
        const window = load('tic-tac-four.html');
        const cells = [...window.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(cells.length, 16);
        assert.strictEqual(press(window, cells[1], 'ArrowDown'), cells[5]);
        assert.strictEqual(press(window, cells[5], 'End'), cells[7]);
    });

    it('stays inside one Ultimate mini board and one 3D layer', function() {
        const ultimate = load('tic-tac-ultimate.html');
        const cells = [...ultimate.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(cells.length, 81);
        // Right edge of the first mini board: no jump into board two.
        assert.strictEqual(press(ultimate, cells[2], 'ArrowRight'), cells[2]);
        assert.strictEqual(press(ultimate, cells[0], 'ArrowDown'), cells[3]);

        const threed = load('tic-tac-3d.html');
        const layer = [...threed.document.querySelectorAll('[role="button"]')];
        assert.strictEqual(layer.length, 27);
        assert.strictEqual(press(threed, layer[7], 'ArrowDown'), layer[7]);
        assert.strictEqual(press(threed, layer[9], 'ArrowRight'), layer[10]);
    });

    it('is present on every cell-based game, and only there', function() {
        const games = fs.readdirSync(root)
            .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html');
        assert.strictEqual(games.length, 56);
        for (const file of games) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            // 3D Pro is a WebGL canvas with no cells to focus.
            const expected = file === 'tic-tac-3d-pro.html' ? 0 : 1;
            assert.strictEqual(html.split('Arrow keys move focus around the board').length - 1, expected, file);
        }
        assert.ok(!fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('Arrow keys move focus'));
    });
});
